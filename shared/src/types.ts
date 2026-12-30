import type { CouponType, DeliveryMethodId, OrderStatus, PaymentMethod, PaymentStatus, Role } from './constants';

export interface ApiError {
  message: string;
  code?: string;
  details?: Record<string, string[]>;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

/* ----------------------------- Users ----------------------------- */

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Role;
  avatarUrl: string | null;
  createdAt: string;
}

export interface Address {
  id: string;
  label: string | null;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

/* ---------------------------- Catalog ---------------------------- */

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  /** Georgian texts; sent to the admin panel only. */
  nameKa?: string | null;
  descriptionKa?: string | null;
  image: string | null;
  parentId: string | null;
  sortOrder: number;
  productCount?: number;
  children: Category[];
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  productCount?: number;
}

export interface ProductImage {
  id: string;
  url: string;
  alt: string | null;
}

export interface ProductVariant {
  id: string;
  color: string | null;
  colorHex: string | null;
  size: string | null;
  sku: string;
  stock: number;
}

export interface ProductSummary {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  price: number;
  compareAtPrice: number | null;
  discountPercent: number;
  stock: number;
  ratingAvg: number;
  reviewCount: number;
  soldCount: number;
  isFeatured: boolean;
  isNew: boolean;
  image: string;
  hoverImage: string | null;
  brand: { id: string; name: string; slug: string };
  category: { id: string; name: string; slug: string };
  hasVariants: boolean;
  createdAt: string;
}

export interface ProductSpec {
  key: string;
  value: string;
}

export interface ProductDetail extends ProductSummary {
  description: string;
  images: ProductImage[];
  variants: ProductVariant[];
  specs: ProductSpec[];
  breadcrumbs: { id: string; name: string; slug: string }[];
  ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number>;
  isActive: boolean;
}

export interface ProductFacets {
  brands: { id: string; name: string; slug: string; count: number }[];
  priceRange: { min: number; max: number };
  ratingCounts: Record<1 | 2 | 3 | 4, number>;
  inStockCount: number;
  onSaleCount: number;
}

export interface ProductListResponse extends Paginated<ProductSummary> {
  facets: ProductFacets;
  category: (Omit<Category, 'children'> & { children: Category[]; breadcrumbs: { name: string; slug: string }[] }) | null;
}

export interface SearchSuggestions {
  products: { id: string; slug: string; name: string; image: string; price: number; brand: string }[];
  categories: { id: string; slug: string; name: string; parentName: string | null }[];
  brands: { id: string; slug: string; name: string }[];
}

export interface Review {
  id: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  helpfulCount: number;
  createdAt: string;
  author: { firstName: string; lastInitial: string };
}

export interface Testimonial extends Review {
  product: { slug: string; name: string; image: string };
}

export interface HomeData {
  featuredCategories: Category[];
  trending: ProductSummary[];
  bestSellers: ProductSummary[];
  newArrivals: ProductSummary[];
  deals: ProductSummary[];
  recommended: ProductSummary[];
  brands: Brand[];
  testimonials: Testimonial[];
}

/* ------------------------- Cart / Wishlist ------------------------ */

export interface CartLine {
  id: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  product: ProductSummary;
  variant: ProductVariant | null;
}

export interface CouponResult {
  code: string;
  type: CouponType;
  value: number;
  discount: number;
  description: string;
}

/* ----------------------------- Orders ----------------------------- */

export interface OrderItem {
  id: string;
  productId: string | null;
  variantId: string | null;
  productSlug: string;
  name: string;
  image: string;
  variantLabel: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  email: string;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  couponCode: string | null;
  deliveryMethod: DeliveryMethodId;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  /** Known only after a card payment, when the bank reports the masked card. */
  paymentLast4: string | null;
  paymentBrand: string | null;
  installmentMonths: number | null;
  /** The bank's page, while an online payment can still be completed. */
  paymentUrl: string | null;
  notes: string | null;
  shippingAddress: Omit<Address, 'id' | 'isDefault' | 'label'>;
  items: OrderItem[];
  estimatedDelivery: string;
  createdAt: string;
  updatedAt: string;
  customer?: { id: string; email: string; firstName: string; lastName: string };
}

/** Response of `POST /orders`. */
export interface PlacedOrder extends Order {
  /** Send the customer here to pay (null for cash on delivery). */
  redirectUrl: string | null;
  /** Lets a guest open the order without an account. */
  accessToken: string;
}

export interface PaymentOptions {
  methods: PaymentMethod[];
  /** Public client id for the bank's instalment calculator, when instalments are on. */
  installmentClientId: string | null;
}

/* ------------------------------ Admin ----------------------------- */

export interface AdminStats {
  revenue: number;
  revenueChange: number;
  orders: number;
  ordersChange: number;
  customers: number;
  customersChange: number;
  averageOrderValue: number;
  lowStock: { id: string; name: string; slug: string; stock: number; image: string }[];
  recentOrders: Order[];
  salesByDay: { date: string; revenue: number; orders: number }[];
  topProducts: { id: string; name: string; image: string; soldCount: number; revenue: number }[];
  ordersByStatus: Record<OrderStatus, number>;
}

export interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  image: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  isActive: boolean;
  isFeatured: boolean;
  category: string;
  brand: string;
  soldCount: number;
  createdAt: string;
}

export interface AdminProductDetail extends ProductDetail {
  nameKa: string | null;
  shortDescriptionKa: string | null;
  descriptionKa: string | null;
  categoryId: string;
  brandId: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminUserRow extends User {
  orderCount: number;
  totalSpent: number;
}

export interface AdminReviewRow extends Review {
  isApproved: boolean;
  product: { id: string; name: string; slug: string };
  user: { id: string; email: string };
}

export interface AdminCoupon {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  minSubtotal: number | null;
  isActive: boolean;
  expiresAt: string | null;
  usageCount: number;
  createdAt: string;
}
