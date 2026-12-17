# Booking Lifecycle, Holds and Expiry (Issue #8)

The booking state machine lives in `lib/services/booking-lifecycle.ts` (pure) and is enforced by `lib/services/booking.service.ts`. API handlers call domain service functions; they never compare or write booking status strings directly.

## Transition matrix

`BOOKING_TRANSITIONS` is the single source of truth. `assertBookingTransition(from, to, actor)` rejects any transition not listed.

| From | To | Allowed actors | Trigger / effects |
| --- | --- | --- | --- |
| `PENDING_PAYMENT` | `AWAITING_CONFIRMATION` | `CUSTOMER`, `GUEST` | Payment proof uploaded for a bank-transfer/QRIS option. Transaction created (if missing) in `PENDING`; `Payment` created as `PROOF_SUBMITTED` with a `PENDING -> PROOF_SUBMITTED` event. |
| `PENDING_PAYMENT` | `CONFIRMED` | `SYSTEM`, `CUSTOMER`, `GUEST` | Cash selected: `holdExpiresAt` cleared, `Payment` recorded as `PENDING` (paid at branch); Admin may also confirm via the Admin transition path when verifiable proof exists. |
| `PENDING_PAYMENT` | `CANCELLED` | `SYSTEM`, `ADMIN` | Hold expiry (lazy, on next access to the expired booking) or Admin cancellation. Transaction `VOIDED`; unverified payments `REJECTED`. |
| `AWAITING_CONFIRMATION` | `CONFIRMED` | `ADMIN` | Proof verified. Transaction -> `PAID`; `PROOF_SUBMITTED`/`PENDING` payments -> `VERIFIED` with status events. |
| `AWAITING_CONFIRMATION` | `REJECTED` | `ADMIN` | Proof rejected. Transaction -> `VOIDED`; unverified payments -> `REJECTED`. |
| `CONFIRMED` | `COMPLETED` | `ADMIN` | Service completed. Transaction -> `PAID`; `PENDING`/`PROOF_SUBMITTED` payments -> `VERIFIED` (cash settled at completion). |
| `CONFIRMED` | `CANCELLED` | `ADMIN` | Confirmed booking cancelled. `PAID` transaction -> `REFUNDED` (refund is a manual/offline action); unverified payments -> `REJECTED`. |
| `REJECTED`, `COMPLETED`, `CANCELLED` | — | — | Terminal states; no further transition is allowed. |

Other transitions (for example `PENDING_PAYMENT -> COMPLETED`, `AWAITING_CONFIRMATION -> CANCELLED`, re-opening terminal states) are rejected with `422 UNPROCESSABLE` (or `400` for invalid input).

The lifecycle matrix retains the `CUSTOMER` actor for stored/legacy records, but the Basic public booking flow is guest-only and uses the `GUEST` actor; customer/member login and account routes are removed.

## Atomicity and history

- Every status change is conditional: the update uses `where({ id, status: currentStatus })` with `updateAndCount`; if the row changed concurrently the update count is not `1` and the service throws `409 CONFLICT`.
- `BookingStatusEvent` is written inside the **same `db.transaction`** as the booking update. If either write fails, both roll back.
- Admin transitions record `actorProfileId` and optional `note`; guest/system transitions leave the actor empty. `note` must be max 500 characters and schemas are `.strict()` (unknown fields rejected).
- Transaction/payment side effects happen in the same transaction as the booking status write and its history event.

## Holds and lazy expiry

- New bookings are created as `PENDING_PAYMENT` with `holdExpiresAt = now + BookingPolicy.softLockMinutes` (default 15 minutes).
- Hold expiry is **lazy**: acquisition and availability treat a `PENDING_PAYMENT` hold with `holdExpiresAt <= now` as non-blocking immediately, without waiting for cleanup. `isBookingHoldExpired` encodes this rule.
- On a subsequent mutation of an expired hold (proof upload, cash selection, expiry-aware transition), the service atomically writes `CANCELLED` plus a history event with note `Soft lock expired automatically` and rejects the request (`422`/`409`).
- Expired `PENDING_PAYMENT` bookings stop blocking availability even before the `CANCELLED` row is written; see [booking-interval-rule.md](./booking-interval-rule.md) and [booking-concurrency.md](./booking-concurrency.md).
- Cancellation/rejection/expiry/completion effects on `Transaction`/`Payment` are summarized in the matrix above and implemented by `getBookingEffectTargets` and `resolveCancellationTransactionStatus`.

## Idempotency / retries

- Repeated proof submission or cash confirmation after the first success is rejected because the booking is no longer `PENDING_PAYMENT`; the payment/transaction creation is inside the same transaction as the guarded status update, so duplicate payment records cannot be created by retries.
- Proof uploads that fail after writing a storage object trigger removal of the uploaded object in the route; the booking/payment write itself is atomic.
- Payment proof upload also uses rate limiting (`10/min` per client identifier) and same-origin enforcement. See [payments.md](./payments.md) and [upload-policy.md](./upload-policy.md).
- Duplicate Admin status requests to the same target status are rejected as `409`/`422` (or are a no-op for idempotent payment verification where the status is already terminal).
- Ordering of notifications: status changes commit first, then `notifyBookingEvent`/`notifyBookingStatusChange` runs failure-isolated, with a unique delivery idempotency key so retried notifications do not duplicate sends. See [notifications.md](./notifications.md).

## Guest access and ownership

- Public bookings are guest-only. Guest booking access uses an HMAC-signed token bound to `bookingId` and `holdExpiresAt`, returned at booking creation and sent as the `X-Booking-Access-Token` header.
- Customer/member login, registration, account pages, and `/api/customer/*` routes are removed; there is no customer session ownership path on public booking endpoints.
- Admin listing/detail/status endpoints require `requireAdmin(request)`; invalid or cross-booking guest tokens are denied. See [security-checklist.md](./security-checklist.md).

## Tests

- `tests/booking-lifecycle.test.mjs` — transition matrix, actors, invalid transitions, hold expiry boundaries, cancellation/refund effect mapping.
- `tests/booking-lifecycle.integration.test.mjs` — PostgreSQL integration (skips without `TEST_DATABASE_URL`) for atomic history, proof -> awaiting -> confirmed/rejected, expiry, and guest access guards.
- `tests/booking-buffer.test.mjs` — interval/hold blocking semantics.
- Run with `npm run test:unit` and `npm run test:integration` (see [testing.md](./testing.md)).
