import { describe, expect, it } from 'vitest';

import { CostEngineError } from '../../../src/services/cost/errors.js';
import { recommendRoute } from '../../../src/services/router/engine.js';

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
  priceVersionId: '1',
  isVerified: true,
  contextWindow: null,
  supportsStreaming: null,
  supportsTools: null,
  supportsStructuredOutput: null,
  inputModalities: null,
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
  priceVersionId: '2',
  isVerified: true,
  contextWindow: 200_000,
  supportsStreaming: true,
  supportsTools: true,
  supportsStructuredOutput: true,
  inputModalities: ['text', 'image'],
};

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
  priceVersionId: '3',
  isVerified: true,
  contextWindow: 1_000_000,
  supportsStreaming: true,
  supportsTools: true,
  supportsStructuredOutput: true,
  inputModalities: ['text', 'image', 'audio'],
};

const OTHER = {
  provider: 'other',
  modelId: 'other-small',
  displayName: 'Other Small',
  tier: 'small',
  inputUsdPer1m: 0.2,
  outputUsdPer1m: 0.6,
  cachedInputUsdPer1m: null,
  supportsCaching: false,
  supportsBatch: false,
  batchDiscountPercent: 0,
  dateChecked: '2026-12-10',
  priceVersionId: '4',
  isVerified: false,
  contextWindow: null,
  supportsStreaming: false,
  supportsTools: null,
  supportsStructuredOutput: null,
  inputModalities: ['text'],
};

const MODELS = [SMALL, MID, FLAGSHIP, OTHER];

const BASE_REQUEST = {
  taskType: 'summarization',
  qualityRequirement: 'balanced',
  requestsPerMonth: 10_000,
  inputTokensPerRequest: 1_000,
  outputTokensPerRequest: 500,
};

/**
 * @param {Record<string, any>} [overrides]
 * @returns {any}
 */
function request(overrides = {}) {
  return { ...BASE_REQUEST, ...overrides };
}

describe('routing engine — eligibility before cost', () => {
  it('selects the cheapest eligible model for a balanced requirement', () => {
    const result = recommendRoute(request(), MODELS);

    expect(result.selected).toMatchObject({
      provider: 'acme',
      modelId: 'acme-small',
      tier: 'small',
    });
    // 10k × (1000 × 0.1 + 500 × 0.5) / 1M = $3.50
    expect(result.selected.estimatedMonthlyCost).toBe(3.5);
    expect(result.candidates.map((c) => c.modelId)).toEqual([
      'acme-small',
      'other-small',
      'acme-mid',
      'acme-flagship',
    ]);
    expect(result.explanation[0]).toMatch(/Selected Acme Small/);
    expect(result.explanation.join(' ')).toMatch(/lowest-cost eligible option/i);
    expect(result.excluded).toEqual([]);
  });

  it('enforces the highest-quality floor before price', () => {
    const result = recommendRoute(request({ qualityRequirement: 'highest' }), MODELS);

    expect(result.selected.modelId).toBe('acme-flagship');
    expect(result.candidates).toHaveLength(1);
    expect(result.excluded).toHaveLength(3);
    expect(
      result.excluded.every((entry) =>
        entry.reasons.some((reason) => /does not meet the "highest" quality requirement/.test(reason)),
      ),
    ).toBe(true);
  });

  it('enforces high quality allowing flagship and mid only', () => {
    const result = recommendRoute(request({ qualityRequirement: 'high' }), MODELS);
    expect(result.candidates.map((c) => c.modelId)).toEqual(['acme-mid', 'acme-flagship']);
    expect(result.selected.modelId).toBe('acme-mid');
  });

  it('excludes models whose required capability is unsupported or undocumented', () => {
    const result = recommendRoute(
      request({ requiredCapabilities: { streaming: true } }),
      MODELS,
    );

    expect(result.selected.modelId).toBe('acme-mid');
    const small = result.excluded.find((entry) => entry.modelId === 'acme-small');
    expect(small.reasons).toEqual([
      expect.stringMatching(/Streaming support is not documented/i),
    ]);
    const other = result.excluded.find((entry) => entry.modelId === 'other-small');
    expect(other.reasons).toEqual([
      expect.stringMatching(/Streaming is not supported/i),
    ]);
  });

  it('requires every requested capability', () => {
    const result = recommendRoute(
      request({ requiredCapabilities: { tools: true, structuredOutput: true } }),
      MODELS,
    );
    expect(result.candidates.map((c) => c.modelId)).toEqual(['acme-mid', 'acme-flagship']);
    const excluded = result.excluded.find((entry) => entry.modelId === 'acme-small');
    expect(excluded.reasons.join(' ')).toMatch(/Tool calling support is not documented/);
    expect(excluded.reasons.join(' ')).toMatch(/Structured output support is not documented/);
  });

  it('verifies context window only when documented', () => {
    const result = recommendRoute(
      request({ requiredCapabilities: { minContextWindow: 150_000 } }),
      MODELS,
    );
    expect(result.candidates.map((c) => c.modelId)).toEqual(['acme-mid', 'acme-flagship']);
    expect(result.selected.modelId).toBe('acme-mid');
    const small = result.excluded.find((entry) => entry.modelId === 'acme-small');
    expect(small.reasons).toEqual([
      expect.stringMatching(/Context window is not documented/i),
    ]);
    const tooSmall = recommendRoute(
      request({ requiredCapabilities: { minContextWindow: 500_000 } }),
      MODELS,
    );
    expect(tooSmall.candidates.map((c) => c.modelId)).toEqual(['acme-flagship']);
    const mid = tooSmall.excluded.find((entry) => entry.modelId === 'acme-mid');
    expect(mid.reasons).toEqual([expect.stringMatching(/below the required 500,000/i)]);
  });

  it('requires documented input modalities', () => {
    const withImage = recommendRoute(
      request({ requiredCapabilities: { inputModalities: ['image'] } }),
      MODELS,
    );
    expect(withImage.candidates.map((c) => c.modelId)).toEqual(['acme-mid', 'acme-flagship']);
    const small = withImage.excluded.find((entry) => entry.modelId === 'acme-small');
    expect(small.reasons).toEqual([
      expect.stringMatching(/Input modalities are not documented/i),
    ]);

    const withAudio = recommendRoute(
      request({ requiredCapabilities: { inputModalities: ['audio'] } }),
      MODELS,
    );
    expect(withAudio.candidates.map((c) => c.modelId)).toEqual(['acme-flagship']);
    const mid = withAudio.excluded.find((entry) => entry.modelId === 'acme-mid');
    expect(mid.reasons).toEqual([
      expect.stringMatching(/Input modality requirement not met: audio/i),
    ]);
  });
});

describe('routing engine — policy and budget', () => {
  it('applies allowed and excluded provider policy', () => {
    const allowed = recommendRoute(request({ allowedProviders: ['other'] }), MODELS);
    expect(allowed.selected.modelId).toBe('other-small');
    expect(allowed.excluded).toHaveLength(3);
    expect(allowed.excluded[0].reasons.join(' ')).toMatch(/not in the allowed-provider policy/i);

    const excluded = recommendRoute(request({ excludedProviders: ['acme'] }), MODELS);
    expect(excluded.selected.modelId).toBe('other-small');
    expect(excluded.excluded).toHaveLength(3);
    expect(excluded.excluded[0].reasons.join(' ')).toMatch(/excluded by policy/i);
  });

  it('excludes models above the budget and returns no selection when none fit', () => {
    const result = recommendRoute(request({ budgetMonthlyUsd: 2 }), MODELS);

    expect(result.selected).toBeNull();
    expect(result.explanation[0]).toMatch(/No catalogue model satisfies all constraints/);
    expect(
      result.excluded.every((entry) =>
        entry.reasons.some((reason) => /exceeds the \$2\.00 budget/.test(reason)),
      ),
    ).toBe(true);
  });

  it('keeps only models within budget and omits over-budget options', () => {
    // Cheapest acme-small costs $3.50, other-small $5.00, acme-mid $70.
    const result = recommendRoute(request({ budgetMonthlyUsd: 5 }), MODELS);
    expect(result.candidates.map((c) => c.modelId)).toEqual(['acme-small', 'other-small']);
    expect(result.selected.modelId).toBe('acme-small');

    const withoutAcme = recommendRoute(
      request({ budgetMonthlyUsd: 5, excludedProviders: ['acme'] }),
      MODELS,
    );
    expect(withoutAcme.selected.modelId).toBe('other-small');
    expect(withoutAcme.selected.estimatedMonthlyCost).toBe(5);
  });

  it('never claims latency compliance without measured latency metadata', () => {
    const result = recommendRoute(request({ maxLatencyMs: 2_000 }), MODELS);
    expect(result.selected).toBeNull();
    expect(result.explanation.join(' ')).toMatch(/Latency is not measured/);
    expect(result.assumptions.join(' ')).toMatch(/measured latency metadata/i);
  });

  it('uses measured latency when catalogue metadata provides it', () => {
    const measured = MODELS.map((model) =>
      model.modelId === 'other-small' ? { ...model, medianLatencyMs: 1_200 } : { ...model, medianLatencyMs: 5_000 },
    );
    const result = recommendRoute(request({ maxLatencyMs: 2_000 }), measured);
    expect(result.candidates.map((c) => c.modelId)).toEqual(['other-small']);
    expect(result.selected.modelId).toBe('other-small');
  });
});

describe('routing engine — determinism and validation', () => {
  it('breaks equal-cost ties by tier quality, then provider and model id', () => {
    const twinSmall = {
      ...SMALL,
      provider: 'beta',
      modelId: 'beta-small',
      displayName: 'Beta Small',
    };
    const equal = [OTHER, SMALL, twinSmall];
    const result = recommendRoute(request({ qualityRequirement: 'cost_first' }), [
      ...equal,
      { ...MID, inputUsdPer1m: 0.1, outputUsdPer1m: 0.6 },
    ]);
    // acme-small and beta-small tie at $3.50; acme sorts before beta.
    expect(result.candidates.map((c) => `${c.provider}:${c.modelId}`)).toEqual([
      'acme:acme-small',
      'beta:beta-small',
      'acme:acme-mid',
      'other:other-small',
    ]);
    expect(result.candidates.every((candidate, index) => candidate.rank === index + 1)).toBe(true);
  });

  it('produces identical output for identical inputs (no hidden state)', () => {
    const first = recommendRoute(request(), MODELS);
    const second = recommendRoute(request(), MODELS);
    expect(second).toEqual(first);
  });

  it('throws INVALID_OPTIONS for bad quality requirements or negative usage', () => {
    expect(() =>
      recommendRoute(request({ qualityRequirement: 'ultra' }), MODELS),
    ).toThrowError(CostEngineError);
    try {
      recommendRoute(request({ requestsPerMonth: -1 }), MODELS);
      throw new Error('expected throw');
    } catch (error) {
      expect(error).toBeInstanceOf(CostEngineError);
      expect(error.code).toBe('INVALID_OPTIONS');
      expect(error.details.field).toBe('requestsPerMonth');
    }
    expect(() => recommendRoute(request(), null)).toThrowError(CostEngineError);
  });

  it('excludes catalogue rows with invalid pricing instead of crashing', () => {
    const broken = { ...SMALL, modelId: 'broken', inputUsdPer1m: 'not-a-number' };
    const result = recommendRoute(request(), [broken, MID]);
    expect(result.candidates.map((c) => c.modelId)).toEqual(['acme-mid']);
    expect(result.excluded[0].reasons).toEqual([
      'Catalogue pricing is invalid for this model.',
    ]);
  });
});
