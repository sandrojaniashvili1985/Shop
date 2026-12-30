/**
 * Bank of Georgia "Payments" API (`/payments/v1`): card payments and instalments on the bank's own page.
 * Docs: https://api.bog.ge/docs/en/payments/introduction
 * Card numbers never reach this server.
 */
import { randomUUID, verify } from 'node:crypto';
import type { InstallmentPlan, Locale } from '@shop/shared';
import { env } from '../../config/env';

const HOSTS = {
  production: { api: 'https://api.bog.ge', auth: 'https://oauth2.bog.ge' },
  sandbox: { api: 'https://api-sandbox.bog.ge', auth: 'https://oauth2-sandbox.bog.ge' },
}[env.BOG_ENV];
const API_URL = env.BOG_API_URL ?? HOSTS.api;
const AUTH_URL = env.BOG_AUTH_URL ?? `${HOSTS.auth}/auth/realms/bog/protocol/openid-connect/token`;

/** Keys published by the bank for checking that a callback really came from it. */
const CALLBACK_KEYS = {
  production: `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAu4RUyAw3+CdkS3ZNILQh
zHI9Hemo+vKB9U2BSabppkKjzjjkf+0Sm76hSMiu/HFtYhqWOESryoCDJoqffY0Q
1VNt25aTxbj068QNUtnxQ7KQVLA+pG0smf+EBWlS1vBEAFbIas9d8c9b9sSEkTrr
TYQ90WIM8bGB6S/KLVoT1a7SnzabjoLc5Qf/SLDG5fu8dH8zckyeYKdRKSBJKvhx
tcBuHV4f7qsynQT+f2UYbESX/TLHwT5qFWZDHZ0YUOUIvb8n7JujVSGZO9/+ll/g
4ZIWhC1MlJgPObDwRkRd8NFOopgxMcMsDIZIoLbWKhHVq67hdbwpAq9K9WMmEhPn
PwIDAQAB
-----END PUBLIC KEY-----`,
  sandbox: `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqczfAuhtxw2iF68kS0Hy
bGSv0ZlDAjsXh6VC8avDl3Vxa9qCn6Pzl37Tl2Z21WodiISLeXdhCtOMTeLNUBeb
CYD31y2/MwnhLYqlCk2bOh29fyPc1iT5Eu/k/1IaNRrK9/UVZaTkhOMeEm+aL4y8
5XsE4UjqftEmwrAdbO2G4cCpuoMC9ZXG9gAdr2BFN6i2Vt9eCen5Poj7E1ik7s8T
GyzploVV0NflhwBGeWnvQANUQGr87gsP5k2JG1z5EwnMybJQ7i3XT726rJMaV6QW
sY5hP72Mtv1I1zL2d9FXm9FWOzbpcXCyxuEBXvqqOHzogri8C7KRRYKyk97Ri7D6
8wIDAQAB
-----END PUBLIC KEY-----`,
};
const CALLBACK_KEY = env.BOG_CALLBACK_PUBLIC_KEY?.replace(/\\n/g, '\n') ?? CALLBACK_KEYS[env.BOG_ENV];

export const bogConfigured = Boolean(env.BOG_CLIENT_ID && env.BOG_CLIENT_SECRET);

export class BogError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'BogError';
  }
}

let token: { value: string; expiresAt: number } | null = null;

async function accessToken() {
  if (token && token.expiresAt > Date.now()) return token.value;
  const res = await fetch(AUTH_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${env.BOG_CLIENT_ID}:${env.BOG_CLIENT_SECRET}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new BogError(`The bank refused the shop's credentials (${res.status})`, res.status);
  const data = (await res.json()) as { access_token: string; expires_in?: number };
  // Renewed a little early. The bank's examples show odd lifetimes, so anything unusual falls back to 5 minutes.
  const seconds = data.expires_in && data.expires_in > 60 && data.expires_in <= 86_400 ? data.expires_in : 300;
  token = { value: data.access_token, expiresAt: Date.now() + (seconds - 30) * 1000 };
  return token.value;
}

async function request<T>(method: 'GET' | 'POST', path: string, options: { body?: unknown; headers?: Record<string, string> } = {}, retried = false): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      Accept: 'application/json',
      ...(options.body !== undefined && { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 401 && !retried) {
    token = null;
    return request<T>(method, path, options, true);
  }
  const text = await res.text();
  if (!res.ok) throw new BogError(`${method} ${path} answered ${res.status}: ${text.slice(0, 300)}`, res.status);
  return JSON.parse(text) as T;
}

export interface BankOrderInput {
  orderId: string;
  total: number;
  discount: number;
  delivery: number;
  items: { productId: string; name: string; quantity: number; unitPrice: number }[];
  callbackUrl: string;
  successUrl: string;
  failUrl: string;
  ttlMinutes: number;
  locale: Locale;
  installment: InstallmentPlan | null;
}

export async function createBankOrder(input: BankOrderInput) {
  const data = await request<{ id?: string; _links?: { redirect?: { href?: string } } }>('POST', '/payments/v1/ecommerce/orders', {
    headers: { 'Accept-Language': input.locale, 'Idempotency-Key': randomUUID() },
    body: {
      callback_url: input.callbackUrl,
      external_order_id: input.orderId,
      application_type: 'web',
      capture: 'automatic',
      ttl: input.ttlMinutes,
      redirect_urls: { success: input.successUrl, fail: input.failUrl },
      payment_method: [input.installment ? 'bog_loan' : 'card'],
      ...(input.installment && { config: { loan: { type: input.installment.discountCode, month: input.installment.month } } }),
      purchase_units: {
        currency: 'GEL',
        total_amount: input.total,
        ...(input.discount > 0 && { total_discount_amount: input.discount }),
        ...(input.delivery > 0 && { delivery: { amount: input.delivery } }),
        basket: input.items.map((i) => ({
          product_id: i.productId,
          description: i.name,
          quantity: i.quantity,
          unit_price: i.unitPrice,
        })),
      },
    },
  });
  const redirectUrl = data._links?.redirect?.href;
  if (!data.id || !redirectUrl) throw new BogError('The bank answered without a payment page');
  return { id: data.id, redirectUrl };
}

export interface BankReceipt {
  order_id: string;
  external_order_id?: string;
  order_status?: { key?: string };
  reject_reason?: string | null;
  purchase_units?: { request_amount?: string | number; transfer_amount?: string | number; currency_code?: string };
  payment_detail?: { payer_identifier?: string | null; card_type?: string | null; code?: string | null };
}

/** The bank's own record of the payment: the only thing that decides whether an order is paid. */
export const getReceipt = (bankOrderId: string) =>
  request<BankReceipt>('GET', `/payments/v1/receipt/${encodeURIComponent(bankOrderId)}`);

/** Refunds the whole payment. The bank confirms the result later, through the callback and the receipt. */
export const requestRefund = (bankOrderId: string) =>
  request<{ key?: string; action_id?: string }>('POST', `/payments/v1/payment/refund/${encodeURIComponent(bankOrderId)}`, {
    body: {},
    headers: { 'Idempotency-Key': randomUUID() },
  });

/** Checks the `Callback-Signature` header against the exact bytes the bank sent. */
export function isValidCallback(rawBody: Buffer, signature: string | undefined) {
  if (!signature) return false;
  try {
    return verify('RSA-SHA256', rawBody, CALLBACK_KEY, Buffer.from(signature, 'base64'));
  } catch {
    return false;
  }
}
