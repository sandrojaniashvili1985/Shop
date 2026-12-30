import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { isTest } from '../config/env';

const message = { message: 'Too many requests, please try again later.', code: 'RATE_LIMITED' };

/**
 * On Render every request arrives through Cloudflare, so `req.ip` can be one of Cloudflare's own addresses,
 * shared by many visitors. Cloudflare puts the visitor's address in `CF-Connecting-IP`.
 */
function visitorKey(req: Request) {
  const visitor = process.env.RENDER ? req.get('CF-Connecting-IP') : undefined;
  return ipKeyGenerator(visitor ?? req.ip ?? '');
}

const limiter = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message,
    keyGenerator: visitorKey,
    skip: () => isTest,
  });

export const authLimiter = limiter(20);
export const passwordResetLimiter = limiter(5);
export const orderLimiter = limiter(20);
/** Contact form and newsletter. */
export const formLimiter = limiter(5);
