import { conflict } from '../../lib/errors';
import type { Tx } from '../../lib/prisma';

export type StockItem = { productId: string | null; variantId: string | null; quantity: number; name: string };

/** Keeps product.stock equal to the sum of its variants' stock (no-op for products without variants). */
async function syncVariantStock(tx: Tx, productId: string) {
  const agg = await tx.productVariant.aggregate({ where: { productId }, _sum: { stock: true }, _count: { _all: true } });
  if (agg._count._all > 0) await tx.product.update({ where: { id: productId }, data: { stock: agg._sum.stock ?? 0 } });
  return agg._count._all > 0;
}

/** Atomically decrements stock (and bumps soldCount); throws 409 if any line no longer has enough stock. */
export async function decrementStock(tx: Tx, items: StockItem[]) {
  for (const item of items) {
    if (!item.productId) continue;
    const outOfStock = conflict(`Sorry, "${item.name}" no longer has enough stock`);
    if (item.variantId) {
      const { count } = await tx.productVariant.updateMany({
        where: { id: item.variantId, productId: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (count === 0) throw outOfStock;
      await syncVariantStock(tx, item.productId);
      await tx.product.update({ where: { id: item.productId }, data: { soldCount: { increment: item.quantity } } });
    } else {
      const { count } = await tx.product.updateMany({
        where: { id: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity }, soldCount: { increment: item.quantity } },
      });
      if (count === 0) throw outOfStock;
    }
  }
}

/** Returns ordered quantities to stock and reverses soldCount. */
export async function restockItems(tx: Tx, items: StockItem[]) {
  for (const item of items) {
    if (!item.productId) continue;
    const product = await tx.product.findUnique({ where: { id: item.productId }, select: { soldCount: true } });
    if (!product) continue;
    if (item.variantId) {
      await tx.productVariant.updateMany({
        where: { id: item.variantId, productId: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
    const hasVariants = await syncVariantStock(tx, item.productId);
    await tx.product.update({
      where: { id: item.productId },
      data: {
        ...(!hasVariants && { stock: { increment: item.quantity } }),
        soldCount: Math.max(0, product.soldCount - item.quantity),
      },
    });
  }
}
