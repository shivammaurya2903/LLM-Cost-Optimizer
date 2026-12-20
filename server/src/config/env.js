import 'dotenv/config';
import { z } from 'zod';

import { isPostgresUrl } from '../lib/databaseUrl.js';

const postgresUrlSchema = z
  .string()
  .trim()
  .min(1, 'must be a PostgreSQL connection URL (see server/.env.example)')
  .refine(isPostgresUrl, 'must use the postgresql:// or postgres:// scheme');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: postgresUrlSchema,
  TEST_DATABASE_URL: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    postgresUrlSchema.optional(),
  ),
  CLIENT_ORIGINS: z.string().default('http://localhost:5173'),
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
  PUBLIC_API_URL: z.url().default('http://localhost:5000'),
  PUBLIC_APP_URL: z.url().default('http://localhost:5173'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const fields = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  console.error(`Invalid environment configuration:\n- ${fields.join('\n- ')}`);
  process.exit(1);
}

/**
 * Validated, immutable server configuration.
 * Secrets are read here only; they are never imported by client code.
 */
export const env = Object.freeze({
  ...parsed.data,
  clientOrigins: parsed.data.CLIENT_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
});
