import { rateLimit } from 'express-rate-limit';

import { ERROR_CODES } from '@tokenpilot/shared';

import { env } from '../config/env.js';

/**
 * In-memory rate limiting is adequate for the single-instance MVP; multi-instance
 * deployments would need a shared store (documented limitation, ADR-015).
 * @param {number} windowMs
 * @param {number} limit
 */
function limiter(windowMs, limit) {
  return rateLimit({
    windowMs,
    limit: env.isTest ? 1_000 : limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: ERROR_CODES.RATE_LIMITED,
          message: 'Too many requests. Please try again shortly.',
          requestId: res.locals.requestId,
        },
      });
    },
  });
}

export const globalLimiter = limiter(60_000, 120);
export const intakeLimiter = limiter(10 * 60_000, 5);
export const intakeDailyLimiter = limiter(24 * 60 * 60_000, 20);
export const reportsLimiter = limiter(60_000, 20);
export const leadsLimiter = limiter(60 * 60_000, 5);
export const publicReadLimiter = limiter(60_000, 60);
