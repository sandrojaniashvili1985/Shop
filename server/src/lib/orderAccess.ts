import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';

/** A per-order secret that lets a guest open their order from the confirmation page or email. */
export const orderAccessToken = (orderId: string) =>
  createHmac('sha256', env.JWT_ACCESS_SECRET).update(`order:${orderId}`).digest('base64url');

export function isValidOrderToken(orderId: string, token: unknown) {
  if (typeof token !== 'string' || !token) return false;
  const expected = Buffer.from(orderAccessToken(orderId));
  const actual = Buffer.from(token);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
