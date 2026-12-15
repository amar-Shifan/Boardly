import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router/dom';
import { FullPageLoader } from '@/components/FullPageLoader';
import { Toaster } from '@/components/ui/sonner';
import { refreshSession } from '@/lib/api';
import { router } from '@/router';

export function App() {
  const [bootstrapping, setBootstrapping] = useState(true);

  // On start, swap the refresh cookie for a session. Until that answers we don't know
  // if the user is logged in, so the routes wait (otherwise they would flash /login).
  useEffect(() => {
    refreshSession()
      .catch(() => {
        // No cookie, or an expired one: the user just starts logged out.
      })
      .finally(() => setBootstrapping(false));
  }, []);

  if (bootstrapping) return <FullPageLoader />;

  return (
    <>
      <RouterProvider router={router} />
      <Toaster position="top-right" />
    </>
  );
}
