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

// Compile-time dev fallback: Vite statically replaces import.meta.env.DEV/MODE,
// so production bundles do not retain the localhost URL.
const DEV_API_FALLBACK =
  import.meta.env.DEV && import.meta.env.MODE === 'development' ? 'http://localhost:5000' : '';

/**
 * Normalize an API base URL by trimming whitespace and removing trailing
 * slashes. Empty input stays empty (same-origin relative requests).
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeApiBaseUrl(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\/+$/, '');
}

/**
 * @param {string} value
 * @returns {boolean}
 */
function isLocalhostBase(value) {
  try {
    const hostname = new URL(value).hostname.toLowerCase();
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]'
    );
  } catch {
    return false;
  }
}

/**
 * Resolve the centralized API base URL:
 *   1. VITE_API_URL (preferred), then legacy VITE_API_BASE_URL.
 *   2. In Vite development only, fall back to http://localhost:5000.
 *   3. Otherwise empty string (same-origin relative paths).
 * Production builds never fall back to localhost, even if a stale env value
 * still points there.
 * @param {Record<string, any>} [env]
 * @param {string} [devFallback]
 * @returns {string}
 */
export function resolveApiBaseUrl(env = import.meta.env, devFallback = DEV_API_FALLBACK) {
  const production = env?.PROD === true || env?.MODE === 'production';
  const configured = normalizeApiBaseUrl(env?.VITE_API_URL || env?.VITE_API_BASE_URL || '');
  if (configured && !(production && isLocalhostBase(configured))) return configured;
  if (!production && env?.DEV === true && env?.MODE === 'development') return devFallback;
  return '';
}

/**
 * Join a base URL and an API path without creating double slashes.
 * @param {unknown} base
 * @param {unknown} path
 * @returns {string}
 */
export function joinApiUrl(base, path) {
  const normalizedBase = normalizeApiBaseUrl(base);
  const relativePath = String(path ?? '').replace(/^\/+/, '');
  if (!relativePath) return normalizedBase;
  return `${normalizedBase}/${relativePath}`;
}

export const API_BASE = resolveApiBaseUrl();

if (
  typeof window !== 'undefined' &&
  window.location?.protocol === 'https:' &&
  /^http:\/\//i.test(API_BASE) &&
  !/^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(API_BASE)
) {
  console.warn(
    'TokenPilot API_BASE uses http:// on an https page; set VITE_API_URL to the https:// API origin to avoid mixed-content blocking.',
  );
}

/**
 * Build a full API request URL from the configured base and a path.
 * @param {string} path
 * @returns {string}
 */
export function apiUrl(path) {
  return joinApiUrl(API_BASE, path);
}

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
    response = await fetch(apiUrl(path), {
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
