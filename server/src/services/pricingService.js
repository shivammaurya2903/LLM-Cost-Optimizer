import { ERROR_CODES, toBooleanFlag, toFiniteNumber } from '@tokenpilot/shared';

import { env } from '../config/env.js';
import { HttpError } from '../lib/httpError.js';
import { pricingRepository } from '../repositories/pricingRepository.js';
import {
  assessPricingFreshness,
  diffPriceVersions,
  parseIsoDate,
  summarizeFreshness,
  utcDateString,
  validateAdminPricingInput,
} from './pricingIntelligence.js';

/**
 * @param {Array<{dateChecked?: string|null}>} models
 * @returns {string|null}
 */
function latestDateChecked(models) {
  let latest = null;
  for (const model of models) {
    if (typeof model.dateChecked === 'string' && model.dateChecked > (latest ?? '')) {
      latest = model.dateChecked;
    }
  }
  return latest;
}

/**
 * Pricing intelligence service: public catalogue with freshness/verification,
 * version history, change detection and validated manual admin updates.
 * Dependencies are injectable for tests without a database.
 * @param {{
 *   repository?: {
 *     listActiveCatalogue: () => Promise<any[]>,
 *     listPriceHistory: (provider: string, modelId: string) => Promise<any[]>,
 *     listActiveWithPrevious: (limit: number) => Promise<Array<{current: any, previous: any|null}>>,
 *     recordPriceVersion: (input: any) => Promise<any>,
 *   },
 *   now?: () => Date,
 *   staleAfterDays?: number,
 *   meterlineDiscountPercent?: number,
 * }} [options]
 */
export function createPricingService({
  repository = pricingRepository,
  now = () => new Date(),
  staleAfterDays = env.PRICING_STALE_AFTER_DAYS,
  meterlineDiscountPercent = env.METERLINE_DISCOUNT_PERCENT,
} = {}) {
  /**
   * Public price catalogue used by the workload form, pricing page and router.
   * Adds per-model freshness and verification state without mutating stored data.
   */
  async function getPublicCatalogue() {
    const timestamp = now();
    const models = await repository.listActiveCatalogue();
    const enriched = models.map((model) => ({
      ...model,
      freshness: assessPricingFreshness(model.dateChecked, timestamp, staleAfterDays),
      isVerified: toBooleanFlag(model.isVerified, false) === true,
    }));
    const freshness = summarizeFreshness(enriched, timestamp, staleAfterDays);
    const verifiedCount = enriched.filter((model) => model.isVerified).length;
    const meterline = toFiniteNumber(meterlineDiscountPercent, 0);
    const meterlineNote =
      meterline > 0
        ? `The ${meterline}% Meterline committed-capacity discount is a configurable scenario assumption, not a provider-wide offer.`
        : 'The Meterline committed-capacity scenario is disabled.';

    return {
      models: enriched,
      dateChecked: latestDateChecked(enriched),
      freshness: { ...freshness, verifiedCount },
      pricingUnit: 'per_1m_tokens',
      currency: 'USD',
      meterlineDiscountPercent: meterline,
      assumptions: [
        'Routing eligibility is a documented task-type × quality-requirement heuristic, not measured traffic.',
        'Caching applies only where the provider documents a cached-input price.',
        'Batch applies only where the provider documents batch pricing; batch and caching are not stacked.',
        meterlineNote,
        `Dated prices older than ${freshness.staleAfterDays} days are flagged stale; stale prices are shown, not silently replaced.`,
      ],
    };
  }

  /**
   * Version history and change list for one provider/model.
   * @param {string} provider
   * @param {string} modelId
   */
  async function getModelHistory(provider, modelId) {
    const versions = await repository.listPriceHistory(provider, modelId);
    if (versions.length === 0) {
      throw new HttpError(
        404,
        ERROR_CODES.NOT_FOUND,
        'No price versions were found for that provider and model.',
      );
    }

    const changes = [];
    for (let index = 0; index < versions.length - 1; index += 1) {
      const current = versions[index];
      const previous = versions[index + 1];
      const diff = diffPriceVersions(previous, current);
      if (!diff.changed) continue;
      changes.push({
        fromVersionId: previous.priceVersionId,
        toVersionId: current.priceVersionId,
        fromDateChecked: previous.dateChecked,
        toDateChecked: current.dateChecked,
        changes: diff.changes,
      });
    }

    return {
      provider,
      modelId,
      versions,
      changes,
      freshness: assessPricingFreshness(versions[0].dateChecked, now(), staleAfterDays),
    };
  }

  /**
   * Recent changes between each active price version and its preceding version.
   * Models with only one recorded version are omitted (no change to report).
   * @param {number} [limit]
   */
  async function getRecentChanges(limit = 50) {
    const safeLimit = Math.min(Math.max(Math.trunc(Number(limit)) || 50, 1), 200);
    const pairs = await repository.listActiveWithPrevious(safeLimit);
    const changes = [];
    for (const pair of pairs) {
      if (!pair?.current || !pair?.previous) continue;
      const diff = diffPriceVersions(pair.previous, pair.current);
      if (!diff.changed) continue;
      changes.push({
        provider: pair.current.provider,
        modelId: pair.current.modelId,
        displayName: pair.current.displayName,
        fromVersionId: pair.previous.priceVersionId,
        toVersionId: pair.current.priceVersionId,
        fromDateChecked: pair.previous.dateChecked,
        toDateChecked: pair.current.dateChecked,
        changes: diff.changes,
      });
    }
    return { changes, checkedAt: utcDateString(now()) };
  }

  /**
   * Record a validated dated price version (manual update or correction).
   * Historical versions are preserved; older versions are deactivated.
   * @param {Record<string, any>} input
   */
  async function applyAdminPricingUpdate(input) {
    const timestamp = now();
    const errors = validateAdminPricingInput(input, timestamp);
    if (errors.length > 0) {
      throw new HttpError(
        422,
        ERROR_CODES.VALIDATION_FAILED,
        'The price update contains invalid or inconsistent values.',
        errors,
      );
    }

    const dateChecked = input.dateChecked ?? utcDateString(timestamp);
    const effectiveDate = input.effectiveDate ?? dateChecked;
    const cachedInputUsdPer1m =
      input.cachedInputUsdPer1m === undefined ? null : input.cachedInputUsdPer1m;
    const batchDiscountPercent =
      input.batchDiscountPercent === undefined ? 0 : input.batchDiscountPercent;

    return repository.recordPriceVersion({
      provider: input.provider,
      modelId: input.modelId,
      displayName: input.displayName,
      tier: input.tier,
      inputUsdPer1m: input.inputUsdPer1m,
      outputUsdPer1m: input.outputUsdPer1m,
      cachedInputUsdPer1m,
      batchDiscountPercent,
      supportsCaching:
        input.supportsCaching === undefined
          ? cachedInputUsdPer1m !== null
          : input.supportsCaching,
      supportsBatch:
        input.supportsBatch === undefined
          ? batchDiscountPercent > 0
          : input.supportsBatch,
      sourceUrl: input.sourceUrl,
      dateChecked: parseIsoDate(dateChecked),
      effectiveDate: parseIsoDate(effectiveDate),
      isVerified: input.isVerified === true,
    });
  }

  return { getPublicCatalogue, getModelHistory, getRecentChanges, applyAdminPricingUpdate };
}

/** Default pricing service bound to Prisma, clock and environment config. */
export const pricingService = createPricingService();

/**
 * Public price catalogue used by the workload form and shown with dated sources.
 */
export function getPublicCatalogue() {
  return pricingService.getPublicCatalogue();
}

/**
 * @param {string} provider
 * @param {string} modelId
 */
export function getModelHistory(provider, modelId) {
  return pricingService.getModelHistory(provider, modelId);
}

/**
 * @param {number} [limit]
 */
export function getRecentChanges(limit) {
  return pricingService.getRecentChanges(limit);
}

/**
 * @param {Record<string, any>} input
 */
export function applyAdminPricingUpdate(input) {
  return pricingService.applyAdminPricingUpdate(input);
}
