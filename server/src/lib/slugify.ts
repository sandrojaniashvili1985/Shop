export function slugify(input: string) {
  const slug = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  return slug || 'item';
}

/** Returns `base`, or `base-2`, `base-3`… — the first candidate for which `exists` resolves false. */
export async function uniqueSlug(base: string, exists: (slug: string) => Promise<boolean>) {
  let candidate = base;
  for (let i = 2; await exists(candidate); i++) candidate = `${base}-${i}`;
  return candidate;
}
