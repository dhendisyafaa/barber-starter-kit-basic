# Transactional Notifications (Issue #17)

Basic ships a provider-neutral notification service. Booking/payment code emits domain events; an adapter decides delivery. Local/test mode sends nothing by default.

## Event-to-notification matrix

Defined in `lib/notifications/templates.ts` (`NOTIFICATION_EVENT_MATRIX`, `NOTIFICATION_EVENTS`).

| Event | Recipients | Trigger in app | Customer email required |
| --- | --- | --- | --- |
| `booking_created` | customer, admin | `POST /api/public/bookings` after booking created (also for guest if guest has no email -> skipped) | Yes for customer recipient |
| `payment_proof_received` | admin | `POST /api/public/bookings/[id]/payment-proof` after proof uploaded | Admin email configured (`NOTIFICATION_ADMIN_EMAIL` or Site Settings `contactEmail`) |
| `booking_confirmed` | customer | Cash payment success; Admin transition to `CONFIRMED` | Yes |
| `booking_rejected` | customer | Admin transition `AWAITING_CONFIRMATION -> REJECTED` | Yes |
| `booking_cancelled` | customer | Admin transition to `CANCELLED` | Yes |
| `booking_completed` | customer | Admin transition `CONFIRMED -> COMPLETED` | Yes |
| `payment_verified` | customer | Admin transition to `CONFIRMED`/`COMPLETED` (paired with booking events) | Yes |
| `payment_rejected` | customer | Admin transition to `REJECTED` (paired with booking rejection) | Yes |
| `hold_expired` | customer | Lazy expiry detected on cash-confirm/proof-upload request | Yes |

Public bookings are guest-only and have no `Customer` account/email record, so customer-recipient events resolve to no recipient; the dispatcher returns `no_recipient` without claiming/sending. Admin notifications are sent only when an admin email is configured (`NOTIFICATION_ADMIN_EMAIL` or Site Settings `contactEmail`).

## Templates and wording

- Plain-text universal English templates are in `lib/notifications/templates.ts` (`SUBJECTS`, `renderNotificationTemplate`). Buyers can edit subject/body copy there; placeholders include business name, status label, branch, barber, booking time formatted in the **branch IANA timezone**, services, total formatted in the configured **currency/locale**, and a booking link.
- Template data is built server-side from the committed booking/transaction/site settings snapshot in `lib/notifications/service.ts`; message rendering is deterministic and pure (unit-testable without DB).

## Configuration (server-only)

| Variable | Values / default | Behavior |
| --- | --- | --- |
| `NOTIFICATION_EMAIL_PROVIDER` | `noop` (default) or `webhook` | `noop` returns `skipped` and makes no network call (safe local/test default). Any other value throws at dispatch time (failure-isolated, logged, does not break booking). |
| `NOTIFICATION_FROM_EMAIL` | default `NOTIFICATION_ADMIN_EMAIL` or `no-reply@example.invalid` | From address sent to adapter |
| `NOTIFICATION_ADMIN_EMAIL` | optional | Admin recipient override; falls back to Site Settings `contactEmail` |
| `NOTIFICATION_EMAIL_WEBHOOK_URL` | required for `webhook` | HTTPS URL (plain HTTP allowed only for `localhost`/`127.0.0.1`); invalid URL/protocol fails closed |
| `NOTIFICATION_EMAIL_WEBHOOK_TOKEN` | optional | Sent as `Authorization: Bearer <token>`; never logged |

The `webhook` adapter POSTs JSON `{ to, from, subject, text, idempotencyKey }` with a 10-second timeout to the configured URL, so a buyer can point it at their own email provider bridge (or swap the adapter in `lib/notifications/config.ts` for a provider SDK). No third-party email provider is hardcoded or required. Credentials are read only from server environment variables (never `NEXT_PUBLIC_*`).

## Idempotency and failure isolation

- `NotificationDelivery` table (new offline migration `20261216T1405_add_notification_deliveries`) stores `idempotencyKey` as a **unique** column plus event/booking/recipient/provider/status (`PENDING`, `SENT`, `SKIPPED`, `FAILED`)/attempts/lastError/timestamps.
- Idempotency key = `event:bookingId:paymentId-or-booking:recipientKind:normalizedRecipient`. A retried/duplicate event attempts `claim()`; a unique violation means another dispatch already claimed it and the duplicate returns `duplicate` without sending again.
- Dispatch order: claim -> render -> adapter.send -> `markSent`/`markSkipped`; adapter failure marks `FAILED` with a sanitized error and returns `failed`. Store errors on claim return `failed` without throwing. Missing recipient skips everything.
- `notifyBookingEvent` and `notifyBookingStatusChange` are wrapped in `try/catch` and log sanitized errors; notification failures **never** roll back or corrupt committed booking/payment transactions. Dispatch happens after the domain transaction commits.
- Sanitizer (`sanitizeNotificationError`) redacts `authorization=...`, `password/secret/token/api_key=...`, credentials embedded in URLs, and truncates to 300 chars.

## Tests

`tests/notifications.test.mjs` (included in `npm run test:unit`) covers:

- Event matrix completeness and recipient matrix resolution (including missing emails).
- Deterministic template rendering for every event.
- Idempotency key normalization and duplicate dispatch not sending twice.
- Adapter failure and store claim failure being captured/isolated.
- Noop default makes no external request; webhook adapter posts payload/bearer token and does not leak token in errors.
- Invalid provider config fails closed; HTTPS requirement; error sanitizer redaction.

Live local verification (2026-12-16, local PostgreSQL 15.17 via `next start`):

- Default `noop`: creating a guest booking recorded `NotificationDelivery` rows with `provider=noop`, `status=SKIPPED`, `attempts=1`, `sentAt=null` and no network call.
- Temporary localhost webhook endpoint: first POST included a valid `Authorization: Bearer ...` header, `to/from/subject` and `idempotencyKey`; HTTP 200 recorded `status=SENT` with `sentAt`. Returning HTTP 500 on the next booking recorded `status=FAILED` with sanitized `NotificationWebhook failed with status 500`, while the booking still returned 201 and persisted (failure isolation).
- No external email provider was used. Real provider delivery and production webhook HTTPS endpoints remain unverified; configure and smoke-test with a buyer-owned provider endpoint in an isolated environment before production.
