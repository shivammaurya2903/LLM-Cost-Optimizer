import { describe, expect, it } from 'vitest';

import {
  alternativeTarget,
  buildCatalogueIndex,
  catalogueKey,
  chooseTierModel,
  findModel,
  latestDateChecked,
  normaliseDateChecked,
} from '../../../src/services/cost/catalogue.js';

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
  dateChecked: '2026-12-01T00:00:00.000Z',
};

const MODELS = [FLAGSHIP, MID, SMALL, SOLO];

describe('model catalogue helpers', () => {
  it('builds and queries a provider/model index', () => {
    const index = buildCatalogueIndex(MODELS);
    expect(index.size).toBe(4);
    expect(index.get(catalogueKey('acme', 'acme-mid'))).toBe(MID);
    expect(findModel(MODELS, 'acme', 'acme-small')).toBe(SMALL);
    expect(findModel(index, 'solo', 'solo-only')).toBe(SOLO);
    expect(findModel(MODELS, 'acme', 'missing')).toBeNull();
    expect(findModel(null, 'acme', 'acme-mid')).toBeNull();
  });

  it('chooses a tier deterministically by input price then model id', () => {
    const cheaperSmall = {
      ...SMALL,
      modelId: 'acme-small-cheap',
      displayName: 'Acme Small Cheap',
      inputUsdPer1m: 0.05,
    };
    const catalogue = [SMALL, cheaperSmall, FLAGSHIP, MID];
    expect(chooseTierModel(catalogue, 'acme', 'small')).toBe(cheaperSmall);
    expect(chooseTierModel([...catalogue].reverse(), 'acme', 'small')).toBe(cheaperSmall);

    const tieA = { ...SMALL, modelId: 'acme-small-a', inputUsdPer1m: 0.05 };
    const tieB = { ...SMALL, modelId: 'acme-small-b', inputUsdPer1m: 0.05 };
    expect(chooseTierModel([tieB, tieA], 'acme', 'small')).toBe(tieA);
    expect(chooseTierModel([tieA, tieB], 'acme', 'small')).toBe(tieA);

    expect(chooseTierModel(MODELS, 'solo', 'small')).toBeNull();
    expect(chooseTierModel(MODELS, 'acme', 'flagship')).toBe(FLAGSHIP);
  });

  it('maps a selected model to its informational full-switch target', () => {
    expect(alternativeTarget(MODELS, FLAGSHIP)).toBe(MID);
    expect(alternativeTarget(MODELS, MID)).toBe(SMALL);
    expect(alternativeTarget(MODELS, SMALL)).toBeNull();
    expect(alternativeTarget(MODELS, SOLO)).toBeNull();

    // Flagship falls back to small when the provider documents no mid tier.
    expect(alternativeTarget([FLAGSHIP, SMALL], FLAGSHIP)).toBe(SMALL);
  });

  it('normalises and selects the latest pricing date without reading the clock', () => {
    expect(normaliseDateChecked('2026-12-16')).toBe('2026-12-16');
    expect(normaliseDateChecked('2026-12-16T23:59:59.000Z')).toBe('2026-12-16');
    expect(normaliseDateChecked(new Date('2026-11-02T10:00:00.000Z'))).toBe('2026-11-02');
    expect(normaliseDateChecked(undefined)).toBe('');
    expect(normaliseDateChecked('not-a-date')).toBe('');
    expect(latestDateChecked(MODELS)).toBe('2026-12-16');
    expect(latestDateChecked([SOLO])).toBe('2026-12-01');
  });
});
