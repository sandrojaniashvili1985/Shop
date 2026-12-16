import type { Category, Order } from '@shop/shared';

export function slugify(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function initials(first?: string | null, last?: string | null, fallback = '?') {
  const value = `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase();
  return value || fallback;
}

export interface FlatCategory extends Category {
  depth: number;
  path: string;
}

/** Turns the flat admin category list into a depth-first ordered list (parents directly followed by their children). */
export function flattenCategoryTree(categories: Category[]): FlatCategory[] {
  const byParent = new Map<string | null, Category[]>();
  const ids = new Set(categories.map((c) => c.id));
  for (const c of categories) {
    const parent = c.parentId && ids.has(c.parentId) ? c.parentId : null;
    const list = byParent.get(parent) ?? [];
    list.push(c);
    byParent.set(parent, list);
  }
  for (const list of byParent.values()) list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  const result: FlatCategory[] = [];
  const visit = (parentId: string | null, depth: number, path: string) => {
    for (const c of byParent.get(parentId) ?? []) {
      const currentPath = path ? `${path} › ${c.name}` : c.name;
      result.push({ ...c, depth, path: currentPath });
      visit(c.id, depth + 1, currentPath);
    }
  };
  visit(null, 0, '');
  return result;
}

export function descendantIds(categories: Category[], id: string) {
  const result = new Set<string>([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of categories) {
      if (c.parentId && result.has(c.parentId) && !result.has(c.id)) {
        result.add(c.id);
        changed = true;
      }
    }
  }
  return result;
}

export function categoryOptionLabel(c: FlatCategory) {
  return `${'\u00A0\u00A0\u00A0'.repeat(c.depth)}${c.depth ? '└ ' : ''}${c.name}`;
}

/** `YYYY-MM-DD` (date input) ⇄ ISO string. Expiry dates are treated as the end of the selected local day. */
export function dateInputToIso(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(`${value}T23:59:59`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function isoToDateInput(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const emptyToNull = (value: unknown) => {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

export const customerName = (o: Order) => (o.customer ? `${o.customer.firstName} ${o.customer.lastName}` : o.shippingAddress.fullName);
