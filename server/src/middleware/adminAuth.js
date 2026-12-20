import { createHash, timingSafeEqual } from 'node:crypto';

import { ERROR_CODES } from '@tokenpilot/shared';

import { env } from '../config/env.js';
import { HttpError } from '../lib/httpError.js';

/** @param {string} value */
function digest(value) {
  return createHash('sha256').update(value, 'utf8').digest();
}

/**
 * Narrow admin guard for operations that have no user auth system yet
 * (pricing updates, report revocation/expiry). Fails closed when no token is
 * configured and compares tokens in constant time via SHA-256 digests.
 * Replace with RBAC users + audit logs in the enterprise phase.
 * @param {{token?: string}} [options]
 * @returns {import('express').RequestHandler}
 */
export function createAdminAuth({ token = env.ADMIN_API_TOKEN } = {}) {
  const configured = typeof token === 'string' ? token.trim() : '';

  return function requireAdmin(req, _res, next) {
    if (!configured) {
      next(
        new HttpError(
          503,
          ERROR_CODES.ADMIN_NOT_CONFIGURED,
          'Admin operations are not configured on this server.',
        ),
      );
      return;
    }

    const header = req.get('authorization') ?? '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    const provided = match ? match[1].trim() : '';
    if (
      !provided ||
      provided.length > 4096 ||
      !timingSafeEqual(digest(provided), digest(configured))
    ) {
      next(
        new HttpError(
          401,
          ERROR_CODES.UNAUTHORIZED,
          'A valid admin bearer token is required.',
        ),
      );
      return;
    }

    next();
  };
}
