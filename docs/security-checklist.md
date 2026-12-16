# Security Checklist and Authorization Model (Issue #11)

This is the route-by-route security checklist for Basic. Checks marked **Verified (static/unit)** are covered by automated tests or static inspection that run without Supabase/database; checks requiring live Supabase/PostgreSQL are marked **Requires deployed environment**.

## Authentication and authorization model

- **Authentication:** Supabase Auth cookies; `proxy.ts` refreshes sessions for `/account/*`, `/admin/*`, `/api/admin/*`, `/api/customer/*`, and `/api/public/bookings/*`.
- **Roles:** `Profile.role` is `ADMIN` or `CUSTOMER` (see `ProfileRole`).
- **Admin guard:** `requireAdmin(request)` (`lib/api/auth.ts`) verifies the session, loads the profile, requires `role === 'ADMIN'`, and for mutating methods (`POST`, `PUT`, `PATCH`, `DELETE`) requires a same-origin `Origin` header matching the request URL origin.
- **Admin pages:** `requireAdminPage()` gates `/admin`, `/admin/[resource]`, `/admin/site-settings`; unauthenticated/non-admin users are redirected to `/admin/login`. `/admin/login` is intentionally public. Admin metadata sets `robots: noindex`.
- **Customer guard:** `requireAuth(request)` requires any authenticated profile and same-origin for mutations; customer endpoints scope queries to the authenticated user's own `Customer` row (`profileId`).
- **Guest booking access:** HMAC-SHA256 token signed with server-only `SUPABASE_SECRET_KEY`, bound to `bookingId` + `holdExpiresAt`, verified with `timingSafeEqual`, sent as `X-Booking-Access-Token`. Customers may access their own bookings; guests need the valid token.
- **Public booking mutations:** `assertSameOrigin(request)` required on booking creation, cash payment, and proof upload.
- **Service-role usage:** `SUPABASE_SECRET_KEY` is read only in server-only modules (`lib/supabase/admin.ts`, `lib/api/guest-booking-access.ts`, `scripts/seed-admin.mjs`) and never in client-bundled code (`NEXT_PUBLIC_*` only exposes Supabase URL/publishable key, app URL, GA ID, verification IDs).
- **Origin/CSRF:** Same-origin check for all state-changing public and Admin endpoints; cookies are handled by Supabase SSR helpers.
- **Input validation:** Zod `.strict()` schemas reject unknown fields; JSON body default limit 64 KB (booking create 16 KB); multipart upload request limit `5 MB + 64 KB` with explicit Content-Length; UUID/date/query validation; money integers and ISO 4217/BCP 47 validated.
- **Rate limiting:** in-process best-effort limiter (`lib/api/rate-limit.ts`): public booking create 20/min, availability 120/min, proof upload 10/min, cash confirm 10/min. For multi-instance production, also enforce a shared limit at the proxy/CDN/WAF; see the code comment.
- **Error handling/logging:** `handleError` maps known `AppError`/Zod/syntax errors and returns generic `500 INTERNAL_ERROR` otherwise; `logServerError` logs a sanitized object (name/code/status/message) with credentials/connection-string passwords redacted. API responses include `Cache-Control: private, no-store, max-age=0` and `X-Content-Type-Options: nosniff`.
- **Security headers (`next.config.ts`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **OAuth callback:** `/auth/callback` accepts only a verified Google user (`provider`/`providers` includes `google` and `email_confirmed_at`), otherwise signs out locally and redirects to `/login?error=google`; provisioning errors redirect to `/login?error=setup`. Verified redirect targets are constructed with `new URL(..., request.url)` on the same origin.
- **First admin:** `scripts/seed-admin.mjs` requires `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` (>= 12 chars) plus server Supabase credentials, creates/updates the Supabase Auth user with `email_confirm: true`, and creates/promotes the `ADMIN` profile. No default/shared admin password is committed or seeded.

## Route-by-route checklist

Legend: **Admin** = `requireAdmin`; **Customer** = `requireAuth` + own-customer scoping; **Guest/owner** = customer-owner or valid guest token; **Origin** = same-origin enforced; **Rate** = rate limited; **Static/unit** = covered by `tests/security.test.mjs` and static checks.

### Public API

| Route | Method | Authorization | Other controls | Status |
| --- | --- | --- | --- | --- |
| `/api/public/availability` | GET | Public | UUID/date/duration validation, rate limit 120/min | Static/unit |
| `/api/public/barbers` | GET | Public | Active-only public fields, UUID query validation | Static/unit |
| `/api/public/branches` | GET | Public | Active branches + schedules | Static/unit |
| `/api/public/payment-options` | GET | Public | Active options only; QR signed URL | Static/unit |
| `/api/public/services` | GET | Public | Active services only | Static/unit |
| `/api/public/site-settings` | GET | Public | Public branding fields only (not service-role secrets) | Static/unit |
| `/api/public/bookings` | POST | Public (optional session attaches customer) | Origin, rate limit 20/min, 16 KB JSON, strict schema, availability/concurrency guards, returns guest token only for guest bookings | Static/unit |
| `/api/public/bookings/[id]/cash-payment` | POST | Guest/owner (customer id match or guest token) | Origin, rate limit 10/min, strict schema, UUID, state/expiry/hold guards | Static/unit |
| `/api/public/bookings/[id]/payment-proof` | POST | Guest/owner | Origin, rate limit 10/min, state/expiry, multipart/file validation, private bucket | Static/unit |
| `/api/auth/logout` | POST | Origin | Clears session | Static check |
| `/auth/callback` | GET | OAuth code exchange, verified Google user | Redirect validation/error paths, no open redirect | Manual + unit-adjacent review |

### Customer API

| Route | Method | Authorization | Other controls | Status |
| --- | --- | --- | --- | --- |
| `/api/customer/bookings` | GET | Customer (session, own `customerId`) | Pagination limits | Static/unit |
| `/api/customer/transactions` | GET | Customer (own `customerId`) | Pagination limits | Static/unit |
| `/api/customer/profile` | GET/PATCH | Customer (own profile) | Origin via `requireAuth`, strict schema, UUID | Static/unit |
| `/api/customer/account` | POST | Authenticated Supabase user | Origin, strict schema, provisioning service | Static/unit |

### Admin API (all require `requireAdmin(request)`; mutations also check same-origin inside `requireAdmin`)

| Route | Methods | Additional controls | Status |
| --- | --- | --- | --- |
| `/api/admin/bookings` | GET | Filters (status/branch/barber validated), pagination | Static/unit |
| `/api/admin/bookings/[id]` | GET/PATCH | UUID, strict status schema, lifecycle/transaction guards, atomic history | Static/unit |
| `/api/admin/bookings/[id]/payment-proof` | GET | UUID, 60-second signed URL | Static/unit |
| `/api/admin/branches` | GET/POST | Strict schema, unique slug conflict | Static/unit |
| `/api/admin/branches/[id]` | PATCH/DELETE | UUID, strict schema, soft-delete (inactive) | Static/unit |
| `/api/admin/barbers` | GET/POST | Strict schema, Admin-only; active branch check; private photo upload cleanup | Static/unit |
| `/api/admin/barbers/[id]` | PATCH/DELETE | UUID, strict schema, photo replacement cleanup | Static/unit |
| `/api/admin/services` | GET/POST | Strict schema, integer minor units | Static/unit |
| `/api/admin/services/[id]` | PATCH/DELETE | UUID, strict schema | Static/unit |
| `/api/admin/schedules` | GET/POST | Type allowlist (`branch`/`barber`), strict schemas, conflict check | Static/unit |
| `/api/admin/schedules/[id]` | PATCH/DELETE | UUID, strict schemas | Static/unit |
| `/api/admin/payment-options` | GET/POST | Origin (`assertSameOrigin` + `requireAdmin`), QR image upload cleanup, method validators | Static/unit |
| `/api/admin/payment-options/[id]` | PATCH | UUID, origin, upload cleanup | Static/unit |
| `/api/admin/reports/summary` | GET | Branch filter UUID, timezone/currency aware | Static/unit |
| `/api/admin/reports/barbers` | GET | Branch filter UUID, buffer-aware occupancy | Static/unit |
| `/api/admin/reports/services` | GET | Branch filter UUID, 30-day window | Static/unit |
| `/api/admin/site-settings` | GET/PATCH | Origin, strict schema, logo upload cleanup, validated colors/URLs/phone/email | Static/unit |

### Admin pages and client boundary

| Area | Control | Status |
| --- | --- | --- |
| `/admin`, `/admin/[resource]`, `/admin/site-settings` | `requireAdminPage()` redirects 401/403 to `/admin/login`; dynamic resource allowlist excludes Premium slugs | Static/unit + build boundary |
| Client components | No server-only secrets imported/bundled (`SUPABASE_SECRET_KEY` only in server modules) | Static/unit |
| Supabase RLS | Application authorization is enforced in API/services with direct PostgreSQL via server-side `DATABASE_URL`. If you additionally expose Supabase tables to client keys, enable RLS on all tables; do not rely on RLS alone for app correctness. See [database.md](./database.md). | Requires deployed environment |

## RLS and service-role assumptions

- The app talks to PostgreSQL using server-only `DATABASE_URL` and does not expose Supabase table REST access to browsers. Security therefore depends on server route guards and domain services, not on RLS policies alone.
- `SUPABASE_SECRET_KEY` bypasses RLS and is used only in server code for Auth Admin (seeding admin) and Storage admin (private buckets/signed URLs). Never expose it via `NEXT_PUBLIC_*` or client components.
- If a buyer enables Supabase client queries or public Storage buckets, they must configure RLS/storage policies separately; do not weaken the server-side guards.

## Negative authorization tests

`tests/security.test.mjs` (`npm run test:unit`) covers:

- `assertSameOrigin` rejects missing/cross-origin requests and accepts same origin.
- Guest booking token binds booking id, expiry, signature and rejects tampering/expiry.
- Customer ownership predicates block cross-customer access and require guest token otherwise.
- Strict write schemas reject unknown fields.
- Unhandled errors return generic 500 messages and sanitized server logs.
- Every exported Admin API handler calls `requireAdmin`; every public mutation calls `assertSameOrigin`; guest routes enforce ownership; every customer handler requires authentication.
- Admin pages are gated and client components do not import server-only secrets.

## Remaining live-environment checks (partially blocked)

Verified live on local PostgreSQL 15.17 (2026-12-16) with `next start` and local-only placeholder Supabase env (public/unauthenticated paths only):

- Unauthenticated Admin APIs (`GET /api/admin/site-settings`, `/api/admin/services`, `POST /api/admin/services`, `DELETE /api/admin/services/[id]`) returned 401; cross-origin Admin POST returned 403.
- Public booking mutations: missing/cross-origin guest token returned 403; cross-origin booking create returned 403; invalid availability returned 400; invalid payment-proof file type returned 400 before Storage; negative auth/ownership static tests pass.

Still requires an isolated Supabase/browser deployment — blocked here because the user's Supabase free-tier quota is exhausted and no browser binary is available:

- Real Supabase auth cookies/session refresh, Google OAuth callback/customer provisioning, Admin email/password login/logout, and `seed:admin` live provisioning (its missing-env guard was verified).
- Actual Storage bucket private policy, signed URL expiry behavior, and real upload success.
- RLS state of buyer's Supabase project (app does not manage RLS migrations).
- Rate limiting behind the buyer's production proxy/CDN.
- Browser E2E negative auth checks in `tests/e2e/public-and-boundary.spec.ts` (API-level 401/403 checks were verified live above; browser run is pending).
