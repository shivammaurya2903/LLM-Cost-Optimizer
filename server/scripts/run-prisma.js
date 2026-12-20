/**
 * Deprecated helper: package scripts invoke the Prisma CLI directly
 * (`prisma generate`, `prisma migrate deploy`) with a single PostgreSQL
 * DATABASE_URL. This module remains as a safe, spawn-free URL checker for
 * manual debugging; it never prints credentials or runs child processes.
 */
import 'dotenv/config';

import { assertPostgresUrl, toPgPoolConfig } from '../src/lib/databaseUrl.js';

/**
 * @param {Record<string, string|undefined>} [environment]
 * @returns {{ connectionString: string, ssl?: { rejectUnauthorized: boolean } }}
 */
export function resolvePrismaCliConfig(environment = process.env) {
  const raw = assertPostgresUrl(environment.DATABASE_URL);
  const production = environment.NODE_ENV === 'production' || environment.RENDER === 'true';
  return toPgPoolConfig(raw, { production, environment });
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/run-prisma.js')) {
  try {
    const config = resolvePrismaCliConfig();
    console.log(
      `DATABASE_URL is a valid PostgreSQL URL${config.ssl ? ' (TLS enabled)' : ' (non-TLS)'}. ` +
        'Run npm run db:generate, npm run db:deploy, or npm run db:seed directly.',
    );
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : 'DATABASE_URL is not configured correctly.',
    );
    process.exitCode = 1;
  }
}
