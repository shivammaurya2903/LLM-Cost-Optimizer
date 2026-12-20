import { prisma } from '../lib/prisma.js';

/** Default readiness probe timeout; keeps orchestrator checks responsive. */
export const READINESS_TIMEOUT_MS = 2_000;

/**
 * @param {() => Promise<unknown>} ping
 * @param {number} timeoutMs
 * @returns {Promise<unknown>}
 */
function withTimeout(ping, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('Readiness check timed out.'));
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();

    Promise.resolve()
      .then(ping)
      .then(
        (value) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(value);
        },
        (error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(error);
        },
      );
  });
}

/**
 * Liveness endpoint. Deliberately does not touch the database so it can be used
 * by hosting health checks during cold starts.
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @returns {void}
 */
export function health(_req, res) {
  res.status(200).json({
    status: 'ok',
    service: 'tokenpilot-api',
    uptimeSeconds: Math.round(process.uptime()),
  });
}

/**
 * Readiness handler. Verifies the database with a bounded timeout and returns
 * 503 with no internal error details when unavailable. Dependencies injectable
 * for tests.
 * @param {{
 *   ping?: () => Promise<unknown>,
 *   timeoutMs?: number,
 * }} [options]
 * @returns {import('express').RequestHandler}
 */
export function createReadinessHandler({
  ping = () => prisma.$queryRaw`SELECT 1`,
  timeoutMs = READINESS_TIMEOUT_MS,
} = {}) {
  return async function readinessHandler(_req, res) {
    const startedAt = Date.now();
    try {
      await withTimeout(ping, timeoutMs);
      res.status(200).json({
        status: 'ready',
        service: 'tokenpilot-api',
        database: 'ok',
        latencyMs: Math.round(Date.now() - startedAt),
      });
    } catch {
      res.status(503).json({
        status: 'not_ready',
        service: 'tokenpilot-api',
        database: 'unavailable',
      });
    }
  };
}

/** Default readiness handler bound to Prisma. */
export const readiness = createReadinessHandler();
