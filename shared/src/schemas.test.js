import { describe, expect, it } from 'vitest';

import { LIMITS } from './enums.js';
import {
  createReportSchema,
  intakeDraftSchema,
  intakeRequestSchema,
  leadInputSchema,
  workloadLineInputSchema,
} from './schemas.js';

/** @returns {Record<string, unknown>} a valid workload line */
const validLine = () => ({
  provider: 'openai',
  modelId: 'gpt-4o-mini',
  requestsPerMonth: 100_000,
  inputTokensPerRequest: 1_200,
  outputTokensPerRequest: 350,
  taskType: 'summarization',
  qualityRequirement: 'balanced',
  repeatedPrefixShare: 0.4,
  batchEligibleShare: 0.25,
});

describe('workloadLineInputSchema', () => {
  it('accepts a valid workload line', () => {
    const result = workloadLineInputSchema.safeParse(validLine());
    expect(result.success).toBe(true);
  });

  it('rejects share values outside 0..1', () => {
    expect(
      workloadLineInputSchema.safeParse({ ...validLine(), repeatedPrefixShare: 1.5 }).success,
    ).toBe(false);
    expect(
      workloadLineInputSchema.safeParse({ ...validLine(), batchEligibleShare: -0.1 }).success,
    ).toBe(false);
  });

  it('rejects negative or fractional request counts', () => {
    expect(
      workloadLineInputSchema.safeParse({ ...validLine(), requestsPerMonth: -1 }).success,
    ).toBe(false);
    expect(
      workloadLineInputSchema.safeParse({ ...validLine(), requestsPerMonth: 1.5 }).success,
    ).toBe(false);
  });

  it('rejects unknown fields instead of silently keeping them', () => {
    expect(
      workloadLineInputSchema.safeParse({ ...validLine(), priceOverride: 0.01 }).success,
    ).toBe(false);
  });

  it('rejects unsupported providers and task types', () => {
    expect(
      workloadLineInputSchema.safeParse({ ...validLine(), provider: 'cohere' }).success,
    ).toBe(false);
    expect(
      workloadLineInputSchema.safeParse({ ...validLine(), taskType: 'translation' }).success,
    ).toBe(false);
  });
});

describe('createReportSchema', () => {
  it('accepts multiple lines and defaults the intake source to manual', () => {
    const parsed = createReportSchema.parse({
      workloadLines: [validLine(), { ...validLine(), provider: 'anthropic', modelId: 'claude-x' }],
    });
    expect(parsed.workloadLines).toHaveLength(2);
    expect(parsed.intakeSource).toBe('manual');
  });

  it('rejects an empty workload list', () => {
    expect(createReportSchema.safeParse({ workloadLines: [] }).success).toBe(false);
  });

  it('rejects more than the configured maximum of workload lines', () => {
    const lines = Array.from({ length: LIMITS.maxWorkloadLines + 1 }, validLine);
    expect(createReportSchema.safeParse({ workloadLines: lines }).success).toBe(false);
  });
});

describe('intakeRequestSchema', () => {
  it('enforces the maximum description length', () => {
    const tooLong = 'a'.repeat(LIMITS.intakeTextMax + 1);
    expect(intakeRequestSchema.safeParse({ text: tooLong }).success).toBe(false);
  });

  it('rejects descriptions that are too short or blank', () => {
    expect(intakeRequestSchema.safeParse({ text: '   ' }).success).toBe(false);
    expect(intakeRequestSchema.safeParse({ text: 'too short' }).success).toBe(false);
  });
});

describe('leadInputSchema', () => {
  it('accepts an email-only submission and normalizes it', () => {
    const parsed = leadInputSchema.parse({ email: '  User@Example.com ' });
    expect(parsed.email).toBe('user@example.com');
    expect(parsed.source).toBe('dashboard');
    expect(parsed.company).toBeUndefined();
  });

  it('rejects invalid emails', () => {
    expect(leadInputSchema.safeParse({ email: 'not-an-email' }).success).toBe(false);
  });

  it('rejects unknown spend bands', () => {
    expect(
      leadInputSchema.safeParse({ email: 'a@b.co', monthlySpendBand: 'a_lot' }).success,
    ).toBe(false);
  });
});

describe('intakeDraftSchema', () => {
  const draftLine = {
    provider: 'openai',
    modelId: 'gpt-4o-mini',
    requestsPerMonth: null,
    inputTokensPerRequest: null,
    outputTokensPerRequest: null,
    taskType: 'support_chat',
    qualityRequirement: 'balanced',
    repeatedPrefixShare: null,
    batchEligibleShare: null,
    fieldMeta: {
      requestsPerMonth: {
        inferred: false,
        reason: 'User did not state a request volume.',
      },
    },
  };

  it('accepts unknown numeric fields as null (never invented)', () => {
    expect(intakeDraftSchema.safeParse({ workloads: [draftLine] }).success).toBe(true);
  });

  it('rejects malformed provider values and non-null violations', () => {
    expect(
      intakeDraftSchema.safeParse({
        workloads: [{ ...draftLine, provider: 'acme-llm' }],
      }).success,
    ).toBe(false);
    expect(
      intakeDraftSchema.safeParse({
        workloads: [{ ...draftLine, requestsPerMonth: 'a lot' }],
      }).success,
    ).toBe(false);
  });

  it('rejects unknown top-level keys from a model response', () => {
    expect(
      intakeDraftSchema.safeParse({ workloads: [draftLine], savingsEstimate: 1234 }).success,
    ).toBe(false);
  });
});
