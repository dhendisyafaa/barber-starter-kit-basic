# AI Agent Instructions — Barber Starter Kit Basic

## Mission
Productize this repository as the standalone Basic edition. Follow GitHub issues and `todo.md`.

## Before coding
- Read this file, `docs/product-scope.md`, `todo.md` and the full issue being implemented.
- Inspect the current working tree and branch. Preserve unrelated user changes.
- Review package manifest/lockfile, Prisma contract/schema, migrations, route handlers, services, UI, seed scripts and all call sites before modifying behavior.
- This repository uses a Next.js 16 release line with breaking changes. Before changing framework APIs, read the relevant installed guide under `node_modules/next/dist/docs/`; do not rely only on remembered Next.js conventions.
- If a task affects database structure, map relations and current data first, then write a safe migration plan.

## Product constraints
- Basic contains Core booking and essential operations only.
- Membership/loyalty, haircut/style catalog and careers/recruitment are Premium-only. Remove their schema, APIs, UI, navigation, services and seed dependencies from Basic only after documenting data/migration effects.
- Keep exactly one Admin Dashboard. Never create a separate Operator Dashboard.
- No runtime Basic/Premium edition flag, license key validation or remote entitlement service.
- Manual payment is the baseline. Do not claim Stripe, PayPal or another gateway is supported unless it is implemented and tested.
- Brand name, price, license and support policy remain TBD until explicitly approved.
- Do not ship Zeus BarberHouse identity, real client contact details, client assets, real customer data or secrets.

## Engineering constraints
- Booking slots, stored blocked intervals and conflict checks must share exactly the same interval semantics, including buffer time.
- Enforce booking concurrency at the PostgreSQL/database level or through a correctly serialized transaction strategy. A UI or read-before-write check is insufficient.
- Store timestamps as UTC instants and convert using each branch's IANA timezone.
- Do not use floating-point arithmetic for money. Use a safe integer/minor-unit or Decimal approach and explicit ISO 4217 currency.
- Validate booking/payment state transitions on the server and preserve audit history atomically.
- Enforce Admin and guest authorization on every protected server operation. Customer/member login, registration, and self-service accounts are not part of Basic; keep Admin authentication because it protects the Admin Dashboard/API.
- Keep Supabase service-role credentials server-only and private uploads private.
- Keep migrations backward-safe where existing data must be preserved; never run destructive commands on production.

## Execution protocol
1. Work on one coherent issue at a time.
2. Inspect affected call sites and dependencies before editing.
3. State a concise implementation plan and migration/security risks in the PR description.
4. Implement only the scope required by the issue; avoid broad unrelated rewrites.
5. Add regression tests in the same change.
6. Run relevant tests, lint, typecheck and build; record exact commands and outcomes.
7. Update docs and `todo.md` only after acceptance criteria are actually verified.
8. Open a focused PR. Do not close an issue just because code was written.

## Definition of Done
- All issue acceptance criteria are met.
- Tests cover the behavior and regressions.
- Lint, typecheck and production build pass, or blockers are reported precisely.
- Migrations and rollback/upgrade implications are documented.
- No client-specific content, credentials or unlicensed assets remain.
- Docs reflect actual behavior.

## Required implementation report
- Summary and files changed.
- Schema/migration impact.
- Tests and exact commands run.
- Build/lint/typecheck results.
- Security/deployment considerations.
- Known limitations and follow-up issues.
- PR/commit link.
