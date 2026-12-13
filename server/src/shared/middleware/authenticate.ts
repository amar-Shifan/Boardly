import type { NextFunction, Request, Response } from 'express';
import { accountBlockedError } from '../../modules/auth/auth.errors.js';
import type { TokenService } from '../../modules/auth/token.service.js';
import type { IUserRepository } from '../../modules/users/user.repository.js';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

function unauthorized(message: string): AppError {
  return new AppError(401, ErrorCode.UNAUTHORIZED, message);
}

/**
 * Built in container.ts with its dependencies, like a service.
 * Loads the user on every request (one DB read) so blocking or a password reset takes effect
 * immediately, not when the 15-minute access token expires.
 */
export function createAuthenticate(users: IUserRepository, tokens: TokenService) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw unauthorized('Authentication required');

    const claims = tokens.verifyAccessToken(header.slice('Bearer '.length).trim());

    const user = await users.findById(claims.userId); // null if deleted too
    if (!user) throw unauthorized('Account no longer exists');
    if (user.status === 'blocked') throw accountBlockedError(user.blockReason);

    // iat has whole-second precision, so compare whole seconds: a token signed in the same
    // second as the password change (the login right after a reset) must still work.
    if (user.passwordChangedAt) {
      const changedAtSeconds = Math.floor(user.passwordChangedAt.getTime() / 1000);
      const issuedAtSeconds = Math.floor(claims.issuedAt.getTime() / 1000);
      if (issuedAtSeconds < changedAtSeconds) {
        throw unauthorized('Password was changed, please log in again');
      }
    }

    // Role from the database, not the token: a role change applies on the next request.
    req.user = { id: user.id, role: user.role };
    next();
  };
}
