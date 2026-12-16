# Deployment and Production Checklist (Issue #18)

This checklist covers taking Basic from a local checkout to a production deployment. The app is a standard Next.js 16 App Router application that can run on Vercel or any Node 24 LTS host (`npm run build` then `npm run start`) alongside a PostgreSQL 18 database and a Supabase project for Auth/Storage. It is **not tied to Vercel**.

> Verification status in this workspace (2026-12-16): offline checks passed (`lint`, `typecheck`, `test:unit` 78/78, `build`, `test:basic-boundary` 3/3, `prisma migration check`, `audit` 0 vulnerabilities). Local PostgreSQL 15.17 live checks also passed: 6 migrations applied/schema verified, demo seed/idempotent rerun/guarded reset, serial integration tests 9/9 twice, and `next start` public/unauthenticated smoke (guest booking/cash, validation, auth/origin negatives, notification `noop` and localhost webhook). GitHub Actions CI run 49849378047 passed on Node 24 + PostgreSQL 18 (clean install without `--legacy-peer-deps`, audit, contract/migration check, lint, typecheck, unit 78/78, build, boundary 3/3, applying all 6 migrations to `postgres:18-alpine`, demo seed and integration 9/9). **Not verified here:** Supabase Auth/Google OAuth/Admin login/`seed:admin` provisioning, Supabase private Storage/signed URLs/real uploads, browser E2E and the live deployed environment — complete every item below on a staging/isolated deployment and record the results before going live.

## 1. External services you must own

| Service | Why | Required configuration |
| --- | --- | --- |
| PostgreSQL 18 | Primary application database (contract requires `postgres18` + `postgresDriver`) | `DATABASE_URL` (server only). Direct connection recommended for migrations; poolers acceptable for runtime if prepared statements are compatible. |
| Supabase project | Auth (Google OAuth for customers, email/password for Admin) and private Storage buckets | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server only). |
| Google Cloud OAuth client | Customer sign-in / registration (Google-only customer auth) | Configured in Supabase Auth → Providers → Google; authorized redirect URL `https://<domain>/auth/callback`. |
| Email notification destination (optional) | Transactional notifications | `NOTIFICATION_EMAIL_PROVIDER` (`noop` default) or `webhook` + `NOTIFICATION_EMAIL_WEBHOOK_URL`/`_TOKEN`; see [configuration.md](./configuration.md) and [notifications.md](./notifications.md). No vendor is hardcoded. |
| Hosting / process manager | Serves Next.js | Node 24 LTS; TLS termination; set all runtime env vars. |

No payment gateway service is required — Basic ships manual payment methods only (cash, bank transfer proof, QRIS proof).

## 2. Provision the production environment

- [ ] Create production PostgreSQL 18 database and take an initial backup/snapshot.
- [ ] Create a Supabase project. In Authentication → URL Configuration, set Site URL to `https://<domain>` and add redirect `https://<domain>/auth/callback` (plus localhost redirect only for local dev).
- [ ] Enable Google provider in Supabase Auth with your Google OAuth credentials.
- [ ] Confirm `SUPABASE_SECRET_KEY` is only set on the server (never `NEXT_PUBLIC_*`, never committed); rotate any credentials used during setup.
- [ ] Set `NEXT_PUBLIC_APP_URL=https://<domain>`.
- [ ] Set `NOTIFICATION_EMAIL_PROVIDER=noop` until you intentionally configure delivery, or configure the webhook endpoint with HTTPS and a secret token.
- [ ] Review [database.md](./database.md#rls-guidance). The app queries PostgreSQL directly server-side; if you expose any Supabase tables via anon/publishable client access, enable and test RLS policies on every table. Never place the service-role key in client code.

## 3. Build and apply migrations

Use a CI artifact/release process; never run ad-hoc commands from a laptop against production.

1. `npm ci --ignore-scripts` (lockfile install; exact-pinned deps).
2. Verify contract/migrations are in sync: `npm run contract:emit` and `npx prisma migration check`; committed diff must be empty.
3. Build: `npm run build`.
4. Review migrations to be applied. The history includes destructive Premium-module removal (`20261216T1006_remove_premium_modules`) and additive changes. Read [database.md](./database.md#migration-history-of-note) before applying to any database that contains legacy data.
5. Back up: `pg_dump --format=custom --file=prod-backup.dump "$DATABASE_URL"` and export private Storage buckets you care about.
6. Apply migrations to production using the committed graph:

   ```bash
   npx prisma db migrate --db "$DATABASE_URL" --no-advance-ref
   ```

   (or `npm run db:migrate` when `DATABASE_URL` is in the process env).
7. Confirm the production schema matches by checking `Booking`, `Transaction`, `Payment`, `NotificationDelivery` tables and running a read-only smoke check.

> **Verified on local PostgreSQL 15.17 (2026-12-16):** all 6 committed migrations applied and schema checked. **Verified in GitHub Actions CI on PostgreSQL 18 (run 49849378047):** migrations applied, demo seed and integration tests 9/9 passed on `postgres:18-alpine`. Your own production database remains unverified; never assume migrations have been applied until you run step 6 there.

## 4. Seed and first admin

- [ ] **Optional demo data:** do NOT seed fictional demo data into production. `npm run seed:demo` is intended for isolated demo/staging environments and refuses production-looking DBs/envs, but treat it as non-production only. See [demo-data.md](./demo-data.md).
- [ ] **First Admin:** configure `ADMIN_EMAIL` and a strong unique `ADMIN_PASSWORD` (≥ 12 chars) in a secure shell/CI secret environment with production `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, then run `npm run seed:admin`. This creates/updates the Supabase Auth user (email confirmed) and promotes its `Profile` to `ADMIN`.
- [ ] Sign in at `https://<domain>/admin/login`, then rotate the admin password in Supabase Auth and remove `ADMIN_PASSWORD` from the shell/session history. `seed:admin` does not create a default password.
- [ ] Confirm non-admin users are redirected from `/admin` to `/admin/login` and Admin APIs return `401`/`403` when unauthenticated or customer-role.

## 5. Configure business data in Admin

- [ ] **Site Settings:** business name, tagline, description, currency (ISO 4217), locale (BCP 47), colors, logo, contact/social links, WhatsApp number. Replace the neutral demo branding.
- [ ] **Branches:** real branches, addresses, maps URLs, **IANA timezones** (default `Asia/Jakarta` if unset).
- [ ] **Schedules:** branch open/close per weekday; barber schedules/breaks/time off.
- [ ] **Services:** names, prices in minor units of the configured currency, durations, sort order.
- [ ] **Barbers:** profiles and private photos.
- [ ] **Payment Options:** configure active manual methods (cash, bank transfer details, QRIS QR image). Only methods you actually support should be active.
- [ ] **Booking Policy:** review `BookingPolicy` (`bufferMinutes` default 0 in schema; demo seed sets 10, `softLockMinutes` default 15) against your operations. Existing bookings keep their buffer snapshot.

## 6. Security and operations hardening

- [ ] HTTPS everywhere; HSTS at the edge/reverse proxy (the app sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).
- [ ] **Rate limiting:** app rate limits are in-process best-effort and reset on cold starts. Configure shared rate limits at the CDN/WAF/reverse proxy for `/api/public/bookings*` (especially proof upload and cash confirmation) and availability. See [security-checklist.md](./security-checklist.md).
- [ ] Ensure Supabase Storage buckets created by the app (`payment-proofs`, `barber-photos`, `payment-options`, `site-logos`) are private and respect 5 MB/MIME policies; verify signed URLs expire as documented (60 s proof, 600 s payment options, 3600 s barber/logo).
- [ ] Confirm client bundles contain no `SUPABASE_SECRET_KEY`, `DATABASE_URL`, webhook token or admin password (`NEXT_PUBLIC_*` is exposed by design).
- [ ] Confirm `NOTIFICATION_EMAIL_PROVIDER` is valid; invalid values fail closed at dispatch and only log sanitized errors.
- [ ] Configure PostgreSQL backups (PITR/managed snapshots) and test a restore on a separate database.
- [ ] Export/backup Storage buckets on a schedule (database backups do not include Supabase Storage objects).
- [ ] Monitor server logs for sanitized error entries (no secrets logged); set up uptime checks on `/` and `/api/public/services`.
- [ ] Confirm no Premium routes/navigation/assets exist in the deployed build (`/careers`, `/haircut-models`, `/api/public/membership`, etc. return 404).

## 7. Pre-launch verification

Run on staging with an isolated database and Supabase project (requires Postgres, browser binary, Supabase credentials):

```bash
npm ci --ignore-scripts
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run test:basic-boundary
npx prisma migration check
# With isolated PostgreSQL + TEST_DATABASE_URL:
npm run test:integration
# Full-stack browser checks (requires isolated DB seeded with seed:demo + app + browser):
npm run test:e2e:install
E2E_FULL_STACK=true npm run test:e2e
```

- [ ] Smoke test manually: browse `/`, `/branches`, `/services`; check mobile layout and keyboard/skip link.
- [ ] Create a guest booking -> select cash -> confirm status; create another -> upload proof -> Admin verifies/rejects; verify customer `/account` view.
- [ ] Verify booking buffer/expiry/conflict behavior and notes in [booking-lifecycle.md](./booking-lifecycle.md).
- [ ] Verify email/notification behavior is either intentionally `noop` or delivered through your configured adapter (no default provider sends mail).
- [ ] Check Admin login/logout, customer Google login, and that non-admin cannot open Admin pages or APIs.
- [ ] Verify currency/timezone display for a non-`Asia/Jakarta` branch if used.
- [ ] Verify backup/restore and rollback steps.

## 8. Rollback notes

- Code rollback: redeploy the previous build. Database migrations are forward-only; there is no automatic down migration.
- If a migration must be undone, restore from the pre-migration backup (`pg_restore` into a new database) rather than hand-editing `ops.json` or migrations.
- The `20261216T1006_remove_premium_modules` migration permanently drops Premium tables; rollback requires backup restore. Export needed Storage objects from legacy buckets beforehand.
- `20261216T1227_add_timezone_and_currency` renames legacy money columns in place; rollback requires backup restore. Values are preserved for IDR on apply.
- `20261216T1405_add_notification_deliveries` only adds a table; old code can run with it present if needed.

## 9. Owner/release blockers

Before commercial distribution, resolve [licensing.md](./licensing.md) (product license TBD), [release.md](./release.md) (pricing/license/support policy and final brand), and confirm `LICENSE`/notices are included. PostgreSQL 18 migrations/seed/integration and GitHub Actions CI are verified in run 49849378047; Supabase Auth/Storage, browser E2E, the live deployed environment checks above and owner decisions remain unresolved.
