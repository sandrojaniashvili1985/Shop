import express, { Router } from 'express';
import { handleBankCallback, paymentOptions } from './payments.service';

export const paymentsRouter = Router();

paymentsRouter.get('/options', (_req, res) => {
  res.json(paymentOptions());
});

/** Mounted before the JSON parser: the signature covers the exact bytes of the body. */
export const bankCallbackRouter = Router();

bankCallbackRouter.post('/', express.raw({ type: () => true, limit: '1mb' }), async (req, res) => {
  await handleBankCallback(req.body, req.get('Callback-Signature'));
  res.status(200).json({ received: true });
});
