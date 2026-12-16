import { Router } from 'express';
import { z } from 'zod';
import { wishlistMergeSchema } from '@shop/shared';
import { authenticate, userId } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as wishlist from './wishlist.service';

export const wishlistRouter = Router();

const addSchema = z.object({ productId: z.string().min(1, 'productId is required') });

wishlistRouter.use(authenticate);

wishlistRouter.get('/', async (req, res) => {
  res.json(await wishlist.getWishlist(userId(req)));
});

wishlistRouter.post('/', validate({ body: addSchema }), async (req, res) => {
  res.json(await wishlist.addToWishlist(userId(req), req.body.productId));
});

wishlistRouter.post('/merge', validate({ body: wishlistMergeSchema }), async (req, res) => {
  res.json(await wishlist.mergeWishlist(userId(req), req.body.productIds));
});

wishlistRouter.delete('/:productId', async (req, res) => {
  res.json(await wishlist.removeFromWishlist(userId(req), req.params.productId));
});
