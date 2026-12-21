/**
 * Public report projection.
 *
 * This is an ALLOWLIST sanitizer — public responses are rebuilt field by field,
 * never filtered from a DB row. PII (email, company, role, spend band, IP),
 * raw prompts, notes and internal ids can therefore never leak even if the
 * underlying schema grows. ADR-013.
 */

import { toBooleanFlag, toFiniteNumber } from '@tokenpilot/shared';

export const PUBLIC_DISCLAIMER =
  'Estimates are not guarantees. The 20% Meterline committed-capacity discount is an assignment assumption, not a provider-wide offer.';

/**
 * Build the disclaimer for the effective Meterline scenario percent.
 * @param {number|string} meterlinePercent
 * @returns {string}
 */
export function disclaimerFor(meterlinePercent) {
  const percent = toFiniteNumber(meterlinePercent, 0);
  if (percent === 20) return PUBLIC_DISCLAIMER;
  if (percent > 0) {
    return `Estimates are not guarantees. The ${percent}% Meterline committed-capacity discount is a scenario assumption, not a provider-wide offer.`;
  }
  return 'Estimates are not guarantees. The Meterline committed-capacity scenario is disabled.';
}

/**
 * Public availability check for a report row. Returns null when available, or
 * the reason it must not be served. Used by the public lookup path.
 * @param {Record<string, any>|null|undefined} reportRow
 * @param {Date} [now]
 * @returns {'revoked'|'expired'|null}
 */
export function reportUnavailableReason(reportRow, now = new Date()) {
  if (!reportRow) return null;
  if (reportRow.revokedAt) return 'revoked';
  if (reportRow.expiresAt) {
    const expires =
      reportRow.expiresAt instanceof Date
        ? reportRow.expiresAt
        : new Date(reportRow.expiresAt);
    if (!Number.isNaN(expires.getTime()) && expires.getTime() <= now.getTime()) {
      return 'expired';
    }
  }
  return null;
}

const LEVER_KEYS = ['routing', 'downgrade', 'caching', 'batch', 'meterline'];

/**
 * PostgreSQL JSONB is normally returned as an object, but imported/legacy rows
 * can contain a JSON string. Always project from a safe object.
 * @param {unknown} value
 * @returns {Record<string, any>}
 */
function asObject(value) {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === 'object' && !Array.isArray(value)
    ? /** @type {Record<string, any>} */ (value)
    : {};
}

/**
 * Return the first value that can be coerced to a finite number.
 * @param {unknown[]} values
 * @param {number} [fallback]
 * @returns {number}
 */
function firstFinite(values, fallback = 0) {
  for (const value of values) {
    const numeric = toFiniteNumber(value, Number.NaN);
    if (Number.isFinite(numeric)) return numeric;
  }
  return fallback;
}

/**
 * @param {unknown} value
 * @returns {number}
 */
function money(value) {
  return toFiniteNumber(value, 0);
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function flag(value) {
  return toBooleanFlag(value, false) === true;
}

/**
 * @param {unknown} options
 */
function sanitizeOptions(options) {
  if (!Array.isArray(options)) return [];
  return options.map((option) => {
    const source = asObject(option);
    return {
      lever: String(source.lever ?? ''),
      monthlySavings: money(source.monthlySavings),
      eligible: flag(source.eligible),
      reason: String(source.reason ?? ''),
    };
  });
}

/**
 * @param {unknown} thresholds
 */
function sanitizeThresholds(thresholds) {
  const source = asObject(thresholds);
  const level = source.level === 'high' || source.level === 'limited' ? source.level : 'standard';
  return {
    level,
    highSavings: flag(source.highSavings),
    limitedOpportunity: flag(source.limitedOpportunity),
  };
}

/**
 * @param {unknown} lines
 */
function sanitizeLines(lines) {
  if (!Array.isArray(lines)) return [];
  return lines.map((line) => {
    const source = asObject(line);
    const levers = asObject(source.levers);
    const eligibility = asObject(source.eligibility);
    const alternative = asObject(source.alternativeModel);
    const hasAlternative = Object.keys(alternative).length > 0;
    const baselineMonthlyCost = money(source.baselineMonthlyCost);
    const optimizedMonthlyCost = money(source.optimizedMonthlyCost);
    const rawMonthlySavings = source.monthlySavings;
    const monthlySavings =
      rawMonthlySavings === null || rawMonthlySavings === undefined || rawMonthlySavings === ''
        ? money(baselineMonthlyCost - optimizedMonthlyCost)
        : money(rawMonthlySavings);

    return {
      index: Math.max(0, Math.trunc(toFiniteNumber(source.index, 0))),
      provider: String(source.provider ?? ''),
      modelId: String(source.modelId ?? ''),
      displayName: String(source.displayName ?? ''),
      baselineMonthlyCost,
      optimizedMonthlyCost,
      monthlySavings,
      levers: Object.fromEntries(LEVER_KEYS.map((key) => [key, money(levers[key])])),
      eligibility: Object.fromEntries(
        ['routing', 'caching', 'batch'].map((key) => {
          const entry = asObject(eligibility[key]);
          return [key, { eligible: flag(entry.eligible), reason: String(entry.reason ?? '') }];
        }),
      ),
      alternativeModel: hasAlternative
        ? {
            modelId: String(alternative.modelId ?? ''),
            displayName: String(alternative.displayName ?? ''),
            monthlyCost: money(alternative.monthlyCost),
          }
        : null,
      assumptions: Array.isArray(source.assumptions)
        ? source.assumptions.map((item) => String(item)).slice(0, 10)
        : [],
      explanation: String(source.explanation ?? ''),
    };
  });
}

/**
 * @param {Record<string, any>} reportRow Prisma Report row (or create() result)
 * @returns {Record<string, unknown>} privacy-safe public report
 */
export function sanitizePublicReport(reportRow) {
  const row = asObject(reportRow);
  const results = asObject(row.resultsSnapshot);
  const levers = asObject(results.levers);
  const createdAt =
    row.createdAt instanceof Date
      ? row.createdAt.toISOString()
      : String(row.createdAt ?? '');
  const expiresAt = row.expiresAt
    ? row.expiresAt instanceof Date
      ? row.expiresAt.toISOString()
      : String(row.expiresAt)
    : null;

  const baselineMonthlyCost = firstFinite(
    [row.baselineMonthlyCost, results.baselineMonthlyCost],
    0,
  );
  const optimizedMonthlyCost = firstFinite(
    [row.optimizedMonthlyCost, results.optimizedMonthlyCost],
    0,
  );
  const monthlySavings = firstFinite(
    [row.monthlySavings, results.monthlySavings],
    money(baselineMonthlyCost - optimizedMonthlyCost),
  );
  const annualSavings = firstFinite(
    [row.annualSavings, results.annualSavings],
    money(monthlySavings * 12),
  );
  const savingsPercentage = firstFinite(
    [row.savingsPercentage, results.savingsPercentage],
    baselineMonthlyCost > 0 ? (monthlySavings / baselineMonthlyCost) * 100 : 0,
  );
  const meterlinePercent = firstFinite(
    [row.meterlineDiscountPercent, results.meterlineDiscountPercent],
    20,
  );
  const disabledLevers = Array.isArray(results.disabledLevers)
    ? results.disabledLevers.map((item) => String(item)).slice(0, 5)
    : [];

  return {
    publicId: String(row.publicId ?? ''),
    createdAt,
    expiresAt,
    currency: String(row.currency ?? 'USD'),
    baselineMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings,
    savingsPercentage: money(savingsPercentage),
    meterlineDiscountPercent: meterlinePercent,
    pricingCheckedAt: results.pricingCheckedAt ? String(results.pricingCheckedAt) : null,
    calculation: {
      engineVersion: results.engineVersion ? String(results.engineVersion) : null,
      pricingCheckedAt: results.pricingCheckedAt ? String(results.pricingCheckedAt) : null,
      meterlineDiscountPercent: meterlinePercent,
      disabledLevers,
    },
    levers: Object.fromEntries(LEVER_KEYS.map((key) => [key, money(levers[key])])),
    options: sanitizeOptions(results.options),
    topOptions: sanitizeOptions(results.topOptions),
    thresholds: sanitizeThresholds(results.thresholds),
    lines: sanitizeLines(results.lines),
    assumptions: Array.isArray(results.assumptions)
      ? results.assumptions.map((item) => String(item)).slice(0, 10)
      : [],
    disclaimer: disclaimerFor(meterlinePercent),
  };
}
