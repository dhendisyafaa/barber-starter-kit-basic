# Barber Starter Kit Basic

A standalone, developer-focused starter kit for building a branded barbershop website with online booking and essential business operations. Basic is the **Core** product edition; Premium-only modules (membership/loyalty, haircut/style catalog, careers, advanced reporting) are not part of this repository.

> **Distribution status:** Productization work is implemented; offline checks, local PostgreSQL 15.17 verification (migrations, demo seed/reset, integration tests and public/unauthenticated server smoke) and GitHub Actions CI on Node 24 + PostgreSQL 18 pass. **Supabase Auth/Storage, browser E2E, live deployment and owner decisions (product license, pricing/support policy, final brand) are still pending**. This repository is not yet declared release-approved/buyer-ready, and no product `LICENSE` file exists yet. See [release.md](docs/release.md) and [licensing.md](docs/licensing.md).

## Feature overview

| Area | What is included |
| --- | --- |
| Public website | Home, branches, services, booking, login/register/account pages, SEO metadata, PWA manifest, sitemap/robots. |
| Branding & settings | Database-configurable business name, tagline, description, colors, logo, contact/social links via Admin > Site Settings; neutral demo defaults. |
| Branches & schedules | Branches with validated IANA timezone, branch hours, barbers, barber schedules/breaks/time off. |
| Services & pricing | Service catalog with duration/price snapshots in currency-neutral integer minor units; ISO 4217 currency and BCP 47 locale configurable without code edits. |
| Availability & booking | Multi-step booking flow, soft holds with lazy expiry, buffer-after-service intervals (`[startsAt, endsAt + bufferMinutesSnapshot)`), and concurrency-safe creation per barber. |
| Booking lifecycle | Centralized status transition matrix with atomic status + history event writes, idempotent retries, and defined transaction/payment effects. |
| Manual payments | Configurable provider-neutral manual methods (cash, bank transfer, QRIS with uploaded QR image), amount/currency checks, no external gateway. |
| Customer & guest access | Google OAuth customer accounts with own booking/transaction history; HMAC-signed guest access token for guest payments/proofs. |
| One Admin Dashboard | Overview, bookings (+ proof review/status transitions), branches, services, barbers, schedules, reports (summary/barbers/services), payment options, site settings. |
| Uploads | Private Supabase Storage buckets, 5 MB JPEG/PNG/WebP shared rules, MIME/extension/magic-byte validation, short-lived signed URLs after authorization, cleanup on failure. |
| Notifications | Provider-neutral service with event/recipient matrix, editable plain-text Indonesian templates, `noop` local/test default and generic webhook adapter; idempotent delivery records. |
| Demo data | Fictional Core-only idempotent seed (`npm run seed:demo`) with production-refusing guards for `--reset`. |

See [docs/feature-inventory.md](docs/feature-inventory.md) for the full route/model inventory and [docs/product-scope.md](docs/product-scope.md) for boundaries.

## Tech stack & prerequisites

- Node.js **24 LTS** (`>=24.11.0`, see `engines.node`; CI uses Node 24).
- Next.js 16.4.5, React 19.3.0, TypeScript 5.9.3, Tailwind CSS 4.
- PostgreSQL **18** (Prisma contract requires `postgres18` capabilities).
- Prisma ORM/CLI `8.0.0-rc.*` set — exact-pinned and documented as an explicit exception in [docs/toolchain.md](docs/toolchain.md).
- Supabase project (Auth + private Storage) for runtime; exact dependency pins and exceptions are documented in `docs/toolchain.md`.

## Quick start (summary)

```bash
npm ci --ignore-scripts
# create .env.local with DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL,
# NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY,
# NEXT_PUBLIC_APP_URL (see docs/setup.md and docs/configuration.md)
npm run db:migrate          # apply committed migrations to an ISOLATED dev database
npm run seed:demo           # optional fictional demo data (never for production)
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='<12+ char strong password>' npm run seed:admin
npm run dev
```

Open `http://localhost:3000` (public), `/booking`, and `/admin/login` (Admin). Full instructions, Supabase OAuth setup, and environment reference are in [docs/setup.md](docs/setup.md) and [docs/configuration.md](docs/configuration.md). Never commit credentials or point migration/seed/reset commands at production.

## Verification commands

```bash
npm run lint
npm run typecheck
npm run test:unit            # offline unit/static tests (78 tests at last run)
npm run build
npm run test:basic-boundary  # run after build; verifies Core-only routes/contract
npx prisma migration check
npm run test:integration     # requires isolated PostgreSQL + TEST_DATABASE_URL (skips otherwise)
npm run test:e2e             # Playwright; requires browser + isolated full stack (see docs/e2e.md)
```

Offline checks pass at last run (clean `npm ci --ignore-scripts` with peer dependencies resolved and no `--legacy-peer-deps`: 960 packages added, 967 audited, 0 vulnerabilities; `lint` 0 errors/2 benign warnings; `typecheck`; `test:unit` 78/78; `build`; `test:basic-boundary` 3/3; `migration check`; `npm audit` 0 vulnerabilities). GitHub Actions CI run [49849378047](https://github.com/dhendisyafaa/barber-starter-kit-basic/actions/runs/49849378047) passed on Node 24 + `postgres:18-alpine`: clean install, audit, contract/migration check, lint, typecheck, unit, build, boundary, all 6 migrations applied to PostgreSQL 18, demo seed and integration tests 9/9. Local live checks on PostgreSQL 15.17 also pass (2026-12-16): all 6 committed migrations applied and schema verified, `seed:demo` + idempotent rerun + guarded reset, serial `test:integration` 9/9 (twice), and public/unauthenticated `next start` smoke (pages/public APIs 200, guest booking 201, duplicate slot 422, cash confirmation 200, invalid proof type 400, cross-origin/missing-token 403, unauthenticated admin 401; notifications `noop` SKIPPED and localhost webhook SENT/FAILED isolation). Still **unverified**: Supabase Auth (Google OAuth, Admin email/password login, `seed:admin` provisioning) and private Storage buckets/signed URLs/real uploads (user's Supabase free-tier quota exhausted), browser E2E (no browser binary), and deployed-environment smoke test. No production credentials or external email provider were used.

## Documentation

- [Setup and quick start](docs/setup.md)
- [Configuration and environment variables](docs/configuration.md)
- [Database, Supabase, migrations and first admin](docs/database.md)
- [Customization: branding, timezone, currency, payment options](docs/customization.md)
- [Toolchain and exact dependency pins](docs/toolchain.md)
- [API reference (implemented routes only)](docs/api.md)
- [Deployment and production checklist](docs/deployment.md)
- [Troubleshooting, backup and upgrade](docs/troubleshooting.md)
- [Feature matrix and repository inventory](docs/feature-inventory.md)
- [Product scope](docs/product-scope.md)
- [Booking interval rule (buffer)](docs/booking-interval-rule.md)
- [Booking concurrency guard](docs/booking-concurrency.md)
- [Timezone and currency rules](docs/timezone-and-money.md)
- [Booking lifecycle, holds and expiry](docs/booking-lifecycle.md)
- [Manual payments and transactions](docs/payments.md)
- [Upload and private file policy](docs/upload-policy.md)
- [Security checklist and authorization model](docs/security-checklist.md)
- [Transactional notifications](docs/notifications.md)
- [Demo data and reset safety](docs/demo-data.md)
- [Testing guide](docs/testing.md)
- [End-to-end tests](docs/e2e.md)
- [UX, accessibility and responsive QA](docs/ux-qa.md)
- [License, dependency and asset audit](docs/licensing.md)
- [Release and buyer handoff guide](docs/release.md)
- [AI agent instructions](docs/ai-agent-execution.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
- [Changelog](CHANGELOG.md)
- [Productization backlog](todo.md)

Read [AGENTS.md](AGENTS.md) before changing framework APIs; this repository uses Next.js 16 release-line conventions (installed docs under `node_modules/next/dist/docs/`).

## Owner decisions still open

- **Product license:** TBD — no `LICENSE` file exists yet; do not distribute commercially until the owner selects and adds one.
- **Pricing and support policy:** TBD — no pricing claims are made in the repository.
- **Final brand:** TBD — current branding/assets are neutral demo placeholders to be replaced/approved by the buyer; fonts (Inter/Oswald) are loaded from Google Fonts under SIL OFL 1.1 (see [docs/licensing.md](docs/licensing.md)).

## Explicit non-goals / Premium exclusions

Basic does not include and must not claim: membership/loyalty/points, haircut/style inspiration catalog, careers/vacancies/applications, Premium advanced reporting, external payment gateway processing, runtime license-key gating, or multiple dashboards. Only one Admin Dashboard exists.
