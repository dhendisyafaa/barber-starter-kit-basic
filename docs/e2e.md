# End-to-End Tests (Issue #14)

Playwright Test covers the critical Basic guest and Admin journeys plus boundary checks. E2E is **not executed in this workspace** because there is no browser binary and no usable Supabase Auth/Storage stack (user's free-tier quota is exhausted). Migrations, seed/reset, integration tests and public/unauthenticated API smoke were verified separately against local PostgreSQL 15.17. The specs and configuration are committed and TypeScript-checked.

## Files

- `playwright.config.ts` — base URL (`E2E_BASE_URL`, default `http://127.0.0.1:3000`), single worker, trace on first retry/failure, screenshot on failure, video off. If `E2E_BASE_URL` is unset it starts `npm run start` and reuses an existing server locally (run `npm run build` first).
- `tests/e2e/public-and-boundary.spec.ts` — runs with any running app; English public browsing, skip link/focus, mobile viewport no-overflow on `/`, `/branches`, `/services`, `/booking`; Premium-only routes return 404; removed customer/member auth routes (`/login`, `/register`, `/account`, `/api/customer/*`, `/api/auth/logout`) return 404; public APIs respond; anonymous Admin APIs return 401/403; booking page disabled/empty state and error alert when branch API returns 503.
- `tests/e2e/guest-booking.spec.ts` — requires `E2E_FULL_STACK=true` (isolated PostgreSQL migrated + `npm run seed:demo` + app); English guest-only cash booking flow, proof upload rejection of invalid/spoofed files and acceptance of valid PNG, Escape closes modal and restores focus, concurrent slot conflict handling.
- `tests/e2e/admin-operations.spec.ts` — requires `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` for an isolated Admin (created with `npm run seed:admin`); Admin sign-in and Core-only navigation, pending booking review/cancel and persisted status, terminal-state restriction. Note: Admin sign-in uses Supabase Auth email/password, so this suite needs an isolated Supabase project.

## Projects

Playwright config defines:

- `desktop-chromium` (Desktop Chrome) — all `*.spec.ts`.
- `mobile-chromium` (Pixel 7) — `public-and-boundary.spec.ts` and `guest-booking.spec.ts` (mobile booking journey).

## Environment variables

| Variable | Needed for | Notes |
| --- | --- | --- |
| `E2E_BASE_URL` | Any suite if not using default local server | URL of running app |
| `E2E_FULL_STACK=true` | `guest-booking.spec.ts` | Also requires migrated isolated DB seeded with `npm run seed:demo`, Supabase configured for app |
| `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD` | `admin-operations.spec.ts` | Isolated test admin credentials; never commit; provision with `npm run seed:admin` |
| App env (`DATABASE_URL`, Supabase URL/keys, `NEXT_PUBLIC_APP_URL`, `NOTIFICATION_EMAIL_PROVIDER=noop`) | Running app/webServer | See [configuration.md](./configuration.md) |

The E2E specs assume starter labels from `scripts/seed-demo.mjs` (`Dhens Barbershop Menteng`, `Alex Rivera`, `Classic Cut`, `Cash at Branch`, `Bank Transfer`) and Admin UI labels (`Booking queue`, `Filter by status`, `Set status`, `Update status`). Playwright login flows are for isolated test stacks only; do not point them at production or shared data.

## Running locally (isolated stack)

```bash
npm ci
npm run build
# 1. Start isolated PostgreSQL 18 (e.g. docker) and isolate Supabase project/credentials.
# 2. Apply migrations + seed demo + seed test admin:
npx prisma db migrate --db "<isolated DATABASE_URL>" --no-advance-ref
npm run seed:demo
# Set ADMIN_EMAIL/ADMIN_PASSWORD/SUPABASE_SECRET_KEY in env for seed:admin
npm run seed:admin
# 3. Install browser binary once:
npm run test:e2e:install
# 4. Run public/boundary suite against a running app:
npm run build && npm run start  # in another terminal, with app env configured
set E2E_BASE_URL=http://127.0.0.1:3000
npm run test:e2e
# 5. Full guest suite:
set E2E_FULL_STACK=true
set E2E_ADMIN_EMAIL=...
set E2E_ADMIN_PASSWORD=...
npm run test:e2e
```

PowerShell uses `$env:NAME = "value"`. `npm run test:e2e:install` runs `playwright install chromium` (network required).

## Acceptance criteria status and CI blocker

- Reproducible E2E environment and demo seed: seed and env documented (`docs/demo-data.md`, this file); migrations/seed verified on local PostgreSQL 15.17, but actual E2E execution remains blocked here (no browser binary/Supabase Auth/Storage stack).
- Critical guest/Admin flows run in CI: **not yet satisfied** — `.github/workflows/ci.yml` runs lint/typecheck/unit/build/integration/seed against an isolated PostgreSQL 18 service, but does not run Playwright E2E because that requires a browser install, running app, and isolated Supabase Auth/Storage stack. Add an isolated Supabase/auth test setup and a CI job that runs `npm run test:e2e:install` + `npm run test:e2e` before claiming this criterion.
- Mobile booking journey: encoded in `guest-booking.spec.ts` under `mobile-chromium`; unrun.
- Loading/empty/validation/error assertions: present in `public-and-boundary.spec.ts` and `guest-booking.spec.ts`; unrun.
- No live payment credentials: all payment methods are manual; no gateway credentials used.

There is no authenticated customer E2E path: customer/member login and accounts are removed from Basic. Guest booking and Admin flows are the executable paths once an isolated stack is available.
