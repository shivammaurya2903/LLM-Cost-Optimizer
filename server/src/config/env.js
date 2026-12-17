import "dotenv/config";
import { z } from "zod";

function buildDatabaseUrlFromParts() {
  const host = process.env.DB_HOST;
  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;
  const name = process.env.DB_NAME;
  const port = process.env.DB_PORT || "3306";
  if (!host || !user || !name) return undefined;
  const u = encodeURIComponent(user);
  const p = encodeURIComponent(password ?? "");
  const n = encodeURIComponent(name);
  return `mysql://${u}:${p}@${host}:${port}/${n}`;
}

const raw = { ...process.env };
if (!raw.DATABASE_URL) {
  const built = buildDatabaseUrlFromParts();
  if (built) raw.DATABASE_URL = built;
}
// allow PORT from DB_PORT-style setups? no. but handle duplicate PORT in .env by taking last via dotenv; keep as is.

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required (see server/.env.example)"),
  TEST_DATABASE_URL: z.string().optional(),
  CLIENT_ORIGINS: z.string().default("http://localhost:5173"),
  LLM_BASE_URL: z.url().default("https://api.openai.com/v1"),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default("gpt-4o-mini"),
  LLM_INPUT_USD_PER_1M: z.coerce.number().nonnegative().default(0.15),
  LLM_OUTPUT_USD_PER_1M: z.coerce.number().nonnegative().default(0.6),
  LLM_DAILY_BUDGET_USD: z.coerce.number().positive().default(5),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("TokenPilot <onboarding@resend.dev>"),
  LEAD_NOTIFICATION_TO: z.string().optional(),
  PUBLIC_API_URL: z.url().default("http://localhost:3001"),
  PUBLIC_APP_URL: z.url().default("http://localhost:5173"),
});

const parsed = envSchema.safeParse(raw);

if (!parsed.success) {
  const fields = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  console.error(`Invalid environment configuration:\n- ${fields.join("\n- ")}`);
  process.exit(1);
}

/**
 * Validated, immutable server configuration.
 * Secrets are read here only; they are never imported by client code.
 */
export const env = Object.freeze({
  ...parsed.data,
  clientOrigins: parsed.data.CLIENT_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  isProduction: parsed.data.NODE_ENV === "production",
  isTest: parsed.data.NODE_ENV === "test",
});
