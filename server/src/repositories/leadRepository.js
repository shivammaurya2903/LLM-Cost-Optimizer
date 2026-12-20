import { prisma } from '../lib/prisma.js';

/**
 * Inserts a lead, or merges non-empty optional fields into an existing
 * (email, report) pair. App-level dedupe complements the composite unique index
 * (PostgreSQL treats NULL report ids as distinct in standard unique indexes).
 * Parameterized via Prisma only.
 * @param {{
 *   email: string,
 *   company?: string,
 *   role?: string,
 *   monthlySpendBand?: string,
 *   source: string,
 *   reportId?: bigint|null
 * }} input
 * @returns {Promise<{ created: boolean, lead: any }>}
 */
export async function upsertLead(input) {
  const reportId = input.reportId ?? null;

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.lead.findFirst({
        where: { email: input.email, reportId },
      });

      if (existing) {
        const lead = await tx.lead.update({
          where: { id: existing.id },
          data: {
            company: existing.company ?? input.company ?? null,
            role: existing.role ?? input.role ?? null,
            monthlySpendBand: existing.monthlySpendBand ?? input.monthlySpendBand ?? null,
          },
        });
        return { created: false, lead };
      }

      const lead = await tx.lead.create({
        data: {
          email: input.email,
          company: input.company ?? null,
          role: input.role ?? null,
          monthlySpendBand: input.monthlySpendBand ?? null,
          source: /** @type {any} */ (input.source),
          reportId,
        },
      });
      return { created: true, lead };
    });
  } catch (error) {
    // Concurrent insert lost the unique race: treat as an existing lead.
    if (/** @type {any} */ (error)?.code === 'P2002') {
      const lead = await prisma.lead.findFirst({
        where: { email: input.email, reportId },
      });
      return { created: false, lead };
    }
    throw error;
  }
}
