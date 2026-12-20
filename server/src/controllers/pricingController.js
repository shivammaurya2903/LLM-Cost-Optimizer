import { ERROR_CODES, providerModelParamsSchema } from '@tokenpilot/shared';

import { HttpError } from '../lib/httpError.js';
import {
  getModelHistory,
  getPublicCatalogue,
  getRecentChanges,
} from '../services/pricingService.js';

/**
 * GET /api/pricing — active catalogue with freshness, verification and version
 * provenance. Public read, bounded cache.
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
 * GET /api/pricing/changes — recent changes between active and previous versions.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
export async function getPricingChanges(req, res) {
  const raw = req.query.limit;
  const limit = raw === undefined ? 50 : Number(raw);
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
    throw new HttpError(
      422,
      ERROR_CODES.VALIDATION_FAILED,
      'limit must be an integer between 1 and 200.',
    );
  }
  const data = await getRecentChanges(limit);
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.status(200).json(data);
}

/**
 * GET /api/pricing/:provider/:modelId/history — version history and diffs.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
export async function getPricingHistory(req, res) {
  const parsed = providerModelParamsSchema.safeParse(req.params);
  if (!parsed.success) {
    throw new HttpError(
      422,
      ERROR_CODES.VALIDATION_FAILED,
      'Invalid provider or model id.',
    );
  }
  const data = await getModelHistory(parsed.data.provider, parsed.data.modelId);
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.status(200).json(data);
}
