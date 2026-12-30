import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Router, type RequestHandler } from 'express';
import { STORE } from '@shop/shared';
import { env } from '../../config/env';
import { CLIENT_DIST_DIR } from '../../lib/paths';
import { prisma } from '../../lib/prisma';

export const seoRouter = Router();

const PRIVATE_PATHS = ['/admin', '/account', '/checkout', '/cart', '/wishlist', '/order/', '/login', '/register', '/forgot-password', '/reset-password', '/search', '/api/'];
const STATIC_PAGES = ['/', '/shop', '/deals', '/new-arrivals', '/about', '/contact'];

const escape = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const absolute = (url: string) => (/^https?:\/\//.test(url) ? url : `${env.CLIENT_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`);

seoRouter.get('/robots.txt', (_req, res) => {
  res
    .type('text/plain')
    .send(['User-agent: *', ...PRIVATE_PATHS.map((p) => `Disallow: ${p}`), '', `Sitemap: ${env.CLIENT_ORIGIN}/sitemap.xml`, ''].join('\n'));
});

seoRouter.get('/sitemap.xml', async (_req, res) => {
  const [categories, products] = await Promise.all([
    prisma.category.findMany({ select: { slug: true }, orderBy: { slug: 'asc' } }),
    prisma.product.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true }, orderBy: { slug: 'asc' }, take: 45_000 }),
  ]);
  const entry = (route: string, lastmod?: Date) =>
    `<url><loc>${escape(env.CLIENT_ORIGIN + route)}</loc>${lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`;
  res
    .type('application/xml')
    .send(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...STATIC_PAGES.map((p) => entry(p)),
        ...categories.map((c) => entry(`/category/${encodeURIComponent(c.slug)}`)),
        ...products.map((p) => entry(`/product/${encodeURIComponent(p.slug)}`, p.updatedAt)),
        '</urlset>',
      ].join('\n'),
    );
});

interface PageMeta {
  title: string;
  description: string;
  image: string;
  status: 200 | 404;
  type: 'website' | 'product';
}

const DEFAULT_META: PageMeta = {
  title: `${STORE.name} — ონლაინ მაღაზია`,
  description: `${STORE.name} — ტექნიკა, ტანსაცმელი, სახლი, სპორტი და სილამაზე. მიწოდება მთელ საქართველოში.`,
  image: '/logo-aagde.ge.png',
  status: 200,
  type: 'website',
};

/** Crawlers and link previews (Facebook, Messenger…) don't run the app, so they get these tags in the HTML itself. */
export async function pageMeta(route: string): Promise<PageMeta> {
  const [, kind, rawSlug] = /^\/(product|category)\/([^/]+)\/?$/.exec(route) ?? [];
  if (!kind || !rawSlug) return DEFAULT_META;
  let slug: string;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {
    return { ...DEFAULT_META, status: 404 };
  }
  if (kind === 'product') {
    const p = await prisma.product.findFirst({
      where: { slug, isActive: true },
      include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
    });
    if (!p) return { ...DEFAULT_META, status: 404 };
    return {
      title: `${p.nameKa || p.name} · ${STORE.name}`,
      description: p.shortDescriptionKa || p.shortDescription || DEFAULT_META.description,
      image: p.images[0]?.url ?? DEFAULT_META.image,
      status: 200,
      type: 'product',
    };
  }
  const c = await prisma.category.findUnique({ where: { slug } });
  if (!c) return { ...DEFAULT_META, status: 404 };
  return {
    ...DEFAULT_META,
    title: `${c.nameKa || c.name} · ${STORE.name}`,
    description: c.descriptionKa || c.description || DEFAULT_META.description,
    image: c.image ?? DEFAULT_META.image,
  };
}

export function renderPage(template: string, route: string, meta: PageMeta) {
  const tags = [
    `<meta name="description" content="${escape(meta.description)}" />`,
    `<link rel="canonical" href="${escape(env.CLIENT_ORIGIN + route)}" />`,
    `<meta property="og:site_name" content="${escape(STORE.name)}" />`,
    `<meta property="og:type" content="${meta.type}" />`,
    `<meta property="og:title" content="${escape(meta.title)}" />`,
    `<meta property="og:description" content="${escape(meta.description)}" />`,
    `<meta property="og:url" content="${escape(env.CLIENT_ORIGIN + route)}" />`,
    `<meta property="og:image" content="${escape(absolute(meta.image))}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    ...(meta.status === 404 ? ['<meta name="robots" content="noindex" />'] : []),
  ];
  return template
    .replace(/<meta\s+name="description"[^>]*>/, '')
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(meta.title)}</title>\n    ${tags.join('\n    ')}`);
}

let template: string | undefined;

/** Serves the app for every address that is not an API call or a file. */
export const sendPage: RequestHandler = async (req, res) => {
  template ??= readFileSync(path.join(CLIENT_DIST_DIR, 'index.html'), 'utf8');
  const meta = await pageMeta(req.path).catch((err) => {
    console.error('[seo] Page tags could not be loaded', err);
    return DEFAULT_META;
  });
  res.status(meta.status).set('Cache-Control', 'no-cache').type('html').send(renderPage(template, req.path, meta));
};
