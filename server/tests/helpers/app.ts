import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app';
import { DEFAULT_PASSWORD } from './factories';

let app: Express | undefined;

export function getApp() {
  app ??= createApp();
  return app;
}

/** Returns a supertest agent (cookies persist across requests) logged in as the given user. */
export async function loginAs(email: string, password = DEFAULT_PASSWORD) {
  const agent = request.agent(getApp());
  const res = await agent.post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}

export const api = () => request(getApp());

export function cookieValue(setCookie: string[] | string | undefined, name: string) {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const cookie = list.find((c) => c.startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.split(';')[0].slice(name.length + 1)) : undefined;
}

export const validCheckout = (items: { productId: string; variantId?: string | null; quantity: number }[], extra = {}) => ({
  items,
  shippingAddress: {
    fullName: 'Jane Doe',
    phone: '+1 555 123 4567',
    line1: '123 Main Street',
    line2: '',
    city: 'Springfield',
    state: 'IL',
    postalCode: '62701',
    country: 'United States',
  },
  deliveryMethod: 'standard',
  payment: { cardName: 'Jane Doe', cardNumber: '4242 4242 4242 4242', expiry: '12/39', cvc: '123' },
  email: 'jane@example.com',
  couponCode: '',
  notes: '',
  ...extra,
});
