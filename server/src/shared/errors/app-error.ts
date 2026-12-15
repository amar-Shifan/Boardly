import type { ErrorCode } from './error-codes.js';

export interface AppErrorExtra {
  /** Seconds until the client may try again (429). Sent as the Retry-After header and in the body. */
  retryAfter?: number;
}

/** An expected failure. The error handler turns it into `{ success: false, error: {...} }`. */
export class AppError extends Error {
  public readonly retryAfter?: number;

  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly fields?: Record<string, string>,
    extra: AppErrorExtra = {},
  ) {
    super(message);
    this.name = 'AppError';
    this.retryAfter = extra.retryAfter;
  }
}
