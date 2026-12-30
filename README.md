# Lumen Market — Full-Stack E-commerce Platform

A complete, production-style online shop: customer storefront, account area, multi-step checkout and an admin
dashboard, backed by a real REST API and PostgreSQL.

| Layer | Tech |
|---|---|
| Frontend (`client/`) | React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, Zustand (client state), TanStack Query (server state), React Hook Form + Zod, Axios, Lucide icons |
| Backend (`server/`) | Node 22+/Express 5, Prisma ORM, PostgreSQL 16, JWT (httpOnly cookies) with refresh-token rotation, bcrypt, Helmet, rate limiting, Multer uploads |
| Shared (`shared/`) | Zod schemas, DTO types, constants and pricing logic used by **both** client and server |

## Features

- **Storefront:** hero slider, featured categories, trending, best sellers, new arrivals, deals with countdown,
  recommendations, brands, testimonials and newsletter. The mega menu is built from the category tree in the
  database, the mobile menu has expandable categories, and search autocompletes products, categories and brands.
- **Catalog:** the filters live in the URL, so a filtered page can be shared or bookmarked. You can filter by
  category (including subcategories), price, brand, rating, availability and sale status, all combined. Results
  can be sorted, filter chips can be removed one by one, there is a "Clear all" button, and you can switch
  between numbered pages and **Load more** (which also loads automatically as you scroll).
- **Product page:** image gallery with zoom and lightbox, color and size options with per-variant stock, quantity
  limited by stock, rating breakdown with paginated reviews and a review form, specs, and delivery and returns
  info. Also shows related products and recently viewed items.
- **Cart & wishlist:** guests keep their cart and wishlist in the browser, and they are merged into the
  account when the guest signs in. Includes a slide-out mini cart, a free-shipping progress bar and coupons.
- **Checkout:** four steps (shipping → delivery → payment → review), with or without an account. Payment by card or
  instalments on Bank of Georgia's own page, or cash on delivery. The server recalculates every price and reserves
  stock in a single transaction.
- **Languages:** Georgian (default) and English. Texts are in `client/src/locales/ka/`; a test fails when one is missing.
- **Account:** overview, orders with a status timeline, order cancellation, "buy again", saved addresses,
  profile and password change.
- **Auth:** register, login, logout, forgot/reset password (in development the reset link is printed to the
  server console and returned in the API response).
- **Admin dashboard:** KPIs and a sales chart, management of products (with image upload, variants and specs),
  categories, brands, orders (status updates), customers (roles), reviews (moderation), coupons and contact
  messages.
- **UX:** skeleton loading states, toasts, empty and error states, smooth animations, accessible menus and dialogs,
  responsive layouts (desktop-first, tuned for tablet and mobile).

## Getting started

Prerequisites: **Node ≥ 22.12** (Node 24 LTS recommended) and **Docker Desktop**. On WSL, turn on *Settings →
Resources → WSL integration* for your distro.

```bash
npm install                      # installs all workspaces
cp .env.example server/.env      # then adjust secrets if you like
npm run db:up                    # starts PostgreSQL 16 in Docker (creates shop + shop_test databases)
npm run db:migrate               # applies Prisma migrations
npm run assets                   # (re)generates the SVG product/category/banner artwork in client/public/images
npm run db:seed                  # seeds ~100 products, users, reviews, orders, coupons
npm run dev                      # API on :4000 + web app on http://localhost:5173
```

### Demo accounts (local development only)

`npm run db:seed` **deletes everything** in the database first, and refuses to run on a remote one.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@shop.dev` | `Admin123!` |
| Customer | `customer@shop.dev` | `Customer123!` |

Coupons: `WELCOME10` (10% off), `SUMMER15` (15% off over 50 ₾), `SAVE20` (20 ₾ off over 150 ₾).
Card payment appears once `BOG_CLIENT_ID` and `BOG_CLIENT_SECRET` are set; without them only cash on delivery is offered.

## Scripts (repo root)

| Script | Description |
|---|---|
| `npm run dev` | Run API and web app together |
| `npm run build` | Build server (tsup) and client (Vite) |
| `npm run typecheck` | Type-check shared, server and client |
| `npm run lint` | ESLint across the monorepo |
| `npm test` | Client unit tests (Vitest) and API integration tests (Vitest + Supertest against `shop_test`) |
| `npm run db:up` / `db:down` | Start or stop the Postgres container |
| `npm run db:migrate` / `db:seed` / `db:reset` | Prisma migrate, seed, or full reset |

For production see [docs/DEPLOY.md](docs/DEPLOY.md) (in Georgian). In short: set `NODE_ENV=production`, run `npm run build`, then
`npm start -w server`, which also applies database migrations. The API then also serves
`client/dist` (single-page-app fallback included).

### Notes for WSL users

- If the project lives on a Windows drive (`/mnt/c/...`), file-change events don't reach WSL. The Vite config turns on
  polling automatically in that case. For the API's `tsx watch`, run `CHOKIDAR_USEPOLLING=1 npm run dev`. Cloning
  into the WSL filesystem (e.g. `~/projects`) is much faster.
- `npm run db:up` needs Docker Desktop's WSL integration. Any PostgreSQL 16+ instance with the credentials from
  `server/.env` works too.

## Project structure

```
shared/src            Zod schemas, DTO types, constants, pricing (single source of truth)
server/prisma         schema.prisma, migrations, seed.ts, seed-data/*.json (catalog)
server/src
  config/ lib/        env validation, prisma client, jwt/cookies, mappers, errors
  middleware/         authenticate, requireRole, validate (Zod), errorHandler, rate limits
  modules/<domain>/   routes → controllers → services (auth, products, cart, orders, admin, …)
server/tests          Supertest integration tests
client/src
  api/                axios instance (401 → refresh → retry), endpoint modules, query keys
  app/                router (lazy routes), layouts, auth guards, error boundary
  components/ui       design-system primitives (Button, Form fields, Modal/Drawer, Tabs, Rating, …)
  components/layout   Navbar, MegaMenu, MobileMenu, SearchAutocomplete, CartDrawer, Footer
  components/product  ProductCard, grids, carousels
  features/<domain>/  data hooks + feature components (catalog, cart, wishlist, checkout, account, admin, …)
  stores/             Zustand stores (auth session, guest cart/wishlist, UI, toasts)
  pages/              route components composing features
scripts/              generate-assets.mjs (SVG artwork generator)
docs/API.md           REST API reference
```

See [docs/API.md](docs/API.md) for the full endpoint reference.
# Shop
# Shop
