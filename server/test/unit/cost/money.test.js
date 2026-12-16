import { describe, expect, it } from 'vitest';

import {
  NANO_PER_USD,
  nanoToUsd,
  percentOfNano,
  roundHalfUp,
  toFiniteNumber,
  tokenCostNano,
  usdString,
  usdToNanoPer1m,
} from '../../../src/services/cost/money.js';

describe('nano-USD money helpers', () => {
  it('prices token volumes with the documented multiplication order', () => {
    expect(NANO_PER_USD).toBe(1_000_000_000);
    expect(usdToNanoPer1m(8)).toBe(8_000_000_000);
    expect(tokenCostNano(1_000_000, 8)).toBe(8_000_000_000);
    // 1,200 tokens at $2 / 1M = $0.0024 = 2,400,000 nUSD.
    expect(tokenCostNano(1_200, 2)).toBe(2_400_000);
    expect(tokenCostNano(100_000_000, 0.1)).toBe(10_000_000_000);
  });

  it('rounds component costs half-up exactly once', () => {
    // Two and a half nano-USD rounds up to three.
    expect(tokenCostNano(2_500_000, 0.000000001)).toBe(3);
    expect(tokenCostNano(2_499_999, 0.000000001)).toBe(2);
    expect(roundHalfUp(2.5)).toBe(3);
    expect(roundHalfUp(2.4999)).toBe(2);
    expect(percentOfNano(5, 50)).toBe(3);
    expect(percentOfNano(4, 50)).toBe(2);
    expect(percentOfNano(298_910_000_000, 20)).toBe(59_782_000_000);
  });

  it('converts nano-USD to six-decimal USD numbers and strings', () => {
    expect(nanoToUsd(1_234_567_890)).toBe(1.234568);
    expect(nanoToUsd(999_999_999)).toBe(1);
    expect(nanoToUsd(1)).toBe(0);
    expect(usdString(0)).toBe('0.000000');
    expect(usdString(1_234_567_890)).toBe('1.234568');
  });

  it('is zero-safe for unusable inputs (no NaN anywhere)', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, undefined, null]) {
      expect(tokenCostNano(bad, 8)).toBe(0);
      expect(tokenCostNano(1_000, bad)).toBe(0);
      expect(percentOfNano(bad, 20)).toBe(0);
      expect(percentOfNano(1_000, bad)).toBe(0);
      expect(nanoToUsd(bad)).toBe(0);
      expect(usdString(bad)).toBe('0.000000');
    }
    expect(tokenCostNano(-5, 8)).toBe(0);
    expect(tokenCostNano(0, 8)).toBe(0);
    expect(usdString(0)).not.toContain('NaN');
  });

  it('coerces numeric strings and decimal-like values without producing NaN', () => {
    expect(toFiniteNumber('8.5')).toBe(8.5);
    expect(toFiniteNumber('nope', 3)).toBe(3);
    expect(tokenCostNano(1_000_000, '2')).toBe(2_000_000_000);
  });
});
