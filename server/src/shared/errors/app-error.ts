import type { ErrorCode } from './error-codes.js';

/** An expected failure. The error handler turns it into `{ success: false, error: {...} }`. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
