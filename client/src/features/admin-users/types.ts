import type { PlanCode, Role } from '@/features/auth/types';

// Mirrors the server's toAdminUserItem (server/src/modules/admin/admin-users.mapper.ts).
// Dates arrive as UTC ISO strings in JSON.
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  isEmailVerified: boolean;
  planCode: PlanCode;
  avatarUrl: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  blockReason: string | null;
  blockedAt: string | null;
}

// Mirrors the server's toAdminUserDetail: GET /admin/users/:id, shown in the details sheet.
export interface AdminUserDetail extends AdminUser {
  timezone: string;
  blockedBy: string | null; // the blocking admin's id
  blockedByName: string | null; // null when no admin is recorded (e.g. seeded demo users)
  updatedAt: string;
}

export const USER_STATUSES = ['active', 'blocked'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const USER_ROLES = ['tutor', 'student', 'admin'] as const satisfies readonly Role[];

// The sorts the server accepts (USER_SORT_OPTIONS); "-" means newest/latest first.
export const USER_SORTS = [
  'createdAt',
  '-createdAt',
  'name',
  '-name',
  'lastLoginAt',
  '-lastLoginAt',
] as const;
export type UserSort = (typeof USER_SORTS)[number];

export const DEFAULT_SORT: UserSort = '-createdAt';
export const PAGE_SIZE = 20;

// Everything that decides which users the table shows. Lives in the URL.
export interface ListUsersParams {
  page: number;
  search: string;
  role: Role | null;
  status: UserStatus | null;
  sort: UserSort;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
