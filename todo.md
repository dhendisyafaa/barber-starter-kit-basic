# Barber Starter Kit Basic — Productization Backlog

This repository is the **Basic** edition. It is a standalone barbershop booking starter focused on essential booking and daily operations.

Issue source of truth: GitHub Issues in this repository.  
AI execution rules: `docs/ai-agent-execution.md`.  
Product boundaries: `docs/product-scope.md`.

## Phase 0 — Product definition and commercial safety
- [x] [#1 Define Basic scope and audit existing features](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/1)
- [x] [#2 Remove Zeus identity and make branding configurable](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/2)
- [ ] [#19 Audit license, dependencies and asset redistribution rights](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/19) — inventory/provenance/notices written (`docs/licensing.md`, `THIRD_PARTY_NOTICES.md`); **blocked on owner product-license decision** (no `LICENSE` file).

## Phase 1 — Basic-only architecture and stable toolchain
- [x] [#3 Remove Premium-only modules and dependencies from Basic](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/3)
- [x] [#12 Stabilize Prisma 8 RC and verify the full toolchain](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/12) — exact pins + documented RC exception; clean `npm ci --ignore-scripts` with peer dependencies resolved, lint, typecheck, unit, build and contract/migration reproducibility verified locally on Node v26.13.0 and in GitHub Actions CI on Node 24 (run 49849378047, success).

## Phase 2 — Booking, scheduling, payment and security correctness
- [x] [#4 Apply buffer minutes to all booking blocked intervals](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/4) — implementation + unit tests pass; PostgreSQL integration boundary tests pass 9/9 against local PostgreSQL 15.17 on 2026-12-16 and in GitHub Actions CI against PostgreSQL 18 (run 49849378047).
- [x] [#5 Prevent double booking under concurrent requests](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/5) — DB `FOR NO KEY UPDATE` row-lock guard implemented and documented; concurrent overlap/buffer/non-overlap/expired-hold integration tests pass 9/9 against local PostgreSQL 15.17 on 2026-12-16 and in GitHub Actions CI against PostgreSQL 18.
- [x] [#6 Replace Bandung-only scheduling with branch IANA timezones](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/6) — domain uses branch IANA timezone; Asia/Jakarta, UTC-5, DST 23/25-hour and ambiguous/nonexistent tests pass; migration adds validated defaults without altering timestamps.
- [x] [#7 Make pricing and transactions currency-aware](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/7) — ISO 4217/BCP 47 validation, exact BigInt minor units, 0/2/3/4-decimal formatting, propagation and legacy IDR-preservation migration tests pass.
- [x] [#8 Formalize booking status transitions, holds and expiry](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/8) — matrix/docs/invalid-transition/expiry unit tests pass; atomic status+history, duplicate-retry and lazy hold-expiry integration tests pass 9/9 against local PostgreSQL 15.17 on 2026-12-16 and in GitHub Actions CI against PostgreSQL 18.
- [x] [#9 Define a provider-neutral manual payment and transaction boundary](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/9) — configurable manual methods, state rules, amount/currency checks and provider boundary implemented/tested; manual proof, cash confirm/complete, reject/cancel/refund and duplicate-payment guards verified by integration tests on local PostgreSQL 15.17 (9/9) and in GitHub Actions CI on PostgreSQL 18; live Storage proof upload remains blocked under #10.
- [ ] [#10 Harden payment proof uploads and private file access](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/10) — shared size/type/signature rules and authorization tests pass; live server smoke verified invalid proof type returns 400 before Storage and missing/cross-origin guest token returns 403; **live private-bucket/signed-URL expiry/real upload verification blocked** (user's Supabase free-tier quota exhausted).
- [x] [#11 Audit authentication, authorization and data exposure](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/11) — route-by-route checklist, admin/customer/guest guards, server-only service-role checks, secure first-admin provisioning and negative static/unit tests pass; live smoke verified unauthenticated Admin API 401 and cross-origin/token 403 (live Supabase auth flows remain blocked).
- [x] [#17 Add essential transactional booking notifications](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/17) — event matrix, editable templates, configurable `noop`/webhook adapters, idempotency/failure-isolation tests and docs pass; live local booking route verified `noop` SKIPPED and localhost webhook SENT/FAILED isolation (no real email provider used).

## Phase 3 — Test coverage, UX and demo experience
- [x] [#13 Add unit and PostgreSQL integration test infrastructure](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/13) — `npm run test:unit` (78/78); serial PostgreSQL integration suite/fixtures verified 9/9 twice against local migrated PostgreSQL 15.17 with clean teardown and 9/9 in GitHub Actions CI on PostgreSQL 18; skips safely without `TEST_DATABASE_URL`.
- [ ] [#14 Add E2E tests for customer booking and Admin operations](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/14) — Playwright config/specs/docs committed; **not run** (no browser binary; Supabase Auth/Storage stack unavailable) and **not wired into CI**; no live payment credentials required.
- [ ] [#15 Polish public booking and Admin Dashboard](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/15) — skip link/focus/modal/keyboard-controls/responsive code and static UX tests pass; local PostgreSQL public server smoke returned 200 for primary pages; live responsive/keyboard/contrast browser QA blocked (no browser).
- [x] [#16 Create fictional demo data and licensed starter assets](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/16) — fictional Core-only seed and production-refusing reset guards unit-tested and verified live on local PostgreSQL 15.17: seeded 2 branches/4 barbers/6 services/2 payment options/3 customers/3 bookings, second run idempotent, production guard refused, unconfirmed reset refused, confirmed `--reset` succeeded; GitHub Actions CI also seeded PostgreSQL 18 successfully; bulk deletes fixed to Prisma ORM 8 `.deleteAll()`; asset provenance documented.

## Phase 4 — Documentation, automation and release
- [ ] [#18 Write buyer and developer documentation](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/18) — README links, env-var/schema docs and commands verified offline plus local PostgreSQL 15.17 migration/seed/integration/public API smoke and CI on PostgreSQL 18; **live deployment, Supabase Auth/Storage and browser E2E remain unverified**.
- [x] [#20 Add CI for install, lint, typecheck, tests and build](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/20) — GitHub Actions CI run [49849378047](https://github.com/dhendisyafaa/barber-starter-kit-basic/actions/runs/49849378047) passed on commit `a05b9c6`: clean `npm ci`, audit, contract/migration check, lint, typecheck, unit 78/78, production build, boundary 3/3, PostgreSQL 18 migrations, demo seed and integration 9/9. Initial CI failures fixed by aligning `@tanstack/react-query` and `@tanstack/react-query-devtools` to `5.108.7` and regenerating the lockfile with peer dependencies resolved (no `--legacy-peer-deps`).
- [ ] [#21 Prepare Basic distribution and buyer handoff](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/21) — release/feature/limitations docs prepared; PostgreSQL 18 migrations/seed/integration and GitHub Actions CI are verified (run 49849378047), but handoff remains **blocked on Supabase Auth/Storage, E2E/live deployment verification and owner license/pricing/brand decisions**.

## Definition of Done
- [x] Basic contains only the approved Core feature set; Premium-only membership, haircut catalog and career modules are absent (build manifest + emitted contract boundary tests pass).
- [x] Zeus/client-specific branding, contacts, demo records and assets are removed (source/brand grep clean; neutral demo assets only).
- [x] Brand, branch timezone and currency can be configured without editing source files.
- [x] Booking buffer, concurrency, hold expiry and lifecycle behavior are correct and tested — unit coverage and serial PostgreSQL integration tests pass 9/9 locally (PostgreSQL 15.17) and in GitHub Actions CI (PostgreSQL 18).
- [ ] Payment and upload paths are secure and documented — payment lifecycle integration and proof validation/origin/token checks pass; live Supabase private bucket/signed-URL/real upload verification blocked.
- [ ] Clean install, migration, demo seed, lint, typecheck, unit/integration/E2E tests and production build pass — clean install/lint/typecheck/unit/build/boundary and PostgreSQL 18 migrations/seed/integration 9/9 pass in CI; E2E and deployed-environment smoke remain unverified.
- [ ] Documentation enables an independent developer to configure and deploy Basic — comprehensive docs written and local commands verified; end-to-end PostgreSQL 18/Supabase live deployment not verified here.
- [ ] License and third-party asset review is approved by the owner — inventory/notices done; **owner approval/license decision outstanding**.
- [ ] Sales copy describes only implemented and verified functionality — release copy is limited to implemented features and marks unverified items; final approval pending.

## Verification status (2026-12-16)

**Verified offline:** clean `npm ci --ignore-scripts` with peer dependencies resolved and `--legacy-peer-deps` disabled (960 packages added, 967 audited, 0 vulnerabilities), `npm run lint` (0 errors, 2 benign warnings), `npm run typecheck`, `npm run test:unit` (78/78), `npm run build`, `npm run test:basic-boundary` (3/3), `npx prisma migration check`, `npm run contract:emit` (idempotent), `npm audit` (0 vulnerabilities), README/doc link and env-var coverage checks.

**Verified in GitHub Actions CI:** run [49849378047](https://github.com/dhendisyafaa/barber-starter-kit-basic/actions/runs/49849378047) on commit `a05b9c6` succeeded on Node 24 and `postgres:18-alpine`: clean `npm ci --ignore-scripts` without legacy peer-deps, production audit, contract/migration check/clean diff, lint, typecheck, unit 78/78, production build, boundary 3/3, applying all 6 committed migrations to PostgreSQL 18, demo seed, and integration tests 9/9. Earlier CI failures exposed a TanStack Query peer-version mismatch and a lockfile missing transitive peer dependencies because the local npm config had `legacy-peer-deps=true`; fixed in commits `0c575c2` and `a05b9c6`.

**Verified live against local PostgreSQL 15.17** (existing local Docker PostgreSQL 15.17; isolated test database created for this verification, never production):
- Applied all 6 committed migrations (157 operations); rerun reported `Already up to date`; `npx prisma migration status` showed the active lineage applied. Schema check found 19 `public` Core tables + 4 `prisma` metadata tables; legacy money column renames, currency/timezone columns and `NotificationDelivery` present.
- `npm run seed:demo` seeded 2 branches / 4 barbers / 6 services / 2 payment options / 3 customers / 3 bookings; second run was idempotent; `NODE_ENV=production` refused (exit 1); `--reset` without `DEMO_SEED_CONFIRM=RESET_DEMO_DATA` refused (exit 1); confirmed `--reset` succeeded and restored clean demo state.
- `npm run test:integration` (serial `--test-concurrency=1`) passed 9/9 twice consecutively; fixtures cleaned and `BookingPolicy` restored to 10/15. Bulk deletes use `.deleteAll()` because Prisma ORM 8 `.delete()` removes only one row; expired-hold test uses a disjoint 08:00 slot to avoid a race with concurrent test outcomes.
- Live `next start` smoke with local-only placeholder Supabase env: `/`, `/services`, `/branches`, `/booking`, `/login`, `/register`, `/account`, `/admin/login` returned 200 with `Demo Barbershop`; public APIs returned 200; guest booking 201; duplicate slot 422; cash confirmation 200; invalid availability 400; invalid proof file type 400 before Storage; cross-origin and missing-guest-token cash attempts 403; unauthenticated Admin APIs 401. Notifications default `noop` recorded `SKIPPED`; temporary localhost webhook endpoint received valid bearer/idempotency payload and recorded `SENT` on HTTP 200, then `FAILED` with sanitized error on HTTP 500 while booking creation still returned 201 and persisted.
- `npm run seed:admin` missing-env guard exited 1 and listed required variables; actual provisioning was not run. Local test data cleaned back to demo seed (no leftover live-test bookings/notifications/profiles).

**Blocked / unverified:** Supabase Auth/Google OAuth/Admin email-password login/`seed:admin` provisioning and private Storage bucket/signed-URL/real uploads (user's Supabase free-tier quota exhausted); Playwright E2E (no browser binary); deployed-environment smoke test. PostgreSQL 18 migrations/seed/integration and GitHub Actions CI are verified in run 49849378047.

**Owner decisions outstanding:** product license (no `LICENSE` yet), pricing/support policy, final product brand and replacement assets; distribution format/legal review of LGPL/MPL/OFL obligations.

## Non-negotiable constraints
- This is a separate Basic repository, not the Zeus client project.
- Keep exactly one Admin Dashboard; do not create an Operator Dashboard.
- Do not ship Premium-only modules or their schema/API/UI in Basic.
- Do not add a runtime license-key check or remote entitlement service.
- Do not advertise third-party payment gateways until implemented and tested.
- Final product brand, price, license and support policy are owner decisions (TBD).
- Update checkboxes only after acceptance criteria are verified.
