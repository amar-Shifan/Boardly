import { Navigate, Outlet, useLocation } from 'react-router';
import type { Role } from '@/features/auth/types';
import { homePathFor } from '@/lib/home-path';
import { useAuthStore } from '@/stores/auth.store';

interface ProtectedRouteProps {
  // Leave out to allow any logged-in user.
  roles?: Role[];
}

/**
 * Wraps pages that need a logged-in user. Because it reads the store, clearing the session
 * anywhere (logout, failed refresh, blocked account) sends the user to /login right away.
 */
export function ProtectedRoute({ roles }: ProtectedRouteProps) {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (!user) {
    // `from` lets the login page send the user back where they were going.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homePathFor(user.role)} replace />;
  }
  return <Outlet />;
}
