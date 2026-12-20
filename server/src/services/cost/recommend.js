/**
 * Aggregation, ranking and contract conversion for the cost engine.
 *
 * Everything here is pure and deterministic. Internal totals stay in integer
 * nano-USD; only the contract surface is converted to USD numbers with six
 * decimal places.
 */

import { METERLINE_DISCOUNT_PERCENT } from '@tokenpilot/shared';

import { CostEngineError } from './errors.js';
import { nanoToUsd } from './money.js';

/** @typedef {import('./pipeline.js').LineAnalysis} LineAnalysis */
/** @typedef {import('./pipeline.js').LeverEligibility} LeverEligibility */

/** The four optimization levers presented as options (Meterline is separate). */
/** @type {ReadonlyArray<'routing'|'downgrade'|'caching'|'batch'>} */
export const OPTION_LEVERS = Object.freeze(['routing', 'downgrade', 'caching', 'batch']);

/** Display labels used in explanation text. */
export const LEVER_LABELS = Object.freeze({
  routing: 'request routing',
  downgrade: 'model downgrade',
  caching: 'cached-input pricing',
  batch: 'batch pricing',
});

/**
 * @typedef {Object} LeverTotalsNano
 * @property {number} routing
 * @property {number} downgrade
 * @property {number} caching
 * @property {number} batch
 * @property {number} meterline
 */

/**
 * @typedef {Object} AggregateResult
 * @property {number} baselineNano
 * @property {number} optimizedNano
 * @property {number} savingsNano
 * @property {LeverTotalsNano} leversNano
 */

/**
 * Add two nano-USD values while proving the result is still an exactly
 * representable safe integer. A workload outside the supported range fails with
 * COST_RANGE instead of returning silently rounded money.
 *
 * @param {number} total
 * @param {number} value
 * @param {string} label
 * @returns {number}
 */
function addChecked(total, value, label) {
  const next = total + value;
  if (!Number.isSafeInteger(next)) {
    throw new CostEngineError(
      'COST_RANGE',
      `The report exceeds the supported numeric range while aggregating ${label}. ` +
        'Split the workload into smaller analyses.',
      { field: 'workloadLines' },
    );
  }
  return next;
}

/**
 * Sum baseline, optimized and lever contributions across lines. The caller can
 * rely on `savingsNano === sum(leversNano)` because both sides derive from the
 * same per-line integer differences.
 *
 * @param {LineAnalysis[]} lineResults
 * @returns {AggregateResult}
 */
export function aggregateLineResults(lineResults) {
  /** @type {LeverTotalsNano} */
  const leversNano = { routing: 0, downgrade: 0, caching: 0, batch: 0, meterline: 0 };
  let baselineNano = 0;
  let optimizedNano = 0;

  for (const result of lineResults) {
    baselineNano = addChecked(baselineNano, result.baselineCostNano, 'the baseline');
    optimizedNano = addChecked(optimizedNano, result.optimizedCostNano, 'the optimized total');
    leversNano.routing = addChecked(leversNano.routing, result.levers.routingNano, 'routing');
    leversNano.downgrade = addChecked(leversNano.downgrade, result.levers.downgradeNano, 'downgrade');
    leversNano.caching = addChecked(leversNano.caching, result.levers.cachingNano, 'caching');
    leversNano.batch = addChecked(leversNano.batch, result.levers.batchNano, 'batch');
    leversNano.meterline = addChecked(leversNano.meterline, result.levers.meterlineNano, 'Meterline');
  }

  return {
    baselineNano,
    optimizedNano,
    savingsNano: baselineNano - optimizedNano,
    leversNano,
  };
}

/**
 * @param {LineAnalysis} result
 * @param {'routing'|'downgrade'|'caching'|'batch'} lever
 * @returns {LeverEligibility}
 */
function eligibilityFor(result, lever) {
  if (lever === 'downgrade') return result.downgrade;
  return result.eligibility[lever];
}

/**
 * @param {string[]} values
 * @returns {string[]}
 */
function unique(values) {
  return Array.from(new Set(values));
}

/**
 * @param {string} text
 * @returns {string}
 */
function stripFinalPeriod(text) {
  return text.endsWith('.') ? text.slice(0, -1) : text;
}

/**
 * Build an honest, line-aware reason for one aggregated lever option.
 *
 * @param {'routing'|'downgrade'|'caching'|'batch'} lever
 * @param {LineAnalysis[]} lineResults
 * @returns {string}
 */
function buildOptionReason(lever, lineResults) {
  const label = LEVER_LABELS[lever];
  if (lineResults.length === 0) {
    return `No workload lines were provided, so ${label} cannot be evaluated.`;
  }
  if (lineResults.length === 1) {
    return eligibilityFor(lineResults[0], lever).reason;
  }

  const eligibleLines = lineResults.filter(
    (result) => eligibilityFor(result, lever).eligible,
  );
  const ineligibleLines = lineResults.filter(
    (result) => !eligibilityFor(result, lever).eligible,
  );

  if (eligibleLines.length === 0) {
    const reasons = unique(
      ineligibleLines.map((result) => stripFinalPeriod(eligibilityFor(result, lever).reason)),
    );
    return `No workload line is eligible for ${label}. ${reasons.slice(0, 2).join('. ')}.`;
  }
  if (ineligibleLines.length === 0) {
    return (
      `All ${lineResults.length} workload lines are eligible for ${label}; reported ` +
      'savings are the sum of each line’s marginal contribution under the fixed pipeline.'
    );
  }

  const reasons = unique(
    ineligibleLines.map((result) => stripFinalPeriod(eligibilityFor(result, lever).reason)),
  );
  return (
    `${eligibleLines.length} of ${lineResults.length} workload lines are eligible for ` +
    `${label}; ineligible lines contribute no ${label} savings. ${reasons[0]}.`
  );
}

/**
 * Build the four lever options in ranked order: eligible savings descending,
 * eligible options before ineligible ones, then the documented lever order.
 *
 * @param {LineAnalysis[]} lineResults
 * @param {LeverTotalsNano} leversNano
 * @returns {Array<{lever: 'routing'|'downgrade'|'caching'|'batch', monthlySavings: number, eligible: boolean, reason: string}>}
 */
export function buildOptions(lineResults, leversNano) {
  const internal = OPTION_LEVERS.map((lever, order) => {
    const savingsNano = leversNano[lever];
    return {
      lever,
      monthlySavings: nanoToUsd(savingsNano),
      savingsNano,
      eligible: lineResults.some((result) => eligibilityFor(result, lever).eligible),
      reason: buildOptionReason(lever, lineResults),
      order,
    };
  });

  internal.sort((left, right) => {
    if (right.savingsNano !== left.savingsNano) {
      return right.savingsNano - left.savingsNano;
    }
    if (left.eligible !== right.eligible) return left.eligible ? -1 : 1;
    return left.order - right.order;
  });

  return internal.map((entry) => ({
    lever: entry.lever,
    monthlySavings: entry.monthlySavings,
    eligible: entry.eligible,
    reason: entry.reason,
  }));
}

/**
 * Map total savings to the honest messaging branches from the brief:
 *  - high: monthly savings of at least $1,000
 *  - limited: below $50, or below 10% of baseline when a baseline exists
 *  - standard: everything else
 *
 * @param {number} baselineUsd
 * @param {number} monthlySavingsUsd
 * @param {number} savingsPercentage rounded percentage
 * @returns {{level:'high'|'limited'|'standard', highSavings:boolean, limitedOpportunity:boolean}}
 */
export function classifyThresholds(baselineUsd, monthlySavingsUsd, savingsPercentage) {
  const highSavings = monthlySavingsUsd >= 1000;
  const limitedOpportunity =
    !highSavings &&
    (monthlySavingsUsd < 50 || (baselineUsd > 0 && savingsPercentage < 10));
  const level = highSavings ? 'high' : limitedOpportunity ? 'limited' : 'standard';
  return { level, highSavings, limitedOpportunity };
}

/**
 * @param {number} baselineNano
 * @param {number} savingsNano
 * @returns {number} percentage rounded to four decimals, 0 when baseline is 0
 */
function savingsPercentageOf(baselineNano, savingsNano) {
  if (!(baselineNano > 0)) return 0;
  const percentage = (savingsNano / baselineNano) * 100;
  const rounded = Math.round(percentage * 1e4) / 1e4;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * @param {number} usd
 * @returns {string} two-decimal dollar amount for prose
 */
function money(usd) {
  return `$${usd.toFixed(2)}`;
}

/**
 * Factual per-line explanation. No guarantees, no benefit language that the
 * arithmetic does not support.
 *
 * @param {LineAnalysis} result
 * @returns {string}
 */
export function buildExplanation(result) {
  const meterlinePercent =
    typeof result.meterlineDiscountPercent === 'number'
      ? result.meterlineDiscountPercent
      : METERLINE_DISCOUNT_PERCENT;
  const baseline = nanoToUsd(result.baselineCostNano);
  const optimized = nanoToUsd(result.optimizedCostNano);
  const savings = nanoToUsd(result.baselineCostNano - result.optimizedCostNano);
  const absoluteSavings = Math.abs(savings);
  const direction = savings >= 0 ? 'lower' : 'higher';
  const percentage =
    result.baselineCostNano > 0
      ? `${((Math.abs(savings) / baseline) * 100).toFixed(1)}%`
      : null;

  const parts = [
    `Baseline ${money(baseline)}/month on ${result.displayName}; the fixed pipeline ` +
      `estimates ${money(optimized)}/month, ${money(absoluteSavings)} ${direction}` +
      `${percentage ? ` (${percentage})` : ''}.`,
    `Marginal contributions: routing ${money(nanoToUsd(result.levers.routingNano))}, ` +
      `downgrade ${money(nanoToUsd(result.levers.downgradeNano))}, ` +
      `cached input ${money(nanoToUsd(result.levers.cachingNano))}, ` +
      `batch ${money(nanoToUsd(result.levers.batchNano))}, ` +
      (meterlinePercent > 0
        ? `Meterline ${meterlinePercent}% assumption `
        : 'Meterline scenario disabled ') +
      `${money(nanoToUsd(result.levers.meterlineNano))}.`,
  ];

  const gaps = [];
  if (!result.eligibility.routing.eligible) {
    gaps.push(`routing (${stripFinalPeriod(result.eligibility.routing.reason)})`);
  }
  if (!result.downgrade.eligible) {
    gaps.push(`downgrade (${stripFinalPeriod(result.downgrade.reason)})`);
  }
  if (!result.eligibility.caching.eligible) {
    gaps.push(`caching (${stripFinalPeriod(result.eligibility.caching.reason)})`);
  }
  if (!result.eligibility.batch.eligible) {
    gaps.push(`batch (${stripFinalPeriod(result.eligibility.batch.reason)})`);
  }
  if (gaps.length > 0) {
    parts.push(`Not applied: ${gaps.join('; ')}.`);
  }

  return parts.join(' ');
}

/**
 * Convert one pipeline result into the public per-line contract.
 *
 * @param {LineAnalysis} result
 * @param {number} index zero-based workload line index
 * @returns {{
 *   index: number,
 *   provider: string,
 *   modelId: string,
 *   displayName: string,
 *   baselineMonthlyCost: number,
 *   optimizedMonthlyCost: number,
 *   monthlySavings: number,
 *   levers: {routing:number,downgrade:number,caching:number,batch:number,meterline:number},
 *   eligibility: {routing:LeverEligibility,caching:LeverEligibility,batch:LeverEligibility},
 *   alternativeModel: {modelId:string,displayName:string,monthlyCost:number}|null,
 *   assumptions: string[],
 *   explanation: string,
 * }}
 */
export function formatLineResult(result, index) {
  return {
    index,
    provider: result.provider,
    modelId: result.modelId,
    displayName: result.displayName,
    baselineMonthlyCost: nanoToUsd(result.baselineCostNano),
    optimizedMonthlyCost: nanoToUsd(result.optimizedCostNano),
    monthlySavings: nanoToUsd(result.baselineCostNano - result.optimizedCostNano),
    levers: {
      routing: nanoToUsd(result.levers.routingNano),
      downgrade: nanoToUsd(result.levers.downgradeNano),
      caching: nanoToUsd(result.levers.cachingNano),
      batch: nanoToUsd(result.levers.batchNano),
      meterline: nanoToUsd(result.levers.meterlineNano),
    },
    eligibility: {
      routing: {
        eligible: result.eligibility.routing.eligible,
        reason: result.eligibility.routing.reason,
      },
      caching: {
        eligible: result.eligibility.caching.eligible,
        reason: result.eligibility.caching.reason,
      },
      batch: {
        eligible: result.eligibility.batch.eligible,
        reason: result.eligibility.batch.reason,
      },
    },
    alternativeModel: result.alternativeModel
      ? {
          modelId: result.alternativeModel.modelId,
          displayName: result.alternativeModel.displayName,
          monthlyCost: nanoToUsd(result.alternativeModel.monthlyCostNano),
        }
      : null,
    assumptions: [...result.assumptions],
    explanation: buildExplanation(result),
  };
}

/**
 * @param {LineAnalysis[]} lineResults
 * @returns {string} latest YYYY-MM-DD among lines, or ''
 */
export function latestPricingCheckedAt(lineResults) {
  let latest = '';
  for (const result of lineResults) {
    if (result.pricingCheckedAt > latest) latest = result.pricingCheckedAt;
  }
  return latest;
}

/**
 * Report-level assumption list, deduplicated and tied to what the corpus
 * actually used.
 *
 * @param {LineAnalysis[]} lineResults
 * @param {string} pricingCheckedAt
 * @returns {string[]}
 */
export function buildAssumptions(lineResults, pricingCheckedAt) {
  const uniqueAssumptions = new Set();
  const meterlinePercent =
    typeof lineResults[0]?.meterlineDiscountPercent === 'number'
      ? lineResults[0].meterlineDiscountPercent
      : METERLINE_DISCOUNT_PERCENT;

  uniqueAssumptions.add(
    'Routing and downgrade use deterministic product-assumption heuristics, not measured ' +
      'routing outcomes.',
  );
  if (meterlinePercent > 0) {
    uniqueAssumptions.add(
      `The ${meterlinePercent}% Meterline committed-capacity discount is an ` +
        'assignment assumption, not a provider-wide rate or a guarantee.',
    );
  } else {
    uniqueAssumptions.add(
      'The Meterline committed-capacity scenario is disabled for this analysis.',
    );
  }

  if (lineResults.some((result) => result.eligibility.caching.eligible)) {
    uniqueAssumptions.add(
      'Caching is valued at the documented cached-input rate in steady state; cache-write ' +
        'premiums, storage fees and TTL misses are not modelled.',
    );
  }
  if (lineResults.some((result) => result.eligibility.batch.eligible)) {
    uniqueAssumptions.add(
      'Batch savings assume the documented batch discount applies to both input and output ' +
        'tokens, and batch traffic receives no cache discount.',
    );
  }
  if (
    lineResults.some((result) =>
      result.assumptions.some((assumption) => assumption.startsWith('Long-context')),
    )
  ) {
    uniqueAssumptions.add(
      'One or more lines exceed 100,000 input tokens per request; documented long-context ' +
        'pricing tiers are not modelled.',
    );
  }

  uniqueAssumptions.add(
    `Pricing comes from the active catalogue snapshot checked ` +
      `${pricingCheckedAt || 'undated'}; the model excludes taxes, regional surcharges, ` +
      'off-peak pricing and negotiated contracts.',
  );
  uniqueAssumptions.add(
    'All figures are estimates, not quotes or guarantees; actual invoices may differ in either ' +
      'direction.',
  );

  return Array.from(uniqueAssumptions);
}

/**
 * Aggregate line analyses and convert them to the shared recommendation
 * contract (USD numbers, options, thresholds, per-line detail).
 *
 * @param {LineAnalysis[]} lineResults
 * @param {{disabledLevers?: string[]}} [config]
 * @returns {{
 *   baselineNano: number,
 *   optimizedNano: number,
 *   savingsNano: number,
 *   leversNano: LeverTotalsNano,
 *   baselineMonthlyCost: number,
 *   optimizedMonthlyCost: number,
 *   monthlySavings: number,
 *   annualSavings: number,
 *   savingsPercentage: number,
 *   levers: {routing:number,downgrade:number,caching:number,batch:number,meterline:number},
 *   options: Array<{lever:string,monthlySavings:number,eligible:boolean,reason:string}>,
 *   topOptions: Array<{lever:string,monthlySavings:number,eligible:boolean,reason:string}>,
 *   thresholds: {level:'high'|'limited'|'standard',highSavings:boolean,limitedOpportunity:boolean},
 *   lines: ReturnType<typeof formatLineResult>[],
 *   pricingCheckedAt: string,
 *   assumptions: string[],
 *   meterlineDiscountPercent: number,
 *   disabledLevers: string[],
 * }}
 */
export function buildRecommendation(lineResults, config = {}) {
  const totals = aggregateLineResults(lineResults);
  const meterlinePercent =
    typeof lineResults[0]?.meterlineDiscountPercent === 'number'
      ? lineResults[0].meterlineDiscountPercent
      : METERLINE_DISCOUNT_PERCENT;
  const disabledLevers = Array.isArray(config.disabledLevers)
    ? Array.from(new Set(config.disabledLevers))
    : [];
  const baselineMonthlyCost = nanoToUsd(totals.baselineNano);
  const optimizedMonthlyCost = nanoToUsd(totals.optimizedNano);
  const monthlySavings = nanoToUsd(totals.savingsNano);
  // Annual is the displayed monthly savings times twelve, kept at the same
  // six-decimal precision so `annual === monthly * 12` holds exactly.
  const annualSavings = (Math.round(totals.savingsNano / 1000) * 12) / 1e6;
  const savingsPercentage = savingsPercentageOf(totals.baselineNano, totals.savingsNano);

  const options = buildOptions(lineResults, totals.leversNano);
  const topOptions = options
    .filter((option) => option.eligible && option.monthlySavings > 0)
    .slice(0, 3);
  const thresholds = classifyThresholds(
    baselineMonthlyCost,
    monthlySavings,
    savingsPercentage,
  );
  const pricingCheckedAt = latestPricingCheckedAt(lineResults);

  return {
    baselineNano: totals.baselineNano,
    optimizedNano: totals.optimizedNano,
    savingsNano: totals.savingsNano,
    leversNano: totals.leversNano,
    baselineMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings,
    savingsPercentage,
    levers: {
      routing: nanoToUsd(totals.leversNano.routing),
      downgrade: nanoToUsd(totals.leversNano.downgrade),
      caching: nanoToUsd(totals.leversNano.caching),
      batch: nanoToUsd(totals.leversNano.batch),
      meterline: nanoToUsd(totals.leversNano.meterline),
    },
    options,
    topOptions,
    thresholds,
    lines: lineResults.map((result, index) => formatLineResult(result, index)),
    pricingCheckedAt,
    assumptions: buildAssumptions(lineResults, pricingCheckedAt),
    meterlineDiscountPercent: meterlinePercent,
    disabledLevers,
  };
}
