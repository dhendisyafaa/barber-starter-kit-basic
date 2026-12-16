# API Reference (Implemented Routes Only)

This reference lists only API routes that exist in this repository. Basic is a server-rendered Next.js application: mutations are performed through same-origin `fetch` calls from the app UI. Requests must include a same-origin `Origin` header for all state-changing routes.

No Premium endpoints exist (`/api/public/haircut-models`, `/api/customer/membership`, `/api/admin/memberships*`, `/api/admin/career*`, etc. return `404`). No external payment gateway endpoints exist.

## Conventions

### Response envelope

Successful responses:

```json
{ "data": "<payload>", "meta": { "page": 1, "limit": 20, "total": 42 } }
```

Paginated endpoints include `meta` (`page` default `1`, `limit` default `20`, max `100`); `POST` creation returns HTTP `201`; deletes return `204 No Content`.

Error responses:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Pesan kesalahan", "details": [] } }
```

| HTTP | Code | Meaning |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Zod/input/UUID/query/date validation failure, or malformed JSON |
| 401 | `UNAUTHORIZED` | Missing/invalid Supabase session |
| 403 | `FORBIDDEN` | Authenticated but not allowed (cross-origin/not admin/wrong customer/guest token invalid) |
| 404 | `NOT_FOUND` | Resource missing |
| 409 | `CONFLICT` | Duplicate slug, booking slot conflict, concurrent transition/state conflict |
| 413 | `PAYLOAD_TOO_LARGE` | JSON or multipart body above limit |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Wrong content type (e.g. non-multipart upload or unsupported file type) |
| 422 | `UNPROCESSABLE` | Semantically invalid transition, expired hold, size/type rule inside parsed body |
| 429 | `RATE_LIMITED` | Best-effort rate limit hit; includes `Retry-After` seconds |
| 500 | `INTERNAL_ERROR` | Unexpected server error; generic message only (details are logged sanitized) |

All API responses include `Cache-Control: private, no-store, max-age=0` and `X-Content-Type-Options: nosniff`. Unknown JSON fields are rejected (strict Zod schemas). Default JSON body limit is 64 KB (`POST /api/public/bookings` uses 16 KB); multipart upload requests are limited to 5 MB + 64 KB.

### Authentication and authorization

| Access level | Mechanism |
| --- | --- |
| Public | No session required. Mutating public routes require same-origin. |
| Guest booking owner | `X-Booking-Access-Token` header carrying the HMAC-signed token returned once by `POST /api/public/bookings` for guest bookings (bound to booking id and `holdExpiresAt`). |
| Customer | Supabase session whose `Profile.role = CUSTOMER` and own `Customer` row; customer routes scope to the session's own `customerId`. |
| Admin | Supabase session whose `Profile.role = ADMIN`; every `/api/admin/*` handler calls `requireAdmin(request)` (also enforces same-origin on mutating methods). Admin pages redirect non-admins to `/admin/login`. |

Rate limits are in-process best-effort (see [security-checklist.md](./security-checklist.md)); production multi-instance deployments should also enforce limits at the edge.

---

## Public API

### `GET /api/public/branches`

Returns active branches with their schedules. No parameters.

### `GET /api/public/services`

Returns active services. Without `page`/`limit` returns the full array `data`. With `page` or `limit` query params returns a paginated response using `meta`.

### `GET /api/public/barbers?branchId=<uuid>`

Returns active barbers with branch summary, schedules, and signed photo URL (when a photo exists). `branchId` optional; invalid UUID → `400`.

### `GET /api/public/payment-options`

Returns active configured manual payment options sorted by `sortOrder`: `id`, `method` (`CASH`/`BANK_TRANSFER`/`QRIS`), `label`, `bankName`, `accountNumber`, `accountHolder`, `instructions`, `qrImageUrl` (short-lived signed URL for QRIS options; QRIS options without an image are omitted).

### `GET /api/public/site-settings`

Returns current public site settings (branding, contact/social links, currency, locale, timezone-neutral logo URL when configured). No credentials are returned.

### `GET /api/public/availability?branchId=<uuid>&barberId=<uuid>&date=YYYY-MM-DD&durationMinutes=<int>`

Returns available slots for a branch/barber on a local calendar date in the branch's IANA timezone:

```json
{ "data": { "date": "2026-12-20", "slots": [{ "startsAt": "2026-12-20T02:00:00.000Z" }] } }
```

- `date`: required `YYYY-MM-DD`; `durationMinutes`: integer `1..600`.
- Slot generation respects branch/barber schedules, time off, service duration, buffer-after-service intervals, and non-expired active holds; expired `PENDING_PAYMENT` holds do not block. Slot times are returned as UTC instants.
- Rate limit: 120 requests/minute per client identifier (`429`).

### `POST /api/public/bookings`

Same-origin required. Rate limit: 20 requests/minute. JSON body limit 16 KB. Optional authenticated session attaches the customer's own `Customer` record.

Body (`createBookingSchema`, strict):

```json
{
  "branchId": "<uuid>",
  "barberId": "<uuid>",
  "serviceIds": ["<uuid>"],
  "startsAt": "2026-12-20T02:00:00.000Z",
  "note": "opsional",
  "guestName": "Wajib untuk guest",
  "guestPhone": "Wajib untuk guest"
}
```

- All selected services must be active; `barberId` must belong to the branch; `startsAt` must be an available slot for the duration (sum of service durations).
- Creates `Booking` as `PENDING_PAYMENT` with `holdExpiresAt = now + BookingPolicy.softLockMinutes` and `bufferMinutesSnapshot` from the current policy; snapshots service names/prices/durations/currency. Concurrent overlapping requests for the same barber are serialized and the loser receives `409 CONFLICT`.
- Response `201`:

```json
{
  "data": {
    "id": "<uuid>",
    "status": "PENDING_PAYMENT",
    "holdExpiresAt": "2026-12-20T02:15:00.000Z",
    "startsAt": "...",
    "endsAt": "...",
    "branchId": "...",
    "barberId": "...",
    "currency": "IDR",
    "items": [],
    "guestAccessToken": "only-present-for-guest-bookings"
  }
}
```

`guestAccessToken` is returned only when the request had no authenticated customer; store it to submit cash/proof for the booking (send as `X-Booking-Access-Token`). Guests must supply `guestName` and `guestPhone` (`400`/`422` otherwise).

### `POST /api/public/bookings/[id]/cash-payment`

Same-origin required. Rate limit: 10/minute. Access: booking's customer session owner, or valid `X-Booking-Access-Token` guest token; otherwise `403`.

Body (strict): `{ "paymentOptionId": "<uuid>" }` (must be an active `CASH` option).

Effect: unconditionally transitions `PENDING_PAYMENT -> CONFIRMED` (guarded, atomic), clears hold, records a `Payment` in `PENDING` (paid at branch) and a transaction in `PENDING` as needed. Expired hold requests fail (`422`) and lazily cancel the booking; repeated requests after success fail (`422`/`409`) without duplicating payment records.

Response: `{ "data": { "bookingId": "<uuid>", "bookingStatus": "CONFIRMED", "paymentId": "<uuid>" } }`.

### `POST /api/public/bookings/[id]/payment-proof`

Same-origin required. Rate limit: 10/minute. Access: customer owner or valid guest token; booking must be `PENDING_PAYMENT` and hold unexpired (`422` otherwise). Content type must be `multipart/form-data` with boundary; explicit `Content-Length` required; total request limit 5 MB + 64 KB.

Multipart fields:

| Field | Type | Rules |
| --- | --- | --- |
| `proof` | file | Required. JPEG/PNG/WebP (`image/jpeg`, `image/png`, `image/webp`), non-empty, ≤ 5 MB, extension matches MIME, magic bytes match MIME. |
| `paymentOptionId` | string | Required UUID of an active `BANK_TRANSFER` or `QRIS` option. |

Effect: uploads object to private `payment-proofs` bucket (`<bookingId>/<uuid>.<ext>`), atomically transitions `PENDING_PAYMENT -> AWAITING_CONFIRMATION`, creates/updates transaction (`PENDING`) and `Payment` (`PROOF_SUBMITTED`) with status event. If the database write fails after upload, the uploaded object is deleted. Successful response returns the updated booking/payment summary (never a public object URL). Invalid size returns `413`/`422`, invalid MIME/signature/extension returns `415`/`422`, and malformed multipart returns `400`.

### `GET /auth/callback`

Supabase OAuth code exchange endpoint. Accepts `?code=...&next=...`; only verified Google accounts are accepted (`email_confirmed_at` and provider includes `google`), otherwise the local session is signed out and the user is redirected to `/login?error=google`. Provisioning errors redirect to `/login?error=setup`. Same-origin redirect targets only.

> Note on logout: session sign-out is `POST /api/auth/logout` (same-origin required, returns `{ "data": { "signedOut": true } }`).

---

## Customer API (Supabase authenticated customer)

All handlers call `requireAuth(request)`, scope to the authenticated profile's own `Customer` row, and mutations require same-origin.

| Route | Method | Description |
| --- | --- | --- |
| `/api/customer/account` | `POST` | Provision or update the authenticated user's customer account (`Profile` `CUSTOMER` + `Customer`). Strict body: optional `name` (1–100), optional `phone` (5–20 or `""`). Only verified Google-authenticated users pass; returns `{ "ready": true }`. |
| `/api/customer/profile` | `GET` | Returns `{ profile: { id, role }, customer }` for own customer row (`404` if missing). |
| `/api/customer/profile` | `PATCH` | Updates own `name`/`email`/`phone` (at least one; strict schema; empty string clears email/phone). |
| `/api/customer/bookings` | `GET` | Paginated own bookings with branch/barber/items snapshots. |
| `/api/customer/transactions` | `GET` | Paginated own transactions with branch, items and payments (method/status/amountMinor/currency). |

Cross-customer access is prevented by scoping every query to `profileId` → own `Customer.id`; public booking access endpoints use `canAccessBookingAsCustomerOrGuest`.

---

## Admin API (`/api/admin/*`, `requireAdmin`)

All routes require an authenticated `ADMIN` profile. Mutating methods also require a same-origin `Origin` header (checked by `requireAdmin` and explicitly via `assertSameOrigin` where noted). JSON bodies are strict.

### Bookings

| Route | Method | Description |
| --- | --- | --- |
| `/api/admin/bookings` | `GET` | List bookings with filters `status` (one of the six `BookingStatus` values), `branchId` (UUID or `all`), `barberId` (UUID); paginated; includes branch/barber/customer/items/transaction summary. |
| `/api/admin/bookings/[id]` | `GET` | Booking detail with branch, barber, customer, items, ascending `statusEvents`, transaction with items and payments (including each payment's status events). |
| `/api/admin/bookings/[id]` | `PATCH` | Transition status. Body: `{ "status": "CONFIRMED" \| "REJECTED" \| "COMPLETED" \| "CANCELLED", "note"?: "≤500 chars" }`. Allowed transitions per [booking-lifecycle.md](./booking-lifecycle.md); invalid/terminal transitions rejected (`422`/`409`); status + `BookingStatusEvent` + transaction/payment effects written atomically; Admin actor recorded. Sends failure-isolated notifications. |
| `/api/admin/bookings/[id]/payment-proof` | `GET` | Returns a 60-second signed URL for the latest uploaded proof: `{ "data": { "url": "...", "expiresIn": 60 } }`; `404` if none. Never exposes public URLs. |

### Branches

| Route | Method | Description |
| --- | --- | --- |
| `/api/admin/branches` | `GET` | Paginated branches with schedules and `_count.barbers`. |
| `/api/admin/branches` | `POST` | Create branch. Body (`createBranchSchema`): `name`, `slug` (`^[a-z0-9-]+$`), `address`, `city`, optional `phone` (≤20), `mapsUrl` (url or `""`), `timezone` (valid IANA, default `Asia/Jakarta`). Duplicate slug → `409`. |
| `/api/admin/branches/[id]` | `PATCH` | Update any create field (partial) plus `isActive` boolean. Duplicate slug → `409`. |
| `/api/admin/branches/[id]` | `DELETE` | Soft-delete: sets `isActive = false`; returns `204`. |

### Barbers

| Route | Method | Description |
| --- | --- | --- |
| `/api/admin/barbers` | `GET` | Paginated barbers, optional `branchId` filter; includes branch and schedules; photo values are signed URLs. |
| `/api/admin/barbers` | `POST` | Multipart: fields `branchId` (active branch), `name`, optional `bio`, required file `photo` (JPEG/PNG/WebP ≤ 5 MB, magic bytes validated), optional `isActive`. Uploads to private `barber-photos`; removes uploaded object if DB create fails. |
| `/api/admin/barbers/[id]` | `PATCH` | Multipart partial update: `branchId`, `name`, `bio`, `isActive` (`true`/`false`), optional `photo`. Replacing photo cleans up the old object after commit. Empty change → `400`. |
| `/api/admin/barbers/[id]` | `DELETE` | Soft-delete (`isActive = false`); returns `204`. |

### Services

| Route | Method | Description |
| --- | --- | --- |
| `/api/admin/services` | `GET` | Paginated services; optional `isActive=true\|false`. |
| `/api/admin/services` | `POST` | Create service: `name` (1–100), optional `description` (≤500), `priceMinor` (non-negative safe integer), `durationMinutes` (int ≥1), `sortOrder` (int default 0). Currency is the configured site currency; snapshot occurs at booking time. Returns `201`. |
| `/api/admin/services/[id]` | `PATCH` | Partial update of the above plus `isActive`. |
| `/api/admin/services/[id]` | `DELETE` | Soft-delete (`isActive = false`); `204`. |

### Schedules

| Route | Method | Description |
| --- | --- | --- |
| `/api/admin/schedules` | `GET` | Query `type=branch\|barber` and optional `entityId` (UUID). Returns branch schedules or barber schedules (or both grouped when `type` omitted). |
| `/api/admin/schedules` | `POST` | Body includes `scheduleType: "branch" \| "barber"`. Branch schedule: `branchId`, `dayOfWeek` 0–6, `openMinute`/`closeMinute` (0–1439, close > open), unique per branch/day (`409`). Barber schedule: `barberId`, `dayOfWeek` 0–6, `startMinute`/`endMinute` with end > start, optional `breakStartMinute`/`breakEndMinute`. Returns `201`. |
| `/api/admin/schedules/[id]` | `PATCH` | Body includes `scheduleType`; updates times for that branch/barber schedule (branchId/barberId/dayOfWeek omitted from update). |
| `/api/admin/schedules/[id]` | `DELETE` | Query param `type=branch\|barber` selects the schedule table; `204`. |

### Payment options (manual methods)

| Route | Method | Description |
| --- | --- | --- |
| `/api/admin/payment-options` | `GET` | List all configured payment options with signed `qrImageUrl` (when present), sorted by `sortOrder`. |
| `/api/admin/payment-options` | `POST` | Same-origin + admin. Multipart fields: `method` (`CASH`/`BANK_TRANSFER`/`QRIS`), `label` (1–100), `bankName`, `accountNumber`, `accountHolder`, `instructions`, `sortOrder` (int 0–10000), `isActive` (`true`/`false`), optional file `qrImage`. `BANK_TRANSFER` requires bankName/accountNumber/accountHolder; `QRIS` requires `qrImage`; non-QRIS methods must not send a file. Upload cleanup on failure; returns `201`. |
| `/api/admin/payment-options/[id]` | `PATCH` | Same-origin + admin. Same multipart fields; omitted fields keep existing values. `QRIS` must have existing or newly uploaded image; replaced QR images are retained for audit of payment destination snapshots. Returns updated option with signed URL. |

There is no `DELETE` payment-option endpoint; deactivate options via `PATCH` with `isActive=false`.

### Site settings

| Route | Method | Description |
| --- | --- | --- |
| `/api/admin/site-settings` | `GET` | Current site settings. |
| `/api/admin/site-settings` | `PATCH` | Same-origin + admin. Multipart fields: `businessName` (1–80), `tagline` (1–120), `description` (1–500), `currency` (ISO 4217, e.g. `IDR`/`USD`), `locale` (BCP 47, e.g. `id-ID`/`en-US`), `primaryColor`/`accentColor` (`#RRGGBB`), optional `contactPhone` (8–15 digits), `contactEmail`, `instagramUrl`/`tiktokUrl`/`facebookUrl` (http/https or empty), `whatsappPhone` (international format, 8–15 digits, not starting with `0`), optional file `logo` (JPEG/PNG/WebP ≤ 5 MB), optional `clearLogo=true\|false`. Sending `logo` and `clearLogo=true` together → `400`. Old logo object cleanup on replacement/reset; failed DB write removes newly uploaded object. |

### Reports (Admin only, JSON)

| Route | Method | Description |
| --- | --- | --- |
| `/api/admin/reports/summary` | `GET` | Dashboard summary for optional `branchId` (UUID; omit or `all` for all branches, evaluated in `Asia/Jakarta`). Returns today/yesterday/week booking counts, revenue/transaction totals grouped with configured currency/locale and branch timezone, status breakdowns and targets. Values are integer minor units; displays `currency`/`locale`. |
| `/api/admin/reports/barbers` | `GET` | Roster occupancy/performance for active barbers, optional `branchId` filter. Each barber's "today" is evaluated in its branch timezone; blocked intervals follow `[startsAt, endsAt + bufferMinutesSnapshot)` and exclude expired holds; returns formatted currency/locale values plus raw minor units. |
| `/api/admin/reports/services` | `GET` | Completed-service performance over the last 30 days (branch timezone when `branchId` provided, else `Asia/Jakarta`), optional `branchId`; returns service totals/order counts with configured currency/locale. |

---

## Data shapes and validation notes

- UUID path/query values are validated via `parseUuid`; malformed IDs return `400`.
- Booking `status` filter only accepts the six documented enum values; unknown status returns `400`.
- Money fields are non-negative safe integers in minor units (`priceMinor`, `totalAmountMinor`, `amountMinor`); `Number.MAX_SAFE_INTEGER` upper bound. Currency is validated ISO 4217. See [timezone-and-money.md](./timezone-and-money.md).
- Service/barber/branch/schedule/site-setting schemas are `.strict()`; unknown fields are rejected.
- `PATCH /api/admin/bookings/[id]` is the only booking status mutation endpoint; it does not accept arbitrary fields or transitions.

## Tests

Route authorization, strict-schema, and boundary behavior are covered by `tests/security.test.mjs` and `tests/basic-boundary.test.mjs` (`npm run test:unit`, `npm run test:basic-boundary`). Public/unauthenticated API checks were additionally smoke-tested live against local PostgreSQL 15.17 with `next start` (see [testing.md](./testing.md)); browser E2E coverage (unrun in this workspace) is described in [e2e.md](./e2e.md).
