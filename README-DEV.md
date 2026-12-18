# Barber Starter Kit Basic - Internal Development Notes

> Internal only. Do not include this file in a buyer ZIP. The buyer-facing entry point is `README.md`.

A standalone, developer-focused starter kit for building a branded barbershop website with online booking and essential business operations. Basic is the **Core** product edition; Premium-only modules (membership/loyalty, haircut/style catalog, careers, advanced reporting) are not part of this repository.

> **Distribution status:** Productization work is implemented; offline checks, local PostgreSQL 15.17 verification (migrations, demo seed/reset, integration tests and public/unauthenticated server smoke) and GitHub Actions CI on Node 24 + PostgreSQL 18 pass. **Supabase Auth/Storage, browser E2E and live deployment remain pending**. A proprietary commercial `LICENSE` is now drafted; pricing/support policy and final legal review remain owner decisions. See [release.md](docs/release.md) and [licensing.md](docs/licensing.md).

## Feature overview

| Area | What is included |
| --- | --- |
| Public website | Home, branches, services, guest booking page, universal English copy, SEO metadata, PWA manifest, sitemap/robots. Customer/member login and account pages are removed. |
| Branding & settings | Database-configurable business name, tagline, description, colors, logo, contact/social links via Admin > Site Settings; Dhens Barbershop starter defaults. |
| Branches & schedules | Branches with validated IANA timezone, branch hours, barbers, barber schedules/breaks/time off. |
| Services & pricing | Service catalog with duration/price snapshots in currency-neutral integer minor units; ISO 4217 currency and BCP 47 locale configurable without code edits. |
| Availability & booking | Multi-step booking flow, soft holds with lazy expiry, buffer-after-service intervals (`[startsAt, endsAt + bufferMinutesSnapshot)`), and concurrency-safe creation per barber. |
| Booking lifecycle | Centralized status transition matrix with atomic status + history event writes, idempotent retries, and defined transaction/payment effects. |
| Manual payments | Configurable provider-neutral manual methods (cash, bank transfer, QRIS with uploaded QR image), amount/currency checks, no external gateway. |
| Guest booking access | Guest-only public booking with required name/phone and HMAC-signed access token for cash confirmation/payment proofs. No customer/member login or account; Admin email/password login protects the Admin Dashboard. |
| One Admin Dashboard | Overview, bookings (+ proof review/status transitions), branches, services, barbers, schedules, reports (summary/barbers/services), payment options, site settings. |
| Uploads | Private Supabase Storage buckets, 5 MB JPEG/PNG/WebP shared rules, MIME/extension/magic-byte validation, short-lived signed URLs after authorization, cleanup on failure. |
| Notifications | Provider-neutral service with event/recipient matrix, editable plain-text universal English templates, `noop` local/test default and generic webhook adapter; idempotent delivery records. |
| Demo data | Fictional Core-only idempotent seed (`npm run seed:demo`) with production-refusing guards for `--reset`. |

See [docs/feature-inventory.md](docs/feature-inventory.md) for the full route/model inventory and [docs/product-scope.md](docs/product-scope.md) for boundaries.

## Tech stack & prerequisites

- Node.js **24 LTS** (`>=24.11.0`, see `engines.node`; CI uses Node 24).
- Next.js 16.4.5, React 19.3.0, TypeScript 5.9.3, Tailwind CSS 4.
- PostgreSQL **18** (Prisma contract requires `postgres18` capabilities).
- Prisma ORM/CLI `8.0.0-rc.*` set — exact-pinned and documented as an explicit exception in [docs/toolchain.md](docs/toolchain.md).
- Supabase project (Admin Auth + private Storage) for runtime; exact dependency pins and exceptions are documented in `docs/toolchain.md`.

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

Open `http://localhost:3000` (public), `/booking` (guest booking), and `/admin/login` (Admin). Full instructions, Supabase Admin Auth setup, and environment reference are in [docs/setup.md](docs/setup.md) and [docs/configuration.md](docs/configuration.md). Never commit credentials or point migration/seed/reset commands at production.

## Verification commands

```bash
npm run lint
npm run typecheck
npm run test:unit            # offline unit/static tests (77 tests at last run)
npm run build
npm run test:basic-boundary  # run after build; verifies Core-only routes/contract
npx prisma migration check
npm run test:integration     # requires isolated PostgreSQL + TEST_DATABASE_URL (skips otherwise)
npm run test:e2e             # Playwright; requires browser + isolated full stack (see docs/e2e.md)
```

Offline checks pass at last run (2026-12-17, after redesign/customer-auth removal/English conversion: `lint` 0 errors/2 benign warnings; `typecheck`; `test:unit` 77/77; `build` with 41 route entries; `test:basic-boundary` 4/4). Earlier verified: clean `npm ci --ignore-scripts` with peer dependencies resolved and no `--legacy-peer-deps` (960 packages added, 967 audited, 0 vulnerabilities); `npx prisma migration check`; `npm audit` 0 vulnerabilities. GitHub Actions CI run [49849378047](https://github.com/dhendisyafaa/barber-starter-kit-basic/actions/runs/49849378047) passed on Node 24 + `postgres:18-alpine` at commit `a05b9c6` (historical baseline before customer-auth removal/English conversion: clean install, audit, contract/migration check, lint, typecheck, unit 78/78, build, boundary 3/3, all 6 migrations applied to PostgreSQL 18, demo seed and integration tests 9/9). Local live checks on PostgreSQL 15.17 (2026-12-17, guest-only/English): serial `test:integration` 8/8 and production `next start` smoke (`/`, `/services`, `/branches`, `/booking`, `/admin/login`, manifest/SEO/assets and public APIs return 200 with English copy; `/admin` redirects 307 to `/admin/login`; unauthenticated Admin API returns 401; removed `/login`, `/register`, `/account`, `/auth/callback`, `/api/auth/logout`, and `/api/customer/*` return 404). Earlier 2026-12-16 baseline verified 6 committed migrations + schema, `seed:demo` + idempotent rerun + guarded reset, integration 9/9 twice, guest booking 201/duplicate 422/cash 200, invalid proof 400, cross-origin/missing-token 403, notifications `noop` SKIPPED and localhost webhook SENT/FAILED isolation. Still **unverified**: Supabase Admin Auth (email/password login/logout) and `seed:admin` provisioning, private Storage buckets/signed URLs/real uploads (user's Supabase free-tier quota exhausted), browser E2E (no browser binary), and deployed-environment smoke test. No production credentials or external email provider were used.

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

- **Product license:** proprietary commercial license drafted in `LICENSE`; allows personal projects and client deployments within the purchased project count, and prohibits reselling the starter kit source. Legal review and final terms are still recommended.
- **Pricing and support policy:** TBD — no pricing claims are made in the repository.
- **Final brand:** Dhens Barbershop starter brand is in place; the buyer may replace it. Fonts (Bodoni Moda/Manrope) are loaded from Google Fonts under SIL OFL 1.1 (see [docs/licensing.md](docs/licensing.md)).

## Explicit non-goals / Premium exclusions

Basic does not include and must not claim: customer/member login, registration, or self-service accounts (only Admin authentication remains), membership/loyalty/points, haircut/style inspiration catalog, careers/vacancies/applications, Premium advanced reporting, external payment gateway processing, runtime license-key gating, or multiple dashboards. Only one Admin Dashboard exists.

## Buyer ZIP packaging checklist

Include in the buyer ZIP:
- `README.md`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`, `.env.example`
- Application source, `components/`, `lib/`, `scripts/`, `migrations/`, `src/`, `public/`, config files and `package-lock.json`
- `tests/` and `.github/workflows/ci.yml`
- Buyer-facing docs only: setup, configuration, customization, database, api, deployment, troubleshooting, testing, e2e, security-checklist, payments, booking-lifecycle, booking-interval-rule, booking-concurrency, timezone-and-money, notifications, upload-policy, demo-data, toolchain, feature-inventory, product-scope, licensing

Exclude from the buyer ZIP:
- `README-DEV.md`, `AGENTS.md`, `todo.md`, `prisma-8.md`, `docs/ai-agent-execution.md`, `docs/release.md`, `docs/ux-qa.md`
- `.env`, `.env.local`, `.env.*` (except `.env.example`), local database dumps, logs, screenshots
- `node_modules/`, `.next/`, `coverage/`, `out/`, `dist/`, `.vercel/`, `stitch/`, `.taste-skill/`, `.impeccable/`, Playwright browser profiles

Preferred export: commit the buyer-facing state, then create the ZIP from tracked files only (`git archive`) so ignored files cannot leak.

## Git history scan

Scanned 22 commits and 768 blobs across all refs. No `.env`, credential, key, dump or backup file was ever tracked. The only secret-pattern hit is the deliberate test-only signing value in `tests/security.test.mjs`. Do not share `.env.local` or a raw working-folder ZIP.

## AI-assisted assets

`public/hero-background.jpg` was generated by the owner with Gemini AI. Its provenance is recorded in `THIRD_PARTY_NOTICES.md` and `docs/licensing.md`; keep the generation prompt/record with the project.
