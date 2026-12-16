# Troubleshooting, Backup and Upgrade Guide (Issue #18)

## Common issues

### `DATABASE_URL is required` / Prisma config errors

- `prisma.config.ts` reads `DATABASE_URL`; the CLI (`prisma migration check`, `db migrate`, `contract:emit`) needs it or a `.env` file (`.env.local` is not loaded automatically by Prisma CLI—use `.env` or your shell env).
- Use an isolated development/test PostgreSQL 18 database. Never point destructive commands at production.

### `npm run test:integration` skips tests

- Integration tests read **only** `TEST_DATABASE_URL` and intentionally do not fall back to `DATABASE_URL`.
- Start isolated PostgreSQL 18 (contract target; local workspace verification used PostgreSQL 15.17), apply committed migrations, export `TEST_DATABASE_URL`, then rerun `npm run test:integration`.
- If migrations fail with unsupported capabilities, confirm PostgreSQL major version 18 (`postgres:18-alpine`) as required by the Prisma contract.

### `npm run test:basic-boundary` fails with missing manifest

- Run `npm run build` first; the boundary test reads `.next/server/app-paths-manifest.json`.
- After build, it also asserts Premium routes are absent and contract data matches; regenerate contract via `npm run contract:emit` if you edited `src/prisma/contract.prisma`.

### `npm run test:e2e` fails to launch browser or connect

- Install Chromium once: `npm run test:e2e:install`.
- Playwright starts `npm run start` using `E2E_BASE_URL` (default `http://127.0.0.1:3000`) if `E2E_BASE_URL` is unset; ensure `npm run build` ran and required app env vars are set.
- Guest suite skips unless `E2E_FULL_STACK=true` and the isolated database has committed migrations + `npm run seed:demo`; Admin suite skips without `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` provisioned via `npm run seed:admin`.
- Full details in [e2e.md](./e2e.md).

### Login problems (Google OAuth / `?error=google` or `?error=setup`)

- `/auth/callback` only accepts verified Google accounts. If the user has no Google provider/verified email, the session is signed out and redirects to `/login?error=google`.
- `error=setup` means account provisioning failed (e.g. database not migrated or `Profile`/`Customer` write failed). Check server logs (sanitized) and migration state.
- Confirm Supabase Auth → Providers → Google is enabled and `https://<your-domain>/auth/callback` (or `http://localhost:3000/auth/callback`) is an allowed redirect URL.
- Confirm `NEXT_PUBLIC_APP_URL` matches your deployment origin.

### Admin login fails or redirects back to login

- Admin users must be provisioned with `npm run seed:admin` (sets `Profile.role = ADMIN`) and credentials must satisfy Supabase Auth policy (seed script requires `ADMIN_PASSWORD` ≥ 12 chars).
- If env changed, restart the process; Supabase URL/publishable key/secret must be present at runtime.
- Check that cookies are enabled and `proxy.ts` is running (Next.js 16 uses `proxy.ts`, not `middleware.ts`).

### Notifications not delivered

- Default `NOTIFICATION_EMAIL_PROVIDER=noop` intentionally sends nothing (deliveries recorded as skipped).
- For delivery use `webhook` with a valid HTTPS `NOTIFICATION_EMAIL_WEBHOOK_URL` (HTTP only allowed for `localhost`/`127.0.0.1`). An invalid provider/URL fails closed and logs a sanitized error; booking flows continue.
- Missing customer email or unconfigured admin email (`NOTIFICATION_ADMIN_EMAIL` / Site Settings contact email) results in no recipient.
- Duplicate event retries are prevented by unique `NotificationDelivery.idempotencyKey` (migration `20261216T1405_add_notification_deliveries` must be applied).
- See [notifications.md](./notifications.md).

### Payment proof upload errors

- `413 PAYLOAD_TOO_LARGE`: file > 5 MB or multipart request > 5 MB + 64 KB.
- `415`/`422`: unsupported type or magic bytes mismatch; allowed JPEG/PNG/WebP only; extension must match MIME.
- `403`: guest must send valid `X-Booking-Access-Token`; customers must own the booking.
- `422`: booking not `PENDING_PAYMENT` or hold expired; create a new booking.
- `429`: in-process upload/cash rate limit hit (10/minute).
- Storage errors: confirm `SUPABASE_SECRET_KEY` is valid server-side and allowed to manage Storage; check bucket privacy (`payment-proofs`, `barber-photos`, `payment-options`, `site-logos`). See [upload-policy.md](./upload-policy.md).

### Booking slot seems unavailable / conflict (`409`)

- Availability uses branch IANA timezone, schedules, barber time off, duration, buffer-after-service `[startsAt, endsAt + bufferMinutesSnapshot)`, and active holds. Expired `PENDING_PAYMENT` holds do not block.
- Concurrent duplicate requests are serialized; losers get `409 CONFLICT` by design.
- `holdExpiresAt` default depends on `BookingPolicy.softLockMinutes` (15 in demo/default). If the user waited past hold expiry, create a new booking.
- See [booking-interval-rule.md](./booking-interval-rule.md), [booking-concurrency.md](./booking-concurrency.md), [booking-lifecycle.md](./booking-lifecycle.md).

### Compilation / build errors after pulling changes

- Run `npm ci --ignore-scripts` (exact-pinned lockfile).
- Ensure Node `>=24.11.0` (CI uses Node 24).
- Run `npm run contract:emit` if `src/prisma/contract.prisma` changed; never hand-edit `ops.json`.
- `next dev`/`build` use webpack (`--webpack`); framework notes: `AGENTS.md` and installed docs under `node_modules/next/dist/docs/`.

### Lint warnings

- `@next/next/no-page-custom-font` for the Google Fonts `<link>` in `app/layout.tsx` (expected; see [toolchain.md](./toolchain.md)) and anonymous default export in `postcss.config.mjs`. Zero errors at last run.

## Backup checklist

- **PostgreSQL:** use managed automated backups/PITR or scheduled `pg_dump --format=custom`. Include roles/secrets separately in your password manager.
- **Supabase Storage:** database backups do **not** include Storage objects. Back up/export private buckets `payment-proofs`, `barber-photos`, `payment-options`, `site-logos` (and any legacy buckets before Premium migration).
- **Environment/secrets:** store in your host/secret manager, not in git. `.env*` is gitignored.
- **Before every migration or demo reset:** take a fresh backup and test restore on a separate database.
- **Restore:** `pg_restore --clean --if-exists --dbname "$DATABASE_URL" backup.dump` against a non-production database first; restore Storage objects separately.

## Upgrade checklist

1. Read `CHANGELOG.md` and the new migration list; note destructive changes.
2. Back up PostgreSQL and Storage.
3. Pull code, run `npm ci --ignore-scripts` (Node 24).
4. Run `npm run contract:emit` and confirm `npx prisma migration check`; commit/verify no drift.
5. Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, `npm run test:basic-boundary`.
6. Apply migrations with `npx prisma db migrate --db "$DATABASE_URL" --no-advance-ref`.
7. Run integration/E2E on an isolated stack if you changed schema/domain code.
8. Deploy the app build; run smoke checks ([deployment.md](./deployment.md#7-pre-launch-verification)).

## Where to get help

- Configuration: [configuration.md](./configuration.md)
- Setup/quick start: [setup.md](./setup.md)
- Database/auth: [database.md](./database.md)
- Security: [security-checklist.md](./security-checklist.md)
- Payments/uploads: [payments.md](./payments.md), [upload-policy.md](./upload-policy.md)
- Testing/E2E: [testing.md](./testing.md), [e2e.md](./e2e.md)
- Release/licensing: [release.md](./release.md), [licensing.md](./licensing.md)
