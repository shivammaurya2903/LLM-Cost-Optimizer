/**
 * PostgreSQL connection URL helpers shared by app config, seed script, and tests.
 *
 * The app reads a single `DATABASE_URL` (Render's managed PostgreSQL default).
 * Production/Render connections enable TLS via `sslmode=require` (keeping
 * certificate verification enabled); local development URLs without an SSL
 * parameter continue to work without TLS.
 *
 * Never log a URL or credentials from this module.
 */

const DISABLING_SSL_MODES = new Set(['disable', 'prefer', 'allow']);

/**
 * Validates and trims a PostgreSQL connection URL.
 * @param {unknown} value
 * @param {string} [label]
 * @returns {string}
 */
export function assertPostgresUrl(value, label = 'DATABASE_URL') {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) {
    throw new Error(`${label} is required (set a PostgreSQL connection URL).`);
  }

  let parsed;
  try {
    parsed = new URL(text);
  } catch {
    throw new Error(`${label} must be a valid PostgreSQL connection URL.`);
  }

  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new Error(
      `${label} must use the postgresql:// (or postgres://) scheme; MySQL URLs are not supported.`,
    );
  }
  if (!parsed.hostname) {
    throw new Error(`${label} must include a PostgreSQL host.`);
  }
  return text;
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isPostgresUrl(value) {
  try {
    assertPostgresUrl(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * True when the process is running in production or on Render (Render sets
 * RENDER=true in its runtime/build environments).
 * @param {Record<string, string|undefined>} [environment]
 * @returns {boolean}
 */
export function shouldUseDatabaseSsl(environment = process.env) {
  return environment.NODE_ENV === 'production' || environment.RENDER === 'true';
}

/**
 * Returns a PostgreSQL URL with TLS enabled when requested. When SSL is
 * required (production/Render), any weaker/disabled mode is replaced with
 * `sslmode=require`; an existing `require`/`verify-ca`/`verify-full` mode is
 * preserved. Local development URLs pass through unchanged.
 * @param {unknown} url
 * @param {{ requireSsl?: boolean }} [options]
 * @returns {string}
 */
export function withProductionSsl(url, { requireSsl = false } = {}) {
  const validated = assertPostgresUrl(url);
  if (!requireSsl) return validated;

  const parsed = new URL(validated);
  const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
  if (sslMode && !DISABLING_SSL_MODES.has(sslMode)) return validated;

  // Avoid conflicting ssl query parameters before adding the explicit mode.
  parsed.searchParams.delete('ssl');
  parsed.searchParams.delete('sslmode');
  parsed.searchParams.set('sslmode', 'require');
  return parsed.toString();
}

/**
 * Builds the node-postgres Pool configuration for the Prisma driver adapter.
 * In production/Render the connection string gets `sslmode=require` (TLS with
 * certificate verification); local development stays non-TLS unless its URL
 * already asks for SSL. A custom CA can be provided with `sslrootcert=` in the
 * URL or `NODE_EXTRA_CA_CERTS` if the managed provider uses a private CA.
 * @param {unknown} url
 * @param {{ production?: boolean }} [options]
 * @returns {{ connectionString: string }}
 */
export function toPgPoolConfig(url, { production = false } = {}) {
  return { connectionString: withProductionSsl(url, { requireSsl: production }) };
}
