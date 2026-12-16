import { describe, expect, it, vi } from 'vitest';

import { createLlmUsageRepository } from '../../../src/repositories/llmUsageRepository.js';

const USAGE_DATE = new Date('2026-12-16T00:00:00.000Z');

/**
 * @param {unknown} summedValue
 */
function fakeClient(summedValue) {
  return {
    llmUsage: {
      aggregate: vi.fn(async () => ({ _sum: { estimatedCostUsd: summedValue } })),
      create: vi.fn(async (args) => args),
    },
  };
}

describe('llm usage repository', () => {
  it('sums the estimated cost for one UTC day with a parameterized aggregate', async () => {
    const client = fakeClient({ toNumber: () => 4.99 });
    const repository = createLlmUsageRepository({ client });

    await expect(repository.sumSpendForDate(USAGE_DATE)).resolves.toBe(4.99);
    expect(client.llmUsage.aggregate).toHaveBeenCalledWith({
      where: { usageDate: USAGE_DATE },
      _sum: { estimatedCostUsd: true },
    });
  });

  it('returns zero when no usage rows exist for the day', async () => {
    const client = fakeClient(null);
    const repository = createLlmUsageRepository({ client });

    await expect(repository.sumSpendForDate(USAGE_DATE)).resolves.toBe(0);
  });

  it('accepts plain numeric sums and rejects uninterpretable ones', async () => {
    const numeric = createLlmUsageRepository({ client: fakeClient(2.5) });
    await expect(numeric.sumSpendForDate(USAGE_DATE)).resolves.toBe(2.5);

    const broken = createLlmUsageRepository({ client: fakeClient({ nope: true }) });
    await expect(broken.sumSpendForDate(USAGE_DATE)).rejects.toThrow(/invalid decimal/i);
  });

  it('inserts a usage row through the llmUsage model', async () => {
    const client = fakeClient(null);
    const repository = createLlmUsageRepository({ client });

    await repository.recordUsage({
      usageDate: USAGE_DATE,
      provider: 'openai',
      model: 'gpt-4o-mini',
      inputTokens: 120,
      outputTokens: 45,
      estimatedCostUsd: 0.000045,
      endpoint: 'chat.completions',
    });

    expect(client.llmUsage.create).toHaveBeenCalledWith({
      data: {
        usageDate: USAGE_DATE,
        provider: 'openai',
        model: 'gpt-4o-mini',
        inputTokens: 120,
        outputTokens: 45,
        estimatedCostUsd: 0.000045,
        endpoint: 'chat.completions',
      },
    });
  });
});
