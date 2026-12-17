# Progress Tracker

Update this file after every meaningful implementation change.

## Current Phase

- Planning. Awaiting approval of `PLAN.md`.

## Current Goal

- Get the plan approved and the open questions answered.

## Completed

- 2026-12-16: `PLAN.md`, `CLAUDE.md` and the six context files written.

## In Progress

- None.

## Next Up

- M0 Foundation: scaffold, tooling, tokens, app shell, `lib/color` core, command palette, storage layer.

## Open Questions

1. Rate-limit store for `/api/extract`: Upstash Redis (recommended) or another option? In-memory counters do not work across Vercel function instances.
2. Vercel plan: Hobby or Pro? Sets duration and memory limits for the extractor.
3. Preview deployment access: `vercel login` and `vercel link` on this machine, or a connected Git remote?
4. Product name and production domain.

## Architecture Decisions

- **Colors are objects, not hex strings.** Hex loses precision and cannot hold wide-gamut values, so slider round trips would drift.
- **Only `lib/color` imports culori.** One place to test, and the library can be swapped or patched without touching UI.
- **Chromium is forced through an in-process guarding proxy.** Checking the hostname before navigation does not cover DNS rebinding, redirects or subrequests. The proxy validates the resolved IP and connects to that exact IP.
- **Shareable state lives in the URL, personal collections in localStorage.** Gives sharing without accounts or a database.
- **Milestones 0 and 6 added** around the five requested, for the shell and for PWA, SEO, accessibility and Lighthouse work that spans all features.
- **Radix primitives styled in-house** instead of a pre-styled kit, to keep the interface neutral and the bundle small.

## To Verify During Build

- TypeScript major supported by Next.js and typescript-eslint at scaffold time (M0)
- Serwist support for the Turbopack build (M6)
- `apca-w3` license terms (M5)
- Current Vercel function size, duration and memory limits (M4)
- `@sparticuz/chromium` version matching the installed `puppeteer-core` (M4)

## Session Notes

- Working directory was empty and not a git repository at planning time.
- Node 22.22.1, npm 9.2.0. pnpm is not installed, so the project uses npm.
- Nothing has been scaffolded or installed yet.
