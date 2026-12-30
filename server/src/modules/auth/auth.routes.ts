import { Router } from 'express';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@shop/shared';
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '../../lib/cookies';
import { authenticate, userId } from '../../middleware/auth';
import { authLimiter, passwordResetLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import * as auth from './auth.service';

export const authRouter = Router();

authRouter.post('/register', authLimiter, validate({ body: registerSchema }), async (req, res) => {
  const session = await auth.register(req.body);
  setAuthCookies(res, session.accessToken, session.refreshToken);
  res.status(201).json({ user: session.user });
});

authRouter.post('/login', authLimiter, validate({ body: loginSchema }), async (req, res) => {
  const session = await auth.login(req.body);
  setAuthCookies(res, session.accessToken, session.refreshToken);
  res.json({ user: session.user });
});

authRouter.post('/logout', async (req, res) => {
  await auth.logout(req.cookies?.[REFRESH_COOKIE]);
  clearAuthCookies(res);
  res.status(204).end();
});

authRouter.post('/refresh', async (req, res) => {
  try {
    const session = await auth.refresh(req.cookies?.[REFRESH_COOKIE]);
    setAuthCookies(res, session.accessToken, session.refreshToken);
    res.json({ user: session.user });
  } catch (err) {
    clearAuthCookies(res);
    throw err;
  }
});

authRouter.get('/me', authenticate, async (req, res) => {
  res.json({ user: await auth.me(userId(req)) });
});

authRouter.post('/forgot-password', passwordResetLimiter, validate({ body: forgotPasswordSchema }), async (req, res) => {
  res.json(await auth.forgotPassword(req.body.email));
});

authRouter.post('/reset-password', passwordResetLimiter, validate({ body: resetPasswordSchema }), async (req, res) => {
  res.json(await auth.resetPassword(req.body));
});

authRouter.post('/change-password', authenticate, authLimiter, validate({ body: changePasswordSchema }), async (req, res) => {
  const session = await auth.changePassword(userId(req), req.body);
  setAuthCookies(res, session.accessToken, session.refreshToken);
  res.json({ message: 'Your password has been updated.' });
});
