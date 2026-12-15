import type { User } from '../users/user.types.js';

// What an admin sees in the users table (the spec's list item). Fields are listed one by one, so
// internal ones (passwordChangedAt, deletedAt, termsAcceptedAt) never reach the client by accident.
export function toAdminUserItem(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    planCode: user.planCode,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    blockReason: user.blockReason,
    blockedAt: user.blockedAt,
  };
}

// The single-user view: the list item plus a few more details.
// blockedByName is looked up by the service, because a User only stores the admin's id.
export function toAdminUserDetail(user: User, blockedByName: string | null = null) {
  return {
    ...toAdminUserItem(user),
    timezone: user.timezone,
    blockedBy: user.blockedBy,
    blockedByName,
    updatedAt: user.updatedAt,
  };
}

export type AdminUserItem = ReturnType<typeof toAdminUserItem>;
export type AdminUserDetail = ReturnType<typeof toAdminUserDetail>;
