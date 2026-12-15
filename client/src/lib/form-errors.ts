import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { getFieldErrors } from '@/lib/errors';
import { showErrorToast } from '@/lib/toast';

/**
 * Shows a failed submit to the user. Server `fields` errors whose name matches one of the
 * form's inputs go under that input; anything else (rate limit, server error, a field the form
 * doesn't have) becomes a toast, so no error is ever silently dropped.
 */
export function handleFormError<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  fieldNames: readonly Path<T>[],
): void {
  const fields = Object.entries(getFieldErrors(err));
  let everyErrorShown = fields.length > 0;

  for (const [name, message] of fields) {
    const field = fieldNames.find((fieldName) => fieldName === name);
    if (field) setError(field, { type: 'server', message });
    else everyErrorShown = false;
  }

  if (!everyErrorShown) showErrorToast(err);
}
