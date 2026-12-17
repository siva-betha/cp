# Color Toolkit: Build Plan

Status: **approved, in progress**. See [context/progress-tracker.md](context/progress-tracker.md).

A free, account-less color tool for developers, designers, architects, interior
designers, artists and marketers. Everything except website extraction runs in
the browser. Deployed to Vercel.

Detailed specs live in [context/](context/): this file is the summary and the
milestone schedule.

## 1. Decisions I need from you

| # | Question | My recommendation |
| - | -------- | ----------------- |
| 1 | **Rate limiting store.** Per-IP limits on the URL extractor cannot live in function memory on Vercel (instances are not shared). This needs one small external store, which bends "no database in v1". | Upstash Redis (free tier, Vercel Marketplace) used only for rate-limit counters, with an in-memory fallback for local dev. No user data is stored. |
| 2 | **Vercel plan.** Hobby or Pro? It sets the function duration and memory ceiling for the extractor. | I design for Hobby limits and verify the current numbers in Vercel's docs at Milestone 4. |
| 3 | **Preview deployment access.** To confirm extraction on a real preview I need either `vercel login` done on this machine or a Git remote connected to a Vercel project. | You run `vercel login` and `vercel link` when we reach Milestone 4. |
| 4 | **Product name and domain.** Used in metadata, the PWA manifest and OG images. | Working title "Color Toolkit" until you choose. |

Everything else below is decided unless you object.

## 2. Stack

Versions are the current stable releases on npm as of 2026-12-16.

| Layer | Choice | Notes |
| ----- | ------ | ----- |
| Framework | Next.js 16 (App Router), React 19 | Turbopack, server components by default |
| Language | TypeScript, `strict` plus `noUncheckedIndexedAccess` | I use whichever TypeScript major `create-next-app` and typescript-eslint support. TypeScript 7 is on npm, and I will fall back to 5.x if tooling is not ready. |
| Styling | Tailwind CSS 4, CSS custom property tokens | Light and dark via `prefers-color-scheme` plus a manual toggle |
| Color math | `culori` 4 | All conversion, gamut mapping, difference, deficiency simulation |
| State | Zustand 5 with `persist` | localStorage, versioned and migrated |
| Validation | Zod 4 | URL params, localStorage payloads, route handler input, imported files |
| UI primitives | Radix UI primitives, `cmdk`, `@dnd-kit`, `lucide-react` | Styled in-house, no visual component kit |
| Fonts | Instrument Sans (UI), JetBrains Mono (values), via `next/font` | Self-hosted, so they work offline |
| Unit tests | Vitest 5 | |
| E2E tests | Playwright | Chromium, Firefox, WebKit plus a mobile viewport |
| URL extraction | `puppeteer-core` + `@sparticuz/chromium` | Node runtime route handler |
| PWA | Serwist | If it does not support the Turbopack build cleanly, a hand-written service worker instead |
| Export | `pdf-lib` (PDF), hand-written ASE and GPL writers, canvas for PNG | All lazy-loaded |
| Package manager | npm | pnpm is not installed here |

## 3. Architecture

```
Browser
├─ Server-rendered shells (metadata, SEO, OG) with client islands for tools
├─ lib/color (pure functions, culori)  ← every tool goes through this
├─ Zustand stores ⇄ localStorage (favorites, projects, history, settings)
├─ URL state (shareable: color, palette, gradient, tool settings)
├─ Web Worker: image decoding and OKLAB k-means
└─ Service worker: offline shell, picker, image tools

Server (only two things)
├─ POST /api/extract   Node function: guarded headless Chromium
└─ OG image routes     next/og, per color and per palette
```

Rules that hold everywhere:

1. `lib/color` is pure and framework-free. Components never call `culori` directly.
2. The picker's color is a color object (any supported space, with alpha).
   Hex is a display and URL format there, never the source of truth, so that
   round trips through sliders do not drift. Palette swatches are canonical
   sRGB hex, because every palette exchange format is sRGB.
3. Out-of-gamut values are gamut-mapped to sRGB for display and flagged in the UI.
4. Anything shareable is fully encoded in the URL. localStorage holds only
   personal collections.
5. No network request is needed for any tool except website extraction.
6. The server never fetches a user-supplied URL outside the guarded extraction path.

### Website extraction security design

The usual "check the hostname, then fetch" approach is not enough, because
Chromium resolves DNS itself (rebinding) and loads subresources and redirects on
its own. So:

- Chromium is launched with `--proxy-server` pointing at a forward proxy that
  runs inside the same function on loopback. **Every** request the browser
  makes, including redirects, subresources, WebSockets and HTTPS `CONNECT`
  tunnels, goes through it.
- The proxy resolves the hostname, rejects any address that is not public
  (loopback, RFC 1918, CGNAT, link-local, `169.254.169.254` and other metadata
  addresses, IPv6 unique-local and link-local, IPv4-mapped IPv6, multicast,
  reserved), and then connects **to the validated IP itself**, so a second DNS
  answer cannot differ.
- Only `http` and `https`, ports 80 and 443. `file:`, `ftp:`, `data:` top-level
  navigations and `chrome:` are refused. QUIC and WebRTC are disabled so nothing
  bypasses the proxy over UDP.
- Limits: navigation timeout, total wall-clock budget, per-response and total
  byte caps enforced in the proxy, capped request count, downloads denied,
  permissions denied, a fresh browser profile per request.
- Input validated with Zod before anything runs. Rate-limited per IP.
- Sites that block automation (403, challenge pages, empty documents) return a
  typed error the UI explains plainly.

The IP classifier and URL validator are pure functions with exhaustive unit tests.

## 4. Routes

| Route | Purpose |
| ----- | ------- |
| `/` | Picker, usable immediately. Formats, names, variations, harmonies. |
| `/color/[hex]` | Page per color: conversions, names, variations, harmonies, contrast, OG image |
| `/palette` | Generator |
| `/palette/[colors]` | Shared palette (`ff6b35-004e89-...`), OG image |
| `/palettes` | Curated library with use and mood filters |
| `/explore` | Named CSS colors, Tailwind, Material, spectrum browser |
| `/image` | Palette from image |
| `/website` | Palette from website URL |
| `/contrast` | WCAG 2.2 and APCA checker |
| `/blindness` | Color vision deficiency simulation |
| `/preview` | UI preview: dashboard, landing page, mobile |
| `/system` | Design system builder |
| `/gradient` | Gradient maker |
| `/export` | Export a palette or system |
| `/interiors` | Room preview, 60-30-10, LRV |
| `/saved` | Favorites and projects |
| `/api/extract` | Website extraction (POST) |
| `sitemap.xml`, `robots.txt`, `manifest.webmanifest` | SEO and PWA |

## 5. Folder structure

```
src/
  app/                    routes, layouts, metadata, OG images, api/extract
  components/
    ui/                   primitives: button, slider, dialog, tabs, toast
    picker/  palette/  image/  website/  tools/  layout/
  lib/
    color/                parse, convert, format, names, harmony, scale,
                          contrast, apca, deficiency, lrv, gamut, distance
    palette/              generate, moods, url codec, history (undo/redo)
    extract/              kmeans, sampling (shared by worker and tests)
    website/              url guard, ip classifier, proxy, browser, analyze, roles
    export/               css, scss, tailwind, tokens, svg, png, pdf, ase, gpl
    storage/              schemas, migrations
  stores/                 zustand stores
  workers/                image.worker.ts
  data/                   curated palettes, css/tailwind/material sets, color names
  styles/                 tokens.css
e2e/                      Playwright specs
context/                  spec files
```

Unit tests sit beside the code as `*.test.ts`.

## 6. Milestones

Your five milestones are kept as written. I added **0** and **6** because the
cross-cutting requirements (shell, command palette, PWA, SEO, Lighthouse,
README) do not belong to any one feature. Each milestone ends with type check,
lint, unit tests, Playwright, `next build`, a commit, and a summary of what to try.

### M0: Foundation
- Scaffold, strict TypeScript, ESLint, Vitest, Playwright, git
- Design tokens, light and dark themes, fonts, app shell and navigation
- `lib/color` core: parse any CSS color, convert, format, gamut-map, with tests
- Command palette and shortcut registry (commands are added per milestone)
- Storage layer with Zod schemas and migrations

### M1: Core picker
- Saturation/lightness area, hue and alpha sliders, all keyboard-operable
- Numeric inputs per format; paste any CSS color anywhere
- EyeDropper API, with an image-based sampler fallback where unsupported
- HEX, RGB, HSL, HSV, HWB, LAB, LCH, OKLAB, OKLCH, CMYK (labelled approximate), one-click copy
- Color names, tints, shades, tones, six harmonies
- `/color/[hex]`

### M2: Palettes
- Generator: spacebar, lock, drag reorder (with keyboard alternative), add/remove, undo/redo
- Generate by mood, harmony or seed
- 200+ curated palettes tagged by use and mood
- Favorites, projects, shareable links
- Explorer: CSS named, Tailwind, Material, spectrum

### M3: Palette from image
- Drag, drop, paste, upload; nothing leaves the browser
- Worker: downsample, k-means++ in OKLAB, 3 to 12 colors with share percentages
- Click the image to sample a pixel

### M4: Palette from website
- `/api/extract` with the security design above
- Computed text, background and border colors plus CSS variables, weighted by
  visible area; near-duplicates merged by OKLAB distance; roles labelled
- Screenshot beside the palette
- Vercel limits checked against current docs; verified on a preview deployment

### M5: Professional tools
- Contrast (WCAG 2.2, APCA) with nearest passing suggestions
- Color blindness simulation
- UI preview (dashboard, landing, mobile; light and dark)
- Design system builder: 50 to 950 OKLCH scales, semantic tokens
- Gradient maker: linear, radial, conic, mesh
- Export: CSS, SCSS, Tailwind, JSON tokens, SVG, PNG, PDF, ASE, GPL
- Interiors: room preview, 60-30-10, LRV estimate, screen-versus-paint note

### M6: Ship
- PWA: installable, picker and image tools offline
- Sitemap, metadata, OG images for colors and palettes
- Accessibility audit (keyboard, screen reader, AA contrast in both themes)
- Lighthouse 90+ in all categories on key routes
- `README.md`: setup, environment variables, Vercel deployment

## 7. Things you should know before approving

These are places where the honest version differs from what a short spec implies.

- **Curated palettes.** I will author the 200+ palettes myself and tag them.
  They are original, not scraped from another site. Tests enforce the count,
  uniqueness and tag coverage.
- **Mesh gradients.** CSS has no mesh gradient. I will build mesh as layered
  radial gradients, which exports as real CSS, plus PNG export. It is an
  approximation of a true mesh and the UI will say so.
- **APCA.** I will use the reference `apca-w3` package unmodified and label the
  result as APCA Lc from the WCAG 3 working draft, not a conformance criterion.
  I will check its license terms before adding it and tell you if they are a problem.
- **CMYK** is a naive device conversion without an ICC profile, labelled approximate.
- **LRV** is estimated from relative luminance (CIE Y). Real paint LRV is
  measured, so it is labelled an estimate.
- **EyeDropper** exists only in Chromium browsers. Safari and Firefox get the fallback.
- **Color names.** CSS names plus the MIT-licensed `color-name-list`, loaded
  lazily because it is large. No Pantone, RAL or NCS data.
- **Tailwind and Material palettes** are included under their MIT and Apache 2.0
  licenses, with attribution.
- **`/color/[hex]`** covers 16.7 million colors, so pages render on demand and
  are cached. The sitemap lists named colors and library palettes, not every hex.
- **Website extraction will fail on some sites** (bot protection, login walls).
  That is reported as a clear error, not hidden.
- **Lighthouse 90+** is a target I will measure and report per route. If a
  route misses, I will tell you the number and the reason.
- **Playwright** needs browser binaries downloaded once (`npx playwright install`).

## 8. Environment variables

| Variable | Required | Purpose |
| -------- | -------- | ------- |
| `NEXT_PUBLIC_SITE_URL` | Production | Canonical URLs, sitemap, OG |
| `CHROME_EXECUTABLE_PATH` | Local only | Local Chrome for the extractor; Vercel uses `@sparticuz/chromium` |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Production, if decision 1 is accepted | Rate-limit counters |
