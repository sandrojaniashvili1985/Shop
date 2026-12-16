import { Router } from 'express';
import { savedAddressSchema, updateProfileSchema } from '@shop/shared';
import { authenticate, userId } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as users from './users.service';

export const usersRouter = Router();

usersRouter.use(authenticate);

usersRouter.patch('/', validate({ body: updateProfileSchema }), async (req, res) => {
  res.json(await users.updateProfile(userId(req), req.body));
});

usersRouter.get('/addresses', async (req, res) => {
  res.json(await users.listAddresses(userId(req)));
});

usersRouter.post('/addresses', validate({ body: savedAddressSchema }), async (req, res) => {
  res.status(201).json(await users.createAddress(userId(req), req.body));
});

usersRouter.patch('/addresses/:id', validate({ body: savedAddressSchema }), async (req, res) => {
  res.json(await users.updateAddress(userId(req), req.params.id, req.body));
});

usersRouter.delete('/addresses/:id', async (req, res) => {
  await users.deleteAddress(userId(req), req.params.id);
  res.status(204).end();
});

usersRouter.post('/addresses/:id/default', async (req, res) => {
  res.json(await users.setDefaultAddress(userId(req), req.params.id));
});
