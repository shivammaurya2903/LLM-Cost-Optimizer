import app from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';

const server = app.listen(env.PORT, env.HOST, () => {
  logger.info('server_started', {
    host: env.HOST,
    port: env.PORT,
    environment: env.NODE_ENV,
  });
});

/**
 * Graceful shutdown: stop accepting connections, then release the Prisma pool.
 * @param {string} signal
 */
function shutdown(signal) {
  logger.info('shutdown_started', { signal });
  server.close(() => {
    prisma
      .$disconnect()
      .catch((error) => {
        logger.error('prisma_disconnect_failed', {
          message: error instanceof Error ? error.message : String(error),
        });
      })
      .finally(() => process.exit(0));
  });
  // Do not hang forever on stuck sockets.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
