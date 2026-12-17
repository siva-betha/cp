# Color Toolkit

A free, account-less color toolkit for developers, designers, architects, interior designers, and artists. Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, and `culori`.

Everything runs locally in the browser except website extraction (`POST /api/extract`).

## Features

- **Color Picker (`/`) & Color Detail (`/color/[hex]`)**: 2D saturation/brightness area, hue & opacity sliders, 10 color formats (HEX, RGB, HSL, HSV, HWB, LAB, LCH, OKLAB, OKLCH, approximate CMYK), CSS & descriptive color names, tints/shades/tones, 6 harmonies (OKLCH perceptual & HSL classic), EyeDropper API with image sampler fallback, global paste, and recent colors.
- **Palettes (`/palette`, `/palette/[colors]`, `/palettes`, `/explore`, `/saved`)**: Spacebar generator with lock, drag/keyboard reorder, undo/redo, mood/harmony/seed controls; 224 curated palettes; CSS, Tailwind, Material, and OKLCH spectrum explorer; local favorites and projects.
- **Palette from Image (`/image`)**: Client-side Web Worker k-means++ extraction in OKLAB (3–12 colors) + click-to-sample pixel picker.
- **Palette from Website (`/website`, `POST /api/extract`)**: Headless Chromium routed through an in-process guarding forward proxy (validates resolved IPs, blocks private/loopback/metadata ranges, and connects directly to validated IPs).
- **Professional Tools**: WCAG 2.2 & APCA contrast checker (`/contrast`), color blindness simulator (`/blindness`), UI preview (`/preview`), 50–950 OKLCH design system builder (`/system`), linear/radial/conic/mesh gradient maker (`/gradient`), multi-format export (`/export` — CSS, SCSS, Tailwind, JSON tokens, SVG, PNG, PDF, ASE, GPL), and interiors 60-30-10 & LRV estimator (`/interiors`).
- **PWA & SEO**: Offline service worker (`/sw.js`), `manifest.webmanifest`, `sitemap.xml`, `robots.txt`, and dynamic `next/og` images for `/color/[hex]` and `/palette/[colors]`.

## Local Development

```bash
npm install
npm run dev
```

## Quality Checks

```bash
npm run check      # typecheck + lint + unit tests + production build
npm run e2e        # production build + Playwright E2E & Axe accessibility tests
```

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Production | Canonical URL for metadata, `sitemap.xml`, and `robots.txt` |
| `CHROME_EXECUTABLE_PATH` | Local `/api/extract` | Path to local Chrome/Chromium binary (`@sparticuz/chromium` is used on Vercel) |
| `UPSTASH_REDIS_REST_URL` | Production (optional) | Upstash Redis REST URL for per-IP rate limiting on `/api/extract` |
| `UPSTASH_REDIS_REST_TOKEN` | Production (optional) | Upstash Redis REST token (falls back to in-memory limiter in local dev) |

## Deploying to Vercel

1. Connect the repository to a Vercel project (`vercel link`).
2. Set `NEXT_PUBLIC_SITE_URL` (and optionally `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) in Vercel Environment Variables.
3. Deploy with `vercel --prod` or push to `main`.
