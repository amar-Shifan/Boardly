import express from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TokenService } from '../../src/modules/auth/token.service.js';
import type { User, UserRole } from '../../src/modules/users/user.types.js';
import { createAuthenticate } from '../../src/shared/middleware/authenticate.js';
import { errorHandler } from '../../src/shared/middleware/error-handler.js';
import { requestId } from '../../src/shared/middleware/request-id.js';
import { requireRole } from '../../src/shared/middleware/require-role.js';
import { InMemoryUserRepository } from '../fakes/in-memory-user.repository.js';

const tokens = new TokenService({
  accessSecret: 'unit-test-access-secret-32-characters!!',
  accessExpiresIn: '15m',
  isProduction: false,
});

let users: InMemoryUserRepository;
let app: express.Express;

// A tiny app with just the middleware under test.
function buildApp(): express.Express {
  const authenticate = createAuthenticate(users, tokens);
  const testApp = express();
  testApp.use(requestId);
  testApp.get('/me', authenticate, (req, res) => {
    res.json(req.user);
  });
  testApp.get('/admin-only', authenticate, requireRole('admin'), (_req, res) => {
    res.json({ ok: true });
  });
  testApp.use(errorHandler);
  return testApp;
}

async function createUser(role: UserRole = 'tutor'): Promise<User> {
  return users.create({
    name: 'Anjali Menon',
    email: `${role}@boardly.app`,
    passwordHash: 'hash',
    role,
    termsAcceptedAt: new Date(),
  });
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeEach(() => {
  users = new InMemoryUserRepository();
  app = buildApp();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('authenticate', () => {
  it('lets a valid token through and sets req.user', async () => {
    const user = await createUser();

    const res = await request(app)
      .get('/me')
      .set(bearer(tokens.signAccessToken(user)));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: user.id, role: 'tutor' });
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/me');

    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHORIZED',
      message: 'Authentication required',
    });
  });

  it('returns 401 for a header that is not "Bearer <token>"', async () => {
    const res = await request(app).get('/me').set('Authorization', 'Basic abc');
    expect(res.status).toBe(401);
  });

  it('returns 401 for a bad token', async () => {
    const res = await request(app).get('/me').set(bearer('not-a-jwt'));

    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({ code: 'UNAUTHORIZED', message: 'Invalid access token' });
  });

  it('returns 401 for an expired token', async () => {
    const user = await createUser();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() - 16 * 60 * 1000);
    const token = tokens.signAccessToken(user);
    vi.useRealTimers();

    const res = await request(app).get('/me').set(bearer(token));

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Access token expired');
  });

  it('returns 401 when the user was deleted', async () => {
    const user = await createUser();
    const token = tokens.signAccessToken(user);
    await users.update(user.id, { deletedAt: new Date() });

    const res = await request(app).get('/me').set(bearer(token));
    expect(res.status).toBe(401);
  });

  it('returns 403 ACCOUNT_BLOCKED with the reason for a blocked user', async () => {
    const user = await createUser();
    const token = tokens.signAccessToken(user);
    await users.update(user.id, { status: 'blocked', blockReason: 'Spam messages' });

    const res = await request(app).get('/me').set(bearer(token));

    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({
      code: 'ACCOUNT_BLOCKED',
      message: 'Your account has been blocked. Reason: Spam messages',
    });
  });

  it('returns 401 for a token issued before the password was changed', async () => {
    const user = await createUser();
    const token = tokens.signAccessToken(user);
    await users.update(user.id, { passwordChangedAt: new Date(Date.now() + 2000) });

    const res = await request(app).get('/me').set(bearer(token));

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Password was changed, please log in again');
  });

  it('accepts a token issued after, or in the same second as, the password change', async () => {
    const user = await createUser();
    // Relative to now (a fixed date would make the 15-minute token expire as the calendar moves on).
    // The start of the previous second, so both times below are in the past and in the same second.
    const secondStart = Math.floor(Date.now() / 1000) * 1000 - 1000;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(secondStart + 900);
    const token = tokens.signAccessToken(user); // iat = secondStart, in whole seconds
    vi.useRealTimers();
    // Changed 0.4 s earlier in the same second, e.g. the login right after a reset.
    await users.update(user.id, { passwordChangedAt: new Date(secondStart + 500) });

    const res = await request(app).get('/me').set(bearer(token));
    expect(res.status).toBe(200);
  });
});

describe('requireRole', () => {
  it('returns 403 FORBIDDEN for the wrong role', async () => {
    const tutor = await createUser('tutor');

    const res = await request(app)
      .get('/admin-only')
      .set(bearer(tokens.signAccessToken(tutor)));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('lets the right role through', async () => {
    const admin = await createUser('admin');

    const res = await request(app)
      .get('/admin-only')
      .set(bearer(tokens.signAccessToken(admin)));
    expect(res.status).toBe(200);
  });

  it('uses the role from the database, not the token', async () => {
    const user = await createUser('admin');
    const token = tokens.signAccessToken(user); // token says admin
    await users.update(user.id, { role: 'student' }); // demoted since

    const res = await request(app).get('/admin-only').set(bearer(token));
    expect(res.status).toBe(403);
  });
});
