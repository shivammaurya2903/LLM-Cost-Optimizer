/**
 * Public report projection.
 *
 * This is an ALLOWLIST sanitizer — public responses are rebuilt field by field,
 * never filtered from a DB row. PII (email, company, role, spend band, IP),
 * raw prompts, notes and internal ids can therefore never leak even if the
 * underlying schema grows. ADR-013.
 */

export const PUBLIC_DISCLAIMER =
  'Estimates are not guarantees. The 20% Meterline committed-capacity discount is an assignment assumption, not a provider-wide offer.';

/**
 * Build the disclaimer for the effective Meterline scenario percent.
 * @param {number} meterlinePercent
 * @returns {string}
 */
export function disclaimerFor(meterlinePercent) {
  if (meterlinePercent === 20) return PUBLIC_DISCLAIMER;
  if (meterlinePercent > 0) {
    return `Estimates are not guarantees. The ${meterlinePercent}% Meterline committed-capacity discount is a scenario assumption, not a provider-wide offer.`;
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
 * @param {unknown} value
 * @returns {number}
 */
function money(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/**
 * @param {unknown} value
 * @returns {number}
 */
function percentage(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/**
 * @param {unknown} options
 */
function sanitizeOptions(options) {
  if (!Array.isArray(options)) return [];
  return options.map((option) => {
    const source = /** @type {Record<string, unknown>} */ (option ?? {});
    return {
      lever: String(source.lever ?? ''),
      monthlySavings: money(source.monthlySavings),
      eligible: Boolean(source.eligible),
      reason: String(source.reason ?? ''),
    };
  });
}

/**
 * @param {unknown} thresholds
 */
function sanitizeThresholds(thresholds) {
  const source = /** @type {Record<string, unknown>} */ (thresholds ?? {});
  const level = source.level === 'high' || source.level === 'limited' ? source.level : 'standard';
  return {
    level,
    highSavings: Boolean(source.highSavings),
    limitedOpportunity: Boolean(source.limitedOpportunity),
  };
}

/**
 * @param {unknown} lines
 */
function sanitizeLines(lines) {
  if (!Array.isArray(lines)) return [];
  return lines.map((line) => {
    const source = /** @type {Record<string, unknown>} */ (line ?? {});
    const levers = /** @type {Record<string, unknown>} */ (source.levers ?? {});
    const eligibility = /** @type {Record<string, unknown>} */ (source.eligibility ?? {});
    const alternative = /** @type {Record<string, unknown>|null} */ (source.alternativeModel ?? null);

    return {
      index: Number(source.index ?? 0),
      provider: String(source.provider ?? ''),
      modelId: String(source.modelId ?? ''),
      displayName: String(source.displayName ?? ''),
      baselineMonthlyCost: money(source.baselineMonthlyCost),
      optimizedMonthlyCost: money(source.optimizedMonthlyCost),
      monthlySavings: money(source.monthlySavings),
      levers: Object.fromEntries(LEVER_KEYS.map((key) => [key, money(levers[key])])),
      eligibility: Object.fromEntries(
        ['routing', 'caching', 'batch'].map((key) => {
          const entry = /** @type {Record<string, unknown>} */ (eligibility[key] ?? {});
          return [key, { eligible: Boolean(entry.eligible), reason: String(entry.reason ?? '') }];
        }),
      ),
      alternativeModel: alternative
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
  const results = /** @type {Record<string, any>} */ (reportRow.resultsSnapshot ?? {});
  const levers = /** @type {Record<string, unknown>} */ (results.levers ?? {});
  const createdAt =
    reportRow.createdAt instanceof Date
      ? reportRow.createdAt.toISOString()
      : String(reportRow.createdAt ?? '');
  const expiresAt = reportRow.expiresAt
    ? reportRow.expiresAt instanceof Date
      ? reportRow.expiresAt.toISOString()
      : String(reportRow.expiresAt)
    : null;
  const meterlinePercent = Number(reportRow.meterlineDiscountPercent ?? 20);
  const disabledLevers = Array.isArray(results.disabledLevers)
    ? results.disabledLevers.map((item) => String(item)).slice(0, 5)
    : [];

  return {
    publicId: String(reportRow.publicId ?? ''),
    createdAt,
    expiresAt,
    currency: String(reportRow.currency ?? 'USD'),
    baselineMonthlyCost: money(Number(reportRow.baselineMonthlyCost)),
    optimizedMonthlyCost: money(Number(reportRow.optimizedMonthlyCost)),
    monthlySavings: money(Number(reportRow.monthlySavings)),
    annualSavings: money(Number(reportRow.annualSavings)),
    savingsPercentage: percentage(Number(reportRow.savingsPercentage)),
    meterlineDiscountPercent: Number.isFinite(meterlinePercent) ? meterlinePercent : 0,
    pricingCheckedAt: results.pricingCheckedAt ? String(results.pricingCheckedAt) : null,
    calculation: {
      engineVersion: results.engineVersion ? String(results.engineVersion) : null,
      pricingCheckedAt: results.pricingCheckedAt ? String(results.pricingCheckedAt) : null,
      meterlineDiscountPercent: Number.isFinite(meterlinePercent) ? meterlinePercent : 0,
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
    disclaimer: disclaimerFor(Number.isFinite(meterlinePercent) ? meterlinePercent : 0),
  };
}
