# Barber Starter Kit Basic

A developer-focused Next.js starter for a barbershop website with guest booking and a single Admin Dashboard. It ships with the Dhens Barbershop starter brand, which you can replace from Admin > Site Settings.

Basic is the Core edition. Premium-only modules (membership/loyalty, haircut catalog, careers, advanced reporting) are not part of this product.

## What is included

| Area | Included |
| --- | --- |
| Public website | Home, services, branches, guest booking, SEO metadata, PWA manifest, sitemap and robots |
| Branding | Configurable business name, tagline, description, colors, logo, contact and social links |
| Operations | Branches with IANA timezones, opening hours, barbers, schedules, breaks, time off and service catalog |
| Booking | Multi-step guest booking, soft holds with lazy expiry, buffer intervals and concurrency-safe creation |
| Booking lifecycle | Centralized status transitions with history events and payment synchronization |
| Manual payments | Cash, bank transfer and QRIS with uploaded QR image; no external payment gateway |
| Admin Dashboard | Overview, bookings, branches, services, barbers, schedules, reports, payment options and site settings |
| Uploads | Private Supabase Storage buckets, 5 MB JPEG/PNG/WebP limit, type and magic-byte validation, signed URLs |
| Notifications | Provider-neutral service with `noop` and webhook adapters plus delivery records |
| Starter data | Optional idempotent seed with production-refusing reset guards |

Customer and member accounts are intentionally absent. The public booking flow is guest-only, and Admin email/password login protects the Admin Dashboard.

## Requirements

- Node.js 24 LTS (`>=24.11.0`)
- PostgreSQL 18
- A Supabase project for Admin Auth and private Storage

## Quick start

```bash
npm ci --ignore-scripts
```

Create your environment file:

```powershell
# Windows PowerShell
Copy-Item .env.example .env.local
```

```bash
# macOS / Linux
cp .env.example .env.local
```

Fill in `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` and `NEXT_PUBLIC_APP_URL`. See `docs/configuration.md` for every variable.

Apply migrations to an isolated development database:

```bash
npm run db:migrate
```

Optional starter data:

```bash
npm run seed:demo
```

Provision the first Admin with your own strong password:

```powershell
$env:ADMIN_EMAIL="admin@example.com"
$env:ADMIN_PASSWORD="use-a-strong-password"
npm run seed:admin
```

Start the app:

```bash
npm run dev
```

Open `http://localhost:3000` for the public site, `/booking` for guest booking, and `/admin/login` for the Admin Dashboard.

Never point migration, seed or reset commands at production. Never commit `.env.local` or real credentials.

## Verification commands

```bash
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run test:basic-boundary   # run after build
npm run test:integration     # needs an isolated PostgreSQL + TEST_DATABASE_URL
npm run test:e2e             # needs a browser and an isolated full stack
```

Integration tests skip safely when `TEST_DATABASE_URL` is not set. Playwright E2E setup is documented in `docs/e2e.md`.

## Customization

- **Brand and contact details:** Admin > Site Settings. The shipped brand is a starting point, not a requirement.
- **Colors:** primary and accent colors are stored in Site Settings and applied at runtime.
- **Currency and locale:** ISO 4217 currency and BCP 47 locale, configured in Site Settings.
- **Timezone:** set per branch with an IANA timezone.
- **Payment methods:** configure manual options in Admin > Payment Options.

See `docs/customization.md` and `docs/configuration.md`.

## Documentation

- [Setup and quick start](docs/setup.md)
- [Configuration and environment variables](docs/configuration.md)
- [Database, Supabase, migrations and first admin](docs/database.md)
- [Customization](docs/customization.md)
- [API reference](docs/api.md)
- [Deployment and production checklist](docs/deployment.md)
- [Troubleshooting, backup and upgrade](docs/troubleshooting.md)
- [Feature inventory](docs/feature-inventory.md)
- [Product scope](docs/product-scope.md)
- [Booking interval rule](docs/booking-interval-rule.md)
- [Booking concurrency guard](docs/booking-concurrency.md)
- [Timezone and currency rules](docs/timezone-and-money.md)
- [Booking lifecycle](docs/booking-lifecycle.md)
- [Manual payments](docs/payments.md)
- [Upload policy](docs/upload-policy.md)
- [Security checklist](docs/security-checklist.md)
- [Notifications](docs/notifications.md)
- [Starter data](docs/demo-data.md)
- [Testing guide](docs/testing.md)
- [End-to-end tests](docs/e2e.md)
- [Toolchain and dependency pins](docs/toolchain.md)
- [License and third-party audit](docs/licensing.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
- [Changelog](CHANGELOG.md)

## License

This starter kit is proprietary software licensed under the terms in [LICENSE](LICENSE). Evaluation copies are for local, non-production evaluation only. A purchased commercial license covers personal projects and client website deployments within the project count stated in your purchase agreement, including client use of the finished website. Reselling or redistributing the starter kit source is not permitted. Third-party dependencies and assets remain under their own licenses; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Support and update terms are defined by your purchase agreement.
