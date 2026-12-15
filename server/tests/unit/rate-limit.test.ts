import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../../src/shared/middleware/error-handler.js';
import { createRateLimiters } from '../../src/shared/middleware/rate-limit.js';
import { requestId } from '../../src/shared/middleware/request-id.js';

// Fresh limiters (and counters) per app.
function buildApp(): express.Express {
  const limiters = createRateLimiters();
  const app = express();
  app.use(requestId);
  app.use(express.json());
  app.post('/register', limiters.register, (_req, res) => {
    res.status(201).json({ ok: true });
  });
  app.post('/login', limiters.login, (req, res) => {
    res.status(req.body.password === 'right' ? 200 : 401).json({});
  });
  app.use(errorHandler);
  return app;
}

describe('register limiter', () => {
  it('allows 5 requests, then answers 429 RATE_LIMITED in the standard shape', async () => {
    const app = buildApp();
    for (let i = 0; i < 5; i++) {
      expect((await request(app).post('/register')).status).toBe(201);
    }

    const res = await request(app).post('/register');

    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests, please try again later',
        retryAfter: expect.any(Number),
        requestId: expect.stringMatching(/^BRD-[A-Z]{6}$/),
      },
    });
    // About an hour left in the register window
    expect(res.body.error.retryAfter).toBeGreaterThan(3500);
    expect(res.body.error.retryAfter).toBeLessThanOrEqual(3600);
    expect(res.headers['retry-after']).toBe(String(res.body.error.retryAfter));
  });
});

describe('login limiter', () => {
  const login = (app: express.Express, email: string, password: string) =>
    request(app).post('/login').send({ email, password });

  it('does not count successful logins', async () => {
    const app = buildApp();
    for (let i = 0; i < 8; i++) {
      expect((await login(app, 'a@b.co', 'right')).status).toBe(200);
    }
  });

  it('blocks after 5 failed attempts for the same email, even with the right password', async () => {
    const app = buildApp();
    for (let i = 0; i < 5; i++) {
      expect((await login(app, 'a@b.co', 'wrong')).status).toBe(401);
    }

    expect((await login(app, 'A@B.co', 'right')).status).toBe(429); // same email, other case
    expect((await login(app, 'other@b.co', 'right')).status).toBe(200); // other account is fine
  });
});
