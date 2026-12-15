import type { Express } from 'express';
import request, { type Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { createContainer } from '../../src/container.js';
import { FakeEmailService } from '../fakes/fake-email.service.js';
import { clearDb, startMongo, stopMongo } from './setup/mongo.js';

const DAY_S = 24 * 60 * 60;
const PASSWORD = 'Strong#Pass1';

let app: Express;
let fakeEmail: FakeEmailService;

beforeAll(startMongo);
afterAll(stopMongo);

// A fresh app per test: empty outbox, empty database, fresh rate-limit counters.
beforeEach(async () => {
  await clearDb();
  fakeEmail = new FakeEmailService();
  app = createApp(createContainer({ emailService: fakeEmail }).apiRouter);
});

// ---------- helpers ----------

function register(overrides: Record<string, unknown> = {}) {
  return request(app)
    .post('/api/v1/auth/register')
    .send({
      name: 'Anjali Menon',
      email: 'anjali@gmail.com',
      password: PASSWORD,
      role: 'student',
      acceptTerms: true,
      ...overrides,
    });
}

/** Registers, reads the code from the fake outbox and verifies. Returns the verify response. */
async function registerAndVerify(email = 'anjali@gmail.com'): Promise<Response> {
  expect((await register({ email })).status).toBe(201);
  const code = fakeEmail.lastCodeFor(email);
  return request(app).post('/api/v1/auth/verify-email').send({ email, code });
}

function login(body: Record<string, unknown>) {
  return request(app).post('/api/v1/auth/login').send(body);
}

/** The full `rt=...; Max-Age=...; Path=...` line from Set-Cookie, or undefined. */
function getRtCookie(res: Response): string | undefined {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.find((cookie) => cookie.startsWith('rt='));
}

/** Just `rt=<value>`, the way a browser sends it back. */
function cookiePair(setCookie: string): string {
  return setCookie.split(';')[0];
}

/** Parses "a=1; Path=/x; HttpOnly" into { a: '1', path: '/x', httponly: true }. */
function cookieAttributes(setCookie: string): Record<string, string | true> {
  const attributes: Record<string, string | true> = {};
  for (const part of setCookie.split(';').slice(1)) {
    const [key, ...rest] = part.trim().split('=');
    attributes[key.toLowerCase()] = rest.length > 0 ? rest.join('=') : true;
  }
  return attributes;
}

function refresh(cookie: string) {
  return request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
}

// ---------- tests ----------

describe('full auth flow', () => {
  it('register → verify → me → refresh → reuse detection → logout', async () => {
    // 1. Register: unverified, and a 6-digit code was "emailed"
    const registered = await register();
    expect(registered.status).toBe(201);
    expect(registered.body.data.user).toMatchObject({
      email: 'anjali@gmail.com',
      isEmailVerified: false,
    });
    const code = fakeEmail.lastCodeFor('anjali@gmail.com');
    expect(code).toMatch(/^\d{6}$/);

    // 2. Verify: access token in the body, refresh token only in a locked-down cookie
    const verified = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ email: 'anjali@gmail.com', code });
    expect(verified.status).toBe(200);
    expect(verified.body.data).toEqual({
      accessToken: expect.any(String),
      user: expect.objectContaining({ email: 'anjali@gmail.com', isEmailVerified: true }),
    });
    expect(JSON.stringify(verified.body)).not.toContain('refreshToken');

    const firstCookie = getRtCookie(verified)!;
    const attributes = cookieAttributes(firstCookie);
    expect(attributes.httponly).toBe(true);
    expect(attributes.samesite).toBe('Strict');
    expect(attributes.path).toBe('/api/v1/auth');
    expect(Number(attributes['max-age'])).toBeGreaterThan(DAY_S - 5);
    expect(Number(attributes['max-age'])).toBeLessThanOrEqual(DAY_S);

    // 3. /me with the access token
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${verified.body.data.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user).toMatchObject({ email: 'anjali@gmail.com', role: 'student' });
    expect(me.body.data.user).not.toHaveProperty('passwordHash');

    // 4. Refresh with the cookie: a new access token and a new, different cookie
    const refreshed = await refresh(cookiePair(firstCookie));
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.accessToken).toEqual(expect.any(String));
    const secondCookie = getRtCookie(refreshed)!;
    expect(cookiePair(secondCookie)).not.toBe(cookiePair(firstCookie));

    // 5. The OLD cookie again = reuse: 401, and the whole session (family) is ended,
    //    so the NEW cookie stops working too
    const reused = await refresh(cookiePair(firstCookie));
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('UNAUTHORIZED');
    expect((await refresh(cookiePair(secondCookie))).status).toBe(401);

    // 6. Log in again, then log out: the cookie is cleared (expired, same path)
    const loggedIn = await login({ email: 'anjali@gmail.com', password: PASSWORD });
    expect(loggedIn.status).toBe(200);
    const loginCookie = cookiePair(getRtCookie(loggedIn)!);

    const loggedOut = await request(app).post('/api/v1/auth/logout').set('Cookie', loginCookie);
    expect(loggedOut.status).toBe(200);
    expect(loggedOut.body.data).toEqual({ message: 'Logged out' });
    const cleared = getRtCookie(loggedOut)!;
    expect(cookiePair(cleared)).toBe('rt=');
    expect(cookieAttributes(cleared).path).toBe('/api/v1/auth');
    expect(new Date(cookieAttributes(cleared).expires as string).getTime()).toBeLessThan(
      Date.now(),
    );

    // 7. That session is over: refresh fails
    expect((await refresh(loginCookie)).status).toBe(401);
  });

  it('clears the cookie when a refresh fails', async () => {
    const res = await refresh('rt=not-a-real-token');

    expect(res.status).toBe(401);
    expect(cookiePair(getRtCookie(res)!)).toBe('rt=');
  });
});

describe('POST /auth/register', () => {
  it('returns 400 VALIDATION_ERROR with a message per field', async () => {
    const res = await register({ email: 'not-an-email', password: 'short', acceptTerms: false });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Please fix the highlighted fields',
      fields: {
        email: expect.any(String),
        password: expect.any(String),
        acceptTerms: 'You must accept the terms',
      },
    });
  });

  it('returns 409 CONFLICT for an email that is already registered (any case)', async () => {
    await register();

    const res = await register({ email: 'ANJALI@Gmail.com' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
      message: 'An account with this email already exists',
    });
  });
});

describe('POST /auth/login', () => {
  it('returns 401 for a wrong password', async () => {
    await registerAndVerify();

    const res = await login({ email: 'anjali@gmail.com', password: 'Wrong#Pass1' });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHORIZED',
      message: 'Invalid email or password',
    });
    expect(getRtCookie(res)).toBeUndefined();
  });

  it('returns 403 EMAIL_NOT_VERIFIED before the email is verified', async () => {
    await register();

    const res = await login({ email: 'anjali@gmail.com', password: PASSWORD });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('gives a 30-day cookie with rememberMe', async () => {
    await registerAndVerify();

    const res = await login({ email: 'anjali@gmail.com', password: PASSWORD, rememberMe: true });

    expect(res.status).toBe(200);
    const maxAge = Number(cookieAttributes(getRtCookie(res)!)['max-age']);
    expect(maxAge).toBeGreaterThan(30 * DAY_S - 5);
    expect(maxAge).toBeLessThanOrEqual(30 * DAY_S);
  });
});

describe('GET /auth/me', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/v1/auth/me');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
        requestId: expect.stringMatching(/^BRD-[A-Z]{6}$/),
      },
    });
  });
});

describe('rate limits and cooldowns', () => {
  it('answers the 6th register from the same IP with 429 RATE_LIMITED', async () => {
    for (let i = 1; i <= 5; i++) {
      expect((await register({ email: `user${i}@gmail.com` })).status).toBe(201);
    }

    const res = await register({ email: 'user6@gmail.com' });

    expect(res.status).toBe(429);
    expect(res.body.error).toMatchObject({
      code: 'RATE_LIMITED',
      retryAfter: expect.any(Number),
    });
    expect(res.headers['retry-after']).toBe(String(res.body.error.retryAfter));
  });

  it('refuses resend-otp within 60 seconds, with retryAfter', async () => {
    await register();

    const res = await request(app)
      .post('/api/v1/auth/resend-otp')
      .send({ email: 'anjali@gmail.com' });

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(res.body.error.retryAfter).toBeGreaterThan(0);
    expect(res.body.error.retryAfter).toBeLessThanOrEqual(60);
    expect(res.headers['retry-after']).toBe(String(res.body.error.retryAfter));
  });
});

describe('forgot and reset password', () => {
  const NEW_PASSWORD = 'New#Password9';
  const forgotMessage = "If an account exists, we've emailed a reset link";

  const forgot = (email: string) =>
    request(app).post('/api/v1/auth/forgot-password').send({ email });
  const reset = (token: string, password: string) =>
    request(app).post('/api/v1/auth/reset-password').send({ token, password });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('forgot → link → reset: new password works, old sessions and tokens do not', async () => {
    // A logged-in user with an access token and a refresh cookie
    const verified = await registerAndVerify();
    const oldAccessToken: string = verified.body.data.accessToken;
    const oldCookie = cookiePair(getRtCookie(verified)!);

    // 1. Ask for a link; read the token from the "emailed" URL
    const forgotRes = await forgot('anjali@gmail.com');
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.data).toEqual({ message: forgotMessage });
    const resetUrl = fakeEmail.lastResetUrlFor('anjali@gmail.com')!;
    expect(resetUrl).toMatch(/^http:\/\/localhost:5173\/reset-password\?token=/);
    const token = new URL(resetUrl).searchParams.get('token')!;

    // authenticate compares whole seconds, so a token from the same second as the reset is
    // still accepted on purpose. Move the clock 2 s ahead so the old token is clearly older.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 2000);

    // 2. Reset
    const resetRes = await reset(token, NEW_PASSWORD);
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data).toEqual({ message: 'Password updated. Please log in.' });

    // 3. New password logs in, the old one doesn't
    expect((await login({ email: 'anjali@gmail.com', password: NEW_PASSWORD })).status).toBe(200);
    expect((await login({ email: 'anjali@gmail.com', password: PASSWORD })).status).toBe(401);

    // 4. Every old session is over: the refresh cookie and the access token are refused
    expect((await refresh(oldCookie)).status).toBe(401);
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldAccessToken}`);
    expect(me.status).toBe(401);
    expect(me.body.error.message).toBe('Password was changed, please log in again');

    // 5. The link works only once
    const again = await reset(token, 'Other#Pass99');
    expect(again.status).toBe(400);
    expect(again.body.error).toMatchObject({
      code: 'OTP_INVALID',
      message: 'This reset link is invalid or has expired',
    });
  });

  it('answers the same for an unknown email and sends nothing', async () => {
    const res = await forgot('nobody@gmail.com');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ message: forgotMessage });
    expect(fakeEmail.outbox).toHaveLength(0);
  });

  it('validates the new password', async () => {
    const res = await reset('some-token', 'weak');

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: { password: expect.any(String) },
    });
  });

  it('answers the 4th forgot-password request from the same IP with 429', async () => {
    for (let i = 0; i < 3; i++) {
      expect((await forgot(`user${i}@gmail.com`)).status).toBe(200);
    }

    const res = await forgot('user4@gmail.com');

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
