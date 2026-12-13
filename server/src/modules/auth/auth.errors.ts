import { AppError } from '../../shared/errors/app-error.js';
import { ErrorCode } from '../../shared/errors/error-codes.js';

// One wording for login and authenticate; the spec wants the reason in the message.
export function accountBlockedError(reason: string | null): AppError {
  const message = reason
    ? `Your account has been blocked. Reason: ${reason}`
    : 'Your account has been blocked.';
  return new AppError(403, ErrorCode.ACCOUNT_BLOCKED, message);
}
