/**
 * Deterministic, quality- and capability-aware model routing engine.
 *
 * Pure: no I/O, no clock, no randomness. Prices and capabilities come from the
 * caller's active catalogue. Eligibility is evaluated before cost optimization:
 * a model that cannot satisfy a hard requirement is excluded with a reason and
 * never recommended, even if it is the cheapest.
 */

import { toBooleanFlag } from '@tokenpilot/shared';

import { CostEngineError } from '../cost/errors.js';
import { nanoToUsd, toFiniteNumber, tokenCostNano } from '../cost/money.js';

/** Highest (best) quality tier first for tie-breaking. */
const TIER_RANK = Object.freeze({ flagship: 0, mid: 1, small: 2 });

/**
 * Declared tier policy per quality requirement. This is catalogue metadata, not
 * a vendor benchmark; it is documented and deterministic.
 */
export const QUALITY_TIER_POLICY = Object.freeze({
  highest: Object.freeze(['flagship']),
  high: Object.freeze(['flagship', 'mid']),
  balanced: Object.freeze(['flagship', 'mid', 'small']),
  cost_first: Object.freeze(['flagship', 'mid', 'small']),
});

const CAPABILITY_LABELS = Object.freeze({
  streaming: 'Streaming',
  tools: 'Tool calling',
  structuredOutput: 'Structured output',
});

/**
 * @param {Record<string, any>} model
 * @param {Record<string, any>} [required]
 * @returns {string[]}
 */
function capabilityExclusions(model, required = {}) {
  const reasons = [];

  for (const key of ['streaming', 'tools', 'structuredOutput']) {
    if (required[key] !== true) continue;
    const value = model[key === 'streaming' ? 'supportsStreaming' : key === 'tools' ? 'supportsTools' : 'supportsStructuredOutput'];
    const label = CAPABILITY_LABELS[key];
    const documented = toBooleanFlag(value, null);
    if (documented === true) continue;
    if (documented === false) {
      reasons.push(`${label} is not supported by this model.`);
    } else {
      reasons.push(`${label} support is not documented for this model, so it cannot be guaranteed.`);
    }
  }

  if (required.minContextWindow !== undefined) {
    const requiredTokens = toFiniteNumber(required.minContextWindow, 0);
    const contextWindow =
      model.contextWindow === null || model.contextWindow === undefined
        ? null
        : toFiniteNumber(model.contextWindow, Number.NaN);
    if (contextWindow === null || !Number.isFinite(contextWindow)) {
      reasons.push(
        `Context window is not documented, so the ${requiredTokens.toLocaleString('en-US')}-token requirement cannot be verified.`,
      );
    } else if (contextWindow < requiredTokens) {
      reasons.push(
        `Documented context window (${contextWindow.toLocaleString('en-US')} tokens) is below the required ${requiredTokens.toLocaleString('en-US')} tokens.`,
      );
    }
  }

  const requiredModalities = Array.isArray(required.inputModalities)
    ? required.inputModalities
    : [];
  if (requiredModalities.length > 0) {
    const documented = Array.isArray(model.inputModalities) ? model.inputModalities : [];
    if (documented.length === 0) {
      reasons.push(
        'Input modalities are not documented for this model, so the required modalities cannot be verified.',
      );
    } else {
      const missing = requiredModalities.filter((item) => !documented.includes(item));
      if (missing.length > 0) {
        reasons.push(`Input modality requirement not met: ${missing.join(', ')}.`);
      }
    }
  }

  return reasons;
}

/**
 * @param {Record<string, any>} model
 * @param {number} costNano
 * @param {Record<string, any>} request
 * @param {string[]} allowedTiers
 * @returns {string[]}
 */
function eligibilityReasons(model, costNano, request, allowedTiers) {
  const reasons = [];

  if (Array.isArray(request.allowedProviders) && request.allowedProviders.length > 0) {
    if (!request.allowedProviders.includes(model.provider)) {
      reasons.push(`Provider "${model.provider}" is not in the allowed-provider policy.`);
    }
  }
  if (Array.isArray(request.excludedProviders) && request.excludedProviders.includes(model.provider)) {
    reasons.push(`Provider "${model.provider}" is excluded by policy.`);
  }

  if (!model.tier) {
    reasons.push('Quality tier is not declared in the catalogue, so eligibility cannot be determined.');
  } else if (!allowedTiers.includes(model.tier)) {
    reasons.push(
      `Tier "${model.tier}" does not meet the "${request.qualityRequirement}" quality requirement (allowed tiers: ${allowedTiers.join(', ')}).`,
    );
  }

  reasons.push(...capabilityExclusions(model, request.requiredCapabilities ?? {}));

  if (request.maxLatencyMs !== undefined) {
    const measured = model.medianLatencyMs;
    if (typeof measured !== 'number' || !Number.isFinite(measured)) {
      reasons.push(
        `Latency is not measured for this model, so the ${request.maxLatencyMs} ms target cannot be verified.`,
      );
    } else if (measured > request.maxLatencyMs) {
      reasons.push(`Measured latency (${measured} ms) exceeds the ${request.maxLatencyMs} ms target.`);
    }
  }

  if (request.budgetMonthlyUsd !== undefined) {
    const costUsd = nanoToUsd(costNano);
    if (costUsd > request.budgetMonthlyUsd) {
      reasons.push(
        `Estimated monthly list-price cost ($${costUsd.toFixed(2)}) exceeds the $${Number(request.budgetMonthlyUsd).toFixed(2)} budget.`,
      );
    }
  }

  return reasons;
}

/**
 * @param {Record<string, any>} request
 * @param {Record<string, any>} model
 * @returns {{
 *   costNano: number,
 *   candidate: Record<string, any>|null,
 *   exclusions: string[],
 * }}
 */
function evaluateModel(request, model, allowedTiers) {
  const inputPrice = toFiniteNumber(model.inputUsdPer1m, Number.NaN);
  const outputPrice = toFiniteNumber(model.outputUsdPer1m, Number.NaN);
  if (!Number.isFinite(inputPrice) || inputPrice < 0 || !Number.isFinite(outputPrice) || outputPrice < 0) {
    return {
      costNano: 0,
      candidate: null,
      exclusions: ['Catalogue pricing is invalid for this model.'],
    };
  }

  const inputCostNano = tokenCostNano(
    request.requestsPerMonth * request.inputTokensPerRequest,
    inputPrice,
  );
  const outputCostNano = tokenCostNano(
    request.requestsPerMonth * request.outputTokensPerRequest,
    outputPrice,
  );
  const costNano = inputCostNano + outputCostNano;
  const exclusions = eligibilityReasons(model, costNano, request, allowedTiers);

  if (exclusions.length > 0) {
    return { costNano, candidate: null, exclusions };
  }

  const candidate = {
    provider: model.provider,
    modelId: model.modelId,
    displayName: model.displayName,
    tier: model.tier,
    estimatedMonthlyCost: nanoToUsd(costNano),
    estimatedInputCost: nanoToUsd(inputCostNano),
    estimatedOutputCost: nanoToUsd(outputCostNano),
    inputUsdPer1m: inputPrice,
    outputUsdPer1m: outputPrice,
    cachedInputUsdPer1m:
      model.cachedInputUsdPer1m === null || model.cachedInputUsdPer1m === undefined
        ? null
        : toFiniteNumber(model.cachedInputUsdPer1m, Number.NaN),
    supportsCaching: toBooleanFlag(model.supportsCaching, false) === true,
    supportsBatch: toBooleanFlag(model.supportsBatch, false) === true,
    batchDiscountPercent: toFiniteNumber(model.batchDiscountPercent, 0),
    sourceUrl: model.sourceUrl ?? null,
    priceVersionId: model.priceVersionId ?? null,
    dateChecked: model.dateChecked ?? null,
    effectiveDate: model.effectiveDate ?? null,
    isVerified: toBooleanFlag(model.isVerified, false) === true,
    capabilities: {
      contextWindow: model.contextWindow ?? null,
      supportsStreaming: model.supportsStreaming ?? null,
      supportsTools: model.supportsTools ?? null,
      supportsStructuredOutput: model.supportsStructuredOutput ?? null,
      inputModalities: Array.isArray(model.inputModalities) ? model.inputModalities : null,
      outputModalities: Array.isArray(model.outputModalities) ? model.outputModalities : null,
    },
    reasons: [
      model.tier
        ? `Tier "${model.tier}" satisfies the "${request.qualityRequirement}" quality requirement.`
        : '',
      'No hard capability requirement was violated.',
      Array.isArray(request.allowedProviders) && request.allowedProviders.length > 0
        ? `Provider "${model.provider}" is allowed by policy.`
        : 'No provider allowlist restricted this model.',
      Array.isArray(request.excludedProviders) && request.excludedProviders.length > 0
        ? `Provider "${model.provider}" is not excluded by policy.`
        : 'No provider exclusion applied.',
      request.budgetMonthlyUsd !== undefined
        ? `Estimated monthly list-price cost is within the $${Number(request.budgetMonthlyUsd).toFixed(2)} budget.`
        : 'No monthly budget constraint was specified.',
    ].filter(Boolean),
  };

  return { costNano, candidate, exclusions: [] };
}

/**
 * Recommend a model for one workload request.
 *
 * @param {{
 *   taskType: string,
 *   qualityRequirement: keyof typeof QUALITY_TIER_POLICY,
 *   requestsPerMonth: number,
 *   inputTokensPerRequest: number,
 *   outputTokensPerRequest: number,
 *   budgetMonthlyUsd?: number,
 *   maxLatencyMs?: number,
 *   allowedProviders?: string[],
 *   excludedProviders?: string[],
 *   requiredCapabilities?: {
 *     streaming?: boolean,
 *     tools?: boolean,
 *     structuredOutput?: boolean,
 *     minContextWindow?: number,
 *     inputModalities?: string[],
 *   },
 * }} request
 * @param {Array<Record<string, any>>} models active priced catalogue
 * @returns {{
 *   selected: Record<string, any>|null,
 *   candidates: Array<Record<string, any>>,
 *   excluded: Array<{provider: string, modelId: string, displayName: string, tier: string|null, reasons: string[]}>,
 *   explanation: string[],
 *   assumptions: string[],
 *   policy: { qualityRequirement: string, allowedTiers: string[], evaluatedModels: number },
 * }}
 */
export function recommendRoute(request, models) {
  if (!Array.isArray(models)) {
    throw new CostEngineError('INVALID_OPTIONS', 'models must be an array of catalogue entries.', {
      field: 'models',
    });
  }
  const allowedTiers = QUALITY_TIER_POLICY[request.qualityRequirement];
  if (!allowedTiers) {
    throw new CostEngineError(
      'INVALID_OPTIONS',
      `Unknown quality requirement "${String(request.qualityRequirement)}".`,
      { field: 'qualityRequirement' },
    );
  }
  for (const field of ['requestsPerMonth', 'inputTokensPerRequest', 'outputTokensPerRequest']) {
    const value = toFiniteNumber(request[field], Number.NaN);
    if (!Number.isFinite(value) || value < 0) {
      throw new CostEngineError('INVALID_OPTIONS', `${field} must be a non-negative number.`, {
        field,
      });
    }
  }

  /** @type {Array<{costNano: number, candidate: Record<string, any>}>} */
  const eligible = [];
  /** @type {Array<{provider: string, modelId: string, displayName: string, tier: string|null, reasons: string[]}>} */
  const excluded = [];

  for (const model of models) {
    if (!model || typeof model !== 'object') continue;
    const result = evaluateModel(request, model, allowedTiers);
    if (result.candidate) {
      eligible.push({ costNano: result.costNano, candidate: result.candidate });
    } else {
      excluded.push({
        provider: String(model.provider ?? ''),
        modelId: String(model.modelId ?? ''),
        displayName: String(model.displayName ?? ''),
        tier: model.tier ?? null,
        reasons: result.exclusions,
      });
    }
  }

  eligible.sort((left, right) => {
    if (left.costNano !== right.costNano) return left.costNano - right.costNano;
    const leftRank = TIER_RANK[left.candidate.tier] ?? 99;
    const rightRank = TIER_RANK[right.candidate.tier] ?? 99;
    if (leftRank !== rightRank) return leftRank - rightRank;
    const providerCompare = left.candidate.provider.localeCompare(right.candidate.provider);
    if (providerCompare !== 0) return providerCompare;
    return left.candidate.modelId.localeCompare(right.candidate.modelId);
  });

  /** @type {Array<Record<string, any>>} */
  const candidates = eligible.map((entry, index) => ({
    rank: index + 1,
    ...entry.candidate,
  }));
  const selected = candidates[0] ?? null;

  const explanation = [];
  if (!selected) {
    explanation.push('No catalogue model satisfies all constraints for this request.');
    if (excluded.length > 0) {
      const counts = new Map();
      for (const entry of excluded) {
        for (const reason of entry.reasons) {
          counts.set(reason, (counts.get(reason) ?? 0) + 1);
        }
      }
      const top = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 3)
        .map(([reason, count]) => `${reason} (${count})`);
      explanation.push(`Exclusion summary: ${top.join('; ')}.`);
    }
    if (request.maxLatencyMs !== undefined) {
      explanation.push(
        'Latency-constrained routing needs measured latency metadata from benchmarks; none was available for the catalogue.',
      );
    }
  } else {
    explanation.push(
      `Selected ${selected.displayName} (${selected.provider}/${selected.modelId}) at an estimated $${selected.estimatedMonthlyCost.toFixed(2)}/month list-price cost.`,
    );
    explanation.push(...selected.reasons);
    if (candidates.length > 1) {
      const next = candidates[1];
      const delta = next.estimatedMonthlyCost - selected.estimatedMonthlyCost;
      explanation.push(
        `It is the lowest-cost eligible option among ${candidates.length} candidates; next is ${next.displayName} at $${next.estimatedMonthlyCost.toFixed(2)}/month (${delta >= 0 ? '+' : ''}$${delta.toFixed(2)}).`,
      );
    } else {
      explanation.push('It is the only model that satisfies every constraint.');
    }
    explanation.push(
      `${excluded.length} catalogue ${excluded.length === 1 ? 'model was' : 'models were'} excluded by quality, capability, provider or budget policy.`,
    );
  }

  const assumptions = [
    'Recommendations use list input/output prices from the active catalogue; caching, batch and committed-capacity scenarios are not applied to this estimate.',
    'Estimated monthly cost is a projection from the supplied token and request counts, not a quote or guarantee.',
    'Quality eligibility uses the declared catalogue tier policy, not benchmark results; tier labels are metadata judgments.',
    'A capability is treated as supported only when the catalogue explicitly records it; undocumented capabilities are excluded when required.',
  ];
  if (request.maxLatencyMs !== undefined) {
    assumptions.push(
      'A latency target was requested, but no model currently has measured latency metadata, so latency-constrained requests return no selection until benchmarks populate it.',
    );
  }

  return {
    selected,
    candidates,
    excluded,
    explanation,
    assumptions,
    policy: {
      qualityRequirement: request.qualityRequirement,
      allowedTiers: [...allowedTiers],
      evaluatedModels: models.length,
    },
  };
}
