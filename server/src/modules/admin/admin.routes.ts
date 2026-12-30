import { Router } from 'express';
import { z } from 'zod';
import {
  adminBrandSchema,
  adminCategorySchema,
  adminCouponSchema,
  adminProductSchema,
  ORDER_STATUSES,
  orderStatusUpdateSchema,
  paginationQuerySchema,
  reviewModerationSchema,
  userRoleUpdateSchema,
} from '@shop/shared';
import { badRequest } from '../../lib/errors';
import { untranslatedMiddleware } from '../../lib/lang';
import { authenticate, requireRole, userId } from '../../middleware/auth';
import { imageUpload } from '../../middleware/upload';
import { validate } from '../../middleware/validate';
import * as orders from '../orders/orders.service';
import { refundOrder } from '../payments/payments.service';
import * as catalog from './catalog.service';
import * as management from './management.service';
import * as products from './products.service';
import { getStats } from './stats.service';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('ADMIN'), untranslatedMiddleware);

const blankToUndefined = (v: unknown) => (v === '' ? undefined : v);
const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(blankToUndefined, z.enum(values).optional());

const statsQuerySchema = z.object({
  range: z.preprocess(blankToUndefined, z.enum(['7', '30', '90']).default('30')).transform(Number),
});
const productListQuerySchema = paginationQuerySchema.extend({
  category: z.preprocess(blankToUndefined, z.string().trim().max(100).optional()),
  status: optionalEnum(['active', 'inactive', 'lowstock', 'outofstock'] as const),
});
const orderListQuerySchema = paginationQuerySchema.extend({ status: optionalEnum(ORDER_STATUSES) });
const reviewListQuerySchema = paginationQuerySchema.extend({
  status: z.preprocess(blankToUndefined, z.enum(['all', 'pending', 'approved']).default('all')),
});

type Q<T extends z.ZodType> = z.output<T>;

/* ------------------------------ Stats ----------------------------- */

adminRouter.get('/stats', validate({ query: statsQuerySchema }), async (_req, res) => {
  res.json(await getStats((res.locals.query as Q<typeof statsQuerySchema>).range));
});

/* ----------------------------- Products --------------------------- */

adminRouter.get('/products', validate({ query: productListQuerySchema }), async (_req, res) => {
  res.json(await products.listProducts(res.locals.query as Q<typeof productListQuerySchema>));
});

adminRouter.get('/products/:id', async (req, res) => {
  res.json(await products.getProduct(req.params.id));
});

adminRouter.post('/products', validate({ body: adminProductSchema }), async (req, res) => {
  res.status(201).json(await products.createProduct(req.body));
});

adminRouter.put('/products/:id', validate({ body: adminProductSchema }), async (req, res) => {
  res.json(await products.updateProduct(req.params.id, req.body));
});

adminRouter.delete('/products/:id', async (req, res) => {
  await products.deleteProduct(req.params.id);
  res.status(204).end();
});

/* ----------------------------- Uploads ---------------------------- */

adminRouter.post('/uploads', imageUpload.single('image'), (req, res) => {
  if (!req.file) throw badRequest('No image uploaded', { image: ['Choose an image to upload'] });
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

/* ---------------------------- Categories -------------------------- */

adminRouter.get('/categories', async (_req, res) => {
  res.json(await catalog.listCategories());
});

adminRouter.post('/categories', validate({ body: adminCategorySchema }), async (req, res) => {
  res.status(201).json(await catalog.createCategory(req.body));
});

adminRouter.put('/categories/:id', validate({ body: adminCategorySchema }), async (req, res) => {
  res.json(await catalog.updateCategory(req.params.id, req.body));
});

adminRouter.delete('/categories/:id', async (req, res) => {
  await catalog.deleteCategory(req.params.id);
  res.status(204).end();
});

/* ------------------------------ Brands ---------------------------- */

adminRouter.get('/brands', async (_req, res) => {
  res.json(await catalog.listBrands());
});

adminRouter.post('/brands', validate({ body: adminBrandSchema }), async (req, res) => {
  res.status(201).json(await catalog.createBrand(req.body));
});

adminRouter.put('/brands/:id', validate({ body: adminBrandSchema }), async (req, res) => {
  res.json(await catalog.updateBrand(req.params.id, req.body));
});

adminRouter.delete('/brands/:id', async (req, res) => {
  await catalog.deleteBrand(req.params.id);
  res.status(204).end();
});

/* ------------------------------ Orders ---------------------------- */

adminRouter.get('/orders', validate({ query: orderListQuerySchema }), async (_req, res) => {
  res.json(await orders.adminListOrders(res.locals.query as Q<typeof orderListQuerySchema>));
});

adminRouter.get('/orders/:id', async (req, res) => {
  res.json(await orders.adminGetOrder(req.params.id));
});

adminRouter.patch('/orders/:id/status', validate({ body: orderStatusUpdateSchema }), async (req, res) => {
  res.json(await orders.updateOrderStatus(req.params.id, req.body.status));
});

adminRouter.post('/orders/:id/refund', async (req, res) => {
  res.json(await refundOrder(req.params.id));
});

/* ------------------------------ Users ----------------------------- */

adminRouter.get('/users', validate({ query: paginationQuerySchema }), async (_req, res) => {
  const { page, limit, q } = res.locals.query as Q<typeof paginationQuerySchema>;
  res.json(await management.listUsers(page, limit, q));
});

adminRouter.patch('/users/:id/role', validate({ body: userRoleUpdateSchema }), async (req, res) => {
  res.json(await management.updateUserRole(userId(req), req.params.id, req.body.role));
});

/* ----------------------------- Reviews ---------------------------- */

adminRouter.get('/reviews', validate({ query: reviewListQuerySchema }), async (_req, res) => {
  const { page, limit, status, q } = res.locals.query as Q<typeof reviewListQuerySchema>;
  res.json(await management.listReviews(page, limit, status, q));
});

adminRouter.patch('/reviews/:id', validate({ body: reviewModerationSchema }), async (req, res) => {
  res.json(await management.moderateReview(req.params.id, req.body.isApproved));
});

adminRouter.delete('/reviews/:id', async (req, res) => {
  await management.deleteReview(req.params.id);
  res.status(204).end();
});

/* ----------------------------- Coupons ---------------------------- */

adminRouter.get('/coupons', async (_req, res) => {
  res.json(await management.listCoupons());
});

adminRouter.post('/coupons', validate({ body: adminCouponSchema }), async (req, res) => {
  res.status(201).json(await management.createCoupon(req.body));
});

adminRouter.put('/coupons/:id', validate({ body: adminCouponSchema }), async (req, res) => {
  res.json(await management.updateCoupon(req.params.id, req.body));
});

adminRouter.delete('/coupons/:id', async (req, res) => {
  await management.deleteCoupon(req.params.id);
  res.status(204).end();
});

/* ----------------------------- Messages --------------------------- */

adminRouter.get('/messages', validate({ query: paginationQuerySchema }), async (_req, res) => {
  const { page, limit } = res.locals.query as Q<typeof paginationQuerySchema>;
  res.json(await management.listMessages(page, limit));
});

adminRouter.patch('/messages/:id/read', async (req, res) => {
  res.json(await management.markMessageRead(req.params.id));
});
