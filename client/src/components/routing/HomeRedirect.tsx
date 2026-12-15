import { Navigate } from 'react-router';
import { homePathFor } from '@/lib/home-path';
import { useAuthStore } from '@/stores/auth.store';

// "/" has no page of its own: send the user to their home, or to /login.
export function HomeRedirect() {
  const user = useAuthStore((state) => state.user);
  return <Navigate to={user ? homePathFor(user.role) : '/login'} replace />;
}
