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
    const html = renderPublicReportPage({ ...baseReport, meterlineDiscountPercent: 15 }, urls);
    expect(html).toContain('Meterline 15% assumption');
    expect(html).not.toContain('Meterline 20% assumption');
  });

  it('labels a disabled scenario honestly', () => {
    const html = renderPublicReportPage({ ...baseReport, meterlineDiscountPercent: 0 }, urls);
    expect(html).toContain('Meterline scenario disabled');
  });
});
