import type {
  Address,
  AdminBrandInput,
  AdminCategoryInput,
  AdminCoupon,
  AdminCouponInput,
  AdminProductDetail,
  AdminProductInput,
  AdminProductRow,
  AdminReviewRow,
  AdminStats,
  AdminUserRow,
  Brand,
  CartItemInput,
  CartLine,
  Category,
  ChangePasswordInput,
  CheckoutInput,
  ContactInput,
  ContactMessage,
  CouponResult,
  ForgotPasswordInput,
  HomeData,
  LoginInput,
  Order,
  OrderStatus,
  Paginated,
  PaymentOptions,
  PlacedOrder,
  ProductDetail,
  ProductListResponse,
  ProductQueryInput,
  ProductSummary,
  RegisterInput,
  ResetPasswordInput,
  Review,
  ReviewInput,
  Role,
  SavedAddressInput,
  SearchSuggestions,
  UpdateProfileInput,
  User,
} from '@shop/shared';
import { api } from './client';

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

function toParams(query: Record<string, unknown>) {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '' || value === false) continue;
    if (Array.isArray(value)) {
      if (value.length) params[key] = value.join(',');
    } else params[key] = value as string | number;
  }
  return params;
}

export type CategoryWithBreadcrumbs = Category & { breadcrumbs: { name: string; slug: string }[] };
export type ReviewSort = 'newest' | 'highest' | 'lowest' | 'helpful';

export const authApi = {
  me: () => data(api.get<{ user: User }>('/auth/me')).then((r) => r.user),
  login: (body: LoginInput) => data(api.post<{ user: User }>('/auth/login', body)).then((r) => r.user),
  register: (body: RegisterInput) => data(api.post<{ user: User }>('/auth/register', body)).then((r) => r.user),
  logout: () => api.post('/auth/logout'),
  forgotPassword: (body: ForgotPasswordInput) =>
    data(api.post<{ message: string; devResetUrl?: string }>('/auth/forgot-password', body)),
  resetPassword: (body: ResetPasswordInput) => data(api.post<{ message: string }>('/auth/reset-password', body)),
  changePassword: (body: ChangePasswordInput) => data(api.post<{ message: string }>('/auth/change-password', body)),
};

export const catalogApi = {
  home: () => data(api.get<HomeData>('/home')),
  categories: () => data(api.get<Category[]>('/categories')),
  category: (slug: string) => data(api.get<CategoryWithBreadcrumbs>(`/categories/${slug}`)),
  brands: () => data(api.get<Brand[]>('/brands')),
  products: (query: ProductQueryInput) =>
    data(api.get<ProductListResponse>('/products', { params: toParams(query as Record<string, unknown>) })),
  suggest: (q: string, signal?: AbortSignal) =>
    data(api.get<SearchSuggestions>('/products/suggest', { params: { q }, signal })),
  byIds: (ids: string[]) =>
    ids.length ? data(api.get<ProductSummary[]>('/products/by-ids', { params: { ids: ids.join(',') } })) : Promise.resolve([]),
  product: (slug: string) => data(api.get<ProductDetail>(`/products/${slug}`)),
  related: (slug: string) => data(api.get<ProductSummary[]>(`/products/${slug}/related`)),
  reviews: (slug: string, params: { page: number; limit?: number; sort?: ReviewSort }) =>
    data(api.get<Paginated<Review>>(`/products/${slug}/reviews`, { params })),
  createReview: (slug: string, body: ReviewInput) => data(api.post<Review>(`/products/${slug}/reviews`, body)),
  markHelpful: (id: string) => data(api.post<{ helpfulCount: number }>(`/reviews/${id}/helpful`)),
};

export const cartApi = {
  get: () => data(api.get<CartLine[]>('/cart')),
  add: (body: CartItemInput) => data(api.post<CartLine[]>('/cart/items', body)),
  update: (id: string, quantity: number) => data(api.patch<CartLine[]>(`/cart/items/${id}`, { quantity })),
  remove: (id: string) => data(api.delete<CartLine[]>(`/cart/items/${id}`)),
  clear: () => api.delete('/cart'),
  merge: (items: CartItemInput[]) => data(api.post<CartLine[]>('/cart/merge', { items })),
  preview: (items: CartItemInput[]) => data(api.post<CartLine[]>('/cart/preview', { items })),
};

export const wishlistApi = {
  get: () => data(api.get<ProductSummary[]>('/wishlist')),
  add: (productId: string) => data(api.post<{ productIds: string[] }>('/wishlist', { productId })),
  remove: (productId: string) => data(api.delete<{ productIds: string[] }>(`/wishlist/${productId}`)),
  merge: (productIds: string[]) => data(api.post<ProductSummary[]>('/wishlist/merge', { productIds })),
};

export const ordersApi = {
  validateCoupon: (code: string, subtotal: number) =>
    data(api.post<CouponResult>('/coupons/validate', { code, subtotal })),
  create: (body: CheckoutInput) => data(api.post<PlacedOrder>('/orders', body, { timeout: 60_000 })),
  list: (page = 1, limit = 10) => data(api.get<Paginated<Order>>('/orders', { params: { page, limit } })),
  get: (id: string, token?: string | null) => data(api.get<Order>(`/orders/${id}`, { params: token ? { token } : undefined })),
  cancel: (id: string) => data(api.post<Order>(`/orders/${id}/cancel`)),
};

export const paymentsApi = {
  options: () => data(api.get<PaymentOptions>('/payments/options')),
};

export const accountApi = {
  updateProfile: (body: UpdateProfileInput) => data(api.patch<User>('/users/me', body)),
  addresses: () => data(api.get<Address[]>('/users/me/addresses')),
  createAddress: (body: SavedAddressInput) => data(api.post<Address>('/users/me/addresses', body)),
  updateAddress: (id: string, body: SavedAddressInput) => data(api.patch<Address>(`/users/me/addresses/${id}`, body)),
  deleteAddress: (id: string) => api.delete(`/users/me/addresses/${id}`),
  setDefaultAddress: (id: string) => data(api.post<Address[]>(`/users/me/addresses/${id}/default`)),
};

export const miscApi = {
  subscribe: (email: string) => data(api.post<{ message: string }>('/newsletter', { email })),
  contact: (body: ContactInput) => data(api.post<{ message: string }>('/contact', body)),
};

export interface AdminListParams {
  page?: number;
  limit?: number;
  q?: string;
  [key: string]: string | number | undefined;
}

export const adminApi = {
  stats: (range: 7 | 30 | 90) => data(api.get<AdminStats>('/admin/stats', { params: { range } })),
  products: (params: AdminListParams) =>
    data(api.get<Paginated<AdminProductRow>>('/admin/products', { params: toParams(params) })),
  product: (id: string) => data(api.get<AdminProductDetail>(`/admin/products/${id}`)),
  createProduct: (body: AdminProductInput) => data(api.post<AdminProductDetail>('/admin/products', body)),
  updateProduct: (id: string, body: AdminProductInput) =>
    data(api.put<AdminProductDetail>(`/admin/products/${id}`, body)),
  deleteProduct: (id: string) => api.delete(`/admin/products/${id}`),
  upload: (file: File) => {
    const form = new FormData();
    form.append('image', file);
    return data(api.post<{ url: string }>('/admin/uploads', form, { headers: { 'Content-Type': 'multipart/form-data' } }));
  },
  categories: () => data(api.get<Category[]>('/admin/categories')),
  createCategory: (body: AdminCategoryInput) => data(api.post<Category>('/admin/categories', body)),
  updateCategory: (id: string, body: AdminCategoryInput) => data(api.put<Category>(`/admin/categories/${id}`, body)),
  deleteCategory: (id: string) => api.delete(`/admin/categories/${id}`),
  brands: () => data(api.get<Brand[]>('/admin/brands')),
  createBrand: (body: AdminBrandInput) => data(api.post<Brand>('/admin/brands', body)),
  updateBrand: (id: string, body: AdminBrandInput) => data(api.put<Brand>(`/admin/brands/${id}`, body)),
  deleteBrand: (id: string) => api.delete(`/admin/brands/${id}`),
  orders: (params: AdminListParams) => data(api.get<Paginated<Order>>('/admin/orders', { params: toParams(params) })),
  order: (id: string) => data(api.get<Order>(`/admin/orders/${id}`)),
  updateOrderStatus: (id: string, status: OrderStatus) =>
    data(api.patch<Order>(`/admin/orders/${id}/status`, { status })),
  refundOrder: (id: string) => data(api.post<Order>(`/admin/orders/${id}/refund`)),
  users: (params: AdminListParams) =>
    data(api.get<Paginated<AdminUserRow>>('/admin/users', { params: toParams(params) })),
  updateUserRole: (id: string, role: Role) => data(api.patch<AdminUserRow>(`/admin/users/${id}/role`, { role })),
  reviews: (params: AdminListParams) =>
    data(api.get<Paginated<AdminReviewRow>>('/admin/reviews', { params: toParams(params) })),
  moderateReview: (id: string, isApproved: boolean) =>
    data(api.patch<AdminReviewRow>(`/admin/reviews/${id}`, { isApproved })),
  deleteReview: (id: string) => api.delete(`/admin/reviews/${id}`),
  coupons: () => data(api.get<AdminCoupon[]>('/admin/coupons')),
  createCoupon: (body: AdminCouponInput) => data(api.post<AdminCoupon>('/admin/coupons', body)),
  updateCoupon: (id: string, body: AdminCouponInput) => data(api.put<AdminCoupon>(`/admin/coupons/${id}`, body)),
  deleteCoupon: (id: string) => api.delete(`/admin/coupons/${id}`),
  messages: (params: AdminListParams) =>
    data(api.get<Paginated<ContactMessage>>('/admin/messages', { params: toParams(params) })),
  markMessageRead: (id: string) => data(api.patch<ContactMessage>(`/admin/messages/${id}/read`)),
};
