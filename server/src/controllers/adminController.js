import { ERROR_CODES, publicIdSchema } from '@tokenpilot/shared';

import { HttpError } from '../lib/httpError.js';
import { applyAdminPricingUpdate } from '../services/pricingService.js';
import {
  restorePublicReport,
  revokePublicReport,
  setPublicReportExpiry,
} from '../services/reportService.js';

/**
 * @param {import('express').Request} req
 * @returns {string}
 */
function parsePublicId(req) {
  const parsed = publicIdSchema.safeParse(req.params.publicId);
  if (!parsed.success) {
    throw new HttpError(422, ERROR_CODES.VALIDATION_FAILED, 'Invalid report id.');
  }
  return parsed.data;
}

/**
 * POST /api/admin/pricing — record a validated dated price version.
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 */
export async function postAdminPricing(_req, res) {
  const body = res.locals.validatedBody;
  const version = await applyAdminPricingUpdate(body);
  res.status(201).json({ version });
}

/**
 * POST /api/admin/reports/:publicId/revoke
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function postReportRevoke(req, res) {
  const report = await revokePublicReport(parsePublicId(req));
  res.status(200).json({ report });
}

/**
 * POST /api/admin/reports/:publicId/restore
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function postReportRestore(req, res) {
  const report = await restorePublicReport(parsePublicId(req));
  res.status(200).json({ report });
}

/**
 * POST /api/admin/reports/:publicId/expiry
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function postReportExpiry(req, res) {
  const { expiresInDays } = res.locals.validatedBody;
  const report = await setPublicReportExpiry(parsePublicId(req), expiresInDays);
  res.status(200).json({ report });
}
