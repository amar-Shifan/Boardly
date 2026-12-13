/** A refresh token as the app sees it. No tokenHash: lookups go by hash, nobody needs it back. */
export interface RefreshToken {
  id: string;
  userId: string;
  familyId: string;
  persistent: boolean;
  userAgent: string | null;
  ip: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface NewRefreshToken {
  userId: string;
  tokenHash: string;
  familyId: string;
  persistent: boolean;
  userAgent?: string | null;
  ip?: string | null;
  expiresAt: Date;
}
