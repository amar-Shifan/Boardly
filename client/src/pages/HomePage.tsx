import { useMutation } from '@tanstack/react-query';
import { Loader2Icon, LogOutIcon } from 'lucide-react';
import { PlaceholderPage } from '@/components/PlaceholderPage';
import { Button } from '@/components/ui/button';
import { logout } from '@/features/auth/api';
import { useAuthStore } from '@/stores/auth.store';

// Placeholder home for tutors and students: the real dashboards come later.
export function HomePage() {
  const user = useAuthStore((state) => state.user);
  // logout() clears the session even if the call fails, and ProtectedRoute then redirects to /login.
  const logoutMutation = useMutation({ mutationFn: logout });

  return (
    <PlaceholderPage title={`Welcome, ${user?.name ?? ''}`}>
      <Button
        variant="outline"
        size="lg"
        onClick={() => logoutMutation.mutate()}
        disabled={logoutMutation.isPending}
      >
        {logoutMutation.isPending ? (
          <Loader2Icon className="animate-spin" aria-hidden="true" />
        ) : (
          <LogOutIcon aria-hidden="true" />
        )}
        Log out
      </Button>
    </PlaceholderPage>
  );
}
