/**
 * @typedef {Object} PricingModel
 * @property {string} provider
 * @property {string} modelId
 * @property {string} displayName
 * @property {'flagship'|'mid'|'small'} tier
 * @property {number|null} inputUsdPer1m
 * @property {number|null} outputUsdPer1m
 * @property {number|null} cachedInputUsdPer1m
 * @property {boolean} supportsCaching
 * @property {boolean} supportsBatch
 * @property {number} batchDiscountPercent
 * @property {string} sourceUrl
 * @property {string} dateChecked
 * @property {string|null} [effectiveDate]
 * @property {string|null} [priceVersionId]
 * @property {boolean} [isVerified]
 * @property {{status: 'fresh'|'stale'|'unknown', dateChecked: string|null, ageDays: number|null, maxAgeDays: number}} [freshness]
 * @property {number|null} [contextWindow]
 * @property {boolean|null} [supportsStreaming]
 * @property {boolean|null} [supportsTools]
 * @property {boolean|null} [supportsStructuredOutput]
 */

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, code?: string, details?: unknown, requestId?: string }} [meta]
   */
  constructor(message, meta = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = meta.status ?? 0;
    this.code = meta.code ?? 'NETWORK_ERROR';
    this.details = meta.details;
    this.requestId = meta.requestId;
  }
}

/**
 * @param {string} path
 * @param {RequestInit} [options]
 * @returns {Promise<any>}
 */
async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: { 'content-type': 'application/json', ...(options.headers || {}) },
    });
  } catch {
    throw new ApiError(
      'Could not reach the TokenPilot API. Check that the server is running and try again.',
      { code: 'NETWORK_ERROR' },
    );
  }

  /** @type {any} */
  let data = null;
  try {
    data = await response.json();
  } catch {
    // Empty or non-JSON response.
  }

  if (!response.ok) {
    const error = data && data.error ? data.error : {};
    throw new ApiError(error.message || `Request failed (${response.status}).`, {
      status: response.status,
      code: error.code,
      details: error.details,
      requestId: error.requestId,
    });
  }

  return data;
}

export const api = {
  /**
   * @returns {Promise<{ models: PricingModel[], freshness?: any, meterlineDiscountPercent?: number, dateChecked?: string|null }>}
   */
  getPricing: () => request('/api/pricing'),

  /**
   * @param {{ intakeSource?: 'manual'|'llm_confirmed', workloadLines: unknown[] }} payload
   */
  createReport: (payload) =>
    request('/api/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /**
   * Turns a plain-English description into a review draft. The server performs
   * the extraction; the response never contains prices or calculated savings.
   * @param {string} text
   * @returns {Promise<unknown>}
   */
  extractIntake: (text) =>
    request('/api/intake', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  /** @param {string} publicId */
  getReport: (publicId) => request(`/api/reports/${publicId}`),

  /**
   * Captures a lead (email required; everything else optional).
   * @param {{
   *   email: string,
   *   company?: string,
   *   role?: string,
   *   monthlySpendBand?: string,
   *   reportPublicId?: string,
   *   source?: 'landing'|'dashboard'|'public_report'|'price_alerts'
   * }} payload
   */
  createLead: (payload) =>
    request('/api/leads', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** @returns {Promise<{changes: unknown[], checkedAt: string}>} */
  getPricingChanges: () => request('/api/pricing/changes'),

  /**
   * @param {string} provider
   * @param {string} modelId
   */
  getPricingHistory: (provider, modelId) =>
    request(
      `/api/pricing/${encodeURIComponent(provider)}/${encodeURIComponent(modelId)}/history`,
    ),

  /**
   * Quality/capability/budget-aware routing recommendation. The server prices
   * the request from the active catalogue.
   * @param {Record<string, unknown>} payload
   * @returns {Promise<{recommendation: any}>}
   */
  recommendRoute: (payload) =>
    request('/api/router/recommend', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
