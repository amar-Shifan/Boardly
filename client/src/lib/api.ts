import axios, { type InternalAxiosRequestConfig } from 'axios';
import type { Session } from '@/features/auth/types';
import { getErrorCode, getErrorMessage } from '@/lib/errors';
import { useAuthStore } from '@/stores/auth.store';

// The server's success body. `meta` is only on paginated lists.
export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: { page: number; limit: number; total: number; totalPages: number };
}

// Every request goes through this instance. withCredentials sends the httpOnly `rt` cookie.
export const api = axios.create({ baseURL: '/api/v1', withCredentials: true });

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/*
 * One refresh at a time. Every caller that arrives while a refresh is running gets the same
 * promise. Two refreshes with the same cookie would look like token theft to the server
 * (reuse detection) and log the user out. In development, React StrictMode runs the
 * start-up effect twice, so this matters even with a single page.
 */
let refreshPromise: Promise<Session> | null = null;

export function refreshSession(): Promise<Session> {
  refreshPromise ??= api
    .post<ApiSuccess<Session>>('/auth/refresh')
    .then((res) => {
      const { accessToken, user } = res.data.data;
      useAuthStore.getState().setSession(accessToken, user);
      return res.data.data;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

// Marks a request we already retried, so a second 401 can't loop forever.
type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.response || !error.config) throw error;
    const config: RetryableConfig = error.config;
    const status = error.response.status;

    // Blocked users are logged out. ProtectedRoute then sends them to /login, which shows the reason.
    if (status === 403 && getErrorCode(error) === 'ACCOUNT_BLOCKED') {
      useAuthStore.getState().clear(getErrorMessage(error));
      throw error;
    }

    // An expired access token: get a new one and replay the request once.
    // /auth/ calls are skipped: a 401 there means wrong credentials or no cookie, not an old token.
    const isAuthUrl = config.url?.startsWith('/auth/') ?? false;
    if (status === 401 && !isAuthUrl && !config._retry) {
      config._retry = true;
      try {
        await refreshSession();
      } catch (refreshError) {
        // The session is over. Clearing the store makes ProtectedRoute redirect to /login.
        // A blocked user was already cleared above with the reason; keep that reason.
        if (getErrorCode(refreshError) !== 'ACCOUNT_BLOCKED') useAuthStore.getState().clear();
        throw refreshError;
      }
      return api(config);
    }

    throw error;
  },
);
