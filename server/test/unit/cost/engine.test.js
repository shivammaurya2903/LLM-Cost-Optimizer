import { describe, expect, it } from 'vitest';

import {
  CostEngineError,
  aggregateLineResults,
  analyzeLine,
  analyzeWorkloads,
  classifyThresholds,
} from '../../../src/services/cost/index.js';
import { computeBaseline } from '../../../src/services/cost/baseline.js';
import { percentOfNano } from '../../../src/services/cost/money.js';

const FLAGSHIP = {
  provider: 'acme',
  modelId: 'acme-flagship',
  displayName: 'Acme Flagship',
  tier: 'flagship',
  inputUsdPer1m: 8,
  outputUsdPer1m: 40,
  cachedInputUsdPer1m: 0.4,
  supportsCaching: true,
  supportsBatch: true,
  batchDiscountPercent: 50,
  dateChecked: '2026-12-16',
};

const MID = {
  provider: 'acme',
  modelId: 'acme-mid',
  displayName: 'Acme Mid',
  tier: 'mid',
  inputUsdPer1m: 2,
  outputUsdPer1m: 10,
  cachedInputUsdPer1m: 0.1,
  supportsCaching: true,
  supportsBatch: true,
  batchDiscountPercent: 50,
  dateChecked: '2026-12-16',
};

const SMALL = {
  provider: 'acme',
  modelId: 'acme-small',
  displayName: 'Acme Small',
  tier: 'small',
  inputUsdPer1m: 0.1,
  outputUsdPer1m: 0.5,
  cachedInputUsdPer1m: 0.01,
  supportsCaching: true,
  supportsBatch: true,
  batchDiscountPercent: 50,
  dateChecked: '2026-12-16',
};

// Provider with no small tier, no documented cached-input price and no batch
// program: exercises every ineligibility path.
const SOLO = {
  provider: 'solo',
  modelId: 'solo-only',
  displayName: 'Solo Only',
  tier: 'flagship',
  inputUsdPer1m: 4,
  outputUsdPer1m: 20,
  cachedInputUsdPer1m: null,
  supportsCaching: false,
  supportsBatch: false,
  batchDiscountPercent: 0,
  dateChecked: '2026-12-01',
};

const MODELS = [FLAGSHIP, MID, SMALL, SOLO];

const BASE_LINE = {
  provider: 'acme',
  modelId: 'acme-flagship',
  requestsPerMonth: 100_000,
  inputTokensPerRequest: 1_000,
  outputTokensPerRequest: 500,
  taskType: 'summarization',
  qualityRequirement: 'balanced',
  repeatedPrefixShare: 0.4,
  batchEligibleShare: 0.2,
};

const MID_LINE = {
  provider: 'acme',
  modelId: 'acme-mid',
  requestsPerMonth: 50_000,
  inputTokensPerRequest: 800,
  outputTokensPerRequest: 200,
  taskType: 'code',
  qualityRequirement: 'balanced',
  repeatedPrefixShare: 0,
  batchEligibleShare: 0.2,
};

const SOLO_LINE = {
  provider: 'solo',
  modelId: 'solo-only',
  requestsPerMonth: 10_000,
  inputTokensPerRequest: 1_000,
  outputTokensPerRequest: 500,
  taskType: 'reasoning',
  qualityRequirement: 'highest',
  repeatedPrefixShare: 0.4,
  batchEligibleShare: 0.5,
};

/**
 * @param {Record<string, unknown>} [overrides]
 */
function line(overrides = {}) {
  return { ...BASE_LINE, ...overrides };
}

/** @param {() => unknown} fn */
function captureError(fn) {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('Expected the function to throw.');
}

/** @param {number} usd */
function micro(usd) {
  return Math.round(usd * 1e6);
}

describe('cost engine — baseline', () => {
  it('computes input, output and total baseline cost in nano-USD', () => {
    const baseline = computeBaseline(BASE_LINE, FLAGSHIP);
    // 100M input tokens at $8/1M = $800 = 800,000,000,000 nUSD.
    // 50M output tokens at $40/1M = $2,000 = 2,000,000,000,000 nUSD.
    expect(baseline.inputCostNano).toBe(800_000_000_000);
    expect(baseline.outputCostNano).toBe(2_000_000_000_000);
    expect(baseline.totalCostNano).toBe(2_800_000_000_000);
  });
});

describe('cost engine — pipeline arithmetic', () => {
  it('applies routing, downgrade, caching, batch and Meterline in the fixed order', () => {
    const analysis = analyzeLine(BASE_LINE, MODELS);

    expect(analysis.baselineCostNano).toBe(2_800_000_000_000);
    expect(analysis.levers).toEqual({
      routingNano: 1_382_500_000_000,
      // Downgrade acts only on the 50% non-routed remainder, not the whole line.
      downgradeNano: 1_050_000_000_000,
      cachingNano: 31_840_000_000,
      batchNano: 36_750_000_000,
      meterlineNano: 59_782_000_000,
    });
    expect(analysis.optimizedCostNano).toBe(239_128_000_000);
    expect(analysis.downgrade.targetModelId).toBe('acme-mid');
  });

  it('makes lever contributions sum exactly to baseline minus optimized (no double counting)', () => {
    const analysis = analyzeLine(BASE_LINE, MODELS);
    const leverSum = Object.values(analysis.levers).reduce((sum, value) => sum + value, 0);

    expect(leverSum).toBe(2_560_872_000_000);
    expect(leverSum).toBe(analysis.baselineCostNano - analysis.optimizedCostNano);
    // Every contribution is a non-negative integer: no float drift, no closeTo.
    for (const value of Object.values(analysis.levers)) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
    }
  });

  it('computes Meterline as exactly 20% of the residual optimized cost', () => {
    const analysis = analyzeLine(BASE_LINE, MODELS);

    expect(analysis.residualBeforeMeterlineNano).toBe(298_910_000_000);
    expect(analysis.levers.meterlineNano).toBe(
      percentOfNano(analysis.residualBeforeMeterlineNano, 20),
    );
    expect(analysis.levers.meterlineNano).toBe(59_782_000_000);
    expect(analysis.residualBeforeMeterlineNano - analysis.levers.meterlineNano).toBe(
      analysis.optimizedCostNano,
    );

    // Without any other eligible lever, Meterline is the only contribution.
    const solo = analyzeLine(SOLO_LINE, MODELS);
    expect(solo.levers).toEqual({
      routingNano: 0,
      downgradeNano: 0,
      cachingNano: 0,
      batchNano: 0,
      meterlineNano: 28_000_000_000,
    });
    expect(solo.optimizedCostNano).toBe(112_000_000_000);
  });
});

describe('cost engine — caching', () => {
  it('applies caching only when the model documents a cached price and the prefix share is positive', () => {
    const documented = analyzeLine(BASE_LINE, MODELS);
    expect(documented.eligibility.caching.eligible).toBe(true);
    expect(documented.levers.cachingNano).toBe(31_840_000_000);

    const noPrefix = analyzeLine(line({ repeatedPrefixShare: 0 }), MODELS);
    expect(noPrefix.eligibility.caching.eligible).toBe(false);
    expect(noPrefix.eligibility.caching.reason).toMatch(/Repeated-prefix share is 0/);
    expect(noPrefix.levers.cachingNano).toBe(0);

    const undocumented = analyzeLine(SOLO_LINE, MODELS);
    expect(undocumented.eligibility.caching.eligible).toBe(false);
    expect(undocumented.eligibility.caching.reason).toMatch(
      /No serving model documents a cached-input price/i,
    );
    expect(undocumented.levers.cachingNano).toBe(0);
  });

  it('never gives batch traffic a cache discount and only prices the realtime prefix', () => {
    // Batch share 0: every request is realtime, so caching is larger.
    const realtimeOnly = analyzeLine(line({ batchEligibleShare: 0 }), MODELS);
    expect(realtimeOnly.levers.cachingNano).toBe(39_800_000_000);

    // Batch share 0.2: only the 80% realtime portion is cached (31.84e9).
    expect(analyzeLine(BASE_LINE, MODELS).levers.cachingNano).toBe(31_840_000_000);

    // Batch share 1: no realtime traffic at all, so caching is ineligible/zero.
    const allBatch = analyzeLine(line({ batchEligibleShare: 1 }), MODELS);
    expect(allBatch.eligibility.caching.eligible).toBe(false);
    expect(allBatch.eligibility.caching.reason).toMatch(
      /batch traffic receives no cache discount/i,
    );
    expect(allBatch.levers.cachingNano).toBe(0);
  });
});

describe('cost engine — batch', () => {
  it('applies batch pricing only when the serving model supports it', () => {
    const supported = analyzeLine(BASE_LINE, MODELS);
    expect(supported.eligibility.batch.eligible).toBe(true);
    expect(supported.levers.batchNano).toBe(36_750_000_000);

    const zeroShare = analyzeLine(line({ batchEligibleShare: 0 }), MODELS);
    expect(zeroShare.eligibility.batch.eligible).toBe(false);
    expect(zeroShare.eligibility.batch.reason).toMatch(/Batch-eligible share is 0/);
    expect(zeroShare.levers.batchNano).toBe(0);

    const unsupported = analyzeLine(SOLO_LINE, MODELS);
    expect(unsupported.eligibility.batch.eligible).toBe(false);
    expect(unsupported.eligibility.batch.reason).toMatch(
      /No serving model documents a supported batch discount/i,
    );
    expect(unsupported.levers.batchNano).toBe(0);
  });
});

describe('cost engine — routing eligibility', () => {
  it('marks routing ineligible for a provider without a small tier', () => {
    const analysis = analyzeLine(
      line({
        provider: 'solo',
        modelId: 'solo-only',
        taskType: 'classification',
        qualityRequirement: 'cost_first',
        batchEligibleShare: 0,
      }),
      MODELS,
    );

    // The heuristic would allow 75% routing, but no small model is documented.
    expect(analysis.eligibility.routing.eligible).toBe(false);
    expect(analysis.eligibility.routing.reason).toMatch(/documents no small tier/i);
    expect(analysis.levers.routingNano).toBe(0);
    expect(analysis.downgrade.eligible).toBe(false);
  });
});

describe('cost engine — aggregation and contract', () => {
  it('aggregates multiple lines and keeps exact nano-USD lever sums', () => {
    const analyses = [
      analyzeLine(BASE_LINE, MODELS, 0),
      analyzeLine(MID_LINE, MODELS, 1),
    ];
    const totals = aggregateLineResults(analyses);
    const leverSum = Object.values(totals.leversNano).reduce((sum, value) => sum + value, 0);

    expect(totals.baselineNano).toBe(2_980_000_000_000);
    expect(totals.savingsNano).toBe(2_635_896_000_000);
    expect(leverSum).toBe(totals.savingsNano);
    expect(totals.savingsNano).toBe(totals.baselineNano - totals.optimizedNano);

    const result = analyzeWorkloads([BASE_LINE, MID_LINE], MODELS);
    expect(result.lines.map((entry) => entry.index)).toEqual([0, 1]);
    expect(result.baselineMonthlyCost).toBe(2980);
    expect(result.optimizedMonthlyCost).toBe(344.104);
    expect(result.monthlySavings).toBe(2635.896);
    expect(result.savingsPercentage).toBe(88.4529);
    expect(result.levers).toEqual({
      routing: 1416.7,
      downgrade: 1050,
      caching: 31.84,
      batch: 51.33,
      meterline: 86.026,
    });

    const leverMicro = Object.values(result.levers).reduce(
      (sum, value) => sum + micro(value),
      0,
    );
    expect(leverMicro).toBe(micro(result.monthlySavings));
    expect(micro(result.baselineMonthlyCost) - micro(result.optimizedMonthlyCost)).toBe(
      micro(result.monthlySavings),
    );
  });

  it('returns exactly the documented top-level and per-line keys', () => {
    const result = analyzeWorkloads([BASE_LINE], MODELS);

    expect(Object.keys(result)).toEqual([
      'currency',
      'engineVersion',
      'pricingCheckedAt',
      'baselineMonthlyCost',
      'optimizedMonthlyCost',
      'monthlySavings',
      'annualSavings',
      'savingsPercentage',
      'meterlineDiscountPercent',
      'disabledLevers',
      'levers',
      'options',
      'topOptions',
      'thresholds',
      'lines',
      'assumptions',
    ]);
    expect(Object.keys(result.lines[0])).toEqual([
      'index',
      'provider',
      'modelId',
      'displayName',
      'baselineMonthlyCost',
      'optimizedMonthlyCost',
      'monthlySavings',
      'levers',
      'eligibility',
      'alternativeModel',
      'assumptions',
      'explanation',
    ]);
    expect(Object.keys(result.lines[0].levers)).toEqual([
      'routing',
      'downgrade',
      'caching',
      'batch',
      'meterline',
    ]);
  });

  it('returns all zeros for zero usage without NaN', () => {
    const zeroLine = line({ requestsPerMonth: 0 });
    const analysis = analyzeLine(zeroLine, MODELS);
    expect(analysis.baselineCostNano).toBe(0);
    expect(analysis.optimizedCostNano).toBe(0);
    expect(analysis.levers).toEqual({
      routingNano: 0,
      downgradeNano: 0,
      cachingNano: 0,
      batchNano: 0,
      meterlineNano: 0,
    });

    const result = analyzeWorkloads([zeroLine], MODELS);
    expect(result.baselineMonthlyCost).toBe(0);
    expect(result.optimizedMonthlyCost).toBe(0);
    expect(result.monthlySavings).toBe(0);
    expect(result.annualSavings).toBe(0);
    expect(result.savingsPercentage).toBe(0);
    expect(result.levers).toEqual({
      routing: 0,
      downgrade: 0,
      caching: 0,
      batch: 0,
      meterline: 0,
    });
    expect(result.lines[0].monthlySavings).toBe(0);
    expect(result.lines[0].alternativeModel?.monthlyCost).toBe(0);

    for (const value of Object.values(result.levers)) {
      expect(Number.isFinite(value)).toBe(true);
    }
    expect(JSON.stringify(result)).not.toContain('NaN');
  });

  it('reports the informational alternative-model full-switch cost without adding it to totals', () => {
    const analysis = analyzeLine(BASE_LINE, MODELS);
    expect(analysis.alternativeModel).toEqual({
      modelId: 'acme-mid',
      displayName: 'Acme Mid',
      monthlyCostNano: 700_000_000_000,
    });

    const midAnalysis = analyzeLine(MID_LINE, MODELS);
    expect(midAnalysis.alternativeModel).toEqual({
      modelId: 'acme-small',
      displayName: 'Acme Small',
      monthlyCostNano: 9_000_000_000,
    });

    const smallAnalysis = analyzeLine({ ...MID_LINE, modelId: 'acme-small' }, MODELS);
    expect(smallAnalysis.alternativeModel).toBeNull();

    const result = analyzeWorkloads([BASE_LINE], MODELS);
    expect(result.lines[0].alternativeModel).toEqual({
      modelId: 'acme-mid',
      displayName: 'Acme Mid',
      monthlyCost: 700,
    });
    // The alternative reference must not change the optimized total.
    expect(result.optimizedMonthlyCost).toBe(239.128);
  });

  it('computes annual savings as twelve times monthly savings', () => {
    const result = analyzeWorkloads([BASE_LINE], MODELS);
    expect(result.monthlySavings).toBe(2560.872);
    expect(result.annualSavings).toBe(30730.464);
    expect(micro(result.monthlySavings) * 12).toBe(micro(result.annualSavings));
  });

  it('throws UNKNOWN_MODEL with the offending line index', () => {
    const caught = captureError(() =>
      analyzeWorkloads([BASE_LINE, line({ modelId: 'not-a-model' })], MODELS),
    );

    expect(caught).toBeInstanceOf(CostEngineError);
    expect(caught.code).toBe('UNKNOWN_MODEL');
    expect(caught.details).toMatchObject({
      lineIndex: 1,
      provider: 'acme',
      modelId: 'not-a-model',
    });
    expect(caught.lineIndex).toBe(1);
  });

  it('throws INVALID_LINE for negative values and invalid shares', () => {
    const negative = captureError(() =>
      analyzeWorkloads([line({ requestsPerMonth: -1 })], MODELS),
    );
    expect(negative).toBeInstanceOf(CostEngineError);
    expect(negative.code).toBe('INVALID_LINE');
    expect(negative.details).toMatchObject({
      lineIndex: 0,
      field: 'requestsPerMonth',
    });

    const badShare = captureError(() =>
      analyzeLine(line({ repeatedPrefixShare: 1.2 }), MODELS),
    );
    expect(badShare.code).toBe('INVALID_LINE');
    expect(badShare.details.field).toBe('repeatedPrefixShare');

    const badTask = captureError(() => analyzeLine(line({ taskType: 'translation' }), MODELS));
    expect(badTask.code).toBe('INVALID_LINE');
    expect(badTask.details.field).toBe('taskType');
  });

  it('rejects a line above the safe monthly token ceiling instead of losing precision', () => {
    const huge = captureError(() =>
      analyzeLine(
        line({
          requestsPerMonth: 1_000_000,
          inputTokensPerRequest: 200_000,
          outputTokensPerRequest: 100_000,
        }),
        MODELS,
      ),
    );

    expect(huge).toBeInstanceOf(CostEngineError);
    expect(huge.code).toBe('INVALID_LINE');
    expect(huge.details.field).toBe('requestsPerMonth');
    expect(huge.message).toMatch(/safe pricing ceiling/i);
  });

  it('rejects a report above the $1,000,000 monthly reporting ceiling', () => {
    // 200B monthly tokens on the $8/$40 flagship: baseline ≈ $4.8M/month, which
    // is representable per line but above the documented report ceiling.
    const aboveCap = captureError(() =>
      analyzeWorkloads(
        [
          line({
            requestsPerMonth: 100_000,
            inputTokensPerRequest: 1_000_000,
            outputTokensPerRequest: 1_000_000,
          }),
        ],
        MODELS,
      ),
    );

    expect(aboveCap).toBeInstanceOf(CostEngineError);
    expect(aboveCap.code).toBe('COST_RANGE');
    expect(aboveCap.details.field).toBe('workloadLines');
    expect(aboveCap.message).toMatch(/1,000,000/);
  });

  it('labels long-context requests that exceed the modelled input tier', () => {
    const report = analyzeWorkloads(
      [line({ inputTokensPerRequest: 150_000, outputTokensPerRequest: 500 })],
      MODELS,
    );

    expect(report.lines[0].assumptions.some((item) => /Long-context/.test(item))).toBe(true);
    expect(report.assumptions.some((item) => /long-context/i.test(item))).toBe(true);
  });
});

describe('cost engine — thresholds and options', () => {
  it('classifies high, standard and limited opportunity end to end', () => {
    expect(analyzeWorkloads([BASE_LINE], MODELS).thresholds).toEqual({
      level: 'high',
      highSavings: true,
      limitedOpportunity: false,
    });
    expect(analyzeWorkloads([line({ requestsPerMonth: 2_000 })], MODELS).thresholds).toEqual({
      level: 'standard',
      highSavings: false,
      limitedOpportunity: false,
    });
    expect(analyzeWorkloads([line({ requestsPerMonth: 100 })], MODELS).thresholds).toEqual({
      level: 'limited',
      highSavings: false,
      limitedOpportunity: true,
    });
  });

  it('applies the documented threshold boundaries', () => {
    expect(classifyThresholds(2_000, 1_000, 50)).toEqual({
      level: 'high',
      highSavings: true,
      limitedOpportunity: false,
    });
    expect(classifyThresholds(2_000, 999.99, 50)).toEqual({
      level: 'standard',
      highSavings: false,
      limitedOpportunity: false,
    });
    expect(classifyThresholds(2_000, 49.99, 50)).toEqual({
      level: 'limited',
      highSavings: false,
      limitedOpportunity: true,
    });
    // $100 of savings but under 10% of baseline is still limited.
    expect(classifyThresholds(2_000, 100, 9.9999)).toEqual({
      level: 'limited',
      highSavings: false,
      limitedOpportunity: true,
    });
    // Exactly $50 and exactly 10% is standard.
    expect(classifyThresholds(2_000, 50, 10)).toEqual({
      level: 'standard',
      highSavings: false,
      limitedOpportunity: false,
    });
  });

  it('ranks lever options by eligible savings and includes ineligible reasons', () => {
    const result = analyzeWorkloads([BASE_LINE], MODELS);
    expect(result.options.map((option) => option.lever)).toEqual([
      'routing',
      'downgrade',
      'batch',
      'caching',
    ]);
    expect(result.topOptions).toHaveLength(3);
    expect(result.topOptions.map((option) => option.lever)).toEqual([
      'routing',
      'downgrade',
      'batch',
    ]);
    expect(
      result.topOptions.every(
        (option) => option.eligible === true && option.monthlySavings > 0,
      ),
    ).toBe(true);
    expect(
      result.options.every(
        (option) => typeof option.reason === 'string' && option.reason.length > 0,
      ),
    ).toBe(true);

    const solo = analyzeWorkloads([SOLO_LINE], MODELS);
    expect(solo.options).toHaveLength(4);
    expect(
      solo.options.every(
        (option) => option.eligible === false && option.monthlySavings === 0,
      ),
    ).toBe(true);
    expect(solo.topOptions).toHaveLength(0);
    expect(solo.options.map((option) => option.reason).join(' ')).toMatch(/0%|no serving model/i);
  });

  it('produces factual explanations and dated, labelled assumptions', () => {
    const result = analyzeWorkloads([BASE_LINE], MODELS);
    const explanation = result.lines[0].explanation;

    expect(explanation).toContain('Baseline $2800.00/month');
    expect(explanation).toContain('Marginal contributions');
    expect(explanation).not.toMatch(/guarantee/i);
    expect(result.assumptions.length).toBeGreaterThan(0);
    expect(result.assumptions.some((entry) => /assignment assumption/.test(entry))).toBe(
      true,
    );
    expect(
      result.assumptions.some((entry) => /estimates, not quotes or guarantees/.test(entry)),
    ).toBe(true);
  });

  it('reports the latest dateChecked among used models as YYYY-MM-DD', () => {
    const datedModels = MODELS.map((model) => ({
      ...model,
      dateChecked:
        model.provider === 'acme'
          ? '2026-12-16T00:00:00.000Z'
          : new Date('2026-12-01T00:00:00.000Z'),
    }));

    expect(analyzeWorkloads([BASE_LINE], datedModels).pricingCheckedAt).toBe('2026-12-16');
    expect(analyzeWorkloads([SOLO_LINE], MODELS).pricingCheckedAt).toBe('2026-12-01');
  });

  it('prices PostgreSQL DECIMAL strings and 1/0 capability flags like native values', () => {
    const postgresModels = MODELS.map((model) =>
      model.provider === 'acme'
        ? {
            ...model,
            inputUsdPer1m: Number(model.inputUsdPer1m).toFixed(6),
            outputUsdPer1m: Number(model.outputUsdPer1m).toFixed(6),
            cachedInputUsdPer1m:
              model.cachedInputUsdPer1m === null
                ? null
                : Number(model.cachedInputUsdPer1m).toFixed(6),
            batchDiscountPercent: Number(model.batchDiscountPercent).toFixed(2),
            supportsCaching: 1,
            supportsBatch: 1,
          }
        : model,
    );

    const nativeResult = analyzeLine(BASE_LINE, MODELS);
    const postgresResult = analyzeLine(BASE_LINE, /** @type {any} */ (postgresModels));

    expect(postgresResult.eligibility.batch.eligible).toBe(nativeResult.eligibility.batch.eligible);
    expect(postgresResult.levers.batchNano).toBe(nativeResult.levers.batchNano);
    expect(postgresResult.levers.batchNano).toBeGreaterThan(0);
    expect(postgresResult.levers.cachingNano).toBe(nativeResult.levers.cachingNano);
    expect(postgresResult.optimizedCostNano).toBe(nativeResult.optimizedCostNano);
  });
});
