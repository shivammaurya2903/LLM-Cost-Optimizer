import { ERROR_CODES, publicIdSchema } from '@tokenpilot/shared';

import { HttpError } from '../lib/httpError.js';
import { getPublicCatalogue } from '../services/pricingService.js';
import { createReport, getPublicReport } from '../services/reportService.js';

/** @type {import('express').RequestHandler} */
export async function getPricing(_req, res) {
  const data = await getPublicCatalogue();
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.status(200).json(data);
}

/** @type {import('express').RequestHandler} */
export async function postReport(_req, res) {
  const body = /** @type {{ intakeSource: 'manual'|'llm_confirmed', workloadLines: any[] }} */ (
    res.locals.validatedBody
  );
  const result = await createReport(body);
  res.status(201).json(result);
}

/** @type {import('express').RequestHandler} */
export async function getReport(req, res) {
  const parsed = publicIdSchema.safeParse(req.params.publicId);
  if (!parsed.success) {
    throw new HttpError(422, ERROR_CODES.VALIDATION_FAILED, 'Invalid report id.');
  }
  const report = await getPublicReport(parsed.data);
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.status(200).json({ report });
}
