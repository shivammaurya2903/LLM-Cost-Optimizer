import { describe, expect, it } from 'vitest';

import {
  CATALOGUE,
  PRICING_DATE_CHECKED,
  PROVIDER_SOURCE_URLS,
} from '../../prisma/catalogue.js';
import { checkedDate, validateCatalogue } from '../../prisma/seed.js';

const PROVIDERS = ['openai', 'anthropic', 'google', 'mistral', 'deepseek', 'together'];
const TIERS = ['flagship', 'mid', 'small'];

describe('pricing catalogue invariants', () => {
  it('passes seed preflight validation and resolves the snapshot date', () => {
    expect(validateCatalogue(CATALOGUE)).toEqual({
      count: 17,
      providers: 6,
      tiers: ['flagship', 'mid', 'small'],
    });
    expect(checkedDate().toISOString()).toBe(`${PRICING_DATE_CHECKED}T00:00:00.000Z`);
    expect(() =>
      validateCatalogue(CATALOGUE.filter((entry) => entry.provider !== 'deepseek')),
    ).toThrow(/missing provider/i);
    expect(() => validateCatalogue([...CATALOGUE, CATALOGUE[0]])).toThrow(
      /Duplicate catalogue entry/i,
    );
  });

  it('covers all six required providers with dated official sources', () => {
    const providers = new Set(CATALOGUE.map((entry) => entry.provider));
    expect([...providers].sort()).toEqual([...PROVIDERS].sort());
    expect(PRICING_DATE_CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    for (const entry of CATALOGUE) {
      expect(entry.sourceUrl).toBe(PROVIDER_SOURCE_URLS[entry.provider]);
      expect(entry.sourceUrl).toMatch(/^https:\/\//);
    }
  });

  it('retains all 17 required catalogue entries after the PostgreSQL migration', () => {
    expect(CATALOGUE).toHaveLength(17);
    const counts = Object.fromEntries(
      PROVIDERS.map((provider) => [
        provider,
        CATALOGUE.filter((entry) => entry.provider === provider).length,
      ]),
    );
    expect(counts).toEqual({
      openai: 3,
      anthropic: 3,
      google: 3,
      mistral: 3,
      deepseek: 2,
      together: 3,
    });
  });

  it('has unique provider/model identifiers and documented tiers', () => {
    const keys = CATALOGUE.map((entry) => `${entry.provider}:${entry.modelId}`);
    expect(new Set(keys).size).toBe(keys.length);

    for (const entry of CATALOGUE) {
      expect(TIERS).toContain(entry.tier);
      expect(entry.displayName.length).toBeGreaterThan(0);
      expect(entry.qualityNotes.length).toBeGreaterThan(20);
    }
  });

  it('exposes flagship, mid and small tiers across the catalogue', () => {
    for (const tier of TIERS) {
      expect(CATALOGUE.some((entry) => entry.tier === tier)).toBe(true);
    }
    // At least one provider offers all three tiers for routing + downgrade demos.
    const providersWithAllTiers = PROVIDERS.filter(
      (provider) =>
        new Set(
          CATALOGUE.filter((entry) => entry.provider === provider).map((entry) => entry.tier),
        ).size === 3,
    );
    expect(providersWithAllTiers.length).toBeGreaterThan(0);
  });

  it('includes a hosted open-weight model', () => {
    const openWeight = CATALOGUE.filter(
      (entry) =>
        entry.provider === 'together' &&
        (entry.displayName.toLowerCase().includes('open-weight') ||
          entry.qualityNotes.toLowerCase().includes('open-weight')),
    );
    expect(openWeight.length).toBeGreaterThan(0);
  });

  it('keeps cache and batch capability flags consistent with prices', () => {
    for (const entry of CATALOGUE) {
      expect(entry.inputUsdPer1m).toBeGreaterThan(0);
      expect(entry.outputUsdPer1m).toBeGreaterThan(0);

      if (entry.supportsCaching) {
        expect(entry.cachedInputUsdPer1m).not.toBeNull();
        expect(entry.cachedInputUsdPer1m).toBeGreaterThan(0);
        expect(entry.cachedInputUsdPer1m).toBeLessThanOrEqual(entry.inputUsdPer1m);
      } else {
        expect(entry.cachedInputUsdPer1m).toBeNull();
      }

      if (entry.supportsBatch) {
        expect(entry.batchDiscountPercent).toBeGreaterThan(0);
        expect(entry.batchDiscountPercent).toBeLessThan(100);
      } else {
        expect(entry.batchDiscountPercent).toBe(0);
      }
    }
  });
});
