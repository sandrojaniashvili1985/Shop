import { Router } from 'express';
import { listBrands } from './brands.service';

export const brandsRouter = Router();

brandsRouter.get('/', async (_req, res) => {
  res.json(await listBrands());
});
