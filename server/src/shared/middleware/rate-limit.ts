import type { NextFunction, Request } from 'express';
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// Hand the 429 to our error handler, so it has the standard error shape, a requestId and
// retryAfter, like every other 429 (e.g. the resend-otp cooldown).
function rejectWithStandardError(req: Request, _res: unknown, next: NextFunction): void {
  const resetTime = req.rateLimit?.resetTime;
  const retryAfter = resetTime
    ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
    : undefined;
  next(
    new AppError(
      429,
      ErrorCode.RATE_LIMITED,
      'Too many requests, please try again later',
      undefined,
      { retryAfter },
    ),
  );
}

function limiter(options: Partial<Options>) {
  return rateLimit({
    standardHeaders: 'draft-8', // RateLimit + RateLimit-Policy headers; Retry-After on 429
    legacyHeaders: false, // no old X-RateLimit-* headers
    handler: rejectWithStandardError,
    ...options,
  });
}

// IP + email: one attacker can't lock out every account, and one account can't be guessed from many tabs.
// ipKeyGenerator groups IPv6 addresses by network; otherwise each of the millions of addresses
// a single IPv6 user owns would get its own counter.
function ipAndEmailKey(req: Request): string {
  const body: unknown = req.body;
  const email =
    typeof body === 'object' && body !== null && 'email' in body && typeof body.email === 'string'
      ? body.email.trim().toLowerCase()
      : '';
  return `${ipKeyGenerator(req.ip ?? '')}:${email}`;
}

/**
 * A function, not module-level constants, so every app (and every test) gets fresh counters.
 * Memory store for now: counts reset on restart and aren't shared between server instances (Redis later).
 */
export function createRateLimiters() {
  return {
    register: limiter({ windowMs: HOUR, limit: 5 }),
    // Only failed logins count: a user who logs in successfully isn't slowed down.
    login: limiter({
      windowMs: 15 * MINUTE,
      limit: 5,
      skipSuccessfulRequests: true,
      keyGenerator: ipAndEmailKey,
    }),
    otp: limiter({ windowMs: 15 * MINUTE, limit: 10 }),
    forgot: limiter({ windowMs: HOUR, limit: 3 }),
  };
}

export type RateLimiters = ReturnType<typeof createRateLimiters>;
