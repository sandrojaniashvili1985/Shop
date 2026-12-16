import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { getFieldErrors } from '@/api/client';

/**
 * Copies server-side validation details (`{ field: [message] }`) onto matching form fields.
 * `fieldMap` lets callers map server paths (e.g. `shippingAddress.phone`) to form field names.
 * Returns true when at least one field error was applied.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
  fieldMap: Record<string, Path<T>> = {},
) {
  const details = getFieldErrors(error);
  if (!details) return false;
  let applied = false;
  for (const [key, messages] of Object.entries(details)) {
    const target = fieldMap[key] ?? (fields as readonly string[]).find((f) => f === key);
    if (target && messages[0]) {
      setError(target as Path<T>, { type: 'server', message: messages[0] }, { shouldFocus: !applied });
      applied = true;
    }
  }
  return applied;
}
