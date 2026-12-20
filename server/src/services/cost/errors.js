/**
 * Error type for deterministic cost-engine failures.
 *
 * The engine never throws generic errors: callers (routes, report service) can
 * rely on `code` and, for per-line problems, `details.lineIndex`.
 */

/** @typedef {'UNKNOWN_MODEL'|'INVALID_LINE'|'INVALID_OPTIONS'|'COST_RANGE'} CostEngineErrorCode */

export class CostEngineError extends Error {
  /**
   * @param {CostEngineErrorCode} code
   * @param {string} message
   * @param {{lineIndex?: number, field?: string, provider?: string, modelId?: string, value?: unknown}} [details]
   */
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'CostEngineError';
    /** @type {CostEngineErrorCode} */
    this.code = code;
    this.details = details;
    if (typeof details.lineIndex === 'number') {
      this.lineIndex = details.lineIndex;
    }
  }
}
