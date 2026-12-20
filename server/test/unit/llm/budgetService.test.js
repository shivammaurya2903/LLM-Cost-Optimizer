import { describe, expect, it, vi } from 'vitest';

import {
  BudgetCheckFailedError,
  BudgetExhaustedError,
  createBudgetService,
} from '../../../src/services/budgetService.js';

const NOON_UTC = new Date('2026-12-16T12:34:56.000Z');
const DAY_START = '2026-12-16T00:00:00.000Z';

/**
 * @param {{ spent?: number, now?: Date, dailyBudgetUsd?: number, queryFails?: boolean, recordFails?: boolean }} [options]
 */
function setup({
  spent = 0,
  now = NOON_UTC,
  dailyBudgetUsd = 5,
  queryFails = false,
  recordFails = false,
} = {}) {
  const repository = {
    sumSpendForDate: vi.fn(async () => {
      if (queryFails) throw new Error('database is unavailable');
      return spent;
    }),
    recordUsage: vi.fn(async () => {
      if (recordFails) throw new Error('insert failed');
    }),
  };
  const service = createBudgetService({
    repository,
    now: () => now,
    dailyBudgetUsd,
    inputUsdPer1m: 0.15,
    outputUsdPer1m: 0.6,
  });
  return { repository, service };
}

describe('LLM budget service', () => {
  it('allows spend below the cap and queries the UTC calendar day', async () => {
    const { service, repository } = setup({ spent: 4.99 });

    await expect(service.assertBudgetAvailable()).resolves.toEqual({
      spentUsd: 4.99,
      dailyBudgetUsd: 5,
    });
    expect(repository.sumSpendForDate).toHaveBeenCalledTimes(1);
    expect(repository.sumSpendForDate).toHaveBeenCalledWith(new Date(DAY_START));
  });

  it('rejects spend exactly at the cap boundary', async () => {
    const { service } = setup({ spent: 5 });

    await expect(service.assertBudgetAvailable()).rejects.toBeInstanceOf(BudgetExhaustedError);
  });

  it('rejects spend above the cap', async () => {
    const { service } = setup({ spent: 5.000001 });

    await expect(service.assertBudgetAvailable()).rejects.toBeInstanceOf(BudgetExhaustedError);
  });

  it('fails closed when the spend query throws', async () => {
    const { service } = setup({ queryFails: true });

    await expect(service.assertBudgetAvailable()).rejects.toBeInstanceOf(BudgetCheckFailedError);
  });

  it('records usage with an estimated cost rounded to six decimals', async () => {
    const { service, repository } = setup();

    const result = await service.recordUsage({
      provider: 'openai',
      model: 'gpt-4o-mini',
      inputTokens: 333333,
      outputTokens: 1000000,
      endpoint: 'chat.completions',
    });

    expect(result.estimatedCostUsd).toBe(0.65);
    expect(repository.recordUsage).toHaveBeenCalledTimes(1);
    expect(repository.recordUsage).toHaveBeenCalledWith({
      usageDate: new Date(DAY_START),
      provider: 'openai',
      model: 'gpt-4o-mini',
      inputTokens: 333333,
      outputTokens: 1000000,
      estimatedCostUsd: 0.65,
      endpoint: 'chat.completions',
    });
  });

  it('uses zero for absent or invalid token counts', async () => {
    const { service, repository } = setup();

    await service.recordUsage({ provider: 'openai', model: 'gpt-4o-mini' });

    expect(repository.recordUsage).toHaveBeenCalledWith(
      expect.objectContaining({ inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 }),
    );
  });

  it('fails closed and logs when the usage insert fails', async () => {
    const { service, repository } = setup({ recordFails: true });
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(
      service.recordUsage({ provider: 'openai', model: 'gpt-4o-mini', inputTokens: 10, outputTokens: 5 }),
    ).rejects.toBeInstanceOf(BudgetCheckFailedError);

    expect(repository.recordUsage).toHaveBeenCalledTimes(1);
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('serializes budget-sensitive tasks in one process', async () => {
    const { service } = setup();
    const order = [];
    /** @type {() => void} */
    let release = () => {};
    const gate = new Promise((resolve) => {
      release = () => resolve(undefined);
    });

    const first = service.withBudgetLock(async () => {
      order.push('first-start');
      await gate;
      order.push('first-end');
    });
    const second = service.withBudgetLock(async () => {
      order.push('second');
    });

    release();
    await Promise.all([first, second]);
    expect(order).toEqual(['first-start', 'first-end', 'second']);
  });

  it('fails closed when the configured cap is not usable', async () => {
    const { service } = setup({ dailyBudgetUsd: Number.NaN });

    await expect(service.assertBudgetAvailable()).rejects.toBeInstanceOf(BudgetCheckFailedError);
  });

  it('never lets configuration raise the hard $5/day ceiling', async () => {
    const { service, repository } = setup({ dailyBudgetUsd: 10, spent: 4.99 });

    await expect(service.assertBudgetAvailable()).resolves.toEqual({
      spentUsd: 4.99,
      dailyBudgetUsd: 5,
    });
    expect(repository.sumSpendForDate).toHaveBeenCalledTimes(1);
  });

  it('fails closed when token pricing is not usable for accounting', async () => {
    const repository = {
      sumSpendForDate: vi.fn(async () => 0),
      recordUsage: vi.fn(async () => {}),
    };
    const service = createBudgetService({
      repository,
      now: () => NOON_UTC,
      dailyBudgetUsd: 5,
      inputUsdPer1m: 0,
      outputUsdPer1m: 0.6,
    });

    await expect(service.assertBudgetAvailable()).rejects.toBeInstanceOf(BudgetCheckFailedError);
  });
});
