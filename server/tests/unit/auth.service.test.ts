import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../src/modules/auth/auth.service.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { hmac, sha256 } from '../../src/shared/security/crypto.js';
import { FakeEmailService } from '../fakes/fake-email.service.js';
import { InMemoryOtpRepository } from '../fakes/in-memory-otp.repository.js';
import { InMemoryRefreshTokenRepository } from '../fakes/in-memory-refresh-token.repository.js';
import { InMemoryUserRepository } from '../fakes/in-memory-user.repository.js';

// A fresh service with empty fakes for every test, so tests can't affect each other
function setup() {
  const users = new InMemoryUserRepository();
  const otps = new InMemoryOtpRepository();
  const refreshTokens = new InMemoryRefreshTokenRepository();
  const email = new FakeEmailService();
  const tokens = new TokenService({
    accessSecret: 'test-access-secret-at-least-32-characters',
    accessExpiresIn: '15m',
    isProduction: false,
  });
  const service = new AuthService(
    users,
    otps,
    refreshTokens,
    email,
    tokens,
    'http://localhost:5173',
  );
  return { service, users, otps, refreshTokens, email };
}

const validInput = {
  name: 'Anjali Menon',
  email: 'anjali@gmail.com',
  password: 'Strong#Pass1',
  role: 'tutor' as const,
  acceptTerms: true as const,
};

describe('AuthService.register', () => {
  it('creates an unverified user and emails a 6-digit code', async () => {
    const { service, users, otps, email } = setup();

    const result = await service.register(validInput);

    expect(result.user).toEqual({
      id: expect.any(String),
      email: 'anjali@gmail.com',
      isEmailVerified: false,
    });

    // The password is stored as a bcrypt hash, never as plain text
    const auth = await users.findAuthByEmail('anjali@gmail.com');
    expect(auth?.passwordHash).toMatch(/^\$2/);

    // The email got the real code; the database only has its HMAC
    const code = email.lastCodeFor('anjali@gmail.com');
    expect(code).toMatch(/^\d{6}$/);
    const otp = await otps.findLatestActive(result.user.id, 'verify_email');
    expect(otp?.codeHash).toBe(hmac(code!));
  });

  it('rejects an email that already exists with 409 CONFLICT', async () => {
    const { service } = setup();
    await service.register(validInput);

    await expect(service.register(validInput)).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
    });
  });
});

// Registers a user and returns the code that was "emailed"
async function registerAndGetCode(ctx: ReturnType<typeof setup>) {
  const { user } = await ctx.service.register(validInput);
  const code = ctx.email.lastCodeFor(validInput.email)!;
  return { userId: user.id, code };
}

// A wrong code that is guaranteed to differ from the real one
const wrongCodeFor = (code: string) => (code === '000000' ? '111111' : '000000');

describe('AuthService.verifyEmail', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('verifies the email and logs the user in with the right code', async () => {
    const ctx = setup();
    const { code } = await registerAndGetCode(ctx);

    const result = await ctx.service.verifyEmail(
      { email: validInput.email, code },
      { ip: '1.2.3.4' },
    );

    expect(result.accessToken).toEqual(expect.any(String));
    expect(result.user.isEmailVerified).toBe(true);
    // Only the hash of the refresh token is stored
    const stored = await ctx.refreshTokens.findByHash(sha256(result.refreshToken.token));
    expect(stored).toMatchObject({ persistent: false, ip: '1.2.3.4', revokedAt: null });
  });

  it('counts wrong codes and says how many attempts are left', async () => {
    const ctx = setup();
    const { code } = await registerAndGetCode(ctx);

    await expect(
      ctx.service.verifyEmail({ email: validInput.email, code: wrongCodeFor(code) }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'OTP_INVALID',
      message: 'Wrong code. 4 attempts left',
    });
  });

  it('locks the code after 5 wrong attempts, even if the right code comes next', async () => {
    const ctx = setup();
    const { code } = await registerAndGetCode(ctx);

    for (let i = 0; i < 5; i++) {
      await ctx.service
        .verifyEmail({ email: validInput.email, code: wrongCodeFor(code) })
        .catch(() => {});
    }

    await expect(ctx.service.verifyEmail({ email: validInput.email, code })).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
    });
  });

  it('rejects an expired code', async () => {
    const ctx = setup();
    const { code } = await registerAndGetCode(ctx);

    // Fake only the clock (bcrypt needs real timers), then jump 11 minutes ahead
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 11 * 60 * 1000);

    await expect(ctx.service.verifyEmail({ email: validInput.email, code })).rejects.toMatchObject({
      status: 400,
      code: 'OTP_INVALID',
    });
  });

  it('refuses a blocked user even with the right code, without using the code up', async () => {
    const ctx = setup();
    const { userId, code } = await registerAndGetCode(ctx);
    await ctx.users.update(userId, { status: 'blocked', blockReason: 'Spam' });

    await expect(ctx.service.verifyEmail({ email: validInput.email, code })).rejects.toMatchObject({
      status: 403,
      code: 'ACCOUNT_BLOCKED',
      message: 'Your account has been blocked. Reason: Spam',
    });
    expect((await ctx.users.findById(userId))?.isEmailVerified).toBe(false);
    expect(ctx.refreshTokens.all()).toHaveLength(0); // no session was created
    expect(await ctx.otps.findLatestActive(userId, 'verify_email')).not.toBeNull();
  });

  it('rejects a code that was already used', async () => {
    const ctx = setup();
    const { code } = await registerAndGetCode(ctx);
    await ctx.service.verifyEmail({ email: validInput.email, code });

    await expect(ctx.service.verifyEmail({ email: validInput.email, code })).rejects.toMatchObject({
      status: 400,
      code: 'OTP_INVALID',
    });
  });
});

// A registered user who has verified their email (ready to log in)
async function verifiedUser(ctx: ReturnType<typeof setup>) {
  const { userId, code } = await registerAndGetCode(ctx);
  await ctx.service.verifyEmail({ email: validInput.email, code });
  return userId;
}

describe('AuthService.login', () => {
  const loginInput = { email: validInput.email, password: validInput.password, rememberMe: false };

  it('logs in with the right password', async () => {
    const ctx = setup();
    await verifiedUser(ctx);

    const result = await ctx.service.login(loginInput);

    expect(result.accessToken).toEqual(expect.any(String));
    expect(result.user.email).toBe(validInput.email);
    expect(result.refreshToken.persistent).toBe(false);
  });

  it('gives a persistent session with rememberMe', async () => {
    const ctx = setup();
    await verifiedUser(ctx);

    const result = await ctx.service.login({ ...loginInput, rememberMe: true });

    const stored = await ctx.refreshTokens.findByHash(sha256(result.refreshToken.token));
    expect(stored?.persistent).toBe(true);
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    const ctx = setup();
    await verifiedUser(ctx);
    const expected = { status: 401, code: 'UNAUTHORIZED', message: 'Invalid email or password' };

    await expect(
      ctx.service.login({ ...loginInput, password: 'Wrong#Pass1' }),
    ).rejects.toMatchObject(expected);
    await expect(
      ctx.service.login({ ...loginInput, email: 'nobody@gmail.com' }),
    ).rejects.toMatchObject(expected);
  });

  it('refuses an unverified user with EMAIL_NOT_VERIFIED', async () => {
    const ctx = setup();
    await ctx.service.register(validInput);

    await expect(ctx.service.login(loginInput)).rejects.toMatchObject({
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
    });
  });

  it('refuses a blocked user and shows the reason', async () => {
    const ctx = setup();
    const userId = await verifiedUser(ctx);
    await ctx.users.update(userId, { status: 'blocked', blockReason: 'Spam messages' });

    await expect(ctx.service.login(loginInput)).rejects.toMatchObject({
      status: 403,
      code: 'ACCOUNT_BLOCKED',
      message: expect.stringContaining('Spam messages'),
    });
  });
});

describe('AuthService.resendOtp', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('refuses a new code within 60 seconds', async () => {
    const ctx = setup();
    await ctx.service.register(validInput);

    await expect(ctx.service.resendOtp({ email: validInput.email })).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      // Seconds left of the 60-second cooldown (sent as Retry-After and error.retryAfter)
      retryAfter: expect.any(Number),
    });
  });

  it('sends a new code after 60 seconds, and the old code stops working', async () => {
    const ctx = setup();
    const { code: oldCode } = await registerAndGetCode(ctx);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 61 * 1000);
    await ctx.service.resendOtp({ email: validInput.email });
    const newCode = ctx.email.lastCodeFor(validInput.email)!;
    vi.useRealTimers();

    // The old code was invalidated (unless, by tiny chance, both codes are the same)
    if (newCode !== oldCode) {
      await expect(
        ctx.service.verifyEmail({ email: validInput.email, code: oldCode }),
      ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    }
    const result = await ctx.service.verifyEmail({ email: validInput.email, code: newCode });
    expect(result.user.isEmailVerified).toBe(true);
  });

  it('answers the same for an unknown email and sends nothing', async () => {
    const ctx = setup();

    const result = await ctx.service.resendOtp({ email: 'nobody@gmail.com' });

    expect(result.message).toBe('If the account exists, a new code was sent');
    expect(ctx.email.lastCodeFor('nobody@gmail.com')).toBeUndefined();
  });
});

// A verified user who has just logged in
async function loggedIn(ctx: ReturnType<typeof setup>, rememberMe = false) {
  await verifiedUser(ctx);
  return ctx.service.login({ email: validInput.email, password: validInput.password, rememberMe });
}

describe('AuthService.refresh', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('swaps the refresh token for a new one in the same family', async () => {
    const ctx = setup();
    const first = await loggedIn(ctx, true);

    const second = await ctx.service.refresh(first.refreshToken.token);

    expect(second.accessToken).toEqual(expect.any(String));
    expect(second.refreshToken.token).not.toBe(first.refreshToken.token);
    const oldStored = await ctx.refreshTokens.findByHash(sha256(first.refreshToken.token));
    const newStored = await ctx.refreshTokens.findByHash(sha256(second.refreshToken.token));
    expect(oldStored?.revokedAt).not.toBeNull();
    expect(newStored).toMatchObject({
      familyId: oldStored?.familyId,
      persistent: true,
      revokedAt: null,
    });
  });

  it('ends the whole session when an old token is reused (stolen copy)', async () => {
    const ctx = setup();
    const first = await loggedIn(ctx);
    const second = await ctx.service.refresh(first.refreshToken.token);

    // Someone uses the old, already replaced token
    await expect(ctx.service.refresh(first.refreshToken.token)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });

    // Now even the newest token of that session is dead
    await expect(ctx.service.refresh(second.refreshToken.token)).rejects.toMatchObject({
      status: 401,
    });
  });

  it('rejects a missing or unknown token', async () => {
    const ctx = setup();

    await expect(ctx.service.refresh(undefined)).rejects.toMatchObject({ status: 401 });
    await expect(ctx.service.refresh('not-a-real-token')).rejects.toMatchObject({ status: 401 });
  });

  it('rejects an expired token', async () => {
    const ctx = setup();
    const session = await loggedIn(ctx); // not "remember me": valid for 1 day

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 2 * 24 * 60 * 60 * 1000);

    await expect(ctx.service.refresh(session.refreshToken.token)).rejects.toMatchObject({
      status: 401,
    });
  });

  it('refuses a blocked user and ends the session for good', async () => {
    const ctx = setup();
    const session = await loggedIn(ctx);
    const user = await ctx.users.findByEmail(validInput.email);
    await ctx.users.update(user!.id, { status: 'blocked', blockReason: 'Spam messages' });

    await expect(ctx.service.refresh(session.refreshToken.token)).rejects.toMatchObject({
      status: 403,
      code: 'ACCOUNT_BLOCKED',
    });

    // Unblocking doesn't bring the old session back
    await ctx.users.update(user!.id, { status: 'active', blockReason: null });
    await expect(ctx.service.refresh(session.refreshToken.token)).rejects.toMatchObject({
      status: 401,
    });
  });
});

describe('AuthService.logout', () => {
  it('revokes the refresh token so it cannot be used again', async () => {
    const ctx = setup();
    const session = await loggedIn(ctx);

    const result = await ctx.service.logout(session.refreshToken.token);

    expect(result.message).toBe('Logged out');
    await expect(ctx.service.refresh(session.refreshToken.token)).rejects.toMatchObject({
      status: 401,
    });
  });

  it('succeeds even without a token', async () => {
    const ctx = setup();

    await expect(ctx.service.logout(undefined)).resolves.toEqual({ message: 'Logged out' });
  });
});

describe('AuthService.me', () => {
  it('returns only the public fields of the user', async () => {
    const ctx = setup();
    const userId = await verifiedUser(ctx);

    const result = await ctx.service.me(userId);

    expect(result.user).toMatchObject({ id: userId, email: validInput.email, role: 'tutor' });
    expect(result.user).not.toHaveProperty('status');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects an unknown user id', async () => {
    const ctx = setup();

    await expect(ctx.service.me('000000000000000000000000')).rejects.toMatchObject({
      status: 401,
    });
  });
});

// The token from the reset link in the fake outbox
function resetTokenFrom(ctx: ReturnType<typeof setup>): string {
  const url = ctx.email.lastResetUrlFor(validInput.email)!;
  return new URL(url).searchParams.get('token')!;
}

describe('AuthService.forgotPassword', () => {
  const message = "If an account exists, we've emailed a reset link";

  it('emails a reset link and stores only the HMAC of the token', async () => {
    const ctx = setup();
    const userId = await verifiedUser(ctx);

    expect(await ctx.service.forgotPassword({ email: validInput.email })).toEqual({ message });

    const url = ctx.email.lastResetUrlFor(validInput.email)!;
    expect(url).toMatch(/^http:\/\/localhost:5173\/reset-password\?token=/);
    const token = resetTokenFrom(ctx);
    const stored = await ctx.otps.findLatestActive(userId, 'reset_password');
    expect(stored?.codeHash).toBe(hmac(token));
    expect(stored?.codeHash).not.toContain(token);
  });

  it('answers the same and sends nothing for unknown, unverified or blocked accounts', async () => {
    const ctx = setup();
    // Unverified
    const { userId } = await registerAndGetCode(ctx);
    expect(await ctx.service.forgotPassword({ email: validInput.email })).toEqual({ message });
    // Blocked (verified first, then blocked)
    const blocked = setup();
    const blockedId = await verifiedUser(blocked);
    await blocked.users.update(blockedId, { status: 'blocked', blockReason: 'Spam' });
    expect(await blocked.service.forgotPassword({ email: validInput.email })).toEqual({ message });
    // Unknown
    expect(await ctx.service.forgotPassword({ email: 'nobody@gmail.com' })).toEqual({ message });

    expect(ctx.email.outbox.filter((e) => e.type === 'password-reset')).toHaveLength(0);
    expect(blocked.email.outbox.filter((e) => e.type === 'password-reset')).toHaveLength(0);
    expect(await ctx.otps.findLatestActive(userId, 'reset_password')).toBeNull();
  });

  it('makes an older link stop working when a new one is requested', async () => {
    const ctx = setup();
    await verifiedUser(ctx);
    await ctx.service.forgotPassword({ email: validInput.email });
    const firstToken = resetTokenFrom(ctx);

    await ctx.service.forgotPassword({ email: validInput.email });

    await expect(
      ctx.service.resetPassword({ token: firstToken, password: 'New#Password9' }),
    ).rejects.toMatchObject({ status: 400, code: 'OTP_INVALID' });
    await expect(
      ctx.service.resetPassword({ token: resetTokenFrom(ctx), password: 'New#Password9' }),
    ).resolves.toEqual({ message: 'Password updated. Please log in.' });
  });
});

describe('AuthService.resetPassword', () => {
  const newPassword = 'New#Password9';

  afterEach(() => {
    vi.useRealTimers();
  });

  it('changes the password, sets passwordChangedAt and logs out every device', async () => {
    const ctx = setup();
    const userId = await verifiedUser(ctx); // verifying created one refresh token
    await ctx.service.login({
      email: validInput.email,
      password: validInput.password,
      rememberMe: true,
    });
    await ctx.service.forgotPassword({ email: validInput.email });

    const result = await ctx.service.resetPassword({
      token: resetTokenFrom(ctx),
      password: newPassword,
    });

    expect(result).toEqual({ message: 'Password updated. Please log in.' });
    expect((await ctx.users.findById(userId))?.passwordChangedAt).toBeInstanceOf(Date);
    // Every session is gone
    expect(ctx.refreshTokens.all()).toHaveLength(2);
    expect(ctx.refreshTokens.all().every((t) => t.revokedAt !== null)).toBe(true);
    // The new password works, the old one doesn't
    await expect(
      ctx.service.login({ email: validInput.email, password: newPassword, rememberMe: false }),
    ).resolves.toHaveProperty('accessToken');
    await expect(
      ctx.service.login({
        email: validInput.email,
        password: validInput.password,
        rememberMe: false,
      }),
    ).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('rejects a link that was already used', async () => {
    const ctx = setup();
    await verifiedUser(ctx);
    await ctx.service.forgotPassword({ email: validInput.email });
    const token = resetTokenFrom(ctx);
    await ctx.service.resetPassword({ token, password: newPassword });

    await expect(
      ctx.service.resetPassword({ token, password: 'Other#Pass99' }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'OTP_INVALID',
      message: 'This reset link is invalid or has expired',
    });
  });

  it('rejects an expired link (after 15 minutes)', async () => {
    const ctx = setup();
    await verifiedUser(ctx);
    await ctx.service.forgotPassword({ email: validInput.email });
    const token = resetTokenFrom(ctx);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 16 * 60 * 1000);

    await expect(ctx.service.resetPassword({ token, password: newPassword })).rejects.toMatchObject(
      {
        status: 400,
        code: 'OTP_INVALID',
      },
    );
  });

  it('rejects an unknown token', async () => {
    const ctx = setup();

    await expect(
      ctx.service.resetPassword({ token: 'made-up-token', password: newPassword }),
    ).rejects.toMatchObject({ status: 400, code: 'OTP_INVALID' });
  });
});
