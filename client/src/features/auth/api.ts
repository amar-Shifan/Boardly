import { api, type ApiSuccess } from '@/lib/api';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth.store';
import type { Session } from '@/features/auth/types';

// Every auth call the pages make. Each returns the `data` part of the server's response.

interface MessageResult {
  message: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: 'tutor' | 'student';
  timezone: string;
  acceptTerms: true;
}

export async function register(input: RegisterInput) {
  const res = await api.post<ApiSuccess<{ user: { id: string; email: string } }>>(
    '/auth/register',
    input,
  );
  return res.data.data;
}

export async function verifyEmail(input: { email: string; code: string }): Promise<Session> {
  const res = await api.post<ApiSuccess<Session>>('/auth/verify-email', input);
  return res.data.data;
}

export async function resendOtp(input: { email: string }): Promise<MessageResult> {
  const res = await api.post<ApiSuccess<MessageResult>>('/auth/resend-otp', input);
  return res.data.data;
}

export async function login(input: {
  email: string;
  password: string;
  rememberMe: boolean;
}): Promise<Session> {
  const res = await api.post<ApiSuccess<Session>>('/auth/login', input);
  return res.data.data;
}

export async function forgotPassword(input: { email: string }): Promise<MessageResult> {
  const res = await api.post<ApiSuccess<MessageResult>>('/auth/forgot-password', input);
  return res.data.data;
}

export async function resetPassword(input: {
  token: string;
  password: string;
}): Promise<MessageResult> {
  const res = await api.post<ApiSuccess<MessageResult>>('/auth/reset-password', input);
  return res.data.data;
}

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
