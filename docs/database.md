# Database, Supabase, Migrations and First Admin (Issue #18)

## Architecture/data access

- Runtime data access uses Prisma ORM 8 (`src/prisma/db.ts`, contract in `src/prisma/contract.prisma`) against PostgreSQL via server-only `DATABASE_URL`.
- Identity/session and file storage use Supabase (`@supabase/ssr`, `@supabase/supabase-js`): browser client uses `NEXT_PUBLIC_SUPABASE_URL` + publishable key; server admin client uses `SUPABASE_SECRET_KEY` for Auth Admin (`seed-admin`) and private Storage buckets/signed URLs.
- Application authorization is enforced server-side in route handlers/services (see [security-checklist.md](./security-checklist.md)); the app does **not** rely on Supabase RLS for API authorization because it queries PostgreSQL directly with the server connection.

## Supabase project setup

1. Create a Supabase project (or use an isolated test project); copy the project URL, publishable key, and secret key into env vars (see [configuration.md](./configuration.md)).
2. Copy the PostgreSQL connection string into `DATABASE_URL` (direct connection recommended for migrations; if using a pooler for runtime, keep a direct/admin connection string for migrations).
3. Configure Auth:
   - Enable **Google** provider for customer login (customers must be Google-authenticated with verified email; provisioning creates `Profile` role `CUSTOMER` + `Customer` row on first OAuth callback).
   - Add redirect URLs: `http://localhost:3000/auth/callback` and `https://<your-domain>/auth/callback`.
   - Admin login uses email/password via Supabase Auth (`/admin/login`), gated by `Profile.role = ADMIN`. Create the first admin with `npm run seed:admin` (never via a committed password).
4. Storage buckets (`payment-proofs`, `barber-photos`, `payment-options`, `site-logos`) are created/updated as private buckets by server code when needed, with configured size limits (`5MB`) and allowed MIME types. The secret key must have storage admin permissions.

### RLS guidance

- If you only expose data through this app's API routes, RLS is defense-in-depth and not required for app correctness. Keep the secret key server-only.
- If you enable Supabase client-side table reads/writes or expose anon access, enable RLS on every table and add explicit policies; do not assume default RLS protects anything. The repo's schema migration does not create RLS policies. Review `Profile`, `Customer`, `Booking`, `Transaction`, and `Payment` especially.
- The `proxy.ts` middleware refreshes Supabase sessions for `/account/*`, `/admin/*`, `/api/admin/*`, `/api/customer/*`, `/api/public/bookings/*`.

## Schema and migrations

- Schema source: `src/prisma/contract.prisma` (Prisma 8 contract format). Generated artifacts: `src/prisma/contract.json`, `src/prisma/contract.d.ts` (emitted by `npm run contract:emit`). Generated files are lint-ignored but committed.
- Committed migrations live under `migrations/app/<timestamp>_<name>/` with contract snapshots under `migrations/snapshots/`. Never hand-edit `ops.json`.
- Migration workflow (offline, no DB needed for planning/checking):

```bash
# after editing src/prisma/contract.prisma
npm run contract:emit
npx prisma migration plan --from <previous-contract-hash> --name <migration_name>
# follow Prisma CLI prompts / self-emit contract, then:
npx prisma migration check
npx prisma migration show <migration_name>
```

- Applying migrations to a database uses the committed migration graph:

```bash
npx prisma db migrate --db "$DATABASE_URL" --no-advance-ref
# or: npm run db:migrate
```

- Do not run `prisma migrate reset` or destructive seed/reset commands against production or shared databases. Back up first and test on a non-production copy.

### Migration history of note

| Migration | Purpose | Data impact / caution |
| --- | --- | --- |
| Initial + legacy schema migrations | Original Core/Premium starter schema and site-settings changes | Historical; review before applying to an existing DB. |
| `20261216T0945_add_site_brand_settings` | Adds nullable branding/contact/social/logo columns to `SiteSetting` | Applied and verified on a fresh local PostgreSQL 15.17 test database (2026-12-16) and in GitHub Actions CI on PostgreSQL 18 (run 49849378047). |
| `20261216T1006_remove_premium_modules` | Drops the eight Premium tables (`Membership*`, `HaircutModel`, `CareerVacancy`, `JobApplication*`, `ApplicationDocument`) plus unused legacy `SiteContent` | **Destructive**: permanently deletes rows in those tables when applied. Back up first; Storage objects in legacy `haircut-models`/`career-applications` buckets must be exported separately (table drops do not delete objects). Applied as part of the local PostgreSQL 15.17 lineage and in CI PostgreSQL 18; Premium/`SiteContent` tables absent afterward. Never run on production without a backup. |
| `20261216T1227_add_timezone_and_currency` | Renames legacy money columns in place (`priceRupiah` -> currency-neutral names; integer minor units preserved for IDR), adds currency snapshots, `SiteSetting.currency`/`locale`, `Branch.timezone` defaults (`IDR`, `id-ID`, `Asia/Jakarta`) | Preserves existing integer Rupiah values exactly (IDR has 0 decimals). Applied and columns verified on local PostgreSQL 15.17 (2026-12-16); existing-data preservation covered by unit tests; see [timezone-and-money.md](./timezone-and-money.md). |
| `20261216T1405_add_notification_deliveries` | Adds `NotificationDelivery` table (idempotencyKey unique, event/booking/recipient/provider/status/attempts/lastError/timestamps, indexes) | Additive; applied and table verified on local PostgreSQL 15.17 (2026-12-16). |

`npx prisma migration check` passes in this workspace. The committed migration graph starts from the latest contract snapshot; running `npm run contract:emit` + `npx prisma migration check` is part of CI to catch drift.

Local application result (2026-12-16): all 6 committed migrations (157 operations) were applied to an isolated local `barber-starter-kit` database on the existing Docker PostgreSQL 15.17 instance; rerun reported `Already up to date`, and `npx prisma migration status` showed the active lineage applied. Schema verification found 19 `public` Core tables + 4 `prisma` metadata tables. GitHub Actions CI run 49849378047 also applied all 6 committed migrations to a fresh `postgres:18-alpine` service, seeded demo data and passed integration tests 9/9; the contract and `prisma.config.ts` PostgreSQL 18 target is therefore verified in CI.

## First admin provisioning

`scripts/seed-admin.mjs` (`npm run seed:admin`) requires `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (>= 12 chars).

What it does:

1. Finds or creates the Supabase Auth user for `ADMIN_EMAIL` with `email_confirm: true` (updates password if user exists).
2. Finds or creates the `Profile` row (`authUserId`) and sets `role = 'ADMIN'`.
3. Does not create demo business data or a default password.

Run it against an isolated environment with a unique strong password, then sign in at `/admin/login`. Never commit admin credentials or reuse a shared password.

Live provisioning was **not executed** here because the user's Supabase free-tier quota is exhausted. The missing-env guard was verified: without the required variables it exits 1 and lists them; no Auth user/Profile was created. Actual `seed:admin` and Admin email/password login remain unverified.

## Demo seed

`npm run seed:demo` seeds fictional Core-only demo data; `--reset` has hardened production guards (see [demo-data.md](./demo-data.md)). Verified live on local PostgreSQL 15.17 (2026-12-16): first run seeded 2 branches, 4 barbers, 6 services, 2 payment options, 3 customers and 3 bookings; second run was idempotent; `NODE_ENV=production` was refused; `--reset` without `DEMO_SEED_CONFIRM=RESET_DEMO_DATA` was refused; confirmed `--reset` succeeded and restored clean demo state. GitHub Actions CI also seeded demo data on PostgreSQL 18 successfully. Bulk cleanup uses Prisma ORM 8 `.deleteAll()` because `.delete()` removes only one row.

## Backup, upgrade and rollback notes

- **Before any migration or reset:** take a PostgreSQL backup (`pg_dump --format=custom --file=backup.dump "$DATABASE_URL"` or Supabase database backups) and export any private Storage buckets you care about. Test restore on a separate database.
- **Premium table removal:** export all rows/objects you need before applying; migration is forward-only and drops data. There is no automatic down migration; restore from backup if rollback is required.
- **Timezone/currency migration:** the column renames preserve values; still back up before applying. After applying, verify a sample service/booking/transaction in Admin and API.
- **Notification delivery migration:** additive; rollback requires dropping the table (or restoring backup) if you must downgrade code.
- **Upgrades:** pull changes, run `npm ci`, emit contract if schema changed (`npm run contract:emit`), review `npx prisma migration check`/the migration diff, back up, then apply migrations with `npx prisma db migrate --db "$DATABASE_URL" --no-advance-ref`, then run lint/typecheck/unit/build/boundary/integration as applicable. See [release.md](./release.md) for versioning/changelog policy.

## Verified vs blocked

- Verified offline: migration check, contract emission, migration unit tests (`tests/migration-idr.test.mjs`), build/boundary tests, lint/typecheck/unit. Integration tests skip when `TEST_DATABASE_URL` is unset.
- Verified live on local PostgreSQL 15.17 (2026-12-16): applying all 6 committed migrations and checking the resulting schema, demo seed/idempotency/guarded reset, serial integration tests 9/9 (twice), and public/unauthenticated Next server smoke (pages/APIs, guest booking, cash confirmation, invalid proof type, origin/token/auth negative checks, `noop` + localhost webhook notification paths).
- Verified in GitHub Actions CI run 49849378047 (Node 24 + PostgreSQL 18): applying all 6 committed migrations to a fresh PostgreSQL 18 database, demo seed and integration tests 9/9.
- Not verified here: Supabase Auth (Google OAuth callback/customer provisioning, Admin email/password login), live `seed:admin` provisioning, Supabase private Storage buckets/signed-URL expiry/real uploads, and a restore drill. Complete these on an isolated environment before production deployment ([deployment.md](./deployment.md)).
