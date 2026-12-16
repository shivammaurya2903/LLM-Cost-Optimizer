import { ERROR_CODES } from '@tokenpilot/shared';

import { HttpError } from '../lib/httpError.js';

/**
 * Validates a request body with a Zod schema and exposes the parsed value on
 * `res.locals.validatedBody`. The raw body is never trusted downstream.
 * @param {import('zod').ZodType} schema
 * @returns {import('express').RequestHandler}
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || '(body)',
        message: issue.message,
      }));
      next(
        new HttpError(
          422,
          ERROR_CODES.VALIDATION_FAILED,
          'The request contains invalid or missing fields.',
          details,
        ),
      );
      return;
    }
    res.locals.validatedBody = result.data;
    next();
  };
}
