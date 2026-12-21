import { METERLINE_DISCOUNT_PERCENT, toBooleanFlag, toFiniteNumber } from '@tokenpilot/shared';

import { prisma } from '../lib/prisma.js';
import { ENGINE_VERSION } from '../services/cost/pipeline.js';

/**
 * @typedef {Object} CatalogueModel
 * @property {string} provider
 * @property {string} modelId
 * @property {string} displayName
 * @property {'flagship'|'mid'|'small'|null} tier
 * @property {number} inputUsdPer1m
 * @property {number} outputUsdPer1m
 * @property {number|null} cachedInputUsdPer1m
 * @property {boolean} supportsCaching
 * @property {boolean} supportsBatch
 * @property {number} batchDiscountPercent
 * @property {string} pricingUnit
 * @property {string} sourceUrl
 * @property {string} dateChecked YYYY-MM-DD
 * @property {string|null} effectiveDate YYYY-MM-DD
 * @property {string} priceVersionId serialized price_versions.id
 * @property {boolean} isVerified
 * @property {number|null} contextWindow
 * @property {string|null} qualityNotes
 * @property {string|null} evidenceUrl
 * @property {boolean|null} supportsStreaming
 * @property {boolean|null} supportsTools
 * @property {boolean|null} supportsStructuredOutput
 * @property {string[]|null} inputModalities
 * @property {string[]|null} outputModalities
 * @property {number|null} maxOutputTokens
 */

/** @param {unknown} value */
function optionalNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = toFiniteNumber(value, Number.NaN);
  return Number.isFinite(numeric) ? numeric : null;
}

/** @param {unknown} value */
function isoDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string') {
    const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : null;
  }
  return null;
}

/** @param {unknown} value */
function isoDateTime(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  return typeof value === 'string' ? value : null;
}

/**
 * Parse a comma-separated modality list from storage. Unknown/empty becomes null
 * so the router treats capability as undocumented instead of guessing.
 * @param {unknown} value
 * @returns {string[]|null}
 */
export function parseModalities(value) {
  if (Array.isArray(value)) {
    const list = value.map((item) => String(item).trim().toLowerCase()).filter(Boolean);
    return list.length > 0 ? list : null;
  }
  if (typeof value !== 'string' || value.trim() === '') return null;
  const list = value
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return list.length > 0 ? list : null;
}

/**
 * Map one Prisma PriceVersion row (plus optional ModelTier metadata) to the
 * catalogue contract. Pure and exported for unit testing.
 * @param {any} price
 * @param {any|null|undefined} meta
 * @returns {CatalogueModel}
 */
export function mapCatalogueRow(price, meta) {
  return {
    provider: price.provider,
    modelId: price.modelId,
    displayName: price.displayName,
    tier: meta ? meta.tier : null,
    contextWindow: meta?.contextWindow ?? null,
    qualityNotes: meta?.qualityNotes ?? null,
    evidenceUrl: meta?.evidenceUrl ?? null,
    supportsStreaming: meta?.supportsStreaming ?? null,
    supportsTools: meta?.supportsTools ?? null,
    supportsStructuredOutput: meta?.supportsStructuredOutput ?? null,
    inputModalities: parseModalities(meta?.inputModalities),
    outputModalities: parseModalities(meta?.outputModalities),
    maxOutputTokens: meta?.maxOutputTokens ?? null,
    inputUsdPer1m: toFiniteNumber(price.inputUsdPer1m, 0),
    outputUsdPer1m: toFiniteNumber(price.outputUsdPer1m, 0),
    cachedInputUsdPer1m: optionalNumber(price.cachedInputUsdPer1m),
    supportsCaching: toBooleanFlag(price.supportsCaching, false) === true,
    supportsBatch: toBooleanFlag(price.supportsBatch, false) === true,
    batchDiscountPercent: toFiniteNumber(price.batchDiscountPercent, 0),
    pricingUnit: price.pricingUnit,
    sourceUrl: price.sourceUrl,
    dateChecked: isoDate(price.dateChecked) ?? '',
    effectiveDate: isoDate(price.effectiveDate),
    priceVersionId: String(price.id),
    isVerified: toBooleanFlag(price.isVerified, false) === true,
  };
}

/**
 * Map a historical price row without tier metadata.
 * @param {any} price
 */
export function mapPriceVersionRow(price) {
  return {
    priceVersionId: String(price.id),
    provider: price.provider,
    modelId: price.modelId,
    displayName: price.displayName,
    inputUsdPer1m: toFiniteNumber(price.inputUsdPer1m, 0),
    outputUsdPer1m: toFiniteNumber(price.outputUsdPer1m, 0),
    cachedInputUsdPer1m: optionalNumber(price.cachedInputUsdPer1m),
    batchDiscountPercent: toFiniteNumber(price.batchDiscountPercent, 0),
    supportsCaching: toBooleanFlag(price.supportsCaching, false) === true,
    supportsBatch: toBooleanFlag(price.supportsBatch, false) === true,
    pricingUnit: price.pricingUnit,
    sourceUrl: price.sourceUrl,
    dateChecked: isoDate(price.dateChecked),
    effectiveDate: isoDate(price.effectiveDate),
    isActive: toBooleanFlag(price.isActive, false) === true,
    isVerified: toBooleanFlag(price.isVerified, false) === true,
    createdAt: isoDateTime(price.createdAt),
  };
}

/**
 * Data access for pricing catalogue, history and administrative updates.
 * Every query is parameterized through Prisma. The client is injectable as a
 * narrow seam for tests.
 * @param {{ client?: any }} [options]
 */
export function createPricingRepository({ client = prisma } = {}) {
  /**
   * Loads the currently active price versions joined with tier/capability
   * metadata.
   * @returns {Promise<CatalogueModel[]>}
   */
  async function listActiveCatalogue() {
    const [prices, tiers] = await Promise.all([
      client.priceVersion.findMany({
        where: { isActive: true },
        orderBy: [{ provider: 'asc' }, { modelId: 'asc' }],
      }),
      client.modelTier.findMany({
        orderBy: [{ provider: 'asc' }, { modelId: 'asc' }],
      }),
    ]);

    /** @type {Map<string, any>} */
    const tierMap = new Map();
    for (const tier of tiers) {
      tierMap.set(`${tier.provider}:${tier.modelId}`, tier);
    }

    return prices.map((price) =>
      mapCatalogueRow(price, tierMap.get(`${price.provider}:${price.modelId}`)),
    );
  }

  /**
   * Full version history for one provider/model, newest first.
   * @param {string} provider
   * @param {string} modelId
   */
  async function listPriceHistory(provider, modelId) {
    const rows = await client.priceVersion.findMany({
      where: { provider, modelId },
      orderBy: [{ dateChecked: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map(mapPriceVersionRow);
  }

  /**
   * Active price versions paired with their immediately preceding version (if
   * any) for change detection. Bounded by `limit` active models.
   * @param {number} limit
   */
  async function listActiveWithPrevious(limit) {
    const active = await client.priceVersion.findMany({
      where: { isActive: true },
      orderBy: [{ provider: 'asc' }, { modelId: 'asc' }],
      take: limit,
    });

    const pairs = [];
    for (const current of active) {
      const previous = await client.priceVersion.findFirst({
        where: {
          provider: current.provider,
          modelId: current.modelId,
          id: { not: current.id },
        },
        orderBy: [{ dateChecked: 'desc' }, { createdAt: 'desc' }],
      });
      pairs.push({
        current: mapPriceVersionRow(current),
        previous: previous ? mapPriceVersionRow(previous) : null,
      });
    }
    return pairs;
  }

  /**
   * Record a new dated price version and metadata tier. Deactivates older
   * versions for the same model without deleting history. If a version already
   * exists for the same (provider, modelId, dateChecked), it is updated in
   * place (manual correction workflow).
   * @param {{
   *   provider: string,
   *   modelId: string,
   *   displayName: string,
   *   tier: string,
   *   inputUsdPer1m: number,
   *   outputUsdPer1m: number,
   *   cachedInputUsdPer1m: number|null,
   *   batchDiscountPercent: number,
   *   supportsCaching: boolean,
   *   supportsBatch: boolean,
   *   sourceUrl: string,
   *   dateChecked: Date,
   *   effectiveDate: Date,
   *   isVerified: boolean,
   * }} input
   */
  async function recordPriceVersion(input) {
    return client.$transaction(async (tx) => {
      await tx.modelTier.upsert({
        where: {
          provider_modelId: { provider: input.provider, modelId: input.modelId },
        },
        create: {
          provider: input.provider,
          modelId: input.modelId,
          displayName: input.displayName,
          tier: input.tier,
        },
        update: {
          displayName: input.displayName,
          tier: input.tier,
        },
      });

      const priceData = {
        displayName: input.displayName,
        inputUsdPer1m: input.inputUsdPer1m,
        outputUsdPer1m: input.outputUsdPer1m,
        cachedInputUsdPer1m: input.cachedInputUsdPer1m,
        batchDiscountPercent: input.batchDiscountPercent,
        supportsCaching: input.supportsCaching,
        supportsBatch: input.supportsBatch,
        pricingUnit: 'per_1m_tokens',
        sourceUrl: input.sourceUrl,
        dateChecked: input.dateChecked,
        effectiveDate: input.effectiveDate,
        isActive: true,
        isVerified: input.isVerified,
      };

      const existing = await tx.priceVersion.findUnique({
        where: {
          provider_modelId_dateChecked: {
            provider: input.provider,
            modelId: input.modelId,
            dateChecked: input.dateChecked,
          },
        },
      });

      const row = existing
        ? await tx.priceVersion.update({
            where: { id: existing.id },
            data: priceData,
          })
        : await tx.priceVersion.create({
            data: {
              provider: input.provider,
              modelId: input.modelId,
              ...priceData,
            },
          });

      await tx.priceVersion.updateMany({
        where: {
          provider: input.provider,
          modelId: input.modelId,
          id: { not: row.id },
        },
        data: { isActive: false },
      });

      return mapPriceVersionRow(row);
    });
  }

  return { listActiveCatalogue, listPriceHistory, listActiveWithPrevious, recordPriceVersion };
}

/** Default repository bound to the shared Prisma client. */
export const pricingRepository = createPricingRepository();

export const listActiveCatalogue = pricingRepository.listActiveCatalogue;
export const listPriceHistory = pricingRepository.listPriceHistory;
export const listActiveWithPrevious = pricingRepository.listActiveWithPrevious;
export const recordPriceVersion = pricingRepository.recordPriceVersion;

/**
 * Pricing snapshot stored with each report so shared numbers stay reproducible
 * when prices change.
 *
 * The whole active catalogue is stored, not only the models named in the input:
 * routing and downgrade price other tiers, so a used-only snapshot could not
 * reproduce the lever totals. Each row includes its price-version id, effective
 * date and verification flag; `engineVersion` and `disabledLevers` identify the
 * calculation contract.
 *
 * @param {CatalogueModel[]} models full active catalogue
 * @param {string} checkedAt latest catalogue check date (YYYY-MM-DD)
 * @param {string[]} [usedModelKeys] `provider:modelId` keys named by the input
 * @param {{
 *   engineVersion?: string,
 *   meterlineDiscountPercent?: number,
 *   disabledLevers?: string[],
 * }} [options]
 * @returns {Record<string, unknown>}
 */
export function buildPricingSnapshot(models, checkedAt, usedModelKeys = [], options = {}) {
  const meterline = Number.isFinite(options.meterlineDiscountPercent)
    ? options.meterlineDiscountPercent
    : METERLINE_DISCOUNT_PERCENT;
  return {
    snapshotVersion: 2,
    engineVersion: options.engineVersion ?? ENGINE_VERSION,
    checkedAt,
    currency: 'USD',
    pricingUnit: 'per_1m_tokens',
    meterlineDiscountPercent: meterline,
    disabledLevers: Array.isArray(options.disabledLevers) ? [...options.disabledLevers] : [],
    meterlineNote:
      meterline > 0
        ? `The ${meterline}% Meterline committed-capacity discount is a scenario assumption, not a provider-wide offer.`
        : 'The Meterline committed-capacity scenario is disabled for this snapshot.',
    usedModels: [...usedModelKeys].sort(),
    models: models.map((model) => ({
      provider: model.provider,
      modelId: model.modelId,
      displayName: model.displayName,
      tier: model.tier,
      contextWindow: model.contextWindow,
      qualityNotes: model.qualityNotes,
      evidenceUrl: model.evidenceUrl,
      supportsStreaming: model.supportsStreaming,
      supportsTools: model.supportsTools,
      supportsStructuredOutput: model.supportsStructuredOutput,
      inputModalities: model.inputModalities,
      outputModalities: model.outputModalities,
      maxOutputTokens: model.maxOutputTokens,
      inputUsdPer1m: model.inputUsdPer1m,
      outputUsdPer1m: model.outputUsdPer1m,
      cachedInputUsdPer1m: model.cachedInputUsdPer1m,
      batchDiscountPercent: model.batchDiscountPercent,
      supportsCaching: model.supportsCaching,
      supportsBatch: model.supportsBatch,
      pricingUnit: model.pricingUnit,
      sourceUrl: model.sourceUrl,
      dateChecked: model.dateChecked,
      effectiveDate: model.effectiveDate ?? null,
      priceVersionId: model.priceVersionId ?? null,
      isVerified: model.isVerified ?? false,
    })),
  };
}
