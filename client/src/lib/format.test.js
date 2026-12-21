import { describe, expect, it } from 'vitest';

import {
  formatNumber,
  formatPercent,
  formatUsd,
  formatUsdCompact,
  toBooleanFlag,
  toFiniteNumber,
} from './format.js';

describe('report formatting with PostgreSQL/API numeric strings', () => {
  it('formats DECIMAL strings and numbers consistently', () => {
    expect(formatUsd('1410.000000')).toBe('$1,410.00');
    expect(formatUsd(1410)).toBe('$1,410.00');
    expect(formatUsd('0')).toBe('$0.00');
    expect(formatUsd('0.004')).toBe('$0.0040');
    expect(formatPercent('29.2541')).toBe('29.3%');
    expect(formatNumber('12345')).toBe('12,345');
    expect(formatUsdCompact('1410')).toBe('$1.4K');
  });

  it('renders missing or invalid values safely instead of NaN', () => {
    expect(formatUsd(null)).toBe('—');
    expect(formatUsd(undefined)).toBe('—');
    expect(formatUsd('not-a-number')).toBe('—');
    expect(formatUsd(Number.NaN)).toBe('—');
    expect(formatPercent('not-a-number')).toBe('—');
    expect(formatNumber(null)).toBe('—');
    expect(formatUsdCompact('not-a-number')).toBe('$0');
  });

  it('re-exports coercion helpers for report components', () => {
    expect(toFiniteNumber('2.5')).toBe(2.5);
    expect(toFiniteNumber(null, 9)).toBe(9);
    expect(toBooleanFlag('false')).toBe(false);
    expect(toBooleanFlag('1')).toBe(true);
    expect(toBooleanFlag(0)).toBe(false);
  });
});
