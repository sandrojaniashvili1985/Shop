import { MAX_CART_QUANTITY, type CartItemInput, type CartLine } from '@shop/shared';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { productSummaryInclude, toProductSummary, toVariant } from '../../lib/mappers';
import { prisma } from '../../lib/prisma';

const cartInclude = { product: { include: productSummaryInclude }, variant: true } as const;

async function loadProduct(productId: string) {
  return prisma.product.findFirst({
    where: { id: productId, isActive: true },
    include: { ...productSummaryInclude, variants: true },
  });
}

type LoadedProduct = NonNullable<Awaited<ReturnType<typeof loadProduct>>>;

interface Resolved {
  product: LoadedProduct;
  variant: LoadedProduct['variants'][number] | null;
  available: number;
}

/** Validates the product/variant combination; throws 404/400 on invalid input. */
function resolveLine(product: LoadedProduct | null, variantId: string | null | undefined): Resolved {
  if (!product) throw notFound('Product not found');
  if (product.variants.length > 0) {
    if (!variantId) throw badRequest(`Please select an option for "${product.name}"`, { variantId: ['Variant is required'] });
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant) throw notFound('Selected option is not available');
    return { product, variant, available: variant.stock };
  }
  return { product, variant: null, available: product.stock };
}

const clamp = (quantity: number, available: number) => Math.max(0, Math.min(quantity, MAX_CART_QUANTITY, available));

function lineName(r: Resolved) {
  const label = r.variant ? [r.variant.color, r.variant.size].filter(Boolean).join(' / ') : '';
  return label ? `${r.product.name} (${label})` : r.product.name;
}

export async function getCart(userId: string): Promise<CartLine[]> {
  const items = await prisma.cartItem.findMany({
    where: { userId, product: { isActive: true } },
    include: cartInclude,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  return items.map((i) => ({
    id: i.id,
    productId: i.productId,
    variantId: i.variantId,
    quantity: i.quantity,
    product: toProductSummary(i.product),
    variant: i.variant ? toVariant(i.variant) : null,
  }));
}

async function upsertLine(userId: string, resolved: Resolved, addQuantity: number) {
  const variantId = resolved.variant?.id ?? null;
  const existing = await prisma.cartItem.findFirst({ where: { userId, productId: resolved.product.id, variantId } });
  const quantity = clamp((existing?.quantity ?? 0) + addQuantity, resolved.available);
  if (existing) {
    await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity } });
  } else {
    await prisma.cartItem.create({ data: { userId, productId: resolved.product.id, variantId, quantity } });
  }
}

export async function addItem(userId: string, input: CartItemInput) {
  const resolved = resolveLine(await loadProduct(input.productId), input.variantId);
  if (resolved.available <= 0) throw conflict(`"${lineName(resolved)}" is out of stock`);
  await upsertLine(userId, resolved, input.quantity);
  return getCart(userId);
}

export async function updateItem(userId: string, id: string, quantity: number) {
  const item = await prisma.cartItem.findFirst({ where: { id, userId } });
  if (!item) throw notFound('Cart item not found');
  const resolved = resolveLine(await loadProduct(item.productId), item.variantId);
  if (resolved.available <= 0) throw conflict(`"${lineName(resolved)}" is out of stock`);
  await prisma.cartItem.update({ where: { id }, data: { quantity: clamp(quantity, resolved.available) } });
  return getCart(userId);
}

export async function removeItem(userId: string, id: string) {
  const { count } = await prisma.cartItem.deleteMany({ where: { id, userId } });
  if (count === 0) throw notFound('Cart item not found');
  return getCart(userId);
}

export async function clearCart(userId: string) {
  await prisma.cartItem.deleteMany({ where: { userId } });
}

/** Combines duplicate (productId, variantId) lines, summing their quantities. */
function combine(items: CartItemInput[]) {
  const map = new Map<string, { productId: string; variantId: string | null; quantity: number }>();
  for (const item of items) {
    const key = `${item.productId}:${item.variantId ?? ''}`;
    const existing = map.get(key);
    if (existing) existing.quantity += item.quantity;
    else map.set(key, { productId: item.productId, variantId: item.variantId ?? null, quantity: item.quantity });
  }
  return [...map.values()];
}

async function loadProducts(ids: string[]) {
  const products = await prisma.product.findMany({
    where: { id: { in: [...new Set(ids)] }, isActive: true },
    include: { ...productSummaryInclude, variants: true },
  });
  return new Map(products.map((p) => [p.id, p]));
}

function tryResolve(product: LoadedProduct | undefined, variantId: string | null) {
  try {
    return resolveLine(product ?? null, variantId);
  } catch {
    return null;
  }
}

export async function mergeCart(userId: string, items: CartItemInput[]) {
  const lines = combine(items);
  const products = await loadProducts(lines.map((l) => l.productId));
  for (const line of lines) {
    const resolved = tryResolve(products.get(line.productId), line.variantId);
    if (!resolved || resolved.available <= 0) continue;
    await upsertLine(userId, resolved, line.quantity);
  }
  return getCart(userId);
}

export async function previewCart(items: CartItemInput[]): Promise<CartLine[]> {
  const lines = combine(items);
  const products = await loadProducts(lines.map((l) => l.productId));
  return lines.flatMap((line) => {
    const resolved = tryResolve(products.get(line.productId), line.variantId);
    if (!resolved) return [];
    const quantity = resolved.available > 0 ? clamp(line.quantity, resolved.available) : Math.min(line.quantity, MAX_CART_QUANTITY);
    return [
      {
        id: `${line.productId}:${resolved.variant?.id ?? ''}`,
        productId: line.productId,
        variantId: resolved.variant?.id ?? null,
        quantity,
        product: toProductSummary(resolved.product),
        variant: resolved.variant ? toVariant(resolved.variant) : null,
      },
    ];
  });
}
