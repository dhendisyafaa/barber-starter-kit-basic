# Booking Blocked-Interval Rule

This rule implements [Issue #4](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/4) and is the single source of truth for booking overlap semantics.

## Rule: buffer after each service

A booking's calendar-blocked interval is:

```
[startsAt, endsAt + bufferMinutesSnapshot)
```

- `startsAt` and `endsAt` remain the customer-visible service interval. The service duration is stored and displayed unchanged.
- The buffer is applied **after** the service (clean-up / turnaround), never before it.
- `bufferMinutesSnapshot` is persisted on the `Booking` row at creation time from the current `BookingPolicy.bufferMinutes`. Later policy changes do not rewrite existing bookings; each booking is evaluated with its own snapshot.
- New bookings reserve the current policy buffer, and the slot generator uses that same buffer for the candidate booking.
- Intervals are half-open: `[09:00, 09:45)` and `[09:45, 10:15)` are adjacent and do **not** overlap. A booking ending at 09:30 with a 15-minute buffer therefore blocks a new booking starting at 09:30, but allows one starting at 09:45.
- `bufferMinutesSnapshot` is normalized to an integer in `[0, MAX_BUFFER_MINUTES]` (`MAX_BUFFER_MINUTES = 240`). The upper bound also bounds the timestamp lookback window used by availability and conflict queries, so the database query never misses a buffered interval.

## Where the rule is applied

| Path | Usage |
| --- | --- |
| `lib/services/booking-intervals.ts` | Shared pure functions: `getBlockedInterval`, `getBookingBlockedInterval`, `hasActiveBlockingOverlap`, `isBookingActiveHold`. |
| `lib/services/availability.service.ts` | Loads the current policy buffer (or the caller-supplied buffer) and removes slots whose blocked interval `[slotStart, slotEnd + buffer)` overlaps any active booking's blocked interval. Bookings are queried with a widened window (`dayStart - MAX_BUFFER`, `dayEnd + MAX_BUFFER`) so buffered bookings from adjacent periods are not missed. |
| `lib/services/booking.service.ts` — pre-check | `checkBarberConflict` compares the candidate blocked interval with active bookings using their snapshots. |
| `lib/services/booking.service.ts` — transaction guard | The same `checkBarberConflict` runs inside the creation transaction with `client: tx`, so pre-check, slot generation, and persistence agree. |
| `app/api/admin/reports/barbers/route.ts` | Barber occupancy (`IN_SERVICE` and current booking) uses the blocked interval. Service duration, elapsed time, progress, and `estimatedFinish` remain based on `[startsAt, endsAt)`. |

A booking is active for overlap purposes when its status is `AWAITING_CONFIRMATION` or `CONFIRMED`, or it is `PENDING_PAYMENT` with `holdExpiresAt` in the future. `REJECTED`, `COMPLETED`, and `CANCELLED` bookings never block; expired `PENDING_PAYMENT` holds stop blocking without needing a status update.

## Explicit boundaries

- Barber breaks and `BarberTimeOff` periods are still checked against the service interval `[slotStart, slotEnd)`, not the buffer. A booking's clean-up buffer may overlap the start of a break or run past closing time.
- Slot availability still requires the service itself (`slotStart + durationMinutes`) to fit inside the branch/barber schedule and the generated slot to start in the future.
- Summary and service reports count bookings by `startsAt` and do not model occupancy intervals, so they are unaffected.
- `bufferMinutesSnapshot` already existed in the schema; no new migration is required.

## Tests

- Unit tests: `npm run test:booking-buffer` (`tests/booking-buffer.test.mjs`) cover zero/non-zero buffer, half-open adjacency, candidate buffer blocking a following booking, snapshot stability after policy changes, active/expired holds, and the clamp bound.
- PostgreSQL integration tests for the same boundaries live in `tests/booking-concurrency.integration.test.mjs` (`npm run test:integration`, serial `--test-concurrency=1`), verified 9/9 locally on PostgreSQL 15.17 and in GitHub Actions CI on PostgreSQL 18 (run 49849378047). They require an isolated migrated database with `TEST_DATABASE_URL` set.
