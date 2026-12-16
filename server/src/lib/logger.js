/**
 * Minimal structured logger. Logs JSON lines with no request bodies, no
 * secrets, no IP addresses and no email content.
 */

const runLevel = process.env.NODE_ENV === 'production' ? 'info' : 'debug';
const LEVELS = /** @type {const} */ (['debug', 'info', 'warn', 'error']);

/**
 * @param {'debug'|'info'|'warn'|'error'} level
 * @param {string} event
 * @param {Record<string, unknown>} [fields]
 */
function log(level, event, fields = {}) {
  if (LEVELS.indexOf(level) < LEVELS.indexOf(runLevel)) return;
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...fields,
  });
  if (level === 'error' || level === 'warn') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  /** @param {string} event @param {Record<string, unknown>} [fields] */
  debug: (event, fields) => log('debug', event, fields),
  /** @param {string} event @param {Record<string, unknown>} [fields] */
  info: (event, fields) => log('info', event, fields),
  /** @param {string} event @param {Record<string, unknown>} [fields] */
  warn: (event, fields) => log('warn', event, fields),
  /** @param {string} event @param {Record<string, unknown>} [fields] */
  error: (event, fields) => log('error', event, fields),
};
