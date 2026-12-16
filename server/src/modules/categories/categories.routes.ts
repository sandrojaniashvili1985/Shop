import { Router } from 'express';
import * as categories from './categories.service';

export const categoriesRouter = Router();

categoriesRouter.get('/', async (_req, res) => {
  res.json(await categories.getCategoryTree());
});

categoriesRouter.get('/:slug', async (req, res) => {
  res.json(await categories.resolveCategory(req.params.slug));
});
