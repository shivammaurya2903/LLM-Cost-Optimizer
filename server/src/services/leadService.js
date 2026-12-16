import { logger } from '../lib/logger.js';
import { upsertLead } from '../repositories/leadRepository.js';
import { findReportByPublicId } from '../repositories/reportRepository.js';
import { sendLeadNotification } from './emailService.js';

/**
 * Captures a lead. The optional report link is resolved to an internal id; if it
 * is unknown, the lead is still accepted without a link (no enumeration signal).
 * Email delivery is best-effort and never fails the request.
 * @param {{
 *   email: string,
 *   company?: string,
 *   role?: string,
 *   monthlySpendBand?: string,
 *   source: string,
 *   reportPublicId?: string
 * }} input
 */
export async function submitLead(input) {
  /** @type {bigint|null} */
  let reportId = null;
  if (input.reportPublicId) {
    const report = await findReportByPublicId(input.reportPublicId);
    reportId = report ? report.id : null;
  }

  const { created } = await upsertLead({
    email: input.email,
    company: input.company,
    role: input.role,
    monthlySpendBand: input.monthlySpendBand,
    source: input.source,
    reportId,
  });

  await sendLeadNotification({
    email: input.email,
    company: input.company,
    role: input.role,
    monthlySpendBand: input.monthlySpendBand,
    reportPublicId: input.reportPublicId,
  });

  // No email or company in logs.
  logger.info('lead_submitted', {
    created,
    hasReport: Boolean(reportId),
  });

  return { status: 'received' };
}
