import { Navigate, Outlet } from 'react-router';
import { homePathFor } from '@/lib/home-path';
import { useAuthStore } from '@/stores/auth.store';

// Wraps login, signup and the other logged-out pages: a logged-in user goes to their home instead.
export function GuestRoute() {
  const user = useAuthStore((state) => state.user);
  if (user) return <Navigate to={homePathFor(user.role)} replace />;
  return <Outlet />;
}
