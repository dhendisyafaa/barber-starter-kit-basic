# Demo Data and Reset Safety (Issue #16)

`scripts/seed-demo.mjs` (`npm run seed:demo`) seeds deterministic, clearly fictional Basic-Core-only data. It creates no admin users, no Supabase Auth users, and no default password.

> Status in this workspace (2026-12-16): the seed script and its guard/unit tests pass offline, and the seed was **executed and verified live on local PostgreSQL 15.17** (isolated local DB, not production): first run seeded 2 branches, 4 barbers, 6 services, 2 payment options, 3 customers and 3 bookings; second run was idempotent; `NODE_ENV=production` refused (exit 1); `--reset` without `DEMO_SEED_CONFIRM=RESET_DEMO_DATA` refused (exit 1); confirmed `--reset` succeeded and restored clean demo state. GitHub Actions CI run 49849378047 also ran `npm run seed:demo` successfully on PostgreSQL 18. Bulk deletes use Prisma ORM 8 `.deleteAll()` (`.delete()` removes only one row).

## What is seeded

All identities, contacts, and addresses are fictional and use `.example` domains / placeholder numbers. Demo booking rows carry note prefix `[demo-seed:v1]`; demo customers use `@demo.example` email addresses.

- **Site settings:** `Demo Barbershop`, neutral demo tagline/description, `IDR` currency, `id-ID` locale, demo colors, `hello@demo.example`, placeholder phone/social URLs.
- **Booking policy:** `bufferMinutes = 10`, `softLockMinutes = 15` (ID `default`).
- **Payment options (manual):**
  - `CASH` label `Demo Cash at Branch`
  - `BANK_TRANSFER` label `Demo Bank Transfer` (bank `Demo Bank`, account `000-000-0000`, holder `Demo Barbershop`, fictional instructions)
  - QRIS is not seeded (upload a QR image in Admin > Payment Options if needed).
- **Branches (2):**
  - `Demo Branch Menteng` (slug `demo-menteng`, Jakarta, `Asia/Jakarta`)
  - `Demo Branch Brooklyn` (slug `demo-brooklyn`, Brooklyn, `America/New_York`)
  - Each has full-week branch schedules (Sunday 10:00-18:00, other days 09:00-20:00 in local minutes from midnight).
- **Barbers (4):** `Demo Barber Alex`, `Demo Barber Bima` (Menteng); `Demo Barber Casey`, `Demo Barber Drew` (Brooklyn). Each has full-week barber schedules (10:00-19:00 with 12:00-13:00 break except Sunday).
- **Services (6):**
  - `Demo Classic Cut` — 75,000 minor / 30 min
  - `Demo Skin Fade` — 95,000 / 45 min
  - `Demo Beard Trim` — 45,000 / 20 min
  - `Demo Hair Wash & Styling` — 65,000 / 30 min
  - `Demo Kids Cut` — 55,000 / 25 min
  - `Demo Hot Towel Shave` — 85,000 / 30 min
- **Customers (3):** `Demo Customer One/Two/Three` with `demo.customer{1,2,3}@demo.example`, fictional phones, `profileId: null` (no Auth accounts; customer login requires Google OAuth).
- **Bookings (3):**
  - `confirmed-menteng` — future +2 days 10:00 local, `CONFIRMED`, cash payment `VERIFIED`, transaction `PAID`.
  - `completed-menteng` — past -3 days 11:00 local, `COMPLETED`, bank transfer `VERIFIED`, transaction `PAID`.
  - `pending-brooklyn` — future +3 days 14:00 local, guest `Demo Guest` with `PENDING_PAYMENT` and 15-minute hold.
  - Each booking includes its `BookingItem` snapshot and `BookingStatusEvent`; non-pending bookings have transaction/items/payment/status event. Bookings are recreated idempotently by note key.

Only Core models are written (`SiteSetting`, `BookingPolicy`, `PaymentOption`, `Service`, `Branch`, `BranchSchedule`, `Barber`, `BarberSchedule`, `Customer`, `Booking`, `BookingItem`, `BookingStatusEvent`, optional `Transaction`/`TransactionItem`/`Payment`/`PaymentStatusEvent`). No Membership, HaircutModel, Careers/Vacancy/Application, or other Premium models are referenced.

### Idempotency

- `findOrCreate` for settings-adjacent entities/services/branches/barbers/customers (matching slug/name/email/branch+name keys), and updates schedules/options deterministically.
- Bookings are skipped if a row with the same `[demo-seed:v1] ...` note already exists.
- Repeated `npm run seed:demo` runs converge to the same demo data without duplicating rows.

### Safe reset (`npm run seed:demo -- --reset`)

Reset is guarded by `assertDemoSeedGuard` (unit-tested) and is intentionally hard to point at production:

1. **Always refused** if `NODE_ENV=production` or `VERCEL_ENV=production`.
2. **Always refused** if `DATABASE_URL` is missing/invalid, or the database name/hostname contains `prod`/`production` tokens (for example `barber_production`, `prod-db.example.com`).
3. `--reset` additionally requires `DEMO_SEED_CONFIRM=RESET_DEMO_DATA`.
4. `--reset` against any non-local hostname is refused unless `ALLOW_NON_LOCAL_DEMO_DATABASE=true` (also accepted: `localhost`, `127.0.0.1`, `::1`, `*.local`).

Reset deletes only demo-identifiable data: bookings with the demo note prefix or on demo branch slugs, demo branch schedules/barbers/time-offs, demo payment options with no remaining payments, demo services with no remaining booking/transaction items, and `@demo.example` customers with no remaining bookings (plus related transactions/payments/events/items safely). It never deletes non-demo rows or touches Auth users. Bulk deletes use Prisma ORM 8 `.deleteAll()` because `.delete()` removes only one matching row; verified via live confirmed reset on local PostgreSQL 15.17. Back up any database before running reset, even locally.

### Admin provisioning

The demo seed never creates an admin. Provision the first admin with your own strong password (`ADMIN_PASSWORD`, >= 12 chars) via `npm run seed:admin`; see [database.md](./database.md#first-admin-provisioning) and [configuration.md](./configuration.md).

## Commands

```bash
npm run seed:demo -- --reset   # optional; requires DEMO_SEED_CONFIRM=RESET_DEMO_DATA for local DB
npm run seed:demo              # idempotent create/update
```

## Tests

`tests/demo-seed.test.mjs` verifies production refusal, reset confirmation/local-host guard, production-looking names/hosts, fictional/Core-only seed content, and absence of Auth user creation or admin passwords.
