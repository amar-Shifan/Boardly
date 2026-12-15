// Mirrors the server's toPublicUser (server/src/modules/users/user.mapper.ts).
export type Role = 'tutor' | 'student' | 'admin';
export type PlanCode = 'free' | 'pro';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl: string | null;
  timezone: string;
  planCode: PlanCode;
  isEmailVerified: boolean;
}

// What /auth/login, /auth/verify-email and /auth/refresh return in `data`.
export interface Session {
  accessToken: string;
  user: PublicUser;
}
