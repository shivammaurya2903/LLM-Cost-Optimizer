import { describe, expect, it } from 'vitest';

import {
  disclaimerFor,
  PUBLIC_DISCLAIMER,
  reportUnavailableReason,
  sanitizePublicReport,
} from '../../src/services/publicReport.js';

const NOW = new Date('2026-12-20T12:00:00.000Z');

describe('reportUnavailableReason', () => {
  it('treats unexpired, unrevoked reports as available', () => {
    expect(reportUnavailableReason({}, NOW)).toBeNull();
    expect(
      reportUnavailableReason({ expiresAt: new Date('2026-12-21T00:00:00.000Z') }, NOW),
    ).toBeNull();
  });

  it('marks revoked reports unavailable', () => {
    expect(
      reportUnavailableReason({ revokedAt: new Date('2026-12-19T00:00:00.000Z') }, NOW),
    ).toBe('revoked');
  });

  it('marks expired reports unavailable at the boundary', () => {
    expect(
      reportUnavailableReason({ expiresAt: new Date('2026-12-20T12:00:00.000Z') }, NOW),
    ).toBe('expired');
    expect(
      reportUnavailableReason({ expiresAt: '2026-12-19T00:00:00.000Z' }, NOW),
    ).toBe('expired');
  });

  it('handles missing or malformed rows safely', () => {
    expect(reportUnavailableReason(null, NOW)).toBeNull();
    expect(reportUnavailableReason({ expiresAt: 'not-a-date' }, NOW)).toBeNull();
  });
});

describe('public sanitiser upgrade fields', () => {
  it('projects calculation provenance and expiry without leaking lifecycle internals', () => {
    const row = {
      publicId: 'abc123def456ghi789jkl0',
      createdAt: new Date('2026-12-20T00:00:00.000Z'),
      expiresAt: new Date('2027-01-19T00:00:00.000Z'),
      revokedAt: new Date('2026-12-20T01:00:00.000Z'),
      currency: 'USD',
      baselineMonthlyCost: '100',
      optimizedMonthlyCost: '80',
      monthlySavings: '20',
      annualSavings: '240',
      savingsPercentage: '20',
      meterlineDiscountPercent: '15',
      resultsSnapshot: {
        engineVersion: 'cost-engine-2',
        pricingCheckedAt: '2026-12-16',
        meterlineDiscountPercent: 15,
        disabledLevers: ['batch'],
        levers: { routing: 10, downgrade: 0, caching: 5, batch: 0, meterline: 5 },
        options: [],
        topOptions: [],
        thresholds: { level: 'limited', highSavings: false, limitedOpportunity: true },
        lines: [],
        assumptions: [],
      },
    };

    const result = sanitizePublicReport(row);
    expect(result.expiresAt).toBe('2027-01-19T00:00:00.000Z');
    expect(result.calculation).toEqual({
      engineVersion: 'cost-engine-2',
      pricingCheckedAt: '2026-12-16',
      meterlineDiscountPercent: 15,
      disabledLevers: ['batch'],
    });
    expect(result.disclaimer).toContain('15% Meterline');
    expect(result.disclaimer).not.toBe(PUBLIC_DISCLAIMER);
    // Revocation internals are not part of the public projection.
    expect(JSON.stringify(result)).not.toContain('revoked');
  });

  it('uses the original disclaimer at the default 20% and a disabled message at 0%', () => {
    expect(disclaimerFor(20)).toBe(PUBLIC_DISCLAIMER);
    expect(disclaimerFor(0)).toMatch(/disabled/i);
  });
});
