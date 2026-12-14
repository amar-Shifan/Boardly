import { createApp } from './app.js';
import { createContainer } from './container.js';
import { connectDb, disconnectDb } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';

async function main(): Promise<void> {
  await connectDb(); // fail fast: don't accept requests without a database

  // Build every repository, service and controller, then give the API routes to the app
  const container = createContainer();
  const server = createApp(container.apiRouter).listen(env.PORT, () => {
    logger.info(`Boardly API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  // Ctrl+C or a platform stop: finish open requests, then close the DB connection.
  const shutdown = (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    server.close(() => {
      void disconnectDb().then(() => process.exit(0));
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err: unknown) => {
  logger.error('Failed to start server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
