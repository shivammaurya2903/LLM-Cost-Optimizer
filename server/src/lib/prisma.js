import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import { env } from '../config/env.js';
import { toPgPoolConfig } from './databaseUrl.js';

/**
 * Tests point at the dedicated test database; production and development use
 * DATABASE_URL. The pg driver adapter carries the PostgreSQL connection (with
 * TLS in production/Render). Prisma parameterizes every query.
 */
const databaseUrl = env.isTest
  ? env.TEST_DATABASE_URL || env.DATABASE_URL
  : env.DATABASE_URL;
const production = env.isProduction || process.env.RENDER === 'true';

const adapter = new PrismaPg(toPgPoolConfig(databaseUrl, { production }));

export const prisma = new PrismaClient({ adapter });
