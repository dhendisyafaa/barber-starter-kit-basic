# Basic Feature Matrix and Repository Inventory

This inventory records the repository's implemented Basic boundary for [Issue #3](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/3). “Core” and “Premium” describe the intended product boundary in [product-scope.md](./product-scope.md).

## Feature matrix

| Area | Classification | Current implementation and boundary |
| --- | --- | --- |
| Public business website | Basic Core | Home, branches, and services pages; neutral defaults and configurable business identity are provided through Site Settings. |
| Branches and hours | Basic Core | Branches, branch schedules, barber assignments, barber schedules, and time off. Each branch stores a validated IANA timezone; legacy branches default to `Asia/Jakarta`. |
| Services and pricing | Basic Core | Service catalog and booking price/duration snapshots. Money is stored as currency-neutral integer minor units with validated ISO 4217 currency and BCP 47 locale settings; see [timezone-and-money.md](./timezone-and-money.md). |
| Availability and booking | Basic Core | Public slot lookup, guest-only booking, soft holds, booking status history, and Admin status handling. Buffer intervals are applied consistently per [booking-interval-rule.md](./booking-interval-rule.md); concurrent booking creation is serialized per barber in the database per [booking-concurrency.md](./booking-concurrency.md). |
| Guest booking access | Basic Core | Guest bookings require name and phone, receive an HMAC-signed access token, and submit cash/proof with `X-Booking-Access-Token`. Customer/member login, registration, and self-service account surfaces are not included. |
| Admin operations | Basic Core | One Admin Dashboard for booking, branch, service, barber, schedule, payment-option, site-setting, and operational-report management. There is no separate Operator Dashboard. |
| Manual payments | Basic Core | Cash, bank-transfer proof, and QRIS proof paths with configurable `PaymentOption` rows and a provider-neutral boundary (`lib/payments/provider.ts`); payment/transaction state machines and amount/currency cross-checks are enforced. No external gateway is implemented. See [payments.md](./payments.md). |
| Membership and loyalty | Premium-only; absent from Basic | Membership, points, policies, APIs, Admin UI, navigation, and booking rewards are removed. |
| Haircut/style inspiration | Premium-only; absent from Basic | Gallery/page/API, Admin resource, image adapters, and schema are removed. |
| Careers and recruitment | Premium-only; absent from Basic | Careers page, vacancy/application APIs, Admin UI, document handling, and schema are removed. |
| Operational reports | Basic Core | Summary, service, and barber reports are present. They use the selected branch timezone (or `Asia/Jakarta` for all branches) and the business currency/locale. |
| Site content | Obsolete legacy data | `SiteContent` had no runtime caller or API route and is removed from the Basic contract; its table is included in the offline removal migration and may contain data in existing deployments. |
| Notifications | Basic Core | Provider-neutral service (`lib/notifications/`) with event/recipient matrix, editable plain-text templates, `noop` default adapter (no sends), HTTPS webhook adapter, idempotent `NotificationDelivery` records (migration `20261216T1405_add_notification_deliveries`), and failure isolation. See [notifications.md](./notifications.md). |
| Demo data | Basic Core | Fictional, idempotent, Core-only demo seed `scripts/seed-demo.mjs` (`npm run seed:demo`) with safe-reset guards; never creates admins or Auth users. See [demo-data.md](./demo-data.md). |

## Page and route inventory

### App pages

| Route | Classification | Source and notes |
| --- | --- | --- |
| `/` | Basic Core | `app/page.tsx`; renders only Core business and booking sections. |
| `/branches` | Basic Core | `app/branches/page.tsx`. |
| `/services` | Basic Core | `app/services/page.tsx`. |
| `/booking` | Basic Core | `app/booking/page.tsx`; guest-only booking flow. |
| `/admin` | Basic Core | The single Admin Dashboard in `app/admin/page.tsx`. |
| `/admin/login` | Basic Core | `app/admin/login/page.tsx`. |
| `/admin/site-settings` | Basic Core | `app/admin/site-settings/page.tsx`. |
| `/admin/[resource]` | Basic Core | `app/admin/[resource]/page.tsx` allows only Core resources. |

Customer/member authentication surfaces (`/login`, `/register`, `/account`, `app/auth/callback/route.ts`, `app/api/auth/logout/route.ts`, `app/api/customer/*`, and `components/customer/`) are removed and return `404`; only Admin authentication (`/admin/login`) remains. `app/layout.tsx`, `app/manifest.ts`, `app/opengraph-image.tsx`, `app/icon.tsx`, `app/apple-icon.tsx`, `app/robots.ts`, and `app/sitemap.ts` provide shared app/SEO assets. The public `brand-mark.svg` is the neutral fallback asset.

### API routes

`{id}` and `{documentId}` below are dynamic path segments. Routes are grouped by product boundary. Removed customer/member routes (`/auth/callback`, `/api/auth/logout`, `/api/customer/*`) are not part of the app and return `404`.

**Basic Core — public**

- `/api/public/availability`
- `/api/public/barbers`
- `/api/public/bookings`
- `/api/public/bookings/{id}/cash-payment`
- `/api/public/bookings/{id}/payment-proof`
- `/api/public/branches`
- `/api/public/payment-options`
- `/api/public/services`
- `/api/public/site-settings`

**Basic Core — Admin**

- `/api/admin/barbers`, `/api/admin/barbers/{id}`
- `/api/admin/bookings`, `/api/admin/bookings/{id}`, `/api/admin/bookings/{id}/payment-proof`
- `/api/admin/branches`, `/api/admin/branches/{id}`
- `/api/admin/payment-options`, `/api/admin/payment-options/{id}`
- `/api/admin/reports/barbers`, `/api/admin/reports/services`, `/api/admin/reports/summary`
- `/api/admin/schedules`, `/api/admin/schedules/{id}`
- `/api/admin/services`, `/api/admin/services/{id}`
- `/api/admin/site-settings`

## Admin and public navigation

The public navigation in `components/home/navbar.tsx` contains Core business and booking links (`Services`, `Barbers`, `Branches`, `Feedback`, and `Book Now`) with universal English copy and no account link. Client-specific brand copy has been replaced with neutral defaults.

The Admin navigation in `components/admin/admin-sidebar.tsx` contains:

- **Core:** Dashboard Overview, Bookings, Branches, Services, Barbers, Schedules, Reports, Payment Options, Site Settings.
- The dynamic Admin resource page allowlist contains only Core resource slugs.

## Schema model and relation inventory

The active Prisma contract is `src/prisma/contract.prisma`. Relations in the “Relations” column are the model’s declared relations, not a claim that the related feature is Basic.

### Basic Core models

| Model | Declared relations |
| --- | --- |
| `Profile` | `Customer`; created `Transaction`s; actor on `BookingStatusEvent` and `PaymentStatusEvent`. |
| `Customer` | Optional `Profile`; `Booking`s; `Transaction`s. |
| `Branch` | `Barber`s; `BranchSchedule`s; `Booking`s; `Transaction`s. |
| `BranchSchedule` | Parent `Branch`. |
| `Barber` | Parent `Branch`; `BarberSchedule`s; `BarberTimeOff` entries; `Booking`s. |
| `BarberSchedule` | Parent `Barber`. |
| `BarberTimeOff` | Parent `Barber`. |
| `Service` | `BookingItem`s; `TransactionItem`s. |
| `Booking` | Optional `Customer`; `Branch`; `Barber`; `BookingItem`s; `BookingStatusEvent`s; optional `Transaction`. |
| `BookingItem` | Parent `Booking`; `Service`. |
| `BookingStatusEvent` | Parent `Booking`; optional actor `Profile`. |
| `BookingPolicy` | No model relations; stores buffer and soft-lock minutes. |
| `PaymentOption` | `Payment`s. |
| `Transaction` | Optional `Booking`, `Customer`, and creator `Profile`; `Branch`; `TransactionItem`s; `Payment`s. |
| `TransactionItem` | Parent `Transaction`; optional `Service`. |
| `Payment` | Parent `Transaction`; optional `PaymentOption`; `PaymentStatusEvent`s. |
| `PaymentStatusEvent` | Parent `Payment`; optional actor `Profile`. |
| `SiteSetting` | No model relations; stores social/contact URLs, logo path, currency, and locale. |

Core enums are `ProfileRole`, `BookingStatus`, `TransactionStatus`, `PaymentMethod`, and `PaymentStatus`.

The Basic contract contains only Core models and enums. Premium models, enums, and their relations are absent.

## Services, schemas, storage, and seed inventory

| Area | Current modules | Classification and notes |
| --- | --- | --- |
| Booking domain | `lib/services/availability.service.ts`, `lib/services/booking.service.ts`, `lib/timezone.ts`, `lib/money.ts` | Core. Availability and booking creation resolve branch-local wall-clock times in the branch IANA timezone and store UTC instants. Money helpers provide exact minor-unit arithmetic, parsing, and locale-aware formatting. |
| Admin data and auth | `lib/admin/page-auth.ts`, `lib/admin/queries.ts`, `lib/api/auth.ts` | Admin-only auth guard and Admin data. |
| API helpers | `lib/api/errors.ts`, `guest-booking-access.ts`, `pagination.ts`, `request.ts`, `response.ts` | Shared infrastructure. |
| Public data | `lib/public-data.ts`, `lib/public-services.ts`, `lib/queries/api.ts` | Shared/Core fetchers. |
| Core validation | `barber`, `booking`, `branch`, `payment-option`, `schedule`, `service`, `site-settings`, and `transaction` schemas under `lib/schemas/` | Core input validation. |
| Supabase/storage adapters | `lib/supabase/admin.ts`, `client.ts`, `private-storage.ts`, `barber-photos.ts`, `payment-options.ts`, `site-logo.ts` | Shared/Core auth, database, and storage integration. Keep privileged credentials server-side. |
| Core upload handling | `lib/uploads/barber-photo.ts`, `payment-option-image.ts`, `site-settings.ts` | Core assets; upload and private-access behavior is tracked separately. |
| Site/SEO helpers | `lib/site-config.ts`, `site-settings.ts`, `site-settings-types.ts`, `structured-data.ts`, `utils.ts` | Shared/Core; neutral fallbacks and request-time metadata use Site Settings for business identity and brand colors. |
| Admin UI | `components/admin/` | Shared Admin shell and Core workbenches only. |
| Booking UI | `components/booking/` | Basic Core guest-only booking flow. |
| Public home UI | `components/home/` | Core hero, services, barbers, branches, feedback, navbar, footer, and page frame. |
| Shared UI | `components/app-query-provider.tsx`, `theme-provider.tsx`, `theme-toggle.tsx`, `ui/button.tsx`, `components/seo/`, `components/services/` | Shared/Core presentation and providers. |
| Notifications | `lib/notifications/config.ts`, `dispatcher.ts`, `templates.ts`, `service.ts` | Core provider-neutral notification service/templates/config (`service.ts` is server-only; pure modules tested in Node). |
| Payments boundary | `lib/services/payment-lifecycle.ts`, `lib/payments/provider.ts`, `lib/uploads/payment-proof.ts` | Core manual payment/transaction state rules, provider adapter boundary, shared proof upload rules. |
| Security/shared helpers | `lib/api/auth.ts`, `lib/api/request.ts`, `lib/api/rate-limit.ts`, `lib/api/logging.ts`, `lib/api/guest-booking-access.ts`, `lib/supabase/private-storage.ts` | Admin authorization, same-origin/JSON limits, in-process rate limits, sanitized logging, guest token guard, private bucket helpers. |
| Seeds | `scripts/seed-admin.mjs`, `scripts/seed-demo.mjs` | `seed-admin` provisions/updates one Supabase Auth Admin and `Profile`; `seed-demo` creates fictional deterministic Core-only demo data with production-refusing reset guards. Neither contains default credentials. |
| Tests | `tests/*.test.mjs`, `tests/**/*.integration.test.mjs`, `tests/e2e/*.spec.ts`, `tests/support/integration-fixtures.mjs` | Unit/static, PostgreSQL integration (skip without `TEST_DATABASE_URL`), Playwright E2E specs (unrun in this workspace), CI workflow `.github/workflows/ci.yml`. See [testing.md](./testing.md), [e2e.md](./e2e.md). |

## Existing booking and payment behavior (implemented contracts)

The rules below are now explicitly approved/implemented and covered by unit tests (and integration/E2E tests where a live stack is available):

- Booking duration is the sum of selected active services. Slots are generated at 30-minute increments using branch/barber schedules and barber time off.
- The availability service, booking service, booking UI, Admin views, and reports use the branch IANA timezone for local dates, weekdays, day boundaries, and display; timestamps are stored as UTC instants. DST transition days are 23 or 25 hours, ambiguous local times resolve to the earlier occurrence, and nonexistent local times are rejected/skipped. See [timezone-and-money.md](./timezone-and-money.md).
- `BookingPolicy` defaults to a 15-minute soft lock and zero buffer minutes. The buffer is applied after each booking as `[startsAt, endsAt + bufferMinutesSnapshot)` and is used by slot generation, conflict pre-checks, the transactional guard, and barber occupancy reports. See [booking-interval-rule.md](./booking-interval-rule.md).
- `PENDING_PAYMENT` bookings block availability only while `holdExpiresAt` is in the future. `AWAITING_CONFIRMATION` and `CONFIRMED` block; `REJECTED`, `COMPLETED`, and `CANCELLED` do not. Expired holds are lazily cancelled on mutation and never block. See [booking-lifecycle.md](./booking-lifecycle.md).
- Concurrent booking creation acquires a PostgreSQL `FOR NO KEY UPDATE` row lock on the barber inside the creation transaction before the conflict re-check and insert, serializing overlapping requests per barber and returning `409 CONFLICT` to losers; see [booking-concurrency.md](./booking-concurrency.md).
- Public bookings are guest-only: guests supply a name and phone and receive an HMAC-signed access token bound to booking id and hold expiry. No customer/member login or account provisioning is present in Basic.
- New bookings start as `PENDING_PAYMENT`. Cash selection confirms immediately and clears the hold. Bank transfer and QRIS require proof and move the booking to `AWAITING_CONFIRMATION`.
- The centralized Admin transition matrix in [booking-lifecycle.md](./booking-lifecycle.md) permits `PENDING_PAYMENT -> AWAITING_CONFIRMATION|CONFIRMED|CANCELLED`, `AWAITING_CONFIRMATION -> CONFIRMED|REJECTED`, `CONFIRMED -> COMPLETED|CANCELLED`; `REJECTED`, `COMPLETED`, `CANCELLED` are terminal. Status, history, and transaction/payment effects are written atomically. See [payments.md](./payments.md) for payment/transaction boundaries.
- Service, booking-item, transaction-item, transaction, and payment amounts use currency-neutral integer minor units (`priceMinor`, `unitPriceMinorSnapshot`, `totalAmountMinor`, `amountMinor`) with currency snapshots on bookings, transactions, and payments. Precision follows the configured ISO 4217 currency (0/2/3/4 decimals), and arithmetic/formatting uses exact minor-unit operations. The migration renames legacy Rupiah integer columns in place, preserving existing IDR values exactly.
- Uploads follow shared 5 MB JPEG/PNG/WebP rules with extension/MIME/magic-byte validation, private buckets, signed URLs after authorization, and cleanup on failure. See [upload-policy.md](./upload-policy.md) and [security-checklist.md](./security-checklist.md).

### Product decisions still TBD

- Final product brand/visual identity, product license, pricing and support policy (owner decisions; see [licensing.md](./licensing.md), [release.md](./release.md)).
- Break/time-off overlap with the buffer remains a product edge decision.
- Future external payment gateways (none are implemented or advertised).
- Additional notification channels/providers beyond the generic `noop`/`webhook` adapters.
- RLS policy management for buyers who expose Supabase tables directly.

## Data migration and package boundary

- This is a separate Basic repository, not a runtime edition of the source client or Premium. There is no runtime edition/license gate. Runtime branding is neutral by default; historical migration identifiers remain unchanged.
- Premium APIs, pages, UI, services, storage adapters, models, enums, and relations are removed from the Basic source and contract. The offline forward migration `20261216T1006_remove_premium_modules` starts at contract `e345d623be4cca09f9f160ce56ecbd882e13a4ae86e04448c70b4d8d48f21f54` and drops the eight Premium tables plus the unused legacy `SiteContent` table. It preserves Core tables and data. Do not edit historical migrations or run destructive changes against an unknown/production database.
- Applying that migration permanently deletes rows in `ApplicationDocument`, `HaircutModel`, `JobApplicationStatusEvent`, `JobApplication`, `CareerVacancy`, `MembershipPointPolicy`, `MembershipPointTransaction`, `Membership`, and `SiteContent`. Back up the database before applying it and verify the migration against a non-production copy first. Export/backup any objects in the `haircut-models` and `career-applications` Supabase Storage buckets separately: database table drops do not delete stored objects. Applied and verified on the fresh local PostgreSQL 15.17 test database (2026-12-16) and in GitHub Actions CI on PostgreSQL 18 (run 49849378047); Premium and `SiteContent` tables were absent afterward.
- The tracked app migration history includes the initial schema, legacy schema changes, site-settings changes, and the Basic boundary removal migration. The current schema contract and generated Prisma artifacts must remain consistent.
- Migration `20261216T0945_add_site_brand_settings` adds nullable branding/contact columns to the existing `SiteSetting` table. Applied and verified on local PostgreSQL 15.17 (2026-12-16) and in CI on PostgreSQL 18 (run 49849378047).
- Migration `20261216T1227_add_timezone_and_currency` renames the five legacy money columns in place and adds currency snapshots, `SiteSetting.currency`/`locale`, and `Branch.timezone` with defaults (`IDR`, `id-ID`, `Asia/Jakarta`). Applied and verified on local PostgreSQL 15.17 (2026-12-16); see [timezone-and-money.md](./timezone-and-money.md).
- Migration `20261216T1405_add_notification_deliveries` adds the `NotificationDelivery` table (unique idempotency key and indexes) for Issue #17. Applied and verified on local PostgreSQL 15.17 (2026-12-16).
- Package metadata names the package `barber-starter-kit-basic`, marks it `private`, and sets `engines.node >=24.11.0`. Scripts cover dev, build, start, lint, typecheck, unit/integration/E2E/UX/boundary tests, contract emission, migration apply (`db:migrate`), demo seed (`seed:demo`), and Admin seed (`seed:admin`). CI workflow is in `.github/workflows/ci.yml`; run 49849378047 passed on commit `a05b9c6`. See [toolchain.md](./toolchain.md) and [testing.md](./testing.md).
- The manifest pins Next.js 16.4.5, React 19.3.0, and a mutually compatible Prisma 8 release-candidate set (`prisma@8.0.0-rc.43`, `@prisma/orm-postgres@8.0.0-rc.28`, `@prisma/cli-engine@0.10.4`). This RC exception is documented in [toolchain.md](./toolchain.md) with an upgrade procedure.
- Verified in this workspace (2026-12-17, after redesign/customer-auth removal/English conversion): `test:unit` 77/77, `typecheck`, `lint` (0 errors/2 benign warnings), `build` (41 route entries), `test:basic-boundary` 4/4; local PostgreSQL 15.17 serial integration 8/8 and production `next start` smoke (English public pages/Admin login/public APIs 200, `/admin` 307 to `/admin/login`, unauthenticated Admin API 401, removed customer/member routes 404). Earlier verified: `prisma migration check`, `npm audit` (0 vulnerabilities), local migrations/demo seed/idempotent rerun/guarded reset and 2026-12-16 baseline integration 9/9 twice. Historical GitHub Actions CI run 49849378047 on Node 24 + PostgreSQL 18 verified clean install without `--legacy-peer-deps`, migrations, demo seed, unit 78/78, build/boundary 3/3 and integration 9/9 before the customer-auth removal/English conversion. Still unverified/blocked: Supabase Admin Auth/Storage and `seed:admin` live provisioning, Playwright E2E runs and deployed-environment smoke test; product license, pricing/support policy, and final brand remain owner decisions. See [release.md](./release.md).
