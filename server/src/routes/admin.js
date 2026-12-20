import { pricingAdminUpdateSchema, reportExpirySchema } from '@tokenpilot/shared';
import { Router } from 'express';

import {
  postAdminPricing,
  postReportExpiry,
  postReportRestore,
  postReportRevoke,
} from '../controllers/adminController.js';
import { createAdminAuth } from '../middleware/adminAuth.js';
import { validateBody } from '../middleware/validate.js';

/**
 * Narrow administrative surface guarded by a timing-safe bearer token.
 * @param {{auth?: import('express').RequestHandler}} [options]
 * @returns {import('express').Router}
 */
export function createAdminRouter({ auth = createAdminAuth() } = {}) {
  const router = Router();
  router.use(auth);

  router.post('/pricing', validateBody(pricingAdminUpdateSchema), postAdminPricing);
  router.post('/reports/:publicId/revoke', postReportRevoke);
  router.post('/reports/:publicId/restore', postReportRestore);
  router.post('/reports/:publicId/expiry', validateBody(reportExpirySchema), postReportExpiry);

  return router;
}

const adminRouter = createAdminRouter();

export default adminRouter;
