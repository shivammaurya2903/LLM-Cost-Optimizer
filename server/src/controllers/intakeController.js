import { ERROR_CODES } from '@tokenpilot/shared';

import { HttpError } from '../lib/httpError.js';
import {
  BudgetCheckFailedError,
  BudgetExhaustedError,
  LlmInvalidResponseError,
  LlmNotConfiguredError,
  LlmTimeoutError,
  LlmUpstreamError,
  intakeService,
} from '../services/llm/intake.js';

/**
 * Maps intake service errors onto the shared HTTP error envelope (ADR-018).
 * Unknown errors are returned unchanged and become a generic 500 downstream.
 * @param {unknown} error
 * @returns {unknown}
 */
export function mapIntakeError(error) {
  if (error instanceof HttpError) return error;

  if (error instanceof LlmNotConfiguredError) {
    return new HttpError(
      503,
      ERROR_CODES.LLM_NOT_CONFIGURED,
      'Plain-English intake is not available because the language model is not configured. Enter your workload manually.',
    );
  }
  if (error instanceof BudgetExhaustedError) {
    return new HttpError(
      503,
      ERROR_CODES.BUDGET_EXHAUSTED,
      'The daily intake budget has been used up. Enter your workload manually or try again tomorrow.',
    );
  }
  if (error instanceof BudgetCheckFailedError) {
    return new HttpError(
      503,
      ERROR_CODES.BUDGET_CHECK_FAILED,
      'Intake is temporarily unavailable because today\'s spending could not be verified. Enter your workload manually or try again later.',
    );
  }
  if (error instanceof LlmTimeoutError) {
    return new HttpError(
      504,
      ERROR_CODES.LLM_TIMEOUT,
      'The language model took too long to respond. Please try again or enter your workload manually.',
    );
  }
  if (error instanceof LlmInvalidResponseError) {
    return new HttpError(
      422,
      ERROR_CODES.LLM_INVALID_RESPONSE,
      'The language model returned data we could not use. Rephrase your description or enter your workload manually.',
    );
  }
  if (error instanceof LlmUpstreamError) {
    return new HttpError(
      502,
      ERROR_CODES.LLM_UPSTREAM_ERROR,
      'The language model provider is temporarily unavailable. Please try again later or enter your workload manually.',
    );
  }

  return error;
}

/**
 * Creates the POST /api/intake handler. The extractor is injectable so route
 * tests can run without the LLM or a database.
 * @param {{ extract?: (description: string) => Promise<object> }} [options]
 * @returns {import('express').RequestHandler}
 */
export function createIntakeHandler({ extract = extractWorkload } = {}) {
  /**
   * @param {import('express').Request} _req
   * @param {import('express').Response} res
   * @param {import('express').NextFunction} next
   * @returns {Promise<void>}
   */
  return async function handleIntake(_req, res, next) {
    try {
      const { text } = res.locals.validatedBody;
      const draft = await extract(text);
      res.status(200).json({ draft });
    } catch (error) {
      next(mapIntakeError(error));
    }
  };
}

/**
 * @param {string} description
 */
function extractWorkload(description) {
  return intakeService.extractWorkload(description);
}

/** Default handler used by the router. */
export const intakeHandler = createIntakeHandler();
