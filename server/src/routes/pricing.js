import { Router } from 'express';

import {
  getPricing,
  getPricingChanges,
  getPricingHistory,
} from '../controllers/pricingController.js';
import { publicReadLimiter } from '../middleware/rateLimits.js';

const router = Router();

router.get('/', publicReadLimiter, getPricing);
router.get('/changes', publicReadLimiter, getPricingChanges);
router.get('/:provider/:modelId/history', publicReadLimiter, getPricingHistory);

export default router;
