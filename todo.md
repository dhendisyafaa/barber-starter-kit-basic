# Barber Starter Kit Basic — Productization Backlog

This repository is the **Basic** edition. It is a standalone barbershop booking starter focused on essential booking and daily operations.

Issue source of truth: GitHub Issues in this repository.  
AI execution rules: `docs/ai-agent-execution.md`.  
Product boundaries: `docs/product-scope.md`.

## Phase 0 — Product definition and commercial safety
- [ ] [#1 Define Basic scope and audit existing features](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/1)
- [ ] [#2 Remove Zeus identity and make branding configurable](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/2)
- [ ] [#19 Audit license, dependencies and asset redistribution rights](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/19)

## Phase 1 — Basic-only architecture and stable toolchain
- [ ] [#3 Remove Premium-only modules and dependencies from Basic](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/3)
- [ ] [#12 Stabilize Prisma 8 RC and verify the full toolchain](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/12)

## Phase 2 — Booking, scheduling, payment and security correctness
- [ ] [#4 Apply buffer minutes to all booking blocked intervals](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/4)
- [ ] [#5 Prevent double booking under concurrent requests](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/5)
- [ ] [#6 Replace Bandung-only scheduling with branch IANA timezones](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/6)
- [ ] [#7 Make pricing and transactions currency-aware](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/7)
- [ ] [#8 Formalize booking status transitions, holds and expiry](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/8)
- [ ] [#9 Define provider-neutral payment and transaction boundaries](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/9)
- [ ] [#10 Harden payment proof uploads and private file access](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/10)
- [ ] [#11 Audit authentication, authorization and data exposure](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/11)
- [ ] [#17 Add essential transactional booking notifications](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/17)

## Phase 3 — Test coverage, UX and demo experience
- [ ] [#13 Add unit and PostgreSQL integration test infrastructure](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/13)
- [ ] [#14 Add E2E tests for customer booking and Admin operations](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/14)
- [ ] [#15 Polish public booking and Admin Dashboard](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/15)
- [ ] [#16 Create fictional demo data and licensed starter assets](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/16)

## Phase 4 — Documentation, automation and release
- [ ] [#18 Write buyer and developer documentation](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/18)
- [ ] [#20 Add CI for install, lint, typecheck, tests and build](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/20)
- [ ] [#21 Prepare Basic distribution and buyer handoff](https://github.com/dhendisyafaa/barber-starter-kit-basic/issues/21)

## Definition of Done
- [ ] Basic contains only the approved Core feature set; Premium-only membership, haircut catalog and career modules are absent.
- [ ] Zeus/client-specific branding, contacts, demo records and assets are removed.
- [ ] Brand, branch timezone and currency can be configured without editing source files.
- [ ] Booking buffer, concurrency, hold expiry and lifecycle behavior are correct and tested.
- [ ] Payment and upload paths are secure and documented.
- [ ] Clean install, migration, demo seed, lint, typecheck, unit/integration/E2E tests and production build pass.
- [ ] Documentation enables an independent developer to configure and deploy Basic.
- [ ] License and third-party asset review is approved by the owner.
- [ ] Sales copy describes only implemented and verified functionality.

## Non-negotiable constraints
- This is a separate Basic repository, not the Zeus client project.
- Keep exactly one Admin Dashboard; do not create an Operator Dashboard.
- Do not ship Premium-only modules or their schema/API/UI in Basic.
- Do not add a runtime license-key check or remote entitlement service.
- Do not advertise third-party payment gateways until implemented and tested.
- Final product brand, price, license and support policy are owner decisions (TBD).
- Update checkboxes only after acceptance criteria are verified.
