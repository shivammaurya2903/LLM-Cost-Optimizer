import dotenv from 'dotenv';
import { z } from 'zod';

import {
  DEFAULT_CORS_ORIGINS,
  isHttpOrigin,
  parseCorsOrigins,
} from '../lib/corsOrigins.js';
import { isPostgresUrl } from '../lib/databaseUrl.js';

// Render injects production env vars into process.env before the build/start.
// override:false guarantees a bundled .env can never overwrite them.
dotenv.config({ override: false, quiet: true });

const postgresUrlSchema = z
  .string()
  .trim()
  .min(1, 'must be a PostgreSQL connection URL (see server/.env.example)')
  .refine(isPostgresUrl, 'must use the postgresql:// or postgres:// scheme');

const httpUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    'must be an http:// or https:// URL',
  );

const originListSchema = z
  .string()
  .optional()
  .refine(
    (value) =>
      value === undefined ||
      value
        .split(',')
        .every((part) => part.trim() === '' || isHttpOrigin(part)),
    'must be a comma-separated list of http:// or https:// origins',
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  // Bind all interfaces by default so Render/containers can route to the app.
  HOST: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().min(1).default('0.0.0.0'),
  ),
  DATABASE_URL: postgresUrlSchema,
  TEST_DATABASE_URL: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    postgresUrlSchema.optional(),
  ),
  // CORS allowlists. CORS_ORIGIN is preferred; FRONTEND_URL and legacy
  // CLIENT_ORIGINS are also accepted. Values are comma-separated origins;
  // trailing slashes/paths are normalized. Local http://localhost:* is allowed.
  CORS_ORIGIN: originListSchema,
  CORS_ORIGINS: originListSchema,
  FRONTEND_URL: z
    .string()
    .optional()
    .refine(
      (value) => value === undefined || value.trim() === '' || isHttpOrigin(value),
      'must be an http:// or https:// origin',
    ),
  CLIENT_ORIGINS: originListSchema,
  LLM_BASE_URL: z.url().default('https://api.openai.com/v1'),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default('gpt-4o-mini'),
  // Default committed-capacity scenario used when a report does not override it.
  METERLINE_DISCOUNT_PERCENT: z.coerce.number().min(0).max(100).default(20),
  // Pricing snapshots older than this are flagged stale in the pricing API/UI.
  PRICING_STALE_AFTER_DAYS: z.coerce.number().int().positive().default(30),
  // Optional bearer token enabling narrow admin endpoints (pricing/lifecycle).
  ADMIN_API_TOKEN: z.string().optional(),
  LLM_INPUT_USD_PER_1M: z.coerce.number().positive().default(0.15),
  LLM_OUTPUT_USD_PER_1M: z.coerce.number().positive().default(0.6),
  // Hard assignment cap: configuration may lower the budget but never raise it.
  LLM_DAILY_BUDGET_USD: z.coerce
    .number()
    .positive()
    .max(5, 'LLM_DAILY_BUDGET_USD cannot exceed the $5/day assignment cap.')
    .default(5),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default('TokenPilot <onboarding@resend.dev>'),
  LEAD_NOTIFICATION_TO: z.string().optional(),
  PUBLIC_API_URL: httpUrlSchema.optional(),
  PUBLIC_APP_URL: httpUrlSchema.optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const fields = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  console.error(`Invalid environment configuration:\n- ${fields.join('\n- ')}`);
  process.exit(1);
}

const isProduction = parsed.data.NODE_ENV === 'production' || process.env.RENDER === 'true';
const isTest = parsed.data.NODE_ENV === 'test';

// Configured origins are additive; the deployed Netlify frontend is always
// allowed by default and http://localhost:* is handled by isOriginAllowed().
const corsOrigins = parseCorsOrigins(
  [
    parsed.data.CORS_ORIGIN,
    parsed.data.CORS_ORIGINS,
    parsed.data.FRONTEND_URL,
    parsed.data.CLIENT_ORIGINS,
  ],
  { defaults: DEFAULT_CORS_ORIGINS },
);

// Never fall back to localhost in production. These defaults keep OG metadata,
// server-rendered links and emails pointing at the real Render/Netlify origins
// even if the optional PUBLIC_* variables are omitted (or still say localhost).
function isLocalhostUrl(value) {
  try {
    const hostname = new URL(value).hostname.toLowerCase();
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]'
    );
  } catch {
    return false;
  }
}

const productionPublicApiUrl = 'https://llm-cost-optimizer-huig.onrender.com';
const productionPublicAppUrl = 'https://tokenpilot1.netlify.app';
let publicApiUrl = (
  parsed.data.PUBLIC_API_URL || (isProduction ? productionPublicApiUrl : 'http://localhost:5000')
).replace(/\/+$/, '');
let publicAppUrl = (
  parsed.data.PUBLIC_APP_URL || (isProduction ? productionPublicAppUrl : 'http://localhost:5173')
).replace(/\/+$/, '');
if (isProduction && isLocalhostUrl(publicApiUrl)) publicApiUrl = productionPublicApiUrl;
if (isProduction && isLocalhostUrl(publicAppUrl)) publicAppUrl = productionPublicAppUrl;

/**
 * Validated, immutable server configuration.
 * Secrets are read here only; they are never imported by client code.
 */
export const env = Object.freeze({
  ...parsed.data,
  PUBLIC_API_URL: publicApiUrl,
  PUBLIC_APP_URL: publicAppUrl,
  clientOrigins: corsOrigins,
  corsOrigins,
  isProduction,
  isTest,
});
