import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { llmUsageRepository } from '../repositories/llmUsageRepository.js';

/** Hard assignment ceiling: configuration may lower the cap, never raise it. */
export const MAX_DAILY_BUDGET_USD = 5;

/** The daily LLM spend cap was reached; no provider call may be made. */
export class BudgetExhaustedError extends Error {
  /**
   * @param {string} [message]
   * @param {ErrorOptions} [options]
   */
  constructor(message = 'The daily LLM budget is exhausted.', options) {
    super(message, options);
    this.name = 'BudgetExhaustedError';
  }
}

/** Today's spend could not be verified. Callers must fail closed (ADR-012). */
export class BudgetCheckFailedError extends Error {
  /**
   * @param {string} [message]
   * @param {ErrorOptions} [options]
   */
  constructor(message = 'The LLM budget check failed.', options) {
    super(message, options);
    this.name = 'BudgetCheckFailedError';
  }
}

/**
 * Midnight UTC for the calendar day containing `date`. Matches the DATE
 * column `llm_usage.usage_date`.
 * @param {Date} date
 * @returns {Date}
 */
function utcDayStart(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Rounds a USD amount to the DECIMAL(12,6) precision used at rest.
 * @param {number} value
 * @returns {number}
 */
function roundUsd(value) {
  return Math.round(value * 1e6) / 1e6;
}

/**
 * @param {unknown} value
 * @param {number} fallback
 * @returns {number}
 */
function nonNegativeInteger(value, fallback = 0) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return fallback;
  return Math.trunc(numeric);
}

/**
 * @param {unknown} value
 * @param {number} maxLength
 * @param {string} fallback
 * @returns {string}
 */
function shortString(value, maxLength, fallback) {
  const text = typeof value === 'string' ? value.trim() : '';
  return (text || fallback).slice(0, maxLength);
}

/**
 * Budget guard and usage accounting for LLM intake (ADR-012).
 *
 * All dependencies are injectable so unit tests can run without a database.
 * @param {{
 *   repository?: { sumSpendForDate: (date: Date) => Promise<number>, recordUsage: (entry: object) => Promise<void> },
 *   now?: () => Date,
 *   dailyBudgetUsd?: number,
 *   inputUsdPer1m?: number,
 *   outputUsdPer1m?: number,
 * }} [options]
 */
export function createBudgetService({
  repository = llmUsageRepository,
  now = () => new Date(),
  dailyBudgetUsd = env.LLM_DAILY_BUDGET_USD,
  inputUsdPer1m = env.LLM_INPUT_USD_PER_1M,
  outputUsdPer1m = env.LLM_OUTPUT_USD_PER_1M,
} = {}) {
  /** @type {Promise<void>} */
  let lockQueue = Promise.resolve();
  /**
   * Reads today's spend (UTC) and throws when the cap is reached or the check
   * itself fails. Never allows a provider call on an unverified budget.
   * @returns {Promise<{ spentUsd: number, dailyBudgetUsd: number }>}
   */
  async function assertBudgetAvailable() {
    const configuredCap = Number(dailyBudgetUsd);
    const inputPrice = Number(inputUsdPer1m);
    const outputPrice = Number(outputUsdPer1m);
    if (
      !Number.isFinite(configuredCap) ||
      configuredCap <= 0 ||
      !Number.isFinite(inputPrice) ||
      inputPrice <= 0 ||
      !Number.isFinite(outputPrice) ||
      outputPrice <= 0
    ) {
      throw new BudgetCheckFailedError('The LLM budget configuration is invalid.');
    }
    const cap = Math.min(configuredCap, MAX_DAILY_BUDGET_USD);

    try {
      const spend = await repository.sumSpendForDate(utcDayStart(now()));
      const spentUsd = Number(spend);
      if (!Number.isFinite(spentUsd) || spentUsd < 0) {
        throw new BudgetCheckFailedError('The stored LLM spend could not be interpreted.');
      }
      if (spentUsd >= cap) {
        throw new BudgetExhaustedError();
      }
      return { spentUsd, dailyBudgetUsd: cap };
    } catch (error) {
      if (error instanceof BudgetExhaustedError || error instanceof BudgetCheckFailedError) {
        throw error;
      }
      throw new BudgetCheckFailedError('Today\'s LLM spend could not be verified.', {
        cause: error,
      });
    }
  }

  /**
   * Estimates the call cost from token counts and inserts it. Insert failures
   * are logged with the estimated spend and never fail the user's request
   * (ADR-012: worst-case overshoot is bounded by one request).
   * @param {{
   *   provider?: string,
   *   model?: string,
   *   inputTokens?: number,
   *   outputTokens?: number,
   *   endpoint?: string,
   * }} usage
   * @returns {Promise<{ usageDate: Date, estimatedCostUsd: number }>}
   */
  async function recordUsage({
    provider,
    model,
    inputTokens,
    outputTokens,
    endpoint = 'chat.completions',
  } = {}) {
    const usageDate = utcDayStart(now());
    const safeInputTokens = nonNegativeInteger(inputTokens);
    const safeOutputTokens = nonNegativeInteger(outputTokens);
    const inputPrice = Number(inputUsdPer1m);
    const outputPrice = Number(outputUsdPer1m);
    const estimatedCostUsd = roundUsd(
      ((safeInputTokens * (Number.isFinite(inputPrice) ? inputPrice : 0)) +
        (safeOutputTokens * (Number.isFinite(outputPrice) ? outputPrice : 0))) /
        1_000_000,
    );

    const entry = {
      usageDate,
      provider: shortString(provider, 32, 'openai'),
      model: shortString(model, 64, 'unknown'),
      inputTokens: safeInputTokens,
      outputTokens: safeOutputTokens,
      estimatedCostUsd,
      endpoint: shortString(endpoint, 64, 'chat.completions'),
    };

    try {
      await repository.recordUsage(entry);
    } catch (error) {
      logger.error('llm_usage_record_failed', {
        provider: entry.provider,
        model: entry.model,
        inputTokens: entry.inputTokens,
        outputTokens: entry.outputTokens,
        estimatedCostUsd: entry.estimatedCostUsd,
        message: error instanceof Error ? error.message : String(error),
      });
      // Fail closed: an unrecorded paid call must not silently widen the cap.
      throw new BudgetCheckFailedError(
        'The LLM usage could not be recorded, so the request was stopped.',
        { cause: error },
      );
    }

    return { usageDate, estimatedCostUsd };
  }

  /**
   * Serializes budget-sensitive work (check → provider call → accounting) in
   * this process. Prevents concurrent intakes from all passing the same spend
   * check. Multi-instance deployments still need a shared store; this is the
   * honest single-instance guarantee.
   *
   * @template T
   * @param {() => Promise<T>} task
   * @returns {Promise<T>}
   */
  function withBudgetLock(task) {
    const run = lockQueue.then(task, task);
    lockQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  return { assertBudgetAvailable, recordUsage, withBudgetLock };
}

/** Default budget service bound to the real clock, env prices and repository. */
export const budgetService = createBudgetService();

/**
 * Convenience wrapper for the default budget guard.
 * @returns {Promise<{ spentUsd: number, dailyBudgetUsd: number }>}
 */
export function assertBudgetAvailable() {
  return budgetService.assertBudgetAvailable();
}

/**
 * Convenience wrapper for default usage accounting.
 * @param {{
 *   provider?: string,
 *   model?: string,
 *   inputTokens?: number,
 *   outputTokens?: number,
 *   endpoint?: string,
 * }} usage
 * @returns {Promise<{ usageDate: Date, estimatedCostUsd: number }>}
 */
export function recordUsage(usage) {
  return budgetService.recordUsage(usage);
}

/**
 * Convenience wrapper for the default budget lock.
 * @template T
 * @param {() => Promise<T>} task
 * @returns {Promise<T>}
 */
export function withBudgetLock(task) {
  return budgetService.withBudgetLock(task);
}
