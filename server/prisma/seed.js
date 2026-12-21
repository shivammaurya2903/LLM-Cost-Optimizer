/**
 * Idempotent seed for documented model metadata and dated pricing snapshots.
 * Run with: npm run db:seed
 *
 * This seeds ONLY public model catalogue facts (names, tiers, prices, sources).
 * It never inserts demo reports, leads, or usage records.
 */

import 'dotenv/config';

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import {
  assertPostgresUrl,
  toPgPoolConfig,
} from '../src/lib/databaseUrl.js';
import { CATALOGUE, PRICING_DATE_CHECKED, PROVIDER_SOURCE_URLS } from './catalogue.js';

const TIERS = new Set(['flagship', 'mid', 'small']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isHttpUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validates the static catalogue before any database write so a bad/partial
 * catalogue cannot leave production with missing models or tiers.
 * @param {Array<Record<string, any>>} entries
 */
export function validateCatalogue(entries = CATALOGUE) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('Pricing catalogue is empty.');
  }

  const seen = new Set();
  const providers = new Set(Object.keys(PROVIDER_SOURCE_URLS));
  const tiersFound = new Set();

  for (const [index, entry] of entries.entries()) {
    const label = `Catalogue entry ${index + 1}`;
    if (!entry || typeof entry !== 'object') {
      throw new Error(`${label} is not an object.`);
    }

    const provider = entry.provider;
    const modelId = entry.modelId;
    if (typeof provider !== 'string' || !providers.has(provider)) {
      throw new Error(`${label} has an unknown provider "${String(provider)}".`);
    }
    if (typeof modelId !== 'string' || modelId.trim() === '') {
      throw new Error(`${label} is missing modelId.`);
    }
    const key = `${provider}:${modelId}`;
    if (seen.has(key)) {
      throw new Error(`Duplicate catalogue entry for ${key}.`);
    }
    seen.add(key);

    if (typeof entry.displayName !== 'string' || entry.displayName.trim() === '') {
      throw new Error(`${key} is missing displayName.`);
    }
    if (!TIERS.has(entry.tier)) {
      throw new Error(`${key} has invalid tier "${String(entry.tier)}".`);
    }
    tiersFound.add(entry.tier);
    if (typeof entry.qualityNotes !== 'string' || entry.qualityNotes.trim().length <= 20) {
      throw new Error(`${key} is missing quality notes.`);
    }
    if (!isHttpUrl(entry.evidenceUrl)) {
      throw new Error(`${key} has an invalid evidenceUrl.`);
    }
    const expectedSource = PROVIDER_SOURCE_URLS[provider];
    if (entry.sourceUrl !== expectedSource || !isHttpUrl(entry.sourceUrl)) {
      throw new Error(`${key} has a source URL mismatch for provider "${provider}".`);
    }
    if (
      entry.contextWindow !== null &&
      (!Number.isInteger(entry.contextWindow) || entry.contextWindow <= 0)
    ) {
      throw new Error(`${key} has an invalid contextWindow.`);
    }

    const input = Number(entry.inputUsdPer1m);
    const output = Number(entry.outputUsdPer1m);
    if (!Number.isFinite(input) || input <= 0 || !Number.isFinite(output) || output <= 0) {
      throw new Error(`${key} must have positive finite input/output prices.`);
    }

    if (typeof entry.supportsCaching !== 'boolean' || typeof entry.supportsBatch !== 'boolean') {
      throw new Error(`${key} must declare boolean caching/batch support flags.`);
    }

    if (entry.supportsCaching) {
      const cached = Number(entry.cachedInputUsdPer1m);
      if (!Number.isFinite(cached) || cached <= 0 || cached > input) {
        throw new Error(
          `${key} cached input price must be positive and no higher than its input price.`,
        );
      }
    } else if (entry.cachedInputUsdPer1m !== null) {
      throw new Error(`${key} declares no caching support but has a cached input price.`);
    }

    const batch = Number(entry.batchDiscountPercent);
    if (entry.supportsBatch) {
      if (!Number.isFinite(batch) || batch <= 0 || batch >= 100) {
        throw new Error(`${key} batch discount must be between 0 and 100 (exclusive).`);
      }
    } else if (batch !== 0) {
      throw new Error(`${key} declares no batch support but has a nonzero batch discount.`);
    }
  }

  for (const provider of providers) {
    if (!entries.some((entry) => entry.provider === provider)) {
      throw new Error(`Pricing catalogue is missing provider "${provider}".`);
    }
  }
  for (const tier of TIERS) {
    if (!tiersFound.has(tier)) {
      throw new Error(`Pricing catalogue is missing tier "${tier}".`);
    }
  }

  return {
    count: entries.length,
    providers: providers.size,
    tiers: Array.from(tiersFound).sort(),
  };
}

/**
 * @returns {Date} midnight UTC for the pricing snapshot date
 */
export function checkedDate() {
  if (!ISO_DATE.test(PRICING_DATE_CHECKED)) {
    throw new Error(`PRICING_DATE_CHECKED must be YYYY-MM-DD, got "${PRICING_DATE_CHECKED}".`);
  }
  const date = new Date(`${PRICING_DATE_CHECKED}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== PRICING_DATE_CHECKED) {
    throw new Error(`PRICING_DATE_CHECKED is not a valid calendar date: "${PRICING_DATE_CHECKED}".`);
  }
  return date;
}

/**
 * Upsert the complete catalogue atomically. Safe to re-run in production:
 * model tiers are keyed by provider/model, price versions by
 * provider/model/dateChecked, and older snapshots are only deactivated.
 * @param {import('@prisma/client').PrismaClient} prisma
 * @returns {Promise<{count:number, providers:number, tiers:string[], deactivatedCount:number}>}
 */
export async function seedCatalogue(prisma) {
  const summary = validateCatalogue(CATALOGUE);
  const dateChecked = checkedDate();

  const deactivatedCount = await prisma.$transaction(
    async (tx) => {
      for (const entry of CATALOGUE) {
        await tx.modelTier.upsert({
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

        await tx.priceVersion.upsert({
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
            pricingUnit: 'per_1m_tokens',
            sourceUrl: entry.sourceUrl,
            effectiveDate: dateChecked,
            isActive: true,
            isVerified: true,
          },
        });
      }

      // Deactivate snapshots older than the current research date.
      const deactivated = await tx.priceVersion.updateMany({
        where: { dateChecked: { lt: dateChecked }, isActive: true },
        data: { isActive: false },
      });
      return deactivated.count;
    },
    { maxWait: 10_000, timeout: 30_000 },
  );

  return { ...summary, deactivatedCount };
}

async function runCli() {
  let databaseUrl;
  try {
    databaseUrl = assertPostgresUrl(process.env.DATABASE_URL);
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : 'Database connection is not configured. Set DATABASE_URL in server/.env.',
    );
    process.exitCode = 1;
    return;
  }

  const production = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
  const adapter = new PrismaPg(toPgPoolConfig(databaseUrl, { production }));
  const prisma = new PrismaClient({ adapter });

  try {
    const result = await seedCatalogue(prisma);
    console.log(
      `Seeded ${result.count} catalogue entries across ${result.providers} providers ` +
        `(tiers: ${result.tiers.join(', ')}; pricing checked ${PRICING_DATE_CHECKED}). ` +
        `Deactivated ${result.deactivatedCount} older price version(s).`,
    );
  } catch (error) {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

const isMain =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  await runCli();
}
