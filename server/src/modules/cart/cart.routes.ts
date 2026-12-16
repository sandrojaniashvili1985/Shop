import { Router } from 'express';
import { z } from 'zod';
import { cartItemInputSchema, cartMergeSchema, MAX_CART_QUANTITY } from '@shop/shared';
import { authenticate, userId } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as cart from './cart.service';

export const cartRouter = Router();

const quantitySchema = z.object({ quantity: z.number().int().min(1).max(MAX_CART_QUANTITY) });

cartRouter.post('/preview', validate({ body: cartMergeSchema }), async (req, res) => {
  res.json(await cart.previewCart(req.body.items));
});

cartRouter.use(authenticate);

cartRouter.get('/', async (req, res) => {
  res.json(await cart.getCart(userId(req)));
});

cartRouter.post('/items', validate({ body: cartItemInputSchema }), async (req, res) => {
  res.json(await cart.addItem(userId(req), req.body));
});

cartRouter.patch('/items/:id', validate({ body: quantitySchema }), async (req, res) => {
  res.json(await cart.updateItem(userId(req), req.params.id, req.body.quantity));
});

cartRouter.delete('/items/:id', async (req, res) => {
  res.json(await cart.removeItem(userId(req), req.params.id));
});

cartRouter.delete('/', async (req, res) => {
  await cart.clearCart(userId(req));
  res.status(204).end();
});

cartRouter.post('/merge', validate({ body: cartMergeSchema }), async (req, res) => {
  res.json(await cart.mergeCart(userId(req), req.body.items));
});
