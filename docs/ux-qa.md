# UX, Accessibility and Responsive QA (Issue #15)

This document records the UX polish implemented for Basic and the QA findings. Browser-based visual QA was **not** run in this workspace (no browser/Playwright binary and no usable Supabase Auth/Storage stack); the items below are code-level/static findings covered by `tests/ux-accessibility.test.mjs` and build/typecheck. Local PostgreSQL 15.17 public server smoke returned HTTP 200 for primary pages, but that does not replace browser rendering checks. Live responsive/keyboard checks remain a release checklist item.

## Implemented improvements

### Semantic structure and keyboard access
- Root layout (`app/layout.tsx`) adds a "Lewati ke konten utama" skip link pointing to `#main-content`.
- All primary public and Admin main landmarks expose `id="main-content"` (`app/page.tsx`, `app/booking/page.tsx`, `app/login/page.tsx`, `app/register/page.tsx`, `app/admin/login/page.tsx`, `components/home/public-page-frame.tsx`, Admin workbenches, customer account workbench).
- Branch selection cards in `components/booking/step-branch.tsx` are now semantic `<button type="button" aria-pressed={isSelected}>` controls instead of clickable `<div>`s, matching capster/service selection buttons. Booking can be completed using Tab/Shift+Tab/Enter/Space.
- Public mobile navigation exposes `aria-expanded` and `aria-controls="mobile-navigation"`; the mobile menu content has the matching id.
- Payment soft-lock modal (`components/booking/soft-lock-modal.tsx`): `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, focus moves into the dialog on open and returns to the previously focused element on close, `Escape` closes it, and success/confirmation content uses `role="status"`.

### Focus visibility and motion
- `app/globals.css` adds a global `:focus-visible` outline (`2px solid var(--ring)`, offset `2px`), anchor/control scroll margin below the fixed header, and `prefers-reduced-motion: reduce` handling that collapses animations/transitions.
- Dark/light theme values use CSS variables and Tailwind tokens; public/Admin shell uses neutral demo branding from Site Settings.

### Loading, empty, error and success states
- Booking workbench (`components/booking/booking-form-workbench.tsx`) includes `role="status"` loading messages ("Memuat capster…", "Memuat layanan…"), empty states ("Belum ada cabang aktif", no services), validation/error text and `role="alert"` for failures, disabled submit until selections/availability are valid, and retry controls for availability errors.
- Admin login and public auth forms provide inline error messages (including cancelled/failed Google login and provisioning setup error) and disabled submitting states.
- Admin dashboard/resource/payment-options/site-settings/customer account workbenches include loading/error/empty states and form validation messages; Admin API errors are surfaced via `role="alert"` patterns.

### Localization, timezone and currency
- Money is formatted via `formatMoney` with configured currency/locale from Site Settings; service prices, booking summary, receipts, reports, and Admin lists use the configured locale/currency.
- Booking dates/slots, Admin queues/reports, customer account records, and notification templates use the selected branch IANA timezone (defaults `Asia/Jakarta`; legacy `id-ID`/`IDR` settings remain valid).
- UI copy and empty/error messages avoid hardcoded currency symbols or Bandung-only assumptions; validation messages are in Indonesian consistent with the starter's existing UI language.

### Basic-only surface
- Public navigation and Admin sidebar contain only Core destinations (Dashboard Overview, Bookings, Branches, Services, Barbers, Schedules, Reports, Payment Options, Site Settings). No Premium-only navigation or pages are present; build boundary test confirms Premium routes/models are absent.

## QA findings and status

| Area | Finding | Status |
| --- | --- | --- |
| Skip link/main landmarks | Added across all primary pages/workbenches | Fixed; covered by `tests/ux-accessibility.test.mjs` |
| Branch cards keyboard access | Previously clickable `div`; now `<button aria-pressed>` | Fixed; covered by unit test |
| Modal focus/Escape/announcements | Added focus trap entry/restore, Escape close, `role="status"` success | Fixed; covered by unit test |
| Focus visibility/reduced motion | Added global `:focus-visible` and reduced-motion media query | Fixed; covered by unit test |
| Mobile nav state | Added `aria-controls`/label | Fixed; covered by unit test |
| Currency/timezone display | Configurable formatting/branch zone applied across UI; unit tests cover money/timezone helpers | Implemented; live UI rendering not visually verified |
| Responsive breakpoints (mobile/tablet/desktop) | Tailwind responsive layouts exist; E2E spec asserts no horizontal overflow on primary public pages at Pixel 7 viewport | Partially verified: static/build only; requires browser run |
| Color contrast | Uses semantic CSS tokens (`--foreground`, `--muted-foreground`, etc.) on light/dark palettes | Not measured with an automated contrast tool; manual review pending |
| Premium-only UI absence | Navigation/sidebar/resource allowlist reviewed; boundary test verifies build manifest/contract | Verified statically/build |

## Blocked / pending verification

- No browser binary or usable Supabase Auth/Storage stack in this workspace: mobile/tablet/desktop visual review, keyboard walkthrough in a real browser, screen-reader/focus order announcements, and contrast checks could not be executed here (local PostgreSQL 15.17 public server smoke verified HTTP 200 responses only, not browser rendering).
- Playwright tests (`tests/e2e/public-and-boundary.spec.ts`, `guest-booking.spec.ts`, `admin-operations.spec.ts`) encode the responsive/keyboard/error-state checks; run them after installing Chromium and provisioning an isolated stack (`docs/e2e.md`).
- `npm run lint` reports one benign custom-font warning tied to the Google Fonts `<link>`; self-host fonts if offline/zero-warning builds are required.
