import { PrismaClient } from '@prisma/client';

import { env } from '../config/env.js';

/**
 * Tests point at the dedicated test schema; production and development use
 * DATABASE_URL. Prisma parameterizes every query.
 */
const datasourceUrl = env.isTest
  ? process.env.TEST_DATABASE_URL || env.DATABASE_URL
  : env.DATABASE_URL;

export const prisma = new PrismaClient({ datasourceUrl });
