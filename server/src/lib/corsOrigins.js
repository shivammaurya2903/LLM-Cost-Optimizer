/**
 * CORS origin normalization and allowlist helpers.
 *
 * Configured origins are compared as scheme + host + port (new URL(...).origin),
 * which strips trailing slashes and paths. Only http/https origins are accepted.
 * Local development origins on `http://localhost:<any-port>` (and 127.0.0.1)
 * are always permitted; production origins come from env/defaults.
 */

/** Production frontend origin allowed by default for this deployment. */
export const DEFAULT_CORS_ORIGINS = Object.freeze(['https://tokenpilot1.netlify.app']);

/** @type {RegExp} */
const LOCAL_DEV_ORIGIN_PATTERN = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i;

/**
 * Normalize one origin value. Returns '' when the value is missing or not an
 * http/https URL. Trailing slashes and paths are removed via URL.origin.
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeOrigin(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
  if (!parsed.hostname) return '';
  return parsed.origin;
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isHttpOrigin(value) {
  return normalizeOrigin(value) !== '';
}

/**
 * Parse comma-separated origin strings/list values into a deduplicated,
 * normalized allowlist. Default origins are prepended so the configured
 * production frontend remains allowed unless explicitly not desired.
 * @param {Array<string|undefined|null>} values
 * @param {{ defaults?: readonly string[] }} [options]
 * @returns {string[]}
 */
export function parseCorsOrigins(values = [], { defaults = DEFAULT_CORS_ORIGINS } = {}) {
  const origins = new Set();
  /** @type {string[]} */
  const rawParts = [];
  for (const value of [...defaults, ...values]) {
    if (typeof value !== 'string') continue;
    rawParts.push(...value.split(','));
  }
  for (const part of rawParts) {
    const normalized = normalizeOrigin(part);
    if (normalized) origins.add(normalized);
  }
  return Array.from(origins);
}

/**
 * @param {unknown} origin
 * @returns {boolean}
 */
export function isLocalDevOrigin(origin) {
  const normalized = normalizeOrigin(origin);
  return normalized !== '' && LOCAL_DEV_ORIGIN_PATTERN.test(normalized);
}

/**
 * Decide whether a request Origin header may receive CORS headers.
 * Requests without an Origin header (curl, server-to-server, same-origin GET)
 * are allowed; unknown browser origins are denied without throwing.
 * @param {unknown} origin
 * @param {readonly string[]} [allowedOrigins]
 * @param {{ allowLocalDev?: boolean }} [options]
 * @returns {boolean}
 */
export function isOriginAllowed(origin, allowedOrigins = [], { allowLocalDev = true } = {}) {
  if (origin === undefined || origin === null || origin === '') return true;
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  if (allowLocalDev && isLocalDevOrigin(normalized)) return true;
  return allowedOrigins.some((allowed) => normalizeOrigin(allowed) === normalized);
}
