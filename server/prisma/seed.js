/**
 * Idempotent seed for documented model metadata and dated pricing snapshots.
 * Run with: npm run db:seed
 *
 * This seeds ONLY public model catalogue facts (names, tiers, prices, sources).
 * It never inserts demo reports, leads, or usage records.
 */

import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import {
  assertPostgresUrl,
  toPgPoolConfig,
} from '../src/lib/databaseUrl.js';
import { CATALOGUE, PRICING_DATE_CHECKED, PROVIDER_SOURCE_URLS } from './catalogue.js';

let databaseUrl;
try {
  databaseUrl = assertPostgresUrl(process.env.DATABASE_URL);
} catch (error) {
  console.error(
    error instanceof Error
      ? error.message
      : 'Database connection is not configured. Set DATABASE_URL in server/.env.',
  );
  process.exit(1);
}

const production = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
const adapter = new PrismaPg(toPgPoolConfig(databaseUrl, { production }));
const prisma = new PrismaClient({ adapter });

/** @returns {Date} midnight UTC for the pricing snapshot date */
function checkedDate() {
  return new Date(`${PRICING_DATE_CHECKED}T00:00:00.000Z`);
}

async function main() {
  const dateChecked = checkedDate();

  for (const entry of CATALOGUE) {
    if (entry.sourceUrl !== PROVIDER_SOURCE_URLS[entry.provider]) {
      throw new Error(`Source URL mismatch for ${entry.provider}/${entry.modelId}`);
    }

    await prisma.modelTier.upsert({
      where: {
        provider_modelId: { provider: entry.provider, modelId: entry.modelId },
      },
      create: {
        provider: entry.provider,
        modelId: entry.modelId,
        displayName: entry.displayName,
        tier: entry.tier,
        contextWindow: entry.contextWindow,
        qualityNotes: entry.qualityNotes,
        evidenceUrl: entry.evidenceUrl,
      },
      update: {
        displayName: entry.displayName,
        tier: entry.tier,
        contextWindow: entry.contextWindow,
        qualityNotes: entry.qualityNotes,
        evidenceUrl: entry.evidenceUrl,
      },
    });

    await prisma.priceVersion.upsert({
      where: {
        provider_modelId_dateChecked: {
          provider: entry.provider,
          modelId: entry.modelId,
          dateChecked,
        },
      },
      create: {
        provider: entry.provider,
        modelId: entry.modelId,
        displayName: entry.displayName,
        inputUsdPer1m: entry.inputUsdPer1m,
        outputUsdPer1m: entry.outputUsdPer1m,
        cachedInputUsdPer1m: entry.cachedInputUsdPer1m,
        batchDiscountPercent: entry.batchDiscountPercent,
        supportsCaching: entry.supportsCaching,
        supportsBatch: entry.supportsBatch,
        pricingUnit: 'per_1m_tokens',
        sourceUrl: entry.sourceUrl,
        dateChecked,
        effectiveDate: dateChecked,
        isActive: true,
        isVerified: true,
      },
      update: {
        displayName: entry.displayName,
        inputUsdPer1m: entry.inputUsdPer1m,
        outputUsdPer1m: entry.outputUsdPer1m,
        cachedInputUsdPer1m: entry.cachedInputUsdPer1m,
        batchDiscountPercent: entry.batchDiscountPercent,
        supportsCaching: entry.supportsCaching,
        supportsBatch: entry.supportsBatch,
        sourceUrl: entry.sourceUrl,
        effectiveDate: dateChecked,
        isActive: true,
        isVerified: true,
      },
    });
  }

  // Deactivate snapshots older than the current research date.
  const deactivated = await prisma.priceVersion.updateMany({
    where: { dateChecked: { lt: dateChecked }, isActive: true },
    data: { isActive: false },
  });

  console.log(
    `Seeded ${CATALOGUE.length} catalogue entries (pricing checked ${PRICING_DATE_CHECKED}). ` +
      `Deactivated ${deactivated.count} older price version(s).`,
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
