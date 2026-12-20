import { prisma } from '../lib/prisma.js';

/**
 * Persists a report and its workload lines in a single transaction.
 * Monetary fields are passed as fixed 6-decimal strings for DECIMAL storage.
 * @param {{
 *   publicId: string,
 *   intakeSource: 'manual'|'llm_confirmed',
 *   baselineMonthlyCost: string,
 *   optimizedMonthlyCost: string,
 *   monthlySavings: string,
 *   annualSavings: string,
 *   savingsPercentage: string,
 *   meterlineDiscountPercent: string,
 *   pricingSnapshot: Record<string, unknown>,
 *   resultsSnapshot: Record<string, unknown>,
 *   expiresAt?: Date|null,
 *   lines: Array<{
 *     sortOrder: number,
 *     provider: string,
 *     modelId: string,
 *     requestsPerMonth: number,
 *     inputTokensPerRequest: number,
 *     outputTokensPerRequest: number,
 *     taskType: string,
 *     qualityRequirement: string,
 *     repeatedPrefixShare: number,
 *     batchEligibleShare: number
 *   }>
 * }} data
 */
export async function createReportWithLines(data) {
  return prisma.$transaction(async (tx) => {
    const report = await tx.report.create({
      data: {
        publicId: data.publicId,
        intakeSource: data.intakeSource,
        currency: 'USD',
        baselineMonthlyCost: data.baselineMonthlyCost,
        optimizedMonthlyCost: data.optimizedMonthlyCost,
        monthlySavings: data.monthlySavings,
        annualSavings: data.annualSavings,
        savingsPercentage: data.savingsPercentage,
        meterlineDiscountPercent: data.meterlineDiscountPercent,
        pricingSnapshot: /** @type {any} */ (data.pricingSnapshot),
        resultsSnapshot: /** @type {any} */ (data.resultsSnapshot),
        expiresAt: data.expiresAt ?? null,
      },
    });

    await tx.workloadLine.createMany({
      data: data.lines.map((line) => ({
        reportId: report.id,
        sortOrder: line.sortOrder,
        provider: line.provider,
        modelId: line.modelId,
        requestsPerMonth: line.requestsPerMonth,
        inputTokensPerRequest: line.inputTokensPerRequest,
        outputTokensPerRequest: line.outputTokensPerRequest,
        taskType: line.taskType,
        qualityRequirement: line.qualityRequirement,
        repeatedPrefixShare: line.repeatedPrefixShare,
        batchEligibleShare: line.batchEligibleShare,
        source: data.intakeSource,
      })),
    });

    return report;
  });
}

/**
 * Fetches a report by its public id. Never joins leads.
 * @param {string} publicId
 */
export async function findReportByPublicId(publicId) {
  return prisma.report.findUnique({ where: { publicId } });
}

/**
 * Update lifecycle fields (revocation/expiry) for a report without touching
 * calculation snapshots. Returns null when the report does not exist.
 * @param {string} publicId
 * @param {{revokedAt?: Date|null, expiresAt?: Date|null}} data
 */
export async function updateReportLifecycle(publicId, data) {
  try {
    return await prisma.report.update({
      where: { publicId },
      data,
      select: { publicId: true, revokedAt: true, expiresAt: true },
    });
  } catch (error) {
    if (/** @type {any} */ (error)?.code === 'P2025') return null;
    throw error;
  }
}
