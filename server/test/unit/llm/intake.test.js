import { describe, expect, it, vi } from 'vitest';

import {
  BudgetCheckFailedError,
  BudgetExhaustedError,
} from '../../../src/services/budgetService.js';
import {
  LlmNotConfiguredError,
  LlmTimeoutError,
  LlmUpstreamError,
} from '../../../src/services/llm/client.js';
import { createIntakeService } from '../../../src/services/llm/intake.js';

const DRAFT = {
  workloads: [],
  summary: 'No workloads were extracted.',
  followUpQuestions: ['How many requests per month do you send?'],
};

/**
 * @param {{ configured?: boolean, usage?: { inputTokens?: number, outputTokens?: number } }} [options]
 */
function setup({ configured = true, usage = { inputTokens: 120, outputTokens: 45 } } = {}) {
  const client = {
    isConfigured: vi.fn(() => configured),
    extractDraft: vi.fn(async (_description, hooks = {}) => {
      if (hooks.onUsage) await hooks.onUsage(usage);
      return { draft: DRAFT, usage };
    }),
    provider: 'openai',
    model: 'gpt-4o-mini',
  };
  const budget = {
    assertBudgetAvailable: vi.fn(async () => ({ spentUsd: 0, dailyBudgetUsd: 5 })),
    recordUsage: vi.fn(async () => ({})),
    withBudgetLock: vi.fn((task) => task()),
  };
  const service = createIntakeService({ client, budget });
  return { service, client, budget };
}

describe('LLM intake orchestrator', () => {
  it('fails as not configured before checking the budget or calling the provider', async () => {
    const { service, client, budget } = setup({ configured: false });

    await expect(service.extractWorkload('We send 10,000 requests per month.')).rejects.toBeInstanceOf(
      LlmNotConfiguredError,
    );
    expect(budget.assertBudgetAvailable).not.toHaveBeenCalled();
    expect(client.extractDraft).not.toHaveBeenCalled();
  });

  it('stops before the provider call when the budget guard rejects', async () => {
    const { service, client, budget } = setup();
    budget.assertBudgetAvailable.mockRejectedValueOnce(new BudgetExhaustedError());

    await expect(service.extractWorkload('We send 10,000 requests per month.')).rejects.toBeInstanceOf(
      BudgetExhaustedError,
    );
    expect(client.extractDraft).not.toHaveBeenCalled();
    expect(budget.recordUsage).not.toHaveBeenCalled();
  });

  it('propagates a failed budget check without calling the provider', async () => {
    const { service, client, budget } = setup();
    budget.assertBudgetAvailable.mockRejectedValueOnce(new BudgetCheckFailedError());

    await expect(service.extractWorkload('We send 10,000 requests per month.')).rejects.toBeInstanceOf(
      BudgetCheckFailedError,
    );
    expect(client.extractDraft).not.toHaveBeenCalled();
  });

  it('records token usage after a successful extraction and returns the draft', async () => {
    const { service, client, budget } = setup();

    const draft = await service.extractWorkload('We send 10,000 requests per month.');

    expect(draft).toEqual(DRAFT);
    expect(client.extractDraft.mock.calls[0][0]).toBe('We send 10,000 requests per month.');
    expect(budget.assertBudgetAvailable).toHaveBeenCalledTimes(1);
    expect(budget.withBudgetLock).toHaveBeenCalledTimes(1);
    expect(budget.recordUsage).toHaveBeenCalledWith({
      provider: 'openai',
      model: 'gpt-4o-mini',
      inputTokens: 120,
      outputTokens: 45,
      endpoint: 'chat.completions',
    });
  });

  it('records zero tokens when the provider returns no usage', async () => {
    const { service, budget } = setup({ usage: {} });

    await service.extractWorkload('We send 10,000 requests per month.');

    expect(budget.recordUsage).toHaveBeenCalledWith(
      expect.objectContaining({ inputTokens: 0, outputTokens: 0 }),
    );
  });

  it('re-exports the typed errors the controller maps', () => {
    expect(LlmTimeoutError.name).toBe('LlmTimeoutError');
    expect(LlmUpstreamError.name).toBe('LlmUpstreamError');
    expect(BudgetExhaustedError.name).toBe('BudgetExhaustedError');
  });
});
