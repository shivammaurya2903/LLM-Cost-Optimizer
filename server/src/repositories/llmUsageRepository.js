import { prisma } from '../lib/prisma.js';

/**
 * Converts a Prisma DECIMAL (or a plain number) into a finite JS number.
 * Throws when the value cannot be interpreted, so callers fail closed.
 * @param {unknown} value
 * @returns {number}
 */
function decimalToNumber(value) {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Invalid decimal value returned by the database.');
    return value;
  }
  const decimal = /** @type {{ toNumber?: () => number }} */ (value);
  const numeric = typeof decimal.toNumber === 'function' ? decimal.toNumber() : Number(value);
  if (!Number.isFinite(numeric)) throw new Error('Invalid decimal value returned by the database.');
  return numeric;
}

/**
 * Data access for the `llm_usage` table (ADR-012). Prisma parameterizes every
 * query; no SQL strings are built here. The client is injectable as a narrow
 * structural seam so unit tests can supply a fake without a database.
 * @param {{
 *   client?: {
 *     llmUsage: {
 *       aggregate: (args: {
 *         where: { usageDate: Date },
 *         _sum: { estimatedCostUsd: true },
 *       }) => Promise<any>,
 *       create: (args: { data: object }) => Promise<any>,
 *     },
 *   },
 * }} [options]
 */
export function createLlmUsageRepository({ client = prisma } = {}) {
  /**
   * Sum of estimated LLM spend for one UTC calendar day.
   * @param {Date} usageDate midnight UTC for the day being checked
   * @returns {Promise<number>} USD, 0 when no rows exist
   */
  async function sumSpendForDate(usageDate) {
    const result = await client.llmUsage.aggregate({
      where: { usageDate },
      _sum: { estimatedCostUsd: true },
    });
    return decimalToNumber(result?._sum?.estimatedCostUsd);
  }

  /**
   * Persists one LLM call's token counts and estimated cost.
   * @param {{
   *   usageDate: Date,
   *   provider: string,
   *   model: string,
   *   inputTokens: number,
   *   outputTokens: number,
   *   estimatedCostUsd: number,
   *   endpoint: string,
   * }} entry
   * @returns {Promise<void>}
   */
  async function recordUsage(entry) {
    await client.llmUsage.create({
      data: {
        usageDate: entry.usageDate,
        provider: entry.provider,
        model: entry.model,
        inputTokens: entry.inputTokens,
        outputTokens: entry.outputTokens,
        estimatedCostUsd: entry.estimatedCostUsd,
        endpoint: entry.endpoint,
      },
    });
  }

  return { sumSpendForDate, recordUsage };
}

/** Default repository bound to the shared Prisma client. */
export const llmUsageRepository = createLlmUsageRepository();
