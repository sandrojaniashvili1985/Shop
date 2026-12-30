# REST API Reference

Base URL: `/api` (Vite dev server proxies `/api` and `/uploads` to the Express server on port 4000).
All request/response bodies are JSON. Shared Zod schemas & DTO types live in [`shared/src`](../shared/src).

**Errors** always use the shape `ApiError`: `{ "message": string, "code"?: string, "details"?: { [field]: string[] } }`
with status codes 400 (validation, `code: "VALIDATION_ERROR"` + `details`), 401 (unauthenticated), 403 (forbidden),
404, 409 (conflict), 429 (rate limited), 500, 502 (`PAYMENT_UNAVAILABLE`).

**Auth** uses httpOnly cookies: `access_token` (JWT, 15 min, path `/`) and `refresh_token` (opaque random token,
stored hashed in DB, 7 days, path `/api/auth`, rotated on every refresh). Cookies are `SameSite=Lax`, `Secure` in production.
On `401` the client calls `POST /auth/refresh` once and retries.

Money values are numbers (Georgian lari, 2 decimals). Dates are ISO strings.

`Accept-Language: ka` returns Georgian product and category texts where they exist. Error messages are in English; the
client translates them.

## Auth — `/api/auth`
| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/register` | `RegisterInput` | `201 { user: User }` + cookies (409 if email taken) |
| POST | `/login` | `LoginInput` | `{ user: User }` + cookies (401 invalid credentials) |
| POST | `/logout` | – | `204`, revokes refresh token, clears cookies |
| POST | `/refresh` | – (refresh cookie) | `{ user: User }` + rotated cookies |
| GET | `/me` | – | `{ user: User }` |
| POST | `/forgot-password` | `ForgotPasswordInput` | `{ message, devResetUrl? }` — same message whether or not the email exists; in non-production the reset URL (`${CLIENT_ORIGIN}/reset-password?token=…`) is logged and returned as `devResetUrl` |
| POST | `/reset-password` | `ResetPasswordInput` | `{ message }` — token valid 1h, single use, revokes all refresh tokens |
| POST | `/change-password` 🔒 | `ChangePasswordInput` | `{ message }`; signs out every other device |

Login/register/forgot/reset are rate limited.

## Catalog
| Method | Path | Notes / Response |
|---|---|---|
| GET | `/categories` | `Category[]` tree (top level sorted by `sortOrder`), `productCount` includes descendants |
| GET | `/categories/:slug` | `Category` (with `children`) + `breadcrumbs: {name,slug}[]` |
| GET | `/brands` | `Brand[]` with `productCount` |
| GET | `/products` | query = `productQuerySchema` → `ProductListResponse` |
| GET | `/products/suggest?q=` | `SearchSuggestions` (≤6 products, ≤4 categories, ≤3 brands; q ≥ 2 chars else empty) |
| GET | `/products/by-ids?ids=a,b,c` | `ProductSummary[]` in requested order (max 50) |
| GET | `/products/:slug` | `ProductDetail` (increments `viewCount`; 404 when missing or inactive) |
| GET | `/products/:slug/related` | `ProductSummary[]` (≤8, same category first, then same parent category) |
| GET | `/products/:slug/reviews?page&limit&sort` | `Paginated<Review>`; sort = `newest` (default) \| `highest` \| `lowest` \| `helpful` |
| POST | `/products/:slug/reviews` 🔒 | `ReviewInput` → `201 Review`; 409 if already reviewed; sets `isVerifiedPurchase` if user has a DELIVERED/SHIPPED order with the product; recalculates `ratingAvg`/`reviewCount` |
| POST | `/reviews/:id/helpful` 🔒 | `{ helpfulCount }` (idempotent per user) |
| GET | `/home` | `HomeData` |

### `GET /products` semantics
- Only `isActive` products.
- `category` = slug; includes all descendant categories.
- `q` = case-insensitive match on name, short description, brand name, category name.
- `brands` = comma-separated brand slugs (OR within brands).
- `minPrice`/`maxPrice` on `price`; `rating` = minimum `ratingAvg`; `inStock` = `stock > 0`;
  `onSale` = `compareAtPrice > price`; `isNew` = created within `NEW_ARRIVAL_DAYS`; `featured` = `isFeatured`.
- All filters combine with AND.
- `sort`: `popular` (soldCount desc), `newest` (createdAt desc), `price_asc`, `price_desc`, `rating` (ratingAvg desc, reviewCount desc). Tie-break by id.
- `facets` are computed over the result set **ignoring** the facet's own filter (brands facet ignores `brands`,
  price range ignores min/max price), so users can widen selections. `ratingCounts[n]` = count with ratingAvg ≥ n.
- `category` in the response is the resolved category (with children + breadcrumbs) or `null`.

### `ProductSummary` mapping
`image` = first image URL, `hoverImage` = second image URL or null, `discountPercent` via shared `discountPercent()`,
`isNew` = created within `NEW_ARRIVAL_DAYS`, `hasVariants` = variants.length > 0. For products with variants,
`stock` = sum of variant stock (kept in sync on write).

### `GET /home`
`featuredCategories` = top-level categories (with children), `trending` = top 8 by viewCount, `bestSellers` = top 8 by
soldCount, `newArrivals` = 8 newest, `deals` = 8 with highest discount %, `recommended` = 8 featured/highly rated,
`brands` = all brands, `testimonials` = 6 recent 5★ approved reviews with product info.

## Cart — `/api/cart` 🔒
Every mutation returns the full cart `CartLine[]` (ordered by createdAt). Quantities are clamped to
`min(MAX_CART_QUANTITY, available stock)`; a request for an out-of-stock item returns 409.
Products with variants require `variantId` (400 otherwise).

| Method | Path | Body |
|---|---|---|
| GET | `/` | – |
| POST | `/items` | `CartItemInput` (adds to existing line quantity) |
| PATCH | `/items/:id` | `{ quantity }` (sets) |
| DELETE | `/items/:id` | – |
| DELETE | `/` | – → `204` |
| POST | `/merge` | `{ items: CartItemInput[] }` — merges guest cart (sums quantities, clamps) |
| POST | `/preview` (public, no auth) | `{ items: CartItemInput[] }` → `CartLine[]` for guest carts; line `id` = `${productId}:${variantId ?? ''}`; silently drops missing/inactive products |

## Wishlist — `/api/wishlist` 🔒
| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/` | – | `ProductSummary[]` |
| POST | `/` | `{ productId }` | `{ productIds: string[] }` |
| DELETE | `/:productId` | – | `{ productIds: string[] }` |
| POST | `/merge` | `{ productIds }` | `ProductSummary[]` |

## Coupons
`POST /api/coupons/validate` `{ code, subtotal }` → `CouponResult` — 404 unknown/inactive/expired,
400 when `subtotal < minSubtotal` (message mentions the minimum).

## Payments — `/api/payments`
| Method | Path | Notes |
|---|---|---|
| GET | `/options` | `PaymentOptions`: the methods that are switched on (`CARD`, `INSTALLMENT`, `COD`) and the client id for the bank's calculator |
| POST | `/bog/callback` | Called by Bank of Georgia. The signature is checked against the bank's public key, then the payment's state is read from the bank's receipt |

An order becomes `PAID` only from the bank's receipt, never from the redirect back to the site. Unpaid online orders
are closed automatically and their stock is returned.

## Orders — `/api/orders`
| Method | Path | Notes |
|---|---|---|
| POST | `/` | `CheckoutInput` → `201 PlacedOrder`. Works for guests too. The server re-prices every item, validates stock (409 naming the product) and the coupon, and reserves stock in one transaction. For `CARD` and `INSTALLMENT` the answer contains the address of the bank's page; 502 when the bank is unavailable |
| GET | `/?page&limit` 🔒 | `Paginated<Order>` (newest first, own orders) |
| GET | `/:id?token` | `Order`. Own orders, any order for admins, or a guest's order with the token from their link; 401 without either |
| POST | `/:id/cancel` 🔒 | `Order` — only PENDING/PROCESSING and not paid online; restocks items |

`estimatedDelivery` = createdAt + delivery method `maxDays` days (ISO string).

## Account — `/api/users/me` 🔒
| Method | Path | Body | Response |
|---|---|---|---|
| PATCH | `/` | `UpdateProfileInput` | `User` |
| GET | `/addresses` | – | `Address[]` (default first) |
| POST | `/addresses` | `SavedAddressInput` | `Address` (first address becomes default) |
| PATCH | `/addresses/:id` | `SavedAddressInput` | `Address` |
| DELETE | `/addresses/:id` | – | `204` (if default deleted, another becomes default) |
| POST | `/addresses/:id/default` | – | `Address[]` |

## Misc
- `POST /api/newsletter` `{ email }` → `{ message }` (idempotent; already-subscribed returns 200 with a friendly message)
- `POST /api/contact` `ContactInput` → `201 { message }`
- `GET /api/health` → `{ status: "ok" }`

## Admin — `/api/admin` 🔒 ADMIN only
| Method | Path | Notes |
|---|---|---|
| GET | `/stats?range=7\|30\|90` | `AdminStats` (changes = % vs previous period; excludes cancelled and unpaid online orders from revenue) |
| GET | `/products?page&limit&q&category&status` | `Paginated<AdminProductRow>`; status = `active` \| `inactive` \| `lowstock` \| `outofstock` |
| GET | `/products/:id` | `AdminProductDetail` |
| POST | `/products` | `AdminProductInput` → `201 AdminProductDetail` (slug auto from name if empty, unique-ified; SKUs auto-generated; stock = sum of variants when variants exist) |
| PUT | `/products/:id` | `AdminProductInput` → `AdminProductDetail` (replaces images/variants; keeps variant ids passed in) |
| DELETE | `/products/:id` | `204`; if product has order items → soft delete (`isActive=false`) |
| POST | `/uploads` | multipart field `image` (jpeg/png/webp/gif, ≤5MB) → `201 { url: "/uploads/<file>" }` |
| GET | `/categories` | flat `Category[]` (children: []) with `productCount` |
| POST/PUT/DELETE | `/categories[/:id]` | `AdminCategoryInput`; DELETE 409 if it has products or children; prevents cycles |
| GET | `/brands` · POST/PUT/DELETE `/brands[/:id]` | `AdminBrandInput`; DELETE 409 if has products |
| GET | `/orders?page&limit&status&q` | `Paginated<Order>` with `customer`; q matches orderNumber/email |
| GET | `/orders/:id` | `Order` with `customer` |
| PATCH | `/orders/:id/status` | `{ status }` → `Order` (cancelling restocks) |
| POST | `/orders/:id/refund` | Full refund of an order paid online by card → `Order`; becomes `REFUNDED` when the bank confirms |
| GET | `/users?page&limit&q` | `Paginated<AdminUserRow>` |
| PATCH | `/users/:id/role` | `{ role }` → `AdminUserRow` (400 when changing own role) |
| GET | `/reviews?page&limit&status=all\|pending\|approved` | `Paginated<AdminReviewRow>` |
| PATCH | `/reviews/:id` | `{ isApproved }` → `AdminReviewRow` (recalculates product rating from approved reviews) |
| DELETE | `/reviews/:id` | `204` |
| GET | `/coupons` · POST/PUT/DELETE `/coupons[/:id]` | `AdminCoupon` / `AdminCouponInput` |
| GET | `/messages?page&limit` | `Paginated<ContactMessage>` |
| PATCH | `/messages/:id/read` | `ContactMessage` |
