import { Router } from 'express';
import { checkoutSchema, paginationQuerySchema } from '@shop/shared';
import type { z } from 'zod';
import { authenticate, userId } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as orders from './orders.service';

export const ordersRouter = Router();

ordersRouter.use(authenticate);

ordersRouter.post('/', validate({ body: checkoutSchema }), async (req, res) => {
  res.status(201).json(await orders.createOrder(userId(req), req.body));
});

ordersRouter.get('/', validate({ query: paginationQuerySchema }), async (req, res) => {
  const { page, limit } = res.locals.query as z.output<typeof paginationQuerySchema>;
  res.json(await orders.listOrders(userId(req), page, limit));
});

ordersRouter.get('/:id', async (req, res) => {
  res.json(await orders.getOrder(req.user!, req.params.id));
});

ordersRouter.post('/:id/cancel', async (req, res) => {
  res.json(await orders.cancelOrder(userId(req), req.params.id));
});
