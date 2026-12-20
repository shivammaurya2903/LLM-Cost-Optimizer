import { describe, expect, it } from 'vitest';

import { renderPublicReportPage } from '../../src/services/publicReportPage.js';

const baseReport = {
  publicId: 'abc123def456ghi789jkl0',
  baselineMonthlyCost: 100,
  optimizedMonthlyCost: 80,
  monthlySavings: 20,
  annualSavings: 240,
  savingsPercentage: 20,
  pricingCheckedAt: '2026-12-16',
  levers: { routing: 10, downgrade: 0, caching: 5, batch: 0, meterline: 5 },
  lines: [],
  thresholds: { level: 'standard' },
  disclaimer: 'Estimates are not guarantees.',
};

const urls = { publicApiUrl: 'https://api.example.com', publicAppUrl: 'https://app.example.com' };

describe('public report page Meterline label', () => {
  it('reflects a configured Meterline percentage', () => {
    const html = renderPublicReportPage(
      {
        ...baseReport,
        meterlineDiscountPercent: 15,
        disclaimer:
          'Estimates are not guarantees. The 15% Meterline committed-capacity discount is a scenario assumption, not a provider-wide offer.',
      },
      urls,
    );
    expect(html).toContain('Meterline 15% assumption');
    expect(html).not.toContain('Meterline 20% assumption');
    expect(html).toContain('The 15% Meterline committed-capacity discount is a scenario assumption');
    expect(html).not.toContain('The 20% Meterline committed-capacity discount is an assignment assumption');
  });

  it('labels a disabled scenario honestly and uses the disabled disclaimer', () => {
    const html = renderPublicReportPage(
      {
        ...baseReport,
        meterlineDiscountPercent: 0,
        disclaimer:
          'Estimates are not guarantees. The Meterline committed-capacity scenario is disabled.',
      },
      urls,
    );
    expect(html).toContain('Meterline scenario disabled');
    expect(html).toContain('The Meterline committed-capacity scenario is disabled.');
    expect(html).not.toContain('The 20% Meterline committed-capacity discount is an assignment assumption');
  });
});
