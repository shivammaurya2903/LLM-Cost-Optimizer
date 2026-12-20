import { describe, expect, it } from 'vitest';

import {
  CostEngineError,
  analyzeLine,
  analyzeWorkloads,
  normalizeEngineOptions,
} from '../../../src/services/cost/index.js';

const MODELS = [
  {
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
  },
  {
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
  },
  {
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
  },
];

const LINE = {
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

/** @param {() => unknown} fn */
function captureError(fn) {
  try {
    fn();
  } catch (error) {
    return /** @type {any} */ (error);
  }
  throw new Error('Expected function to throw.');
}

describe('normalizeEngineOptions', () => {
  it('defaults to the shared Meterline assumption and no disabled levers', () => {
    expect(normalizeEngineOptions()).toMatchObject({
      meterlineDiscountPercent: 20,
      disabledLevers: [],
    });
  });

  it('deduplicates disabled levers', () => {
    const options = normalizeEngineOptions({ disabledLevers: ['batch', 'batch'] });
    expect(options.disabledLevers).toEqual(['batch']);
    expect(options.disabled.has('batch')).toBe(true);
  });

  it('rejects out-of-range discounts and unknown levers with INVALID_OPTIONS', () => {
    for (const percent of [-1, 101, Number.NaN, 'abc']) {
      const error = captureError(() =>
        normalizeEngineOptions({ meterlineDiscountPercent: percent }),
      );
      expect(error).toBeInstanceOf(CostEngineError);
      expect(error.code).toBe('INVALID_OPTIONS');
      expect(error.details.field).toBe('meterlineDiscountPercent');
    }
    const unknown = captureError(() =>
      normalizeEngineOptions({ disabledLevers: ['teleport'] }),
    );
    expect(unknown.code).toBe('INVALID_OPTIONS');
    expect(unknown.details.field).toBe('disabledLevers');

    const notArray = captureError(() =>
      normalizeEngineOptions({ disabledLevers: /** @type {any} */ ('batch') }),
    );
    expect(notArray.code).toBe('INVALID_OPTIONS');
  });
});

describe('configurable Meterline scenario', () => {
  it('applies a caller-supplied percentage and preserves the exact lever invariant', () => {
    const defaultResult = analyzeLine(LINE, MODELS);
    const customResult = analyzeLine(LINE, MODELS, 0, { meterlineDiscountPercent: 10 });

    expect(customResult.meterlineDiscountPercent).toBe(10);
    // 10% of the same residual is half of the 20% contribution (modulo rounding).
    expect(Math.abs(customResult.levers.meterlineNano - defaultResult.levers.meterlineNano / 2)).toBeLessThanOrEqual(1);
    expect(customResult.optimizedCostNano).toBe(
      customResult.residualBeforeMeterlineNano - customResult.levers.meterlineNano,
    );
    const leverSum = Object.values(customResult.levers).reduce((sum, value) => sum + value, 0);
    expect(leverSum).toBe(customResult.baselineCostNano - customResult.optimizedCostNano);
  });

  it('disables Meterline at 0% or when listed in disabledLevers', () => {
    for (const options of [
      { meterlineDiscountPercent: 0 },
      { disabledLevers: ['meterline'] },
    ]) {
      const analysis = analyzeLine(LINE, MODELS, 0, options);
      expect(analysis.levers.meterlineNano).toBe(0);
      expect(analysis.meterlineDiscountPercent).toBe(0);
      expect(analysis.optimizedCostNano).toBe(analysis.residualBeforeMeterlineNano);
      expect(
        analysis.assumptions.some((entry) => /Meterline committed-capacity scenario is disabled/.test(entry)),
      ).toBe(true);
    }
  });

  it('reports configured percent, disabled levers and disabled assumptions at report level', () => {
    const result = analyzeWorkloads([LINE], MODELS, {
      meterlineDiscountPercent: 12,
      disabledLevers: ['batch', 'caching'],
    });

    expect(result.meterlineDiscountPercent).toBe(12);
    expect(result.disabledLevers).toEqual(['batch', 'caching']);
    expect(result.levers.batch).toBe(0);
    expect(result.levers.caching).toBe(0);
    expect(result.assumptions.join(' ')).toMatch(/12% Meterline/);
    expect(result.lines[0].eligibility.batch).toEqual({
      eligible: false,
      reason: 'Batch pricing is disabled for this analysis.',
    });
    expect(result.lines[0].eligibility.caching).toEqual({
      eligible: false,
      reason: 'Cached-input pricing is disabled for this analysis.',
    });
    expect(JSON.stringify(result)).not.toMatch(/NaN/);
  });

  it('keeps the exact invariant when every lever is disabled', () => {
    const result = analyzeWorkloads([LINE], MODELS, {
      disabledLevers: ['routing', 'downgrade', 'caching', 'batch', 'meterline'],
    });

    expect(result.optimizedMonthlyCost).toBe(result.baselineMonthlyCost);
    expect(result.monthlySavings).toBe(0);
    expect(result.levers).toEqual({
      routing: 0,
      downgrade: 0,
      caching: 0,
      batch: 0,
      meterline: 0,
    });
    expect(result.lines[0].eligibility.routing.reason).toMatch(/disabled/i);
    expect(result.lines[0].explanation).toMatch(/Meterline scenario disabled/);
    expect(result.assumptions.join(' ')).toMatch(/disabled for this analysis/i);
  });

  it('surfaces INVALID_OPTIONS from analyzeWorkloads', () => {
    const error = captureError(() =>
      analyzeWorkloads([LINE], MODELS, { meterlineDiscountPercent: 250 }),
    );
    expect(error).toBeInstanceOf(CostEngineError);
    expect(error.code).toBe('INVALID_OPTIONS');
  });
});
