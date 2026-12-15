import { isAxiosError } from 'axios';

// The server's error body: { success: false, error: { code, message, fields?, requestId } }
export interface ApiError {
  code: string;
  message: string;
  fields?: Record<string, string>;
  requestId: string;
  retryAfter?: number;
}

interface ApiErrorBody {
  success: false;
  error: ApiError;
}

/** The API error inside a failed axios request, or null for anything else (network down, a bug…). */
export function getApiError(err: unknown): ApiError | null {
  if (!isAxiosError<ApiErrorBody>(err)) return null;
  const body = err.response?.data;
  if (typeof body !== 'object' || body === null || body.success !== false) return null;
  return body.error;
}

/** A message that is safe to show the user. */
export function getErrorMessage(err: unknown): string {
  const apiError = getApiError(err);
  if (apiError) return apiError.message;
  if (isAxiosError(err) && !err.response) {
    return "Can't reach the server. Check your connection and try again.";
  }
  return 'Something went wrong. Please try again.';
}

/** Per-field messages from a VALIDATION_ERROR, e.g. { email: 'Enter a valid email' }. */
export function getFieldErrors(err: unknown): Record<string, string> {
  return getApiError(err)?.fields ?? {};
}

export function getErrorCode(err: unknown): string | null {
  return getApiError(err)?.code ?? null;
}

/** The BRD-XXXXXX id the server logged; shown in toasts so a bug report can be traced. */
export function getRequestId(err: unknown): string | null {
  return getApiError(err)?.requestId ?? null;
}
