# Timezone (Issue #6) and currency-aware money (Issue #7)

## Timezone

- Every branch stores a validated IANA timezone in `Branch.timezone`
  (for example `Asia/Jakarta`, `America/Bogota`, `America/New_York`).
- Validation requires a real IANA identifier accepted by `Intl` and rejects
  fixed-offset strings such as `+07:00`. Values are canonicalized before
  storage (`asia/jakarta` becomes `Asia/Jakarta`).
- Existing branches receive the migration default `Asia/Jakarta`, preserving
  the previous Bandung/UTC+7 behavior without hardcoding it in the app.
- Timestamps remain absolute UTC instants (`timestamptz` in PostgreSQL or ISO
  strings over the API). Conversion to local dates, weekdays, opening hours,
  slot labels, reports, receipts, and notifications uses the relevant branch
  timezone. Admin reports use the selected branch timezone, or
  `Asia/Jakarta` when aggregating all branches.
- Day boundaries are computed from local midnight to the next local midnight
  (`getDayBounds`). DST transition days therefore have 23 or 25 hours instead
  of an assumed 24 hours.

### Local wall-clock time behavior

When resolving a branch-local date and time to a UTC instant:

- **Ambiguous local time** (for example `2026-11-01 01:30` in
  `America/New_York`, which occurs twice when clocks fall back): resolves
  deterministically to the **earlier** occurrence (the pre-transition offset,
  `2026-11-01T05:30:00Z`). Booking creation also rejects a request whose UTC
  instant is the later occurrence rather than silently normalizing it.
- **Nonexistent local time** (for example `2026-03-08 02:30` in
  `America/New_York`, skipped when clocks spring forward): rejected with a
  validation error on booking creation and skipped during availability slot
  generation. No appointment can be stored at a wall-clock time that does not
  exist.

The shared helpers live in `lib/timezone.ts` and back availability generation,
booking creation, the booking UI, admin dashboard/bookings/reports, receipts,
and public structured data.

## Currency-aware money

- `SiteSetting.currency` stores a validated ISO 4217 code (app/seed default
  `IDR`) and `SiteSetting.locale` stores a validated BCP 47 locale (app/seed
  default `en-US`; legacy `id-ID` values remain valid, and the applied
  migration's database default was `id-ID`).
- Money columns are currency-neutral and store safe integer **minor units**:
  - `Service.priceMinor`
  - `BookingItem.unitPriceMinorSnapshot`
  - `Transaction.totalAmountMinor`
  - `TransactionItem.unitPriceMinorSnapshot`
  - `Payment.amountMinor`
- Currency snapshots are stored alongside monetary records
  (`Booking.currency`, `Transaction.currency`, `Payment.currency`) so
  historical amounts keep their original currency if the business setting
  changes later.
- Minor-unit precision comes from `Intl` for the configured currency: `IDR`
  and `JPY` have 0 decimals, `USD` has 2, `KWD`/`BHD` have 3, and `CLF` has 4.
- All arithmetic (`addMoney`, `sumMoney`, `subtractMoney`, `multiplyMoney`)
  uses `BigInt` over integer minor units and rejects fractional, non-finite,
  or unsafe values. Formatting (`formatMoney`) injects exact integer fraction
  digits from `Intl.NumberFormat.formatToParts`, so no floating-point money
  arithmetic is used. Parsing major decimal input uses exact string/BigInt
  conversion and rejects excess fractional precision.

### Migration preservation

Migration `20261216T1227_add_timezone_and_currency`:

- renames each legacy Rupiah column in place (`ALTER TABLE ... RENAME COLUMN`)
  without updating, casting, dropping, or recreating data, so existing
  integer Rupiah values are preserved exactly;
- adds currency columns defaulting to `IDR`, `SiteSetting.locale` defaulting
  to `id-ID` at the database level (a later app/seed default is `en-US`), and
  `Branch.timezone` defaulting to `Asia/Jakarta`.

Because `IDR` has zero minor-unit decimals, legacy integer Rupiah amounts are
already exact IDR minor units; no numeric conversion is required.

## Verification

- `npm run test:timezone` covers Jakarta (`Asia/Jakarta`), UTC-5
  (`America/Bogota`), and DST transitions (`America/New_York`), including
  23/25-hour days, ambiguous times, and nonexistent times.
- `npm run test:money` covers ISO/locale validation, 0/2/3/4-decimal
  precision, exact arithmetic, parsing, and formatting.
- `npm run test:migration-idr` verifies the migration renames columns in
  place, adds the expected defaults, removes legacy field names from the
  emitted contract, and preserves IDR semantics.
