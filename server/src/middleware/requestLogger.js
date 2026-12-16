import { logger } from '../lib/logger.js';

/**
 * Logs one line per completed request. No bodies, headers, cookies or IPs.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
export function requestLogger(req, res, next) {
  const startedAt = performance.now();
  res.on('finish', () => {
    logger.info('http_request', {
      requestId: res.locals.requestId,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      durationMs: Math.round(performance.now() - startedAt),
    });
  });
  next();
}
