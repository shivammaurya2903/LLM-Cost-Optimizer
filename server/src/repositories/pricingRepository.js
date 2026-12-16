import { prisma } from '../lib/prisma.js';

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
 */

/**
 * Loads the currently active price versions joined with tier metadata.
 * All access is parameterized through Prisma.
 * @returns {Promise<CatalogueModel[]>}
 */
export async function listActiveCatalogue() {
  const [prices, tiers] = await Promise.all([
    prisma.priceVersion.findMany({
      where: { isActive: true },
      orderBy: [{ provider: 'asc' }, { modelId: 'asc' }],
    }),
    prisma.modelTier.findMany({
      orderBy: [{ provider: 'asc' }, { modelId: 'asc' }],
    }),
  ]);

  /** @type {Map<string, { tier: 'flagship'|'mid'|'small'|null, contextWindow: number|null, qualityNotes: string|null, evidenceUrl: string|null }>} */
  const tierMap = new Map();
  for (const tier of tiers) {
    tierMap.set(`${tier.provider}:${tier.modelId}`, {
      tier: /** @type {'flagship'|'mid'|'small'|null} */ (tier.tier),
      contextWindow: tier.contextWindow,
      qualityNotes: tier.qualityNotes,
      evidenceUrl: tier.evidenceUrl,
    });
  }

  return prices.map((price) => {
    const meta = tierMap.get(`${price.provider}:${price.modelId}`);
    return {
      provider: price.provider,
      modelId: price.modelId,
      displayName: price.displayName,
      tier: meta ? meta.tier : null,
      contextWindow: meta ? meta.contextWindow : null,
      qualityNotes: meta ? meta.qualityNotes : null,
      evidenceUrl: meta ? meta.evidenceUrl : null,
      inputUsdPer1m: Number(price.inputUsdPer1m),
      outputUsdPer1m: Number(price.outputUsdPer1m),
      cachedInputUsdPer1m:
        price.cachedInputUsdPer1m === null ? null : Number(price.cachedInputUsdPer1m),
      supportsCaching: price.supportsCaching,
      supportsBatch: price.supportsBatch,
      batchDiscountPercent: Number(price.batchDiscountPercent),
      pricingUnit: price.pricingUnit,
      sourceUrl: price.sourceUrl,
      dateChecked: price.dateChecked.toISOString().slice(0, 10),
    };
  });
}

/**
 * Pricing snapshot for a set of models, stored with each report so shared
 * numbers stay reproducible when prices change.
 * @param {CatalogueModel[]} models
 * @param {string} checkedAt
 * @returns {Record<string, unknown>}
 */
export function buildPricingSnapshot(models, checkedAt) {
  return {
    checkedAt,
    currency: 'USD',
    pricingUnit: 'per_1m_tokens',
    meterlineDiscountPercent: 20,
    meterlineNote:
      'The 20% Meterline committed-capacity discount is an assignment assumption, not a provider-wide offer.',
    models: models.map((model) => ({
      provider: model.provider,
      modelId: model.modelId,
      displayName: model.displayName,
      inputUsdPer1m: model.inputUsdPer1m,
      outputUsdPer1m: model.outputUsdPer1m,
      cachedInputUsdPer1m: model.cachedInputUsdPer1m,
      batchDiscountPercent: model.batchDiscountPercent,
      supportsCaching: model.supportsCaching,
      supportsBatch: model.supportsBatch,
      pricingUnit: model.pricingUnit,
      sourceUrl: model.sourceUrl,
      dateChecked: model.dateChecked,
    })),
  };
}
