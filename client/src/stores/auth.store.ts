import { create } from 'zustand';
import type { PublicUser } from '@/features/auth/types';

interface AuthState {
  accessToken: string | null;
  user: PublicUser | null;
  // Set when the API says the account is blocked, so the login page can explain why.
  blockedReason: string | null;
  setSession: (accessToken: string, user: PublicUser) => void;
  clear: (blockedReason?: string) => void;
  clearBlockedReason: () => void;
}

// Kept in memory only (no `persist`): a token in localStorage could be stolen by an XSS bug.
// After a page reload, the session comes back from the httpOnly refresh cookie instead.
export const useAuthStore = create<AuthState>()((set) => ({
  accessToken: null,
  user: null,
  blockedReason: null,
  setSession: (accessToken, user) => set({ accessToken, user, blockedReason: null }),
  clear: (blockedReason) =>
    set({ accessToken: null, user: null, blockedReason: blockedReason ?? null }),
  clearBlockedReason: () => set({ blockedReason: null }),
}));
