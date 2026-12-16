import { randomUUID } from 'node:crypto';

/**
 * Attaches a request id for support/debugging. The id contains no personal data.
 * Stored on res.locals to avoid mutating typed request objects.
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
export function requestId(_req, res, next) {
  const id = randomUUID();
  res.locals.requestId = id;
  res.setHeader('x-request-id', id);
  next();
}
