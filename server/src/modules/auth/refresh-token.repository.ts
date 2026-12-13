import type { NewRefreshToken, RefreshToken } from './refresh-token.types.js';

export interface IRefreshTokenRepository {
  create(data: NewRefreshToken): Promise<RefreshToken>;
  /** Returns the token even if revoked or expired: the service decides (reuse detection). */
  findByHash(tokenHash: string): Promise<RefreshToken | null>;
  revoke(id: string): Promise<void>;
  revokeFamily(familyId: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
}
