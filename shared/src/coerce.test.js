import { describe, expect, it } from 'vitest';

import { toBooleanFlag, toFiniteNumber } from './coerce.js';

describe('database/API value coercions', () => {
  it('coerces numeric strings, BigInt and Decimal-like values without NaN', () => {
    expect(toFiniteNumber('1410.000000')).toBe(1410);
    expect(toFiniteNumber(' 29.2541 ')).toBe(29.2541);
    expect(toFiniteNumber(42n)).toBe(42);
    expect(toFiniteNumber({ toNumber: () => 3.25 })).toBe(3.25);
    expect(toFiniteNumber({ valueOf: () => '7.5' })).toBe(7.5);
  });

  it('uses the fallback for null, empty, boolean and non-numeric inputs', () => {
    expect(toFiniteNumber(null, 5)).toBe(5);
    expect(toFiniteNumber(undefined, 5)).toBe(5);
    expect(toFiniteNumber('', 5)).toBe(5);
    expect(toFiniteNumber('not-a-number', 5)).toBe(5);
    expect(toFiniteNumber(Number.NaN, 5)).toBe(5);
    expect(toFiniteNumber(true, 5)).toBe(5);
    expect(toFiniteNumber({ toNumber: () => { throw new Error('bad'); } }, 5)).toBe(5);
  });

  it('normalizes boolean, 1/0 and string flags', () => {
    expect(toBooleanFlag(true)).toBe(true);
    expect(toBooleanFlag(false)).toBe(false);
    expect(toBooleanFlag(1)).toBe(true);
    expect(toBooleanFlag(0)).toBe(false);
    expect(toBooleanFlag(1n)).toBe(true);
    expect(toBooleanFlag(0n)).toBe(false);
    expect(toBooleanFlag('true')).toBe(true);
    expect(toBooleanFlag('1')).toBe(true);
    expect(toBooleanFlag('false')).toBe(false);
    expect(toBooleanFlag('0')).toBe(false);
    expect(toBooleanFlag('', false)).toBe(false);
    expect(toBooleanFlag('unknown', null)).toBeNull();
    expect(toBooleanFlag(null, null)).toBeNull();
  });
});
