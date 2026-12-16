/**
 * Typed HTTP error used by middleware and services.
 * The error handler converts it into the shared error envelope.
 */
export class HttpError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} code machine-readable error code (shared ERROR_CODES)
   * @param {string} message safe, user-facing message
   * @param {unknown} [details] optional validation details (never internal stacks)
   */
  constructor(status, code, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
