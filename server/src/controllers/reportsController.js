import { ERROR_CODES, publicIdSchema } from '@tokenpilot/shared';

import { HttpError } from '../lib/httpError.js';
import { renderOgImage } from '../services/ogImage.js';
import { getPublicCatalogue } from '../services/pricingService.js';
import { createReport, getPublicReport } from '../services/reportService.js';

/**
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
export async function getPricing(_req, res) {
  const data = await getPublicCatalogue();
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.status(200).json(data);
}

/**
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
export async function postReport(_req, res) {
  const body = /** @type {{ intakeSource: 'manual'|'llm_confirmed', workloadLines: any[] }} */ (
    res.locals.validatedBody
  );
  const result = await createReport(body);
  res.status(201).json(result);
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
export async function getReport(req, res) {
  const parsed = publicIdSchema.safeParse(req.params.publicId);
  if (!parsed.success) {
    throw new HttpError(422, ERROR_CODES.VALIDATION_FAILED, 'Invalid report id.');
  }
  const report = await getPublicReport(parsed.data);
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.status(200).json({ report });
}

/**
 * Dynamic 1200×630 Open Graph image for a public report.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
export async function getReportOgImage(req, res) {
  const parsed = publicIdSchema.safeParse(req.params.publicId);
  if (!parsed.success) {
    throw new HttpError(422, ERROR_CODES.VALIDATION_FAILED, 'Invalid report id.');
  }
  const report = await getPublicReport(parsed.data);
  const png = await renderOgImage(report);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.status(200).send(png);
}
