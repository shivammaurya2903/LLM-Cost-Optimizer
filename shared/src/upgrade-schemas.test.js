import { describe, expect, it } from 'vitest';

import {
  createReportSchema,
  pricingAdminUpdateSchema,
  reportExpirySchema,
  routeRecommendationSchema,
} from './schemas.js';

const validLine = () => ({
  provider: 'openai',
  modelId: 'gpt-6.2-sol',
  requestsPerMonth: 100_000,
  inputTokensPerRequest: 1_200,
  outputTokensPerRequest: 350,
  taskType: 'summarization',
  qualityRequirement: 'balanced',
  repeatedPrefixShare: 0.4,
  batchEligibleShare: 0.25,
});

const validRoute = () => ({
  taskType: 'summarization',
  qualityRequirement: 'balanced',
  requestsPerMonth: 10_000,
  inputTokensPerRequest: 1_000,
  outputTokensPerRequest: 500,
});

describe('createReportSchema upgrade fields', () => {
  it('keeps legacy payloads valid and applies defaults', () => {
    const parsed = createReportSchema.parse({ workloadLines: [validLine()] });
    expect(parsed.intakeSource).toBe('manual');
    expect(parsed.meterlineDiscountPercent).toBeUndefined();
    expect(parsed.disabledLevers).toBeUndefined();
  });

  it('accepts configurable scenario options and expiry', () => {
    const result = createReportSchema.safeParse({
      workloadLines: [validLine()],
      meterlineDiscountPercent: 12.5,
      disabledLevers: ['batch', 'meterline'],
      expiresInDays: 30,
    });
    expect(result.success).toBe(true);
  });

  it('rejects out-of-range scenario values and unknown levers', () => {
    expect(
      createReportSchema.safeParse({
        workloadLines: [validLine()],
        meterlineDiscountPercent: 101,
      }).success,
    ).toBe(false);
    expect(
      createReportSchema.safeParse({
        workloadLines: [validLine()],
        disabledLevers: ['teleport'],
      }).success,
    ).toBe(false);
    expect(
      createReportSchema.safeParse({
        workloadLines: [validLine()],
        expiresInDays: 99999,
      }).success,
    ).toBe(false);
  });
});

describe('routeRecommendationSchema', () => {
  it('accepts a minimal valid request', () => {
    expect(routeRecommendationSchema.safeParse(validRoute()).success).toBe(true);
  });

  it('accepts constraints and strict capability objects', () => {
    const result = routeRecommendationSchema.safeParse({
      ...validRoute(),
      budgetMonthlyUsd: 500,
      maxLatencyMs: 3_000,
      allowedProviders: ['openai'],
      excludedProviders: ['mistral'],
      requiredCapabilities: {
        streaming: true,
        tools: true,
        structuredOutput: false,
        minContextWindow: 128_000,
        inputModalities: ['text', 'image'],
      },
    });
    expect(result.success).toBe(true);
  });

  it('rejects unknown fields, bad modalities and negative counts', () => {
    expect(
      routeRecommendationSchema.safeParse({ ...validRoute(), monthlyCost: 1 }).success,
    ).toBe(false);
    expect(
      routeRecommendationSchema.safeParse({
        ...validRoute(),
        requiredCapabilities: { inputModalities: ['smell'] },
      }).success,
    ).toBe(false);
    expect(
      routeRecommendationSchema.safeParse({
        ...validRoute(),
        requiredCapabilities: { thinking: true },
      }).success,
    ).toBe(false);
    expect(
      routeRecommendationSchema.safeParse({ ...validRoute(), requestsPerMonth: -1 }).success,
    ).toBe(false);
  });
});

describe('pricingAdminUpdateSchema', () => {
  const valid = {
    provider: 'openai',
    modelId: 'gpt-test',
    displayName: 'GPT Test',
    tier: 'mid',
    inputUsdPer1m: 2,
    outputUsdPer1m: 10,
    sourceUrl: 'https://example.com/pricing',
  };

  it('requires tier and a valid source URL', () => {
    expect(pricingAdminUpdateSchema.safeParse(valid).success).toBe(true);
    const { tier: _tier, ...noTier } = valid;
    expect(pricingAdminUpdateSchema.safeParse(noTier).success).toBe(false);
    expect(
      pricingAdminUpdateSchema.safeParse({ ...valid, sourceUrl: 'not-a-url' }).success,
    ).toBe(false);
    expect(
      pricingAdminUpdateSchema.safeParse({ ...valid, dateChecked: '12/20/2026' }).success,
    ).toBe(false);
  });
});

describe('reportExpirySchema', () => {
  it('bounds expiry days to 1..3650', () => {
    expect(reportExpirySchema.safeParse({ expiresInDays: 1 }).success).toBe(true);
    expect(reportExpirySchema.safeParse({ expiresInDays: 3650 }).success).toBe(true);
    expect(reportExpirySchema.safeParse({ expiresInDays: 0 }).success).toBe(false);
    expect(reportExpirySchema.safeParse({ expiresInDays: 3651 }).success).toBe(false);
    expect(reportExpirySchema.safeParse({}).success).toBe(false);
  });
});
