# Architecture Context

## Stack

| Layer | Technology | Role |
| ----- | ---------- | ---- |
| Framework | Next.js 16 (App Router) + TypeScript strict | Routing, server-rendered shells, metadata, OG images, one route handler |
| UI | Tailwind CSS 4 + Radix primitives + cmdk + dnd-kit | Token-based styling, accessible primitives, command palette, drag and drop |
| Color | culori | All conversion, gamut mapping, difference and deficiency math |
| State | Zustand + persist | Client state and localStorage collections |
| Validation | Zod | Every external input |
| Extraction (image) | Web Worker | Decoding and OKLAB k-means off the main thread |
| Extraction (website) | puppeteer-core + @sparticuz/chromium | Headless render in a Node function |
| Rate limiting | Upstash Redis (pending approval), in-memory locally | Per-IP counters for `/api/extract` only |
| PWA | Serwist or hand-written service worker | Offline shell, picker, image tools |
| Tests | Vitest, Playwright | Unit and end-to-end |
| Auth | None | No accounts |
| Database | None | No user data is stored server-side |

## System Boundaries

- `src/app` — routes, layouts, metadata, OG images, `api/extract`. Composition only, no color math.
- `src/components` — React UI. Owns DOM, pointer and keyboard interaction. Calls `lib` and stores.
- `src/lib/color` — pure color functions. The only module that imports `culori`.
- `src/lib/palette` — generation, mood rules, URL codec, undo/redo history. Pure.
- `src/lib/extract` — k-means and sampling. Pure, used by the worker and by tests.
- `src/lib/website` — URL guard, IP classifier, guarding proxy, browser control, page analysis, role labelling. Server only.
- `src/lib/export` — one serializer per format. Pure functions returning strings or bytes.
- `src/lib/storage` — Zod schemas and migrations for persisted data.
- `src/stores` — Zustand stores. The only code that reads or writes localStorage.
- `src/workers` — worker entry points. Thin wrappers over `lib/extract`.
- `src/data` — static data sets: curated palettes, CSS, Tailwind and Material colors, color names.

## Storage Model

- **URL**: anything shareable. Current color, palette, gradient, tool settings. Compact, validated on read.
- **localStorage**: personal collections and preferences. Favorites, projects, recent colors, theme. Versioned, validated and migrated on read; corrupt data is discarded, never trusted.
- **Memory**: undo/redo history, uploaded images, worker results. Uploaded images are never persisted or sent anywhere.
- **Server**: nothing persisted. Extraction results and screenshots are returned in the response and not stored. Rate-limit counters hold a hashed IP and a count with a short expiry.

## Auth and Access Model

- No authentication. Every feature is available to every visitor.
- Data in localStorage belongs to the browser profile.
- A shared link carries its full state. Anyone with the link sees the same palette. Nothing is looked up server-side.
- `/api/extract` is public and protected by input validation, network guards and per-IP rate limiting.

## Website Extraction Path

1. Validate the body with Zod: `http` or `https` URL, length cap, no credentials in the URL, port 80 or 443.
2. Check the rate limit for the client IP.
3. Start an in-process forward proxy on loopback.
4. Launch Chromium with `--proxy-server` set to that proxy, QUIC and WebRTC disabled, a fresh profile, downloads and permissions denied.
5. For each request and each `CONNECT`, the proxy resolves the host, rejects non-public addresses, and connects to the validated IP. It enforces per-response and total byte caps and a request count cap.
6. Navigate with a timeout inside an overall wall-clock budget below the function limit.
7. In the page: collect computed text, background and border colors weighted by visible area, plus CSS custom properties that parse as colors.
8. On the server: merge near-duplicates by OKLAB distance, label roles, take a screenshot, return JSON.
9. Always close the browser and proxy, including on error and timeout.

## Invariants

1. Only `src/lib/color` imports `culori`. Everything else uses its API.
2. `src/lib/**` has no React, DOM or `window` access, except `lib/website`, which is server-only and never imported by client code.
3. The picker's source of truth is a color object with alpha, never a hex string. Palette swatches are canonical lowercase `#rrggbb`, because every palette exchange format is sRGB; math on them converts to OKLCH or OKLAB first.
4. Colors outside sRGB are gamut-mapped for display and the UI indicates it.
5. No tool except website extraction makes a network request with user content. Images never leave the browser.
   Tool pages are fully static: shareable URL state is read and written on the client, never through server `searchParams`.
6. The server fetches user-supplied URLs only through the guarded extraction path. Chromium has no network route that bypasses the guarding proxy.
7. Non-public IP addresses are refused after DNS resolution, for the first request, every redirect and every subrequest.
8. Request handlers always finish within the platform time limit and release the browser.
9. Every external input is parsed with Zod before use.
10. Shareable state round-trips through the URL without loss.
11. Interface colors come from tokens. User colors never restyle the interface chrome.
12. No proprietary color library data is included.
