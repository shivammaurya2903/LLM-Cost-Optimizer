import { Router } from 'express';

import { leadInputSchema } from '@tokenpilot/shared';

import { postLead } from '../controllers/leadsController.js';
import { leadsLimiter } from '../middleware/rateLimits.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/', leadsLimiter, validateBody(leadInputSchema), postLead);

export default router;
