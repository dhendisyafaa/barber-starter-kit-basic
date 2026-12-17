# Customization Guide: Branding, Branches, Timezones and Currency (Issue #18)

Buyers should be able to make Basic their own without editing source code for routine business configuration. Source edits are only needed for deeper template/theme changes, notification wording, or adding features.

## Branding and site settings (no code edits)

Sign in as Admin and open **Site Settings** (`/admin/site-settings`). Values are stored in `SiteSetting` (`id = 'default'`) and applied site-wide at request time (metadata, header/navbar logo, colors, contact/social links, footer, PWA/OG metadata):

- Business name, tagline, description (used in page titles, OG/Twitter metadata, manifest name, structured data).
- Logo: upload JPEG/PNG/WebP up to 5 MB. Stored in private `site-logos` bucket and rendered through short-lived signed URLs. Use "clear/reset" to return to the neutral built-in `/brand-mark.svg`.
- Primary color and accent color (`#RRGGBB`), applied via CSS variables (`--primary`, `--accent`, `--ring`, hover) to public site and Admin shell.
- Contact phone, contact email, WhatsApp phone (international format required; stored digits and converted to `https://wa.me/<digits>`), Instagram/TikTok/Facebook URLs (http/https validated).

Static fallbacks live in `lib/site-config.ts` (`Dhens Barbershop`, `/brand-mark.svg`, warm ink/bone/brass colors) so a fresh database renders a coherent brand even before Site Settings are edited. The default app icon and Open Graph image (`app/icon.tsx`, `app/apple-icon.tsx`, `app/opengraph-image.tsx`) and `public/manifest.json` use the same identity; update those files/assets for a custom static icon or OG layout.

The final commercial product brand is owner-owned/TBD; keep client-specific assets out of the Basic repository.

## Branch timezone (no code edits)

Each branch has an IANA timezone (`Branch.timezone`), managed in Admin > Branches (`/admin/branches`) or via `POST/PATCH /api/admin/branches`. Examples: `Asia/Jakarta`, `America/New_York`, `America/Bogota`.

- Validation accepts real IANA identifiers (rejects fixed offsets like `+07:00`) and canonicalizes casing before storage.
- Existing legacy branches default to `Asia/Jakarta` via migration.
- Availability slot generation, booking local date/time input and display, Admin queues, reports, receipts, and notification templates all use the relevant branch timezone; stored timestamps are UTC instants (`timestamptz`/ISO).
- DST transition days are 23 or 25 hours; ambiguous local times resolve to the earlier occurrence and nonexistent local times are rejected/skipped. See [timezone-and-money.md](./timezone-and-money.md).
- Admin reports aggregate all branches under `Asia/Jakarta` unless a specific branch is selected; select a branch for its own timezone.

## Currency and locale (no code edits)

Site Settings > Currency and Locale accept ISO 4217 currency codes and BCP 47 locales (app/seed defaults `IDR`, `en-US`; legacy `id-ID` remains valid). Examples: `IDR` + `en-US`, `USD` + `en-US`, `JPY` + `ja-JP`, `KWD` + `ar-KW`.

- Money is stored as exact integer **minor units** (`priceMinor`, `unitPriceMinorSnapshot`, `totalAmountMinor`, `amountMinor`) with currency snapshots on bookings/transactions/payments.
- Minor-unit precision follows the currency via `Intl` (0 decimals for IDR/JPY, 2 for USD, 3 for KWD/BHD, 4 for CLF); arithmetic uses `BigInt` and formatting avoids floating-point money math. See [timezone-and-money.md](./timezone-and-money.md).
- Changing Site Settings currency later does not rewrite historical snapshots; create new services/prices in the new currency, and be aware transactions/payments retain their original currency snapshots.
- Service prices are entered in minor units via the API (`priceMinor`, integer); the Admin UI formats them according to the configured currency/locale. For `IDR`, prices like `75000` are whole Rupiah.

## Scheduling, buffers and payments (no code edits)

- **Branches and schedules:** Branch open/close minutes per weekday (`BranchSchedule`), barber working intervals/breaks (`BarberSchedule`), and time off (`BarberTimeOff`) via Admin > Branches/Barbers/Schedules or `/api/admin/schedules`.
- **Booking policy:** `BookingPolicy` (`id = 'default'`) controls `bufferMinutes` (0-240, applied after each booking) and `softLockMinutes` (hold duration). Existing bookings keep `bufferMinutesSnapshot`; changing policy does not rewrite them. See [booking-interval-rule.md](./booking-interval-rule.md).
- **Payment options:** Admin > Payment Options configures any number of manual methods (`CASH`, `BANK_TRANSFER` with bank/account/holder/instructions, `QRIS` with uploaded QR image). No external payment gateway configuration exists.

## Content and demo data

- Demo business data is created by `npm run seed:demo` and clearly fictional; reset safely with `--reset` + `DEMO_SEED_CONFIRM=RESET_DEMO_DATA` on local DB only. See [demo-data.md](./demo-data.md).
- Replace demo branches/services/barbers/payment options/site settings through the Admin UI for a real deployment; do not manually edit seed data into production.

## Theme and code-level customization

- Design tokens (colors, typography scale, light/dark variables) are in `app/globals.css`; the warm ink/bone/brass palette uses CSS variables, with `--primary`/`--accent` optionally overridden from Site Settings. Display font Bodoni Moda and body font Manrope are loaded via Google Fonts link in `app/layout.tsx` (SIL Open Font License 1.1). To self-host or change fonts, update the link/import and `--font-heading`/`--font-sans` variables.
- Shared UI components live under `components/` (`home`, `booking`, `admin`, `ui`); route pages under `app/`. Customer/member auth/account folders are removed and only Admin authentication remains. Follow `AGENTS.md` (Next.js 16 docs under `node_modules/next/dist/docs/`) before changing framework APIs.
- Notification subject/body copy is in `lib/notifications/templates.ts` (plain-text universal English templates; edit and run `npm run test:unit` afterward).
- Pricing/licensing of the starter itself is an owner decision; see [licensing.md](./licensing.md).
