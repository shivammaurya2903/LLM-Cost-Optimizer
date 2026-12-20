import { env } from '../../config/env.js';
import { budgetService } from '../budgetService.js';
import { LlmNotConfiguredError, llmClient } from './client.js';

export {
  LlmInvalidResponseError,
  LlmNotConfiguredError,
  LlmTimeoutError,
  LlmUpstreamError,
} from './client.js';
export { BudgetCheckFailedError, BudgetExhaustedError } from '../budgetService.js';

/**
 * Orchestrates one plain-English intake: configuration check, budget guard,
 * provider call, usage accounting, then the validated draft (ADR-011/012).
 * Every collaborator is injectable for tests.
 * @param {{
 *   client?: {
 *     extractDraft: (
 *       description: string,
 *       hooks?: {
 *         onUsage?: (usage: { inputTokens?: number, outputTokens?: number }) => Promise<void>|void,
 *         beforeRepair?: () => Promise<void>|void,
 *       },
 *     ) => Promise<{ draft: object, usage?: { inputTokens?: number, outputTokens?: number } }>,
 *     isConfigured?: () => boolean,
 *     provider?: string,
 *     model?: string,
 *   },
 *   budget?: {
 *     assertBudgetAvailable: () => Promise<unknown>,
 *     recordUsage: (usage: object) => Promise<unknown>,
 *     withBudgetLock?: <T>(task: () => Promise<T>) => Promise<T>,
 *   },
 * }} [options]
 */
export function createIntakeService({ client = llmClient, budget = budgetService } = {}) {
  /** @returns {boolean} */
  function isConfigured() {
    return typeof client.isConfigured === 'function' ? client.isConfigured() : true;
  }

  /**
   * @param {string} description validated intake text
   * @returns {Promise<import('zod').infer<typeof import('@tokenpilot/shared').intakeDraftSchema>>}
   */
  async function extractWorkload(description) {
    if (!isConfigured()) {
      throw new LlmNotConfiguredError();
    }

    const run = async () => {
      await budget.assertBudgetAvailable();

      const result = await client.extractDraft(description, {
        onUsage: async (usage) => {
          await budget.recordUsage({
            provider: client.provider ?? 'openai',
            model: client.model ?? env.LLM_MODEL,
            inputTokens: usage?.inputTokens ?? 0,
            outputTokens: usage?.outputTokens ?? 0,
            endpoint: 'chat.completions',
          });
        },
        // Each paid attempt is recorded above, so the budget is re-checked
        // before the repair attempt can spend again.
        beforeRepair: async () => {
          await budget.assertBudgetAvailable();
        },
      });

      return result.draft;
    };

    return typeof budget.withBudgetLock === 'function' ? budget.withBudgetLock(run) : run();
  }

  return { extractWorkload, isConfigured };
}

/** Default intake service bound to env configuration, Prisma usage repo and budget guard. */
export const intakeService = createIntakeService();

/**
 * Convenience wrapper used by the controller's default handler.
 * @param {string} description
 */
export function extractWorkload(description) {
  return intakeService.extractWorkload(description);
}
