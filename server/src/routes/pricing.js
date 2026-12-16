import { Router } from 'express';

import { publicReadLimiter } from '../middleware/rateLimits.js';
import { getPricing } from '../controllers/reportsController.js';

const router = Router();

router.get('/', publicReadLimiter, getPricing);

export default router;
