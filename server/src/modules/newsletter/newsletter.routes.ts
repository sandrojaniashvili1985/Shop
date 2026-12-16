import { Router } from 'express';
import { newsletterSchema } from '@shop/shared';
import { validate } from '../../middleware/validate';
import { subscribe } from './newsletter.service';

export const newsletterRouter = Router();

newsletterRouter.post('/', validate({ body: newsletterSchema }), async (req, res) => {
  const result = await subscribe(req.body.email);
  res.status(result.created ? 201 : 200).json({ message: result.message });
});
