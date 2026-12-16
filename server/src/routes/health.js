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
