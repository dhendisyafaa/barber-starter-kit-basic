# Product Scope — Barber Starter Kit Basic

## Product definition
Barber Starter Kit Basic is a standalone developer starter for building a branded barbershop website with online booking and essential business operations.

The final commercial brand name is TBD. This repository must not contain Zeus BarberHouse as its product identity; Zeus is only the origin of the initial code baseline.

See [feature-inventory.md](./feature-inventory.md) for the audited page, API, navigation, schema, and service boundaries implemented in this repository.

## Included in Basic (Core)
- Public business website and configurable site/brand settings.
- Branch and business-hours management.
- Barber/staff profiles, branch assignment, schedules and time off.
- Service catalog with price and duration.
- Public availability and multi-step booking flow.
- Booking creation, soft holds, status lifecycle and booking history.
- Guest booking access with name and phone; customer/member login and self-service accounts are not included.
- One Admin Dashboard for all administrative operations.
- Configurable manual payment methods supported by the application.
- Payment proof upload/review where enabled by the configured manual method.
- Essential operational reports and transactional notifications.

## Explicitly excluded from Basic
These modules belong to Premium and must not be shipped in Basic:
- Customer/member login, registration, self-service accounts, and profile screens. Admin authentication remains required to protect the Admin Dashboard.
- Membership and loyalty points.
- Haircut/style inspiration catalog.
- Careers, vacancies, job applications and applicant documents.
- Premium-only advanced reporting beyond essential booking operations.

Premium pages, APIs, UI, services, and schema are excluded from this repository. A forward migration is required to remove their existing tables from a database; review its data-loss notes before applying it.

## Technical/product expectations
- A buyer can customize brand identity (name, tagline, description, colors, logo, contacts and social links) through Site Settings without editing source files.
- The default presentation uses neutral demo branding, universal English copy, and contains no client-specific logos or marketing copy.
- A buyer can customize branches, currency and branch timezone without editing source files.
- Booking slot generation and conflict detection use the same time interval rules.
- Concurrent requests cannot create overlapping active bookings for the same staff member.
- Core data and payment status transitions are validated and auditable.
- Manual payment is the baseline. External gateways are not included by implication.
- One Admin Dashboard remains the administrative interface.
- Basic must install, migrate, seed, test and build independently without Premium-only schema or API dependencies.

## Separate product repositories
Basic and Premium are separate repositories and separate commercial variants. Do not add runtime edition checks, license-key gates or a remote entitlement service. Premium includes the Core feature set and its own modules. Shared Core fixes are maintained first in Basic and then ported and verified in Premium through the documented sync workflow.

## Decisions still owned by the product owner
- Final product brand and visual identity.
- Retail price and support policy.
- Product license.
- Which external payment gateways, if any, will be implemented in future versions.
- Final notification provider and production email policy.

Mark unresolved decisions as TBD; do not invent business rules.
