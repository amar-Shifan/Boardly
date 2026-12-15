import { api } from '@/lib/api';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth.store';

// The other auth calls (login, signup, verify…) arrive with their pages.

export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout');
  } finally {
    // Log out locally even if the server call fails, and drop cached data
    // so the next person on this browser can't see it.
    useAuthStore.getState().clear();
    queryClient.clear();
  }
}
