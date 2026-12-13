import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../../modules/users/user.types.js';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

/** Use after authenticate: requireRole('admin'). */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    // Only possible if a route forgot authenticate; fail closed.
    if (!req.user) throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Authentication required');
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, ErrorCode.FORBIDDEN, "You don't have permission to do this");
    }
    next();
  };
}
