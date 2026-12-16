import { describe, expect, it } from 'vitest';

import {
  escapeHtml,
  renderPublicReportPage,
} from '../../src/services/publicReportPage.js';
import { PUBLIC_DISCLAIMER } from '../../src/services/publicReport.js';

function sanitizedFixture() {
  return {
    publicId: 'abc123def456ghi789jkl0',
    createdAt: '2026-12-16T12:00:00.000Z',
    currency: 'USD',
    baselineMonthlyCost: 4820,
    optimizedMonthlyCost: 3410,
    monthlySavings: 1410,
    annualSavings: 16920,
    savingsPercentage: 29.2541,
    meterlineDiscountPercent: 20,
    pricingCheckedAt: '2026-12-16',
    levers: { routing: 640, downgrade: 0, caching: 360, batch: 410, meterline: 282 },
    options: [
      { lever: 'routing', monthlySavings: 640, eligible: true, reason: 'Small tier exists.' },
    ],
    topOptions: [],
    thresholds: { level: 'high', highSavings: true, limitedOpportunity: false },
    lines: [
      {
        index: 0,
        provider: 'openai',
        modelId: 'gpt-6.2-sol',
        displayName: '<script>alert("xss")</script>',
        baselineMonthlyCost: 4820,
        optimizedMonthlyCost: 3410,
        monthlySavings: 1410,
        levers: { routing: 640, caching: 360, batch: 410, downgrade: 0, meterline: 282 },
        eligibility: {
          routing: { eligible: true, reason: 'Small tier exists.' },
          caching: { eligible: true, reason: 'Cached price documented.' },
          batch: { eligible: true, reason: 'Batch documented.' },
        },
        alternativeModel: null,
        assumptions: ['<b>cache</b>'],
        explanation: 'Moves 50% of requests — "balanced" summarization.',
      },
    ],
    assumptions: ['Routing is a heuristic <assumption>.'],
    disclaimer: PUBLIC_DISCLAIMER,
  };
}

const urls = {
  publicApiUrl: 'https://api.tokenpilot.example',
  publicAppUrl: 'https://tokenpilot.example',
};

describe('server-rendered public report page', () => {
  it('emits Open Graph and Twitter metadata pointing at the dynamic image', () => {
    const html = renderPublicReportPage(sanitizedFixture(), urls);

    expect(html).toContain('<meta property="og:image" content="https://api.tokenpilot.example/api/reports/abc123def456ghi789jkl0/og.png">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).toContain('<meta name="robots" content="noindex, noarchive">');
    expect(html).toContain('og:url" content="https://api.tokenpilot.example/r/abc123def456ghi789jkl0"');
  });

  it('escapes interpolated values and never emits raw injected markup', () => {
    const html = renderPublicReportPage(sanitizedFixture(), urls);

    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert');
    expect(html).toContain('&quot;balanced&quot;');
    expect(html).toContain('&lt;b&gt;cache&lt;/b&gt;');
  });

  it('shows the labeled Meterline assumption and the no-guarantee disclaimer', () => {
    const html = renderPublicReportPage(sanitizedFixture(), urls);

    expect(html).toContain('Meterline 20% assumption');
    expect(html).toContain(escapeHtml(PUBLIC_DISCLAIMER));
    expect(html).toContain('Estimates are not guarantees');
  });

  it('handles a report with no lines or assumptions without crashing', () => {
    const html = renderPublicReportPage(
      {
        ...sanitizedFixture(),
        lines: [],
        assumptions: [],
        levers: {},
      },
      urls,
    );

    expect(html).toContain('No workload detail available.');
    expect(html).toContain('TokenPilot');
  });
});
