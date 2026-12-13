import { afterEach, describe, expect, it, vi } from 'vitest';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { AppError } from '../../src/shared/errors/app-error.js';
import { sha256 } from '../../src/shared/security/crypto.js';

const config = {
  accessSecret: 'unit-test-access-secret-32-characters!!',
  accessExpiresIn: '15m',
  isProduction: false,
};
const tokens = new TokenService(config);
const user = { id: '64b7f0f0f0f0f0f0f0f0f0f0', role: 'tutor' as const };
const DAY_MS = 24 * 60 * 60 * 1000;

function expectUnauthorized(fn: () => unknown, message: string): void {
  let error: unknown;
  try {
    fn();
  } catch (err) {
    error = err;
  }
  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED', message });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('access tokens', () => {
  it('round-trips user id, role and issue time', () => {
    const before = Math.floor(Date.now() / 1000) * 1000;
    const claims = tokens.verifyAccessToken(tokens.signAccessToken(user));

    expect(claims.userId).toBe(user.id);
    expect(claims.role).toBe('tutor');
    expect(claims.issuedAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('rejects a token signed with another secret', () => {
    const other = new TokenService({
      ...config,
      accessSecret: 'another-secret-that-is-32-characters!!',
    });
    expectUnauthorized(
      () => tokens.verifyAccessToken(other.signAccessToken(user)),
      'Invalid access token',
    );
  });

  it('rejects a tampered token (role changed to admin)', () => {
    const [header, , signature] = tokens.signAccessToken(user).split('.');
    const forged = Buffer.from(
      JSON.stringify({ sub: user.id, role: 'admin', iat: 1, exp: 9999999999 }),
    ).toString('base64url');
    expectUnauthorized(
      () => tokens.verifyAccessToken(`${header}.${forged}.${signature}`),
      'Invalid access token',
    );
  });

  it('rejects an unsigned token with alg "none"', () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: user.id, role: 'admin' })}.`;
    expectUnauthorized(() => tokens.verifyAccessToken(unsigned), 'Invalid access token');
  });

  it('rejects an expired token', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() - 16 * 60 * 1000); // sign it 16 minutes ago
    const token = tokens.signAccessToken(user);
    vi.useRealTimers();

    expectUnauthorized(() => tokens.verifyAccessToken(token), 'Access token expired');
  });
});

describe('refresh tokens', () => {
  it('returns the raw token for the cookie and its SHA-256 for the database', () => {
    const { token, tokenHash } = tokens.createRefreshToken(false);

    expect(token).toMatch(/^[A-Za-z0-9_-]{64}$/); // 48 random bytes, base64url
    expect(tokenHash).toBe(sha256(token));
    expect(tokenHash).not.toContain(token);
  });

  it('lives 1 day normally and 30 days with "keep me logged in"', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-14T10:00:00.000Z'));

    expect(tokens.createRefreshToken(false).expiresAt).toEqual(
      new Date('2026-12-15T10:00:00.000Z'),
    );
    expect(tokens.createRefreshToken(true).expiresAt).toEqual(new Date('2027-01-13T10:00:00.000Z'));
  });
});

describe('refresh cookie options', () => {
  it('match the spec in development', () => {
    expect(tokens.refreshCookieOptions(false)).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: DAY_MS,
    });
    expect(tokens.refreshCookieOptions(true).maxAge).toBe(30 * DAY_MS);
  });

  it('are secure in production, and clearing uses the same path and flags', () => {
    const prod = new TokenService({ ...config, isProduction: true });
    expect(prod.refreshCookieOptions(false).secure).toBe(true);
    expect(prod.clearRefreshCookieOptions()).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
    });
  });
});
