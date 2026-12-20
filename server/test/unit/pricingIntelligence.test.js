import { describe, expect, it } from 'vitest';

import {
  assessPricingFreshness,
  diffPriceVersions,
  parseIsoDate,
  summarizeFreshness,
  validateAdminPricingInput,
} from '../../src/services/pricingIntelligence.js';

const NOW = new Date('2026-12-20T12:00:00.000Z');

describe('parseIsoDate', () => {
  it('accepts real YYYY-MM-DD dates and rejects impossible or malformed values', () => {
    expect(parseIsoDate('2026-12-20')).toBeInstanceOf(Date);
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('20-12-2026')).toBeNull();
    expect(parseIsoDate('2026-12-20T00:00:00Z')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
  });
});

describe('assessPricingFreshness', () => {
  it('marks prices at or within the stale window fresh', () => {
    expect(assessPricingFreshness('2026-12-20', NOW, 30)).toEqual({
      status: 'fresh',
      dateChecked: '2026-12-20',
      ageDays: 0,
      maxAgeDays: 30,
    });
    // Exactly 30 days old is still within the window.
    expect(assessPricingFreshness('2026-11-20', NOW, 30)).toMatchObject({
      status: 'fresh',
      ageDays: 30,
    });
  });

  it('marks prices older than the window stale', () => {
    expect(assessPricingFreshness('2026-11-19', NOW, 30)).toMatchObject({
      status: 'stale',
      ageDays: 31,
      maxAgeDays: 30,
    });
  });

  it('returns unknown for missing or unparseable dates', () => {
    for (const bad of [null, undefined, '', 'not-a-date', '2026-13-40']) {
      expect(assessPricingFreshness(bad, NOW, 30)).toEqual({
        status: 'unknown',
        dateChecked: null,
        ageDays: null,
        maxAgeDays: 30,
      });
    }
  });

  it('accepts Date instances and clamps future dates to zero age', () => {
    expect(
      assessPricingFreshness(new Date('2026-12-19T23:59:59.000Z'), NOW, 30),
    ).toMatchObject({ status: 'fresh', dateChecked: '2026-12-19', ageDays: 1 });
    expect(assessPricingFreshness('2027-01-01', NOW, 30)).toMatchObject({
      status: 'fresh',
      ageDays: 0,
    });
  });
});

describe('summarizeFreshness', () => {
  const model = (status) => ({ freshness: { status } });

  it('summarizes fresh, stale, mixed and unknown catalogues', () => {
    expect(summarizeFreshness([model('fresh'), model('fresh')], NOW, 30)).toMatchObject({
      status: 'fresh',
      freshCount: 2,
      staleCount: 0,
      unknownCount: 0,
      staleAfterDays: 30,
    });
    expect(summarizeFreshness([model('stale')], NOW, 30)).toMatchObject({
      status: 'stale',
      staleCount: 1,
    });
    expect(summarizeFreshness([model('fresh'), model('stale')], NOW, 30)).toMatchObject({
      status: 'mixed',
      freshCount: 1,
      staleCount: 1,
    });
    expect(summarizeFreshness([model('unknown')], NOW, 30)).toMatchObject({
      status: 'unknown',
      unknownCount: 1,
    });
    expect(summarizeFreshness([], NOW, 30)).toMatchObject({ status: 'unknown', reviewedCount: 0 });
  });
});

describe('diffPriceVersions', () => {
  const base = {
    inputUsdPer1m: 2,
    outputUsdPer1m: 10,
    cachedInputUsdPer1m: 0.2,
    batchDiscountPercent: 50,
    supportsCaching: true,
    supportsBatch: true,
    isVerified: true,
  };

  it('reports no change for identical versions', () => {
    expect(diffPriceVersions(base, { ...base })).toEqual({ changed: false, changes: [] });
  });

  it('reports numeric, boolean and percentage changes accurately', () => {
    const diff = diffPriceVersions(base, {
      ...base,
      inputUsdPer1m: 1.5,
      cachedInputUsdPer1m: null,
      supportsCaching: false,
      isVerified: false,
    });

    expect(diff.changed).toBe(true);
    expect(diff.changes).toEqual([
      { field: 'inputUsdPer1m', previous: 2, current: 1.5, percentChange: -25 },
      { field: 'cachedInputUsdPer1m', previous: 0.2, current: null, percentChange: null },
      { field: 'supportsCaching', previous: true, current: false, percentChange: null },
      { field: 'isVerified', previous: true, current: false, percentChange: null },
    ]);
  });

  it('handles missing previous or current versions without throwing', () => {
    expect(diffPriceVersions(null, base)).toEqual({ changed: false, changes: [] });
    expect(diffPriceVersions(base, null)).toEqual({ changed: false, changes: [] });
  });
});

describe('validateAdminPricingInput', () => {
  const valid = {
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
    sourceUrl: 'https://example.com/pricing',
    dateChecked: '2026-12-19',
    effectiveDate: '2026-12-19',
  };

  it('accepts a consistent update', () => {
    expect(validateAdminPricingInput(valid, NOW)).toEqual([]);
  });

  it('rejects a cached price that is not below the standard input price', () => {
    const errors = validateAdminPricingInput({ ...valid, cachedInputUsdPer1m: 2.5 }, NOW);
    expect(errors).toEqual([
      expect.objectContaining({ field: 'cachedInputUsdPer1m' }),
    ]);
  });

  it('rejects inconsistent capability flags and discounts', () => {
    expect(
      validateAdminPricingInput({ ...valid, cachedInputUsdPer1m: null }, NOW).map((e) => e.field),
    ).toContain('supportsCaching');
    expect(
      validateAdminPricingInput({ ...valid, batchDiscountPercent: 0 }, NOW).map((e) => e.field),
    ).toContain('supportsBatch');
    expect(
      validateAdminPricingInput({ ...valid, supportsBatch: false }, NOW).map((e) => e.field),
    ).toContain('supportsBatch');
    expect(
      validateAdminPricingInput({ ...valid, supportsCaching: false }, NOW).map((e) => e.field),
    ).toContain('supportsCaching');
  });

  it('rejects invalid URLs, dates and future check dates', () => {
    expect(validateAdminPricingInput({ ...valid, sourceUrl: 'ftp://example.com' }, NOW)).toEqual([
      expect.objectContaining({ field: 'sourceUrl' }),
    ]);
    expect(validateAdminPricingInput({ ...valid, dateChecked: '2026-02-30' }, NOW)).toEqual([
      expect.objectContaining({ field: 'dateChecked' }),
    ]);
    expect(validateAdminPricingInput({ ...valid, dateChecked: '2026-12-21' }, NOW)).toEqual([
      expect.objectContaining({ field: 'dateChecked' }),
    ]);
    expect(validateAdminPricingInput({ ...valid, effectiveDate: 'soon' }, NOW)).toEqual([
      expect.objectContaining({ field: 'effectiveDate' }),
    ]);
  });

  it('rejects negative prices and out-of-range batch discounts', () => {
    const fields = validateAdminPricingInput(
      { ...valid, inputUsdPer1m: -1, outputUsdPer1m: -2, batchDiscountPercent: 150 },
      NOW,
    ).map((entry) => entry.field);
    expect(fields).toEqual(
      expect.arrayContaining(['inputUsdPer1m', 'outputUsdPer1m', 'batchDiscountPercent']),
    );
  });
});
