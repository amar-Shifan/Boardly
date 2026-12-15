import { toast } from 'sonner';
import { getErrorMessage, getRequestId } from '@/lib/errors';

/** An error toast. The request id lets us find the matching line in the server logs. */
export function showErrorToast(err: unknown): void {
  const requestId = getRequestId(err);
  toast.error(getErrorMessage(err), requestId ? { description: `Request ID: ${requestId}` } : {});
}
