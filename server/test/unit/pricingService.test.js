import { describe, expect, it, vi } from 'vitest';

import { createPricingService } from '../../src/services/pricingService.js';

const NOW = new Date('2026-12-20T00:00:00.000Z');

function modelRow(overrides = {}) {
  return {
    provider: 'openai',
    modelId: 'gpt-test',
    displayName: 'GPT Test',
    tier: 'mid',
    inputUsdPer1m: 2,
    outputUsdPer1m: 10,
    cachedInputUsdPer1m: 0.2,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    pricingUnit: 'per_1m_tokens',
    sourceUrl: 'https://example.com/pricing',
    dateChecked: '2026-12-19',
    effectiveDate: '2026-12-19',
    priceVersionId: '1',
    isVerified: true,
    contextWindow: null,
    qualityNotes: null,
    evidenceUrl: null,
    supportsStreaming: null,
    supportsTools: null,
    supportsStructuredOutput: null,
    inputModalities: null,
    outputModalities: null,
    maxOutputTokens: null,
    ...overrides,
  };
}

function versionRow(overrides = {}) {
  return {
    priceVersionId: '10',
    provider: 'openai',
    modelId: 'gpt-test',
    displayName: 'GPT Test',
    inputUsdPer1m: 2,
    outputUsdPer1m: 10,
    cachedInputUsdPer1m: 0.2,
    batchDiscountPercent: 50,
    supportsCaching: true,
    supportsBatch: true,
    pricingUnit: 'per_1m_tokens',
    sourceUrl: 'https://example.com/pricing',
    dateChecked: '2026-12-19',
    effectiveDate: '2026-12-19',
    isActive: true,
    isVerified: true,
    createdAt: '2026-12-19T00:00:00.000Z',
    ...overrides,
  };
}

function setup(overrides = {}) {
  const repository = {
    listActiveCatalogue: vi.fn(async () => [modelRow()]),
    listPriceHistory: vi.fn(async () => [
      versionRow({ priceVersionId: '11', dateChecked: '2026-12-19' }),
      versionRow({ priceVersionId: '10', dateChecked: '2026-11-01' }),
    ]),
    listActiveWithPrevious: vi.fn(async () => []),
    recordPriceVersion: vi.fn(async (input) => ({
      priceVersionId: '12',
      ...input,
      dateChecked: '2026-12-20',
      effectiveDate: '2026-12-20',
    })),
    ...overrides.repository,
  };
  const service = createPricingService({
    repository,
    now: () => NOW,
    staleAfterDays: 30,
    meterlineDiscountPercent: 15,
    ...overrides.service,
  });
  return { service, repository };
}

describe('pricing intelligence service', () => {
  it('annotates the public catalogue with freshness and verification', async () => {
    const { service } = setup();
    const catalogue = await service.getPublicCatalogue();

    expect(catalogue.models).toHaveLength(1);
    expect(catalogue.models[0].freshness).toMatchObject({
      status: 'fresh',
      ageDays: 1,
    });
    expect(catalogue.models[0].isVerified).toBe(true);
    expect(catalogue.dateChecked).toBe('2026-12-19');
    expect(catalogue.meterlineDiscountPercent).toBe(15);
    expect(catalogue.freshness).toMatchObject({
      status: 'fresh',
      freshCount: 1,
      staleCount: 0,
      verifiedCount: 1,
      staleAfterDays: 30,
    });
    expect(catalogue.assumptions.some((line) => line.includes('15% Meterline'))).toBe(true);
  });

  it('reports stale prices without hiding them', async () => {
    const { service } = setup({
      repository: {
        listActiveCatalogue: vi.fn(async () => [modelRow({ dateChecked: '2026-01-01' })]),
      },
    });
    const catalogue = await service.getPublicCatalogue();
    expect(catalogue.models[0].freshness.status).toBe('stale');
    expect(catalogue.freshness.status).toBe('stale');
    expect(catalogue.freshness.staleCount).toBe(1);
  });

  it('returns history with diffs between adjacent versions', async () => {
    const { service } = setup({
      repository: {
        listPriceHistory: vi.fn(async () => [
          versionRow({ priceVersionId: '11', dateChecked: '2026-12-19', inputUsdPer1m: 1.5 }),
          versionRow({ priceVersionId: '10', dateChecked: '2026-11-01', inputUsdPer1m: 2 }),
        ]),
      },
    });
    const history = await service.getModelHistory('openai', 'gpt-test');
    expect(history.versions).toHaveLength(2);
    expect(history.changes).toHaveLength(1);
    expect(history.changes[0]).toMatchObject({
      fromVersionId: '10',
      toVersionId: '11',
      changes: [
        { field: 'inputUsdPer1m', previous: 2, current: 1.5, percentChange: -25 },
      ],
    });
  });

  it('throws 404 when a model has no price history', async () => {
    const { service } = setup({
      repository: { listPriceHistory: vi.fn(async () => []) },
    });
    await expect(service.getModelHistory('openai', 'nope')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });

  it('reports only changed recent versions', async () => {
    const { service } = setup({
      repository: {
        listActiveWithPrevious: vi.fn(async () => [
          {
            current: versionRow({ priceVersionId: '2', inputUsdPer1m: 1 }),
            previous: versionRow({ priceVersionId: '1', inputUsdPer1m: 2 }),
          },
          {
            current: versionRow({
              modelId: 'unchanged',
              priceVersionId: '4',
              inputUsdPer1m: 2,
            }),
            previous: versionRow({
              modelId: 'unchanged',
              priceVersionId: '3',
              inputUsdPer1m: 2,
            }),
          },
        ]),
      },
    });
    const result = await service.getRecentChanges(10);
    expect(result.changes).toHaveLength(1);
    expect(result.changes[0]).toMatchObject({ modelId: 'gpt-test', toVersionId: '2' });
    expect(result.checkedAt).toBe('2026-12-20');
  });

  it('applies defaults and records a validated admin price version', async () => {
    const { service, repository } = setup();
    const version = await service.applyAdminPricingUpdate({
      provider: 'openai',
      modelId: 'gpt-new',
      displayName: 'GPT New',
      tier: 'small',
      inputUsdPer1m: 0.5,
      outputUsdPer1m: 2,
      cachedInputUsdPer1m: 0.05,
      sourceUrl: 'https://example.com/pricing',
    });

    expect(repository.recordPriceVersion).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'openai',
        modelId: 'gpt-new',
        cachedInputUsdPer1m: 0.05,
        batchDiscountPercent: 0,
        supportsCaching: true,
        supportsBatch: false,
        isVerified: false,
        dateChecked: new Date('2026-12-20T00:00:00.000Z'),
        effectiveDate: new Date('2026-12-20T00:00:00.000Z'),
      }),
    );
    expect(version.priceVersionId).toBe('12');
  });

  it('rejects invalid admin updates with structured 422 details', async () => {
    const { service, repository } = setup();
    await expect(
      service.applyAdminPricingUpdate({
        provider: 'openai',
        modelId: 'gpt-new',
        displayName: 'GPT New',
        tier: 'small',
        inputUsdPer1m: 1,
        outputUsdPer1m: 2,
        cachedInputUsdPer1m: 2,
        supportsCaching: true,
        sourceUrl: 'not-a-url',
      }),
    ).rejects.toMatchObject({
      status: 422,
      code: 'VALIDATION_FAILED',
    });
    expect(repository.recordPriceVersion).not.toHaveBeenCalled();
  });
});
