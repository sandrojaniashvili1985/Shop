import { Router } from 'express';
import { z } from 'zod';
import { productQuerySchema, reviewSchema, type ProductQuery } from '@shop/shared';
import { authenticate, userId } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as products from './products.service';
import * as reviews from './reviews.service';

export const productsRouter = Router();

const suggestQuerySchema = z.object({ q: z.string().optional() });
const byIdsQuerySchema = z.object({
  ids: z
    .string()
    .optional()
    .transform((v) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean)),
});

productsRouter.get('/', validate({ query: productQuerySchema }), async (_req, res) => {
  res.json(await products.listProducts(res.locals.query as ProductQuery));
});

productsRouter.get('/suggest', validate({ query: suggestQuerySchema }), async (_req, res) => {
  res.json(await products.suggest((res.locals.query as z.output<typeof suggestQuerySchema>).q));
});

productsRouter.get('/by-ids', validate({ query: byIdsQuerySchema }), async (_req, res) => {
  res.json(await products.productsByIds((res.locals.query as z.output<typeof byIdsQuerySchema>).ids));
});

productsRouter.get('/:slug', async (req, res) => {
  res.json(await products.getProductBySlug(req.params.slug));
});

productsRouter.get('/:slug/related', async (req, res) => {
  res.json(await products.relatedProducts(req.params.slug));
});

productsRouter.get('/:slug/reviews', validate({ query: reviews.reviewListQuerySchema }), async (req, res) => {
  res.json(await reviews.listReviews(req.params.slug, res.locals.query as reviews.ReviewListQuery));
});

productsRouter.post('/:slug/reviews', authenticate, validate({ body: reviewSchema }), async (req, res) => {
  res.status(201).json(await reviews.createReview(userId(req), req.params.slug, req.body));
});

export const reviewsRouter = Router();

reviewsRouter.post('/:id/helpful', authenticate, async (req, res) => {
  res.json(await reviews.markHelpful(userId(req), req.params.id));
});
