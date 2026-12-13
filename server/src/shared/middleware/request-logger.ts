import type { NextFunction, Request, Response } from 'express';
import { logger } from '../../config/logger.js';

// Logs one line per request when the response is sent.
// Path only (no query string, headers or cookies) so tokens never end up in logs.
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = performance.now();
  res.on('finish', () => {
    const ms = Math.round(performance.now() - start);
    logger.info(`${req.method} ${req.path} ${res.statusCode} ${ms}ms`, { requestId: req.id });
  });
  next();
}
