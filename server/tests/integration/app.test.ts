import { Router } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { AppError } from '../../src/shared/errors/app-error.js';
import { ErrorCode } from '../../src/shared/errors/error-codes.js';

const REQUEST_ID = /^BRD-[A-Z]{6}$/;

// Routes that fail on purpose, mounted under /api/v1 like real module routers.
function boomRouter(): Router {
  const router = Router();
  router.get('/boom/app-error', () => {
    throw new AppError(409, ErrorCode.CONFLICT, 'Email already registered', {
      email: 'Email already registered',
    });
  });
  router.get('/boom/unknown', () => {
    throw new Error('db exploded');
  });
  router.get('/boom/retry-later', () => {
    throw new AppError(429, ErrorCode.RATE_LIMITED, 'Wait a bit', undefined, { retryAfter: 42 });
  });
  return router;
}

describe('GET /api/v1/health', () => {
  it('returns 200 with status ok and uptime', async () => {
    const res = await request(createApp()).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ok', uptime: expect.any(Number) } });
    expect(res.headers['x-request-id']).toMatch(REQUEST_ID);
  });
});

describe('unknown route', () => {
  it('returns 404 NOT_FOUND in the error shape', async () => {
    const res = await request(createApp()).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route GET /api/v1/does-not-exist not found',
        requestId: expect.stringMatching(REQUEST_ID),
      },
    });
    // The id in the body is the same one sent in the header, so users can quote it to support.
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });
});

describe('error handler', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it('turns a thrown AppError into its status and error shape', async () => {
    const res = await request(createApp(boomRouter())).get('/api/v1/boom/app-error');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'Email already registered',
        fields: { email: 'Email already registered' },
        requestId: expect.stringMatching(REQUEST_ID),
      },
    });
  });

  it('sends retryAfter as the Retry-After header and in the error body', async () => {
    const res = await request(createApp(boomRouter())).get('/api/v1/boom/retry-later');

    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBe('42');
    expect(res.body.error).toMatchObject({ code: 'RATE_LIMITED', retryAfter: 42 });
  });

  it('turns an unknown error into 500 INTERNAL_ERROR with the message outside production', async () => {
    const res = await request(createApp(boomRouter())).get('/api/v1/boom/unknown');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(res.body.error.message).toBe('db exploded');
  });

  it('hides the message of an unknown error in production, but logs it', async () => {
    // env.ts reads NODE_ENV once when imported, so load fresh copies of the modules.
    vi.stubEnv('NODE_ENV', 'production');
    // env.ts refuses the console email transport in production.
    vi.stubEnv('EMAIL_TRANSPORT', 'smtp');
    vi.stubEnv('SMTP_HOST', 'smtp.example.com');
    vi.stubEnv('SMTP_USER', 'user');
    vi.stubEnv('SMTP_PASS', 'pass');
    vi.resetModules();
    const { createApp: createProdApp } = await import('../../src/app.js');
    const { logger } = await import('../../src/config/logger.js');
    const logError = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    vi.spyOn(logger, 'info').mockImplementation(() => logger); // keep test output quiet

    const res = await request(createProdApp(boomRouter())).get('/api/v1/boom/unknown');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong',
        requestId: expect.stringMatching(REQUEST_ID),
      },
    });
    expect(JSON.stringify(res.body)).not.toContain('db exploded');
    expect(logError).toHaveBeenCalledWith(
      'db exploded',
      expect.objectContaining({ requestId: res.body.error.requestId }),
    );
  });
});
