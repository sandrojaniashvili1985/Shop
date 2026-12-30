import { Prisma } from '@prisma/client';
import {
  DELIVERY_METHODS,
  NEW_ARRIVAL_DAYS,
  discountPercent,
  type Address,
  type AdminCoupon,
  type AdminProductDetail,
  type Brand,
  type Category,
  type ContactMessage,
  type DeliveryMethodId,
  type Order,
  type OrderItem,
  type ProductDetail,
  type ProductSpec,
  type ProductSummary,
  type ProductVariant,
  type Review,
  type User,
} from '@shop/shared';
import { localized } from './lang';

type Decimalish = Prisma.Decimal | number | string;

export const toMoney = (value: Decimalish) => Math.round(Number(value) * 100) / 100;
export const toMoneyOrNull = (value: Decimalish | null | undefined) => (value == null ? null : toMoney(value));

const DAY_MS = 24 * 60 * 60 * 1000;
export const newArrivalCutoff = () => new Date(Date.now() - NEW_ARRIVAL_DAYS * DAY_MS);

/* ----------------------------- Users ----------------------------- */

type UserRecord = Prisma.UserGetPayload<object>;

export function toUser(u: UserRecord): User {
  return {
    id: u.id,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    phone: u.phone,
    role: u.role,
    avatarUrl: u.avatarUrl,
    createdAt: u.createdAt.toISOString(),
  };
}

export function toAddress(a: Prisma.AddressGetPayload<object>): Address {
  return {
    id: a.id,
    label: a.label,
    fullName: a.fullName,
    phone: a.phone,
    line1: a.line1,
    line2: a.line2,
    city: a.city,
    state: a.state,
    postalCode: a.postalCode,
    country: a.country,
    isDefault: a.isDefault,
  };
}

/* ---------------------------- Catalog ---------------------------- */

export function toCategory(
  c: Prisma.CategoryGetPayload<object>,
  extra: { productCount?: number; children?: Category[] } = {},
): Category {
  const result: Category = {
    id: c.id,
    name: localized(c.name, c.nameKa),
    slug: c.slug,
    description: localized(c.description, c.descriptionKa),
    image: c.image,
    parentId: c.parentId,
    sortOrder: c.sortOrder,
    children: extra.children ?? [],
  };
  if (extra.productCount !== undefined) result.productCount = extra.productCount;
  return result;
}

export function toBrand(b: Prisma.BrandGetPayload<object>, productCount?: number): Brand {
  const result: Brand = { id: b.id, name: b.name, slug: b.slug, logo: b.logo };
  if (productCount !== undefined) result.productCount = productCount;
  return result;
}

export const productSummaryInclude = {
  images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], take: 2 },
  brand: { select: { id: true, name: true, slug: true } },
  category: { select: { id: true, name: true, nameKa: true, slug: true } },
  _count: { select: { variants: true } },
} satisfies Prisma.ProductInclude;

export type ProductSummaryRecord = Prisma.ProductGetPayload<{ include: typeof productSummaryInclude }>;

export const productDetailInclude = {
  images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
  variants: { orderBy: { id: 'asc' } },
  brand: { select: { id: true, name: true, slug: true } },
  category: { select: { id: true, name: true, nameKa: true, slug: true } },
  _count: { select: { variants: true } },
} satisfies Prisma.ProductInclude;

export type ProductDetailRecord = Prisma.ProductGetPayload<{ include: typeof productDetailInclude }>;

export function toProductSummary(p: ProductSummaryRecord): ProductSummary {
  const price = toMoney(p.price);
  const compareAtPrice = toMoneyOrNull(p.compareAtPrice);
  return {
    id: p.id,
    slug: p.slug,
    name: localized(p.name, p.nameKa),
    shortDescription: localized(p.shortDescription, p.shortDescriptionKa),
    price,
    compareAtPrice,
    discountPercent: discountPercent(price, compareAtPrice),
    stock: p.stock,
    ratingAvg: p.ratingAvg,
    reviewCount: p.reviewCount,
    soldCount: p.soldCount,
    isFeatured: p.isFeatured,
    isNew: p.createdAt >= newArrivalCutoff(),
    image: p.images[0]?.url ?? '',
    hoverImage: p.images[1]?.url ?? null,
    brand: p.brand,
    category: { id: p.category.id, name: localized(p.category.name, p.category.nameKa), slug: p.category.slug },
    hasVariants: p._count.variants > 0,
    createdAt: p.createdAt.toISOString(),
  };
}

export function toVariant(v: Prisma.ProductVariantGetPayload<object>): ProductVariant {
  return { id: v.id, color: v.color, colorHex: v.colorHex, size: v.size, sku: v.sku, stock: v.stock };
}

export function variantLabel(v: { color: string | null; size: string | null } | null | undefined) {
  if (!v) return null;
  const label = [v.color, v.size].filter(Boolean).join(' / ');
  return label || null;
}

function parseSpecs(specs: Prisma.JsonValue): ProductSpec[] {
  if (!Array.isArray(specs)) return [];
  return specs.flatMap((s) => {
    if (s && typeof s === 'object' && !Array.isArray(s) && 'key' in s && 'value' in s) {
      return [{ key: String(s.key), value: String(s.value) }];
    }
    return [];
  });
}

export function toProductDetail(
  p: ProductDetailRecord,
  extra: {
    breadcrumbs: { id: string; name: string; slug: string }[];
    ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number>;
  },
): ProductDetail {
  return {
    ...toProductSummary(p),
    description: localized(p.description, p.descriptionKa),
    images: p.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt })),
    variants: p.variants.map(toVariant),
    specs: parseSpecs(p.specs),
    breadcrumbs: extra.breadcrumbs,
    ratingBreakdown: extra.ratingBreakdown,
    isActive: p.isActive,
  };
}

export function toAdminProductDetail(
  p: ProductDetailRecord,
  extra: Parameters<typeof toProductDetail>[1],
): AdminProductDetail {
  return {
    ...toProductDetail(p, extra),
    nameKa: p.nameKa,
    shortDescriptionKa: p.shortDescriptionKa,
    descriptionKa: p.descriptionKa,
    categoryId: p.categoryId,
    brandId: p.brandId,
  };
}

/* ----------------------------- Reviews ---------------------------- */

export const reviewInclude = { user: { select: { firstName: true, lastName: true } } } satisfies Prisma.ReviewInclude;
export type ReviewRecord = Prisma.ReviewGetPayload<{ include: typeof reviewInclude }>;

export function toReview(r: ReviewRecord): Review {
  return {
    id: r.id,
    rating: r.rating,
    title: r.title,
    comment: r.comment,
    isVerifiedPurchase: r.isVerifiedPurchase,
    helpfulCount: r.helpfulCount,
    createdAt: r.createdAt.toISOString(),
    author: { firstName: r.user.firstName, lastInitial: r.user.lastName.charAt(0).toUpperCase() },
  };
}

/* ----------------------------- Orders ----------------------------- */

export const orderInclude = {
  items: { orderBy: { id: 'asc' } },
  user: { select: { id: true, email: true, firstName: true, lastName: true } },
} satisfies Prisma.OrderInclude;
export type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

function toOrderItem(i: Prisma.OrderItemGetPayload<object>): OrderItem {
  const unitPrice = toMoney(i.unitPrice);
  return {
    id: i.id,
    productId: i.productId,
    variantId: i.variantId,
    productSlug: i.productSlug,
    name: i.name,
    image: i.image,
    variantLabel: i.variantLabel,
    unitPrice,
    quantity: i.quantity,
    lineTotal: toMoney(unitPrice * i.quantity),
  };
}

function toShippingAddress(json: Prisma.JsonValue): Order['shippingAddress'] {
  const a = (json && typeof json === 'object' && !Array.isArray(json) ? json : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    fullName: str(a.fullName),
    phone: str(a.phone),
    line1: str(a.line1),
    line2: typeof a.line2 === 'string' && a.line2 ? a.line2 : null,
    city: str(a.city),
    state: str(a.state),
    postalCode: str(a.postalCode),
    country: str(a.country),
  };
}

export function toOrder(o: OrderRecord, { withCustomer = false } = {}): Order {
  const method = DELIVERY_METHODS.find((m) => m.id === o.deliveryMethod) ?? DELIVERY_METHODS[0];
  const estimatedDelivery = new Date(o.createdAt.getTime() + method.maxDays * DAY_MS);
  const order: Order = {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    email: o.email,
    subtotal: toMoney(o.subtotal),
    discount: toMoney(o.discount),
    shipping: toMoney(o.shipping),
    tax: toMoney(o.tax),
    total: toMoney(o.total),
    couponCode: o.couponCode,
    deliveryMethod: method.id as DeliveryMethodId,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    paymentLast4: o.paymentLast4,
    paymentBrand: o.paymentBrand,
    installmentMonths: o.installmentMonths,
    paymentUrl:
      o.paymentStatus === 'PENDING' && o.status === 'PENDING' && o.paymentExpiresAt && o.paymentExpiresAt > new Date() ? o.paymentUrl : null,
    notes: o.notes,
    shippingAddress: toShippingAddress(o.shippingAddress),
    items: o.items.map(toOrderItem),
    estimatedDelivery: estimatedDelivery.toISOString(),
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  };
  if (withCustomer && o.user) order.customer = o.user;
  return order;
}

/* ------------------------------ Misc ----------------------------- */

export function toAdminCoupon(c: Prisma.CouponGetPayload<{ include: { _count: { select: { orders: true } } } }>): AdminCoupon {
  return {
    id: c.id,
    code: c.code,
    type: c.type,
    value: toMoney(c.value),
    minSubtotal: toMoneyOrNull(c.minSubtotal),
    isActive: c.isActive,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    usageCount: c._count.orders,
    createdAt: c.createdAt.toISOString(),
  };
}

export function toContactMessage(m: Prisma.ContactMessageGetPayload<object>): ContactMessage {
  return {
    id: m.id,
    name: m.name,
    email: m.email,
    subject: m.subject,
    message: m.message,
    isRead: m.isRead,
    createdAt: m.createdAt.toISOString(),
  };
}
