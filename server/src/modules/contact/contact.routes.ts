import { Router } from 'express';
import { contactSchema } from '@shop/shared';
import { formLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { createContactMessage } from './contact.service';

export const contactRouter = Router();

contactRouter.post('/', formLimiter, validate({ body: contactSchema }), async (req, res) => {
  res.status(201).json(await createContactMessage(req.body));
});
