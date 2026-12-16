import { Router } from 'express';

import { intakeRequestSchema } from '@tokenpilot/shared';

import { createIntakeHandler } from '../controllers/intakeController.js';
import { intakeDailyLimiter, intakeLimiter } from '../middleware/rateLimits.js';
import { validateBody } from '../middleware/validate.js';

/**
 * POST /api/intake — plain-English workload extraction.
 * Rate limits run before validation so oversized text is still capped by IP.
 * @param {{ extract?: (description: string) => Promise<object> }} [options]
 * @returns {import('express').Router}
 */
export function createIntakeRouter({ extract } = {}) {
  const router = Router();

  router.post(
    '/',
    intakeLimiter,
    intakeDailyLimiter,
    validateBody(intakeRequestSchema),
    createIntakeHandler({ extract }),
  );

  return router;
}

const intakeRouter = createIntakeRouter();

export default intakeRouter;
