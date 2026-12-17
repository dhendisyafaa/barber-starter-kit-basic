# Installation and Quick Start (Issue #18)

This guide takes a new developer from a clean checkout to a running Basic installation. Commands are reproduced from `package.json`; see [configuration.md](./configuration.md) for every environment variable and [database.md](./database.md) for database/Supabase details.

## Prerequisites

- **Node.js 24 LTS** (minimum `24.11.0`; see `engines.node` and [toolchain.md](./toolchain.md)).
- **PostgreSQL 18** (the Prisma config requires `postgres18` capabilities; CI uses `postgres:18-alpine`).
- **Supabase project** (free tier is sufficient for evaluation) with a PostgreSQL connection string, project URL, publishable key, and server secret key.
- npm (lockfile-based install). Git.
- No Google OAuth client is needed: Basic has no customer/member login or registration. Only Admin email/password Sign In is used, provisioned with `npm run seed:admin`.

## 1. Clean install

```bash
npm ci --ignore-scripts
```

Use `npm ci` (lockfile) or `npm install` only when intentionally changing dependencies; all direct versions are exact-pinned.

## 2. Configure environment

Copy `.env.example` to `.env.local` (gitignored) or set environment variables in your host. Minimum local set:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/barber_dev
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
SUPABASE_SECRET_KEY=<server-only-secret-key>
NEXT_PUBLIC_APP_URL=http://localhost:3000
NOTIFICATION_EMAIL_PROVIDER=noop
```

- Never commit `.env*` values or real credentials. `.env*` is gitignored except explicit docs.
- `SUPABASE_SECRET_KEY` is server-only; never prefix it with `NEXT_PUBLIC_`.
- For a local PostgreSQL via Docker:

```bash
docker run --name barber-dev-db -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=barber_dev -p 5432:5432 -d postgres:18-alpine
```

See [configuration.md](./configuration.md) for the complete variable reference (site verification, analytics, admin seeding, notifications, demo seed guards, E2E).

## 3. Prepare Supabase Auth and Storage

1. Copy the project URL, publishable key, and secret key into environment variables above. `SUPABASE_SECRET_KEY` is used only server-side for admin seeding and private Storage buckets.
2. Storage buckets are created/verified on demand by server code (private `payment-proofs`, `barber-photos`, `payment-options`, `site-logos` with size/MIME policies). You do not need to pre-create them; the service-role key must be able to manage buckets.
3. Admin sign-in uses Supabase email/password at `/admin/login`; the first admin is provisioned with `npm run seed:admin`. There is no customer/member login, registration, account page, or OAuth callback in Basic (`/login`, `/register`, `/account`, `/auth/callback`, and `/api/customer/*` return `404`).

## 4. Apply database migrations

The source of truth is `src/prisma/contract.prisma` and committed migrations under `migrations/app/`. Apply committed migrations to your **development** database:

```bash
npx prisma db migrate --db "$DATABASE_URL" --no-advance-ref
```

PowerShell: `npx prisma db migrate --db "$env:DATABASE_URL" --no-advance-ref`.

Or use the package script (reads `DATABASE_URL` from `.env`/environment via `prisma.config.ts`):

```bash
npm run db:migrate
```

Notes:
- Never apply destructive migrations (including premium-module removal and notification-delivery addition) to production without a backup; see [database.md](./database.md).
- `npx prisma migration check` verifies migration graph consistency without a database.
- In this workspace all 6 committed migrations (157 operations) were applied and verified locally on PostgreSQL 15.17 (2026-12-16) and in GitHub Actions CI on PostgreSQL 18 (run 49849378047). See [database.md](./database.md).

## 5. Seed demo data (optional, recommended for evaluation)

```bash
npm run seed:demo
```

This creates fictional Basic-Core demo data only (no admin user/password). To reset demo data on a local database:

```bash
# .env.local or shell env: DEMO_SEED_CONFIRM=RESET_DEMO_DATA
npm run seed:demo -- --reset
```

Read [demo-data.md](./demo-data.md) before using reset. The seed, idempotent rerun, production guard and confirmed `--reset` were verified on local PostgreSQL 15.17 (2026-12-16), and GitHub Actions CI seeded PostgreSQL 18 successfully (run 49849378047).

## 6. Provision the first admin

Set `ADMIN_EMAIL`, a strong `ADMIN_PASSWORD` (at least 12 characters), `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, and `DATABASE_URL`, then:

```bash
npm run seed:admin
```

This creates/updates the Supabase Auth user (email confirmed) and creates/promotes the `ADMIN` profile. No default admin password exists in the repo. Do not reuse a shared/demo password; rotate credentials after initial setup. See [database.md](./database.md#first-admin-provisioning).

## 7. Run locally

```bash
npm run dev
```

Open `http://localhost:3000` for the public site, `http://localhost:3000/booking` for guest booking, and `/admin/login` for Admin sign-in. In development `NOTIFICATION_EMAIL_PROVIDER=noop` is the default, so no real emails are sent.

## 8. Verify before shipping changes

```bash
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run test:basic-boundary   # requires build first
npx prisma migration check
```

With an isolated PostgreSQL and `TEST_DATABASE_URL` set, also run `npm run test:integration`. See [testing.md](./testing.md) and [e2e.md](./e2e.md).

## What is verified in this repository/workspace

- Offline checks (2026-12-17, after redesign/customer-auth removal/English conversion): `npm run test:unit` (77/77), `npm run typecheck`, `npm run lint` (0 errors/2 benign warnings), `npm run build` (41 route entries; removed auth routes absent), `npm run test:basic-boundary` (4/4). Earlier verified: clean `npm ci --ignore-scripts` with peer dependencies resolved and `--legacy-peer-deps` disabled (960 packages added, 967 audited, 0 vulnerabilities), `npx prisma migration check`, `npm audit` (0 vulnerabilities).
- Local PostgreSQL 15.17 (2026-12-17, guest-only/English): serial `npm run test:integration` 8/8 and production `next start` smoke (`/`, `/services`, `/branches`, `/booking`, `/admin/login`, manifest/SEO/assets and public APIs return 200 with English copy; `/admin` redirects 307 to `/admin/login`; unauthenticated Admin API 401; removed `/login`, `/register`, `/account`, `/auth/callback`, `/api/auth/logout`, and `/api/customer/*` return 404). Earlier 2026-12-16 baseline applied all 6 committed migrations, ran demo seed/idempotent rerun/guarded reset, integration 9/9 (serial, twice), and guest booking/cash/validation/origin/token/notification smoke.
- GitHub Actions CI run 49849378047 (Node 24 + PostgreSQL 18): passed clean install without `--legacy-peer-deps`, audit, contract/migration check, lint, typecheck, unit 78/78, production build, boundary 3/3, applying all 6 migrations to `postgres:18-alpine`, demo seed and integration 9/9.
- **Not verified here:** Supabase Admin Auth (email/password login/logout), `seed:admin` live provisioning, Supabase private Storage/signed URLs/real uploads, Playwright E2E and the live deployed environment. Follow the steps above on an isolated environment and complete the [deployment.md](./deployment.md) checklist before going live.
