# License, Dependency and Asset Audit (Issue #19)

> **Product license is an owner decision and remains TBD.** No `LICENSE` file has been added for this repository, and nothing in this document grants or implies a license for the starter kit source code itself. Do not distribute this repository commercially until the owner selects, approves and adds a product license.

## Repository-owned / original material

The following were created for Basic (neutral demo identity) and are original to this repository, subject to the owner's product-license decision above:

- Application source code (`app/`, `components/`, `lib/`, `scripts/`, `tests/`, configuration files).
- Neutral demo brand mark: `public/brand-mark.svg` ("Demo barbershop brand mark").
- Neutral PWA manifest identity: `public/manifest.json`.
- Generated neutral icons/OG image: `app/icon.tsx`, `app/apple-icon.tsx`, `app/opengraph-image.tsx`.
- Documentation under `docs/` and `README.md`.

No client/Zeus-specific logos, photographs, copy, or third-party brand assets are intentionally included. The legacy `app/favicon.ico` and old PWA icon files have been removed; icons are generated from the neutral demo mark (`app/icon.tsx`, `app/apple-icon.tsx`).

> Note: `public/brand-mark.svg` and the metadata icons/OG use an original simple barber-pole/scissors-style neutral mark rendered in code/SVG. Before release, the owner should confirm the final brand and provide/approve any replacement marks. No trademark clearance is performed here.

## Fonts

- **Inter** and **Oswald** are loaded at runtime from Google Fonts via `<link>` in `app/layout.tsx`; font files are not bundled/self-hosted in this repository.
- Both families are published under the **SIL Open Font License 1.1** (OFL-1.1). Using Google Fonts' hosted service is subject to Google Fonts' terms of service. For offline/self-hosted distribution, download the font files from their official sources and include the OFL license texts.

## Runtime direct dependencies

All are exact-pinned in `package.json`; licenses were read from installed `node_modules/*/package.json` (and lockfile metadata).

| Package | Version | License | Role |
| --- | --- | --- | --- |
| `@base-ui/react` | 1.9.0 | MIT | UI primitives |
| `@hookform/resolvers` | 7.0.3 | MIT | Form validation bridge |
| `@prisma/orm-postgres` | 8.0.0-rc.28 | Apache-2.0 | Prisma ORM Postgres driver |
| `@supabase/ssr` | 0.12.7 | MIT | Supabase SSR auth helpers |
| `@supabase/supabase-js` | 2.119.0 | MIT | Supabase Auth/Storage client |
| `@tanstack/react-query` | 5.106.1 | MIT | Server state |
| `@tanstack/react-query-devtools` | 5.107.1 | MIT | Dev tools (dev aid, bundled when imported) |
| `class-variance-authority` | 0.7.1 | Apache-2.0 | Variant styling helper |
| `cn` | 0.5.2 | MIT | Class name helper |
| `dotenv` | 18.0.9 | BSD-2-Clause | Loads env for scripts/config |
| `embla-carousel-auto-scroll` | 8.6.0 | MIT | Carousel auto-scroll |
| `embla-carousel-react` | 8.6.0 | MIT | Carousel |
| `lucide-react` | 1.70.0 | ISC | Icons |
| `next` | 16.4.5 | MIT | Framework |
| `next-themes` | 0.4.6 | MIT | Theme switching |
| `pg` | 8.23.1 | MIT | PostgreSQL driver |
| `react` / `react-dom` | 19.3.0 | MIT | UI runtime |
| `react-hook-form` | 7.91.0 | MIT | Forms |
| `shadcn` | 4.23.0 | MIT | CLI/component tooling |
| `temporal-polyfill` | 1.0.8 | MIT | Temporal API polyfill |
| `tw-animate-css` | 1.4.0 | MIT | Animation utilities |
| `zod` | 4.6.7 | MIT | Schema validation |

## Development dependencies

| Package | Version | License |
| --- | --- | --- |
| `@playwright/test` | 1.66.0 | Apache-2.0 |
| `@prisma/cli-engine` | 0.10.4 | Apache-2.0 |
| `@tailwindcss/postcss` | 4.1.18 | MIT |
| `@types/node` | 20.19.43 | MIT |
| `@types/pg` | 8.23.1 | MIT |
| `@types/react` | 19.3.0 | MIT |
| `@types/react-dom` | 19.3.0 | MIT |
| `eslint` | 9.39.5 | MIT |
| `eslint-config-next` | 16.4.5 | MIT |
| `prisma` | 8.0.0-rc.43 | Apache-2.0 |
| `tailwindcss` | 4.1.18 | MIT |
| `typescript` | 5.9.3 | Apache-2.0 |

## Transitive dependency inventory (from `package-lock.json`)

The committed lockfile contains **971** package entries (including platform-specific optional packages not installed on every OS). License fields in `package-lock.json` were aggregated for this audit:

| License expression | Count |
| --- | --- |
| MIT | 776 |
| Apache-2.0 | 85 |
| ISC | 37 |
| BSD-2-Clause | 16 |
| MPL-2.0 | 13 |
| BlueOak-1.0.0 | 10 |
| LGPL-3.0-or-later | 10 |
| BSD-3-Clause | 8 |
| 0BSD | 7 |
| `Apache-2.0 AND LGPL-3.0-or-later` | 3 |
| `Apache-2.0 AND LGPL-3.0-or-later AND MIT` | 1 |
| Python-2.0 | 1 |
| CC-BY-4.0 | 1 |
| CC0-1.0 | 1 |
| Unlicense | 1 |
| `(MIT OR CC0-1.0)` | 1 |

Non-permissive/copyleft or attribution-relevant transitive packages identified:

| Package | License | Type / note |
| --- | --- | --- |
| `@img/sharp-libvips-*` (9 optional platform binaries) | LGPL-3.0-or-later | Optional platform binaries for `sharp`/Next image processing; not installed on Windows if unused. If redistributed in a server bundle, LGPL obligations apply (allow replacement/relinking, provide source/license notices). |
| `@img/sharp-wasm32`, `@img/sharp-win32-*` (3–4 optional platform binaries) | Apache-2.0 AND LGPL-3.0-or-later AND MIT (wasm32); Apache-2.0 AND LGPL-3.0-or-later (win32 arm64/ia32/x64) | Optional `sharp` platform binaries. Same LGPL considerations if redistributed. |
| `axe-core@4.14.0` | MPL-2.0 | Dev dependency (accessibility testing); file-level copyleft. |
| `lightningcss@1.30.2` and platform binaries (12 including win32-x64) | MPL-2.0 | Build-time CSS tooling (`@tailwindcss/postcss`); dev/optional. Not part of client bundle. |
| `caniuse-lite@1.0.30001823` | CC-BY-4.0 | Browser data used by Browserslist/Next; attribution required for redistribution. |
| `argparse@2.0.1` | Python-2.0 | Dev dependency. |
| `language-subtag-registry@0.3.23` | CC0-1.0 | Public-domain dedication. |
| `postgres@3.4.8` | Unlicense | Public-domain dedication (dev tooling). |
| `type-fest@4.41.0` | (MIT OR CC0-1.0) | Dual-licensed. |

Notes:

- `package.json` `overrides` pin `tar@8.1.9` and `@ts-morph/common.minimatch@11.0.13` for audit hygiene (`npm audit` reported 0 vulnerabilities at last check).
- 154 lockfile entries are platform-specific optional packages; 139 were not installed on this Windows workspace. Their metadata/licenses are still in `package-lock.json`; review them on Linux/CI (`npm ci` installs only matching platform packages).
- Full license texts for every dependency are included in `node_modules/<package>/LICENSE*` after `npm ci` and in each package's upstream distribution. Redistributing a server build (`node_modules` or standalone bundle) requires preserving the included license/notice files for third-party packages and meeting Apache-2.0 NOTICE, BSD attribution, ISC, MPL-2.0 file, CC-BY-4.0 attribution and LGPL notice/source obligations where applicable.

## Provenance and redistribution conclusions

1. **Product license:** TBD (owner). No license file or license declaration for the repository itself exists yet. This is a release blocker for commercial distribution until the owner decides.
2. **Dependency licenses:** All direct dependencies are permissive (MIT/ISC/Apache-2.0/BSD-2-Clause). Transitive dependencies include MPL-2.0, LGPL-3.0-or-later (optional `sharp`/libvips binaries) and attribution licenses (CC-BY-4.0, Python-2.0). These are workable for a starter kit if notices are preserved and LGPL components are handled appropriately when redistributed. Obtain legal review before shipping a bundled server/container with LGPL binaries.
3. **Fonts:** SIL OFL-1.1 via Google Fonts; include OFL notices if self-hosting. Current setup relies on Google Fonts at runtime (buyer should accept that external request or self-host).
4. **Assets/branding:** Neutral demo assets are original/synthetic in this repository. The buyer must replace with their own licensed brand assets; no trademark search has been performed.

## Verification performed in this workspace

- Extracted direct dependency licenses from `node_modules/*/package.json` and lockfile metadata (all installed direct deps report an SPDX license).
- Aggregated all 971 lockfile package entries by license expression.
- Audited `public/` and app metadata/image generators: no third-party/client-owned assets remain.
- `npm audit` reported 0 vulnerabilities.

## Owner actions before release

- [ ] Select and add the product license (e.g. commercial EULA/proprietary or open-source license) — **owner decision**, no default assumed.
- [ ] Confirm final brand name and any replacement logo/OG/icon assets.
- [ ] Review LGPL/MPL/CC-BY obligations if distributing prebuilt `node_modules`/containers; keep [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) with the distribution.
- [ ] Decide whether to self-host fonts (and include OFL text) or keep Google Fonts.
- [ ] Decide pricing/support policy and approve marketing copy ([release.md](./release.md)).
