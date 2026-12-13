import type { Types } from 'mongoose';
import type { RefreshToken } from './refresh-token.types.js';

// A refresh token as it comes out of MongoDB (.lean(), without tokenHash)
export interface RefreshTokenRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  familyId: string;
  persistent: boolean;
  userAgent: string | null;
  ip: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export function toRefreshToken(record: RefreshTokenRecord): RefreshToken {
  return {
    id: record._id.toString(),
    userId: record.userId.toString(),
    familyId: record.familyId,
    persistent: record.persistent,
    userAgent: record.userAgent,
    ip: record.ip,
    expiresAt: record.expiresAt,
    revokedAt: record.revokedAt,
    createdAt: record.createdAt,
  };
}
