# Testing Guide (Issues #13, #14, #20)

Basic uses the Node.js built-in test runner (`node --test`) for unit and integration tests, plus Playwright Test for browser E2E. No production Supabase, email or payment credentials are needed for unit/CI tests.

## Commands

| Command | What it runs | Requirements |
| --- | --- | --- |
| `npm run test:unit` | All pure/static unit tests (77 tests at last run) | None beyond `npm ci`; runs offline |
| `npm run test:integration` | PostgreSQL integration tests (`tests/booking-concurrency.integration.test.mjs`, `tests/booking-lifecycle.integration.test.mjs`) | Isolated PostgreSQL (contract target PostgreSQL 18, verified in CI; also verified locally on PostgreSQL 15.17) with committed migrations applied + `TEST_DATABASE_URL` set. Runs serially (`--test-concurrency=1`) because both files mutate the shared default `BookingPolicy`. Otherwise tests skip with a message |
| `npm test` | `test:unit` then `test:integration` | Same as above |
| `npm run test:ux` | `tests/ux-accessibility.test.mjs` | None |
| `npm run test:basic-boundary` | Production route manifest + emitted contract boundary check (`tests/basic-boundary.test.mjs`) | Run `npm run build` first (reads `.next/server/app-paths-manifest.json`) |
| `npm run test:e2e` | Playwright E2E suites (`tests/e2e/*.spec.ts`) | Browser (`npm run test:e2e:install`), built app/`E2E_BASE_URL`, and flow-specific prerequisites; see [e2e.md](./e2e.md) |
| `npm run typecheck` | `tsc --noEmit` | |
| `npm run lint` | ESLint (`eslint`) | |
| `npm run build` | Next.js production build | |
| `npm run contract:emit` | Emits Prisma contract artifacts from `src/prisma/contract.prisma` | |
| `npx prisma migration check` | Validates migration graph/snapshots | |

Unit test files included in `test:unit`:

- `tests/booking-buffer.test.mjs` — buffer-after-service interval rules, active/expired hold blocking, snapshot stability.
- `tests/booking-lifecycle.test.mjs` — booking transition matrix/actors, hold expiry, transaction/payment effect mapping.
- `tests/timezone.test.mjs` — IANA validation, `Asia/Jakarta`, UTC-5, DST 23/25-hour days, ambiguous/nonexistent local times.
- `tests/money.test.mjs` — ISO 4217/BCP 47 validation, 0/2/3/4-decimal precision, exact BigInt arithmetic, parse/format.
- `tests/migration-idr.test.mjs` — migration preserves legacy integer IDR values via rename and defaults.
- `tests/payment-lifecycle.test.mjs` — payment/transaction transitions, amount/currency cross-check.
- `tests/payment-proof.test.mjs` — shared payment-proof size/type/extension and magic-byte validation.
- `tests/rate-limit.test.mjs` — in-process rate limiter window/key behavior.
- `tests/security.test.mjs` — route guards, same-origin, guest-only booking token/route checks, removed customer/member auth paths, sanitized logging, strict schemas, client/server secret boundary.
- `tests/notifications.test.mjs` — event matrix, template rendering, idempotency, failure isolation, noop/webhook config.
- `tests/demo-seed.test.mjs` — production reset guard, fictional/Core-only seed, no credentials.
- `tests/ux-accessibility.test.mjs` — skip link/main landmarks, keyboard booking controls, modal Escape/focus/status, focus-visible/reduced motion, no Premium nav, E2E boundaries.

## PostgreSQL integration tests

The integration tests intentionally **do not fall back to `DATABASE_URL`**. They read only `TEST_DATABASE_URL`; when it is unset, tests are skipped and reported as skipped. Always point `TEST_DATABASE_URL` at an isolated disposable database, never production.

Setup example (PostgreSQL 18 target, Docker; local workspace verification used PostgreSQL 15.17 instead):

```bash
docker run --name barber-test-db -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=barber_test -p 5432:5432 -d postgres:18-alpine
set DATABASE_URL=postgresql://postgres:postgres@localhost:5432/barber_test
npm run db:migrate
set TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/barber_test
npm run test:integration
```

Apply migrations to the isolated database with the same command CI uses:

```bash
npx prisma db migrate --db "$DATABASE_URL" --no-advance-ref
```

(PowerShell: use `$env:DATABASE_URL` and `npx prisma db migrate --db "$env:DATABASE_URL" --no-advance-ref`.)

### Deterministic fixtures and cleanup

`tests/support/integration-fixtures.mjs` creates uniquely-suffixed rows per run (branch, barber, service, cash/bank options, full-week schedule for the test weekday, admin profile, restored `BookingPolicy`), with `localTime(time)` resolving a branch-local date/time to UTC via `lib/timezone.ts` under a `ts-alias-loader.mjs` loader so TypeScript modules import directly in Node. `cleanup()` deletes booking events/items/transactions/payments/notifications, time-offs, schedules, barber, service, payment options, branch, profile, and restores the previous policy in dependency order using Prisma ORM 8 `.deleteAll()` for bulk deletes (`.delete()` removes only one matching row). Tests must be run against a dedicated database; `npm run test:integration` uses `--test-concurrency=1` because both files mutate the shared default `BookingPolicy`.

Coverage in integration tests:

- `tests/booking-lifecycle.integration.test.mjs` — proof -> awaiting -> confirmed/rejected atomic status + history, no duplicate payment on retry, cash path, expiry, and transaction/payment effects.
- `tests/booking-concurrency.integration.test.mjs` — 6 concurrent overlapping requests produce at most one active booking; buffer-overlapping concurrent requests cannot both succeed; non-overlapping requests can both succeed; expired `PENDING_PAYMENT` hold does not block (the expired-hold test uses an 08:00 slot disjoint from the other test slots so it cannot collide with whichever concurrent request wins). See [booking-concurrency.md](./booking-concurrency.md).
- Both skip cleanly when `TEST_DATABASE_URL` is unset. Verified locally on PostgreSQL 15.17 (2026-12-17, guest-only suite): 8/8 pass with fixtures cleaned and `BookingPolicy` restored. The earlier 2026-12-16 baseline passed 9/9 twice before the obsolete customer-ownership test was removed with customer auth.

## CI workflow

`.github/workflows/ci.yml` runs on `pull_request` and pushes to `main` with `contents: read` permissions, a PostgreSQL 18 service, Node 24, and pinned actions (`actions/checkout`, `actions/setup-node`). Steps: `npm ci --ignore-scripts`, `npm audit --omit=dev --audit-level=high`, contract emit + migration check + clean diff check, lint, typecheck, unit tests, production build, `test:basic-boundary`, apply migrations to the isolated Postgres service, `npm run seed:demo`, integration tests. No production Supabase/email/payment secrets are referenced; `NOTIFICATION_EMAIL_PROVIDER=noop` is set. GitHub Actions CI [run 49849378047](https://github.com/dhendisyafaa/barber-starter-kit-basic/actions/runs/49849378047) passed on commit `a05b9c6` (Node 24 + PostgreSQL 18). The lockfile must be regenerated with peer dependencies resolved and without `--legacy-peer-deps`; a local npm config with `legacy-peer-deps=true` previously masked missing transitive peer packages and caused CI `npm ci` to fail.

## Verified in this workspace vs blocked

- Verified offline (2026-12-17, after redesign/auth removal/English conversion): `npm run test:unit` (77/77), `npm run typecheck`, `npm run lint` (0 errors/2 benign warnings), `npm run build` (41 route entries; removed auth routes absent), `npm run test:basic-boundary` (4/4). Earlier verified: `npx prisma migration check` and `npm audit` (0 vulnerabilities).
- Verified live on local PostgreSQL 15.17 (2026-12-17, guest-only suite): serial `npm run test:integration` 8/8 with clean fixture teardown. Production `next start` smoke verified `/`, `/services`, `/branches`, `/booking`, `/admin/login`, manifest/SEO assets, and public APIs return 200 with English copy; `/admin` redirects 307 to `/admin/login`; unauthenticated Admin API returns 401; removed customer/member routes (`/login`, `/register`, `/account`, `/auth/callback`, `/api/auth/logout`, `/api/customer/*`) return 404. Earlier 2026-12-16 baseline verification covered 6 committed migrations (19 public Core tables + 4 `prisma` tables), demo seed/idempotent rerun/guarded reset, guest booking 201/cash 200/duplicate 422, negative origin/token checks, notification `noop` SKIPPED and localhost webhook SENT/FAILED isolation.
- Verified in GitHub Actions CI run 49849378047 (Node 24 + PostgreSQL 18): clean `npm ci --ignore-scripts` without `--legacy-peer-deps`, production audit, contract/migration check and clean diff, lint, typecheck, unit 78/78, production build, boundary 3/3, applying all 6 committed migrations to `postgres:18-alpine`, demo seed, and integration tests 9/9.
- Blocked/unverified here: Supabase Admin Auth/`seed:admin` provisioning and private Storage/signed URLs (user's Supabase free-tier quota exhausted), Playwright E2E (no browser binary), and deployed-environment smoke test. PostgreSQL 18 migrations/seed/integration and GitHub Actions CI are verified in run 49849378047.
