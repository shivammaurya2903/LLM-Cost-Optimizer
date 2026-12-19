/**
 * Runs any Prisma CLI command with the project's environment contract.
 *
 * Local development stores credentials as DB_HOST/DB_USER/DB_PASSWORD/DB_NAME;
 * Prisma CLI only reads DATABASE_URL. This wrapper derives DATABASE_URL when it
 * is missing and then delegates to the real CLI, so `npm run db:*` behaves the
 * same locally and in CI (where DATABASE_URL is already set).
 *
 * Usage: node scripts/run-prisma.js <prisma args...>
 */
import 'dotenv/config';

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { ensureDatabaseUrl } from '../src/lib/databaseUrl.js';

const require = createRequire(import.meta.url);

const databaseUrl = ensureDatabaseUrl(process.env);
if (!databaseUrl) {
  console.error(
    'Database connection is not configured. Set DATABASE_URL or DB_HOST/DB_USER/DB_NAME in server/.env.',
  );
  process.exit(1);
}

const prismaPackage = require.resolve('prisma/package.json');
const cliPath = join(dirname(prismaPackage), 'build', 'index.js');
if (!existsSync(cliPath)) {
  console.error(`Prisma CLI entry point not found at ${cliPath}.`);
  process.exit(1);
}

const result = spawnSync(process.execPath, [cliPath, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: process.env,
});

if (result.error) {
  console.error(`Failed to start the Prisma CLI: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
