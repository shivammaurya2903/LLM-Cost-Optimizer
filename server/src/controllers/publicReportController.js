import { env } from '../config/env.js';
import { HttpError } from '../lib/httpError.js';
import { ERROR_CODES, publicIdSchema } from '@tokenpilot/shared';
import { getPublicReport } from '../services/reportService.js';
import { escapeHtml, renderPublicReportPage } from '../services/publicReportPage.js';

/** Strict CSP shared by the public HTML page and its unavailable-link pages. */
const PUBLIC_REPORT_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; base-uri 'none'; form-action 'none'";

/**
 * Server-rendered public report at /r/:publicId. Crawlers receive real OG and
 * Twitter metadata; no JavaScript is required. The data comes only from the
 * allowlist sanitizer.
 * @type {import('express').RequestHandler}
 */
export async function getPublicReportPage(req, res) {
  const parsed = publicIdSchema.safeParse(req.params.publicId);
  if (!parsed.success) {
    throw new HttpError(422, ERROR_CODES.VALIDATION_FAILED, 'Invalid report id.');
  }

  try {
    const report = await getPublicReport(parsed.data);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', PUBLIC_REPORT_CSP);
    res.status(200).send(
      renderPublicReportPage(report, {
        publicApiUrl: env.PUBLIC_API_URL,
        publicAppUrl: env.PUBLIC_APP_URL,
      }),
    );
  } catch (error) {
    if (error instanceof HttpError && (error.status === 404 || error.status === 410)) {
      const status = error.status;
      const title = status === 410 ? 'Report no longer available' : 'Report not found';
      const detail =
        status === 410
          ? 'This report link has been withdrawn or has expired.'
          : 'This report link is invalid or no longer available.';
      res
        .status(status)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Cache-Control', 'no-store')
        .setHeader('Content-Security-Policy', PUBLIC_REPORT_CSP)
        .send(
          `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)} — TokenPilot</title><meta name="robots" content="noindex"></head><body style="font-family:system-ui;background:#070b14;color:#cbd5e1;padding:48px;max-width:640px;margin:auto"><h1 style="color:#fff">${escapeHtml(title)}</h1><p>${escapeHtml(detail)}</p><p><a style="color:#2dd4bf" href="${escapeHtml(env.PUBLIC_APP_URL)}/workload">Analyze a workload</a></p></body></html>`,
        );
      return;
    }
    throw error;
  }
}
