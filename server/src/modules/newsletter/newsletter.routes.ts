import { Router } from 'express';
import { newsletterSchema } from '@shop/shared';
import { formLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { subscribe } from './newsletter.service';

export const newsletterRouter = Router();

newsletterRouter.post('/', formLimiter, validate({ body: newsletterSchema }), async (req, res) => {
  const result = await subscribe(req.body.email);
  res.status(result.created ? 201 : 200).json({ message: result.message });
});
