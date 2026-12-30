import type { Prisma } from '@prisma/client';
import type { AdminBrandInput, AdminCategoryInput, Brand, Category } from '@shop/shared';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { toBrand, toCategory } from '../../lib/mappers';
import { prisma } from '../../lib/prisma';
import { slugify, uniqueSlug } from '../../lib/slugify';
import { listBrands as listBrandsWithCounts } from '../brands/brands.service';
import { descendantIds, loadCategoryTree } from '../categories/categories.service';

/* --------------------------- Categories --------------------------- */

const adminCategory = (c: Prisma.CategoryGetPayload<{ include: { _count: { select: { products: true } } } }>): Category => ({
  ...toCategory(c, { productCount: c._count.products, children: [] }),
  nameKa: c.nameKa,
  descriptionKa: c.descriptionKa,
});

async function categoryWithCount(id: string): Promise<Category> {
  const c = await prisma.category.findUnique({ where: { id }, include: { _count: { select: { products: true } } } });
  if (!c) throw notFound('Category not found');
  return adminCategory(c);
}

export async function listCategories(): Promise<Category[]> {
  const records = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  return records.map(adminCategory);
}

async function categorySlug(input: AdminCategoryInput, currentId?: string) {
  const taken = async (slug: string) =>
    Boolean(await prisma.category.findFirst({ where: { slug, ...(currentId && { id: { not: currentId } }) }, select: { id: true } }));
  if (input.slug) {
    if (await taken(input.slug)) throw conflict('Another category already uses this slug');
    return input.slug;
  }
  if (currentId) {
    const current = await prisma.category.findUnique({ where: { id: currentId }, select: { slug: true } });
    if (current) return current.slug;
  }
  return uniqueSlug(slugify(input.name), taken);
}

const categoryFields = (input: AdminCategoryInput, slug: string) => ({
  name: input.name,
  slug,
  description: input.description || null,
  nameKa: input.nameKa || null,
  descriptionKa: input.descriptionKa || null,
  image: input.image || null,
  parentId: input.parentId || null,
  sortOrder: input.sortOrder,
});

async function assertParent(parentId: string | null | undefined, currentId?: string) {
  if (!parentId) return;
  const tree = await loadCategoryTree();
  if (!tree.byId.has(parentId)) throw badRequest('Parent category not found', { parentId: ['Parent category not found'] });
  if (currentId && descendantIds(tree, currentId).includes(parentId)) {
    throw badRequest('A category cannot be moved under itself or one of its subcategories', {
      parentId: ['Invalid parent category'],
    });
  }
}

export async function createCategory(input: AdminCategoryInput) {
  await assertParent(input.parentId);
  const created = await prisma.category.create({ data: categoryFields(input, await categorySlug(input)) });
  return categoryWithCount(created.id);
}

export async function updateCategory(id: string, input: AdminCategoryInput) {
  if (!(await prisma.category.findUnique({ where: { id }, select: { id: true } }))) throw notFound('Category not found');
  await assertParent(input.parentId, id);
  await prisma.category.update({ where: { id }, data: categoryFields(input, await categorySlug(input, id)) });
  return categoryWithCount(id);
}

export async function deleteCategory(id: string) {
  const c = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true, children: true } } },
  });
  if (!c) throw notFound('Category not found');
  if (c._count.products > 0) throw conflict('This category still has products. Move or delete them first.');
  if (c._count.children > 0) throw conflict('This category has subcategories. Delete or move them first.');
  await prisma.category.delete({ where: { id } });
}

/* ----------------------------- Brands ----------------------------- */

export const listBrands = () => listBrandsWithCounts({ activeOnly: false });

async function brandWithCount(id: string): Promise<Brand> {
  const b = await prisma.brand.findUnique({ where: { id }, include: { _count: { select: { products: true } } } });
  if (!b) throw notFound('Brand not found');
  return toBrand(b, b._count.products);
}

async function assertBrandNameFree(name: string, currentId?: string) {
  const existing = await prisma.brand.findFirst({
    where: { name: { equals: name, mode: 'insensitive' }, ...(currentId && { id: { not: currentId } }) },
    select: { id: true },
  });
  if (existing) throw conflict('A brand with this name already exists');
}

const brandSlug = (name: string, currentId?: string) =>
  uniqueSlug(slugify(name), async (slug) =>
    Boolean(await prisma.brand.findFirst({ where: { slug, ...(currentId && { id: { not: currentId } }) }, select: { id: true } })),
  );

export async function createBrand(input: AdminBrandInput) {
  await assertBrandNameFree(input.name);
  const brand = await prisma.brand.create({
    data: { name: input.name, slug: await brandSlug(input.name), logo: input.logo || null },
  });
  return brandWithCount(brand.id);
}

export async function updateBrand(id: string, input: AdminBrandInput) {
  const existing = await prisma.brand.findUnique({ where: { id } });
  if (!existing) throw notFound('Brand not found');
  await assertBrandNameFree(input.name, id);
  const slug = existing.name === input.name ? existing.slug : await brandSlug(input.name, id);
  await prisma.brand.update({ where: { id }, data: { name: input.name, slug, logo: input.logo || null } });
  return brandWithCount(id);
}

export async function deleteBrand(id: string) {
  const b = await prisma.brand.findUnique({ where: { id }, include: { _count: { select: { products: true } } } });
  if (!b) throw notFound('Brand not found');
  if (b._count.products > 0) throw conflict('This brand still has products. Reassign or delete them first.');
  await prisma.brand.delete({ where: { id } });
}
