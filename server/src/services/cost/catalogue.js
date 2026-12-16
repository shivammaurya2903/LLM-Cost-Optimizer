/**
 * Deterministic model-catalogue queries used by the cost pipeline.
 *
 * The engine is pure: it never loads prices itself. Callers pass the active
 * priced catalogue (one entry per model, see ADR-004) and these helpers index it
 * in a stable order. Tier selection is based only on documented list prices:
 * lowest input price first, then model id alphabetically.
 */

import { toFiniteNumber } from './money.js';

/**
 * A priced catalogue model as supplied by the report/pricing service. Prices
 * may be numbers or numeric strings (Prisma DECIMAL serialisation); the money
 * helpers coerce them.
 *
 * @typedef {Object} CatalogueModel
 * @property {string} provider
 * @property {string} modelId
 * @property {string} displayName
 * @property {string} tier one of flagship|mid|small at runtime (kept as string so
 *   untyped catalogue rows remain assignable under checkJs)
 * @property {number|string} inputUsdPer1m
 * @property {number|string} outputUsdPer1m
 * @property {number|string|null} [cachedInputUsdPer1m]
 * @property {boolean} [supportsCaching]
 * @property {boolean} [supportsBatch]
 * @property {number|string} [batchDiscountPercent]
 * @property {string|Date} [dateChecked]
 */

/** @typedef {CatalogueModel[]|ReadonlyMap<string, CatalogueModel>} CatalogueSource */

/**
 * Stable composite key for provider + model id.
 *
 * @param {string} provider
 * @param {string} modelId
 * @returns {string}
 */
export function catalogueKey(provider, modelId) {
  return `${provider}\u0000${modelId}`;
}

/**
 * Build a provider/model index from a catalogue array. Malformed entries are
 * skipped rather than making the engine throw on unrelated rows.
 *
 * @param {CatalogueModel[]} models
 * @returns {Map<string, CatalogueModel>}
 */
export function buildCatalogueIndex(models) {
  const index = new Map();
  if (!Array.isArray(models)) return index;
  for (const model of models) {
    if (!model || typeof model !== 'object') continue;
    if (typeof model.provider !== 'string' || typeof model.modelId !== 'string') continue;
    index.set(catalogueKey(model.provider, model.modelId), model);
  }
  return index;
}

/**
 * Find one model. Accepts either a catalogue array or an index created by
 * `buildCatalogueIndex`; returns null when absent (the pipeline decides the
 * error code).
 *
 * @param {CatalogueSource|null|undefined} models
 * @param {string} provider
 * @param {string} modelId
 * @returns {CatalogueModel|null}
 */
export function findModel(models, provider, modelId) {
  if (!models) return null;
  if (models instanceof Map) {
    return models.get(catalogueKey(provider, modelId)) || null;
  }
  if (!Array.isArray(models)) return null;

  // Deliberately a direct scan: no hidden cache state, so the result always
  // reflects the caller's current catalogue array.
  for (const model of models) {
    if (!model || model.provider !== provider || model.modelId !== modelId) continue;
    return model;
  }
  return null;
}

/**
 * Deterministically choose a provider's model for a tier: lowest documented
 * input price, then lowest model id. Returns null when the provider does not
 * document that tier.
 *
 * @param {CatalogueSource|null|undefined} models
 * @param {string} provider
 * @param {'flagship'|'mid'|'small'} tier
 * @returns {CatalogueModel|null}
 */
export function chooseTierModel(models, provider, tier) {
  if (!models) return null;
  const entries = models instanceof Map ? Array.from(models.values()) : models;
  if (!Array.isArray(entries)) return null;

  /** @type {CatalogueModel|null} */
  let best = null;
  let bestPrice = Number.POSITIVE_INFINITY;

  for (const model of entries) {
    if (!model || model.provider !== provider || model.tier !== tier) continue;
    const price = toFiniteNumber(model.inputUsdPer1m, Number.NaN);
    if (!Number.isFinite(price) || price < 0) continue;
    if (
      best === null ||
      price < bestPrice ||
      (price === bestPrice && String(model.modelId) < String(best.modelId))
    ) {
      best = model;
      bestPrice = price;
    }
  }

  return best;
}

/**
 * The informational full-switch target one tier below a selected model:
 * flagship -> mid (small when no mid exists), mid -> small, small -> null.
 *
 * @param {CatalogueSource|null|undefined} models
 * @param {CatalogueModel|null|undefined} selected
 * @returns {CatalogueModel|null}
 */
export function alternativeTarget(models, selected) {
  if (!selected || !models) return null;
  const provider = selected.provider;

  if (selected.tier === 'flagship') {
    return chooseTierModel(models, provider, 'mid') || chooseTierModel(models, provider, 'small');
  }
  if (selected.tier === 'mid') {
    return chooseTierModel(models, provider, 'small');
  }
  return null;
}

const ISO_DATE_PREFIX = /^(\d{4}-\d{2}-\d{2})/;

/**
 * Normalise a catalogue `dateChecked` value to YYYY-MM-DD.
 *
 * Dates are supplied by the caller; the engine never reads the current clock.
 *
 * @param {string|Date|undefined|null} value
 * @returns {string} YYYY-MM-DD, or '' when unavailable/unparseable
 */
export function normaliseDateChecked(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '';
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string') {
    const match = ISO_DATE_PREFIX.exec(value.trim());
    return match ? match[1] : '';
  }
  return '';
}

/**
 * Latest (lexicographically greatest ISO date) dateChecked among the supplied
 * models. Used for the report's `pricingCheckedAt` field.
 *
 * @param {Array<CatalogueModel|null|undefined>} models
 * @returns {string} YYYY-MM-DD, or '' when no model carries a date
 */
export function latestDateChecked(models) {
  let latest = '';
  for (const model of models) {
    if (!model) continue;
    const date = normaliseDateChecked(model.dateChecked);
    if (date > latest) latest = date;
  }
  return latest;
}
