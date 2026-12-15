import type { Role } from '@/features/auth/types';

// Where each role lands after login, and when it opens a page that isn't for it.
const HOME_PATHS: Record<Role, string> = {
  admin: '/admin/users',
  tutor: '/tutor',
  student: '/student',
};

export function homePathFor(role: Role): string {
  return HOME_PATHS[role];
}
