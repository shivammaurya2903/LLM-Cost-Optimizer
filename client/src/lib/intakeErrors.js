/**
 * User-facing copy for every failure the plain-English flow can surface.
 *
 * Server errors arrive as `ApiError` instances with a stable `code`; a few
 * client-only failures (for example unavailable session storage) use their own
 * codes so the same presentation can be used without inventing API errors.
 */

/** @typedef {{ title: string, message: string }} ErrorCopy */

/** @type {Record<string, ErrorCopy>} */
export const INTAKE_ERROR_COPY = Object.freeze({
  LLM_TIMEOUT: {
    title: 'The extraction timed out',
    message:
      'The extraction service did not finish in time, so nothing was saved. Try again, or enter the workload manually.',
  },
  LLM_INVALID_RESPONSE: {
    title: 'The extraction returned an unusable draft',
    message:
      'The response could not be validated against the review contract, so nothing was saved. Try again, or enter the workload manually.',
  },
  LLM_UPSTREAM_ERROR: {
    title: 'The extraction provider failed',
    message:
      'The upstream provider returned an error, so nothing was saved. Try again in a moment, or use manual entry.',
  },
  LLM_NOT_CONFIGURED: {
    title: 'Plain-English extraction is not available',
    message:
      'The server has no extraction provider configured. Enter the workload manually — the same nine fields are supported.',
  },
  BUDGET_EXHAUSTED: {
    title: 'The daily extraction budget is exhausted',
    message:
      'Plain-English extraction is paused until the budget resets. Manual workload entry is still available and fully supported.',
  },
  BUDGET_CHECK_FAILED: {
    title: 'The extraction budget could not be checked',
    message:
      'The server could not verify today’s extraction spend, so nothing was extracted. Try again later, or enter the workload manually.',
  },
  RATE_LIMITED: {
    title: 'Too many extraction requests',
    message:
      'The intake endpoint is rate limited. Wait a few minutes, or enter the workload manually now.',
  },
  VALIDATION_FAILED: {
    title: 'The description was not accepted',
    message:
      'The server rejected the description (for example, it may be too short or too long). Nothing was saved. Check the text and try again.',
  },
  NETWORK_ERROR: {
    title: 'Could not reach the TokenPilot API',
    message:
      'Check that the server is running and try again. Your description stays on this screen; manual entry is also available.',
  },
  INTERNAL_ERROR: {
    title: 'The extraction failed on the server',
    message:
      'The server hit an unexpected error, so nothing was saved. Try again, or enter the workload manually.',
  },
  PAYLOAD_TOO_LARGE: {
    title: 'The description is too large',
    message:
      'The server rejected the request body as too large. Shorten the description and try again, or enter the workload manually.',
  },
  STORAGE_UNAVAILABLE: {
    title: 'The draft could not be saved in this browser',
    message:
      'Session storage is unavailable, so there is nothing to review. Allow site storage for this page and try again, or enter the workload manually.',
  },
});

/** @type {Record<string, ErrorCopy>} */
export const REPORT_ERROR_COPY = Object.freeze({
  VALIDATION_FAILED: {
    title: 'The workload could not be priced',
    message:
      'One or more lines no longer match the active catalogue. Nothing was confirmed locally. Recheck each model and value, then try again.',
  },
  RATE_LIMITED: {
    title: 'Too many report requests',
    message:
      'Wait a moment and try again. Your review values are still on this screen.',
  },
  NETWORK_ERROR: {
    title: 'Could not reach the TokenPilot API',
    message:
      'Check that the server is running and try again. Your review values are still on this screen.',
  },
  INTERNAL_ERROR: {
    title: 'The report could not be created',
    message:
      'The server hit an unexpected error. Nothing was confirmed locally; your values are still on this screen.',
  },
  PAYLOAD_TOO_LARGE: {
    title: 'The workload is too large to submit',
    message:
      'The server rejected the request body as too large. Reduce the number of lines and try again. Your values are still on this screen.',
  },
});

const INTAKE_FALLBACK = Object.freeze({
  title: 'The extraction failed',
  message: 'Something went wrong while extracting the workload. Try again or enter it manually.',
});

const REPORT_FALLBACK = Object.freeze({
  title: 'The report was not created',
  message: 'The report could not be created. Your review values are still on this screen.',
});

/**
 * Reads the stable API code from an error object, or accepts a code string
 * directly for client-only failures.
 * @param {unknown} error
 * @returns {string|null}
 */
function readErrorCode(error) {
  if (typeof error === 'string' && error.trim() !== '') return error.trim();
  if (!error || typeof error !== 'object') return null;
  const code = /** @type {{ code?: unknown }} */ (error).code;
  return typeof code === 'string' && code.trim() !== '' ? code.trim() : null;
}

/**
 * @param {unknown} error
 * @param {Record<string, ErrorCopy>} copyByCode
 * @param {ErrorCopy} fallback
 * @returns {{ title: string, message: string, code: string|null }}
 */
function describe(error, copyByCode, fallback) {
  const code = readErrorCode(error);
  const copy = code && Object.prototype.hasOwnProperty.call(copyByCode, code)
    ? copyByCode[code]
    : null;
  if (copy) return { title: copy.title, message: copy.message, code };

  const message =
    error instanceof Error && error.message.trim() !== ''
      ? error.message
      : fallback.message;
  return { title: fallback.title, message, code };
}

/**
 * Maps an intake failure (ApiError, client-only code, or unknown error) to
 * copy that is safe to show next to an ErrorSummary.
 * @param {unknown} error
 * @returns {{ title: string, message: string, code: string|null }}
 */
export function describeIntakeError(error) {
  return describe(error, INTAKE_ERROR_COPY, INTAKE_FALLBACK);
}

/**
 * Maps a report-creation failure to copy that explains the review values are
 * still on screen and nothing was confirmed locally.
 * @param {unknown} error
 * @returns {{ title: string, message: string, code: string|null }}
 */
export function describeReportError(error) {
  return describe(error, REPORT_ERROR_COPY, REPORT_FALLBACK);
}
