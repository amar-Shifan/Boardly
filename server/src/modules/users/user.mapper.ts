import type { Types } from 'mongoose';
import type { PlanCode, User, UserRole, UserStatus } from './user.types.js';

// What a user looks like when it comes out of MongoDB (a plain object from .lean())
export interface UserRecord {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash?: string;
  role: UserRole;
  avatarUrl: string | null;
  timezone: string;
  isEmailVerified: boolean;
  termsAcceptedAt: Date;
  passwordChangedAt: Date | null;
  status: UserStatus;
  blockedAt: Date | null;
  blockedBy: Types.ObjectId | null;
  blockReason: string | null;
  planCode: PlanCode;
  lastLoginAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Database shape → app shape. Lists every field on purpose, so passwordHash can never slip through.
export function toUser(record: UserRecord): User {
  return {
    id: record._id.toString(),
    name: record.name,
    email: record.email,
    role: record.role,
    avatarUrl: record.avatarUrl,
    timezone: record.timezone,
    isEmailVerified: record.isEmailVerified,
    termsAcceptedAt: record.termsAcceptedAt,
    passwordChangedAt: record.passwordChangedAt,
    status: record.status,
    blockedAt: record.blockedAt,
    blockedBy: record.blockedBy ? record.blockedBy.toString() : null,
    blockReason: record.blockReason,
    planCode: record.planCode,
    lastLoginAt: record.lastLoginAt,
    deletedAt: record.deletedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// What the client is allowed to see about a user
export function toPublicUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl,
    timezone: user.timezone,
    planCode: user.planCode,
    isEmailVerified: user.isEmailVerified,
  };
}

export type PublicUser = ReturnType<typeof toPublicUser>;
