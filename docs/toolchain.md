# Toolchain and Dependency Versions (Issue #12)

This document records the verified dependency and toolchain choices for Basic and any accepted exceptions.

## Supported runtime and versions

| Component | Version | Notes |
| --- | --- | --- |
| Node.js | `>=24.11.0` (`engines.node`), CI uses Node 24 LTS | One supported LTS line is documented: **Node 24**. Local verification in this workspace ran with Node v26.13.0; CI pins Node 24. |
| Next.js | `16.4.5` | App Router, `proxy.ts` convention, `next build --webpack`, `next dev --webpack`. |
| React / React DOM | `19.3.0` | |
| TypeScript | `5.9.3` | `tsc --noEmit` used for typecheck. |
| PostgreSQL | `18` (CI: `postgres:18-alpine`) | Required capabilities: Prisma `postgres18` + `postgresDriver` (see `prisma.config.ts`). Local/self-hosted PostgreSQL 18 recommended. |
| Prisma CLI | `8.0.0-rc.43` (exact) | RC pin documented below. |
| `@prisma/orm-postgres` | `8.0.0-rc.28` (exact) | RC pin documented below. |
| `@prisma/cli-engine` | `0.10.4` (exact) | CLI config helper. |
| `pg` | `8.23.1` (exact) | PostgreSQL driver. |
| Supabase JS / SSR | `@supabase/supabase-js 2.119.0`, `@supabase/ssr 0.12.7` (exact) | |
| TanStack Query / Devtools | `@tanstack/react-query 5.108.7`, `@tanstack/react-query-devtools 5.108.7` (exact) | Versions kept aligned so the devtools peer dependency matches; avoids clean-install peer conflicts. |
| Tests | Node built-in `node --test`, `@playwright/test 1.66.0` (exact, dev) | See [testing.md](./testing.md) and [e2e.md](./e2e.md). |

All direct dependencies are pinned to exact versions in `package.json` (no `^`/`~` ranges), and `package-lock.json` is committed and kept in sync. `engines.node` enforces the minimum Node 24.11 runtime. Keep `package-lock.json` generated with peer dependencies resolved and without `--legacy-peer-deps` so a clean install matches CI.

## Accepted exceptions (Prisma 8 release candidates)

At implementation time, Prisma ORM 8 had not published a stable release line alongside the required Postgres driver/CLI compatibility (`prisma`, `@prisma/orm-postgres`, `@prisma/cli-engine`). Rather than mixing unverified versions, Basic pins one mutually verified RC set:

- `prisma@8.0.0-rc.43`
- `@prisma/orm-postgres@8.0.0-rc.28`
- `@prisma/cli-engine@0.10.4`
- `@prisma/orm-postgres` generates the typed `src/prisma/contract.json` and client used at runtime.

Why accepted: the repository's existing Prisma integration and contract workflow depend on Prisma 8's contract/`prisma.config.ts` API; downgrading to an older stable Prisma would require an unreviewed migration of the data-access layer, and no stable Prisma 8 version was available to swap in. This is an explicit, documented exception to "no RC in production path".

Upgrade procedure when Prisma 8 stable ships (re-verify before production release):

1. Check the published stable versions of `prisma`, `@prisma/orm-postgres`, and `@prisma/cli-engine`.
2. Update exact versions in `package.json` together (keep them consistent) and run `npm install` to update the lockfile.
3. Run `npm run contract:emit`, then `npx prisma migration check` and confirm no unintended contract/migration diff.
4. Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, `npm run test:basic-boundary`.
5. Run PostgreSQL integration tests against isolated PostgreSQL 18 (`TEST_DATABASE_URL`) and update this document's version table/exception note.

## Overrides for audit hygiene

`package.json` `overrides` pins transitive packages to patched versions:

- `tar`: `8.1.9`
- `@ts-morph/common.minimatch`: `11.0.13`

`npm audit` reported `0 vulnerabilities` after these pins and exact dependency updates.

## Reproducible contract/migrations

- Active schema source: `src/prisma/contract.prisma` (generated artifacts `src/prisma/contract.json` and `src/prisma/contract.d.ts` are emitted via `npm run contract:emit`).
- Migrations live under `migrations/app/`; `npx prisma migration check` validates the migration graph/snapshots.
- Current new migration created offline for notifications: `20261216T1405_add_notification_deliveries`. It was applied and verified locally on PostgreSQL 15.17 (2026-12-16) and in GitHub Actions CI on PostgreSQL 18 (run 49849378047).
- Never edit `migrations/app/*/ops.json` by hand. See [database.md](./database.md) for the workflow.

## Verification status in this workspace

| Check | Result |
| --- | --- |
| `npm run test:unit` | Passed: 77/77 (2026-12-17; includes UX/notification/demo/security tests; obsolete customer-ownership test removed) |
| `npx tsc --noEmit` | Passed |
| `npm run lint` | 0 errors, 2 benign warnings (`@next/next/no-page-custom-font` for the Google Fonts link in `app/layout.tsx`; anonymous default export in `postcss.config.mjs`) |
| `npm run build` | Passed (41 route entries; removed customer/member auth routes absent); `npm run test:basic-boundary` passed 4/4 |
| `npx prisma migration check` | Passed |
| `npm audit` | 0 vulnerabilities (after exact pins; re-run to confirm on buyer's lockfile) |
| Clean `npm ci --ignore-scripts` | Verified after final dependency set with peer dependencies resolved and `legacy-peer-deps` disabled: 960 packages added, 967 audited, 0 vulnerabilities; lockfile in sync. CI runs the same command on Node 24 and passed. |
| Local PostgreSQL 15.17 live verification | 2026-12-17 (guest-only/English): serial `test:integration` 8/8; production `next start` smoke verified English public pages/Admin login/public APIs 200, `/admin` 307 to `/admin/login`, unauthenticated Admin API 401, removed customer/member routes 404. Earlier 2026-12-16 baseline: 6 committed migrations applied/schema verified (19 public Core tables + 4 `prisma` tables), demo seed/idempotent rerun/guarded reset, serial `test:integration` 9/9 twice, notification `noop` and localhost webhook paths. |
| GitHub Actions CI (Node 24 + PostgreSQL 18) | [Run 49849378047](https://github.com/dhendisyafaa/barber-starter-kit-basic/actions/runs/49849378047) passed on commit `a05b9c6`: clean install, audit, contract/migration check/clean diff, lint, typecheck, unit 78/78, build, boundary 3/3, apply 6 migrations to `postgres:18-alpine`, demo seed, integration 9/9. |

## Known toolchain notes for buyers

- `npm run dev`/`npm run build` use webpack explicitly (`next dev --webpack`, `next build --webpack`); Turbopack is not used.
- Prisma CLI commands require `DATABASE_URL` via `prisma.config.ts`; use an isolated development/test database only.
- `.env*` files are gitignored; use `.env.local` locally and environment variables in deployment.
- Do not enable `legacy-peer-deps` for this repository. It hides missing transitive peer dependencies in the lockfile (for example `redis` required by Prisma's Effect dependency); regenerate with `--legacy-peer-deps=false` and verify with a clean `npm ci --ignore-scripts`. CI verifies strict default peer resolution.
- The two Google Font families are loaded via `<link>` in `app/layout.tsx` (Bodoni Moda and Manrope, SIL Open Font License 1.1); this triggers the benign Next.js custom-font lint warning and requires network access at page load unless self-hosted.
