import { ERROR_CODES } from '@tokenpilot/shared';

import { HttpError } from '../lib/httpError.js';

/**
 * @param {import('express').Request} _req
 * @param {import('express').Response} _res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
export function notFound(_req, _res, next) {
  next(new HttpError(404, ERROR_CODES.NOT_FOUND, 'Resource not found.'));
}

/**
 * Converts thrown errors into the shared error envelope. Internal details and
 * stack traces never reach clients.
 * @param {unknown} error
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} _next
 * @returns {void}
 */
export function errorHandler(error, _req, res, _next) {
  const requestId = res.locals.requestId;
  const candidate = /** @type {{ type?: string }} */ (error ?? {});

  /** @type {number} */
  let status = 500;
  /** @type {string} */
  let code = ERROR_CODES.INTERNAL_ERROR;
  /** @type {string} */
  let message = 'Something went wrong on our side. Please try again.';
  /** @type {unknown} */
  let details;

  if (error instanceof HttpError) {
    status = error.status;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (candidate.type === 'entity.parse.failed') {
    status = 400;
    code = ERROR_CODES.VALIDATION_FAILED;
    message = 'Request body is not valid JSON.';
  } else if (candidate.type === 'entity.too.large') {
    status = 413;
    code = ERROR_CODES.PAYLOAD_TOO_LARGE;
    message = 'Request body is too large.';
  }

  if (status >= 500) {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        event: 'request_failed',
        requestId,
        status,
        name: error instanceof Error ? error.name : 'UnknownError',
        message: error instanceof Error ? error.message : String(error),
      }),
    );
  }

  res.status(status).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      requestId,
    },
  });
}
