/**
 * Deprecated: package scripts now invoke the Prisma CLI directly
 * (`prisma generate`, `prisma migrate deploy`) with a single PostgreSQL
 * DATABASE_URL. This module remains as a safe, spawn-free URL checker for
 * manual debugging; it never prints credentials or runs child processes.
 */
import 'dotenv/config';

import {
  assertPostgresUrl,
  shouldUseDatabaseSsl,
  withProductionSsl,
} from '../src/lib/databaseUrl.js';

/**
 * @param {Record<string, string|undefined>} [environment]
 * @returns {string}
 */
export function resolvePrismaCliUrl(environment = process.env) {
  const raw = assertPostgresUrl(environment.DATABASE_URL);
  return withProductionSsl(raw, { requireSsl: shouldUseDatabaseSsl(environment) });
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/run-prisma.js')) {
  try {
    const url = resolvePrismaCliUrl();
    const hasSsl = new URL(url).searchParams.has('sslmode');
    console.log(
      `DATABASE_URL is a valid PostgreSQL URL${hasSsl ? ' with SSL configured' : ' (local/non-SSL)'}. ` +
        'Run npm run db:generate, npm run db:deploy, or npm run db:seed directly.',
    );
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : 'DATABASE_URL is not configured correctly.',
    );
    process.exitCode = 1;
  }
}
