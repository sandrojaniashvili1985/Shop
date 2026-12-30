import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakePayment {
  id: string;
  request: {
    external_order_id: string;
    callback_url: string;
    payment_method: string[];
    ttl: number;
    config?: { loan?: { type: string; month: number } };
    redirect_urls: { success: string; fail: string };
    purchase_units: { total_amount: number; currency: string; basket: { description: string; quantity: number; unit_price: number }[] };
  };
  status: string;
  amount: string;
  currency: string;
}

/** An imitation of the bank's API, written from its documentation. It is not the bank's own sandbox. */
export async function startFakeBank() {
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const payments = new Map<string, FakePayment>();
  const bank = {
    payments,
    refunds: [] as string[],
    tokensIssued: 0,
    /** Makes the next "create order" calls fail. */
    down: false,
    last: () => [...payments.values()].at(-1)!,
    /** The body and signature of the notification the bank would send. */
    callback(p: FakePayment, order_status = p.status) {
      const body = JSON.stringify({
        event: 'order_payment',
        zoned_request_time: new Date().toISOString(),
        body: { order_id: p.id, external_order_id: p.request.external_order_id, order_status: { key: order_status } },
      });
      return { body, signature: sign('RSA-SHA256', Buffer.from(body), keys.privateKey).toString('base64') };
    },
  };

  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks).toString();
    const send = (status: number, body: unknown) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));

    if (req.url === '/token') {
      const expected = `Basic ${Buffer.from('shop:bank-secret').toString('base64')}`;
      if (req.headers.authorization !== expected || raw !== 'grant_type=client_credentials') return send(401, {});
      bank.tokensIssued++;
      return send(200, { access_token: 'bank-token', token_type: 'Bearer', expires_in: 3600 });
    }
    if (req.headers.authorization !== 'Bearer bank-token') return send(401, {});
    if (req.method === 'POST' && req.url === '/payments/v1/ecommerce/orders') {
      if (bank.down) return send(503, { message: 'unavailable' });
      const request = JSON.parse(raw) as FakePayment['request'];
      const id = randomUUID();
      payments.set(id, { id, request, status: 'created', amount: request.purchase_units.total_amount.toFixed(2), currency: 'GEL' });
      return send(201, { id, _links: { details: { href: `/receipt/${id}` }, redirect: { href: `https://payment.bog.ge/?order_id=${id}` } } });
    }
    const receipt = /^\/payments\/v1\/receipt\/(.+)$/.exec(req.url ?? '');
    const payment = receipt && payments.get(receipt[1]);
    if (payment) {
      return send(200, {
        order_id: payment.id,
        external_order_id: payment.request.external_order_id,
        order_status: { key: payment.status, value: payment.status },
        purchase_units: { request_amount: payment.amount, transfer_amount: payment.amount, currency_code: payment.currency },
        payment_detail: { payer_identifier: '548888xxxxxx9893', card_type: 'mc', code: '100' },
      });
    }
    const refund = /^\/payments\/v1\/payment\/refund\/(.+)$/.exec(req.url ?? '');
    const refunded = refund && payments.get(refund[1]);
    if (refunded) {
      bank.refunds.push(refunded.id);
      refunded.status = 'refunded';
      return send(202, { key: 'request_received', message: 'Refund request received', action_id: 'a-1' });
    }
    return send(404, {});
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  server.unref();

  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  Object.assign(process.env, {
    BOG_CLIENT_ID: 'shop',
    BOG_CLIENT_SECRET: 'bank-secret',
    BOG_INSTALLMENT_ENABLED: 'true',
    BOG_API_URL: url,
    BOG_AUTH_URL: `${url}/token`,
    BOG_CALLBACK_PUBLIC_KEY: keys.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  });
  return bank;
}
