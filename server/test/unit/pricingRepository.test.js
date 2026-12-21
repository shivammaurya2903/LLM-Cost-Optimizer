import { describe, expect, it } from 'vitest';

import {
  buildPricingSnapshot,
  mapCatalogueRow,
  parseModalities,
} from '../../src/repositories/pricingRepository.js';

describe('catalogue mapping', () => {
  it('maps price versions plus capability metadata into the catalogue contract', () => {
    const mapped = mapCatalogueRow(
      {
        id: 42n,
        provider: 'openai',
        modelId: 'gpt-test',
        displayName: 'GPT Test',
        inputUsdPer1m: '2.000000',
        outputUsdPer1m: '10.000000',
        cachedInputUsdPer1m: '0.200000',
        supportsCaching: true,
        supportsBatch: true,
        batchDiscountPercent: '50.00',
        pricingUnit: 'per_1m_tokens',
        sourceUrl: 'https://example.com/pricing',
        dateChecked: new Date('2026-12-16T00:00:00.000Z'),
        effectiveDate: new Date('2026-12-16T00:00:00.000Z'),
        isVerified: true,
      },
      {
        tier: 'mid',
        contextWindow: 200_000,
        qualityNotes: 'notes',
        evidenceUrl: 'https://example.com/model',
        supportsStreaming: true,
        supportsTools: false,
        supportsStructuredOutput: null,
        inputModalities: 'text, image',
        outputModalities: 'text',
        maxOutputTokens: 16_000,
      },
    );

    expect(mapped).toMatchObject({
      provider: 'openai',
      modelId: 'gpt-test',
      tier: 'mid',
      inputUsdPer1m: 2,
      outputUsdPer1m: 10,
      cachedInputUsdPer1m: 0.2,
      batchDiscountPercent: 50,
      dateChecked: '2026-12-16',
      effectiveDate: '2026-12-16',
      priceVersionId: '42',
      isVerified: true,
      contextWindow: 200_000,
      supportsStreaming: true,
      supportsTools: false,
      supportsStructuredOutput: null,
      inputModalities: ['text', 'image'],
      outputModalities: ['text'],
      maxOutputTokens: 16_000,
    });
  });

  it('treats unknown capabilities as null instead of guessing', () => {
    const mapped = mapCatalogueRow(
      {
        id: 7n,
        provider: 'acme',
        modelId: 'm',
        displayName: 'M',
        inputUsdPer1m: 1,
        outputUsdPer1m: 2,
        cachedInputUsdPer1m: null,
        supportsCaching: false,
        supportsBatch: false,
        batchDiscountPercent: 0,
        pricingUnit: 'per_1m_tokens',
        sourceUrl: 'https://example.com',
        dateChecked: '2026-12-16',
        isVerified: false,
      },
      null,
    );
    expect(mapped.tier).toBeNull();
    expect(mapped.contextWindow).toBeNull();
    expect(mapped.supportsStreaming).toBeNull();
    expect(mapped.inputModalities).toBeNull();
    expect(mapped.priceVersionId).toBe('7');
  });

  it('parses modality lists defensively', () => {
    expect(parseModalities('text,image')).toEqual(['text', 'image']);
    expect(parseModalities(' , ')).toBeNull();
    expect(parseModalities(['TEXT', ' audio '])).toEqual(['text', 'audio']);
    expect(parseModalities(null)).toBeNull();
  });

  it('normalizes PostgreSQL DECIMAL strings, BigInt ids and 1/0 flags', () => {
    const mapped = mapCatalogueRow(
      {
        id: 99n,
        provider: 'openai',
        modelId: 'gpt-legacy',
        displayName: 'GPT Legacy',
        inputUsdPer1m: '1.250000',
        outputUsdPer1m: '5.000000',
        cachedInputUsdPer1m: '',
        supportsCaching: 1,
        supportsBatch: '0',
        batchDiscountPercent: '0.00',
        pricingUnit: 'per_1m_tokens',
        sourceUrl: 'https://example.com/pricing',
        dateChecked: '2026-12-16T00:00:00.000Z',
        effectiveDate: '2026-12-16',
        isVerified: 1,
      },
      null,
    );

    expect(mapped).toMatchObject({
      provider: 'openai',
      modelId: 'gpt-legacy',
      inputUsdPer1m: 1.25,
      outputUsdPer1m: 5,
      cachedInputUsdPer1m: null,
      supportsCaching: true,
      supportsBatch: false,
      batchDiscountPercent: 0,
      dateChecked: '2026-12-16',
      effectiveDate: '2026-12-16',
      priceVersionId: '99',
      isVerified: true,
    });
  });
});

describe('buildPricingSnapshot', () => {
  it('records version provenance, effective dates and engine options', () => {
    const snapshot = buildPricingSnapshot(
      [
        {
          provider: 'openai',
          modelId: 'gpt-test',
          displayName: 'GPT Test',
          tier: 'mid',
          inputUsdPer1m: 2,
          outputUsdPer1m: 10,
          cachedInputUsdPer1m: 0.2,
          batchDiscountPercent: 50,
          supportsCaching: true,
          supportsBatch: true,
          pricingUnit: 'per_1m_tokens',
          sourceUrl: 'https://example.com',
          dateChecked: '2026-12-16',
          effectiveDate: '2026-12-16',
          priceVersionId: '42',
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
        },
      ],
      '2026-12-16',
      ['openai:gpt-test'],
      {
        engineVersion: 'cost-engine-2',
        meterlineDiscountPercent: 15,
        disabledLevers: ['batch'],
      },
    );

    expect(snapshot).toMatchObject({
      snapshotVersion: 2,
      engineVersion: 'cost-engine-2',
      checkedAt: '2026-12-16',
      meterlineDiscountPercent: 15,
      disabledLevers: ['batch'],
      usedModels: ['openai:gpt-test'],
    });
    expect(snapshot.models[0]).toMatchObject({
      priceVersionId: '42',
      effectiveDate: '2026-12-16',
      isVerified: true,
    });
    expect(snapshot.meterlineNote).toContain('15% Meterline');
  });

  it('labels a zero Meterline scenario as disabled', () => {
    const snapshot = buildPricingSnapshot([], '2026-12-16', [], {
      meterlineDiscountPercent: 0,
    });
    expect(snapshot.meterlineNote).toMatch(/disabled/i);
    expect(snapshot.meterlineDiscountPercent).toBe(0);
  });
});
