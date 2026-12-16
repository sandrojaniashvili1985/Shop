import { Router } from 'express';
import { getHomeData } from './home.service';

export const homeRouter = Router();

homeRouter.get('/', async (_req, res) => {
  res.json(await getHomeData());
});
