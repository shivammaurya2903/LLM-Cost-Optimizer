/**
 * PostgreSQL connection URL helpers shared by app config, seed script, and tests.
 *
 * Connection setup:
 *   - `DATABASE_URL` is a single PostgreSQL URL (Render Internal or External URL,
 *     or local PostgreSQL).
 *   - Localhost and Render internal short hostnames (`dpg-xxxxx-a`) connect
 *     without forcing TLS when the URL has no SSL parameter.
 *   - Explicit SSL parameters (`sslmode=require`, `sslmode=no-verify`, `ssl=true`,
 *     etc.) enable TLS. Production external hosts (including `*.render.com` with
 *     a region suffix) enable TLS automatically.
 *   - Certificate verification stays enabled by default. Render-managed
 *     PostgreSQL certificates are not always in Node's trust store; if an SSL
 *     connection to Render requires accepting its managed/self-signed cert,
 *     explicitly opt out with `PGSSL_REJECT_UNAUTHORIZED=false` (or supply a CA
 *     via `sslrootcert`/`NODE_EXTRA_CA_CERTS`). Internal URLs without SSL
 *     parameters connect without TLS.
 *
 * Never log a URL or credentials from this module.
 */

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const RENDER_INTERNAL_HOST = /^dpg-[a-z0-9-]+$/i;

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
 * @param {string} hostname
 * @returns {boolean}
 */
function isLocalHost(hostname) {
  const host = hostname.toLowerCase();
  return (
    LOCAL_HOSTNAMES.has(host) ||
    host.endsWith('.localhost') ||
    host.endsWith('.local')
  );
}

/**
 * Decides whether the pg Pool should use TLS for this URL.
 * Explicit URL parameters always win; otherwise production external hosts use
 * TLS while local dev and Render internal short hostnames stay non-TLS.
 * @param {URL} parsed
 * @param {{ production?: boolean }} [options]
 * @returns {boolean}
 */
export function shouldEnablePgSsl(parsed, { production = false } = {}) {
  const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
  const sslFlag = (parsed.searchParams.get('ssl') || '').toLowerCase();

  if (sslMode === 'disable' || sslFlag === 'false' || sslFlag === '0') return false;
  if (
    sslMode === 'require' ||
    sslMode === 'no-verify' ||
    sslMode === 'prefer' ||
    sslMode === 'allow' ||
    sslMode === 'verify-ca' ||
    sslMode === 'verify-full' ||
    sslFlag === 'true' ||
    sslFlag === '1' ||
    sslFlag === 'require'
  ) {
    return true;
  }

  const host = parsed.hostname.toLowerCase();
  if (isLocalHost(host)) return false;
  // Render internal DB hostnames are short `dpg-<id>-a` names with no domain.
  if (RENDER_INTERNAL_HOST.test(host)) return false;
  // External hosts (including `dpg-...-<region>.render.com`) use TLS in production.
  return production && host.includes('.');
}

/**
 * Resolves whether TLS certificate verification is enforced. Secure by
 * default; operators connecting to Render's managed/self-signed certificate can
 * explicitly set PGSSL_REJECT_UNAUTHORIZED=false (or provide a trusted CA).
 * @param {Record<string, string|undefined>} [environment]
 * @returns {boolean}
 */
export function shouldRejectUnauthorized(environment = process.env) {
  return String(environment.PGSSL_REJECT_UNAUTHORIZED ?? '').toLowerCase() !== 'false';
}

/**
 * Builds the node-postgres Pool configuration for the Prisma driver adapter.
 * SSL query parameters are removed from the connection string and expressed as
 * an explicit `ssl` option. Local/internal URLs without SSL parameters remain
 * non-TLS.
 * @param {unknown} url
 * @param {{
 *   production?: boolean,
 *   environment?: Record<string, string|undefined>,
 *   rejectUnauthorized?: boolean,
 * }} [options]
 * @returns {{ connectionString: string, ssl?: { rejectUnauthorized: boolean } }}
 */
export function toPgPoolConfig(
  url,
  { production = false, environment = process.env, rejectUnauthorized } = {},
) {
  const validated = assertPostgresUrl(url);
  const parsed = new URL(validated);
  const useSsl = shouldEnablePgSsl(parsed, { production });

  parsed.searchParams.delete('ssl');
  parsed.searchParams.delete('sslmode');

  /** @type {{ connectionString: string, ssl?: { rejectUnauthorized: boolean } }} */
  const config = { connectionString: parsed.toString() };
  if (useSsl) {
    const verifyCertificates =
      typeof rejectUnauthorized === 'boolean'
        ? rejectUnauthorized
        : shouldRejectUnauthorized(environment);
    config.ssl = { rejectUnauthorized: verifyCertificates };
  }
  return config;
}
