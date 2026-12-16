import { describe, expect, it } from 'vitest';

import { PUBLIC_DISCLAIMER, sanitizePublicReport } from '../../src/services/publicReport.js';

/**
 * A report row deliberately contaminated with every forbidden field so the test
 * proves the allowlist cannot leak them.
 */
function contaminatedRow() {
  return {
    id: 987654321n,
    publicId: 'abc123def456ghi789jkl0',
    intakeSource: 'llm_confirmed',
    currency: 'USD',
    baselineMonthlyCost: '4820.000000',
    optimizedMonthlyCost: '3410.000000',
    monthlySavings: '1410.000000',
    annualSavings: '16920.000000',
    savingsPercentage: '29.2541',
    meterlineDiscountPercent: '20.00',
    pricingSnapshot: { checkedAt: '2026-12-16' },
    resultsSnapshot: {
      pricingCheckedAt: '2026-12-16',
      assumptions: ['Routing is a documented heuristic.'],
      levers: { routing: 640, downgrade: 0, caching: 360, batch: 410, meterline: 282 },
      options: [
        { lever: 'routing', monthlySavings: 640, eligible: true, reason: 'Small tier exists.' },
      ],
      topOptions: [
        { lever: 'routing', monthlySavings: 640, eligible: true, reason: 'Small tier exists.' },
      ],
      thresholds: { level: 'high', highSavings: true, limitedOpportunity: false },
      lines: [
        {
          index: 0,
          provider: 'openai',
          modelId: 'gpt-6.2-sol',
          displayName: 'GPT-6.2 Sol',
          baselineMonthlyCost: 4820,
          optimizedMonthlyCost: 3410,
          monthlySavings: 1410,
          levers: { routing: 640, downgrade: 0, caching: 360, batch: 410, meterline: 282 },
          eligibility: {
            routing: { eligible: true, reason: 'Small tier exists.' },
            caching: { eligible: true, reason: 'Cached price documented.' },
            batch: { eligible: true, reason: 'Batch documented.' },
          },
          alternativeModel: { modelId: 'gpt-6-luna', displayName: 'GPT-6 Luna', monthlyCost: 900 },
          assumptions: ['Caching assumes steady-state reads.'],
          explanation: 'Routing moves 50% of requests to a small model.',
          // Forbidden contamination below:
          email: 'buyer@example.com',
          company: 'Acme Secret Corp',
          role: 'CTO',
          ipHash: 'sha256:deadbeef',
          rawPrompt: 'Our confidential internal prompt',
          privateNotes: 'do not share',
        },
      ],
      email: 'buyer@example.com',
      company: 'Acme Secret Corp',
      createdAt: 'internal-meta',
    },
    createdAt: new Date('2026-12-16T12:00:00.000Z'),
    updatedAt: new Date('2026-12-16T12:00:00.000Z'),
    // Forbidden identifiers:
    leadEmail: 'buyer@example.com',
    internalId: 987654321n,
  };
}

describe('sanitizePublicReport (privacy allowlist)', () => {
  it('keeps the shareable numbers and per-line explanation', () => {
    const result = sanitizePublicReport(contaminatedRow());

    expect(result.publicId).toBe('abc123def456ghi789jkl0');
    expect(result.baselineMonthlyCost).toBe(4820);
    expect(result.optimizedMonthlyCost).toBe(3410);
    expect(result.monthlySavings).toBe(1410);
    expect(result.annualSavings).toBe(16920);
    expect(result.savingsPercentage).toBe(29.2541);
    expect(result.meterlineDiscountPercent).toBe(20);
    expect(result.disclaimer).toBe(PUBLIC_DISCLAIMER);
    expect(result.thresholds).toEqual({
      level: 'high',
      highSavings: true,
      limitedOpportunity: false,
    });
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toMatchObject({
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      alternativeModel: { modelId: 'gpt-6-luna', monthlyCost: 900 },
    });
    expect(result.lines[0].explanation).toContain('Routing moves');
  });

  it('drops every forbidden field, including planted PII and internal ids', () => {
    const serialized = JSON.stringify(sanitizePublicReport(contaminatedRow()));

    for (const forbidden of [
      'buyer@example.com',
      'Acme Secret Corp',
      'sha256:deadbeef',
      'confidential internal prompt',
      'do not share',
      '987654321',
      'internalId',
      'leadEmail',
      'rawPrompt',
      'privateNotes',
      'updatedAt',
      'intakeSource',
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it('survives malformed snapshots without throwing', () => {
    const result = sanitizePublicReport({
      publicId: 'abc',
      createdAt: 'not-a-date',
      currency: 'USD',
      baselineMonthlyCost: '0',
      optimizedMonthlyCost: '0',
      monthlySavings: '0',
      annualSavings: '0',
      savingsPercentage: '0',
      meterlineDiscountPercent: '20',
      resultsSnapshot: null,
    });

    expect(result.lines).toEqual([]);
    expect(result.levers).toMatchObject({ routing: 0, caching: 0, meterline: 0 });
    expect(/** @type {any} */ (result.thresholds).level).toBe('standard');
  });
});
