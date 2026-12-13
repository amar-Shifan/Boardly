import type { Types } from 'mongoose';
import type { Otp, OtpPurpose } from './otp.types.js';

// An otp as it comes out of MongoDB (.lean() with +codeHash)
export interface OtpRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export function toOtp(record: OtpRecord): Otp {
  return {
    id: record._id.toString(),
    userId: record.userId.toString(),
    purpose: record.purpose,
    codeHash: record.codeHash,
    attempts: record.attempts,
    expiresAt: record.expiresAt,
    usedAt: record.usedAt,
    createdAt: record.createdAt,
  };
}
