/**
 * Builds a MySQL connection URL from the DB_* variables used by this project's
 * local setup. Prisma CLI commands only understand DATABASE_URL, so both the
 * app config and the CLI wrapper share this single implementation.
 *
 * Never logs or returns credentials unless the caller explicitly prints the URL.
 * @param {Record<string, string|undefined>} [source]
 * @returns {string|undefined}
 */
export function buildDatabaseUrlFromParts(source = process.env) {
  const host = source.DB_HOST;
  const user = source.DB_USER;
  const password = source.DB_PASSWORD;
  const name = source.DB_NAME;
  const port = source.DB_PORT || '3306';
  if (!host || !user || !name) return undefined;
  const encodedUser = encodeURIComponent(user);
  const encodedPassword = encodeURIComponent(password ?? '');
  const encodedName = encodeURIComponent(name);
  return `mysql://${encodedUser}:${encodedPassword}@${host}:${port}/${encodedName}`;
}

/**
 * Resolves the database URL from DATABASE_URL or the DB_* fallbacks and assigns
 * it to the given environment object (normally process.env).
 * @param {Record<string, string|undefined>} [environment]
 * @returns {string|undefined}
 */
export function ensureDatabaseUrl(environment = process.env) {
  if (environment.DATABASE_URL) return environment.DATABASE_URL;
  const built = buildDatabaseUrlFromParts(environment);
  if (built) environment.DATABASE_URL = built;
  return built;
}
