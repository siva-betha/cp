# Color Toolkit

Free, account-less color tool. Next.js 16.5 App Router on Vercel. Everything
runs in the browser except website extraction.

@AGENTS.md

## Rules that break the build or lint if ignored

This project runs Next.js 16.5 with Cache Components and Partial Prefetching on.

- Never export `runtime`, `dynamic`, `revalidate`, `fetchCache` or `dynamicParams`
  from a route file. `maxDuration` is allowed.
- A Client Component that calls `useSearchParams()`, `usePathname()` or
  `useParams()` must be rendered inside a `<Suspense>` boundary.
- Never call `Date.now()`, `new Date()`, `Math.random()` or `crypto.randomUUID()`
  while rendering, on the server or the client. Use an event handler or an effect.
- `react-hooks/set-state-in-effect` is a lint error. Do not call a React state
  setter synchronously inside an effect. For browser-only values (localStorage,
  matchMedia, location) use `useSyncExternalStore`, a Zustand store, or derive
  the value during render.
- `params` and `searchParams` are Promises. In a dynamic route do not await
  `params` at the top of the page: pass the promise to a child inside
  `<Suspense>`, and export `generateStaticParams` returning at least one value.
- `error.tsx` receives `{ error, retry }`.
- `next/dynamic` with `ssr: false` only works inside a Client Component.
- After navigating away a page stays mounted but hidden, and its effects are
  cleaned up and re-run on return. Add global listeners in effects and remove
  them in the cleanup.
- Tool pages stay fully static. Read shareable URL state on the client with the
  hooks in `src/hooks/`, not with `searchParams` on the server.
- The default Tailwind color palette is removed. `bg-gray-100` and similar do
  not exist. Use the token utilities below.

More detail: [context/nextjs-notes.md](context/nextjs-notes.md) is a one-line
index of facts extracted from the bundled docs, and
[context/nextjs-notes-detail.md](context/nextjs-notes-detail.md) has the how-to
and code for each fact under the same number. Search them before writing
routes, layouts, metadata or config. The docs in `node_modules/next/dist/docs/`
win if they disagree.

## Read first

- [PLAN.md](PLAN.md): milestones and decisions
- [context/project-overview.md](context/project-overview.md): what is in and out of scope
- [context/architecture.md](context/architecture.md): boundaries and invariants
- [context/code-standards.md](context/code-standards.md)
- [context/ui-context.md](context/ui-context.md): tokens, type, layout
- [context/ai-workflow-rules.md](context/ai-workflow-rules.md): how to work
- [context/progress-tracker.md](context/progress-tracker.md): current state

## Commands

```bash
npm run dev          # dev server
npm run typecheck    # next typegen && tsc --noEmit
npm run lint         # eslint
npm run test         # vitest run
npx vitest run src/lib/color   # run one folder or file
npm run e2e          # next build && playwright test
npm run e2e:only     # playwright test against an existing build
npm run build        # next build
npm run format       # prettier --write .
npm run check        # typecheck + lint + test + build
```

This machine is short on memory. Run one heavy command at a time. When several
agents work at once, only the agent told to do so runs `next build`, `next dev`
or Playwright; everyone else runs `npm run typecheck`, `npm run lint` and their
own test files.

## Tests

- `*.test.ts` runs in Node. `*.test.tsx` and `*.dom.test.ts` run in jsdom.
- Tests sit beside the code they test.
- Playwright specs live in `e2e/` and run against the production build. Hidden
  previous pages stay in the DOM, so prefer `getByRole` locators.

## Workflow

- One milestone at a time, in the order in PLAN.md.
- After each milestone: all checks green, commit, summarize what the user can try.
- No placeholder buttons, fake data or TODO features. If something cannot be
  built well, say so and record it in the progress tracker.
- Do not invent product behavior. If the spec is silent, add an open question
  to the progress tracker.

## Conventions

- TypeScript strict. No `any`, no non-null `!` without a comment saying why it is safe.
- All color math goes through `src/lib/color`. Nothing else imports `culori`
  (ESLint enforces this).
- The picker's color is a `Color` object from `src/lib/color` (any supported
  space, with alpha). Hex is a display and URL format there, never the source of truth.
- Palette swatches are canonical lowercase `#rrggbb` (`Hex`), because every
  palette exchange format is sRGB. Math on them converts to OKLCH or OKLAB first.
- `src/lib/**` is pure: no React, no DOM, no `window`. Browser access lives in
  components, hooks, stores and workers. `src/lib/website` is server-only.
- Every function in `lib/color`, `lib/palette`, `lib/extract`, `lib/website`
  and `lib/export` has unit tests beside it.
- Validate with Zod at every boundary: URL params, localStorage, file imports,
  route handler input.
- Server components by default. `"use client"` only where interactivity needs it.
- Heavy code (PDF, color name list, image worker) is loaded on demand.
- No proprietary color libraries (Pantone, RAL, NCS).

## Styling

- Interface colors come only from the tokens in `src/styles/tokens.css`, exposed
  as Tailwind utilities: `bg-canvas`, `bg-surface`, `bg-raised`, `bg-hover`,
  `text-fg`, `text-muted`, `bg-accent`, `text-on-accent`, `border-line`,
  `border-line-strong`, `text-error`, `text-success`, `bg-overlay`. Also
  `checkerboard` (transparency backdrop) and `tabular` (tabular numbers).
- User colors are data. Apply them with inline `style`, never with class names.
- No decorative gradients, shadows or tints in the interface.
- Radius: `rounded-sm` 4px, `rounded-md` 6px controls and swatches,
  `rounded-lg` 8px panels, `rounded-xl` 12px dialogs.
- Mobile-first. Touch targets at least 44px. Color values in `font-mono tabular`.
- Reusable primitives live in `src/components/ui`. Check there before writing a new one.

## Accessibility

- Every control works by keyboard, has a visible focus ring and an accessible name.
- Custom sliders follow the ARIA slider pattern (arrows, Shift for big steps,
  Home, End, `aria-valuetext`).
- Drag and drop always has a keyboard alternative.
- Never convey information by color alone. A swatch always carries a text value.

## Security

`/api/extract` is the only code that fetches user-supplied URLs. Any change
under `src/lib/website` must keep the guarantees in
[context/architecture.md](context/architecture.md) and their tests. Never add
another server-side fetch of a user-supplied URL.

## Commits

Conventional style: `feat(picker): ...`, `fix(extract): ...`, `test: ...`, `docs: ...`.
