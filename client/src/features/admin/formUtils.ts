import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { getErrorMessage, getFieldErrors } from '@/api/client';
import { t } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';

/** Maps API validation `details` onto form fields and toasts the error message. */
export function applyServerErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>, fallback = t('Could not save changes')) {
  const fieldErrors = getFieldErrors(error);
  if (fieldErrors) {
    let first = true;
    for (const [field, messages] of Object.entries(fieldErrors)) {
      if (!messages?.length) continue;
      setError(field as FieldPath<T>, { type: 'server', message: messages[0] }, { shouldFocus: first });
      first = false;
    }
  }
  toast.error(getErrorMessage(error, fallback));
}
