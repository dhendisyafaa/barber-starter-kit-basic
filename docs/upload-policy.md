# Upload and Private File Policy (Issue #10)

This starter handles three private-upload categories. All use private Supabase Storage buckets, server-only service-role credentials, and server-generated signed URLs only after authorization.

## Shared payment-proof rules

`lib/uploads/payment-proof.ts` is the single source of truth used by the booking UI and API:

| Rule | Value |
| --- | --- |
| Bucket | `payment-proofs` (private) |
| Maximum file size | `5 MB` (`5 * 1024 * 1024` bytes), enforced in UI copy/validation, multipart request limit (`5 MB + 64 KB`), storage bucket policy (`5MB`), and API `413 PAYLOAD_TOO_LARGE` |
| Allowed MIME types | `image/jpeg`, `image/png`, `image/webp` |
| Allowed extensions | `jpg`/`jpeg` for JPEG; `png`; `webp` |
| File signature | Magic-byte check matches the declared allowlisted MIME type |
| Empty / malformed | Rejected |
| Rate limit | `10` uploads per minute per client identifier |
| Access | Same-origin requirement + guest HMAC token (`X-Booking-Access-Token`); booking must be `PENDING_PAYMENT` and hold unexpired |

The proof route validates `Content-Type: multipart/form-data` with boundary, explicit positive `Content-Length` within the request limit, field `proof` as a `File`, field `paymentOptionId` as a UUID, metadata (size/type/extension) and the file's magic bytes before uploading. The UI mirrors size/type/extension validation and shows server errors without leaking internals.

### Storage and signed URLs

- Upload object path: `<bookingId>/<uuid>.<ext>` in the private `payment-proofs` bucket (not guessable/public).
- `getPrivateStorageBucket` in `lib/supabase/private-storage.ts` creates/verifies the bucket as private (`public: false`) with the same `5MB` size limit and allowed MIME list; existing buckets are updated if policy drifted.
- If the booking/payment DB update fails after upload, the route removes the newly uploaded object and logs only a sanitized error context.
- Proof objects are never returned as public URLs. Admins obtain a short-lived signed URL (60 seconds) through `GET /api/admin/bookings/[id]/payment-proof` after `requireAdmin`; public visitors cannot fetch arbitrary objects or signed URLs.
- Access tokens, signing secrets, and signed URLs are not logged; server error logging sanitizes authorization headers, passwords/secrets/tokens/API keys, and connection-string passwords.

## Barber photos, payment-option images and site logos

All three use the same private-bucket helper and server-side signed URLs:

| Category | Bucket | Max size | MIME types | Signed URL TTL | Upload/update endpoints |
| --- | --- | --- | --- | --- | --- |
| Barber photo | `barber-photos` | `5MB` | JPEG, PNG, WebP | 3600 s | `POST /api/admin/barbers`, `PATCH/DELETE /api/admin/barbers/[id]` |
| Payment option QR image | `payment-options` | `5MB` | JPEG, PNG, WebP | 600 s | `POST /api/admin/payment-options`, `PATCH /api/admin/payment-options/[id]` |
| Site logo | `site-logos` | `5MB` | JPEG, PNG, WebP | 3600 s | `PATCH /api/admin/site-settings` |

- Validators: `lib/uploads/barber-photo.ts`, `lib/uploads/payment-option-image.ts`, `lib/uploads/site-settings.ts` (same metadata/signature/extension approach).
- Admission: Admin-only endpoints; `requireAdmin` also enforces same-origin for mutating methods.
- Cleanup: failed create/update removes newly uploaded objects; replaced QR/logo/photo objects are removed only where safe (payment-option QR code keeps old objects for audit because payment destination snapshots may reference them; Admin barber updates clean up old photos only after successful DB commit).
- Signed URLs are generated server-side inside API responses after authorization; public pages receive only the signed URLs needed to render (logo, active QR images, barber photos), never raw storage credentials or paths.

## Tests and verification

- `tests/payment-proof.test.mjs` — size/extension/MIME metadata, magic-byte signature validation, spoofed MIME/empty/oversized rejection.
- `tests/security.test.mjs` — admin route authorization, same-origin public mutations, guest-only booking token/route checks, removed customer auth paths, no server-only secrets in client components.
- Static/config checks in `npm run test:unit`; live API smoke on local PostgreSQL 15.17 (2026-12-16) verified invalid proof file type returns 400 before Storage and missing/cross-origin guest token returns 403. Live bucket policy/signed-URL expiry/real upload success requires a configured Supabase project (blocked: user's Supabase free-tier quota exhausted).
- E2E upload validation scenario is defined in `tests/e2e/guest-booking.spec.ts` (requires isolated Supabase + DB + browser; unrun).

## Known boundary

Safe raster decode/re-encode is not implemented; uploads are validated by declared MIME, extension, size and magic bytes only. If stronger image sanitization is required, add server-side decode/re-encode before compromise of the object path or add a processing pipeline; document the change here.
