import cors from 'cors';
import express from 'express';

import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { globalLimiter } from './middleware/rateLimits.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import intakeRouter from './routes/intake.js';
import leadRoutes from './routes/leads.js';
import pricingRoutes from './routes/pricing.js';
import publicReportRoutes from './routes/publicReport.js';
import reportRoutes from './routes/reports.js';
import { health } from './routes/health.js';

const app = express();

app.disable('x-powered-by');
// Render/Railway terminate TLS at one proxy hop.
app.set('trust proxy', 1);

app.use(requestId);
app.use(requestLogger);

app.use(
  cors({
    origin(origin, callback) {
      // Same-origin, curl and server-to-server requests have no Origin header.
      if (!origin || env.clientOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['content-type'],
    maxAge: 86_400,
  }),
);

app.use(globalLimiter);
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', health);
app.use('/api/pricing', pricingRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/intake', intakeRouter);
app.use('/api/leads', leadRoutes);
app.use('/r', publicReportRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
