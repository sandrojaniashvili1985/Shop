import { slugify as toSlug } from '@shop/shared';

export const slugify = (input: string) => toSlug(input) || 'item';

/** Returns `base`, or `base-2`, `base-3`… — the first candidate for which `exists` resolves false. */
export async function uniqueSlug(base: string, exists: (slug: string) => Promise<boolean>) {
  let candidate = base;
  for (let i = 2; await exists(candidate); i++) candidate = `${base}-${i}`;
  return candidate;
}
