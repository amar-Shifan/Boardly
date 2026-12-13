import type { Request } from 'express';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

// Reached only when no route matched. Throwing hands the error to the error handler.
export function notFound(req: Request): never {
  throw new AppError(404, ErrorCode.NOT_FOUND, `Route ${req.method} ${req.path} not found`);
}
