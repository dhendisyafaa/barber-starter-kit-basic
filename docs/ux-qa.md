# UX, Accessibility and Responsive QA (Issue #15)

This document records the UI redesign, UX polish implemented for Basic and the QA findings. The redesigned home hero was visually smoke-checked on 2026-12-17 with system Chrome (headless, launched through Playwright `executablePath`) against the production server at 1440x900, 1024x768, 768x1024, 390x844 and 320x720: HTTP 200, no horizontal overflow, no console/page errors, H1 and primary CTA within the first viewport, and dark/light hero renders checked. Full browser E2E and live Supabase Auth/Storage flows remain unrun (bundled Playwright Chromium not installed; Supabase free-tier quota exhausted); the items below are otherwise code-level/static findings covered by `tests/ux-accessibility.test.mjs`, lint, typecheck, unit tests, production build and boundary tests. Local PostgreSQL 15.17 public server smoke previously returned HTTP 200 for primary pages. Live keyboard/screen-reader walkthroughs and remaining-page browser checks remain a release checklist item.

## Visual redesign (2026-12-17)

### Design direction
- Warm editorial barbershop identity: ink/charcoal dark surfaces (`#12100e` background, `#1a1714` card) and bone/ivory light surfaces (`#f4efe6` background, `#fbf8f1` card), with one measured brass/sand accent (`#b08d57`, small-text `--accent-ink`).
- Typography: Bodoni Moda for display headings and Manrope for body/UI, loaded from Google Fonts in `app/layout.tsx`; uppercase tracked eyebrow labels (`.eyebrow`), strong hierarchy without oversized icon clutter.
- Surface language: hairline `1px` borders, restrained `2px`/`4px` radii, flat cards with hover border emphasis, no hard offset shadows, no checkerboard/racing stripes, no backdrop blur, no gratuitous gradients or card spam.
- Brand defaults updated in `lib/site-config.ts` and `scripts/seed-demo.mjs` to brass `#b08d57` / ink `#2a241d`; neutral monogram mark, PWA manifest, OG image, favicon and Apple icon updated to match. Existing databases keep their own Site Settings until the admin updates colors; this workspace's local demo DB was updated to the new defaults.

### Redesigned surfaces
- Public: home (`components/home/*` — navbar, hero, booking feature, services, barbers, branches, feedback, footer, public page frame), `/services` infinite list, `/branches`, `/booking` shell.
- Home hero: dark editorial stage with a photographic background (`public/hero-background.jpg`) under an ink gradient scrim, centered uppercase Bodoni Moda tagline, real active branch/barber counts, and `Book Now` / `View services` actions. It renders real Site Settings data (`Dhens Barbershop` starter brand).
- Booking flow: English guest-only workbench shell, stepper, summary slip, branch/barber/service/datetime/guest-details steps, soft-lock payment modal; E2E selectors updated to the English labels.
- Customer/member auth removal: `/login`, `/register`, `/account`, `/auth/callback`, `/api/customer/*`, `/api/auth/logout`, and `components/customer/` are removed and return `404`; Admin `/admin/login` and its dashboard guards remain.
- Admin: login page/form, sidebar/header shell, dashboard workbench, metric cards, revenue/service charts, duty grid, verification queue, receipt preview modal, soft-lock banner, shared resource workbench (bookings, branches, services, barbers, schedules, reports), payment options workbench, site settings workbench.

### Shared design-system changes
- `app/globals.css`: new semantic tokens (`--inset`, `--hover`, `--subtle`, `--subtle-foreground`, `--info`, `--success`, `--warning`, `--destructive-soft`, `--shadow`, `--accent-ink`), `.eyebrow`/`.hairline`/`.field-base` utilities, a `.hero-headline` typography utility and a one-time `hero-rise` entrance animation gated behind `prefers-reduced-motion: no-preference`; retained `:focus-visible`, scroll margin and reduced-motion fallback; legacy Oswald/Inter vars and racing/checkerboard aliases removed.
- `components/ui/button.tsx`, `components/theme-toggle.tsx` aligned to restrained radius/tracking; existing Radix/Base UI, TanStack Query, react-hook-form and lucide-react dependencies reused (no new packages).

### Verification and limits
- Automated: `npm run lint` (0 errors, 2 pre-existing benign warnings), `npm run typecheck`, `npm run test:unit` (77/77), `npm run build` and `npm run test:basic-boundary` (4/4) pass after the redesign, customer-auth removal, and English conversion. Local PostgreSQL 15.17 integration tests pass 8/8 (the obsolete customer-ownership test was removed with customer auth), and production `next start` smoke verified English public pages/Admin login 200, `/admin` 307 to `/admin/login`, public APIs 200, Admin API 401 unauthenticated, and removed customer/member routes 404.
- Home hero browser smoke (2026-12-17, headless system Chrome): 1440x900, 1024x768, 768x1024, 390x844 and 320x720 rendered with no horizontal overflow, no console/page errors, and the primary CTA fully within the first viewport; the 320px top utility row stays on one line. Light and dark hero renders were captured, and the source contrast pairs were computed: `#f4efe6` on `#12100e` 16.58:1, `#c9bfb1` on `#12100e` 10.46:1, `#16120e` on `#b08d57` 6.03:1, `#1c1917` on `#d8c7b0` 10.59:1, and the secondary button border blend `#896e45` on `#12100e` 3.96:1.
- Not verified: real browser rendering of the remaining public/Admin pages, full keyboard/screen-reader walkthrough, zoom at 200%, and load performance; E2E specs remain unrun (bundled Playwright Chromium not installed and no usable Supabase Auth/Storage stack). Re-run the checklist below in a browser before release.

## Implemented improvements

### Semantic structure and keyboard access
- Root layout (`app/layout.tsx`) adds a "Skip to main content" skip link pointing to `#main-content`.
- All primary public and Admin main landmarks expose `id="main-content"` (`app/page.tsx`, `app/booking/page.tsx`, `app/admin/login/page.tsx`, `components/home/public-page-frame.tsx`, and Admin workbenches).
- Branch selection cards in `components/booking/step-branch.tsx` are now semantic `<button type="button" aria-pressed={isSelected}>` controls instead of clickable `<div>`s, matching barber/service selection buttons. Booking can be completed using Tab/Shift+Tab/Enter/Space.
- Public mobile navigation exposes `aria-expanded` and `aria-controls="mobile-navigation"`; the mobile menu content has the matching id.
- Payment soft-lock modal (`components/booking/soft-lock-modal.tsx`): `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, focus moves into the dialog on open and returns to the previously focused element on close, `Escape` closes it, and success/confirmation content uses `role="status"`.

### Focus visibility and motion
- `app/globals.css` adds a global `:focus-visible` outline (`2px solid var(--ring)`, offset `2px`), anchor/control scroll margin below the fixed header, and `prefers-reduced-motion: reduce` handling that collapses animations/transitions.
- Dark/light theme values use CSS variables and Tailwind tokens; public/Admin shell uses neutral demo branding from Site Settings.

### Loading, empty, error and success states
- Booking workbench (`components/booking/booking-form-workbench.tsx`) includes `role="status"` loading messages ("Loading barbers…", "Loading services…"), empty states ("No active branches yet", "No services are available yet."), validation/error text and `role="alert"` for failures, disabled submit until selections/availability are valid, and retry controls for availability errors.
- Admin login provides English inline error messages and a disabled submitting state; public customer/member auth forms are removed.
- Admin dashboard/resource/payment-options/site-settings workbenches include loading/error/empty states and form validation messages; Admin API errors are surfaced via `role="alert"` patterns.

### Localization, timezone and currency
- Money is formatted via `formatMoney` with configured currency/locale from Site Settings; service prices, booking summary, receipts, reports, and Admin lists use the configured locale/currency.
- Booking dates/slots, Admin queues/reports, and notification templates use the selected branch IANA timezone (defaults `Asia/Jakarta`; legacy `id-ID`/`IDR` settings remain valid).
- UI copy, metadata, API/validation messages, notifications, and seed/demo copy use universal English and avoid hardcoded currency symbols, Indonesian-specific terms, or region-only assumptions. Default locale is `en-US`; currency/timezone/locale remain configurable.

### Basic-only surface
- Public navigation contains only Core destinations (Services, Barbers, Branches, Feedback, Book Now); Admin sidebar contains Dashboard Overview, Bookings, Branches, Services, Barbers, Schedules, Reports, Payment Options, and Site Settings. No customer/member account links or Premium-only navigation/pages are present; build boundary tests confirm removed customer/member auth routes and Premium routes/models are absent.

## QA findings and status

| Area | Finding | Status |
| --- | --- | --- |
| Skip link/main landmarks | Added across all primary pages/workbenches | Fixed; covered by `tests/ux-accessibility.test.mjs` |
| Branch cards keyboard access | Previously clickable `div`; now `<button aria-pressed>` | Fixed; covered by unit test |
| Modal focus/Escape/announcements | Added focus trap entry/restore, Escape close, `role="status"` success | Fixed; covered by unit test |
| Focus visibility/reduced motion | Added global `:focus-visible` and reduced-motion media query | Fixed; covered by unit test |
| Mobile nav state | Added `aria-controls`/label | Fixed; covered by unit test |
| Currency/timezone display | Configurable formatting/branch zone applied across UI; unit tests cover money/timezone helpers | Implemented; live UI rendering not visually verified |
| Visual redesign | Warm ink/bone/brass system, Bodoni Moda + Manrope, hairline surfaces, redesigned public/guest-booking/Admin pages, universal English copy | Implemented; lint/typecheck/unit 77/77/build/boundary 4/4 pass |
| Home hero redesign | Dark stage with centered display tagline, real branch/barber counts, booking/services actions, taupe brand band with logo seal and oversized serif business name | Implemented; headless Chrome smoke passed at 1440/1024/768/390/320 with no overflow and CTA in first viewport; hero contrast pairs computed |
| Responsive breakpoints (mobile/tablet/desktop) | Tailwind responsive layouts exist; E2E spec asserts no horizontal overflow on primary public pages at Pixel 7 viewport | Partially verified: static/build only; requires browser run |
| Color contrast | Uses semantic CSS tokens (`--foreground`, `--muted-foreground`, `--accent-ink`, etc.) on light/dark palettes | Not measured with an automated contrast tool; manual review pending |
| Premium-only UI absence | Navigation/sidebar/resource allowlist reviewed; boundary test verifies build manifest/contract | Verified statically/build |

## Blocked / pending verification

- System Chrome is available for headless hero smoke checks, but bundled Playwright Chromium and a usable Supabase Auth/Storage stack are not: remaining-page visual review, full keyboard walkthrough, screen-reader/focus order announcements, and zoom checks could not be executed here.
- Playwright tests (`tests/e2e/public-and-boundary.spec.ts`, `guest-booking.spec.ts`, `admin-operations.spec.ts`) encode the responsive/keyboard/error-state checks; run them after installing the bundled Chromium and provisioning an isolated stack (`docs/e2e.md`).
- `npm run lint` reports two benign warnings: the custom-font `<link>` loader in `app/layout.tsx` and the anonymous default export in `postcss.config.mjs`; self-host fonts or refactor the PostCSS config if zero-warning builds are required.
