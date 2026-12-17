# Environment and Configuration Reference (Issue #18)

Every environment variable read by the Basic application, scripts, tests, and CI is listed here. Never commit real values; `.env*` files are gitignored. Only variables prefixed `NEXT_PUBLIC_` are exposed to the browser.

## Runtime application variables

| Variable | Required | Scope | Description / safe example |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | Server only | PostgreSQL 18 connection string used by runtime queries, Prisma CLI config, migrations, seeds. Example: `postgresql://postgres:postgres@localhost:5432/barber_dev`. Never use production credentials in local/test. |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Client + server | Supabase project URL, e.g. `https://<project-ref>.supabase.co`. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Client + server | Supabase publishable (anon) key. Safe for browser; pair with RLS if exposing tables. |
| `SUPABASE_SECRET_KEY` | Yes | Server only | Supabase secret/service-role key. Used server-side for first-admin provisioning (`seed-admin`), Supabase Storage admin (private buckets/signed URLs), and guest booking access token HMAC signing. Never expose via `NEXT_PUBLIC_*` or client code. |
| `NEXT_PUBLIC_APP_URL` | Recommended | Client + server | Canonical site URL used for metadata/OG, notification links, and redirects. Defaults to `https://example.com` in `lib/site-config.ts`; set e.g. `http://localhost:3000` locally and `https://your-domain` in production. |
| `NEXT_PUBLIC_GA_ID` | Optional | Client | Google Analytics measurement ID (`G-...`); when set, GA scripts are loaded in root layout. Leave empty to disable. |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Optional | Client | Google Search Console verification token; when set, injected into metadata. |
| `NEXT_PUBLIC_BING_SITE_VERIFICATION` | Optional | Client | Bing Webmaster verification token; when set, added as `msvalidate.01` metadata. |

## Admin provisioning (`scripts/seed-admin.mjs`)

| Variable | Required | Description |
| --- | --- | --- |
| `ADMIN_EMAIL` | Yes for seed | Email of the first/admin Supabase Auth user (lowercased). |
| `ADMIN_PASSWORD` | Yes for seed | Strong password, must be at least 12 characters. Not stored in repo; must also satisfy Supabase Auth policy. |
| `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Yes for seed | As above. `seed:admin` creates/updates the Auth user with `email_confirm: true` and creates/promotes its `Profile` to `ADMIN`. |

There is no default admin password. Rotate the password after provisioning and remove it from local shell history/env files when no longer needed.

## Notifications (`lib/notifications/config.ts`)

| Variable | Default | Description |
| --- | --- | --- |
| `NOTIFICATION_EMAIL_PROVIDER` | `noop` | `noop` = local/test safe (no network calls, delivery marked skipped); `webhook` = POST rendered email to `NOTIFICATION_EMAIL_WEBHOOK_URL`. Invalid values fail closed at dispatch (logged, no booking break). |
| `NOTIFICATION_FROM_EMAIL` | `NOTIFICATION_ADMIN_EMAIL` or `no-reply@example.invalid` | From address included in adapter payload. |
| `NOTIFICATION_ADMIN_EMAIL` | empty | Admin notification recipient; falls back to Site Settings `contactEmail` when empty. |
| `NOTIFICATION_EMAIL_WEBHOOK_URL` | empty | Required for `webhook`; must be HTTPS (plain HTTP allowed only for `localhost`/`127.0.0.1`). Example placeholder: `https://email-bridge.example.com/send`. |
| `NOTIFICATION_EMAIL_WEBHOOK_TOKEN` | empty | Optional bearer token sent to webhook (`Authorization: Bearer ...`); never logged/rendered. |

See [notifications.md](./notifications.md) for the event matrix, payload and failure/idempotency behavior.

## Demo seed safety (`scripts/seed-demo.mjs`)

| Variable | Default | Description |
| --- | --- | --- |
| `DEMO_SEED_CONFIRM` | empty | Must equal `RESET_DEMO_DATA` to run `npm run seed:demo -- --reset`. |
| `ALLOW_NON_LOCAL_DEMO_DATABASE` | empty | Must equal `true` to allow `--reset` on a non-local host (never use against production; guard also refuses production-looking names/hosts and `NODE_ENV`/`VERCEL_ENV=production`). |
| `NODE_ENV` | framework-set | `production` makes demo seed refuse to run. |
| `VERCEL_ENV` | framework-set on Vercel | `production` makes demo seed refuse to run. |

See [demo-data.md](./demo-data.md).

## Testing and E2E

| Variable | Used by | Description |
| --- | --- | --- |
| `TEST_DATABASE_URL` | `npm run test:integration` | Isolated PostgreSQL database URL (contract target PostgreSQL 18; locally verified on PostgreSQL 15.17). Integration tests skip when unset and never fall back to `DATABASE_URL`. Apply committed migrations before running; tests run serially (`--test-concurrency=1`) because files share the default `BookingPolicy`. |
| `E2E_BASE_URL` | Playwright config | Existing app URL; when unset Playwright starts `npm run start` at `http://127.0.0.1:3000`. |
| `E2E_FULL_STACK` | `tests/e2e/guest-booking.spec.ts` | Set `true` to enable guest-flow specs (requires migrated + demo-seeded isolated DB and app). |
| `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD` | `tests/e2e/admin-operations.spec.ts` | Isolated Admin credentials for Playwright; never production credentials. |
| `CI` | Playwright config / CI | CI mode disables `test.only` (`forbidOnly`) and changes retries/webServer reuse. |

See [testing.md](./testing.md) and [e2e.md](./e2e.md).

## Build/deployment platform variables

| Variable | Notes |
| --- | --- |
| `NODE_ENV` | Standard Next.js/Node env (`development`, `production`, `test`). Production mode disables demo seed. |
| `VERCEL_ENV` | Provided automatically on Vercel (`production`, `preview`, `development`); used only by demo-seed production guard. |
| `CI` | Provided automatically by GitHub Actions; mentioned above. |

## Runtime business configuration (stored in database, not env)

Business identity and localization are configured in Admin > Site Settings (row `SiteSetting.id = 'default'`), with neutral demo fallbacks in `lib/site-config.ts`:

- `businessName`, `tagline`, `description`
- `currency` (ISO 4217, app/seed default `IDR`), `locale` (BCP 47, app/seed default `en-US`; legacy `id-ID` remains valid)
- `primaryColor`, `accentColor` (hex `#RRGGBB`)
- `contactPhone`, `contactEmail`, `instagramUrl`, `tiktokUrl`, `facebookUrl`, `whatsappPhone`
- Logo upload stored in private `site-logos` bucket and served via short-lived signed URL; remove/reset returns to the neutral original `/brand-mark.svg`.

Other DB-configured settings:

- **Branch timezone:** `Branch.timezone` IANA identifier (default `Asia/Jakarta` for legacy/existing branches). Set per branch in Admin > Branches.
- **Booking policy:** `BookingPolicy.id='default'` (`bufferMinutes`, `softLockMinutes`; demo seed sets 10/15). Buffer semantics in [booking-interval-rule.md](./booking-interval-rule.md).
- **Payment options:** manual `CASH`, `BANK_TRANSFER`, `QRIS` rows configured in Admin > Payment Options; no external gateway credentials/env vars exist.
- **Notification recipients:** admin notifications fall back to Site Settings `contactEmail` when `NOTIFICATION_ADMIN_EMAIL` is not set.

## Environment file usage

- `.env*` is gitignored, except the committed `.env.example` template; copy it to `.env.local` for local development.
- `prisma.config.ts` and `scripts/seed-admin.mjs` load `dotenv/config`; Next.js loads `.env.local` automatically.
- Never put `SUPABASE_SECRET_KEY`, `DATABASE_URL` credentials, `ADMIN_PASSWORD`, or notification webhook tokens in `NEXT_PUBLIC_*` or client components.
