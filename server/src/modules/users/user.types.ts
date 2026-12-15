// Allowed values, written once and reused by the types AND the Mongoose schema
export const USER_ROLES = ['tutor', 'student', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['active', 'blocked'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PLAN_CODES = ['free', 'pro'] as const;
export type PlanCode = (typeof PLAN_CODES)[number];

// A user as the rest of the app sees it: a plain object, no Mongoose, no password
export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  timezone: string;
  isEmailVerified: boolean;
  termsAcceptedAt: Date;
  passwordChangedAt: Date | null;
  status: UserStatus;
  blockedAt: Date | null;
  blockedBy: string | null;
  blockReason: string | null;
  planCode: PlanCode;
  lastLoginAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// What is needed to create a user (the rest gets default values)
export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  termsAcceptedAt: Date;
  timezone?: string;
  isEmailVerified?: boolean;
  // Only for seeds and imports: a sign-up date in the past. Normally the database sets it.
  createdAt?: Date;
}

// Fields that are allowed to change later
export type UserUpdate = Partial<
  Pick<
    User,
    | 'name'
    | 'role'
    | 'timezone'
    | 'avatarUrl'
    | 'isEmailVerified'
    | 'passwordChangedAt'
    | 'status'
    | 'blockedAt'
    | 'blockedBy'
    | 'blockReason'
    | 'planCode'
    | 'lastLoginAt'
    | 'deletedAt'
  >
> & { passwordHash?: string };

// Used by the admin user list
export interface UserListFilter {
  search?: string;
  role?: UserRole;
  status?: UserStatus;
}

export interface PageQuery {
  skip: number;
  limit: number;
  sort: Record<string, 1 | -1>;
}
