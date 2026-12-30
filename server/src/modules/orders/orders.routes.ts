import { Router } from 'express';
import { checkoutSchema, paginationQuerySchema } from '@shop/shared';
import type { z } from 'zod';
import { unauthorized } from '../../lib/errors';
import { authenticate, optionalAuth, userId } from '../../middleware/auth';
import { orderLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import * as orders from './orders.service';

export const ordersRouter = Router();

ordersRouter.post('/', optionalAuth, orderLimiter, validate({ body: checkoutSchema }), async (req, res) => {
  res.status(201).json(await orders.createOrder(req.user?.id ?? null, req.body));
});

ordersRouter.get('/', authenticate, validate({ query: paginationQuerySchema }), async (req, res) => {
  const { page, limit } = res.locals.query as z.output<typeof paginationQuerySchema>;
  res.json(await orders.listOrders(userId(req), page, limit));
});

ordersRouter.get('/:id', optionalAuth, async (req, res) => {
  // 401 lets the website renew an expired session and ask again.
  if (!req.user && !req.query.token) throw unauthorized();
  res.json(await orders.getOrder(req.user, req.params.id, req.query.token));
});

ordersRouter.post('/:id/cancel', authenticate, async (req, res) => {
  res.json(await orders.cancelOrder(userId(req), req.params.id));
});
