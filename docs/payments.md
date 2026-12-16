# Manual Payments and Transactions (Issue #9)

Basic uses a provider-neutral manual payment boundary. **No external payment gateway (Stripe, PayPal, Midtrans, Xendit, etc.) is implemented or advertised.** All manual payment destination details and labels are configured by the buyer through Payment Options in the Admin Dashboard.

## Supported manual methods

`PaymentOption` rows configure one of three method families (`PaymentMethod` enum):

| Method | Proof required | Destination fields | Baseline behavior |
| --- | --- | --- | --- |
| `CASH` | No | None | Customer/guest selects cash at booking time; booking becomes `CONFIRMED` and `holdExpiresAt` is cleared. A `Payment` starts `PENDING`, paid at the branch, and settles to `VERIFIED` when the Admin completes the booking. |
| `BANK_TRANSFER` | Yes | `bankName`, `accountNumber`, `accountHolder`, optional instructions | Customer/guest uploads payment proof. Booking moves to `AWAITING_CONFIRMATION`; `Payment` is `PROOF_SUBMITTED`. Admin verifies or rejects. |
| `QRIS` | Yes | Uploaded QR image (private bucket), optional instructions | Same proof flow as bank transfer; the QR image is shown to the customer via a short-lived signed URL returned only by public payment-option APIs. |

Any number of active `PaymentOption` rows can be created per method. `label` is a configurable display name; inactive options cannot be chosen. Bank transfer and QRIS options must be complete (bank details / image) before use. The UI copy and public API expose the configured options—not a hardcoded "QRIS only" method.

## State machines

Defined and enforced in `lib/services/payment-lifecycle.ts`:

### Payment statuses

```
PENDING -> PROOF_SUBMITTED      (proof uploaded for a pending payment)
PENDING -> VERIFIED             (cash/offline settlement at completion)
PENDING -> REJECTED             (manual rejection)
PROOF_SUBMITTED -> VERIFIED
PROOF_SUBMITTED -> REJECTED
VERIFIED, REJECTED              (terminal)
```

### Transaction statuses

```
PENDING -> PARTIALLY_PAID -> PAID
PENDING/PARTIALLY_PAID -> PAID
PENDING/PARTIALLY_PAID -> VOIDED
PAID/PARTIALLY_PAID -> REFUNDED  (manual/offline refund)
VOIDED, REFUNDED                 (terminal)
```

Rules:

- Payment and transaction transitions are validated with `assertPaymentTransition`/`assertTransactionTransition`; invalid transitions return `422 UNPROCESSABLE`.
- A `PaymentStatusEvent` row records each payment status change (from/to status, optional note/actor).
- A payment amount must be a safe non-negative integer in minor units and must exactly match the parent transaction's `totalAmountMinor` and `currency` (`assertPaymentMatchesTransaction`). Mismatches are rejected as `422`.
- Currency and amount snapshots are stored on `Booking`, `Transaction`, and `Payment`, so historical amounts retain their original currency if Site Settings change later.
- Partial payment is represented by the schema/lifecycle (`PARTIALLY_PAID`) for future/manual reconciliation; the current manual booking flows create a single full-amount payment. No automatic partial-payment UI or gateway scheduling is shipped.

## Idempotency and duplicate submissions

- Booking status transitions are guarded conditionally (`where status = currentStatus` + `updateAndCount`), and payment/transaction creation is in the same transaction. Repeating a proof upload or cash confirmation after success is rejected because the booking is no longer `PENDING_PAYMENT`; no duplicate payment/transaction+effects are created.
- Admin status changes are likewise guarded and reject stale/duplicate transitions with `409`/`422`; verification/rejection of an already terminal payment is not applied again.
- Notification delivery is idempotent separately (see [notifications.md](./notifications.md)).

## Provider adapter boundary

`lib/payments/provider.ts` defines `PaymentProviderAdapter` and the built-in `manualPaymentProvider` (`id: 'manual'`, `supportsExternalCallbacks: false`).

- `supportsMethod`, `requiresProof`, and `destinationKind` centralize manual-method rules so routes and services do not branch on method-specific destinations.
- A future gateway must implement the adapter and keep credentials server-side. Until such an adapter is implemented and tested, none is claimed in docs, UI, or APIs.
- Secrets/credentials are never read from browser-visible (`NEXT_PUBLIC_*`) variables except public Supabase URL/publishable key; provider secrets are server env only.

## API touchpoints

- `GET /api/public/payment-options` — active configured options with signed QR URL (when applicable).
- `POST /api/public/bookings` — creates a `PENDING_PAYMENT` booking.
- `POST /api/public/bookings/[id]/cash-payment` — body `{ paymentOptionId }`; requires same-origin, rate limit, and customer-owner or guest-token access; confirms cash booking.
- `POST /api/public/bookings/[id]/payment-proof` — multipart `proof` + `paymentOptionId`; requires same-origin, rate limit, customer-owner or guest-token access, valid unexpired `PENDING_PAYMENT` booking, allowed image type/signature/size, private storage upload and cleanup on failure.
- `GET /api/admin/bookings/[id]/payment-proof` — Admin-only; returns a 60-second signed URL for the latest proof object.
- `PATCH /api/admin/bookings/[id]` — Admin-only status transitions with transaction/payment effects; see [booking-lifecycle.md](./booking-lifecycle.md).

## Tests

- `tests/payment-lifecycle.test.mjs` — payment/transaction transition matrices, amount/currency cross-check, unsafe amount rejection.
- `tests/booking-lifecycle.test.mjs` — booking-side payment/transaction effects.
- `tests/payment-proof.test.mjs` — shared upload rules, MIME/signature validation.
- `tests/security.test.mjs` — authorization/origin/rate-limit checks.
- Integration coverage in `tests/booking-lifecycle.integration.test.mjs` (requires isolated PostgreSQL; verified locally on PostgreSQL 15.17 on 2026-12-16: manual proof transitions, cash confirmation/completion, reject/cancel/refund and duplicate-payment guards).

See [api.md](./api.md), [upload-policy.md](./upload-policy.md), and [booking-lifecycle.md](./booking-lifecycle.md).
