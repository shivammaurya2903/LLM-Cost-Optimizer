import { ERROR_CODES, routeRecommendationSchema } from '@tokenpilot/shared';
import { Router } from 'express';

import { HttpError } from '../lib/httpError.js';
import { publicReadLimiter } from '../middleware/rateLimits.js';
import { validateBody } from '../middleware/validate.js';
import { listActiveCatalogue } from '../repositories/pricingRepository.js';
import { CostEngineError } from '../services/cost/errors.js';
import { recommendRoute } from '../services/router/engine.js';

/**
 * POST /api/router/recommend — quality/capability/budget-aware model routing.
 * The catalogue loader and clock-free engine are injectable for tests.
 * @param {{loadCatalogue?: () => Promise<any[]>}} [options]
 * @returns {import('express').Router}
 */
export function createRecommendRouter({ loadCatalogue = listActiveCatalogue } = {}) {
  const router = Router();

  router.post(
    '/recommend',
    publicReadLimiter,
    validateBody(routeRecommendationSchema),
    async (_req, res, next) => {
      try {
        const catalogue = await loadCatalogue();
        if (!Array.isArray(catalogue) || catalogue.length === 0) {
          throw new HttpError(
            503,
            ERROR_CODES.INTERNAL_ERROR,
            'The pricing catalogue is not available yet. Seed the database and try again.',
          );
        }
        const request = res.locals.validatedBody;
        const recommendation = recommendRoute(request, catalogue);
        res.status(200).json({ recommendation });
      } catch (error) {
        if (error instanceof CostEngineError) {
          next(
            new HttpError(
              422,
              ERROR_CODES.VALIDATION_FAILED,
              error.message,
              [{ field: error.details?.field || 'request', message: error.message }],
            ),
          );
          return;
        }
        next(error);
      }
    },
  );

  return router;
}

const recommendRouter = createRecommendRouter();

export default recommendRouter;
