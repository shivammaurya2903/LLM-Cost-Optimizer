/**
 * Deterministic optimization pipeline for one workload line (ADR-007).
 *
 * Fixed sequential order, each step operating on the output of the previous
 * one:
 *   1. routing      — routable request share moves to the provider's small model
 *   2. downgrade    — the non-routed flagship remainder moves to mid/small
 *   3. caching      — documented cached-input rate on realtime repeated prefixes
 *   4. batch        — documented batch discount on batch-eligible requests
 *   5. Meterline    — configured discount on the residual optimized cost
 *
 * Per-lever contributions are marginal differences of integer nano-USD stage
 * totals, so they sum **exactly** to `baseline - optimized`. No token or request
 * portion receives two discounts: caching applies only to realtime traffic and
 * batch savings are computed on the remaining batch portion at standard prices.
 */

import {
  METERLINE_DISCOUNT_PERCENT,
  OPTIMIZATION_LEVERS,
  toBooleanFlag,
} from '@tokenpilot/shared';

import { computeBaseline } from './baseline.js';
import {
  alternativeTarget,
  chooseTierModel,
  findModel,
  latestDateChecked,
} from './catalogue.js';
import { CostEngineError } from './errors.js';
import { percentOfNano, toFiniteNumber, tokenCostNano, MAX_MONTHLY_TOKENS_PER_LINE } from './money.js';
import { ROUTING_ASSUMPTION_NOTE, routingSharePercent } from './routingMatrix.js';

export { CostEngineError };

/** Version identifier recorded in report snapshots for calculation provenance. */
export const ENGINE_VERSION = 'cost-engine-2';

/**
 * Validate and normalise analysis options. Every option is explicit and
 * deterministic: the Meterline committed-capacity scenario defaults to the
 * shared assumption, and any lever can be disabled by the caller.
 *
 * @param {{
 *   meterlineDiscountPercent?: number|string,
 *   disabledLevers?: string[],
 * }} [options]
 * @returns {{meterlineDiscountPercent: number, disabledLevers: string[], disabled: Set<string>}}
 */
export function normalizeEngineOptions(options = {}) {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new CostEngineError(
      'INVALID_OPTIONS',
      'Analysis options must be an object.',
      { field: 'options' },
    );
  }

  const rawPercent =
    options.meterlineDiscountPercent === undefined
      ? METERLINE_DISCOUNT_PERCENT
      : Number(options.meterlineDiscountPercent);
  if (!Number.isFinite(rawPercent) || rawPercent < 0 || rawPercent > 100) {
    throw new CostEngineError(
      'INVALID_OPTIONS',
      'meterlineDiscountPercent must be a number between 0 and 100.',
      { field: 'meterlineDiscountPercent', value: options.meterlineDiscountPercent },
    );
  }

  const rawDisabled = options.disabledLevers === undefined ? [] : options.disabledLevers;
  if (!Array.isArray(rawDisabled)) {
    throw new CostEngineError(
      'INVALID_OPTIONS',
      'disabledLevers must be an array of optimization lever names.',
      { field: 'disabledLevers' },
    );
  }
  for (const lever of rawDisabled) {
    if (!/** @type {readonly string[]} */ (OPTIMIZATION_LEVERS).includes(lever)) {
      throw new CostEngineError(
        'INVALID_OPTIONS',
        `Unknown optimization lever "${String(lever)}".`,
        { field: 'disabledLevers', value: lever },
      );
    }
  }

  const disabledLevers = Array.from(new Set(rawDisabled));
  return {
    meterlineDiscountPercent: rawPercent,
    disabledLevers,
    disabled: new Set(disabledLevers),
  };
}

/**
 * @typedef {Object} WorkloadLine
 * @property {string} provider
 * @property {string} modelId
 * @property {number} requestsPerMonth
 * @property {number} inputTokensPerRequest
 * @property {number} outputTokensPerRequest
 * @property {string} taskType
 * @property {string} qualityRequirement
 * @property {number} repeatedPrefixShare fraction 0..1
 * @property {number} batchEligibleShare fraction 0..1
 */

/**
 * @typedef {Object} LeverEligibility
 * @property {boolean} eligible
 * @property {string} reason
 */

/**
 * @typedef {Object} DowngradeInfo
 * @property {boolean} eligible
 * @property {string} reason
 * @property {string|null} targetModelId
 * @property {string|null} targetDisplayName
 */

/**
 * @typedef {Object} AlternativeModelCost
 * @property {string} modelId
 * @property {string} displayName
 * @property {number} monthlyCostNano
 */

/**
 * @typedef {Object} LeverContributionsNano
 * @property {number} routingNano
 * @property {number} downgradeNano
 * @property {number} cachingNano
 * @property {number} batchNano
 * @property {number} meterlineNano
 */

/**
 * @typedef {Object} LineAnalysis
 * @property {string} provider
 * @property {string} modelId
 * @property {string} displayName
 * @property {number} baselineCostNano
 * @property {number} optimizedCostNano
 * @property {number} residualBeforeMeterlineNano
 * @property {LeverContributionsNano} levers
 * @property {{routing: LeverEligibility, caching: LeverEligibility, batch: LeverEligibility}} eligibility
 * @property {DowngradeInfo} downgrade
 * @property {AlternativeModelCost|null} alternativeModel
 * @property {string[]} assumptions
 * @property {string} pricingCheckedAt
 * @property {number} meterlineDiscountPercent effective scenario percent (0 when disabled)
 */

/**
 * @typedef {Object} ServingPortion
 * @property {import('./catalogue.js').CatalogueModel} model
 * @property {number} share fraction of the line's requests
 */

/**
 * @param {number} index
 * @param {string} field
 * @param {string} message
 * @param {unknown} [value]
 * @returns {CostEngineError}
 */
function invalidLine(index, field, message, value) {
  return new CostEngineError('INVALID_LINE', `Workload line ${index + 1}: ${message}`, {
    lineIndex: index,
    field,
    value,
  });
}

/**
 * Validate the numeric/enum shape of one workload line. The API Zod schema is
 * the first line of defence; this guard keeps the engine safe when called
 * directly (tests, internal jobs).
 *
 * @param {WorkloadLine} line
 * @param {number} index
 * @returns {void}
 */
function assertLine(line, index) {
  if (!line || typeof line !== 'object' || Array.isArray(line)) {
    throw invalidLine(index, 'line', 'expected a workload object.');
  }

  for (const field of ['provider', 'modelId', 'taskType', 'qualityRequirement']) {
    const value = line[field];
    if (typeof value !== 'string' || value.trim() === '') {
      throw invalidLine(index, field, `${field} must be a non-empty string.`, value);
    }
  }

  for (const field of [
    'requestsPerMonth',
    'inputTokensPerRequest',
    'outputTokensPerRequest',
  ]) {
    const value = toFiniteNumber(line[field], Number.NaN);
    if (!Number.isFinite(value) || value < 0) {
      throw invalidLine(index, field, `${field} must be a non-negative number.`, line[field]);
    }
  }

  for (const field of ['repeatedPrefixShare', 'batchEligibleShare']) {
    const value = toFiniteNumber(line[field], Number.NaN);
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw invalidLine(index, field, `${field} must be a share between 0 and 1.`, line[field]);
    }
  }
}

/**
 * Ensure a catalogue row has usable list prices.
 *
 * @param {import('./catalogue.js').CatalogueModel|null} model
 * @param {number} index
 * @returns {void}
 */
function assertModelPricing(model, index) {
  if (!model) return;
  const input = toFiniteNumber(model.inputUsdPer1m, Number.NaN);
  const output = toFiniteNumber(model.outputUsdPer1m, Number.NaN);
  if (!Number.isFinite(input) || input < 0 || !Number.isFinite(output) || output < 0) {
    throw invalidLine(
      index,
      'pricing',
      `catalogue entry "${model.provider}/${model.modelId}" has invalid input/output pricing.`,
    );
  }
}

/**
 * Full-price input+output cost of a request portion on one model.
 *
 * @param {WorkloadLine} line
 * @param {import('./catalogue.js').CatalogueModel|null} model
 * @param {number} requestShare
 * @returns {number} integer nano-USD
 */
function portionCostNano(line, model, requestShare) {
  if (!model || !(requestShare > 0)) return 0;
  const requests = line.requestsPerMonth * requestShare;
  return (
    tokenCostNano(requests * line.inputTokensPerRequest, model.inputUsdPer1m) +
    tokenCostNano(requests * line.outputTokensPerRequest, model.outputUsdPer1m)
  );
}

/**
 * Documented cached-input price, or null when caching cannot be valued.
 * A price at or above the standard input rate is not a discount and is treated
 * as undocumented for calculation purposes.
 *
 * @param {import('./catalogue.js').CatalogueModel} model
 * @returns {number|null} USD per 1M tokens
 */
function cachedPriceOf(model) {
  const raw = model.cachedInputUsdPer1m;
  if (raw === null || raw === undefined || raw === '') return null;
  const cached = toFiniteNumber(raw, Number.NaN);
  const input = toFiniteNumber(model.inputUsdPer1m, Number.NaN);
  if (!Number.isFinite(cached) || cached <= 0) return null;
  if (!Number.isFinite(input) || cached >= input) return null;
  return cached;
}

/**
 * Documented batch discount percentage, or 0 when the model/provider has no
 * usable batch program.
 *
 * @param {import('./catalogue.js').CatalogueModel} model
 * @returns {number} percent in (0, 100), or 0
 */
function batchDiscountOf(model) {
  if (toBooleanFlag(model.supportsBatch, false) !== true) return 0;
  const discount = toFiniteNumber(model.batchDiscountPercent, Number.NaN);
  if (!Number.isFinite(discount) || discount <= 0 || discount >= 100) return 0;
  return discount;
}

/**
 * Marginal caching saving for one serving portion: only realtime requests
 * ((1 - batch share) of the portion) and only the repeated-prefix share of
 * their input tokens are repriced at the documented cached-input rate.
 *
 * @param {WorkloadLine} line
 * @param {import('./catalogue.js').CatalogueModel} model
 * @param {number} requestShare
 * @param {number} batchShare
 * @param {number} repeatedPrefixShare
 * @returns {number} non-negative integer nano-USD
 */
function cachingSavingsForPortion(line, model, requestShare, batchShare, repeatedPrefixShare) {
  if (repeatedPrefixShare <= 0) return 0;
  const realtimeShare = requestShare * (1 - batchShare);
  if (!(realtimeShare > 0)) return 0;
  const cachedPrice = cachedPriceOf(model);
  if (cachedPrice === null) return 0;

  const realtimeInputTokens =
    line.requestsPerMonth * realtimeShare * line.inputTokensPerRequest;
  const fullPrice = tokenCostNano(realtimeInputTokens, model.inputUsdPer1m);
  const splitPrice =
    tokenCostNano(realtimeInputTokens * (1 - repeatedPrefixShare), model.inputUsdPer1m) +
    tokenCostNano(realtimeInputTokens * repeatedPrefixShare, cachedPrice);

  // Clamp single-nano rounding artefacts; a documented cached rate cannot make
  // the estimate more expensive.
  return Math.max(0, fullPrice - splitPrice);
}

/**
 * Marginal batch saving for one serving portion: the batch-eligible share of
 * requests receives the documented discount on its input+output cost. This cost
 * is computed at standard prices because batch traffic never receives caching.
 *
 * @param {WorkloadLine} line
 * @param {import('./catalogue.js').CatalogueModel} model
 * @param {number} requestShare
 * @param {number} batchShare
 * @returns {number} non-negative integer nano-USD
 */
function batchSavingsForPortion(line, model, requestShare, batchShare) {
  const discountPercent = batchDiscountOf(model);
  if (discountPercent <= 0 || batchShare <= 0) return 0;
  const batchCost = portionCostNano(line, model, requestShare * batchShare);
  return percentOfNano(batchCost, discountPercent);
}

/**
 * @param {ServingPortion[]} portions
 * @returns {string}
 */
function portionNames(portions) {
  return Array.from(new Set(portions.map((portion) => portion.model.displayName))).join(', ');
}

/**
 * @param {number} fraction
 * @returns {string} percentage with at most two decimals
 */
function formatFractionPercent(fraction) {
  return String(Math.round(fraction * 100 * 100) / 100);
}

/**
 * Analyze one workload line.
 *
 * @param {WorkloadLine} line
 * @param {import('./catalogue.js').CatalogueSource} models active, priced catalogue
 * @param {number} [index] zero-based line index used in error details
 * @param {{meterlineDiscountPercent?: number|string, disabledLevers?: string[]}} [options]
 * @returns {LineAnalysis} all monetary fields are integer nano-USD
 * @throws {CostEngineError} `UNKNOWN_MODEL` when provider/model is absent from
 *   the catalogue; `INVALID_LINE` for invalid line values or catalogue pricing
 */
export function analyzeLine(line, models, index = 0, options = {}) {
  assertLine(line, index);
  const engineOptions = normalizeEngineOptions(options);
  const disabled = engineOptions.disabled;

  const monthlyTokenVolume =
    line.requestsPerMonth * (line.inputTokensPerRequest + line.outputTokensPerRequest);
  if (
    !Number.isFinite(monthlyTokenVolume) ||
    monthlyTokenVolume > MAX_MONTHLY_TOKENS_PER_LINE
  ) {
    throw invalidLine(
      index,
      'requestsPerMonth',
      `monthly token volume exceeds the safe pricing ceiling of ` +
        `${MAX_MONTHLY_TOKENS_PER_LINE.toLocaleString('en-US')} tokens per line. ` +
        'Split this workload into smaller lines.',
      line.requestsPerMonth,
    );
  }

  const selected = findModel(models, line.provider, line.modelId);
  if (!selected) {
    throw new CostEngineError(
      'UNKNOWN_MODEL',
      `Workload line ${index + 1}: model "${line.provider}/${line.modelId}" is not in the active catalogue.`,
      { lineIndex: index, provider: line.provider, modelId: line.modelId },
    );
  }
  assertModelPricing(selected, index);

  /** @type {number} */
  let routingPercent;
  try {
    routingPercent = routingSharePercent(line.taskType, line.qualityRequirement);
  } catch (error) {
    if (error instanceof CostEngineError) {
      throw invalidLine(
        index,
        error.details.field || 'taskType',
        error.message,
        error.details.value,
      );
    }
    throw error;
  }

  const smallModel = chooseTierModel(models, line.provider, 'small');
  const midModel = chooseTierModel(models, line.provider, 'mid');
  assertModelPricing(smallModel, index);
  assertModelPricing(midModel, index);

  const repeatedPrefixShare = line.repeatedPrefixShare;
  const batchShare = line.batchEligibleShare;

  // ---------------------------------------------------------------- routing
  /** @type {boolean} */
  let routingEligible = false;
  /** @type {string} */
  let routingReason;
  const alreadySmall =
    selected.tier === 'small' ||
    (smallModel !== null && smallModel.modelId === selected.modelId);

  if (disabled.has('routing')) {
    routingReason = 'Request routing is disabled for this analysis.';
  } else if (routingPercent <= 0) {
    routingReason =
      `The routing heuristic assigns 0% of ${line.taskType} requests at ` +
      `"${line.qualityRequirement}" quality to a small model.`;
  } else if (!smallModel) {
    routingReason =
      `Provider "${line.provider}" documents no small tier in the active catalogue, ` +
      'so request routing is not available.';
  } else if (alreadySmall) {
    routingReason =
      `The selected model is already the provider's small tier (${selected.displayName}).`;
  } else {
    routingEligible = true;
    routingReason =
      `The routing heuristic assigns ${routingPercent}% of ${line.taskType} requests at ` +
      `"${line.qualityRequirement}" quality to the small model ${smallModel.displayName}.`;
  }

  const routedShare = routingEligible ? routingPercent / 100 : 0;
  const remainderShare = 1 - routedShare;

  // -------------------------------------------------------------- downgrade
  /** @type {import('./catalogue.js').CatalogueModel|null} */
  let downgradeTarget = null;
  /** @type {boolean} */
  let downgradeEligible = false;
  /** @type {string} */
  let downgradeReason;

  if (disabled.has('downgrade')) {
    downgradeReason = 'Model downgrade is disabled for this analysis.';
  } else if (selected.tier === 'flagship') {
    downgradeTarget = midModel || smallModel;
    assertModelPricing(downgradeTarget, index);
    if (downgradeTarget) {
      downgradeEligible = true;
      downgradeReason =
        `The non-routed remainder of this flagship line moves to ` +
        `${downgradeTarget.displayName} (${downgradeTarget.tier} tier).`;
    } else {
      downgradeReason =
        `Provider "${line.provider}" documents no mid or small tier below the selected ` +
        'flagship model, so no downgrade target exists.';
    }
  } else if (selected.tier === 'mid') {
    downgradeReason =
      'Mid-tier lines are not downgraded further in the fixed pipeline; routing already ' +
      'serves discretionary traffic from the small tier.';
  } else if (selected.tier === 'small') {
    downgradeReason = "The selected model is already the provider's small tier.";
  } else {
    downgradeReason =
      'The catalogue does not declare a tier for the selected model, so no downgrade ' +
      'target is defined.';
  }

  /** @type {import('./catalogue.js').CatalogueModel} */
  const servingModel = selected.tier === 'flagship' && downgradeTarget ? downgradeTarget : selected;

  /** @type {ServingPortion[]} */
  const portions = [];
  if (routedShare > 0 && smallModel) {
    portions.push({ model: smallModel, share: routedShare });
  }
  if (remainderShare > 0) {
    portions.push({ model: servingModel, share: remainderShare });
  }

  // ------------------------------------------------------------------ costs
  const baselineCostNano = computeBaseline(line, selected).totalCostNano;

  const costAfterRouting =
    portionCostNano(line, smallModel, routedShare) +
    portionCostNano(line, selected, remainderShare);

  const costAfterDowngrade =
    portionCostNano(line, smallModel, routedShare) +
    portionCostNano(line, servingModel, remainderShare);

  // --------------------------------------------------------------- caching
  let cachingSavingsNano = 0;
  if (!disabled.has('caching')) {
    for (const portion of portions) {
      cachingSavingsNano += cachingSavingsForPortion(
        line,
        portion.model,
        portion.share,
        batchShare,
        repeatedPrefixShare,
      );
    }
  }
  const costAfterCaching = costAfterDowngrade - cachingSavingsNano;

  // ----------------------------------------------------------------- batch
  let batchSavingsNano = 0;
  if (!disabled.has('batch')) {
    for (const portion of portions) {
      batchSavingsNano += batchSavingsForPortion(
        line,
        portion.model,
        portion.share,
        batchShare,
      );
    }
  }
  const costAfterBatch = costAfterCaching - batchSavingsNano;

  // -------------------------------------------------------------- meterline
  const effectiveMeterlinePercent = disabled.has('meterline')
    ? 0
    : engineOptions.meterlineDiscountPercent;
  const residualBeforeMeterlineNano = costAfterBatch;
  const meterlineNano = percentOfNano(residualBeforeMeterlineNano, effectiveMeterlinePercent);
  const optimizedCostNano = residualBeforeMeterlineNano - meterlineNano;

  // ----------------------------------------------------------- eligibility
  /** @type {LeverEligibility} */
  const routing = { eligible: routingEligible, reason: routingReason };

  /** @type {LeverEligibility} */
  let caching;
  const cacheCapable = portions.filter((portion) => cachedPriceOf(portion.model) !== null);
  if (disabled.has('caching')) {
    caching = {
      eligible: false,
      reason: 'Cached-input pricing is disabled for this analysis.',
    };
  } else if (repeatedPrefixShare <= 0) {
    caching = {
      eligible: false,
      reason:
        'Repeated-prefix share is 0, so no input tokens qualify for cached-input pricing.',
    };
  } else if (batchShare >= 1) {
    caching = {
      eligible: false,
      reason:
        'All requests are batch-eligible, and batch traffic receives no cache discount ' +
        'in this engine.',
    };
  } else if (cacheCapable.length === 0) {
    caching = {
      eligible: false,
      reason:
        `No serving model documents a cached-input price below its standard input price ` +
        `(${portionNames(portions)}).`,
    };
  } else if (cacheCapable.length < portions.length) {
    const nonCached = portions.filter((portion) => cachedPriceOf(portion.model) === null);
    caching = {
      eligible: true,
      reason:
        `Documented cached-input pricing applies only to ${portionNames(cacheCapable)} on ` +
        `realtime requests; ${portionNames(nonCached)} document no lower cached-input ` +
        'price. Batch traffic receives no cache discount.',
    };
  } else {
    caching = {
      eligible: true,
      reason:
        'Documented cached-input pricing applies to the repeated-prefix share of input ' +
        'tokens on realtime requests; batch traffic receives no cache discount.',
    };
  }

  /** @type {LeverEligibility} */
  let batch;
  const batchCapable = portions.filter((portion) => batchDiscountOf(portion.model) > 0);
  if (disabled.has('batch')) {
    batch = {
      eligible: false,
      reason: 'Batch pricing is disabled for this analysis.',
    };
  } else if (batchShare <= 0) {
    batch = {
      eligible: false,
      reason: 'Batch-eligible share is 0, so no requests can qualify for batch pricing.',
    };
  } else if (batchCapable.length === 0) {
    batch = {
      eligible: false,
      reason:
        `No serving model documents a supported batch discount ` +
        `(${portionNames(portions)}).`,
    };
  } else {
    const discounts = Array.from(
      new Set(
        batchCapable.map(
          (portion) => `${portion.model.displayName} at ${batchDiscountOf(portion.model)}%`,
        ),
      ),
    ).join(', ');
    const partial =
      batchCapable.length < portions.length
        ? ` Other serving models (${portionNames(
            portions.filter((portion) => batchDiscountOf(portion.model) <= 0),
          )}) document no batch discount.`
        : '';
    batch = {
      eligible: true,
      reason:
        `Documented batch pricing applies to ${formatFractionPercent(batchShare)}% of ` +
        `requests on ${discounts}, discounting input and output tokens; batch traffic ` +
        `receives no cache discount.${partial}`,
    };
  }

  // ----------------------------------------------------------- alternative
  const altTarget = alternativeTarget(models, selected);
  assertModelPricing(altTarget, index);
  const alternativeModel = altTarget
    ? {
        modelId: altTarget.modelId,
        displayName: altTarget.displayName,
        monthlyCostNano: computeBaseline(line, altTarget).totalCostNano,
      }
    : null;

  // -------------------------------------------------------------- metadata
  const usedModels = [selected, servingModel];
  if (routedShare > 0) usedModels.push(smallModel);
  if (altTarget) usedModels.push(altTarget);
  const pricingCheckedAt = latestDateChecked(usedModels);

  const assumptions = [
    ROUTING_ASSUMPTION_NOTE,
    'Caching is valued at the documented cached-input rate in steady state; cache-write ' +
      'premiums, storage fees and TTL misses are not modelled.',
    'Batch savings assume the documented batch discount applies to both input and output ' +
      'tokens.',
    effectiveMeterlinePercent > 0
      ? `The ${effectiveMeterlinePercent}% Meterline committed-capacity discount is an ` +
        'assignment assumption, not a provider-wide rate or a guarantee.'
      : 'The Meterline committed-capacity scenario is disabled for this analysis.',
    `Prices come from the active catalogue snapshot checked ` +
      `${pricingCheckedAt || 'undated'}; savings are estimates, not quotes.`,
  ];

  if (line.inputTokensPerRequest > 100_000) {
    assumptions.push(
      'Long-context pricing tiers above 100,000 input tokens per request are not modelled; ' +
        'verify the provider rate before relying on this estimate.',
    );
  }

  return {
    provider: selected.provider,
    modelId: selected.modelId,
    displayName: selected.displayName,
    baselineCostNano,
    optimizedCostNano,
    residualBeforeMeterlineNano,
    levers: {
      routingNano: baselineCostNano - costAfterRouting,
      downgradeNano: costAfterRouting - costAfterDowngrade,
      cachingNano: costAfterDowngrade - costAfterCaching,
      batchNano: costAfterCaching - costAfterBatch,
      meterlineNano,
    },
    eligibility: { routing, caching, batch },
    downgrade: {
      eligible: downgradeEligible,
      reason: downgradeReason,
      targetModelId: downgradeTarget ? downgradeTarget.modelId : null,
      targetDisplayName: downgradeTarget ? downgradeTarget.displayName : null,
    },
    alternativeModel,
    assumptions,
    pricingCheckedAt,
    meterlineDiscountPercent: effectiveMeterlinePercent,
  };
}
