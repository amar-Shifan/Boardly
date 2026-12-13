import type { CookieOptions } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { AppError } from '../../shared/errors/app-error.js';
import { ErrorCode } from '../../shared/errors/error-codes.js';
import { randomToken, sha256 } from '../../shared/security/crypto.js';
import { USER_ROLES, type UserRole } from '../users/user.types.js';

export const REFRESH_COOKIE_NAME = 'rt';
// The browser sends the cookie only to auth routes, not with every API call.
const REFRESH_COOKIE_PATH = '/api/v1/auth';
const DAY_MS = 24 * 60 * 60 * 1000;

export interface TokenServiceConfig {
  accessSecret: string;
  /** e.g. "15m"; checked by env.ts */
  accessExpiresIn: string;
  isProduction: boolean;
}

export interface AccessTokenClaims {
  userId: string;
  role: UserRole;
  /** When the token was signed (JWT iat), to compare with passwordChangedAt. */
  issuedAt: Date;
}

export interface NewRefreshTokenValue {
  /** Goes to the browser in the cookie, never stored. */
  token: string;
  /** Goes to the database. */
  tokenHash: string;
  expiresAt: Date;
}

export class TokenService {
  constructor(private readonly config: TokenServiceConfig) {}

  signAccessToken(user: { id: string; role: UserRole }): string {
    return jwt.sign({ role: user.role }, this.config.accessSecret, {
      algorithm: 'HS256',
      subject: user.id,
      // jsonwebtoken types want a literal like "15m"; env.ts already checked the format.
      expiresIn: this.config.accessExpiresIn as SignOptions['expiresIn'],
    });
  }

  /** Throws 401 UNAUTHORIZED for a bad, tampered or expired token. */
  verifyAccessToken(token: string): AccessTokenClaims {
    let payload: string | jwt.JwtPayload;
    try {
      // Pin the algorithm: never let the token itself choose (e.g. "none").
      payload = jwt.verify(token, this.config.accessSecret, { algorithms: ['HS256'] });
    } catch (err) {
      const message =
        err instanceof jwt.TokenExpiredError ? 'Access token expired' : 'Invalid access token';
      throw new AppError(401, ErrorCode.UNAUTHORIZED, message);
    }

    const role = typeof payload === 'object' ? payload.role : undefined;
    if (
      typeof payload !== 'object' ||
      typeof payload.sub !== 'string' ||
      typeof payload.iat !== 'number' ||
      !USER_ROLES.includes(role)
    ) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Invalid access token');
    }
    return { userId: payload.sub, role, issuedAt: new Date(payload.iat * 1000) };
  }

  createRefreshToken(persistent: boolean): NewRefreshTokenValue {
    const token = randomToken(48);
    return {
      token,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + this.refreshLifetimeMs(persistent)),
    };
  }

  /** "Keep me logged in" → 30 days, otherwise 1 day. */
  refreshCookieOptions(persistent: boolean): CookieOptions {
    return { ...this.baseCookieOptions(), maxAge: this.refreshLifetimeMs(persistent) };
  }

  /** res.clearCookie only removes the cookie if path and flags match the ones it was set with. */
  clearRefreshCookieOptions(): CookieOptions {
    return this.baseCookieOptions();
  }

  private baseCookieOptions(): CookieOptions {
    return {
      httpOnly: true, // JavaScript in the page can't read it (XSS can't steal it)
      secure: this.config.isProduction, // HTTPS only in production; localhost is plain HTTP
      sameSite: 'strict', // not sent on requests started by other sites (CSRF)
      path: REFRESH_COOKIE_PATH,
    };
  }

  private refreshLifetimeMs(persistent: boolean): number {
    return (persistent ? 30 : 1) * DAY_MS;
  }
}
