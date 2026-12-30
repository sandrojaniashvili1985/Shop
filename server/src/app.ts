import { existsSync } from 'node:fs';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, isProduction, isTest } from './config/env';
import { localeMiddleware } from './lib/lang';
import { CLIENT_DIST_DIR, UPLOADS_DIR } from './lib/paths';
import { apiNotFound, errorHandler } from './middleware/error';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { brandsRouter } from './modules/brands/brands.routes';
import { cartRouter } from './modules/cart/cart.routes';
import { categoriesRouter } from './modules/categories/categories.routes';
import { contactRouter } from './modules/contact/contact.routes';
import { couponsRouter } from './modules/coupons/coupons.routes';
import { homeRouter } from './modules/home/home.routes';
import { newsletterRouter } from './modules/newsletter/newsletter.routes';
import { ordersRouter } from './modules/orders/orders.routes';
import { bankCallbackRouter, paymentsRouter } from './modules/payments/payments.routes';
import { productsRouter, reviewsRouter } from './modules/products/products.routes';
import { seoRouter, sendPage } from './modules/seo/seo.routes';
import { usersRouter } from './modules/users/users.routes';
import { wishlistRouter } from './modules/wishlist/wishlist.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      // The SPA (served in production) loads images from /uploads and remote placeholder hosts.
      contentSecurityPolicy: isProduction
        ? {
            directives: {
              'img-src': ["'self'", 'data:', 'blob:', 'https:'],
              // Bank of Georgia's instalment calculator.
              'script-src': ["'self'", 'https://webstatic.bog.ge'],
              'connect-src': ["'self'", 'https://*.bog.ge'],
              'frame-src': ["'self'", 'https://*.bog.ge'],
            },
          }
        : false,
    }),
  );
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use('/api/payments/bog/callback', bankCallbackRouter);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  if (!isTest) app.use(morgan('dev'));

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', fallthrough: true }));

  const api = Router();
  api.use(localeMiddleware);
  api.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  api.use('/auth', authRouter);
  api.use('/users/me', usersRouter);
  api.use('/categories', categoriesRouter);
  api.use('/brands', brandsRouter);
  api.use('/products', productsRouter);
  api.use('/reviews', reviewsRouter);
  api.use('/home', homeRouter);
  api.use('/cart', cartRouter);
  api.use('/wishlist', wishlistRouter);
  api.use('/coupons', couponsRouter);
  api.use('/orders', ordersRouter);
  api.use('/payments', paymentsRouter);
  api.use('/newsletter', newsletterRouter);
  api.use('/contact', contactRouter);
  api.use('/admin', adminRouter);
  api.use(apiNotFound);

  app.use('/api', api);
  app.use(seoRouter);

  if (isProduction && existsSync(CLIENT_DIST_DIR)) {
    app.use(express.static(CLIENT_DIST_DIR, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api(?:\/|$)|\/uploads(?:\/|$)).*/, sendPage);
  }

  app.use(errorHandler);
  return app;
}
