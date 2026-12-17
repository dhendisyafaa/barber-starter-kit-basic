# Release and Buyer Handoff Guide (Issue #21)

This document prepares Basic for distribution as a developer starter kit. Some items are **owner decisions** and remain open; the repository must not be described as buyer-ready or commercially licensed until those are resolved and live verification is completed.

## Release status

| Area | Status |
| --- | --- |
| Basic Core feature set and Premium removal | Implemented; static/unit verified (77/77 unit tests at last run, 2026-12-17) |
| Offline build/quality checks | Passing at last run (2026-12-17): `lint` (0 errors, 2 benign warnings), `typecheck`, `test:unit` 77/77, `build` (41 route entries), `test:basic-boundary` 4/4; earlier `prisma migration check`, `npm audit` (0 vulnerabilities) |
| Clean install (`npm ci`) | Verified: clean `npm ci --ignore-scripts` with peer dependencies resolved and no `--legacy-peer-deps` (960 packages added, 967 audited, 0 vulnerabilities); also verified in CI on Node 24 |
| Live PostgreSQL migrations + demo seed + integration tests | **Verified on local PostgreSQL 15.17 and in GitHub Actions CI on PostgreSQL 18**: 2026-12-17 local guest-only/English serial `test:integration` 8/8 with clean teardown; 2026-12-16 baseline locally 6 migrations/157 ops, 19 `public` Core tables + 4 `prisma` tables, seed/idempotent rerun/guarded reset, serial `test:integration` 9/9 twice; CI run 49849378047 applied the 6 committed migrations to fresh `postgres:18-alpine`, seeded demo data and passed integration 9/9 |
| Live public/unauthenticated server smoke | **Verified on local PostgreSQL 15.17** via `next start` with local-only placeholder Supabase env: 2026-12-17 English public pages/Admin login/public APIs 200, `/admin` 307 to `/admin/login`, unauthenticated Admin API 401, removed customer/member routes 404; 2026-12-16 guest booking 201, duplicate slot 422, cash confirmation 200, invalid availability/proof 400, cross-origin/missing-token 403, notifications `noop` SKIPPED and localhost webhook SENT/FAILED isolation. Authenticated flows not verified |
| Supabase Admin Auth/Storage live verification | **Not executed** — blocked because user's Supabase free-tier quota is exhausted; `seed:admin` live provisioning also unverified (missing-env guard verified) |
| Browser E2E (guest/admin/mobile) | Specs exist (`npm run test:e2e`), **not executed** (no browser binary; Supabase Auth/Storage stack unavailable) |
| GitHub Actions CI | **Passing** — [run 49849378047](https://github.com/dhendisyafaa/barber-starter-kit-basic/actions/runs/49849378047) succeeded on commit `a05b9c6` (Node 24 + PostgreSQL 18) |
| Product license | Proprietary commercial `LICENSE` drafted; legal review and final approval recommended |
| Pricing / support policy | **Owner decision — TBD** (do not publish unapproved pricing) |
| Final product brand / replacement assets | **Owner decision — TBD** (neutral demo identity used) |

## What is included (implemented feature list)

- Public business site with neutral, database-configurable branding: home, branches, services, guest booking, SEO metadata/manifest, and universal English copy. Customer/member login, registration, and account pages are removed.
- Booking engine: branch IANA timezones, schedules/breaks/time off, buffer-after-service intervals with per-booking snapshots (`[startsAt, endsAt + bufferMinutesSnapshot)`), soft holds with lazy expiry, concurrency-safe creation (`FOR NO KEY UPDATE` per barber + conflict mapping), atomic status+history lifecycle.
- Guest booking: name/phone required plus signed guest access token for cash confirmation/proof upload; no customer/member account is created.
- Admin Dashboard (single dashboard): Admin email/password login, dashboard overview, bookings + status transitions/payment proof review, branches, services, barbers (photos), schedules, reports (summary/barbers/services), payment options, site settings.
- Manual payments: configurable cash/bank-transfer/QRIS options, provider-neutral adapter boundary, guarded payment/transaction state machines, no external gateway claimed or shipped.
- Private uploads: shared 5 MB JPEG/PNG/WebP rules with MIME/extension/magic-byte validation, private Supabase buckets, short-lived signed URLs after authorization, cleanup on failure.
- Security controls: route-by-route authorization (`requireAdmin`/guest token/same-origin), removed customer/member auth surfaces, strict Zod schemas, sanitized logging, in-process rate limits, security headers, secure first-admin provisioning (no default password).
- Transactional notifications: provider-neutral service, editable universal English templates, event/recipient matrix, `noop` default (safe local/test), `webhook` adapter, idempotent `NotificationDelivery` records with failure isolation.
- Demo data: idempotent fictional Core-only seed (`npm run seed:demo`) with guarded `--reset` (refuses production env/DB names; requires confirmation).
- Testing infrastructure: Node built-in unit tests, PostgreSQL integration tests (skip safely without `TEST_DATABASE_URL`), Playwright E2E specs, CI workflow, typecheck/contract/migration scripts.
- Documentation: setup, configuration, database/Supabase, customization, API, deployment, troubleshooting, testing, E2E, UX/QA, notifications, demo data, licensing/third-party notices.

## Explicitly excluded (Premium and non-implemented)

- Customer/member login, registration, self-service accounts, and profile screens; only Admin authentication remains to protect the Admin Dashboard.
- Premium-only modules: membership/loyalty/points, haircut/style inspiration catalog, careers/vacancies/job applications/applicant documents, advanced reports beyond the included essential reports. No Premium pages, APIs, Admin navigation, schema models, storage adapters, or services exist in Basic.
- External payment gateways (Stripe, Midtrans, Xendit, QRIS gateway APIs, etc.): not implemented; manual payment options only.
- Runtime license key/entitlement checks: never included.
- Email provider SDK/branded provider integration: only generic `noop`/`webhook` adapters exist.
- RLS policy migrations for Supabase: not shipped; see [database.md](./database.md#rls-guidance).
- Demo/seed admin password: none; first admin is provisioned with buyer-supplied strong credentials.
- Final product brand/logo/pricing/support/legal terms: owner-supplied.

## Buyer-owned services and prerequisites

Buyers must provide and pay for their own:

1. **Hosting/runtime** for Next.js 16 (Node.js 24 LTS `>=24.11.0`); can be Vercel or any Node host.
2. **PostgreSQL 18** database (connection string `DATABASE_URL`).
3. **Supabase project** (Admin Auth + private Storage) with URL, publishable key, and server-only secret key.
4. **Email notification endpoint** (optional) if they want real notification delivery beyond `noop`.
5. A domain with HTTPS and (recommended) edge rate limiting.
6. Their own licensed brand assets, business content, and (if self-hosting) OFL font license compliance.
7. Strong unique Admin password for `npm run seed:admin`.

No Supabase credentials, email credentials, payment gateway credentials, or production credentials are included in this repository.

## Demo preview (reproducible)

With an isolated migrated database:

```bash
npm ci --ignore-scripts
# configure .env.local / env (see docs/configuration.md)
npm run db:migrate
npm run seed:demo      # Dhens Barbershop starter data
npm run seed:admin     # with your own ADMIN_EMAIL / ADMIN_PASSWORD / Supabase env
npm run dev
```

The starter preview includes `Dhens Barbershop`, two branches (`Dhens Barbershop Menteng` in `Asia/Jakarta`, `Dhens Barbershop Brooklyn` in `America/New_York`), six services priced in IDR minor units, four barbers, manual payment options (Cash at Branch, Bank Transfer), three customers in `@dhensbarbershop.test`, and three bookings covering `CONFIRMED`/`COMPLETED`/`PENDING_PAYMENT` states. QRIS requires uploading a QR image in Admin.

> Migration application and demo seed were verified on local PostgreSQL 15.17 (including guarded reset) and in GitHub Actions CI on PostgreSQL 18 (run 49849378047). See [demo-data.md](./demo-data.md).

## Versioning and changelog policy

- The repository package version starts at **`0.1.0`** (`package.json`); release tags should follow Semantic Versioning (`vMAJOR.MINOR.PATCH`).
- While pre-1.0, minor versions may include breaking changes; document breaking migrations prominently in `CHANGELOG.md`.
- Every user-visible change should add an entry under `## [Unreleased]` in [CHANGELOG.md](../CHANGELOG.md), grouped as Added/Changed/Fixed/Security/Removed, mentioning required migrations or env variables.
- Database migrations are part of releases and are forward-only; never rewrite committed migration directories or `ops.json` after release. Add a new timestamped migration instead.
- Do not publish package artifacts with `private: true` unchanged if distributing publicly via npm; this starter is intended for repository/archive handoff unless the owner decides otherwise.
- Version banners/pricing/support promises are owner decisions; do not invent them in copy.

## Release checklist

### Engineering (offline verified as of this workspace)
- [x] `npm ci --ignore-scripts` clean install with synchronized lockfile.
- [x] `npm run lint` — 0 errors (2 benign warnings documented).
- [x] `npm run typecheck` — passes.
- [x] `npm run test:unit` — 77/77 passing.
- [x] `npm run build` — production build passes.
- [x] `npm run test:basic-boundary` — passes (Premium routes/models absent).
- [x] `npx prisma migration check` — passes; contract/migrations consistent.
- [x] `npm audit` — 0 vulnerabilities.
- [x] Documentation written and linked from README; changelog and third-party notices present.

### Engineering (live isolated stack)
- [x] Apply all committed migrations to a fresh local PostgreSQL 15.17 database; verified 6 migrations/157 ops, resulting schema and active lineage (2026-12-16).
- [x] Apply all committed migrations to a fresh PostgreSQL 18 database — verified in GitHub Actions CI run 49849378047 (`postgres:18-alpine`; migrations applied, demo seed and integration 9/9 passed).
- [x] Run `npm run seed:demo`, verify idempotent second run, verify guarded `--reset` (local PostgreSQL 15.17); CI also seeded demo data on PostgreSQL 18.
- [x] Run `npm run test:integration` with `TEST_DATABASE_URL` against migrated local PostgreSQL 15.17 (8/8 guest-only suite on 2026-12-17; 9/9 serial twice on 2026-12-16 baseline; fixtures cleaned).
- [x] Live public/unauthenticated `next start` smoke against local PostgreSQL 15.17 with local-only placeholder Supabase env (pages/APIs, guest booking/cash, validation, auth/origin negatives, notification `noop`/localhost webhook).
- [ ] Provision isolated Supabase project; verify Admin email/password login/logout, `seed:admin` provisioning, private buckets/signed URLs and real uploads (blocked: Supabase free-tier quota exhausted; `seed:admin` missing-env guard verified).
- [ ] Install Playwright Chromium (`npm run test:e2e:install`) and run `npm run test:e2e` with isolated full stack (mobile + desktop); optionally add E2E job to CI (blocked: no browser binary/Supabase stack).
- [x] Push main and confirm GitHub Actions CI passes on CI runner — [run 49849378047](https://github.com/dhendisyafaa/barber-starter-kit-basic/actions/runs/49849378047) succeeded on commit `a05b9c6`.
- [ ] Verify deployed staging build using [deployment.md](./deployment.md) checklist.

### Owner / legal decisions (NOT yet done)
- [ ] Choose and approve product license; add `LICENSE` file and update [licensing.md](./licensing.md) and [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) status.
- [ ] Approve pricing and support policy (no pricing is stated in repo).
- [ ] Approve final product brand name and any replacement logo/OG/icons; confirm trademark usage.
- [ ] Review third-party obligations (LGPL optional binaries, MPL-2.0 dev tools, CC-BY/CC0, OFL fonts) and distribution format (source vs prebuilt container).
- [ ] Approve final sales/listing copy based only on implemented features; remove/adjust any claims that rely on unexecuted live verification.

### Distribution handoff
- [ ] Create git tag/release archive containing source, lockfile, docs, `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`, and the owner-approved `LICENSE`.
- [ ] Confirm `.env*`, credentials, test artifacts, and build caches are excluded from the archive.
- [ ] Provide buyers with this README, [setup.md](./setup.md), [configuration.md](./configuration.md), [deployment.md](./deployment.md), and [licensing.md](./licensing.md).

## Known limitations to disclose to buyers

- Prisma CLI/ORM pinned to a mutually compatible Prisma 8 **release-candidate** set (`prisma@8.0.0-rc.43`, `@prisma/orm-postgres@8.0.0-rc.28`, `@prisma/cli-engine@0.10.4`); no stable Prisma 8 option was available. See [toolchain.md](./toolchain.md) for upgrade procedure.
- Customer/member login, registration, and self-service accounts are not included in Basic; public booking is guest-only and Admin email/password login remains the only app sign-in.
- Notifications ship with `noop` default and a generic webhook adapter; no vendor SDK is bundled. Templates are plain-text universal English in source (editable code), not database-editable.
- Rate limiting is in-process best-effort; production multi-instance needs edge rate limiting.
- Image uploads validate metadata/magic bytes but do not decode/re-encode images.
- No external payment gateway; refund settlement for cancelled paid bookings is a manual/offline action.
- E2E specs are unrun in this workspace and not wired into CI.
- Live public/unauthenticated smoke was verified on local PostgreSQL 15.17; PostgreSQL 18 migrations/seed/integration are verified in CI run 49849378047. Supabase Auth/Storage, authenticated flows and deployed-environment smoke remain unverified pending a Supabase project and deployment.
