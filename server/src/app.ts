import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type Router } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { ok } from './shared/http/response.js';
import { errorHandler } from './shared/middleware/error-handler.js';
import { notFound } from './shared/middleware/not-found.js';
import { requestId } from './shared/middleware/request-id.js';
import { requestLogger } from './shared/middleware/request-logger.js';

/**
 * Builds the Express app without starting it, so tests can call it with Supertest.
 * `apiRouter` holds the module routes (from container.ts later; a test router in tests).
 */
export function createApp(apiRouter?: Router): Express {
  const app = express();

  // Order matters: see "Middleware order" in docs/specs/01-architecture.md.
  app.use(requestId); // first, so every log line and error has an id
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(requestLogger);

  app.get('/api/v1/health', (_req, res) => {
    ok(res, { status: 'ok', uptime: process.uptime() });
  });

  if (apiRouter) app.use('/api/v1', apiRouter);

  app.use(notFound); // nothing matched
  app.use(errorHandler); // must be last

  return app;
}
