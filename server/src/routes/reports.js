import { Router } from 'express';

import { createReportSchema } from '@tokenpilot/shared';

import { getReport, getReportOgImage, postReport } from '../controllers/reportsController.js';
import { publicReadLimiter, reportsLimiter } from '../middleware/rateLimits.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/', reportsLimiter, validateBody(createReportSchema), postReport);
router.get('/:publicId/og.png', publicReadLimiter, getReportOgImage);
router.get('/:publicId', publicReadLimiter, getReport);

export default router;
