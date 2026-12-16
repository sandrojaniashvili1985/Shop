import type { CouponType, Role } from '@prisma/client';
import { hashPassword } from '../../src/lib/password';
import { prisma } from '../../src/lib/prisma';

let seq = 0;
const next = () => ++seq;

export const DEFAULT_PASSWORD = 'Password123';

export async function createCategoryTree() {
  const electronics = await prisma.category.create({ data: { name: 'Electronics', slug: 'electronics', sortOrder: 1 } });
  const phones = await prisma.category.create({
    data: { name: 'Phones', slug: 'phones', parentId: electronics.id, sortOrder: 1 },
  });
  const smartphones = await prisma.category.create({
    data: { name: 'Smartphones', slug: 'smartphones', parentId: phones.id, sortOrder: 1 },
  });
  const laptops = await prisma.category.create({
    data: { name: 'Laptops', slug: 'laptops', parentId: electronics.id, sortOrder: 2 },
  });
  const fashion = await prisma.category.create({ data: { name: 'Fashion', slug: 'fashion', sortOrder: 2 } });
  return { electronics, phones, smartphones, laptops, fashion };
}

export async function createBrand(name = `Brand ${next()}`) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return prisma.brand.create({ data: { name, slug } });
}

export interface ProductFactoryInput {
  name?: string;
  categoryId: string;
  brandId: string;
  price?: number;
  compareAtPrice?: number | null;
  stock?: number;
  ratingAvg?: number;
  reviewCount?: number;
  soldCount?: number;
  viewCount?: number;
  isActive?: boolean;
  isFeatured?: boolean;
  createdAt?: Date;
  shortDescription?: string;
  variants?: { color?: string; size?: string; stock: number }[];
}

export async function createProduct(input: ProductFactoryInput) {
  const n = next();
  const name = input.name ?? `Product ${n}`;
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${n}`;
  const variants = input.variants ?? [];
  return prisma.product.create({
    data: {
      name,
      slug,
      shortDescription: input.shortDescription ?? `Short description for ${name}`,
      description: `A long description for ${name}.`,
      price: input.price ?? 50,
      compareAtPrice: input.compareAtPrice ?? null,
      stock: variants.length ? variants.reduce((s, v) => s + v.stock, 0) : (input.stock ?? 10),
      ratingAvg: input.ratingAvg ?? 0,
      reviewCount: input.reviewCount ?? 0,
      soldCount: input.soldCount ?? 0,
      viewCount: input.viewCount ?? 0,
      isActive: input.isActive ?? true,
      isFeatured: input.isFeatured ?? false,
      categoryId: input.categoryId,
      brandId: input.brandId,
      specs: [{ key: 'Material', value: 'Aluminium' }],
      ...(input.createdAt && { createdAt: input.createdAt }),
      images: {
        create: [
          { url: `/uploads/${slug}-1.jpg`, alt: name, sortOrder: 0 },
          { url: `/uploads/${slug}-2.jpg`, alt: name, sortOrder: 1 },
        ],
      },
      variants: {
        create: variants.map((v, i) => ({
          color: v.color ?? null,
          size: v.size ?? null,
          stock: v.stock,
          sku: `${slug.toUpperCase()}-V${i}`,
        })),
      },
    },
    include: { variants: { orderBy: { sku: 'asc' } } },
  });
}

export async function createCoupon(input: {
  code: string;
  type?: CouponType;
  value?: number;
  minSubtotal?: number | null;
  isActive?: boolean;
  expiresAt?: Date | null;
}) {
  return prisma.coupon.create({
    data: {
      code: input.code,
      type: input.type ?? 'PERCENT',
      value: input.value ?? 10,
      minSubtotal: input.minSubtotal ?? null,
      isActive: input.isActive ?? true,
      expiresAt: input.expiresAt ?? null,
    },
  });
}

export async function createUser(input: { email?: string; password?: string; role?: Role; firstName?: string } = {}) {
  const n = next();
  return prisma.user.create({
    data: {
      email: input.email ?? `user${n}@example.com`,
      passwordHash: await hashPassword(input.password ?? DEFAULT_PASSWORD),
      firstName: input.firstName ?? 'Test',
      lastName: 'User',
      role: input.role ?? 'USER',
    },
  });
}

export const createAdmin = (input: { email?: string; password?: string } = {}) =>
  createUser({ ...input, role: 'ADMIN', firstName: 'Admin' });

/** Base catalog used by most suites. */
export async function seedCatalog() {
  const categories = await createCategoryTree();
  const acme = await createBrand('Acme');
  const globex = await createBrand('Globex');
  return { categories, acme, globex };
}
