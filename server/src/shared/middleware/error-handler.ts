import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';
import { VALIDATION_MESSAGE, zodIssuesToFields } from './validate.js';

interface ErrorBody {
  code: ErrorCode;
  message: string;
  fields?: Record<string, string>;
  retryAfter?: number;
}

function send(res: Response, req: Request, status: number, error: ErrorBody): void {
  res.status(status).json({ success: false, error: { ...error, requestId: req.id } });
}

// express.json() marks a broken JSON body with this type.
function isJsonParseError(err: unknown): boolean {
  return (
    typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.parse.failed'
  );
}

// Express recognises an error handler by its 4 parameters, so `_next` must stay.
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    // The standard header for "try again in N seconds"; the body field is easier for the client to read.
    if (err.retryAfter !== undefined) res.setHeader('Retry-After', String(err.retryAfter));
    return send(res, req, err.status, {
      code: err.code,
      message: err.message,
      fields: err.fields,
      retryAfter: err.retryAfter,
    });
  }

  if (err instanceof ZodError) {
    return send(res, req, 400, {
      code: ErrorCode.VALIDATION_ERROR,
      message: VALIDATION_MESSAGE,
      fields: zodIssuesToFields(err.issues),
    });
  }

  if (isJsonParseError(err)) {
    return send(res, req, 400, {
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Request body is not valid JSON',
    });
  }

  // Unexpected: a bug or an outage. Log the details; hide them from clients in production.
  const error = err instanceof Error ? err : new Error(String(err));
  logger.error(error.message, {
    requestId: req.id,
    method: req.method,
    path: req.path,
    stack: error.stack,
  });

  send(res, req, 500, {
    code: ErrorCode.INTERNAL_ERROR,
    message: env.NODE_ENV === 'production' ? 'Something went wrong' : error.message,
  });
}
