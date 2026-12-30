import type { Category as CategoryRecord } from '@prisma/client';
import type { Category } from '@shop/shared';
import { notFound } from '../../lib/errors';
import { localized } from '../../lib/lang';
import { toCategory } from '../../lib/mappers';
import { prisma } from '../../lib/prisma';

export interface CategoryTree {
  all: CategoryRecord[];
  byId: Map<string, CategoryRecord>;
  bySlug: Map<string, CategoryRecord>;
  childrenOf: Map<string | null, CategoryRecord[]>;
}

const sortCategories = (a: CategoryRecord, b: CategoryRecord) =>
  a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);

export async function loadCategoryTree(): Promise<CategoryTree> {
  const all = await prisma.category.findMany();
  all.sort(sortCategories);
  const byId = new Map(all.map((c) => [c.id, c]));
  const bySlug = new Map(all.map((c) => [c.slug, c]));
  const childrenOf = new Map<string | null, CategoryRecord[]>();
  for (const c of all) {
    const key = c.parentId && byId.has(c.parentId) ? c.parentId : null;
    const list = childrenOf.get(key) ?? [];
    list.push(c);
    childrenOf.set(key, list);
  }
  return { all, byId, bySlug, childrenOf };
}

/** The category id plus the ids of all its descendants. */
export function descendantIds(tree: CategoryTree, id: string): string[] {
  const result: string[] = [];
  const stack = [id];
  const seen = new Set<string>();
  while (stack.length) {
    const current = stack.pop()!;
    if (seen.has(current)) continue;
    seen.add(current);
    result.push(current);
    for (const child of tree.childrenOf.get(current) ?? []) stack.push(child.id);
  }
  return result;
}

/** Root-first chain of ancestors, including the category itself. */
export function ancestors(tree: CategoryTree, id: string): CategoryRecord[] {
  const chain: CategoryRecord[] = [];
  const seen = new Set<string>();
  let current = tree.byId.get(id);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.unshift(current);
    current = current.parentId ? tree.byId.get(current.parentId) : undefined;
  }
  return chain;
}

/** Number of active products directly assigned to each category. */
export async function activeProductCounts() {
  const groups = await prisma.product.groupBy({ by: ['categoryId'], where: { isActive: true }, _count: { _all: true } });
  return new Map(groups.map((g) => [g.categoryId, g._count._all]));
}

/** Builds the nested `Category` DTO for a node; productCount includes all descendants. */
export function buildNode(tree: CategoryTree, counts: Map<string, number>, record: CategoryRecord): Category {
  const children = (tree.childrenOf.get(record.id) ?? []).map((c) => buildNode(tree, counts, c));
  const own = counts.get(record.id) ?? 0;
  const productCount = own + children.reduce((sum, c) => sum + (c.productCount ?? 0), 0);
  return toCategory(record, { productCount, children });
}

export async function getCategoryTree(): Promise<Category[]> {
  const [tree, counts] = await Promise.all([loadCategoryTree(), activeProductCounts()]);
  return (tree.childrenOf.get(null) ?? []).map((c) => buildNode(tree, counts, c));
}

export async function resolveCategory(slug: string, tree?: CategoryTree) {
  const t = tree ?? (await loadCategoryTree());
  const record = t.bySlug.get(slug);
  if (!record) throw notFound('Category not found');
  const counts = await activeProductCounts();
  const node = buildNode(t, counts, record);
  const breadcrumbs = ancestors(t, record.id).map((c) => ({ name: localized(c.name, c.nameKa), slug: c.slug }));
  return { ...node, breadcrumbs };
}
