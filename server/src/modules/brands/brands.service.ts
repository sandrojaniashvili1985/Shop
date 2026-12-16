import type { Brand } from '@shop/shared';
import { toBrand } from '../../lib/mappers';
import { prisma } from '../../lib/prisma';

export async function listBrands({ activeOnly = true } = {}): Promise<Brand[]> {
  const [brands, groups] = await Promise.all([
    prisma.brand.findMany({ orderBy: { name: 'asc' } }),
    prisma.product.groupBy({
      by: ['brandId'],
      where: activeOnly ? { isActive: true } : {},
      _count: { _all: true },
    }),
  ]);
  const counts = new Map(groups.map((g) => [g.brandId, g._count._all]));
  return brands.map((b) => toBrand(b, counts.get(b.id) ?? 0));
}
