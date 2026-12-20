import cors from 'cors';
import express from 'express';

import { env } from './config/env.js';
import { isOriginAllowed } from './lib/corsOrigins.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { globalLimiter } from './middleware/rateLimits.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import adminRoutes from './routes/admin.js';
import intakeRouter from './routes/intake.js';
import leadRoutes from './routes/leads.js';
import pricingRoutes from './routes/pricing.js';
import publicReportRoutes from './routes/publicReport.js';
import reportRoutes from './routes/reports.js';
import recommendRoutes from './routes/router.js';
import { health, readiness } from './routes/health.js';

const app = express();

app.disable('x-powered-by');
// Render/Railway terminate TLS at one proxy hop.
app.set('trust proxy', 1);

app.use(requestId);
app.use(requestLogger);
app.use(securityHeaders);

// The app has no cookie/session authentication, so cross-origin credentials are
// intentionally disabled. CORS allows the Netlify frontend (default + env),
// local dev http://localhost:* origins, and configured comma-separated origins.
const corsOptions = {
  origin(origin, callback) {
    // Same-origin, curl and server-to-server requests have no Origin header.
    callback(null, isOriginAllowed(origin, env.corsOrigins));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false,
  optionsSuccessStatus: 204,
  maxAge: 86_400,
};

app.use(cors(corsOptions));

app.use(globalLimiter);
app.use(express.json({ limit: '100kb' }));

// Lightweight liveness endpoints: never touch the database so Render health
// checks pass even while PostgreSQL is cold/restarting.
app.get('/health', health);
app.get('/api/health', health);
app.get('/api/health/ready', readiness);
app.get('/api/v1/health', health);
app.get('/api/v1/health/ready', readiness);

// Versioned alias (`/api/v1/*`) shares the same routers with the legacy `/api/*`
// paths so existing clients keep working while new integrations can pin v1.
/** @type {Array<[string, string, import('express').Router]>} */
const versionedMounts = [
  ['/api/pricing', '/api/v1/pricing', pricingRoutes],
  ['/api/router', '/api/v1/router', recommendRoutes],
  ['/api/reports', '/api/v1/reports', reportRoutes],
  ['/api/intake', '/api/v1/intake', intakeRouter],
  ['/api/leads', '/api/v1/leads', leadRoutes],
  ['/api/admin', '/api/v1/admin', adminRoutes],
];
for (const [legacyPath, versionedPath, router] of versionedMounts) {
  app.use(legacyPath, router);
  app.use(versionedPath, router);
}
app.use('/r', publicReportRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
