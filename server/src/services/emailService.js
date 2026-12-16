import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const SEND_TIMEOUT_MS = 8_000;

/**
 * @typedef {Object} LeadLike
 * @property {string} email
 * @property {string} [company]
 * @property {string} [role]
 * @property {string} [monthlySpendBand]
 * @property {string} [reportPublicId]
 */

/**
 * Sends the internal lead notification through Resend's REST API using native
 * fetch (no SDK dependency). Best-effort: failures are logged and returned as
 * `{ sent: false }`; lead capture itself must not fail because email did.
 *
 * Secrets come from the server environment; the API key is never logged or
 * included in request diagnostics.
 *
 * @param {LeadLike} lead
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   apiKey?: string,
 *   from?: string,
 *   to?: string,
 *   timeoutMs?: number
 * }} [options]
 * @returns {Promise<{ sent: boolean, reason?: string }>}
 */
export async function sendLeadNotification(lead, options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const apiKey = options.apiKey ?? env.RESEND_API_KEY;
  const from = options.from ?? env.EMAIL_FROM;
  const to = options.to ?? env.LEAD_NOTIFICATION_TO;
  const timeoutMs = options.timeoutMs ?? SEND_TIMEOUT_MS;

  if (!apiKey || !to) {
    logger.info('lead_email_skipped', { reason: 'not_configured' });
    return { sent: false, reason: 'not_configured' };
  }

  const lines = [
    'New TokenPilot lead',
    '',
    `Email: ${lead.email}`,
    lead.company ? `Company: ${lead.company}` : null,
    lead.role ? `Role: ${lead.role}` : null,
    lead.monthlySpendBand ? `Monthly LLM spend: ${lead.monthlySpendBand}` : null,
    lead.reportPublicId ? `Report: ${lead.reportPublicId}` : null,
  ].filter(Boolean);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: 'New TokenPilot lead',
        text: lines.join('\n'),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      logger.warn('lead_email_failed', { status: response.status });
      return { sent: false, reason: `resend_${response.status}` };
    }

    return { sent: true };
  } catch (error) {
    logger.warn('lead_email_failed', {
      reason: error instanceof Error && error.name === 'AbortError' ? 'timeout' : 'network',
    });
    return { sent: false, reason: 'network' };
  } finally {
    clearTimeout(timer);
  }
}
