import { z } from 'zod';
import {
  COUPON_TYPES,
  DEFAULT_PAGE_SIZE,
  DELIVERY_METHOD_IDS,
  MAX_CART_QUANTITY,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  ROLES,
  SORT_VALUES,
} from './constants';

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

/* ----------------------------- Auth ----------------------------- */

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z
  .object({
    firstName: trimmed(1, 50, 'First name'),
    lastName: trimmed(1, 50, 'Last name'),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, 'You must accept the terms'),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, 'Invalid or missing reset token'),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });

export const updateProfileSchema = z.object({
  firstName: trimmed(1, 50, 'First name'),
  lastName: trimmed(1, 50, 'Last name'),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s()-]{6,19}$/, 'Enter a valid phone number')
    .or(z.literal(''))
    .optional(),
});

/* ---------------------------- Address --------------------------- */

export const addressSchema = z.object({
  fullName: trimmed(2, 100, 'Full name'),
  phone: z.string().trim().regex(/^[+\d][\d\s()-]{6,19}$/, 'Enter a valid phone number'),
  line1: trimmed(3, 120, 'Address'),
  line2: z.string().trim().max(120).optional().or(z.literal('')),
  city: trimmed(2, 60, 'City'),
  // Optional: most Georgian customers don't know their postal code.
  state: z.string().trim().max(60),
  postalCode: z.string().trim().regex(/^[A-Za-z0-9\s-]{3,10}$/, 'Enter a valid postal code').or(z.literal('')),
  country: trimmed(2, 60, 'Country'),
});

export const savedAddressSchema = addressSchema.extend({
  label: z.string().trim().max(30).optional().or(z.literal('')),
  isDefault: z.boolean().optional(),
});

/* ---------------------------- Catalog --------------------------- */

const booleanQuery = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

const listQuery = z
  .union([z.string(), z.array(z.string())])
  .transform((v) => (Array.isArray(v) ? v : v.split(',')).map((s) => s.trim()).filter(Boolean));

export const productQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  brands: listQuery.optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  inStock: booleanQuery.optional(),
  onSale: booleanQuery.optional(),
  isNew: booleanQuery.optional(),
  featured: booleanQuery.optional(),
  sort: z.enum(SORT_VALUES).default('popular'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(DEFAULT_PAGE_SIZE),
});
export type ProductQueryInput = z.input<typeof productQuerySchema>;
export type ProductQuery = z.output<typeof productQuerySchema>;

export const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Select a rating').max(5),
  title: trimmed(3, 100, 'Title'),
  comment: trimmed(10, 2000, 'Review'),
});

/* ------------------------- Cart / Wishlist ----------------------- */

export const cartItemInputSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1).nullish(),
  quantity: z.number().int().min(1).max(MAX_CART_QUANTITY),
});

export const cartMergeSchema = z.object({ items: z.array(cartItemInputSchema).max(100) });
export const wishlistMergeSchema = z.object({ productIds: z.array(z.string().min(1)).max(200) });

/* ---------------------------- Checkout --------------------------- */

/** What the bank's instalment calculator returns once the customer picks a plan. */
export const installmentPlanSchema = z.object({
  month: z.number().int().min(1).max(60),
  discountCode: z.string().trim().min(1).max(100),
});

export const checkoutSchema = z.object({
  items: z.array(cartItemInputSchema).min(1, 'Your cart is empty').max(100),
  shippingAddress: addressSchema,
  deliveryMethod: z.enum(DELIVERY_METHOD_IDS),
  paymentMethod: z.enum(PAYMENT_METHODS),
  installment: installmentPlanSchema.nullish(),
  couponCode: z.string().trim().toUpperCase().max(30).optional().or(z.literal('')),
  email: emailSchema,
  notes: z.string().trim().max(500).optional().or(z.literal('')),
}).refine((d) => d.paymentMethod !== 'INSTALLMENT' || !!d.installment, {
  path: ['installment'],
  message: 'Choose an instalment plan',
});

export const couponValidateSchema = z.object({
  code: z.string().trim().toUpperCase().min(1, 'Enter a coupon code').max(30),
  subtotal: z.number().min(0),
});

/* ------------------------------ Misc ----------------------------- */

export const contactSchema = z.object({
  name: trimmed(2, 100, 'Name'),
  email: emailSchema,
  subject: trimmed(3, 150, 'Subject'),
  message: trimmed(10, 3000, 'Message'),
});

export const newsletterSchema = z.object({ email: emailSchema });

/* ------------------------------ Admin ---------------------------- */

const optionalMoney = z.number().min(0).nullish();

export const adminProductSchema = z.object({
  name: trimmed(2, 150, 'Name'),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes')
    .optional()
    .or(z.literal('')),
  shortDescription: z.string().trim().max(300).optional().or(z.literal('')),
  description: trimmed(10, 5000, 'Description'),
  /** Georgian texts. When empty, the site shows the main text in both languages. */
  nameKa: z.string().trim().max(150).optional().or(z.literal('')),
  shortDescriptionKa: z.string().trim().max(300).optional().or(z.literal('')),
  descriptionKa: z.string().trim().max(5000).optional().or(z.literal('')),
  price: z.number({ error: 'Price is required' }).positive('Price must be greater than 0'),
  compareAtPrice: optionalMoney,
  stock: z.number({ error: 'Stock is required' }).int().min(0),
  categoryId: z.string().min(1, 'Category is required'),
  brandId: z.string().min(1, 'Brand is required'),
  isFeatured: z.boolean(),
  isActive: z.boolean(),
  images: z.array(z.string().min(1)).min(1, 'Add at least one image').max(10),
  specs: z.array(z.object({ key: trimmed(1, 60, 'Spec name'), value: trimmed(1, 200, 'Spec value') })).max(30),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        color: z.string().trim().max(40).optional().or(z.literal('')),
        colorHex: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/, 'Use #RRGGBB')
          .optional()
          .or(z.literal('')),
        size: z.string().trim().max(20).optional().or(z.literal('')),
        stock: z.number().int().min(0),
      }),
    )
    .max(50),
});

export const adminCategorySchema = z.object({
  name: trimmed(2, 60, 'Name'),
  nameKa: z.string().trim().max(60).optional().or(z.literal('')),
  descriptionKa: z.string().trim().max(300).optional().or(z.literal('')),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes')
    .optional()
    .or(z.literal('')),
  description: z.string().trim().max(300).optional().or(z.literal('')),
  image: z.string().optional().or(z.literal('')),
  parentId: z.string().nullish(),
  sortOrder: z.number().int().min(0),
});

export const adminBrandSchema = z.object({
  name: trimmed(1, 60, 'Name'),
  logo: z.string().optional().or(z.literal('')),
});

export const adminCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,30}$/, 'Use 3–30 letters, numbers, - or _'),
  type: z.enum(COUPON_TYPES),
  value: z.number().positive(),
  minSubtotal: optionalMoney,
  isActive: z.boolean(),
  expiresAt: z.string().nullish(),
});

export const orderStatusUpdateSchema = z.object({ status: z.enum(ORDER_STATUSES) });
export const userRoleUpdateSchema = z.object({ role: z.enum(ROLES) });
export const reviewModerationSchema = z.object({ isApproved: z.boolean() });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
});

/* ----------------------------- Types ----------------------------- */

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.input<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type SavedAddressInput = z.infer<typeof savedAddressSchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;
export type CartItemInput = z.infer<typeof cartItemInputSchema>;
export type InstallmentPlan = z.infer<typeof installmentPlanSchema>;
export type CheckoutInput = z.input<typeof checkoutSchema>;
export type ContactInput = z.infer<typeof contactSchema>;
export type NewsletterInput = z.infer<typeof newsletterSchema>;
export type AdminProductInput = z.infer<typeof adminProductSchema>;
export type AdminCategoryInput = z.infer<typeof adminCategorySchema>;
export type AdminBrandInput = z.infer<typeof adminBrandSchema>;
export type AdminCouponInput = z.infer<typeof adminCouponSchema>;
