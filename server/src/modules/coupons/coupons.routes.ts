import { Router } from 'express';
import { couponValidateSchema } from '@shop/shared';
import { validate } from '../../middleware/validate';
import { validateCoupon } from './coupons.service';

export const couponsRouter = Router();

couponsRouter.post('/validate', validate({ body: couponValidateSchema }), async (req, res) => {
  res.json(await validateCoupon(req.body.code, req.body.subtotal));
});
