import type { UserRole } from '../../modules/users/user.types.js';

// Adds our own properties to Express's Request type.
declare global {
  namespace Express {
    interface Request {
      /** Set by the request-id middleware, e.g. "BRD-QXKZTA". */
      id: string;
      /** Set by authenticate; undefined on public routes. */
      user?: { id: string; role: UserRole };
    }
  }
}

export {};
