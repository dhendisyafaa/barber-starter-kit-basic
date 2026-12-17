# Changelog

All notable changes to Barber Starter Kit Basic are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); releases intend to follow Semantic Versioning after the owner approves the product license/versioning policy. Migration names refer to directories under `migrations/app/`.

## [Unreleased]

### Added
- `NotificationDelivery` schema model and migration `20261216T1405_add_notification_deliveries` (unique `idempotencyKey`, event/booking/recipient/provider/status/attempt tracking, indexes); applied and verified locally on PostgreSQL 15.17.
- Provider-neutral transactional notification service (`lib/notifications/`): event/recipient matrix, deterministic universal English plain-text templates formatted in the branch timezone and configured currency/locale, `noop` default adapter (never sends), generic HTTPS `webhook` adapter, idempotent claim/send, failure isolation and sanitized error logging. Live local booking route verified `noop` SKIPPED and localhost webhook SENT/FAILED isolation. (Issue #17)
- Fictional, idempotent, Core-only demo seed `scripts/seed-demo.mjs` (`npm run seed:demo`) with production refusal guards and confirmed/allowlisted `--reset` safety; verified live on local PostgreSQL 15.17 (seed, idempotent rerun, refused production/unconfirmed-reset, confirmed reset). (Issue #16)
- Unit/static verification via Node built-in test runner (`npm run test:unit`, 12 test files) and PostgreSQL integration tests (`npm run test:integration`, skip safely without `TEST_DATABASE_URL`) with deterministic fixtures; verified 9/9 (serial) twice against local PostgreSQL 15.17. (Issue #13)
- Playwright E2E configuration and specs for public/boundary, guest booking and Admin operations (`npm run test:e2e`, `npm run test:e2e:install`); not yet executed in this workspace (no browser binary/Supabase Auth/Storage stack). (Issue #14)
- GitHub Actions CI workflow (`.github/workflows/ci.yml`): pinned actions, Node 24, PostgreSQL 18 service, lockfile install, audit, contract/migration check, lint, typecheck, unit tests, production build, boundary test, migration apply, demo seed, integration tests; passed in CI run 49849378047 on commit `a05b9c6`. (Issue #20)
- Typecheck, demo seed, contract emit, migration, test:unit/integration/e2e/ux scripts in `package.json`.
- Documentation set under `docs/`: setup, configuration, database/Supabase, customization, API, deployment, troubleshooting, testing, E2E, toolchain, UX/QA, notifications, demo data, booking lifecycle, payments, upload policy, security checklist, licensing. Root `THIRD_PARTY_NOTICES.md` and `CHANGELOG.md`.
- UX/accessibility polish: skip link to `#main-content`, main landmarks, semantic branch-selection buttons, mobile nav `aria-controls`, modal Escape/focus trap/restore and `role="status"`, global `:focus-visible` and `prefers-reduced-motion`. (Issue #15)
- Local live smoke verification on PostgreSQL 15.17 with `next start` and local-only placeholder Supabase env: public pages/APIs 200, guest booking 201, duplicate slot 422, cash confirmation 200, invalid availability/proof 400, cross-origin/missing-token 403, unauthenticated Admin APIs 401, and notification adapter paths.

### Changed
- Full UI/UX redesign across public home/services/branches, guest booking flow, Admin login/dashboard/workbenches, shared shell components and brand assets: warm ink/bone/brass design tokens in `app/globals.css`, Bodoni Moda display + Manrope body fonts, hairline borders, restrained radii, editorial section layouts, clearer form/status feedback and removed legacy racing-stripe/checkerboard/hard-shadow styling. Default brand colors updated to brass `#b08d57` / ink `#2a241d`.
- Home hero redesigned as a dark editorial stage with a photographic background under an ink gradient scrim, centered uppercase display tagline, real active branch/barber counts, and `Book Now` / `View services` actions; uses real Site Settings data, adds reduced-motion-safe `hero-rise` entrance motion, and translates the theme toggle accessible label to English. The footer no longer renders a Facebook link.
- Starter brand and seed copy renamed to `Dhens Barbershop` (tagline `Cut with intention.`) across Site Settings defaults, public assets, seeded branches/barbers/services/payment options/customers and docs; placeholder contacts use the reserved `.test` domain instead of `.example` or demo-labelled values.
- Converted all user-facing copy to universal English: public pages/components, booking flow, Admin workbenches, metadata/OG/manifest, validation and API messages, notification templates, demo seed copy, schemas, tests and docs. Default locale changed to `en-US` (legacy `id-ID` formatting remains valid); public copy avoids Indonesian-specific terms and region-specific example values.
- Booking status lifecycle centralized in `lib/services/booking-lifecycle.ts` and enforced atomically with `BookingStatusEvent` plus transaction/payment side effects; expired `PENDING_PAYMENT` holds no longer block availability and are lazily cancelled; duplicate retries cannot duplicate payment effects. (Issue #8)
- Payment/transaction boundaries made provider-neutral with configurable manual payment methods (`CASH`/`BANK_TRANSFER`/`QRIS`), documented state transitions, amount/currency cross-checks and adapter boundary (`lib/payments/provider.ts`). No external gateway is included. (Issue #9)
- Upload validation unified across UI/API/storage: 5 MB max, JPEG/PNG/WebP allowlist, extension/MIME/magic-byte checks, private buckets, post-authorization short-lived signed URLs, cleanup on failure, rate limits. (Issue #10)
- Dependency versions exact-pinned in `package.json`; `engines.node >=24.11.0`; `overrides` for `tar@8.1.9` and `@minimatch@11.0.13`; toolchain exceptions documented. (Issue #12)
- Existing booking/uploads/API documentation updated for the above behavior; README rewritten as a documentation hub with honest status.

### Fixed
- Booking buffer intervals applied after each service with per-booking snapshots (`booking-interval-rule.md`); concurrent booking creation serialized per barber with conflict mapping; branch IANA timezones replace Bandung-only scheduling; ISO 4217 currency with exact integer minor units. (Issues #4–#7)
- Route-by-route authorization audit and hardening: admin guard on all Admin APIs/pages, same-origin on mutations, guest HMAC token binding, strict schemas, sanitized logging, security headers. Customer/member auth guards removed with the Basic guest-only scope. (Issue #11)
- Dependency clean-install failure fixed: `@tanstack/react-query` and `@tanstack/react-query-devtools` aligned to exact `5.108.7`, and `package-lock.json` regenerated with peer dependencies resolved and `--legacy-peer-deps` disabled (includes transitive peer `redis` required by Prisma's Effect dependency). GitHub Actions CI run 49849378047 now passes clean install, audit, contract/migration check, lint, typecheck, unit/build/boundary, PostgreSQL 18 migrations/seed and integration 9/9.
- Prisma ORM 8 bulk deletes in demo seed reset and integration fixture cleanup use `.deleteAll()` (`.delete()` removes only one matching row); `npm run test:integration` runs with `--test-concurrency=1` because files share default `BookingPolicy`; expired-hold concurrency test uses a disjoint 08:00 slot.

### Security
- First-admin provisioning requires a unique strong `ADMIN_PASSWORD` (≥ 12 chars); no default credentials.
- Sensitive server variables (`SUPABASE_SECRET_KEY`, `DATABASE_URL`, webhook tokens, admin password) remain server-only; client bundles receive only `NEXT_PUBLIC_*` values.

### Removed
- Customer/member login, registration, account, and auth surfaces: `/login`, `/register`, `/account`, `/auth/callback`, `/api/customer/*`, `/api/auth/logout`, `components/customer/`, customer schemas/services, `lib/api/booking-access.ts`, and `requireAuth`. Public booking and payment endpoints are guest-only; Admin email/password login remains to protect the Admin Dashboard/API. `proxy.ts` matcher and `robots.ts` updated accordingly.
- Premium-only modules, schema tables/relations, APIs, pages, Admin navigation, storage adapters and dependencies: membership/loyalty, haircut/style catalog, careers/recruitment, legacy `SiteContent`. Forward migration `20261216T1006_remove_premium_modules` documents the destructive table drops (applied and verified on local PostgreSQL 15.17 test database and in GitHub Actions CI on PostgreSQL 18).

### Known gaps in this workspace
- Live local verification covered PostgreSQL 15.17: 2026-12-17 guest-only/English serial integration tests 8/8 and production `next start` smoke (English public pages/Admin login/public APIs 200, `/admin` 307 to `/admin/login`, unauthenticated Admin API 401, removed customer/member routes 404); 2026-12-16 baseline covered 6 committed migrations applied/schema checked, demo seed/idempotent rerun/guarded reset, serial integration tests 9/9 twice, and public/unauthenticated server smoke. Historical GitHub Actions CI run 49849378047 verified PostgreSQL 18 migrations, demo seed, integration 9/9 and clean install/quality checks on commit `a05b9c6` before the customer-auth removal/English conversion.
- Supabase Admin Auth (email/password login/logout), `seed:admin` live provisioning and private Storage buckets/signed URLs/real uploads are unverified because the user's Supabase free-tier quota is exhausted (`seed:admin` missing-env guard verified). Home hero was smoke-checked with headless system Chrome at 1440/1024/768/390/320 (no horizontal overflow, no page errors, CTA within first viewport, light/dark renders, source contrast pairs computed); Playwright E2E is unrun (bundled Chromium not installed) and deployed-environment smoke remains pending. Customer/member login/OAuth is removed and not part of Basic.
- A proprietary commercial `LICENSE` was drafted; legal review, pricing/support policy and final brand remain owner decisions. The starter brand is now Dhens Barbershop.

## [0.1.0] - Unreleased

Initial in-progress Basic productization baseline. Package version is `0.1.0` in `package.json`; no tagged release has been published.
