# Third-Party Notices

Barber Starter Kit Basic incorporates third-party open-source software and fonts. This file provides attribution notices for the distribution; full license texts are shipped inside each package in `node_modules/` (after `npm ci`) and in upstream distributions. See [docs/licensing.md](./docs/licensing.md) for the audit method and product-license note.

> **Product license:** The repository's own source code is proprietary and licensed under the terms in [LICENSE](LICENSE). Third-party components remain under their respective licenses described below.

## Direct dependencies

| Package | Version | License |
| --- | --- | --- |
| `@base-ui/react` | 1.9.0 | MIT |
| `@hookform/resolvers` | 7.0.3 | MIT |
| `@prisma/orm-postgres` | 8.0.0-rc.28 | Apache-2.0 |
| `@supabase/ssr` | 0.12.7 | MIT |
| `@supabase/supabase-js` | 2.119.0 | MIT |
| `@tanstack/react-query` | 5.106.1 | MIT |
| `@tanstack/react-query-devtools` | 5.107.1 | MIT |
| `class-variance-authority` | 0.7.1 | Apache-2.0 |
| `cn` | 0.5.2 | MIT |
| `dotenv` | 18.0.9 | BSD-2-Clause |
| `embla-carousel-auto-scroll` | 8.6.0 | MIT |
| `embla-carousel-react` | 8.6.0 | MIT |
| `lucide-react` | 1.70.0 | ISC |
| `next` | 16.4.5 | MIT |
| `next-themes` | 0.4.6 | MIT |
| `pg` | 8.23.1 | MIT |
| `react` / `react-dom` | 19.3.0 | MIT |
| `react-hook-form` | 7.91.0 | MIT |
| `shadcn` | 4.23.0 | MIT |
| `temporal-polyfill` | 1.0.8 | MIT |
| `tw-animate-css` | 1.4.0 | MIT |
| `zod` | 4.6.7 | MIT |

### Development-only direct dependencies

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

## Transitive packages

The lockfile contains 971 package entries under MIT, Apache-2.0, ISC, BSD-2-Clause, BSD-3-Clause, 0BSD, BlueOak-1.0.0, MPL-2.0, LGPL-3.0-or-later, CC-BY-4.0, CC0-1.0, Python-2.0, Unlicense, and combinations listed in [docs/licensing.md](./docs/licensing.md). Notable notice/copyleft packages:

- `@img/sharp-libvips-*`, `@img/sharp-wasm32`, `@img/sharp-win32-*` — LGPL-3.0-or-later and/or Apache-2.0/MIT as listed in `docs/licensing.md` (optional Next.js image-processing binaries; may be present in Linux deployments).
- `axe-core` — MPL-2.0 (dev).
- `lightningcss` and platform packages — MPL-2.0 (build-time dev/optional).
- `caniuse-lite` — CC-BY-4.0 (attribution: Can I Use data, https://caniuse.com).
- `argparse` — Python-2.0 (dev).
- `language-subtag-registry` — CC0-1.0 (dev).
- `postgres` — Unlicense (dev).
- `type-fest` — `(MIT OR CC0-1.0)`.

## Fonts

- **Bodoni Moda** — Copyright The Bodoni Moda Project Authors, licensed under the **SIL Open Font License, Version 1.1** (https://openfontlicense.org).
- **Manrope** — Copyright The Manrope Project Authors, licensed under the **SIL Open Font License, Version 1.1** (https://openfontlicense.org).

Fonts are currently requested from Google Fonts at runtime (`app/layout.tsx`), not bundled. If self-hosting, include the OFL-1.1 license text with the font files.

## Common license texts (summary/standard forms)

The following standard texts apply to packages listed above. Where a package includes additional copyright lines or NOTICE files, those files in `node_modules/<package>` take precedence.

### MIT License

```
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Each MIT-licensed package's copyright notice is preserved in its `node_modules/<package>/package.json` and `LICENSE` file.

### ISC License

```
Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

### BSD-2-Clause / BSD-3-Clause

Standard two-clause and three-clause BSD license texts apply with each package's copyright notice; see `node_modules/<package>/LICENSE*`.

### Apache License 2.0

Licensed under the Apache License, Version 2.0 (the "License"); you may not use these files except in compliance with the License. A copy of the License is available at http://www.apache.org/licenses/LICENSE-2.0 and in each Apache-2.0 package's directory. Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.

### MPL-2.0 / LGPL-3.0-or-later / CC-BY-4.0 / other

Full texts are available in the respective package directories (`node_modules/axe-core/LICENSE`, `node_modules/lightningcss/LICENSE`, `node_modules/@img/*/LICENSE*`, `node_modules/caniuse-lite/LICENSE`, etc.). For source availability of LGPL components, refer to the upstream `sharp`/`libvips` projects; preserve these notices if redistributing binaries.

## Project assets

`public/brand-mark.svg`, `public/manifest.json`, `app/icon.tsx`, `app/apple-icon.tsx`, and `app/opengraph-image.tsx` are original assets created for this starter under the Dhens Barbershop starter brand. No third-party logos or client-owned assets are included.

`public/hero-background.jpg` is an owner-supplied hero image generated with Gemini AI. It is an AI-assisted asset, not a third-party photograph. Keep the generation record and prompt with the project, and confirm the applicable AI service terms before redistribution. AI-generated output may not be copyrightable in every jurisdiction.
