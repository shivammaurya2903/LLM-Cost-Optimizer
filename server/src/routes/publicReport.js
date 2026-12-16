import { Router } from 'express';

import { publicReadLimiter } from '../middleware/rateLimits.js';
import { getPublicReportPage } from '../controllers/publicReportController.js';

const router = Router();

router.get('/:publicId', publicReadLimiter, getPublicReportPage);

export default router;
