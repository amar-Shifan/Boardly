import { randomUUID } from 'node:crypto';
import { logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/app-error.js';
import { ErrorCode } from '../../shared/errors/error-codes.js';
import { generateOtp, hmac, randomToken, safeEqual, sha256 } from '../../shared/security/crypto.js';
import { hashPassword, verifyPassword } from '../../shared/security/password.js';
import type { IEmailService } from '../email/email.service.js';
import type { IUserRepository } from '../users/user.repository.js';
import { toPublicUser } from '../users/user.mapper.js';
import type { User } from '../users/user.types.js';
import { accountBlockedError } from './auth.errors.js';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResendOtpInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from './auth.schemas.js';
import type { IOtpRepository } from './otp.repository.js';
import type { IRefreshTokenRepository } from './refresh-token.repository.js';
import type { TokenService } from './token.service.js';

const MINUTE_MS = 60 * 1000;
const VERIFY_CODE_TTL_MS = 10 * MINUTE_MS;
const MAX_OTP_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000;
const RESET_TOKEN_TTL_MS = 15 * MINUTE_MS;

// A real bcrypt hash (cost 12) of a password nobody uses. Login compares against it when the
// email doesn't exist, so "no such user" takes as long as "wrong password".
const DUMMY_PASSWORD_HASH = '$2b$12$I216qjvfIHfB.USNXRymTeKAu1vGWIEPYhG5ZRVp6NLPB4pSC0o7u';

/** Where a login came from, stored with the refresh token ("active sessions" later). */
export interface SessionContext {
  userAgent?: string;
  ip?: string;
}

export class AuthService {
  constructor(
    private readonly users: IUserRepository,
    private readonly otps: IOtpRepository,
    private readonly refreshTokens: IRefreshTokenRepository,
    private readonly email: IEmailService,
    private readonly tokens: TokenService,
    /** The React app's address, for links in emails (e.g. http://localhost:5173). */
    private readonly clientUrl: string,
  ) {}

  async register(input: RegisterInput) {
    // 1. A friendly 409 for the normal case (the unique index still guards against races)
    const existing = await this.users.findByEmail(input.email);
    if (existing) {
      throw new AppError(409, ErrorCode.CONFLICT, 'An account with this email already exists');
    }

    // 2. Never store the real password
    const passwordHash = await hashPassword(input.password);

    // 3. Create the user, not verified yet
    const user = await this.users.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
      timezone: input.timezone,
      termsAcceptedAt: new Date(),
    });

    // 4–6. Make a code, store only its HMAC, email the real code
    await this.sendVerificationCode(user);

    // 7. Only what the client needs to go to the OTP page
    return { user: { id: user.id, email: user.email, isEmailVerified: user.isEmailVerified } };
  }

  async verifyEmail(input: VerifyEmailInput, context: SessionContext = {}) {
    // 1. Same answer for "no such user" and "already verified", so nothing leaks
    const user = await this.users.findByEmail(input.email);
    if (!user || user.isEmailVerified) {
      throw new AppError(400, ErrorCode.OTP_INVALID, 'Invalid or expired code');
    }

    // 2. The newest unused, unexpired code (the repository filters both)
    const otp = await this.otps.findLatestActive(user.id, 'verify_email');
    if (!otp) {
      throw new AppError(400, ErrorCode.OTP_INVALID, 'Code expired, request a new one');
    }

    // 3. Locked after 5 wrong tries
    if (otp.attempts >= MAX_OTP_ATTEMPTS) {
      throw new AppError(429, ErrorCode.RATE_LIMITED, 'Too many attempts, request a new code');
    }

    // 4. Compare hashes in constant time
    if (!safeEqual(hmac(input.code), otp.codeHash)) {
      const attempts = await this.otps.incrementAttempts(otp.id);
      const attemptsLeft = MAX_OTP_ATTEMPTS - attempts;
      if (attemptsLeft <= 0) {
        throw new AppError(429, ErrorCode.RATE_LIMITED, 'Too many attempts, request a new code');
      }
      throw new AppError(400, ErrorCode.OTP_INVALID, `Wrong code. ${attemptsLeft} attempts left`);
    }

    // 5. Right code, but a blocked user gets no session (checked before the code is used up)
    if (user.status === 'blocked') throw accountBlockedError(user.blockReason);

    // 6. Use up the code and mark the email verified
    await this.otps.markUsed(otp.id);
    const verified = await this.users.update(user.id, {
      isEmailVerified: true,
      lastLoginAt: new Date(),
    });
    if (!verified) {
      throw new AppError(400, ErrorCode.OTP_INVALID, 'Invalid or expired code');
    }

    // 7. Log them in straight away
    return this.startSession(verified, false, context);
  }

  async resendOtp(input: ResendOtpInput) {
    const message = 'If the account exists, a new code was sent';

    // Unknown or already verified: answer the same way and do nothing
    const user = await this.users.findByEmail(input.email);
    if (!user || user.isEmailVerified) return { message };

    // At most one new code per minute
    const latest = await this.otps.findLatestActive(user.id, 'verify_email');
    if (latest) {
      const waitMs = latest.createdAt.getTime() + RESEND_COOLDOWN_MS - Date.now();
      if (waitMs > 0) {
        const seconds = Math.ceil(waitMs / 1000);
        throw new AppError(
          429,
          ErrorCode.RATE_LIMITED,
          `Please wait ${seconds} seconds before requesting a new code`,
          undefined,
          { retryAfter: seconds },
        );
      }
    }

    // Old codes stop working; only the newest one counts
    await this.otps.invalidateAll(user.id, 'verify_email');
    await this.sendVerificationCode(user);
    return { message };
  }

  async login(input: LoginInput, context: SessionContext = {}) {
    const auth = await this.users.findAuthByEmail(input.email);

    // 1. Always run bcrypt, even for unknown emails (see DUMMY_PASSWORD_HASH)
    const passwordOk = await verifyPassword(
      input.password,
      auth?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!auth || !passwordOk) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Invalid email or password');
    }

    // 2. Only someone who knows the password learns the account's status
    const { user } = auth;
    if (user.status === 'blocked') throw accountBlockedError(user.blockReason);
    if (!user.isEmailVerified) {
      throw new AppError(403, ErrorCode.EMAIL_NOT_VERIFIED, 'Please verify your email first');
    }

    // 3. Record the login and start a session ("keep me logged in" = 30-day refresh token)
    const updated = await this.users.update(user.id, { lastLoginAt: new Date() });
    return this.startSession(updated ?? user, input.rememberMe, context);
  }

  /**
   * Swaps a refresh token for a new pair (rotation). If a token that was already swapped
   * comes back, someone has an old copy: we end that whole login session (the "family").
   */
  async refresh(rawToken: string | undefined, context: SessionContext = {}) {
    const loginAgain = new AppError(401, ErrorCode.UNAUTHORIZED, 'Please log in again');
    if (!rawToken) throw loginAgain;

    // 1. Find it by hash (it may be revoked or expired: the repository returns it anyway)
    const stored = await this.refreshTokens.findByHash(sha256(rawToken));
    if (!stored || stored.expiresAt <= new Date()) throw loginAgain;

    // 2. Reuse detection: a revoked token should never be used again
    if (stored.revokedAt) {
      // Likely a stolen copy: worth a line in the logs (ids only, never the token)
      logger.warn('Refresh token reuse detected', {
        userId: stored.userId,
        familyId: stored.familyId,
      });
      await this.refreshTokens.revokeFamily(stored.familyId);
      throw loginAgain;
    }

    // 3. The user must still exist and not be blocked
    const user = await this.users.findById(stored.userId);
    if (!user) {
      await this.refreshTokens.revokeFamily(stored.familyId);
      throw loginAgain;
    }
    if (user.status === 'blocked') {
      await this.refreshTokens.revokeFamily(stored.familyId);
      throw accountBlockedError(user.blockReason);
    }

    // 4. Rotate: the old token dies, a new one joins the same family
    await this.refreshTokens.revoke(stored.id);
    return this.startSession(user, stored.persistent, context, stored.familyId);
  }

  /** Ends this device's session. Works even without a valid access token. */
  async logout(rawToken: string | undefined) {
    if (rawToken) {
      const stored = await this.refreshTokens.findByHash(sha256(rawToken));
      if (stored) await this.refreshTokens.revoke(stored.id);
    }
    return { message: 'Logged out' };
  }

  async forgotPassword(input: ForgotPasswordInput) {
    // Same answer for every email, so nobody can use this form to find out who has an account
    const message = "If an account exists, we've emailed a reset link";

    // Only real, usable accounts get a link (not unverified or blocked ones)
    const user = await this.users.findByEmail(input.email);
    if (!user || user.status !== 'active' || !user.isEmailVerified) return { message };

    // 1. Older links stop working; only the newest one counts
    await this.otps.invalidateAll(user.id, 'reset_password');

    // 2. A long random token in the link; the database only keeps its HMAC,
    //    so a leaked database gives no working links
    const token = randomToken(32);
    await this.otps.create({
      userId: user.id,
      purpose: 'reset_password',
      codeHash: hmac(token),
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    });

    // 3. The link opens the React reset page, which sends the token back to us
    const resetUrl = `${this.clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.email.sendPasswordReset(user.email, user.name, resetUrl);
    return { message };
  }

  async resetPassword(input: ResetPasswordInput) {
    const invalidLink = new AppError(
      400,
      ErrorCode.OTP_INVALID,
      'This reset link is invalid or has expired',
    );

    // 1. Unknown, used and expired tokens all look the same (the repository filters used/expired)
    const otp = await this.otps.findActiveByHash('reset_password', hmac(input.token));
    if (!otp) throw invalidLink;

    // 2. Use the link up BEFORE changing the password, so it can never work twice
    await this.otps.markUsed(otp.id);

    // 3. Store the new hash; passwordChangedAt makes authenticate reject older access tokens
    const passwordHash = await hashPassword(input.password);
    const updated = await this.users.update(otp.userId, {
      passwordHash,
      passwordChangedAt: new Date(),
    });
    if (!updated) throw invalidLink; // the account was deleted meanwhile

    // 4. Log out every device: whoever knew the old password loses their sessions too
    await this.refreshTokens.revokeAllForUser(otp.userId);
    return { message: 'Password updated. Please log in.' };
  }

  async me(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Please log in again');
    return { user: toPublicUser(user) };
  }

  /**
   * Creates an access token + a refresh token for a user. Used by verifyEmail, login and refresh.
   * The raw refresh token is returned for the controller to put in the cookie; only its hash is stored.
   */
  private async startSession(
    user: User,
    persistent: boolean,
    context: SessionContext,
    familyId: string = randomUUID(),
  ) {
    const accessToken = this.tokens.signAccessToken(user);
    const refresh = this.tokens.createRefreshToken(persistent);

    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: refresh.tokenHash,
      familyId,
      persistent,
      userAgent: context.userAgent ?? null,
      ip: context.ip ?? null,
      expiresAt: refresh.expiresAt,
    });

    return {
      accessToken,
      user: toPublicUser(user),
      refreshToken: { token: refresh.token, persistent },
    };
  }

  /** Shared by register and resendOtp. */
  private async sendVerificationCode(user: User): Promise<void> {
    const code = generateOtp();
    await this.otps.create({
      userId: user.id,
      purpose: 'verify_email',
      codeHash: hmac(code),
      expiresAt: new Date(Date.now() + VERIFY_CODE_TTL_MS),
    });
    await this.email.sendVerificationCode(user.email, user.name, code);
  }
}
