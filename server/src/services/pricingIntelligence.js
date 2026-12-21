/**
 * Pure pricing-intelligence helpers: freshness assessment, version diffs and
 * manual-update validation. No I/O or clock inside the pure functions; callers
 * pass `now` explicitly.
 */

import { PRICING_STALE_AFTER_DAYS, toBooleanFlag, toFiniteNumber } from '@tokenpilot/shared';

const MS_PER_DAY = 86_400_000;

/**
 * Strictly parse a YYYY-MM-DD calendar date into a UTC midnight Date.
 * Rejects impossible dates such as 2026-02-30.
 * @param {unknown} value
 * @returns {Date|null}
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  if (parsed.toISOString().slice(0, 10) !== value) return null;
  return parsed;
}

/**
 * Today's UTC date as YYYY-MM-DD.
 * @param {Date} now
 * @returns {string}
 */
export function utcDateString(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/**
 * Assess how old a price check is.
 * @param {string|Date|null|undefined} dateChecked
 * @param {Date} [now]
 * @param {number} [maxAgeDays]
 * @returns {{
 *   status: 'fresh'|'stale'|'unknown',
 *   dateChecked: string|null,
 *   ageDays: number|null,
 *   maxAgeDays: number,
 * }}
 */
export function assessPricingFreshness(
  dateChecked,
  now = new Date(),
  maxAgeDays = PRICING_STALE_AFTER_DAYS,
) {
  const safeMax =
    Number.isFinite(maxAgeDays) && maxAgeDays >= 0
      ? Math.floor(maxAgeDays)
      : PRICING_STALE_AFTER_DAYS;
  let checked = null;
  if (dateChecked instanceof Date && !Number.isNaN(dateChecked.getTime())) {
    checked = new Date(
      Date.UTC(dateChecked.getUTCFullYear(), dateChecked.getUTCMonth(), dateChecked.getUTCDate()),
    );
  } else if (typeof dateChecked === 'string') {
    const iso = dateChecked.trim().slice(0, 10);
    checked = parseIsoDate(iso);
  }

  if (!checked) {
    return {
      status: 'unknown',
      dateChecked: null,
      ageDays: null,
      maxAgeDays: safeMax,
    };
  }

  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const rawAge = Math.floor((todayUtc.getTime() - checked.getTime()) / MS_PER_DAY);
  const ageDays = Math.max(0, rawAge);
  return {
    status: ageDays > safeMax ? 'stale' : 'fresh',
    dateChecked: checked.toISOString().slice(0, 10),
    ageDays,
    maxAgeDays: safeMax,
  };
}

/**
 * Summarize freshness across the catalogue.
 * @param {Array<{freshness?: {status: string}}>} models models with attached freshness
 * @param {Date} [now]
 * @param {number} [maxAgeDays]
 */
export function summarizeFreshness(models, now = new Date(), maxAgeDays = PRICING_STALE_AFTER_DAYS) {
  let freshCount = 0;
  let staleCount = 0;
  let unknownCount = 0;
  for (const model of models) {
    const freshness = model.freshness ?? assessPricingFreshness(null, now, maxAgeDays);
    if (freshness.status === 'fresh') freshCount += 1;
    else if (freshness.status === 'stale') staleCount += 1;
    else unknownCount += 1;
  }

  let status = 'unknown';
  if (freshCount > 0 && staleCount === 0 && unknownCount === 0) status = 'fresh';
  else if (staleCount > 0 && freshCount === 0 && unknownCount === 0) status = 'stale';
  else if (freshCount > 0 || staleCount > 0) status = 'mixed';

  return {
    status,
    freshCount,
    staleCount,
    unknownCount,
    reviewedCount: freshCount + staleCount + unknownCount,
    staleAfterDays: maxAgeDays,
  };
}

/**
 * Diff two price versions. Returns only fields that changed. Percentage change
 * is computed for numeric fields with a positive previous value.
 * @param {Record<string, any>|null|undefined} previous
 * @param {Record<string, any>|null|undefined} current
 * @returns {{changed: boolean, changes: Array<{field: string, previous: any, current: any, percentChange: number|null}>}}
 */
export function diffPriceVersions(previous, current) {
  if (!previous || !current) return { changed: false, changes: [] };

  const numericFields = [
    'inputUsdPer1m',
    'outputUsdPer1m',
    'cachedInputUsdPer1m',
    'batchDiscountPercent',
  ];
  const booleanFields = ['supportsCaching', 'supportsBatch', 'isVerified'];

  /** @type {Array<{field: string, previous: any, current: any, percentChange: number|null}>} */
  const changes = [];

  for (const field of numericFields) {
    const rawBefore = previous[field];
    const rawAfter = current[field];
    const before =
      rawBefore === null || rawBefore === undefined || rawBefore === ''
        ? null
        : toFiniteNumber(rawBefore, Number.NaN);
    const after =
      rawAfter === null || rawAfter === undefined || rawAfter === ''
        ? null
        : toFiniteNumber(rawAfter, Number.NaN);
    const normalizedBefore = before !== null && Number.isFinite(before) ? before : null;
    const normalizedAfter = after !== null && Number.isFinite(after) ? after : null;
    if (normalizedBefore === normalizedAfter) continue;
    const percentChange =
      normalizedBefore !== null && normalizedAfter !== null && normalizedBefore > 0
        ? Math.round(((normalizedAfter - normalizedBefore) / normalizedBefore) * 100 * 100) / 100
        : null;
    changes.push({
      field,
      previous: normalizedBefore,
      current: normalizedAfter,
      percentChange,
    });
  }

  for (const field of booleanFields) {
    const before = toBooleanFlag(previous[field], false) === true;
    const after = toBooleanFlag(current[field], false) === true;
    if (before === after) continue;
    changes.push({ field, previous: before, current: after, percentChange: null });
  }

  return { changed: changes.length > 0, changes };
}

/**
 * Validate an administrative manual price-version update. Returns a list of
 * user-safe validation errors; empty list means valid.
 * @param {Record<string, any>} input
 * @param {Date} [now]
 * @returns {Array<{field: string, message: string}>}
 */
export function validateAdminPricingInput(input, now = new Date()) {
  const errors = [];
  const add = (field, message) => errors.push({ field, message });

  const inputPrice = Number(input.inputUsdPer1m);
  const outputPrice = Number(input.outputUsdPer1m);
  const cached =
    input.cachedInputUsdPer1m === null || input.cachedInputUsdPer1m === undefined
      ? null
      : Number(input.cachedInputUsdPer1m);
  const batch = Number(input.batchDiscountPercent ?? 0);

  if (!Number.isFinite(inputPrice) || inputPrice < 0) {
    add('inputUsdPer1m', 'Input price must be non-negative.');
  }
  if (!Number.isFinite(outputPrice) || outputPrice < 0) {
    add('outputUsdPer1m', 'Output price must be non-negative.');
  }
  if (cached !== null) {
    if (!Number.isFinite(cached) || cached < 0) {
      add('cachedInputUsdPer1m', 'Cached-input price must be non-negative or null.');
    } else if (Number.isFinite(inputPrice) && cached >= inputPrice) {
      add(
        'cachedInputUsdPer1m',
        'Cached-input price must be lower than the standard input price to represent a caching discount.',
      );
    }
  }
  if (!Number.isFinite(batch) || batch < 0 || batch > 100) {
    add('batchDiscountPercent', 'Batch discount must be between 0 and 100.');
  }

  if (input.supportsCaching === true && cached === null) {
    add('supportsCaching', 'Caching requires a documented cached-input price.');
  }
  if (input.supportsCaching === false && cached !== null) {
    add('supportsCaching', 'A cached-input price requires supportsCaching=true.');
  }
  if (input.supportsBatch === true && !(batch > 0)) {
    add('supportsBatch', 'Batch support requires a positive batch discount.');
  }
  if (input.supportsBatch === false && batch > 0) {
    add('supportsBatch', 'A positive batch discount requires supportsBatch=true.');
  }

  if (typeof input.sourceUrl !== 'string' || !/^https?:\/\//i.test(input.sourceUrl)) {
    add('sourceUrl', 'A valid http(s) source URL is required for provenance.');
  }

  const dateChecked = input.dateChecked ?? null;
  if (dateChecked !== null) {
    const parsed = parseIsoDate(dateChecked);
    if (!parsed) {
      add('dateChecked', 'dateChecked must be a valid YYYY-MM-DD date.');
    } else if (parsed.getTime() > new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).getTime()) {
      add('dateChecked', 'dateChecked cannot be in the future.');
    }
  }

  const effectiveDate = input.effectiveDate ?? null;
  if (effectiveDate !== null && !parseIsoDate(effectiveDate)) {
    add('effectiveDate', 'effectiveDate must be a valid YYYY-MM-DD date.');
  }

  return errors;
}
