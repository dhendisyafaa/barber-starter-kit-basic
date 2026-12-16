# Booking Concurrency Guard

This document implements [Issue #5](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/5): two simultaneous requests must not reserve overlapping intervals for the same barber.

## Selected strategy: serialized transaction via row lock

`createBooking` in `lib/services/booking.service.ts` runs the conflict re-check and the booking insert inside one PostgreSQL transaction. Before re-checking, the transaction acquires a row-level lock on the barber:

```sql
SELECT "id" FROM "public"."Barber" WHERE "id" = $1 FOR NO KEY UPDATE
```

Why this shape:

- **Database-enforced.** The lock is held by PostgreSQL until the transaction commits or rolls back; UI disabling, client-side checks, or the preflight availability request are not relied on for correctness.
- **Per barber.** Concurrent requests for the same barber serialize; requests for other barbers do not contend. Non-overlapping requests for the same barber still both succeed (they briefly serialize).
- **No migration required.** No table, column, index, or constraint is added, so there is no schema migration to apply or roll back.
- **Works with expiring holds.** A PostgreSQL exclusion constraint on a time range would need active statuses in a partial-index predicate, but `now()` is not immutable and cannot appear there. `PENDING_PAYMENT` holds expire lazily by timestamp, so an exclusion constraint cannot express them. The serialized transaction checks the exact same active-hold predicate used by availability.

### Isolation model

Prisma 8 transactions run at PostgreSQL's default `READ COMMITTED`. The sequence is:

1. Transaction A acquires `FOR NO KEY UPDATE` on the barber row.
2. Transaction B tries to acquire the same lock and waits.
3. A re-checks conflicts (using the shared buffer interval rule from [booking-interval-rule.md](./booking-interval-rule.md)), inserts the booking, and commits; the lock is released.
4. B acquires the lock. Its conflict query is a new statement under `READ COMMITTED`, so it sees A's committed booking and throws `AppError('CONFLICT', ..., 409)`.

`FOR NO KEY UPDATE` is used instead of `FOR UPDATE` so foreign-key checks from unrelated inserts that reference the barber (`FOR KEY SHARE`) are not blocked and cannot deadlock with booking creation.

### Blocking rules

A booking blocks the barber's calendar when:

- its blocked interval `[startsAt, endsAt + bufferMinutesSnapshot)` overlaps the candidate interval, and
- its status is `AWAITING_CONFIRMATION` or `CONFIRMED`, or it is `PENDING_PAYMENT` with `holdExpiresAt` in the future.

`PENDING_PAYMENT` bookings with an expired or missing `holdExpiresAt` do not block. `REJECTED`, `COMPLETED`, and `CANCELLED` bookings never block. Each existing booking uses its persisted buffer snapshot; the candidate uses the current policy buffer.

### Domain-level conflict response

- Losers inside the transaction throw `AppError` with code `CONFLICT` and HTTP status `409` (`lib/api/errors.ts`), returned through the existing `handleError` response mapper.
- PostgreSQL concurrency errors `40001` (serialization failure), `40P01` (deadlock detected), and `23505` (unique violation, defensive) thrown by the transaction are mapped to the same `CONFLICT` response. Existing `AppError` instances are passed through unchanged.

## Migration and rollback considerations

- **Migration impact:** none. The guard uses existing rows, an existing index (`Barber` primary key), and transaction-scoped locks.
- **Rollback:** revert the code change. No schema or data rollback is required. Removing the lock restores the previous read-then-write behavior and its race condition.
- **Deployment:** all application instances must run the updated `createBooking`. Any future code path that creates active bookings for a barber must acquire the same barber row lock (`forNoKeyUpdate`) inside its transaction before inserting; otherwise it bypasses the serialization guarantee. If new concurrency-sensitive operations are added, consider sharing a single helper for the lock + conflict check.
- **Cross-barber concurrency:** the lock key is the barber row, so throughput scales with the number of barbers. A hot single barber serializes booking creation requests for that barber only.

## Tests

- Unit tests for the shared interval/active-hold semantics: `npm run test:booking-buffer`.
- PostgreSQL integration/race test: `tests/booking-concurrency.integration.test.mjs`.
  - Requires an isolated migrated database and `TEST_DATABASE_URL`. It intentionally does not fall back to `DATABASE_URL`.
  - Skips when `TEST_DATABASE_URL` is unset.
  - Covers: 6 concurrent overlapping requests produce at most one active booking, concurrent buffer-overlap requests cannot both succeed, non-overlapping concurrent requests both succeed, and an expired `PENDING_PAYMENT` hold does not block a new booking (uses a disjoint 08:00 slot to avoid colliding with other test slots).
  - Uses `tests/support/ts-alias-loader.mjs` to import the real TypeScript service modules under Node.
  - Verified locally on PostgreSQL 15.17 (2026-12-16): full serial integration suite 9/9 passed twice with fixtures cleaned. Also verified in GitHub Actions CI on PostgreSQL 18 (run 49849378047): 9/9 passed.
