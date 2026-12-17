# Next.js notes (detail)

Same facts as [nextjs-notes.md](nextjs-notes.md), with how-to, code and source doc paths (relative to `node_modules/next/dist/docs/`). Search this file by fact number or keyword.

## rendering

### 1. cacheComponents: what it changes

With cacheComponents: true, Partial Prerendering is the default: every route is prerendered into a static shell, nothing async is cached unless marked with "use cache", and anything that cannot finish during prerender must be explicitly cached or placed behind <Suspense>.

The flag unifies the old `ppr`, `useCache` and `dynamicIO` flags (stabilized top-level in 16.0.0). `experimental.ppr` and the `experimental_ppr` segment export are removed. `fetch` is uncached unless inside a `use cache` scope; `unstable_noStore` is unnecessary. Reading `cookies()` no longer makes the whole route dynamic; only the Suspense-wrapped subtree streams. Keep the scaffold config as is:
```ts
const nextConfig: NextConfig = { cacheComponents: true, partialPrefetching: true }
```

Sources: app/api-reference/config/next-config-js/cacheComponents.md, app/getting-started/caching.md, app/guides/migrating-to-cache-components.md (confidence: high)

### 2. cacheComponents: prerendered vs deferred

The static shell contains synchronous/pure work, module imports, `use cache` results with a long enough lifetime, and Suspense fallbacks; runtime APIs (cookies, headers, searchParams, unknown params), uncached async I/O and io()/connection() are deferred to request time behind their fallback.

Pure computation (for example culori color math) and `fs.readFileSync` are 'predictable values' and prerender automatically with no directive. `await readFile()` inside a component counts as uncached data: read it at module scope, or wrap in `use cache`, or put it behind Suspense. `<Suspense>` does not itself make a component dynamic: purely synchronous children still complete during prerender. `params` not returned by `generateStaticParams` are runtime data.

Sources: app/getting-started/caching.md, app/api-reference/file-conventions/dynamic-routes.md (confidence: high)

### 3. cacheComponents: errors and where they surface

Violations surface as named insights/errors: blocking-route ("Uncached data was accessed outside of `<Suspense>`"), blocking-prerender-runtime, blocking-prerender-dynamic, blocking-prerender-client-hook, blocking-prerender-metadata-runtime/-dynamic, and blocking-prerender-random / -current-time / -crypto (each with a -client variant).

Titles: "Next.js encountered runtime data during prerendering or a navigation", "Next.js encountered uncached data during prerendering or a navigation", "Next.js encountered URL data in a Client Component outside of Suspense", "Next.js encountered runtime data in generateMetadata()", "Next.js encountered the unstable value Date.now() while prerendering" (also Math.random(), crypto.randomUUID(), and '... in a Client Component'). The prerenderer walks up to the nearest Suspense boundary; 'If none is found, the build fails with a blocking route error'. In dev the offending route still returns 200 with HTML: insights appear only in the dev overlay, the dev-server log, or the MCP `get_errors` tool. For build-only failures run `next build --debug-prerender` (optionally `--debug-build-paths /route`).

Sources: messages/instant-navigation-validation.md, messages/blocking-route.md, messages/blocking-prerender-runtime.md, app/guides/streaming.md, app/guides/migrating-to-cache-components.md (confidence: high)

### 4. cacheComponents: instant-navigation validation level

Instant-navigation validation runs by default for every Page and Default segment in development only (level 'warning'); it does not fail the build, but static-shell prerender errors and synchronous-IO errors do.

`export const instant = false` on a page/layout opts that segment out of validation (and, when it is the highest `instant` in the tree, out of the non-empty static shell check) but does NOT clear Date/Math.random/crypto prerender errors and does not disable prerendering. App-wide opt-out of implicit validation:
```ts
experimental: { instantInsights: { validationLevel: 'manual-warning' } }
```
Validation is skipped for a request when dev caches are bypassed (browser DevTools 'Disable cache', hard refresh, Draft Mode, Playwright request interception), so absence of an insight under those conditions proves nothing.

Sources: app/api-reference/file-conventions/route-segment-config/instant.md, messages/cache-bypass-in-dev.md, messages/blocking-prerender-current-time.md, app/guides/instant-navigation.md (confidence: high)

### 5. Dynamic routes: generateStaticParams is required for on-demand caching

Under Cache Components a dynamic route is only stored after its first request (ISR) if it exports generateStaticParams, and that function must return at least one param: an empty array is a build error (empty-generate-static-params).

'Removing the export opts the route out of ISR, so Next.js renders it on every request, even when it uses `use cache` for data.' Returning `[]` (the Next 14/15 idiom for 'all paths at runtime') now errors. For /color/[hex] return a small real sample, not all 16.7M values:
```tsx
export function generateStaticParams() {
  return [{ hex: '000000' }, { hex: 'ffffff' }, { hex: 'ff0000' }]
}
```
A placeholder param handled with `notFound()` is allowed but 'prevents build time validation from working effectively'. `generateStaticParams` is not re-run during revalidation; in `next dev` it runs when you navigate to the route.

Sources: app/api-reference/functions/generate-static-params.md, app/guides/migrating-to-cache-components.md, messages/empty-generate-static-params.md (confidence: high)

### 6. Dynamic routes: behaviour for unknown params

With cacheComponents and partialPrefetching both true, a URL whose params were not listed is served the route's App Shell (Suspense fallbacks) immediately, rendered in the background with the real params, and stored so later visits get the upgraded result.

This requires awaiting `params` INSIDE a Suspense boundary. Without Partial Prefetching the rule inverts: params must be awaited OUTSIDE any Suspense (including `loading.tsx`) or Next.js keeps serving the shared fallback and never creates a URL-specific entry. The App Shell for unlisted params is served from 16.3 on. If every data access is cached (or pure) and params are resolved, the upgrade produces a fully static page. Build output marks routes `○` Static, `◐` Partial Prerender, `ƒ` Dynamic.

Sources: app/guides/incremental-static-regeneration-cache-components.md, app/getting-started/caching.md, app/guides/keeping-pages-static.md, app/api-reference/file-conventions/metadata/sitemap.md (confidence: high)

### 7. Dynamic routes: required page shape

The page component must not await params at the top; pass the params promise into a Suspense-wrapped child and await it there, even for values covered by generateStaticParams.

```tsx
import { Suspense } from 'react'
export default function Page({ params }: PageProps<'/color/[hex]'>) {
  return (
    <Suspense fallback={<ColorSkeleton />}>
      <ColorDetails params={params} />
    </Suspense>
  )
}
async function ColorDetails({ params }: Pick<PageProps<'/color/[hex]'>, 'params'>) {
  const { hex } = await params
  // validate, then render
}
```
`params.then(({ hex }) => <X hex={hex} />)` inline inside the boundary is also documented. Awaiting above the boundary ties the App Shell to one URL and raises the dev-only insight 'Next.js encountered URL data outside of Suspense' (instant-shell-url-data); generateStaticParams does not resolve that insight. Same rule applies in layouts.

Sources: app/guides/incremental-static-regeneration-cache-components.md, app/guides/adopting-partial-prefetching.md, messages/instant-shell-url-data.md, app/api-reference/file-conventions/dynamic-routes.md (confidence: high)

### 8. Dynamic routes: build validation covers sample params only

Build-time validation only executes code paths reached by the params returned from generateStaticParams; other params are validated on their first request and can fail at runtime.

If some hex/palette values take a branch that reads a runtime API without Suspense, or uncached data without Suspense or `use cache`, that request errors in production while the build passes. Choose sample params that exercise every branch (for example a valid color, and a multi-color palette), and keep branches structurally identical.

Sources: app/api-reference/file-conventions/dynamic-routes.md, messages/empty-generate-static-params.md (confidence: high)

### 9. Dynamic routes: ensureStatic = 'navigation' alternative

Exporting ensureStatic = 'navigation' (16.4+) makes the first request for an unlisted param wait for the complete static page instead of streaming a fallback, and fails the build if anything in the route needs request-time rendering.

```tsx
export const ensureStatic = 'navigation'
```
Requires `generateStaticParams` returning at least one complete param set, else: `Error: Page "/guides/[id]": `ensureStatic = "navigation"` requires an exported `generateStaticParams()` function.` Uncached/runtime data anywhere (even inside Suspense, even with `instant = false`) fails with `Route "...": Next.js encountered uncached or runtime data on a route that must be fully static.` Also rejected: `use cache` scopes with expire < 5 min, stale < 30 s or revalidate 0. Client hooks `useParams()`/`useSearchParams()` and `use(browser())` inside Suspense remain allowed. Values: 'auto' | 'shell' | 'prefetch' | 'navigation' | false; a child may be stricter than a parent, never weaker. Only valid with cacheComponents; not exportable from a Client Component.

Sources: app/api-reference/file-conventions/route-segment-config/ensureStatic.md, app/guides/keeping-pages-static.md, messages/generate-static-params.md (confidence: high)

### 10. cacheLife profiles and prerender thresholds

Preset cacheLife profiles are default, seconds, minutes, hours, days, weeks and max; a use cache scope with revalidate 0 or expire under 5 minutes is excluded from prerenders, and stale under 5 minutes keeps it out of the App Shell.

stale/revalidate/expire: default 5m/15m/never; seconds 30s/1s/1m; minutes 5m/1m/1h; hours 5m/1h/1d; days 5m/1d/1w; weeks 5m/1w/30d; max 5m/30d/1y. Only `seconds` is short-lived among presets. Omitting `cacheLife` applies `default` implicitly; docs recommend an explicit call in every scope:
```ts
import { cacheLife } from 'next/cache'
async function getX() { 'use cache'; cacheLife('max'); /* ... */ }
```
`cacheLife` throws outside a cache scope or at module scope. A short-lived cache nested in an outer `use cache` without explicit `cacheLife` errors during prerender. Custom profiles go in `next.config.ts` under `cacheLife: { name: { stale, revalidate, expire } }`. Client router enforces a 30 s minimum stale.

Sources: app/api-reference/functions/cacheLife.md, app/getting-started/revalidating.md, messages/nested-use-cache-no-explicit-cachelife.md (confidence: high)

### 11. notFound(): where and how

dynamicParams is unavailable under Cache Components, so invalid params must be rejected by calling notFound() in the render path of a Server Component (or in a Server Function or Route Handler).

`notFound()` throws `NEXT_HTTP_ERROR_FALLBACK;404`, so: call it in a component or a function the component awaits; a call in an un-awaited promise renders nothing (dev logs `unhandledRejection: NEXT_HTTP_ERROR_FALLBACK;404`); a surrounding `try/catch` swallows it (use `unstable_rethrow`); no `return` needed (return type `never`). Add `app/color/[hex]/not-found.tsx` for the UI. Errors thrown inside a `use cache` function are re-serialized, so do validation and `notFound()` outside cached scopes and return plain values such as `{ ok: false }` from cached helpers.
```tsx
async function ColorDetails({ params }) {
  const { hex } = await params
  const parsed = hexSchema.safeParse(hex)
  if (!parsed.success) notFound()
}
```

Sources: app/api-reference/functions/not-found.md, app/api-reference/file-conventions/route-segment-config/dynamicParams.md, app/api-reference/directives/use-cache.md (confidence: high)

### 12. notFound(): HTTP status under Cache Components

A notFound() that runs at request time inside the page returns HTTP 200 with the not-found UI and an injected noindex meta tag, because the prerendered shell has already started the response; a real 404 status needs the check to run during prerendering or in Proxy.

'A request-time check inside the page runs after the shell is sent, even when the shell is empty and the route sets `instant = false`, so the status remains `200`.' Crawlers may label these soft 404s; `noindex` keeps them out of results. For a true 404 on malformed `/color/[hex]` or `/palette/[colors]` URLs, validate the path cheaply in `proxy.ts` and return a 404 response or rewrite to a not-found route (keep Proxy checks fast). Params listed in `generateStaticParams` that call `notFound()` during build prerender keep the 404 status.

Sources: app/api-reference/file-conventions/loading.md, app/guides/streaming.md, app/api-reference/file-conventions/not-found.md, app/api-reference/file-conventions/proxy.md (confidence: high)

### 13. searchParams on the server

The page searchParams prop is a Promise and runtime data: awaiting it outside a Suspense boundary blocks the static shell, and it cannot be read inside a use cache scope.

Pass the promise down and await inside Suspense:
```tsx
export default function Page({ searchParams }: PageProps<'/contrast'>) {
  return <Suspense fallback={<Skeleton />}><Tool searchParams={searchParams} /></Suspense>
}
```
Layouts never receive `searchParams`. The resolved value is a plain object, not `URLSearchParams`. A Client Component can unwrap the promise with `use(searchParams)` but must itself be inside Suspense. Reading `params`/`searchParams` in `generateMetadata` is also runtime data. For this project's tool pages the simplest compliant design is to not touch `searchParams` on the server at all and read the URL on the client.

Sources: app/api-reference/file-conventions/page.md, app/guides/migrating-to-cache-components.md, messages/blocking-prerender-runtime.md, app/api-reference/functions/use-search-params.md (confidence: high)

### 14. useSearchParams() requires Suspense

Under Cache Components every Client Component that calls useSearchParams() must be rendered inside a <Suspense> boundary placed above it, otherwise the production build fails.

Failure: build error 'Missing Suspense boundary with useSearchParams' (missing-suspense-with-csr-bailout) / 'Next.js encountered URL data in a Client Component outside of Suspense'. In `next dev` routes render on demand so the hook does not suspend and it appears to work; only `next build` catches it. Effect when wrapped: the subtree up to the boundary is client-rendered and the FALLBACK is what ships in the HTML (so give tools a layout-matching skeleton, and keep indexable content outside). `"use client"` at the top of a page does not exempt it. On client navigations the hook resolves synchronously, so page load and navigation show different initial UI.
```tsx
<Suspense fallback={<ContrastSkeleton />}><ContrastTool /></Suspense>
```

Sources: app/api-reference/functions/use-search-params.md, messages/missing-suspense-with-csr-bailout.md, messages/blocking-prerender-client-hook.md, app/guides/instant-navigation.md (confidence: high)

### 15. usePathname/useParams in shared layouts

usePathname, useParams, useSelectedLayoutSegment and useSelectedLayoutSegments suspend during prerender whenever the route below has dynamic params that are not yet known, so a nav or header in the root layout that uses them must be wrapped in Suspense or the build fails.

Because the app has `/color/[hex]` and `/palette/[colors]`, an active-link indicator in the shared header suspends while Next.js generates those routes' shells. Push the hook into the smallest leaf and wrap only that:
```tsx
<Link href="/contrast">Contrast<Suspense fallback={null}><ActiveDot href="/contrast" /></Suspense></Link>
```
The fallback must be deterministic and must not render `{children}`. The active state is not in the static shell; it appears after hydration (use an inline pre-paint script if the flash matters).

Sources: app/guides/migrating-to-cache-components.md, messages/blocking-prerender-client-hook.md (confidence: high)

### 16. Writing URL state without navigation

window.history.pushState and replaceState are integrated with the Next.js router, so tool state can be written to the query string without a navigation and components using useSearchParams/usePathname update.

```ts
const p = new URLSearchParams(window.location.search)
p.set('fg', '112233')
window.history.replaceState(null, '', `?${p.toString()}`)
```
`window.location` updates synchronously, while `useSearchParams`/`usePathname` update in a React Transition, so local state set in the same handler can appear first. Docs advise: when an event handler is the only place the URL is needed, read `window.location` in the handler instead of calling the hooks, because both hooks affect prerendering.

Sources: app/getting-started/linking-and-navigating.md, app/guides/single-page-applications.md (confidence: high)

### 17. Browser-only client components

To keep a Client Component out of server prerendering (for example one whose first render depends on localStorage), call use(browser()) from react-dom inside it and wrap it in Suspense; a Suspense boundary alone does not disable server rendering.

```tsx
'use client'
import { use } from 'react'
import { browser } from 'react-dom'
export function Favorites() {
  use(browser('Favorites are stored in localStorage.'))
  const [items] = useState(() => JSON.parse(localStorage.getItem('fav') ?? '[]'))
}
```
The `browser` API ships in React 19.3. The module is still imported on the server, so libraries that touch `window` at import time need `next/dynamic(() => import('./x'), { ssr: false, loading })` instead. The fallback becomes the initial HTML (what non-JS crawlers see); if the component is the likely LCP element, prerender it instead.

Sources: app/guides/single-page-applications.md, messages/static-route-runtime.md, app/guides/preventing-flash-before-hydration.md (confidence: high)

### 18. Date/random/crypto in Server Components

Date.now(), Date(), new Date(), Math.random(), crypto.randomUUID() and crypto.getRandomValues() are prerender errors in Server Components unless the read is deferred with await io() (or connection()) inside Suspense, or captured inside a use cache scope.

```tsx
import { io } from 'next/cache'
async function Now() { await io(); return <p>{new Date().toISOString()}</p> } // wrap in <Suspense>

async function getYear() { 'use cache'; cacheLife('max'); return new Date().getFullYear() }
```
`io()` was added in 16.3, is preferred over `connection()` (from `next/server`), and resolves immediately inside cache scopes; `connection()` throws inside a cache scope. `performance.now()` is exempt (telemetry). `instant = false` does not clear these errors. After awaiting `cookies()`/`headers()` an uncached time/random read can still error under Partial Prefetching: add `await io()` first. `react-hooks/purity` still flags the call; disable per line.

Sources: app/getting-started/caching.md, app/api-reference/functions/io.md, app/api-reference/functions/connection.md, messages/blocking-prerender-current-time.md (confidence: high)

### 19. Date/random/crypto in Client Components

The same restriction applies to Client Components during render because they are server-rendered on first load: an inline Math.random(), Date.now() or crypto.randomUUID() needs a Suspense boundary above the component, or must move into an effect or event handler.

Directly relevant to the palette generator (random initial palette), generated ids and timestamps. `useState(() => Math.random())` still runs during render on the server. Recommended: deterministic initial state, randomize in the spacebar/click handler, or after mount:
```tsx
useEffect(() => { startTransition(() => setPalette(randomPalette())) }, [])
```
A boundary returned by the same component after the call is too late; it must be in the parent. Suspense fallbacks, `loading.tsx`, `error.tsx`, `not-found.tsx` and `global-error.tsx` must be deterministic too. Inline random values also cause hydration mismatches.

Sources: messages/blocking-prerender-random-client.md, messages/blocking-prerender-crypto-client.md, messages/blocking-prerender-current-time.md (confidence: high)

### 20. partialPrefetching: definition and config rules

partialPrefetching: true (introduced 16.3.0) makes <Link> prefetch one reusable App Shell per route instead of a prefetch per link; it requires cacheComponents, and next dev/next build throw at config validation without it.

Leaving it unset behaves like `false` and logs a warning when `cacheComponents` is on. `false` exists only for apps that adopted Cache Components before 16.3. 'Both features will be enabled everywhere in the next major release, and the options will be removed.' The App Shell holds static content plus cached content whose `stale` is at least 5 minutes and that does not depend on URL data; `params`/`searchParams`-dependent content resolves after navigation by default. It also enables serving and upgrading App Shells for unlisted params (ISR).

Sources: app/api-reference/config/next-config-js/partialPrefetching.md, app/glossary.md, app/guides/adopting-partial-prefetching.md (confidence: high)

### 21. partialPrefetching: <Link prefetch> semantics

With Partial Prefetching a default <Link> prefetches only the shared App Shell; prefetch={true} additionally resolves that link's params/searchParams and the cached content behind them at the cost of one server invocation per visible link.

`prefetch` values: `'auto'` / `'shell'` / `null` (default), `true` / `'prefetch'`, `'navigation'` (also renders content deferred with `navigation()`), `false`. For conditionals use `prefetch={cond ? true : 'auto'}`. `router.prefetch(href)` fetches only the shell; `router.prefetch(href, { kind: 'full' })` requests the per-link stage. A grid of many swatch/palette links with `prefetch={true}` makes one server request per card as it scrolls into view and, for unlisted params, starts the background ISR render: prefer the default or a hover-triggered prefetch. Fully static destinations are served from the static cache. Prefetching is production-only; it does not run in `next dev`.

Sources: app/api-reference/components/link.md, app/guides/optimizing-prefetching.md, app/guides/adopting-partial-prefetching.md, app/guides/incremental-static-regeneration-cache-components.md (confidence: high)

### 22. partialPrefetching: constraints and diagnostics

The only errors tied to Partial Prefetching are the config-validation throw without cacheComponents; its route-level diagnostics (instant-shell-url-data and instant-link-prefetch-partial) are development-only insights that never block the build.

'Both insights are development-only and never block the build.' Requirement on routes: read `params`/`searchParams` inside Suspense so the shell is URL-independent. `cookies()`/`headers()` do not trigger the URL-data insight (they are session data and are included in a per-session shell). No ESLint rule for Partial Prefetching is documented. Verify with the DevTools Navigation Inspector ('Pause on navigations') or `instant()` from `@next/playwright` against a production build.

Sources: app/guides/adopting-partial-prefetching.md, messages/instant-shell-url-data.md, app/api-reference/config/next-config-js/partialPrefetching.md, app/guides/instant-navigation.md (confidence: high)

### 23. Per-route exports: instant, prefetch, ensureStatic

Per-route control exists through three segment exports that only work with cacheComponents: instant (replaces unstable_instant, 16.3), prefetch (replaces unstable_prefetch, 16.3) and ensureStatic (new in 16.4).

```ts
export const instant = false            // true | false | { level: 'warning' }
export const prefetch = 'force-disabled' // 'partial' | 'force-disabled'; never write 'auto'
export const ensureStatic = 'shell'      // 'auto' | 'shell' | 'prefetch' | 'navigation' | false
```
None can be exported from a `'use client'` module (instant throws; ensureStatic throws; prefetch cannot be used): keep `page.tsx` a Server Component that renders the client tool. `prefetch = 'partial'` is redundant when the global flag is on. `instant = false` on a layout does not opt out child pages. Stage-deferral functions `prefetch()` and `navigation()` are imported from `next/cache`; a page that both exports `prefetch` and calls the function must alias the import.

Sources: app/api-reference/file-conventions/route-segment-config/instant.md, app/api-reference/file-conventions/route-segment-config/prefetch.md, app/api-reference/file-conventions/route-segment-config/ensureStatic.md, app/guides/optimizing-prefetching.md (confidence: high)

### 24. Route segment config under Cache Components

With cacheComponents enabled, dynamic, revalidate and fetchCache exports error; dynamicParams and runtime are unsupported and must be removed (including runtime = 'nodejs'); maxDuration remains supported; preferredRegion is deprecated.

'After enabling the flag, route segments that still export `dynamic`, `revalidate`, or `fetchCache` will error.' 'Remove any `runtime` export, including `runtime = 'nodejs'` and the deprecated `runtime = 'edge'`.' This applies to Route Handlers too. For `/api/extract`:
```ts
// app/api/extract/route.ts
export const maxDuration = 60
export async function POST(request: Request) { /* puppeteer */ }
```
Do NOT add `export const runtime = 'nodejs'` or `export const dynamic = 'force-dynamic'` (habits from Next 14/15). Node.js is the default and only runtime; POST handlers are never cached or prerendered. Replacements: force-dynamic -> delete; force-static/revalidate -> `use cache` + `cacheLife`. Page/layout files may only export the default component and recognized config names (invalid-segment-export).

Sources: app/api-reference/file-conventions/route-segment-config/index.md, app/api-reference/file-conventions/route-segment-config/runtime.md, app/api-reference/file-conventions/route-segment-config/maxDuration.md, app/guides/migrating-to-cache-components.md, app/api-reference/file-conventions/route.md, app/getting-started/route-handlers.md (confidence: high)

### 25. loading.tsx and Suspense with large client tools

Under Cache Components loading.tsx is just a regular Suspense boundary around the page (and not-found and nested layouts, not the same-segment layout), and a high boundary turns the whole page into one skeleton, so the docs recommend granular Suspense close to the suspending component.

Client Components are server-rendered into the static shell unless something in them suspends (useSearchParams, unknown-param hooks, `use(browser())`, inline random/time). So for a mostly static tool page: keep headings/intro/SEO text outside the boundary and wrap only the interactive tool with a skeleton that reserves its final size (CLS). 'A `<Suspense>` boundary placed around the whole page body can pass validation with an empty shell, which defeats the point.' Use `fallback={null}` only for things with no visual footprint. Keep the layout container outside the boundary so skeleton and final UI share it.

Sources: app/api-reference/file-conventions/loading.md, app/guides/streaming.md, app/guides/optimizing-the-static-shell.md, messages/blocking-prerender-client-hook.md, app/api-reference/file-conventions/layout.md (confidence: high)

### 26. Suspense fallbacks: direct visit vs client navigation

A Suspense boundary covers a direct page load from the document root, but on a client navigation only boundaries below the layout shared by the source and destination apply, so each route needs its own boundary in the page, not only in the root layout.

Validation checks both paths independently; a page can pass the page-load check and still be flagged for client navigations. Also, on HTML-heavy pages React may show a fallback even around fully static content on a direct visit, and reveals content at most once every 300 ms, so every fallback you add must be one you are willing to show (check with network throttling). Client navigations render from the RSC payload and never show a fallback for static content.

Sources: app/guides/instant-navigation.md, app/guides/streaming.md (confidence: high)

### 27. use cache: cache key

A use cache entry is keyed by the function's ID, its serializable arguments or props, any closed-over variables, a hash of the function's module and imports plus the Next.js version, and the runtime environment variables it reads.

Different `hex` arguments therefore produce separate entries, and editing the cached code or upgrading Next.js invalidates them. The implementation hash is computed in Turbopack production builds; in dev, with webpack, or with non-analyzable `process.env[key]` reads the build ID is used instead, so each build invalidates everything. When `generateMetadata` with `'use cache'` reads `params`, 'the params become part of the cache key automatically'. `children` and other JSX slots pass through without affecting the key as long as the cached body does not inspect them.

Sources: app/api-reference/directives/use-cache.md, messages/blocking-prerender-metadata-dynamic.md (confidence: high)

### 28. use cache: serialization and scope rules

use cache functions and components must be async, accept only RSC-serializable arguments (primitives, plain objects, arrays, Date, Map, Set, typed arrays), may return JSX, and cannot call cookies(), headers(), searchParams, connection(), prefetch() or navigation().

Not allowed as arguments: class instances, functions (except pass-through), symbols, `URL` instances. Pass the hex string, not a parsed color class. A file-level `'use cache'` makes every export cached, so `generateMetadata` and `generateStaticParams` in that file must be async; non-function exports are dropped for client importers. Each segment file (page, layout, slot) is cached independently; a cached layout does not cache `children`. `use cache` cannot be placed on a Route Handler's `GET` export: extract a helper. It has no effect in Proxy. Violating the request-API rule throws `next-request-in-use-cache`, which on a dynamic route 'can pass `next build` and fail under `next start`'.

Sources: app/api-reference/directives/use-cache.md, messages/next-request-in-use-cache.md, app/getting-started/route-handlers.md (confidence: high)

### 29. use cache: unresolved params cause a build hang

Passing an unresolved request-specific promise such as params or searchParams into a use cache function can make the build hang and then fail after a 54 second timeout.

Message: `Error: Route "/blog/[slug]": A `"use cache"` function took too long during prerendering. The most common cause is passing unresolved request-specific arguments, such as `params` or `searchParams`, into the cached function. Resolve the data before calling the function and pass only the values you need.` Safe pattern: await `params` in an uncached, Suspense-wrapped component, then call cached helpers with plain values (`getColorInfo(hex)`). Also avoid module-scoped Maps of promises shared between cached and uncached code.

Sources: app/api-reference/directives/use-cache.md, messages/next-request-in-use-cache.md (confidence: high)

### 30. use cache: runtime persistence on serverless

use cache results computed at request time live in a per-instance in-memory LRU by default, which typically does not persist across serverless requests, and hosting providers may not store runtime use cache output at all.

Values computed during prerendering (build or ISR page output) are reused; request-time `use cache` results may re-execute per request. So for `/color/[hex]` the durable cache is the stored page (ISR via `generateStaticParams`), not a runtime `use cache` call. Durable function-level caching needs `'use cache: remote'` or a custom `cacheHandlers` entry (network round trip, platform fees). Since color math is pure and synchronous it needs no `use cache` to be part of the stored page.

Sources: app/api-reference/directives/use-cache.md, app/getting-started/caching.md, app/guides/migrating-to-cache-components.md (confidence: high)

### 31. generateMetadata under Cache Components

generateMetadata follows the same rules as components: reading params, searchParams, cookies or headers (or uncached data) defers it to request time, and if the rest of the page is fully prerenderable Next.js raises an error requiring an explicit choice.

Error: 'Next.js encountered runtime data in generateMetadata()' (blocking-prerender-metadata-runtime). Documented fix for per-param metadata:
```tsx
export function generateStaticParams() { return [{ hex: 'ff0000' }] }
export async function generateMetadata({ params }: PageProps<'/color/[hex]'>) {
  'use cache'
  const { hex } = await params
  return { title: `#${hex}` }
}
```
If other parts of the page also defer, metadata simply streams with them (appended to body for JS-capable crawlers). `generateMetadata` cannot be wrapped in Suspense; the alternative is a `<Suspense fallback={null}>` marker component that awaits `connection()`. `/_not-found` and `/_global-error` inherit the root layout's metadata and must be static, so keep root-layout metadata a static `metadata` object.

Sources: app/api-reference/functions/generate-metadata.md, messages/blocking-prerender-metadata-runtime.md, messages/blocking-prerender-metadata-dynamic.md (confidence: high)

### 32. HTML-limited bots re-render the page dynamically

For HTML-limited crawlers (for example facebookexternalhit, Twitterbot) Next.js skips the prerendered shell, renders the page dynamically at request time and waits for generateMetadata so tags land in <head>.

Consequence for the SEO/OG pages: anything the shell relied on at build time must also be available at request time, otherwise those bots get a 500 while humans see a working page. Detection is by User-Agent; the list is configurable with `htmlLimitedBots` in next.config (setting `/.*/` disables streaming metadata entirely).

Sources: app/getting-started/caching.md, app/guides/streaming.md, app/api-reference/functions/generate-metadata.md (confidence: high)

### 33. opengraph-image in dynamic segments

opengraph-image.tsx is a special Route Handler that is static by default unless it uses request-time APIs or uncached data, and inside a dynamic segment it implicitly depends on params, so it should be paired with generateStaticParams.

'If the segment is dynamic, Next.js treats the metadata function as dynamic too. Pair with `generateStaticParams` or switch to a static file.' In Next 16 the image function receives `params` (and `id`) as Promises:
```tsx
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export default async function Image({ params }: { params: Promise<{ hex: string }> }) {
  const { hex } = await params
  return new ImageResponse(/* ... */, size)
}
```
`generateImageMetadata` still gets synchronous `params`. The file cannot live in a catch-all segment (use a Route Handler like `app/og/[...slug]/route.tsx` referenced from `generateMetadata`). Setting `openGraph.images` in metadata, even to `[]`, overrides the colocated file.

Sources: app/api-reference/file-conventions/metadata/opengraph-image.md, messages/blocking-prerender-metadata-runtime.md, app/guides/upgrading/version-16.md, app/getting-started/route-handlers.md (confidence: medium)

### 34. sitemap, robots, manifest and GET handlers

GET Route Handlers and metadata routes follow the prerender model: they are prerendered when they touch no uncached or runtime data, and a sitemap that calls new Date() silently becomes per-request with no build error.

```ts
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  'use cache'
  cacheLife('max')
  return [{ url: 'https://example.com', lastModified: new Date() }]
}
```
Unlike a `GET` export, the `sitemap` function accepts `use cache` directly. Check the `next build` route table: `○` static vs `ƒ` dynamic. In GET handlers prerendering stops on `Math.random()`, `request.url`, `request.headers`, network or async fs access; the bail-out is a thrown error that an existing `try/catch` will catch and may log (set `experimental.hideLogsAfterAbort: true`).

Sources: app/api-reference/file-conventions/metadata/sitemap.md, app/guides/migrating-to-cache-components.md, app/getting-started/route-handlers.md (confidence: high)

### 35. Turning cacheComponents off

Running without Cache Components is supported and documented as the 'previous model', but partialPrefetching must then also be removed and the options are slated to become always-on in the next major release.

Without it: `dynamic`, `revalidate`, `fetchCache`, `dynamicParams` and `fetch` cache options work; `generateStaticParams` may return `[]` to render all paths on first visit; `useSearchParams` still needs Suspense on static pages. Lost: `use cache` / `cacheLife` / `cacheTag` directives, Partial Prerendering (static shell plus streamed holes in one route), Partial Prefetching and App-Shell ISR fallbacks, the `instant`, `prefetch` and `ensureStatic` exports, instant-navigation validation and the Navigation Inspector, and `<Activity>` state preservation across navigations. `partialPrefetching: true` without `cacheComponents` throws at config validation. create-next-app enables Cache Components by default for App Router. The docs do not say which is simpler.

Sources: app/guides/caching-without-cache-components.md, app/guides/incremental-static-regeneration.md, app/api-reference/config/next-config-js/partialPrefetching.md, app/api-reference/config/next-config-js/cacheComponents.md, app/api-reference/cli/create-next-app.md, app/api-reference/functions/generate-static-params.md (confidence: high)

### 36. Surprise: pages stay mounted across navigations (Activity)

With cacheComponents, navigating away hides the previous route with React <Activity mode="hidden"> instead of unmounting it, so useState, DOM state and scroll persist while effects are cleaned up and re-run on return.

Up to 3 routes are preserved. Affects the interactive tools: open dropdowns/popovers/command palette stay open when the user comes back (close them in a `useLayoutEffect` cleanup), dialog init effects may not re-fire, global key listeners (spacebar shortcut) must be registered in effects so they are removed while hidden, and hidden pages can still receive store updates. `useRouter().bfcacheId` as a `key` resets a subtree on push/replace. Playwright selectors should be visibility-aware because hidden routes remain in the DOM (`display: none`).

Sources: app/api-reference/config/next-config-js/cacheComponents.md, app/guides/preserving-ui-state.md, app/guides/migrating-to-cache-components.md (confidence: high)

### 37. Surprise: theme without flash

The root layout must not read a theme cookie on the server (that blocks every segment under Cache Components); the documented pattern is an inline <script> in <head> that sets the attribute from localStorage before paint, with suppressHydrationWarning on <html>.

```tsx
<html lang="en" data-theme="light" suppressHydrationWarning>
  <head>
    <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem("theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()` }} />
  </head>
```
In development React Strict Mode's remount resets `<html>` attributes, so the theme toggle component should re-apply the stored value in `useLayoutEffect` (no-op in production). Client state must use a lazy initializer reading the same source as the script. The built-in default not-found UI follows `prefers-color-scheme` and ignores `data-theme`: provide your own `not-found.tsx`.

Sources: app/guides/preventing-flash-before-hydration.md, messages/blocking-prerender-runtime.md, app/api-reference/file-conventions/not-found.md (confidence: high)

### 38. Surprise: async request APIs and global prop types

In Next.js 16 synchronous access to params, searchParams, cookies(), headers() and draftMode() is fully removed, and PageProps, LayoutProps and RouteContext are global type helpers generated by next dev, next build or next typegen.

`LayoutProps<'/'>` in the scaffold needs generated types: run `npx next typegen` before a standalone `tsc --noEmit` in CI or the helpers are undefined. Route literals exclude route-group folders (`app/(tools)/contrast/page.tsx` is `PageProps<'/contrast'>`). Use `RouteContext<'/api/x/[id]'>` for handlers. Minimums: Node.js 20.9, TypeScript 5.1.

Sources: app/guides/upgrading/version-16.md, app/api-reference/file-conventions/page.md, app/api-reference/file-conventions/layout.md (confidence: high)

### 39. Surprise: lint, proxy and revalidateTag changes in 16

next lint is removed and next build no longer lints; middleware is renamed to proxy (Node.js runtime only); revalidateTag requires a cacheLife profile as second argument; and eslint-config-next 16 makes react-hooks/set-state-in-effect an error.

Run ESLint directly (flat config). `proxy.ts` must export `proxy` (or default) and cannot set `runtime`. `revalidateTag('x', 'max')`; `updateTag` is Server-Action-only. The new hooks rule flags the common 'restore localStorage in a mount effect' pattern used by persisted client state: docs point to `use(browser())` or the inline-script approach instead of silencing it, and recommend `startTransition` around setState in effects.

Sources: app/guides/upgrading/version-16.md, app/api-reference/file-conventions/proxy.md, app/getting-started/revalidating.md, messages/blocking-prerender-random-client.md (confidence: high)

### 40. Surprise: root not-found and /_not-found

/_not-found is a real prerendered route that inherits the root layout, and the root not-found.tsx is sent with every route under it including the Client Components it imports.

A `cookies()`/`headers()` read or request-dependent `generateMetadata` in the root layout fails the build on `/_not-found` even if no page uses it. Keep `app/not-found.tsx` a Server Component with plain `<Link>`s to avoid shipping its client JS on every page. `global-not-found.tsx` is experimental (`experimental.globalNotFound`) and must return a full `<html>` document.

Sources: messages/blocking-prerender-runtime.md, messages/blocking-prerender-metadata-runtime.md, app/api-reference/file-conventions/not-found.md (confidence: high)

### 41. Testing and dev-mode differences

next dev does not prefetch, renders routes on demand (hiding missing-Suspense failures) and is not a reliable reference for offline behaviour, so prefetch, static-shell and offline checks must run against next build && next start.

`@next/playwright` provides `instant(page, async () => { ... }, { baseURL })` to assert on the static shell (`page.goto`) or the prefetched UI (click a link) while dynamic content is paused; it is separate from the `instant` segment export. The DevTools Navigation Inspector uses a `next-instant-navigation-testing` cookie scoped to the domain, which is shared across projects on localhost. `experimental.useOffline` (experimental) retries failed navigations, prefetches and Server Actions when connectivity returns but does not cover your own `fetch()` calls.

Sources: app/api-reference/components/link.md, app/api-reference/functions/use-search-params.md, app/guides/instant-navigation.md, app/api-reference/file-conventions/route-segment-config/instant.md, app/guides/offline-support.md, app/api-reference/config/next-config-js/useOffline.md (confidence: high)

## routing

### 42. Route type helpers: PageProps / LayoutProps / RouteContext

PageProps<'/route'>, LayoutProps<'/route'> and RouteContext<'/route'> are global types (no import) generated into .next/types by next dev, next build or next typegen; the route literal keeps dynamic segments and omits route groups (and the src/app prefix).

Use the URL-shaped literal, not the file path: src/app/layout.tsx -> LayoutProps<'/'>, src/app/color/[hex]/page.tsx -> PageProps<'/color/[hex]'>, src/app/(tools)/contrast/page.tsx -> PageProps<'/contrast'>, src/app/api/extract/route.ts -> RouteContext<'/api/extract'>. Static routes resolve params to {}. LayoutProps also exposes parallel-route slots as typed props (props.analytics for @analytics). A new route's literal is only accepted after types are regenerated (dev server running, or next typegen).

Sources: app/api-reference/config/typescript.md, app/api-reference/file-conventions/page.md, app/api-reference/file-conventions/layout.md, app/api-reference/file-conventions/route.md, app/getting-started/layouts-and-pages.md (confidence: high)

### 43. params and searchParams are Promises

In Next.js 16 synchronous access to params and searchParams is fully removed: both are Promises in page, layout, route, default, generateMetadata and the image metadata files, and must be awaited (or read with React use() in Client Components).

Generated shapes (from the installed typegen template): PageProps = { params: Promise<ParamMap[Route]>; searchParams: Promise<Record<string, string | string[] | undefined>> }; LayoutProps = { params: Promise<...>; children: React.ReactNode } & slots (no searchParams); RouteContext = { params: Promise<...> }. searchParams resolves to a plain object, not URLSearchParams. Correct dynamic page for this project:

// src/app/color/[hex]/page.tsx
import type { Metadata } from 'next'

export async function generateMetadata(props: PageProps<'/color/[hex]'>): Promise<Metadata> {
  const { hex } = await props.params
  return { title: `#${hex}` }
}

export default async function Page(props: PageProps<'/color/[hex]'>) {
  const { hex } = await props.params // hex: string
  const query = await props.searchParams
  return <h1>#{hex}</h1>
}

The docs state the first argument of generateMetadata can be typed with PageProps<'/route'> (LayoutProps for layouts); a second argument `parent: ResolvingMetadata` is optional. Route handler: `export async function GET(_req: NextRequest, ctx: RouteContext<'/users/[id]'>) { const { id } = await ctx.params }`. Under cacheComponents prefer not awaiting params at the top of the page (see the Cache Components dynamic route fact).

Sources: app/api-reference/file-conventions/page.md, app/api-reference/functions/generate-metadata.md, app/guides/upgrading/version-16.md, app/api-reference/file-conventions/route.md, ../server/lib/router-utils/typegen.js (confidence: high)

### 44. Client Component pages reading params/searchParams

A page file marked 'use client' cannot be async, so it unwraps the params/searchParams promises with React's use(); other Client Components can use useParams()/useSearchParams().

'use client'
import { use } from 'react'
export default function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const { slug } = use(params)
  const { query } = use(searchParams)
}
use(searchParams) suspends, so the component must sit under a <Suspense> boundary. For this project the safer shape is a Server Component page.tsx (metadata export + static shell) that renders a 'use client' tool component; metadata/generateMetadata exports are only supported in Server Components.

Sources: app/api-reference/file-conventions/page.md, app/api-reference/file-conventions/dynamic-routes.md, app/api-reference/functions/use-search-params.md, app/api-reference/functions/generate-metadata.md (confidence: high)

### 45. next-env.d.ts contents

next-env.d.ts is generated (by next dev, next build or next typegen), must not be edited or committed, and in this version it imports the generated route types and root-params types with ESM imports rather than triple-slash references.

The docs call its contents an implementation detail; the installed writer (dist/lib/typescript/writeAppTypeDeclarations.js) emits, for an app-dir-only project with default config:
/// <reference types="next" />
/// <reference types="next/image-types/global" />
import "./.next/types/routes.d.ts";
import "./.next/types/root-params.d.ts";
// NOTE: This file should not be edited
Extra imports (cache-life.d.ts, validator.ts, link.d.ts) are only added when experimental.strictRouteTypes is on. The file must stay in tsconfig "include" (it is) and in .gitignore (it already is, line 41). Put custom ambient types in a separate .d.ts file added to tsconfig include. In this checkout next-env.d.ts and .next/ do not exist yet.

Sources: app/api-reference/config/typescript.md, app/api-reference/cli/next.md, ../lib/typescript/writeAppTypeDeclarations.js (confidence: high)

### 46. Root params (next/root-params)

Root params are the dynamic segments that sit above the root layout (for example app/[lang]/layout.tsx); since v16.3.0 they are read through generated async getters imported from 'next/root-params', and unstable_rootParams is removed.

Example: `import { lang } from 'next/root-params'; const l = await lang()`. Server Components only: not Client Components, Server Actions, Route Handlers or unstable_cache. This project's root layout is src/app/layout.tsx with no dynamic segment above it, so it has no root params; `hex` in /color/[hex] is an ordinary route param read from the params prop. Next still writes .next/types/root-params.d.ts (an empty `export {}` when there are none) so the import in next-env.d.ts resolves.

Sources: app/api-reference/functions/next-root-params.md, app/api-reference/file-conventions/layout.md, app/guides/upgrading/version-16.md, ../server/lib/router-utils/root-params-type-utils.js (confidence: high)

### 47. Type checking before the first dev/build: next typegen

Route helper types and next-env.d.ts only exist after next dev, next build or next typegen has run, so a standalone type check must be `next typegen && tsc --noEmit`.

Docs: "To ensure next-env.d.ts is present before type-checking run next typegen" and "running tsc --noEmit directly wouldn't validate your route types". The scaffold's src/app/layout.tsx already uses the global LayoutProps<"/">, and this checkout has no next-env.d.ts and no .next/types, so use a script such as "typecheck": "next typegen && tsc --noEmit" (also in CI). next typegen writes to <distDir>/types (.next/types), loads next.config.ts in the production-build phase (env vars the config needs must be present), and, when no dev server is running, deletes .next/dev/types so stale dev types for moved/deleted routes do not fail the check. next dev writes its own types to .next/dev/types (tsconfig already includes both globs). The exact tsc error without typegen is not documented.

Sources: app/api-reference/cli/next.md, app/api-reference/config/typescript.md, app/api-reference/file-conventions/page.md, ../cli/next-typegen.js (confidence: high)

### 48. next build type check uses the tsc CLI over the whole tsconfig project

By default next build now runs the project-local `tsc` CLI (experimental.useTypeScriptCli defaults to on), which checks every file selected by tsconfig, including test files, and prints raw tsc diagnostics.

Consequence here: Vitest and Playwright spec files matched by tsconfig's "**/*.ts"/"**/*.tsx" are type-checked during `next build`; a type error in a test fails the production build. Either keep tests type-clean with the right globals/types installed, or point the build at a narrower config with `typescript: { tsconfigPath: 'tsconfig.build.json' }`. `--debug-build-paths` does not narrow the type-checked set. `typescript.ignoreBuildErrors` skips the step entirely (not recommended).

Sources: app/api-reference/config/typescript.md, app/api-reference/config/next-config-js/useTypeScriptCli.md (confidence: high)

### 49. typedRoutes

typedRoutes is opt-in (default false) and is now a stable top-level config key (not experimental.typedRoutes); when enabled it types <Link href> and useRouter().push/replace/prefetch against the app's routes.

Not enabled in this project's next.config.ts, so href is an ordinary string today. If enabled (`typedRoutes: true`): string literals and template literals with interpolation are validated (`<Link href={`/color/${hex}`} />`, `router.replace(`/blog/${slug}`)`), an unknown literal such as "/aboot" is a type error, and any non-literal string (concatenation, a variable typed string) needs a cast: `import type { Route } from 'next'; router.push(('/color/' + hex) as Route)`. Wrapper components must be generic: `function Card<T extends string>({ href }: { href: Route<T> | URL })`. Nav data: `const navItems: { href: Route; label: string }[]`. It generates .next/types/link.d.ts. Whether query-string hrefs like "/contrast?fg=112233" pass without a cast is not stated in the docs.

Sources: app/api-reference/config/typescript.md, app/api-reference/config/next-config-js/typedRoutes.md, ../server/config-shared.js, ../server/lib/router-utils/typegen.js (confidence: high)

### 50. URL state without a server round trip: window.history.pushState / replaceState

The documented way to update the URL from a Client Component without reloading or navigating is native window.history.pushState/replaceState; Next integrates these calls into the router so usePathname and useSearchParams re-render with the new URL.

Copy of the documented pattern, adapted:
'use client'
function writeColors(fg: string, bg: string) {
  const params = new URLSearchParams(window.location.search)
  params.set('fg', fg); params.set('bg', bg)
  window.history.replaceState(null, '', `?${params.toString()}`)
}
Use replaceState for continuous changes (dragging the picker, so Back is not flooded) and pushState when the user should be able to go back. Docs: when an event handler is the only place the URL is needed, read window.location in the handler instead of calling usePathname/useSearchParams, because both hooks affect prerendering. Timing caveat: window.location updates synchronously, but Next schedules the hook updates in a React Transition, so local state set in the same handler can paint before useSearchParams reflects the new URL; do not treat useSearchParams as the synchronous source of truth for a controlled input (keep the Zustand/local state as the source and mirror it to the URL).

Sources: app/getting-started/linking-and-navigating.md, app/guides/single-page-applications.md (confidence: high)

### 51. router.push / router.replace for search params

router.push/replace(href, { scroll, transitionTypes }) perform a client-side navigation; for a search-param change the server re-renders the page with the new searchParams, so it is a server round trip, unlike history.replaceState.

Signature: `router.replace(href: string, { scroll: boolean, transitionTypes: string[] })`. `{ scroll: false }` disables the default scroll handling: `router.replace('?', { scroll: false })`. The interactive-apps guide describes `router.push(`/?${params}`)` as "starts a client navigation, and the server re-renders the board with the new search params"; until it completes the page keeps rendering the old URL state, so pair it with useOptimistic/startTransition for pending feedback. Use this only when a Server Component must react to the param; for purely client-side tool state prefer history.replaceState. Never pass untrusted strings to push/replace (javascript: URLs execute). useRouter must come from next/navigation. router.bfcacheId is stable across search-param-only and hash-only navigations.

Sources: app/api-reference/functions/use-router.md, app/guides/interactive-apps.md, app/api-reference/components/link.md (confidence: high)

### 52. useSearchParams needs a Suspense boundary

useSearchParams() returns a read-only URLSearchParams and, on a prerendered route, forces client-side rendering up to the nearest <Suspense>; without a boundary the production build fails, and under cacheComponents it raises the 'URL data in a Client Component outside of Suspense' error.

In `next dev` it does not suspend, so missing boundaries only show up as overlay insights or at `next build`. Put the hook in the smallest possible Client Component and wrap only that:
<Suspense fallback={<ContrastSkeleton />}>
  <ContrastTool />   {/* calls useSearchParams() */}
</Suspense>
The fallback is what lands in the static HTML (and what non-JS crawlers see), must be deterministic (no Math.random/Date.now/fetch) and should match the final layout to avoid CLS. Do not put {children} in a fallback. A Suspense boundary around the whole page body passes validation but leaves an empty shell. On a client navigation the hook resolves synchronously (the router already has the URL), so the fallback mostly appears on direct page loads. With Cache Components the boundary is client-rendered only when the rest of the route is prerendered; if anything on the route reads request data (cookies()), the boundary is server-rendered at request time, so localStorage/sessionStorage reads must go behind use(browser()) instead of relying on this boundary. Alternatives listed: `export const instant = false` (rarely right for this error).

Sources: app/api-reference/functions/use-search-params.md, messages/blocking-prerender-client-hook.md, messages/missing-suspense-with-csr-bailout.md, app/guides/instant-navigation.md (confidence: high)

### 53. Which search-param API to use

The docs give a three-way rule: page searchParams prop when params load server data, useSearchParams when params are used only on the client, and new URLSearchParams(window.location.search) inside callbacks/event handlers to read without re-renders.

Reading the `searchParams` prop in a Server Component is a request-time API that opts that part into dynamic rendering, and layouts never receive searchParams (they do not re-render on navigation). For this project's tool routes (/contrast?fg=..&bg=..) the server page should not touch searchParams at all: export static metadata from page.tsx and let a client component read the URL (initial read via useSearchParams under Suspense or window.location after mount; writes via history.replaceState). If a server page must read it under cacheComponents, pass the promise down into a child inside <Suspense> rather than awaiting at the top (otherwise the 'URL data outside of Suspense' insight fires and the App Shell cannot be shared).

Sources: app/getting-started/layouts-and-pages.md, app/api-reference/file-conventions/page.md, app/api-reference/file-conventions/layout.md, messages/instant-shell-url-data.md (confidence: high)

### 54. usePathname / useParams in shared UI under cacheComponents

With cacheComponents, usePathname and useParams suspend on any route whose dynamic params are not covered by generateStaticParams, so a nav/header in the root layout that calls usePathname must be wrapped in <Suspense> or the build fails.

This bites as soon as /color/[hex] and /palette/[colors] exist: the active-link component rendered by src/app/layout.tsx suspends on those pages even though the component itself is static. Documented fix: keep the <Link>s in the static shell and push the hook to a tiny leaf:
<Link href="/contrast">Contrast<Suspense fallback={null}><ActiveDot href="/contrast" /></Suspense></Link>
// active-dot.tsx: 'use client'; const pathname = usePathname(); return pathname === href ? <span aria-hidden> •</span> : null
To style the parent, have the leaf set data-active and use `has-data-active:font-bold`. The static shell never contains the active state (it appears after hydration); an inline pre-paint script can set it from location.pathname if the flash matters. Same applies to useSelectedLayoutSegment(s). The command palette or any analytics component using usePathname needs the same treatment (Suspense fallback={null}).

Sources: app/api-reference/functions/use-pathname.md, app/api-reference/functions/use-params.md, messages/blocking-prerender-client-hook.md (confidence: high)

### 55. 'use client' boundary rules

'use client' goes at the very top of a file (before imports), marks an entry point into the client module graph, and everything that file imports is bundled for the client, so only the entry files of interactive subtrees need the directive.

Keep page.tsx/layout.tsx as Server Components and put the directive on the interactive leaf files (picker, generator, etc.) to keep bundles small. Server Components passed as children/props to a Client Component are not pulled into the client graph; they render on the server and arrive as output. Client Components still render on the server for the initial HTML (prerender) and again in the browser during hydration; on client-side navigations they render only in the browser. Optional guard packages: `import 'server-only'` / `import 'client-only'` give build-time errors when a module is imported from the wrong environment (Next handles them internally; installing is optional).

Sources: app/getting-started/server-and-client-components.md, app/api-reference/directives/use-client.md, app/guides/server-and-client-boundary.md (confidence: high)

### 56. Server -> Client props must be serializable

Props passed from a Server Component to a Client Component are serialized into the RSC payload (inlined in the HTML on first load), so they must be React-serializable; plain functions such as event handlers cannot cross and throw.

Pass only the fields the client needs (for example the parsed hex string, not a culori color object with methods or a class instance). A promise may be passed and unwrapped with use() under Suspense. Rendered React elements can cross (children, or a `title={<div/>}` prop). Only Server Functions ('use server') cross as references; the Next TypeScript plugin only allows function-typed props on a client entry component when the prop is named `action` or ends in `Action`, and flags others. For this project the 200+ curated palettes passed from a server page to a client library component are serialized into the HTML, so keep that payload lean or import the data inside the client module instead.

Sources: app/getting-started/server-and-client-components.md, app/guides/server-and-client-boundary.md, app/api-reference/directives/use-client.md (confidence: high)

### 57. Context providers in the root layout

React context is not supported in Server Components; create a 'use client' provider component that accepts children and render it from the root layout, wrapping {children} as deep as possible rather than the whole <html> document.

// src/app/providers.tsx
'use client'
export default function Providers({ children }: { children: React.ReactNode }) { return <ThemeContext.Provider value={...}>{children}</ThemeContext.Provider> }
// src/app/layout.tsx
<html lang="en"><body><Providers>{children}</Providers></body></html>
Rendering providers deep "makes it easier for Next.js to optimize the static parts of your Server Components". The layout itself stays a Server Component. Layouts keep state and do not re-render on navigation, so the provider (and a command-palette host mounted in the layout) persists across routes.

Sources: app/getting-started/server-and-client-components.md, app/getting-started/layouts-and-pages.md (confidence: high)

### 58. Third-party client libraries and compound components

A third-party component that uses client features but ships without 'use client' errors when rendered directly from a Server Component; re-export it from your own 'use client' file, and never use static-property compound components (Menu.Item style) across the boundary.

Wrapper pattern:
'use client'
import { Carousel } from 'acme-carousel'
export default Carousel
Compound components: "A Server Component that imports a Client Component receives a client reference instead of the function. As a result, Menu.Item is undefined, and React throws 'Element type is invalid.'" This matters for this project's cmdk (Command.Input, Command.List), radix-ui (Dialog.Root, Dialog.Trigger) and dnd-kit usage: compose those namespaces only inside files that are themselves in the client graph, and expose your own wrappers to Server Components as named exports, not static members.

Sources: app/getting-started/server-and-client-components.md, app/guides/server-and-client-boundary.md (confidence: high)

### 59. Browser-only rendering: use(browser())

Client Components are prerendered on the server, so reading window/localStorage during render breaks; React 19.3's `browser` API (`use(browser())` from 'react-dom' inside a <Suspense>) is the documented way to render a component only in the browser without lazy-loading its code.

'use client'
import { use, useState } from 'react'
import { browser } from 'react-dom'
export default function Favorites() {
  use(browser('Favorites are stored in localStorage.'))
  const [items] = useState(() => JSON.parse(localStorage.getItem('favorites') ?? '[]'))
  ...
}
// parent: <Suspense fallback={<FavoritesSkeleton />}><Favorites /></Suspense>
On the server it suspends, so the fallback is the component's initial HTML (crawlers without JS see only the fallback: keep indexable content outside). A <Suspense> alone does not disable server rendering. It guards render only: the module is still imported during prerender, so a library that touches window/document at module top level still throws; that case needs next/dynamic with ssr: false. A component that first renders after an interaction is not prerendered and needs neither. This is the documented replacement for the 'mounted' useEffect+setState pattern, which now fails lint (react-hooks/set-state-in-effect).

Sources: app/guides/single-page-applications.md, app/guides/lazy-loading.md, app/guides/upgrading/version-16.md (confidence: high)

### 60. Math.random / Date.now / crypto.randomUUID in Client Component render

Under cacheComponents, calling Math.random(), Date.now() or crypto.randomUUID() during render of a Client Component (including a lazy useState initializer) with no <Suspense> above it is a prerender error, and `instant = false` does not silence it.

Directly relevant to the palette generator and any id generation. `useState(() => Math.random())` runs on the server too and also causes a hydration mismatch. Documented fixes: (a) compute in an event handler (spacebar/Randomize click: `onClick={() => setSeed(Math.random())}`), (b) start from a deterministic initial palette and randomize in useEffect wrapped in startTransition, (c) wrap the component in <Suspense> from its parent, or use(browser()) before the read. Anything in the prerendered shell must be deterministic, including Suspense fallbacks, loading.tsx, error.tsx, not-found.tsx and global-error.tsx. For stable DOM ids use useId, not random values.

Sources: messages/blocking-prerender-random-client.md, messages/blocking-prerender-client-hook.md (confidence: high)

### 61. ESLint: react-hooks/set-state-in-effect is an error

eslint-config-next 16 ships eslint-plugin-react-hooks v7 whose recommended set makes calling setState synchronously in an effect (for example restoring persisted state on mount) a lint error; `next lint` is removed and `next build` no longer runs lint.

Run ESLint directly (the scaffold's "lint": "eslint" script is the supported form, flat config). For localStorage-backed state (favorites, projects, theme override) the docs prefer: use(browser()) + lazy useState initializer, or a lazy initializer guarded by `typeof window === 'undefined'` paired with an inline pre-paint script, or useSyncExternalStore with a server snapshot for subscribed browser values; when an effect must set state (random initial value) wrap it in startTransition. Temporary escape hatch: set the rule to 'warn' in eslint.config.mjs.

Sources: app/guides/upgrading/version-16.md, app/guides/preventing-flash-before-hydration.md, messages/blocking-prerender-random-client.md (confidence: high)

### 62. next/dynamic: ssr: false, named exports, loading

`ssr: false` is only allowed when next/dynamic is called inside a Client Component; using it in a Server Component is an error ("`ssr: false` is not allowed with `next/dynamic` in Server Components. Please move it into a Client Component.").

'use client'
import dynamic from 'next/dynamic'
const PdfExport = dynamic(() => import('./pdf-export').then((mod) => mod.PdfExport), { ssr: false, loading: () => <p>Loading…</p> })
Named exports: return the member from the import promise (`.then((mod) => mod.Hello)`). `loading` is rendered into the initial HTML as the placeholder; without it nothing renders until the chunk loads. When `loading` or `ssr: false` is set, next/dynamic renders its own <Suspense> boundary, so do not add another. With ssr: false the server neither renders the component nor imports its module (the fix for libraries that read window/document at import time). Call dynamic() at module top level. A Server Component that dynamically imports a Client Component gets no automatic code splitting; dynamically importing a Server Component only lazy-loads its client children. If the component is likely the LCP element, prerender it instead of using ssr: false.

Sources: app/guides/lazy-loading.md, app/guides/single-page-applications.md (confidence: high)

### 63. Choosing what to lazy load

Next already splits client code per route; the docs recommend lazy loading only large or rarely used UI inside a route, importing visible components normally, and loading on interaction inside a transition.

Decision table: visible on load -> normal import; visible but browser-only -> use(browser()) in Suspense; likely to be opened -> preload before interaction; opened by few visitors (modal, export dialog, command palette) -> load on interaction; visible and built on a module that reads window/document at import -> next/dynamic ssr: false. On-interaction pattern: `const Dialog = dynamic(() => import('./export-dialog'))` (no loading, no ssr:false) and `onClick={() => startTransition(() => setOpen(true))}` so the current UI stays until the chunk is ready; without a transition the nearest Suspense/loading.tsx fallback replaces the UI. Preload on intent by sharing one loader: `const load = () => import('./x'); const X = dynamic(load); <button onMouseEnter={load} onFocus={load}>`. Heavy libraries can be loaded with plain `await import('lib')` inside a handler (good for PDF/ASE exporters).

Sources: app/guides/lazy-loading.md (confidence: high)

### 64. Web Workers with Turbopack

Turbopack bundles a worker created as `new Worker(new URL('./file', import.meta.url))` and rewrites the URL to the emitted asset.

For the image-palette k-means worker, create it inside a Client Component effect or handler: `const worker = new Worker(new URL('./kmeans.worker.ts', import.meta.url))`. Magic comments `/* turbopackIgnore: true */` or `/* turbopackOptional: true */` before the first argument opt a specific expression out of bundling/resolution checks; they only work on dynamic expressions (import(), require(), new Worker(), new URL()), not static imports.

Sources: app/guides/lazy-loading.md (confidence: medium)

### 65. error.tsx props changed: retry replaces reset

error.tsx must be a Client Component and now receives `{ error: unknown, retry: () => void }`; `retry` (stable since v16.3.0, added as unstable_retry in v16.2.0) re-fetches and re-renders the boundary's children, while `reset` still exists but only clears the error state without re-fetching.

'use client'
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const message = error instanceof Error ? error.message : String(error)
  return <div><h2>Something went wrong</h2><button onClick={() => retry()}>Try again</button></div>
}
`error` is typed unknown: a value thrown in a Client Component is passed as-is and may not be an Error, so narrow before reading message/digest. Server Component errors arrive as an Error with a generic message in production plus `digest` for matching server logs. error.tsx wraps loading/not-found/page and nested layouts of its segment but not the layout or template of the same segment. Error boundaries do not catch errors in event handlers or async code (handle with state), but errors thrown inside startTransition do bubble to the boundary. Do not name the component `Error` if you need the global Error for instanceof.

Sources: app/api-reference/file-conventions/error.md, app/getting-started/error-handling.md (confidence: high)

### 66. global-error.tsx

app/global-error.tsx replaces the root layout when active, so it must be a Client Component that renders its own <html> and <body>, receives the same `{ error: unknown, retry }` props, and does not get the app's global styles, fonts or theme attribute.

'use client'
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (<html><body><h2>Something went wrong!</h2><button onClick={() => retry()}>Try again</button></body></html>)
}
Import globals.css/fonts inside this file if it should be styled; the app's light/dark toggle (class or data-theme on <html>) will not reach it, so re-apply the theme in the component. `metadata`/`generateMetadata` exports are not supported; use React's <title> element. It is also shown in development since v15.2.0. Its content must be deterministic under cacheComponents.

Sources: app/api-reference/file-conventions/error.md, app/getting-started/error-handling.md, messages/blocking-prerender-random-client.md (confidence: high)

### 67. not-found.tsx and global-not-found.tsx

not-found.tsx takes no props, renders when notFound() is thrown in its segment, and the root app/not-found.tsx also handles all unmatched URLs; global-not-found.tsx exists but is experimental behind `experimental.globalNotFound` and is only needed with multiple root layouts or a dynamic root segment.

Keep root not-found.tsx a Server Component with <Link>: Next ships each not-found file with every route under its segment and loads the Client Components it imports on those pages (for the root one, every page). It can be async and can export metadata/generateMetadata. The built-in default 404 UI follows prefers-color-scheme only, not an app data-theme attribute, so provide your own not-found.tsx for the manual theme override to apply (it renders inside the root layout). This project has a single root layout, so global-not-found is unnecessary; if ever used it must return a full <html>/<body> document and import its own styles.

Sources: app/api-reference/file-conventions/not-found.md, app/getting-started/error-handling.md (confidence: high)

### 68. notFound() and HTTP status for invalid /color/[hex]

notFound() throws (return type never; never wrap it in try/catch or leave it in an un-awaited promise) and yields a real 404 only if it runs before the response starts; once streaming has begun, and with Cache Components for any request-time check inside the page, the status stays 200 and Next injects <meta name="robots" content="noindex">.

`dynamicParams = false` is not available with cacheComponents, so invalid hex values must be rejected in code: validate with a type guard and call notFound() in the component (or data function) that awaits params. Docs: "With Cache Components ... A request-time check inside the page runs after the shell is sent, even when the shell is empty and the route sets instant = false, so the status remains 200"; notFound() does return 404 when it runs during prerendering. For a true 404 on malformed hex values, validate the path in proxy.ts (keep it fast) and rewrite to a not-found route or return a 404 response there. Add src/app/color/[hex]/not-found.tsx for a route-specific message; otherwise the nearest parent not-found renders.

Sources: app/api-reference/functions/not-found.md, app/api-reference/file-conventions/loading.md, app/api-reference/file-conventions/route-segment-config/dynamicParams.md, app/api-reference/file-conventions/not-found.md (confidence: high)

### 69. catchError: component-level error boundaries

`catchError` from 'next/error' creates an error boundary component for any subtree, with the fallback receiving its props plus `{ error, retry }`.

'use client'
import { catchError, type ErrorInfo } from 'next/error'
function Fallback(props: { title: string }, { error, retry }: ErrorInfo) {
  return <div><h2>{props.title}</h2><button onClick={() => retry()}>Try again</button></div>
}
export default catchError(Fallback)
// usage: <ErrorBoundary title="Preview failed">{children}</ErrorBoundary>
Useful for isolating one tool panel (image extractor, UI preview) without a route-level error.tsx.

Sources: app/getting-started/error-handling.md, app/api-reference/file-conventions/error.md (confidence: high)

### 70. <Link> prefetch values and Partial Prefetching

In the App Router <Link prefetch> now accepts boolean, null, "auto", "shell", "prefetch" and "navigation" (the last three added in v16.5.0), and with `partialPrefetching: true` (set in this project) the default link prefetches only the route's shared App Shell, not the full page.

null/"auto"/"shell" = default; true/"prefetch" = also resolve URL data (params/searchParams) and cached content for that specific link; "navigation" = additionally render content deferred with navigation(); false = never prefetch (viewport or hover). Prefetching only happens in production builds. The App Shell is cached per route and shared by every link to that route, so a grid of hundreds of <Link href={`/color/${hex}`}> triggers one shell prefetch, not one per color; add prefetch={true} only on links where the destination's URL-specific content should be ready before the click (each such prefetch is real server work for uncached routes). Hover-only prefetch pattern: `prefetch={active ? null : false}` toggled in onMouseEnter. <Link> is a Client Component and cannot prefetch until hydrated. partialPrefetching requires cacheComponents (config validation throws otherwise).

Sources: app/api-reference/components/link.md, app/api-reference/config/next-config-js/partialPrefetching.md, app/guides/adopting-partial-prefetching.md, app/getting-started/linking-and-navigating.md (confidence: high)

### 71. <Link> onNavigate, transitionTypes, scroll, replace

<Link> has `onNavigate` (v15.3.0) which fires only for client-side same-origin navigations and can cancel them with e.preventDefault(), and `transitionTypes: string[]` (v16.2.0) passed to React.addTransitionType; `scroll` defaults to true and `replace` to false.

onNavigate does not fire for modifier-key clicks, external URLs or download links, whereas onClick fires for all clicks; use onNavigate to close the command palette/dropdowns or block navigation with unsaved state. `scroll={false}` (or `{ scroll: false }` on router.push/replace) stops Next from scrolling to the page element. Next skips sticky/fixed elements when choosing the scroll target, so with a sticky header set `html { scroll-padding-top: <header height> }`. No child <a> is needed (since v13). The App Router Link has no `as`, `shallow` or `locale` props in its props table.

Sources: app/api-reference/components/link.md, app/guides/preserving-ui-state.md (confidence: high)

### 72. Do not <Link> to Route Handlers or downloads

<Link> assumes href is a page and may request the URL during prefetch and before navigating, which runs a Route Handler early or more than once; use a plain <a> for route handlers, file downloads and other non-page URLs.

Applies to any export endpoints or generated files (palette PNG/SVG/ASE/GPL downloads, og images, manifest): `<a href="/reports/export" download>Download</a>`. GET handlers must be safe to run at any time; side-effecting work such as /api/extract belongs in POST (called with fetch from the client), which this project already plans.

Sources: app/api-reference/components/link.md (confidence: high)

### 73. useLinkStatus, router.prefetch kinds, <Form>

`useLinkStatus` (imported from 'next/link') exposes `{ pending }` for a link's in-flight navigation, `router.prefetch(href, { kind })` accepts 'auto' | 'shell' | 'full' | 'prefetch' | 'navigation' (v16.5.0), and `next/form`'s <Form action="/path"> does GET submissions as client-side navigations that write inputs into search params.

useLinkStatus must be used in a Client Component rendered inside the <Link>; debounce the indicator with a CSS animation delay. <Form action="/library"> appends inputs as ?query=..., prefetches the target, supports `replace`, `scroll`, `prefetch`; `action=""` navigates to the same route with updated params; method/encType/target are not supported, and it performs a real navigation (server render), so it suits search/filter pages backed by server rendering, not the high-frequency client tools.

Sources: app/getting-started/linking-and-navigating.md, app/api-reference/functions/use-router.md, app/api-reference/components/form.md (confidence: high)

### 74. interactive-apps guide: what it actually recommends

The 'Building interactive apps' guide is about keeping server-backed interactions responsive (Suspense streaming, useOptimistic, useTransition, useActionState, data-pending CSS, 'use cache' + updateTag, per-link prefetch); it contains no guidance specific to purely client-side tools, but its structure and transition patterns apply.

Reusable points for this project: (1) organize by feature: domain code under features/<domain>/ (queries, actions, components), shared primitives in components/ui/, and pages in app/ only compose feature components; (2) run async work inside startTransition and show immediate feedback with useOptimistic; unhandled errors thrown in a transition reach the nearest error boundary; (3) expose callback props that run inside a transition with an `action`/`*Action` name (e.g. changeAction); (4) signal pending state to ancestors with a `data-pending` attribute and Tailwind `has-data-pending:` / `group-has-data-pending:` variants, but avoid broad :has() anchors on high-frequency interactions like dragging or scrolling (use client state there); (5) keep the page component synchronous and pass promises into <Suspense> children (`params.then(({ id }) => <X id={id} />)`); (6) expected failures are returned as values (e.g. `{ success: false, error }`), not thrown. The /api/extract call (30-60 s) fits pattern (2) with a pending UI. The guide points to single-page-applications.md for shallow routing and client-only patterns.

Sources: app/guides/interactive-apps.md, app/guides/single-page-applications.md (confidence: high)

### 75. Client Component pages and instant navigation

A soft navigation into a page whose file starts with 'use client' behaves like an SPA transition with no server render at navigation time, but such a file cannot export `instant` (or metadata), and its hooks like useSearchParams still need Suspense for the static shell.

Docs: reach for a 'use client' page only when the page is fully interactive. Because this project needs per-route metadata, the practical shape is: Server Component page.tsx exporting `metadata` and rendering `<Suspense fallback={...}><Tool /></Suspense>` with Tool in a 'use client' file. If a route-level opt-out of instant-navigation validation is ever needed for a client page, wrap it: page.tsx (server) exports `export const instant = false` and renders the client component. Instant validation runs in development only by default (level 'warning'), on every Page and Default segment; app-wide opt-in-only mode is `experimental.instantInsights.validationLevel: 'manual-warning'`.

Sources: app/guides/instant-navigation.md, app/api-reference/file-conventions/route-segment-config/instant.md (confidence: high)

### 76. Colocation, private folders, route groups, src/

Files in app/ are not routable unless a segment has page.tsx or route.ts, so components, hooks and tests can be colocated safely; `_folder` opts a folder and its subfolders out of routing entirely and `(group)` folders organize routes without appearing in the URL.

Use `_components`/`_lib` inside route folders to avoid clashing with current or future special file names (layout, page, loading, not-found, error, global-error, route, template, default, plus metadata files icon/apple-icon/opengraph-image/twitter-image/sitemap/robots/manifest). A URL segment that must start with an underscore is written `%5Fname`. Route groups: `src/app/(tools)/contrast/page.tsx` serves /contrast and can share a `(tools)/layout.tsx`; two groups must not resolve to the same path (build error); giving different groups their own root layouts makes navigation between them a full page load. src/ rules: `public/`, package.json, next.config.ts, tsconfig.json and .env* stay at the project root; `src/app` is ignored if a root-level `app/` exists; `proxy.ts` must live inside `src/`; the `@/*` alias must point at `./src/*` (already configured). Component render order per segment: layout > template > error > loading > not-found > page.

Sources: app/getting-started/project-structure.md, app/api-reference/file-conventions/src-folder.md, app/api-reference/file-conventions/route-groups.md (confidence: high)

### 77. cacheComponents keeps previous routes mounted (React Activity)

With cacheComponents enabled, navigating away does not unmount a page: Next hides up to 3 recent routes with React <Activity> (display: none), preserving their React state and DOM, cleaning up their effects on hide and re-running them on show.

Consequences for this project: (1) picker/generator/contrast state survives navigating to another tool and back without any store, and also survives when you did not want it to (open dropdowns, popovers, dialogs, stale 'Copied!' status): reset those in a `useLayoutEffect(() => () => setOpen(false), [])` cleanup, or in <Link onNavigate>; native dialogs/popovers need `dialog.close()` / `hidePopover()` in cleanup. (2) Hidden pages stay in the document, so hard-coded ids collide across routes (label htmlFor, aria-describedby, popover targets, radio group names): use useId. (3) Effects run on every hide->show transition, not only on mount; global listeners (spacebar shortcut, paste, drag-drop) registered in effects with proper cleanup are automatically paused while hidden; make setup/cleanup idempotent. (4) Page-level <style>/CSS variables keep applying while hidden unless toggled (`style.media = 'not all'` in a ref cleanup). (5) Web Workers, video/audio and timers need explicit cleanup. (6) `<Fragment key={useRouter().bfcacheId}>` resets a subtree on push/replace but restores on back/forward (migration tool; prefer explicit resets). template.tsx still remounts children when its segment changes (not on search-param changes).

Sources: app/guides/preserving-ui-state.md, app/api-reference/config/next-config-js/cacheComponents.md, app/api-reference/functions/use-router.md, app/api-reference/file-conventions/template.md (confidence: high)

### 78. Playwright with Activity-hidden routes

Because previously visited routes remain in the DOM hidden, Playwright locators such as getByLabel, getByPlaceholder and .locator() can match hidden elements and fail with strict-mode violations or timeouts after a navigation.

Prefer role-based locators, which exclude hidden elements: `page.getByRole('button', { name: 'Copy HEX' })`. Otherwise filter explicitly: `page.getByLabel('Hex').filter({ visible: true })`, `page.locator('[data-testid="swatch"]').filter({ visible: true }).first()`. Be explicit about visibility in assertions too. Applies to @axe-core/playwright scans after multi-route flows as well (hidden trees are in the document). A separate `instant()` helper from `@next/playwright` exists for asserting the static shell/prefetched UI.

Sources: app/guides/preserving-ui-state.md, app/api-reference/file-conventions/route-segment-config/instant.md (confidence: high)

### 79. Route segment config removed under cacheComponents

With cacheComponents enabled the `dynamic`, `dynamicParams`, `revalidate`, `fetchCache` and `runtime` route segment exports are not supported, including `export const runtime = 'nodejs'`; `maxDuration` remains valid.

For src/app/api/extract/route.ts: do not write `export const runtime = 'nodejs'` (Cache Components always uses the Node.js runtime; the Edge runtime is deprecated) and do not use `export const dynamic = 'force-dynamic'`; `export const maxDuration = 60` is still the way to request a longer function duration (the platform enforces its own limit). `experimental_ppr` is also removed (PPR is the default behaviour under cacheComponents). To force request-time rendering in a Server Component use `await connection()` from 'next/server' rather than `dynamic = 'force-dynamic'`. Pages and layouts additionally support `ensureStatic` and `instant`.

Sources: app/api-reference/file-conventions/route-segment-config/index.md, app/api-reference/file-conventions/route-segment-config/runtime.md, app/api-reference/config/next-config-js/cacheComponents.md, app/api-reference/file-conventions/route.md, app/api-reference/file-conventions/route-segment-config/maxDuration.md, app/api-reference/functions/use-search-params.md (confidence: high)

### 80. Dynamic routes under cacheComponents: on-demand then cached

With cacheComponents + partialPrefetching, a dynamic route serves a prerendered App Shell instantly for params not listed in generateStaticParams, renders the URL-specific content, and stores the completed result in the ISR cache for later visits, provided params is awaited inside a <Suspense> boundary.

This is the documented model for /color/[hex] (16.7M values) and /palette/[colors]: never prebuild them all. Rules: (1) without generateStaticParams, params are runtime data and every read must be under <Suspense> (or loading.tsx), else a build/validation error; (2) if generateStaticParams is exported it must return at least one params object: an empty array is a build error under Cache Components (the old `return []` 'all paths at runtime' idiom no longer works); return a handful of real colors (e.g. named CSS colors) to get build-time validation and prerendered popular pages; (3) do not `await props.params` at the top of the page or layout even for listed params, because that ties the App Shell to one URL; pass the promise down:
export default function Page(props: PageProps<'/color/[hex]'>) {
  return (<main><Suspense fallback={<ColorSkeleton />}><ColorDetails params={props.params} /></Suspense></main>)
}
async function ColorDetails({ params }: Pick<PageProps<'/color/[hex]'>, 'params'>) { const { hex } = await params; ... }
(4) if every data access is cached/pure and params resolved, the background upgrade produces a fully static page; build-time validation only covers code paths hit by the sample params. (5) Links to such pages need prefetch={true} to trigger the upgrade before the click. `ensureStatic = 'navigation'` makes the first request wait for the complete static page instead of serving the fallback.

Sources: app/guides/incremental-static-regeneration-cache-components.md, app/api-reference/file-conventions/dynamic-routes.md, app/api-reference/functions/generate-static-params.md, messages/empty-generate-static-params.md, app/getting-started/caching.md, messages/instant-shell-url-data.md (confidence: high)

### 81. generateMetadata with params under cacheComponents

Under cacheComponents generateMetadata follows the same rules as components: reading params/searchParams (runtime data) defers metadata to request time, and if the rest of the page is fully prerenderable Next raises an error requiring an explicit choice.

For /color/[hex] the page body also reads params inside Suspense, so metadata streams with the other deferred content ("If other parts also defer to request time: ... metadata streams in"). Streamed metadata tags are appended to <body> for JS-capable bots; for HTML-limited bots (e.g. facebookexternalhit, Twitterbot) Next waits for generateMetadata and puts tags in <head>, so Open Graph previews still work. If a page hits the 'runtime data in generateMetadata' error, either cache metadata that only depends on external data with 'use cache' inside generateMetadata, or add a dynamic marker (`<Suspense fallback={null}><Connection /></Suspense>` where Connection awaits connection()). You cannot export both `metadata` and `generateMetadata` from the same segment.

Sources: app/api-reference/functions/generate-metadata.md, app/api-reference/file-conventions/loading.md (confidence: high)

### 82. Theme without flash

The documented no-flash theme pattern is a synchronous inline script in <head> of the root layout that reads localStorage and sets a data-theme attribute on <html>, with suppressHydrationWarning on <html>; reading a theme cookie in the root layout is discouraged because it opts the whole app out of static prerendering.

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem("theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()` }} /></head>
      <body>{children}</body>
    </html>
  )
}
Extend the script to fall back to matchMedia('(prefers-color-scheme: dark)') for 'system'. Dev-only gotcha: Strict Mode's remount resets <html> attributes to what JSX manages, clearing the script's attribute, so the theme toggle component should re-apply it in a `useLayoutEffect` (no-op in production). React warns about rendered <script> tags; alternatives are an InlineScript client helper (`type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}` + suppressHydrationWarning) or returning the script from useServerInsertedHTML. A strict CSP without 'unsafe-inline' needs a nonce. For state that must match the script (e.g. persisted UI), use a lazy useState initializer reading the same source. global-error and the default 404 do not inherit this theme.

Sources: app/guides/preventing-flash-before-hydration.md, app/api-reference/file-conventions/error.md, app/api-reference/file-conventions/not-found.md (confidence: high)

### 83. Layouts: no searchParams, no re-render, root layout rules

Layouts do not re-render on navigation and never receive searchParams or the pathname; the root layout must render <html> and <body> and must not contain manual <title>/<meta> tags (use the Metadata API).

Read the current path/query in a Client Component (usePathname/useSearchParams, with the Suspense rules above). With cacheComponents, loading.tsx is an ordinary Suspense boundary below the layout: runtime or uncached data read in a layout must have its own <Suspense> or the build errors. Layouts cannot pass data to children. Navigating between different root layouts is a full page load.

Sources: app/api-reference/file-conventions/layout.md, app/api-reference/file-conventions/loading.md, app/getting-started/layouts-and-pages.md (confidence: high)

### 84. redirect / permanentRedirect

redirect() (307) and permanentRedirect() (308) from next/navigation throw to stop rendering, default to a `replace` history entry outside Server Actions, cannot be called in event handlers, and in a streaming context are delivered as a client-side meta-tag redirect rather than an HTTP status.

Use permanentRedirect to canonicalize color URLs (e.g. /color/FFF or uppercase to /color/ffffff); call it outside try/catch; no `return` needed (never type). Because Cache Components sends the prerendered shell with a 200 before request-time code in the page runs, a redirect issued after awaiting params inside Suspense will be the streamed meta-tag form; for a true HTTP 308 do the canonicalization before render via next.config redirects or proxy.ts (the docs recommend those for redirects before the render process). In event handlers use useRouter().replace instead. This last inference combines the redirect and loading/status-code pages; verify with a build if SEO-critical.

Sources: app/api-reference/functions/redirect.md, app/api-reference/functions/permanentRedirect.md, app/api-reference/file-conventions/loading.md (confidence: medium)

### 85. Other Next 16 changes that touch routing files

middleware.ts is renamed to proxy.ts (export `proxy`, Node.js runtime only); opengraph-image/twitter-image/icon functions receive `params` (and `id`) as Promises; sitemap's `id` is a Promise; parallel-route slots require default.tsx; next dev writes to .next/dev; scroll-behavior: smooth is no longer overridden during navigation.

For this project: any request-level logic (hex validation, canonical redirects) goes in src/proxy.ts as `export function proxy(request: NextRequest) {}`. src/app/color/[hex]/opengraph-image.tsx must do `export default async function Image({ params }: { params: Promise<{ hex: string }> }) { const { hex } = await params }`; generateImageMetadata still receives synchronous params. With generateSitemaps: `export default async function sitemap({ id }) { const resolvedId = await id }`. If a modal/intercepting-route pattern with @slots is added, each slot needs default.tsx or the build fails. If the app sets `scroll-behavior: smooth` on html and wants instant jumps on route change, add `data-scroll-behavior="smooth"` to <html>. Minimums: Node.js 20.9+, TypeScript 5.1+, Chrome/Edge/Firefox 111+, Safari 16.4+. Turbopack is the default bundler for dev and build.

Sources: app/guides/upgrading/version-16.md, app/api-reference/file-conventions/default.md, app/api-reference/cli/next.md (confidence: high)

## metadata-pwa

### 86. metadata: static export

Static metadata is `export const metadata: Metadata = {...}` (type imported from 'next') in a layout.tsx or page.tsx that is a Server Component; a segment cannot export both `metadata` and `generateMetadata`.

Every tool route (/contrast, /gradient, ...) should keep page.tsx as a Server Component that exports `metadata` and renders a 'use client' child for the interactive tool. The docs say: if metadata does not depend on request information, use the static object, not generateMetadata.

```tsx
import type { Metadata } from 'next'
export const metadata: Metadata = { title: 'Contrast checker', description: '...' }
export default function Page() { return <ContrastTool /> }
```
Two tags are always emitted without any config: `<meta charset="utf-8">` and `<meta name="viewport" content="width=device-width, initial-scale=1">`. Do not add a viewport meta tag by hand.

Sources: app/getting-started/metadata-and-og-images.md, app/api-reference/functions/generate-metadata.md (confidence: high)

### 87. metadata: generateMetadata signature

`generateMetadata({ params, searchParams }, parent)` receives `params` and `searchParams` as Promises and `parent` as `ResolvingMetadata` (a promise of the parent segments' resolved metadata); it may be sync or async and returns `Metadata`.

```tsx
import type { Metadata, ResolvingMetadata } from 'next'
type Props = {
  params: Promise<{ hex: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}
export async function generateMetadata({ params }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const { hex } = await params
  return { title: `#${hex}` }
}
```
The first argument can instead be typed with the global helpers `PageProps<'/color/[hex]'>` (pages) or `LayoutProps<'/route'>` (layouts); these are generated by `next dev`, `next build` or `next typegen` and need no import. `searchParams` is only available in page.js segments. `redirect()` and `notFound()` may be called inside generateMetadata. `fetch` calls are memoized across generateMetadata, generateStaticParams, layouts and pages; use React `cache()` to share non-fetch work between generateMetadata and the page.

Sources: app/api-reference/functions/generate-metadata.md, app/getting-started/metadata-and-og-images.md, app/api-reference/file-conventions/page.md (confidence: high)

### 88. metadata: metadataBase

`metadataBase` (absolute URL string or `URL`) should be set once in the root layout; relative URL fields in that segment and below are composed with it, and without it social image URLs use a fallback origin and can produce a warning.

```tsx
// src/app/layout.tsx
export const metadata: Metadata = {
  metadataBase: new URL('https://example.com'),
  title: { template: '%s | Color Toolkit', default: 'Color Toolkit' },
}
```
Composition rules: `/`, `./` -> base; `payments`, `/payments`, `./payments`, `../payments` all -> `https://acme.com/payments` (a leading slash does NOT replace the base path); an absolute URL in a field ignores metadataBase; duplicate slashes are normalised. Gotcha with Cache Components: if `generateMetadata` uses `'use cache'`, its return value must be serializable and `URL` instances are not supported, so return `metadataBase` as a string (`url.toString()`) there.

Sources: app/api-reference/functions/generate-metadata.md (confidence: high)

### 89. metadata: title templates

`title.template` applies only to child segments, never to the segment that defines it, and `title.default` is required whenever a template is defined.

Root layout: `title: { template: '%s | Color Toolkit', default: 'Color Toolkit' }`. A page then sets `title: 'Contrast checker'` -> `Contrast checker | Color Toolkit`. The home page (same segment as the root layout) does NOT get the template; it falls back to `default` unless it sets its own title. Use `title: { absolute: '...' }` in a page to ignore the parent template. `title.template` in a page.tsx has no effect.

Sources: app/api-reference/functions/generate-metadata.md (confidence: high)

### 90. metadata: canonical URLs

Canonical URLs are set with `alternates.canonical`, which accepts a URL string, `URL`, or `{ url, title? }`, and is resolved against `metadataBase` when relative.

```tsx
return { alternates: { canonical: `/color/${hex}` } }
// -> <link rel="canonical" href="https://example.com/color/ff0000" />
```
Useful for normalising `/color/[hex]` variants (case, 3-digit vs 6-digit) and for tool pages whose state is in search params (set a static canonical without the query string in the page's static `metadata`).

Sources: app/api-reference/functions/generate-metadata.md (confidence: high)

### 91. metadata: merging is shallow

Metadata from root to page is merged shallowly: a segment that defines `openGraph`, `twitter` or `robots` replaces the whole object from parent segments (only `other` is merged key by key).

If the root layout sets `openGraph: { siteName, images, ... }` and `/color/[hex]` returns `openGraph: { title }`, the page loses siteName and inherited images. Share fields through a spread constant: `openGraph: { ...sharedOpenGraph, title }`. The docs also warn that a child that defines `openGraph`/`twitter` without `images` and has no colocated image file can lose inherited images. When `openGraph` is set, its title, description and images populate missing Twitter fields; if `twitter.card` is omitted it resolves to `summary_large_image` when images exist, else `summary`.

Sources: app/api-reference/functions/generate-metadata.md, app/api-reference/file-conventions/metadata/opengraph-image.md (confidence: high)

### 92. cacheComponents: generateMetadata rules

With `cacheComponents: true`, `generateMetadata` follows component rules: `params`, `searchParams`, `cookies()`, `headers()` are runtime data and uncached fetches defer to request time, and Next.js raises a build/dev error when metadata is the ONLY non-prerenderable part of an otherwise fully prerenderable route.

Errors: "Next.js encountered runtime data in generateMetadata()" / "...uncached data in generateMetadata()". Consequences for this project:
- A tool page such as /contrast must NOT read `searchParams` in generateMetadata (e.g. to title the page from `?fg=&bg=`) while its shell is static; use a static `metadata` export and update anything query-dependent on the client.
- Fixes offered by the docs: (1) static `metadata`; (2) for per-param metadata pair `generateStaticParams` with `generateMetadata` (add `'use cache'` when it does I/O); (3) `'use cache'` as the first statement of generateMetadata for external data (params read inside become part of the cache key automatically; cannot be combined with cookies()/headers()); (4) a dynamic marker: a component that does `await connection()` and returns null, rendered inside `<Suspense fallback={null}>` in the page.
- A `'use cache'` scope with `expire` under 5 minutes, `stale` under 30 seconds or `revalidate: 0` is itself treated as runtime data.
- You cannot wrap generateMetadata in Suspense.
- Opt-outs: `export const instant = false` on the segment, or `experimental.instantInsights.validationLevel: 'manual-warning'`.
- Debug with `next build --debug-prerender` and `next build --debug-build-paths /color/ff0000`.

Sources: app/api-reference/functions/generate-metadata.md, messages/blocking-prerender-metadata-runtime.md, messages/blocking-prerender-metadata-dynamic.md, messages/next-prerender-dynamic-metadata.md, app/guides/migrating-to-cache-components.md (confidence: high)

### 93. cacheComponents: root layout metadata must be static

The framework-synthesized routes `/_not-found` and `/_global-error` inherit the root layout's `generateMetadata`/`generateViewport` and must be statically prerendered, so request-dependent metadata or viewport in the root layout fails the build even with a dynamic marker or `instant = false`.

Keep `src/app/layout.tsx` on plain `export const metadata` and `export const viewport` objects. Do not read a theme cookie in the root layout's generateViewport/generateMetadata. The documented escape hatch is the experimental `global-not-found.js`, which bypasses the root layout.

Sources: messages/blocking-prerender-metadata-runtime.md, messages/blocking-prerender-metadata-dynamic.md, messages/blocking-prerender-viewport-runtime.md (confidence: high)

### 94. cacheComponents: /color/[hex] dynamic route + metadata

For a dynamic segment under Cache Components, `generateStaticParams` must return at least one param (an empty array is a build error), unlisted params are rendered on demand and saved after the first successful request, and the `dynamicParams`, `dynamic`, `revalidate` and `fetchCache` segment configs are removed.

Pattern for `src/app/color/[hex]/page.tsx` (never prebuild 16.7M values):
```tsx
export function generateStaticParams() {
  return [{ hex: 'ff0000' }, { hex: '000000' }] // a few real samples, at least one
}
export async function generateMetadata({ params }: PageProps<'/color/[hex]'>): Promise<Metadata> {
  const { hex } = await params
  return { title: `#${hex}`, alternates: { canonical: `/color/${hex}` } }
}
```
The docs' per-param example adds `'use cache'` inside generateMetadata because it fetches a post; the caching guide says pure computations and module imports are "predictable values" that prerender automatically, so a pure culori computation should not need it (inference, verify in the build route table). Listed params are fully prerendered with metadata in the HTML; other URLs get the App Shell first and are upgraded in the background and cached (App Shell for unlisted params is served from 16.3). Build-time validation only covers code paths hit by the sample params. For invalid hex call `notFound()`; there is no `dynamicParams = false`. Without generateStaticParams all params are runtime data and param access must be inside `<Suspense>`.

Sources: app/api-reference/functions/generate-static-params.md, app/api-reference/file-conventions/dynamic-routes.md, app/api-reference/file-conventions/route-segment-config/dynamicParams.md, app/api-reference/file-conventions/route-segment-config/index.md, app/guides/incremental-static-regeneration-cache-components.md, messages/empty-generate-static-params.md, app/getting-started/caching.md (confidence: medium)

### 95. opengraph-image.tsx: exports and signature

A generated `opengraph-image.tsx` default-exports a function returning a `Response` and may export `alt: string`, `size: { width, height }` and `contentType: string`; since v16.0.0 its `params` prop is a Promise.

```tsx
// src/app/color/[hex]/opengraph-image.tsx
import { ImageResponse } from 'next/og'

export const alt = 'Color swatch'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image({ params }: { params: Promise<{ hex: string }> }) {
  const { hex } = await params
  return new ImageResponse(
    <div style={{ display: 'flex', width: '100%', height: '100%', background: `#${hex}` }} />,
    { ...size }
  )
}
```
Accessing `params.hex` synchronously (the Next 15 style) is a breaking change in 16. The only props are `params` and, when `generateImageMetadata` is used, `id` (also a Promise); there is no `searchParams` or request object. `alt` is a static export, so it cannot vary per colour unless generateImageMetadata is used. Head output: og:image, og:image:alt, og:image:type, og:image:width, og:image:height. `twitter-image.tsx` has the identical contract. Static alternative: `opengraph-image.(jpg|jpeg|png|gif)` plus `opengraph-image.alt.txt`; build fails above 8MB (opengraph) / 5MB (twitter).

Sources: app/api-reference/file-conventions/metadata/opengraph-image.md, app/guides/upgrading/version-16.md, app/getting-started/metadata-and-og-images.md (confidence: high)

### 96. ImageResponse: import, options, CSS, fonts, limits

`ImageResponse` is imported from `next/og` (moved from `next/server` in v14), supports only flexbox plus a subset of CSS (no `display: grid`), accepts only ttf/otf/woff fonts, and has a maximum bundle size of 500KB including JSX, CSS, fonts and images.

```ts
new ImageResponse(element, {
  width?: number = 1200, height?: number = 630,
  emoji?: 'twemoji' | 'blobmoji' | 'noto' | 'openmoji' = 'twemoji',
  fonts?: { name: string, data: ArrayBuffer, weight: number, style: 'normal' | 'italic' }[],
  debug?: boolean = false,
  renderer?: 'resvg' | 'sharp' = 'resvg',
  status?: number = 200, statusText?: string, headers?: Record<string, string>,
})
```
- Built on @vercel/og, Satori and Resvg; the supported CSS list is Satori's. Supported: flexbox, absolute positioning, custom fonts, text wrapping, centering, nested images.
- woff2 is not in the supported list; ttf/otf are preferred over woff for parse speed.
- If the 500KB limit is exceeded, shrink assets or fetch them at runtime. Keep the OG font to one small ttf.
- `renderer: 'sharp'` is Node-only, needs the `sharp` package and falls back to resvg; do not use it when image sources are user-controlled.
- Load fonts/assets once at module scope, relative to the project root:
```tsx
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
const font = await readFile(join(process.cwd(), 'assets/Inter-SemiBold.ttf'))
// options: fonts: [{ name: 'Inter', data: font, style: 'normal', weight: 400 }]
```
- `<img src>` accepts a base64 data URL, or an ArrayBuffer with a `@ts-expect-error` comment.
- `ImageResponse` can also be returned from an ordinary Route Handler `GET`.

Sources: app/api-reference/functions/image-response.md, app/api-reference/file-conventions/metadata/opengraph-image.md, app/guides/upgrading/version-14.md (confidence: high)

### 97. OG image: runtime constraints

The Edge runtime is deprecated and, with Cache Components enabled, the `runtime` route segment export must be removed entirely (even `runtime = 'nodejs'`), so OG image routes run on the default Node.js runtime.

Do NOT write `export const runtime = 'edge'` in opengraph-image.tsx (the common Next 13-15 pattern). Do not write `export const runtime = 'nodejs'` either in this project, including in `/api/extract/route.ts`; Node.js is the default and Cache Components does not support the `runtime` config. Likewise `dynamic`, `revalidate`, `fetchCache` and `dynamicParams` exports are removed under Cache Components. The remaining segment configs are `maxDuration`, `preferredRegion`, and (pages/layouts) `ensureStatic`, `instant`, `prefetch`. Node APIs such as `node:fs` are therefore available in OG image files.

Sources: app/api-reference/file-conventions/route-segment-config/runtime.md, app/api-reference/file-conventions/route-segment-config/index.md, app/guides/migrating-to-cache-components.md, messages/edge-runtime-deprecated.md (confidence: high)

### 98. OG image: caching behaviour

Generated metadata images are special Route Handlers that are prerendered at build time and cached by default unless they use Request-time APIs or uncached data, but one placed inside a dynamic segment implicitly depends on `params`, is treated as dynamic, shows as `ƒ` in the build route table, renders on demand and does not use PPR.

`src/app/opengraph-image.tsx` (site default) is built once at build time. `src/app/color/[hex]/opengraph-image.tsx` and `src/app/palette/[colors]/opengraph-image.tsx` render per request for params not covered by `generateStaticParams`; the docs' advice for file-based metadata in a dynamic segment is to pair it with `generateStaticParams` or use a static file. Under Cache Components a `GET` handler stops prerendering on network requests, DB queries, async file system operations, request properties, cookies()/headers()/connection(), or random values and timestamps (so avoid `Date.now()`/`Math.random()` in image code). The docs do not state what Cache-Control an on-demand image gets; `ImageResponse` accepts a `headers` option if explicit cache headers are wanted.

Sources: app/api-reference/file-conventions/metadata/opengraph-image.md, app/api-reference/file-conventions/metadata/index.md, app/guides/building.md, messages/blocking-prerender-metadata-runtime.md, app/getting-started/route-handlers.md, app/api-reference/functions/image-response.md (confidence: medium)

### 99. OG image: precedence and placement rules

A page's explicit `openGraph.images` or `twitter.images` (even `[]`, `null` or `undefined`) overrides a colocated or inherited `opengraph-image`/`twitter-image` file, and image files cannot live inside catch-all segments.

For /color/[hex] and /palette/[colors], omit the `images` key entirely from `openGraph`/`twitter` in generateMetadata so the colocated opengraph-image.tsx is used. Do not make `/palette/[...colors]` a catch-all if you want a colocated OG image: Next.js reports an error for `opengraph-image`/`icon` files in `[...slug]` or `[[...slug]]`. The documented workaround is a Route Handler outside the catch-all (`app/og/[...slug]/route.tsx` returning `new ImageResponse(...)`) referenced from generateMetadata: `openGraph: { images: [image] }, twitter: { images: [image] }`. The same Route Handler approach is needed for any OG image that depends on search params, because image files only receive `params`.

Sources: app/api-reference/file-conventions/metadata/opengraph-image.md, app/api-reference/functions/generate-metadata.md, app/api-reference/file-conventions/metadata/app-icons.md (confidence: high)

### 100. generateImageMetadata

`generateImageMetadata` exists and is only needed to emit several images (or several sizes/variants of an icon) from one metadata image file, or to avoid hard-coding `alt`/`size`/`contentType`; it is not required for a single OG image per route.

It returns an array of `{ id: string (required), alt?, size?, contentType? }`. Version 16 asymmetry: `generateImageMetadata({ params })` still receives `params` synchronously, while the image function receives `params` and `id` as Promises:
```tsx
export function generateImageMetadata({ params }: { params: { hex: string } }) {
  return [{ id: 'default', alt: `Swatch of #${params.hex}`, size: { width: 1200, height: 630 }, contentType: 'image/png' }]
}
export default async function Image({ params, id }: { params: Promise<{ hex: string }>; id: Promise<string | number> }) {
  const { hex } = await params
  const imageId = await id
  // ...
}
```
This is the documented way to get a per-colour `alt` on a file-based OG image, since the plain `alt` export is static.

Sources: app/api-reference/functions/generate-image-metadata.md, app/guides/upgrading/version-16.md, app/api-reference/file-conventions/metadata/opengraph-image.md (confidence: high)

### 101. sitemap.ts

`app/sitemap.ts` default-exports a function returning `MetadataRoute.Sitemap` (type from 'next'), and under Cache Components a sitemap that calls `new Date()` or fetches uncached data is silently generated on every request unless the function is async with `'use cache'`.

```ts
import type { MetadataRoute } from 'next'
import { cacheLife } from 'next/cache'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  'use cache'
  cacheLife('max') // date reused for 30 days, then regenerated in the background
  return [{ url: 'https://example.com', lastModified: new Date(), changeFrequency: 'yearly', priority: 1 }]
}
```
Entry shape: `{ url: string; lastModified?: string | Date; changeFrequency?: 'always'|'hourly'|'daily'|'weekly'|'monthly'|'yearly'|'never'; priority?: number; alternates?: { languages? }; images?: string[]; videos?: Videos[] }`. Unlike a `GET` Route Handler body, the sitemap function accepts `'use cache'` directly. The build gives no warning either way: check the `next build` route table, where `/sitemap.xml` should be `○` (Static), not `ƒ`. Simplest alternative: use a fixed date string constant instead of `new Date()`.

Sources: app/api-reference/file-conventions/metadata/sitemap.md, app/guides/migrating-to-cache-components.md (confidence: high)

### 102. generateSitemaps

`generateSitemaps()` returns an array of `{ id }` objects to split a sitemap into several files served at `/.../sitemap/[id].xml`, and since v16.0.0 the sitemap function receives `id` as `Promise<string>`.

```ts
export async function generateSitemaps() { return [{ id: 0 }, { id: 1 }] }
export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const id = Number(await props.id) // resolves to a string; the docs example multiplies it directly, which strict TS rejects
  // Google's limit is 50,000 URLs per sitemap
}
```
Alternative: nest `sitemap.ts` files in several segments (`app/sitemap.ts`, `app/color/sitemap.ts`). For this project the 16.7M `/color/[hex]` URLs cannot be enumerated sensibly; a single sitemap with tool routes, curated palettes and named/Tailwind/Material colours stays far below 50,000 and needs no generateSitemaps. The docs do not mention an automatically generated sitemap index; `robots.ts` accepts `sitemap: string | string[]`, so multiple sitemap URLs can be listed there.

Sources: app/api-reference/functions/generate-sitemaps.md, app/api-reference/file-conventions/metadata/sitemap.md, app/api-reference/file-conventions/metadata/robots.md (confidence: high)

### 103. robots.ts

`app/robots.ts` (root of app only) default-exports a function returning `MetadataRoute.Robots` with `rules` (object or array), optional `sitemap: string | string[]` and `host`.

```ts
import type { MetadataRoute } from 'next'
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: 'https://example.com/sitemap.xml',
  }
}
```
Rule fields: `userAgent?: string | string[]`, `allow?`, `disallow?: string | string[]`, `crawlDelay?: number`, and `other?: Record<string, string | number | Array<string | number>>` (added in v16.3.0, passed through verbatim). Cached by default unless it uses a Request-time API. Per-page robots directives go in `metadata.robots` (`{ index: false, follow: true }`); the legacy object keys `noindex`/`nofollow` are not accepted.

Sources: app/api-reference/file-conventions/metadata/robots.md, app/api-reference/functions/generate-metadata.md (confidence: high)

### 104. manifest.ts

`app/manifest.ts` (or static `app/manifest.json` / `app/manifest.webmanifest`), placed in the root of `app`, default-exports a function returning `MetadataRoute.Manifest`; it is a special Route Handler cached by default.

```ts
import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Color Toolkit', short_name: 'Colors', description: '...',
    start_url: '/', display: 'standalone',
    background_color: '#ffffff', theme_color: '#ffffff',
    icons: [
      { src: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
```
The PWA guide puts the manifest icon PNGs in `public/` and references them by fixed path (code-generated `icon.tsx` routes get hashed `/icon?<generated>` URLs). The metadata files index says Next.js serves the file and updates the relevant head elements automatically; `metadata.manifest` exists separately for pointing at a manifest URL by hand. Use the `MetadataRoute.Manifest` type for the full option list. For iOS, the `metadata.appleWebApp` field (`true` or `{ capable, title, statusBarStyle: 'default' | 'black' | 'black-translucent', startupImage }`) emits the Apple web-app tags.

Sources: app/api-reference/file-conventions/metadata/manifest.md, app/guides/progressive-web-apps.md, app/api-reference/file-conventions/metadata/index.md, app/api-reference/functions/generate-metadata.md (confidence: medium)

### 105. icons: file conventions

`favicon.ico` is only valid in the root of `app/` and cannot be generated with code; `icon.(ico|jpg|jpeg|png|svg)` and `apple-icon.(jpg|jpeg|png)` can be placed in any segment, and multiple icons use numeric suffixes (`icon1.png`, `icon2.png`).

Head output: `<link rel="icon" href="/favicon.ico" sizes="any">`, `<link rel="icon" href="/icon?<generated>" type="image/<generated>" sizes="<generated>">`, `<link rel="apple-touch-icon" href="/apple-icon?<generated>" ...>`. `sizes="any"` is used for `.svg`. `apple-icon` does not accept svg. For static metadata files the docs say to use these files inside `app/` rather than `public/`. Icons can alternatively be declared via `metadata.icons` (`{ icon: [{ url, media: '(prefers-color-scheme: dark)' }], shortcut, apple, other }`), which supports a dark-mode icon variant through `media`.

Sources: app/api-reference/file-conventions/metadata/app-icons.md, app/api-reference/functions/generate-metadata.md, app/api-reference/file-conventions/public-folder.md (confidence: high)

### 106. icons: generating with code

`icon.tsx` / `apple-icon.tsx` default-export a function that returns `Blob | ArrayBuffer | TypedArray | DataView | ReadableStream | Response` (an `ImageResponse` qualifies) and may export `size` and `contentType`; `params` is a Promise since v16.

```tsx
// src/app/icon.tsx
import { ImageResponse } from 'next/og'
export const size = { width: 32, height: 32 }
export const contentType = 'image/png'
export default function Icon() {
  return new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', background: 'black' }} />, { ...size })
}
```
Generated icons are prerendered at build time and cached unless they use Request-time APIs or uncached data. An `icon.tsx` inside a dynamic segment (e.g. a per-colour favicon under `color/[hex]/`) implicitly depends on params and becomes dynamic; under Cache Components that can trigger the "runtime data in generateMetadata() or file-based metadata" error on an otherwise static route unless paired with generateStaticParams. Icons cannot be placed in catch-all segments. Use `generateImageMetadata` for several sizes from one file. There is no `alt` export for icons.

Sources: app/api-reference/file-conventions/metadata/app-icons.md, messages/blocking-prerender-metadata-runtime.md, messages/next-prerender-dynamic-metadata.md (confidence: high)

### 107. viewport and theme-color

`themeColor`, `colorScheme` and viewport settings must be exported through `export const viewport: Viewport` or `generateViewport` (Server Components only, not both in one segment); the same keys inside `metadata` have been deprecated since Next.js 14.

```tsx
// src/app/layout.tsx
import type { Viewport } from 'next'
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
  colorScheme: 'light dark',
}
```
Output: two `<meta name="theme-color" media="...">` tags and `<meta name="color-scheme">`. `themeColor` accepts a string, `{ color, media? }` or an array. `colorScheme` accepts 'normal' | 'light' | 'dark' | 'light dark' | 'dark light' | 'only light'. Defaults `width: 'device-width'`, `initialScale: 1` are kept unless overridden; other fields: `height`, `minimumScale`, `maximumScale`, `userScalable`, `viewportFit: 'auto' | 'contain' | 'cover'`, `interactiveWidget`. `generateViewport({ params })` exists for per-route values (params typed via PageProps/LayoutProps). A codemod `metadata-to-viewport-export` migrates old code.

Sources: app/api-reference/functions/generate-viewport.md, app/api-reference/functions/generate-metadata.md (confidence: high)

### 108. viewport with cacheComponents and the manual theme override

Under Cache Components the viewport cannot be streamed, so a `generateViewport` that reads runtime data (cookies, headers, params, searchParams) blocks the whole route and raises an error unless the segment opts out; the docs recommend a static `themeColor` with a client-side correction after hydration instead.

Media-query `themeColor` follows the system scheme only. For the manual light/dark override stored in localStorage, keep the static `viewport` export and update the `<meta name="theme-color">` content on the client when the user toggles (the docs' wording: "A static themeColor with a client-side correction after hydration may give a better experience than blocking the entire navigation"). Per-route theme colour from `params` (e.g. tinting the browser UI with the colour on /color/[hex]) would make generateViewport depend on runtime data; allowed fixes are `'use cache'` for external non-runtime data, wrapping `<html>` in `<Suspense fallback={null}>` in the layout, or `export const instant = false` on a nested (not root) layout. For the no-flash theme itself the docs' pattern is an inline `<script dangerouslySetInnerHTML>` in `<head>` of the root layout that reads localStorage and sets `data-theme` on `<html>`, with `suppressHydrationWarning` on `<html>`.

Sources: app/api-reference/functions/generate-viewport.md, messages/blocking-prerender-viewport-runtime.md, app/guides/preventing-flash-before-hydration.md (confidence: high)

### 109. offline-support guide: what it is

There is NO built-in service worker or offline cache in Next.js 16.5; the offline-support guide ("Handling connectivity drops") documents the experimental `experimental.useOffline` flag, which keeps failed framework requests pending and retries them when the connection returns, plus a `useOffline()` hook from `next/offline`.

Exact setup from the guide:
1. next.config.ts:
```ts
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: { useOffline: true },
}
```
(the turbopack rules key in this project's config stays as is; only the `experimental.useOffline` key is added).
2. Have a `<Link>` to each route in the viewport of the page the user is on; Next.js prefetches that route's App Shell, and that prefetch is what makes the shell available for an offline soft navigation.
3. Put uncached/dynamic parts of the destination behind `<Suspense>` (or a route-level `loading.tsx` when not using Cache Components).
4. Optional UI: a client component using the hook, e.g. a banner in the root layout or an offline-aware Suspense fallback:
```tsx
'use client'
import { useOffline } from 'next/offline'
export function OfflineBanner() {
  const isOffline = useOffline()
  if (!isOffline) return null
  return <div role="status">Offline. Pending requests will retry once you are back online.</div>
}
```
5. Test only with `next build && next start`; dev mode is not a reliable reference. Use DevTools > Network > Offline.
Both the guide and the API pages are marked `version: experimental`; version history says `v16.x.0`.

Sources: app/guides/offline-support.md, app/api-reference/functions/use-offline.md, app/api-reference/config/next-config-js/useOffline.md (confidence: high)

### 110. offline-support: what is covered and how retry works

With `experimental.useOffline`, a failed soft navigation, RSC data fetch, prefetch or Server Action no longer throws; it stays pending (Suspense fallback or pending transition) and runs once when a connectivity check succeeds.

Mechanics: offline state is entered by the browser `offline` event or by any framework request rejecting with a non-abort, non-timeout error. While offline, Next.js polls with one `HEAD` request to the current page URL with the RSC header, aborted after 200 ms (a normal resolve or the 200 ms timeout both count as online). Delays: 500 ms, 1 s, 2 s, then 3 s forever; the browser `online` event triggers an immediate check; polling never gives up until success or page unload. Only the last navigation attempt is kept pending. `useOffline()` takes no parameters, returns `true` when offline, `false` when online, on the server and before hydration, and always `false` without the flag. It is described as more reliable than `navigator.onLine`. While a Server Action is pending offline, clicking a link may appear to do nothing because the navigation queues behind the same signal. A parameterised route renders its shared App Shell offline; if the link was prefetched with its per-link data, the content also renders offline.

Sources: app/api-reference/config/next-config-js/useOffline.md, app/api-reference/functions/use-offline.md, app/guides/offline-support.md (confidence: high)

### 111. offline-support: limitations

The useOffline feature only applies to soft navigations into already-prefetched routes and Server Action calls from the current page; a full page load or reload while offline still fails, and full offline loads need a service worker.

Limitations stated in the docs:
- It caches nothing persistently; it relies on the in-memory client prefetch of App Shells.
- "A full page reload while offline still fails because the browser needs the network to deliver the HTML; full offline loads would need a service worker (see the Progressive Web Apps guide)".
- Your own `fetch()` calls in Client Components (and React Query/SWR) do not enter the offline state and are not retried, so the `/api/extract` POST call must handle network failure itself.
- A framework request blocked for other reasons (e.g. a redirect to another origin failing CORS) also triggers the connectivity check and is retried; use `<a>` for links that redirect cross-origin.
- Experimental.
For this project's requirement (installable PWA, picker and image tools working offline from a cold start) the flag is at most a complement: a real service worker that caches the HTML and static assets is still required.

Sources: app/guides/offline-support.md, app/api-reference/config/next-config-js/useOffline.md, app/guides/progressive-web-apps.md (confidence: high)

### 112. PWA guide: service worker file and registration

The bundled PWA guide writes the service worker by hand at `lib/service-worker.js` (not `public/sw.js`) and registers it from a client component with `navigator.serviceWorker.register(new URL('../lib/service-worker.js', import.meta.url), { scope: '/', updateViaCache: 'none' })`.

```tsx
'use client'
useEffect(() => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(
      new URL('../lib/service-worker.js', import.meta.url),
      { scope: '/', updateViaCache: 'none' }
    )
  }
}, [])
```
The guide's worker only handles `push` and `notificationclick`; it contains no fetch handler, precache or offline logic. For "full service-worker-based offline caching" the guide says "one option is Serwist", which has Next.js integration examples for both Turbopack (`examples/next-turbo-basic`) and webpack. Turbopack treats `new URL('./file', import.meta.url)` as a project file reference, includes it in the build output and rewrites the URL; for `new Worker(new URL(...))` it also bundles the worker script (relevant to the image-extraction Web Worker); `/* turbopackIgnore: true */` opts an expression out. Note the inconsistency: the same guide's security headers target `source: '/sw.js'`, a path the `lib/service-worker.js` registration does not obviously produce. Files in `public/` are served from `/` with `Cache-Control: public, max-age=0`, so a hand-written `public/sw.js` would be reachable at `/sw.js`, but this version's guide does not show that approach.

Sources: app/guides/progressive-web-apps.md, app/guides/lazy-loading.md, app/guides/migrating/from-create-react-app.md, app/api-reference/file-conventions/public-folder.md (confidence: high)

### 113. PWA guide: security headers

The PWA guide configures security headers in `next.config` `headers()`: global `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and for `/sw.js` a JavaScript content type, no-cache Cache-Control and a strict CSP.

```js
async headers() {
  return [
    { source: '/(.*)', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ] },
    { source: '/sw.js', headers: [
      { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
      { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
      { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
    ] },
  ]
}
```
The no-cache header ensures users always get the latest worker. The CSP guide lists service workers as a common CSP violation source ("Add appropriate policies for service worker scripts"). If a `proxy.ts` is ever added, its matcher should exclude metadata files, e.g. `'/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)'`.

Sources: app/guides/progressive-web-apps.md, app/guides/content-security-policy.md, app/api-reference/file-conventions/proxy.md, app/api-reference/file-conventions/metadata/index.md (confidence: high)

### 114. PWA guide: install prompts

Installability requires only a valid web app manifest and HTTPS; browsers then show their own install prompt, and the docs advise against a custom `beforeinstallprompt` button because it is not cross-browser (does not work on Safari iOS).

The guide states install prompts can be triggered "without needing offline support". Its `InstallPrompt` client component only shows instructions on iOS ("tap the share button and then Add to Home Screen") and hides itself when already installed:
```tsx
setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream)
setIsStandalone(window.matchMedia('(display-mode: standalone)').matches)
```
Both are computed in `useEffect` to avoid hydration mismatch. For this project (no placeholder buttons): do not ship an "Install" button that does nothing on Safari/Firefox; either rely on the browser prompt or show a `beforeinstallprompt` button only when the event has fired. Local HTTPS testing: `next dev --experimental-https`.

Sources: app/guides/progressive-web-apps.md (confidence: high)

### 115. JSON-LD

The recommendation is to render JSON-LD as a native `<script type="application/ld+json">` inside the layout or page component (not `next/script` and not the Metadata API), escaping `<` because `JSON.stringify` does not sanitise XSS payloads.

```tsx
<script
  type="application/ld+json"
  dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
/>
```
The escape matters here because `/color/[hex]` and `/palette/[colors]` put URL-derived values into the payload; validate the param with Zod first as well. Types are available from the community package `schema-dts` (`WithContext<Product>` etc.). Validate with Google's Rich Results Test or the Schema Markup Validator.

Sources: app/guides/json-ld.md (confidence: high)

### 116. streaming metadata and bots

For dynamically rendered pages metadata is streamed and appended to `<body>` after the initial UI, while HTML-limited bots (detected by User-Agent, e.g. Twitterbot, Slackbot, Bingbot, facebookexternalhit) get a blocking response with metadata in `<head>`; prerendered pages have metadata in the initial HTML because it is resolved at build time.

- Streaming metadata exists since v15.2.0. Googlebot is verified to read streamed metadata from the full DOM and is deliberately not in the blocking list.
- `htmlLimitedBots` in next.config REPLACES the default regex (not merged): `htmlLimitedBots: /MyBot|Other/`; `htmlLimitedBots: /.*/` disables streaming metadata entirely at the cost of slower responses for everyone.
- With Cache Components: normal visitors and DOM-capable crawlers get the prerendered shell immediately and metadata streams in; HTML-limited bots skip the static shell and the page is rendered dynamically at request time so metadata lands in `<head>`. Therefore everything the shell needs at build time must also be available at request time, or those bots receive a 500.
- Practical result for /color/[hex]: a link-preview bot hitting a never-visited colour still gets title, description and og:image in `<head>`. A test that inspects `<head>` with a normal browser User-Agent on a first-visit dynamic URL may find the tags in `<body>` instead; test with a bot User-Agent or a prerendered sample.

Sources: app/api-reference/functions/generate-metadata.md, app/getting-started/metadata-and-og-images.md, app/api-reference/config/next-config-js/htmlLimitedBots.md, app/getting-started/caching.md, app/guides/streaming.md, app/api-reference/file-conventions/loading.md (confidence: high)

### 117. SEO: notFound() status under streaming

With Cache Components the prerendered shell is sent first with status 200, so a request-time `notFound()` inside the page yields a streamed not-found UI with HTTP 200 plus an injected `<meta name="robots" content="noindex">`, not a real 404.

For invalid values such as `/color/zzzzzz`: an interrupt keeps its status only when it runs during prerendering, before the response begins. "A request-time check inside the page runs after the shell is sent, even when the shell is empty and the route sets instant = false, so the status remains 200." The docs' way to get a true 404 is to check the slug in Proxy (`proxy.ts`) and rewrite to a not-found route or return a 404 response there, keeping the check fast (a hex/palette regex check qualifies). Otherwise accept the soft 404 with noindex.

Sources: app/api-reference/file-conventions/loading.md, app/api-reference/file-conventions/route-segment-config/dynamicParams.md (confidence: high)

### 118. version changes vs Next 14/15 in this area

Several APIs in the metadata/PWA area changed or were removed relative to Next 14/15 and will break copied code.

- v16.0.0: `params` (and `id`) passed to opengraph-image, twitter-image, icon, apple-icon image functions are Promises; `id` passed to `sitemap()` from generateSitemaps is `Promise<string>`.
- v16.0.0 with Cache Components: `dynamic`, `dynamicParams`, `revalidate`, `fetchCache` segment configs removed; `runtime` export unsupported; `experimental_ppr` / `experimental.ppr` removed.
- Edge runtime (`runtime = 'edge'`) deprecated everywhere.
- Middleware is now Proxy (`proxy.ts`).
- `metadata.themeColor`, `metadata.colorScheme`, `metadata.viewport` deprecated since v14 in favour of the `viewport` export.
- `ImageResponse` import is `next/og` (not `next/server`) since v14.
- v16.3: instant-navigation validation runs by default in Cache Components apps and is what surfaces the metadata/viewport prerender errors; `robots` rule `other` field added.
- New in 16.x: experimental `useOffline` config and `next/offline` hook.
- Build route table symbols with Cache Components: `○` Static, `◐` Partial Prerender, `ƒ` Dynamic; dynamic metadata routes (icon, opengraph-image, twitter-image) show `ƒ`.
- Unsupported in the Metadata API: `<meta http-equiv>`, `<base>`, `<noscript>`, `<style>`, `<script>`, stylesheet links; preload/preconnect/dns-prefetch use `ReactDOM.preload/preconnect/prefetchDNS` in a Client Component.

Sources: app/guides/upgrading/version-16.md, app/api-reference/file-conventions/route-segment-config/index.md, app/api-reference/file-conventions/route-segment-config/runtime.md, app/guides/migrating-to-cache-components.md, app/api-reference/functions/generate-metadata.md, app/api-reference/functions/image-response.md, app/guides/building.md, app/api-reference/file-conventions/metadata/robots.md, app/api-reference/config/next-config-js/useOffline.md (confidence: high)

## server-deploy

### 119. Route handlers: file convention and exports

A route handler is a route.ts file under app/ that exports async functions named after HTTP methods (GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS); unsupported methods get a 405 and OPTIONS is auto-implemented if not exported.

For this project: src/app/api/extract/route.ts exporting only POST. A route.ts cannot sit at the same segment level as a page.tsx. Route handlers do not take part in layouts or client navigations (link to them with a plain <a>, not <Link>).

export async function POST(request: Request) {
  const body = await request.json()
  return Response.json({ ok: true })
}

Sources: app/getting-started/route-handlers.md, app/api-reference/file-conventions/route.md (confidence: high)

### 120. Route handlers: request and context types (RouteContext)

The first argument is a NextRequest (an extension of the Web Request); the optional second argument is a context whose params is a Promise, typed with the globally available RouteContext<'/route/literal'> helper, which needs no import.

import type { NextRequest } from 'next/server'
export async function GET(_req: NextRequest, ctx: RouteContext<'/users/[id]'>) {
  const { id } = await ctx.params
  return Response.json({ id })
}

The types are generated during next dev, next build or next typegen; the route literal excludes route-group folders. context.params has been a Promise since v15, and synchronous access is fully removed in v16. /api/extract has no dynamic segment, so the context argument can be omitted.

Sources: app/api-reference/file-conventions/route.md, app/getting-started/route-handlers.md, app/guides/upgrading/version-16.md (confidence: high)

### 121. Route handlers: body and response

The body is read with the standard Web methods (request.json(), .text(), .formData()) and can be read only once; a handler returns a Web Response or a NextResponse, and the two are interchangeable.

No bodyParser config exists or is needed. Clone first if the body must be read twice (request.clone()). Response.json(data, { status }) and NextResponse.json(...) are both valid. The docs advise: wrap throwing work in try/catch, never leak sensitive error text to the client, validate content type and size of every payload, and use timeouts.

export async function POST(request: Request) {
  try {
    const body = await request.json()
    // validate with Zod here
    return Response.json({ ... })
  } catch {
    return Response.json({ error: 'Bad Gateway' }, { status: 502 })
  }
}

Sources: app/api-reference/file-conventions/route.md, app/guides/backend-for-frontend.md (confidence: high)

### 122. Route handlers: caching with cacheComponents

Route handlers are not cached by default and non-GET methods are never cached; with cacheComponents enabled, GET handlers follow the page model, so a GET that touches no uncached or runtime data is prerendered at build time.

POST /api/extract always runs at request time, with nothing to configure. Any GET handler added later (a health check, for example) is prerendered at build unless it reads request.url, request.headers, cookies(), headers(), connection(), the network, Math.random() or the current time. 'use cache' cannot be placed in the handler body; put it in a helper function and set its lifetime with cacheLife(). The bail-out from prerendering is a thrown error, so an existing try/catch in a GET handler will catch it and may log noise during build (experimental.hideLogsAfterAbort: true hides that). Request-dependent route handlers show as 'ƒ' in the build route table.

Sources: app/getting-started/route-handlers.md, app/guides/migrating-to-cache-components.md, app/guides/building.md (confidence: high)

### 123. Segment config: what a route handler may export in this version

The current route segment config options are dynamicParams, runtime, preferredRegion (deprecated) and maxDuration, but with cacheComponents enabled dynamic, dynamicParams, revalidate, fetchCache and runtime are all unsupported.

In this project (cacheComponents: true) the only segment config to export from src/app/api/extract/route.ts is maxDuration. Do NOT write export const dynamic = 'force-dynamic', export const revalidate = 0 or export const fetchCache: the migration guide says segments that still export dynamic, revalidate or fetchCache 'will error' once the flag is on. preferredRegion is deprecated; the deprecation message says to remove the export.

Sources: app/api-reference/file-conventions/route-segment-config/index.md, app/api-reference/file-conventions/route.md, app/guides/migrating-to-cache-components.md, app/api-reference/file-conventions/route-segment-config/preferredRegion.md, messages/preferred-region-deprecated.md (confidence: high)

### 124. Segment config: runtime and edge

Node.js is the default runtime, the Edge runtime is deprecated, and with cacheComponents the runtime export must be removed entirely, including export const runtime = 'nodejs'.

Do not add export const runtime = 'nodejs' to the /api/extract handler even though puppeteer needs Node: it is already the default, and Cache Components 'does not support the runtime route segment config'. runtime = 'edge' is deprecated everywhere ('Remove the runtime export from your route files'). The runtime option also cannot be used in proxy.ts, where setting it throws an error. The docs do not say whether a leftover runtime = 'nodejs' export fails the build or only warns.

Sources: app/api-reference/file-conventions/route-segment-config/runtime.md, app/api-reference/config/next-config-js/cacheComponents.md, app/guides/migrating-to-cache-components.md, messages/edge-runtime-deprecated.md, app/api-reference/file-conventions/proxy.md (confidence: high)

### 125. Segment config: maxDuration

maxDuration is set by exporting a number of seconds from the route file; its default is 'Set by deployment platform', and Next.js only passes the value to the platform through the build output.

export const maxDuration = 60 // seconds, in src/app/api/extract/route.ts

It limits a single request. A streamed response ends when maxDuration is reached, and after() callbacks stop at the same limit. The bundled docs give no Vercel numbers (default or maximum per plan), so the value must be checked against current Vercel docs. For work longer than the platform allows, the docs point to background jobs (Workflow SDK) rather than raising maxDuration.

Sources: app/api-reference/file-conventions/route-segment-config/maxDuration.md, app/api-reference/file-conventions/route-segment-config/index.md, app/api-reference/file-conventions/route.md, app/api-reference/functions/after.md, app/guides/background-jobs.md (confidence: high)

### 126. Client IP for rate limiting

NextRequest has had no ip or geo property since v15 because 'these values are provided by your hosting provider'; the only helper the docs name is ipAddress() from @vercel/functions for Vercel deployments.

request.ip does not exist and will be a type error. Per the v15 upgrade guide, on Vercel:

import { ipAddress } from '@vercel/functions'
const ip = ipAddress(request)

@vercel/functions is not currently in this project's node_modules, so it would be a new dependency. The bundled docs contain no mention of x-forwarded-for or x-real-ip at all, so reading request.headers.get('x-forwarded-for') as a local-dev fallback is a design choice the docs neither recommend nor forbid.

Sources: app/api-reference/functions/next-request.md, app/guides/upgrading/version-15.md (confidence: high)

### 127. Rate limiting store

The docs state that an in-memory rate limiter counts per server instance and resets on restart, so multi-instance or serverless deployments need a shared data store or the host's rate limiting.

This supports using an external store for /api/extract limits. The docs also say hosts that deploy route handlers as lambdas mean handlers 'cannot share data between requests', the file system may not be writable, and long-running handlers may be terminated by timeouts. Pattern shown:

const { rateLimited } = await checkRateLimit(request)
if (rateLimited) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 })

Caveat from the same guide: a response sent with Cache-Control: public and max-age/s-maxage can be served by a CDN without running the handler, so rate limits and checks do not apply to cached responses. Do not send public cache headers from /api/extract.

Sources: app/guides/backend-for-frontend.md (confidence: high)

### 128. serverExternalPackages

serverExternalPackages opts listed dependencies out of server bundling so they load with native Node.js require, and both puppeteer-core and @sparticuz/chromium (plus @sparticuz/chromium-min, puppeteer, playwright-core and sharp) are already on the built-in default list.

No config entry is needed for puppeteer-core or @sparticuz/chromium in this version. To externalize another package, use the top-level key (renamed from experimental.serverComponentsExternalPackages in v15):

const nextConfig: NextConfig = {
  serverExternalPackages: ['some-node-only-package'],
}

Sources: app/api-reference/config/next-config-js/serverExternalPackages.md, app/guides/upgrading/version-15.md (confidence: high)

### 129. outputFileTracingIncludes / outputFileTracingExcludes

Both options are top-level next.config objects whose keys are route globs matched with picomatch against the route path and whose values are arrays of file globs resolved from the project root.

To force binary files into one route's server trace:

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    '/api/extract': ['./node_modules/@sparticuz/chromium/bin/**/*'],
  },
  outputFileTracingExcludes: {
    '/api/extract': ['./some-unneeded-folder/**/*'],
  },
}

The chromium path above is an assumption: the package is not installed yet, so confirm the real directory once it is. Rules from the docs: a src/ directory does not change keys (still '/api/extract'); values may point under src/; use forward slashes; keep patterns narrow to avoid oversized traces; '/*' targets all routes; dynamic segments in keys must be escaped (for example '/api/login/\\[\\[\\.\\.\\.slug\\]\\]'). The options apply only to routes that produce a server trace, so fully static pages and Edge routes are unaffected. The 'next-server' key is supported for excludes only and matters for standalone output.

Sources: app/api-reference/config/next-config-js/output.md (confidence: high)

### 130. proxy.ts: location, signature, middleware.ts status

Middleware was renamed to Proxy in v16: the file is proxy.ts at the same level as app/ (so src/proxy.ts in this project), exporting one function as a default export or a named export called proxy; middleware.ts and the middleware export are deprecated.

import { NextResponse } from 'next/server'
import type { NextRequest, NextFetchEvent } from 'next/server'
export function proxy(request: NextRequest, event: NextFetchEvent) {
  return NextResponse.next()
}
export const config = { matcher: '/about/:path*' }

Only one proxy file is allowed per project. A NextProxy type is available from next/server. The middleware.js page still exists as a deprecated stub and the upgrade guide says 'If you want to continue using the edge runtime, keep using middleware', so the old file is still accepted, but new code should use proxy.ts. Codemod: npx @next/codemod@canary middleware-to-proxy . The config flag skipMiddlewareUrlNormalize is now skipProxyUrlNormalize.

Sources: app/api-reference/file-conventions/proxy.md, app/getting-started/proxy.md, app/api-reference/file-conventions/middleware.md, app/guides/upgrading/version-16.md, app/api-reference/file-conventions/src-folder.md (confidence: high)

### 131. proxy.ts: runtime and matcher

Proxy runs on the Node.js runtime, which cannot be configured, and without a matcher it runs on every request including _next/static, _next/image and public/ assets.

Always export a matcher with constant values (variables are ignored because it is statically analyzed). The recommended negative-lookahead form:

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
  ],
}

Matcher entries may also be objects with source, has, missing and locale. Execution order: next.config headers, next.config redirects, Proxy, beforeFiles rewrites, filesystem routes, afterFiles rewrites, dynamic routes, fallback rewrites. When Proxy runs for a request, Next.js buffers the request body in memory and truncates bodies over 10MB (experimental.proxyClientMaxBodySize).

Sources: app/api-reference/file-conventions/proxy.md, app/guides/backend-for-frontend.md, app/api-reference/config/next-config-js/proxyClientMaxBodySize.md (confidence: high)

### 132. proxy.ts: intended use

The docs describe Proxy as a last resort for header changes, rewrites and programmatic redirects that need request data, not for slow data fetching, full session management or authorization.

For this project nothing requires a proxy.ts: static security headers belong in next.config headers(), and rate limiting belongs inside the /api/extract handler. Limits to know if one is added: 'use cache' and 'use server' have no effect in Proxy; fetch cache options do not cache there; it should not rely on shared modules or globals because it may be deployed separately from render code; and simple redirects should use next.config redirects first. The migration section says 'We recommend users avoid relying on Middleware unless no other options exist.'

Sources: app/getting-started/proxy.md, app/api-reference/file-conventions/proxy.md (confidence: high)

### 133. CSP: nonce approach costs static rendering

A nonce-based CSP (nonce generated in proxy.ts) requires every page to be dynamically rendered, disables static optimization, ISR and default CDN caching, and is documented as incompatible with Partial Prerendering.

This matters because building.md says that with Cache Components 'Partial Prerendering is the only rendering model for App Router pages', and this project has cacheComponents: true. The CSP guide's own way to opt a page into dynamic rendering is await connection() in the page. A nonce CSP would therefore give up the static shells for '/', the tool pages and the cached /color/[hex] pages. The docs suggest nonces only for strict requirements that forbid 'unsafe-inline'. How a nonce CSP is meant to be combined with cacheComponents is not spelled out anywhere in the bundled docs.

Sources: app/guides/content-security-policy.md, app/guides/building.md (confidence: high)

### 134. CSP: static header approach and other security headers

For apps that do not need nonces, the docs set a static Content-Security-Policy with 'unsafe-inline' through headers() in next.config, which keeps pages static.

Minimal form adapted from the docs (in next.config.ts):

const isDev = process.env.NODE_ENV === 'development'
const csp = `default-src 'self'; script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests;`
async headers() {
  return [{ source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: csp }] }]
}

'unsafe-eval' is needed in development only (React uses eval for debugging). The troubleshooting list says to add 'wasm-unsafe-eval' if WebAssembly is used and to add policies for service worker scripts; this project also needs blob:/data: in img-src for uploaded images and worker-src for the image worker. Other documented header snippets: X-Content-Type-Options: nosniff, Referrer-Policy, Permissions-Policy, Strict-Transport-Security, and X-Frame-Options (superseded by frame-ancestors). headers() source matching is case-insensitive, and if two entries set the same key the last one wins. An experimental hash-based alternative exists (experimental.sri: { algorithm: 'sha256' }, Turbopack support since 16.2) that keeps static generation but 'may change or be removed'.

Sources: app/guides/content-security-policy.md, app/api-reference/config/next-config-js/headers.md (confidence: high)

### 135. CSP and the inline theme script

The documented no-flash theme technique is an inline script in <head> via dangerouslySetInnerHTML plus suppressHydrationWarning on <html>, and such inline scripts are blocked by any CSP that lacks 'unsafe-inline' unless a nonce is used.

From the docs (root layout, uses the same LayoutProps<'/'> helper as the scaffold):

<html lang="en" data-theme="light" suppressHydrationWarning>
  <head>
    <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem("theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()` }} />
  </head>

So the localStorage theme script and a nonce-free strict script-src cannot coexist: either allow 'unsafe-inline' (static header approach) or accept dynamic rendering for nonces. Reading a theme cookie with cookies() in the root layout is discouraged: it opts the whole app out of static prerendering and, under Cache Components, forces blocking every segment under the layout. In development, React Strict Mode's remount clears attributes the script set on <html>, so the theme component should re-apply it in useLayoutEffect. The script can alternatively be returned from useServerInsertedHTML in a Client Component (with a useRef once-flag), which avoids React's script-tag warning.

Sources: app/guides/preventing-flash-before-hydration.md, app/guides/content-security-policy.md (confidence: high)

### 136. CSP and next/font

next/font self-hosts font files as static assets served from the deployment's own origin under /_next/static/, so the browser makes no request to Google.

The docs' example policies use font-src 'self', which is consistent with self-hosted next/font files; no fonts.googleapis.com or fonts.gstatic.com source is needed. Font files are served with Cache-Control: public, max-age=31536000, immutable. The docs do not explicitly discuss next/font together with CSP (for example whether it needs anything in style-src), so verify in the browser console after adding the header.

Sources: app/guides/preventing-flash-before-hydration.md, app/getting-started/fonts.md, app/guides/content-security-policy.md (confidence: medium)

### 137. Environment variables: NEXT_PUBLIC_ inlining

Only variables prefixed NEXT_PUBLIC_ reach the browser, and they are inlined into the JS bundle at next build time as literal replacements of process.env.NAME, frozen at the build-time value.

Dynamic lookups are NOT inlined: process.env[varName] and const env = process.env; env.NEXT_PUBLIC_X both fail on the client. A Zod schema that parses the whole process.env object therefore cannot be used for client variables; each NEXT_PUBLIC_ variable must be referenced as a literal process.env.NEXT_PUBLIC_SITE_URL expression. Rate-limit store credentials must not carry the prefix. The legacy next.config env key always inlines its values into the bundle regardless of prefix.

Sources: app/guides/environment-variables.md, app/api-reference/config/next-config-js/env.md (confidence: high)

### 138. Environment variables: load order and location

Lookup order is process.env, .env.$(NODE_ENV).local, .env.local (skipped when NODE_ENV is test), .env.$(NODE_ENV), then .env, stopping at the first hit, and .env files load only from the project root, never from src/.

Keep .env* in /home/siva-betha/siva-work/cp, not in src/. NODE_ENV may only be production, development or test; next dev defaults it to development and all other commands to production. Running next build with NODE_ENV=development fails unless a development build is opted into. .env.test is used and .env.local is ignored under NODE_ENV=test. For Vitest or Playwright, load env the same way Next does:

import { loadEnvConfig } from '@next/env'
loadEnvConfig(process.cwd())

@next/env is CommonJS; in a native ESM file (.mjs/.mts or "type": "module") use import nextEnv from '@next/env'; const { loadEnvConfig } = nextEnv. $VAR references are expanded inside .env files (escape a literal $ as \$). PORT cannot be set in .env.

Sources: app/guides/environment-variables.md, app/api-reference/file-conventions/src-folder.md, app/api-reference/cli/next.md (confidence: high)

### 139. Environment variables: runtime values on the server

Non-public variables are server-only and are read at request time when the code runs during dynamic rendering or in a request-time route handler.

In the POST /api/extract handler, process.env.X is read at request time. In a Server Component that could be prerendered, call await connection() (from next/server) before reading process.env to force a runtime read. serverRuntimeConfig, publicRuntimeConfig and next/config getConfig() were REMOVED in v16; use environment variables. instrumentation.ts (placed in src/ here) exports register(), which runs once when a server instance starts and must complete before requests are served.

Sources: app/guides/environment-variables.md, app/guides/upgrading/version-16.md, app/api-reference/file-conventions/instrumentation.md (confidence: high)

### 140. Environment variables: validation

The bundled docs describe no built-in way to validate environment variables; the only related feature is experimental.typedEnv, which generates editor IntelliSense types and performs no runtime validation.

Validation with Zod is therefore a project decision, not a documented Next.js pattern. If built, keep it in a server-only module (import 'server-only') for secrets, and reference NEXT_PUBLIC_ variables literally because of the inlining rule. The data-security guide advises that only a server-only data access layer should read process.env secrets. Optional typing:

experimental: { typedEnv: true }

Sources: app/api-reference/config/typescript.md, app/guides/environment-variables.md, app/guides/data-security.md (confidence: high)

### 141. Deployment: Vercel and adapters

Vercel is listed as a verified adapter built on the public Deployment Adapter API, and the bundled docs show no Vercel-specific next.config setting for this version.

Do not set output: 'standalone' for Vercel in next.config: the docs present standalone as the mode for Docker/self-hosting and output: 'export' as a static site with no server (which would break /api/extract). adapterPath is a stable top-level option since 16.2 (it was experimental.adapterPath), and platforms can enable an adapter with zero config through the NEXT_ADAPTER_PATH environment variable, so no adapterPath entry is needed in this project. Vercel's adapter 'uses the same public API as every other adapter' (nextjs/adapter-vercel). package.json needs only "build": "next build" and "start": "next start". Vercel function size and duration limits are not in these docs.

Sources: app/getting-started/deploying.md, app/guides/deploying-to-platforms.md, app/api-reference/config/next-config-js/adapterPath.md, app/api-reference/adapters/configuration.md, app/api-reference/config/next-config-js/output.md (confidence: high)

### 142. Deployment: build output and route table

next build prints a route table whose symbols under Cache Components are ○ (fully prerendered), ◐ (static shell with streamed content) and ƒ (rendered on demand), and it no longer prints size or First Load JS columns.

Use the table as a check after each milestone: tool pages should be ○ or ◐; /api/extract, proxy and dynamic metadata routes such as opengraph-image show ƒ. Bundle size must be measured with Lighthouse or next analyze instead of build output. With Cache Components the build fails if a page reads params, searchParams, cookies(), headers() or uncached data outside <Suspense>. Debug with:

next build --debug-prerender --debug-build-paths="app/color/[hex]/page.tsx"

Never deploy a --debug-prerender build. --debug-build-paths resolves with or without the src/ prefix. next build still type-checks unless typescript.ignoreBuildErrors is set.

Sources: app/guides/building.md, app/guides/upgrading/version-16.md, app/api-reference/cli/next.md (confidence: high)

### 143. Deployment: /color/[hex] on-demand rendering and build

With Cache Components, generateStaticParams must return at least one param (an empty array is a build error), unlisted params are rendered on first visit and stored in the ISR cache, and removing generateStaticParams opts the route out of ISR so it renders on every request.

For /color/[hex] and /palette/[colors]: return a small real sample from generateStaticParams, never [] and never all 16.7 million values. dynamicParams is not available with cacheComponents; call notFound() for invalid hex values. With partialPrefetching on, the fallback row stays ◐ and a loading.tsx or Suspense fallback is served immediately on the first visit to an unlisted path while the page renders and is cached. Math.random(), new Date() and crypto.randomUUID() during prerender are build errors even with export const instant = false.

Sources: app/guides/building.md, app/guides/migrating-to-cache-components.md, app/api-reference/file-conventions/route-segment-config/dynamicParams.md (confidence: high)

### 144. after() and waitUntil

after() from next/server is stable since v15.1, works in Route Handlers, Server Functions, Server Components and Proxy, and runs its callback after the response is sent, but only up to the route's maxDuration and with no retry.

import { after } from 'next/server'
export async function POST(request: Request) {
  // ...launch browser, extract
  after(async () => { await browser.close() })
  return Response.json(result)
}

The callback runs even if the response failed, threw, or called notFound/redirect. It is best-effort: the work is lost if the callback throws, the request reaches maxDuration, or the instance crashes or is replaced. For Chromium cleanup, therefore, prefer closing the browser in a finally block before returning and treat after() as a backstop, since the time after the response still counts against maxDuration. In route handlers, cookies() and headers() may be called inside the after callback. after is not a request-time API and does not make a route dynamic. On serverless platforms it is implemented through a waitUntil(promise) primitive that the platform supplies. Proxy has event.waitUntil(promise) on NextFetchEvent, also best-effort. Platform support for after() is 'Platform-specific' for adapters.

Sources: app/api-reference/functions/after.md, app/guides/background-jobs.md, app/api-reference/file-conventions/proxy.md, app/guides/deploying-to-platforms.md (confidence: high)

### 145. Build: Turbopack vs webpack flags

Turbopack is the default bundler for both next dev and next build in v16; --webpack opts out, --turbopack (or --turbo) is now redundant, and a custom webpack() config in next.config makes next build fail.

package.json scripts should be plain "dev": "next dev" and "build": "next build". Any plugin that injects a webpack config (some PWA/service-worker plugins do) breaks the build unless run with --webpack; webpack() config is not recognized by Turbopack. The PWA guide points to Serwist for service-worker offline caching and says it has a Turbopack example. Other flags: next build --analyze, --profile, --no-mangling, -d/--debug, --experimental-build-mode; next dev --experimental-https (useful for testing service workers and PWA install locally). With npm run, pass flags after -- (npm run build -- --debug-prerender). Minimum Node.js is 20.9 and minimum TypeScript is 5.1.

Sources: app/api-reference/cli/next.md, app/guides/upgrading/version-16.md, app/api-reference/turbopack.md, app/guides/progressive-web-apps.md (confidence: high)

### 146. Build: memory and workers

The memory guide's worker and cache advice is webpack-specific; it documents no Turbopack build-worker switch, and the documented diagnostic flag is next build --experimental-debug-memory-usage.

Options that reduce memory and apply regardless of bundler: productionBrowserSourceMaps: false, experimental.serverSourceMaps: false, enablePrerenderSourceMaps: false (if memory runs out after 'Generating static pages'), typescript.ignoreBuildErrors: true to skip in-build type checking (only if tsc runs separately), experimental.preloadEntriesOnStart: false for server start, and fewer dependencies. Webpack-only: experimental.webpackMemoryOptimizations, experimental.webpackBuildWorker (on by default without custom webpack config), and disabling the webpack cache. Turbopack-related experimental options: turbopackMemoryEviction ('auto' default; next dev only), turbopackPluginRuntimeStrategy: 'workerThreads' ('can reduce memory and CPU overhead' versus the default child-process pool; falls back on Node 24.13.1+), and turbopackFileSystemCacheForBuild: false if the build environment never restores .next/cache. Prerender concurrency: experimental.staticGenerationMaxConcurrency, staticGenerationMinPagesPerWorker and staticGenerationRetryCount. Node flags pass through NODE_OPTIONS.

Sources: app/guides/memory-usage.md, app/api-reference/config/next-config-js/turbopackMemoryEviction.md, app/api-reference/config/next-config-js/turbopackPluginRuntimeStrategy.md, app/api-reference/config/next-config-js/turbopackFileSystemCache.md, app/api-reference/config/next-config-js/staticGeneration.md, app/api-reference/cli/next.md (confidence: high)

### 147. Surprise: next lint removed and stricter hooks lint

The next lint command and the eslint key in next.config were removed in v16, next build no longer runs linting, and eslint-config-next@16 enables react-hooks v7 rules such as react-hooks/set-state-in-effect as errors.

The lint step in the milestone checklist must call ESLint directly (eslint .) with a flat config (eslint.config.mjs). Client components that restore localStorage state with setState inside a mount effect (theme, favorites, projects, Zustand hydration helpers) will fail lint; the docs recommend a lazy useState initializer, use(browser()) inside Suspense, or the inline-script pattern instead of silencing the rule.

Sources: app/guides/upgrading/version-16.md, app/guides/preventing-flash-before-hydration.md (confidence: high)

### 148. Surprise: type generation and dev output directory

The global helpers PageProps, LayoutProps and RouteContext exist only after type generation by next dev, next build or next typegen, and next dev now writes to .next/dev rather than .next.

The type-check command should be:

next typegen && tsc --noEmit

otherwise tsc fails on LayoutProps<'/'> in a clean checkout or CI. next typegen also writes next-env.d.ts (the docs recommend gitignoring it) and loads next.config in the production phase, so required env must be present. next dev and next build can run concurrently, and a lockfile prevents two instances of the same command on one project. In next.config, process.argv.includes('dev') is false during next dev; use NODE_ENV or the phase argument.

Sources: app/api-reference/cli/next.md, app/guides/upgrading/version-16.md, app/api-reference/file-conventions/route.md (confidence: high)

### 149. Surprise: async request APIs and metadata image props

In v16 synchronous access to cookies(), headers(), draftMode(), params and searchParams is fully removed, and opengraph-image/icon functions receive params (and id) as Promises.

For the Open Graph images of /color/[hex] and /palette/[colors]:

export default async function Image({ params }: { params: Promise<{ hex: string }> }) {
  const { hex } = await params
}

generateImageMetadata still receives synchronous params. The sitemap function's id (when using generateSitemaps) is now a Promise<string>.

Sources: app/guides/upgrading/version-16.md (confidence: high)

### 150. Surprise: sitemap with timestamps under Cache Components

With Cache Components, a sitemap function that calls new Date() (for lastModified) or other time/random APIs is silently generated on every request instead of being prerendered, with no build error.

Unlike a GET export, the sitemap function accepts the directive directly:

export default async function sitemap() {
  'use cache'
  cacheLife('days')
  ...
}

Confirm in the next build route table that /sitemap.xml is marked ○ (Static). Metadata route handlers (sitemap, opengraph-image, icon) are otherwise static by default unless they use request-time APIs.

Sources: app/guides/migrating-to-cache-components.md, app/getting-started/route-handlers.md (confidence: high)

### 151. Surprise: client state survives navigation

With cacheComponents enabled, routes are kept mounted in a hidden React <Activity> when navigating away, so useState values, form inputs and scroll position persist when the user returns; effects are cleaned up and re-run.

For the tool pages (picker, generator, contrast, gradient): do not rely on unmounting to reset state. Open popovers, dropdowns and the command palette stay open when navigating back unless closed in a useLayoutEffect cleanup; dialog state is best derived from the URL. Global key listeners (spacebar randomize, shortcuts) registered in effects are removed while a route is hidden and re-added when it is visible. Only a few recently visited routes are kept hidden.

Sources: app/api-reference/config/next-config-js/cacheComponents.md, app/guides/migrating-to-cache-components.md (confidence: high)

### 152. Surprise: partialPrefetching must be set explicitly

With cacheComponents: true, the docs say to set partialPrefetching explicitly, and leaving it unset logs a warning.

The scaffold's next.config.ts (cacheComponents: true, partialPrefetching: true) already matches the documented recommended pair; keep both. The docs say both will be on everywhere in the next major and the options removed. experimental.ppr, the experimental_ppr segment export, experimental.dynamicIO and experimental.useCache are all removed in v16 and must not be added.

Sources: app/api-reference/config/next-config-js/cacheComponents.md, app/guides/upgrading/version-16.md, app/guides/migrating-to-cache-components.md (confidence: high)

### 153. PWA: manifest and service worker headers

The web app manifest is built in with app/manifest.ts (returning MetadataRoute.Manifest), and the PWA guide sets service-worker response headers through next.config headers() with a dedicated entry for the worker's path.

From the guide:

{ source: '/sw.js', headers: [
  { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
  { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
  { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
] }

The guide registers a worker with navigator.serviceWorker.register(new URL('../lib/service-worker.js', import.meta.url), { scope: '/', updateViaCache: 'none' }); it only implements push notifications, not offline caching. Installability needs a valid manifest and HTTPS; the docs advise against relying on beforeinstallprompt because it does not work on Safari iOS. For full offline caching the docs name Serwist as 'one option'. experimental.useOffline with the useOffline hook is a separate experimental feature for connectivity-aware UI and retries; it is not a service worker. Offline behaviour must be tested with next build && next start, not dev.

Sources: app/guides/progressive-web-apps.md, app/guides/offline-support.md (confidence: high)

## assets-styling

### 154. Tailwind v4: setup with Turbopack loader

In this version Tailwind CSS is wired through the `@tailwindcss/turbopack` loader in `turbopack.rules`, not through PostCSS, and no postcss.config file is needed when building with Turbopack.

Install `tailwindcss` and `@tailwindcss/turbopack` (both already in devDependencies at 4.3.3). next.config.ts:
```ts
turbopack: { rules: { '*.css': { loaders: ['@tailwindcss/turbopack'] } } }
```
Global CSS: `@import 'tailwindcss';` in `src/app/globals.css`, imported once in the root layout. The docs say `@tailwindcss/postcss` + `postcss.config.mjs` is ONLY for `--webpack` or Rspack builds ("install `@tailwindcss/postcss` instead of `@tailwindcss/turbopack`, skip the `turbopack.rules` entry"). create-next-app generates the Turbopack setup by default. Do not add a postcss.config as well: Turbopack automatically processes any `postcss.config.{js,mjs,cjs,ts,mts,cts}` it finds, so a stray one would add a second pipeline. There is no tailwind.config.js in this setup; theme tokens go in CSS (`@theme inline { ... }`). The Tailwind v3 guide (tailwind.config.js + postcss + autoprefixer) is only for "broader browser support for very old browsers".

Sources: app/getting-started/css.md, app/api-reference/turbopack.md, app/guides/tailwind-v3-css.md (confidence: high)

### 155. Tailwind v4: meaning of `as: "*.css"` in the scaffold rule

The scaffold's `as: "*.css"` on the `*.css` rule is a no-op rename that keeps the original file name, so `*.module.css` files are still treated as CSS Modules after the Tailwind loader runs.

Docs: "`as` renames the file for rule matching. The `*` stands for the original file name ... When `as` has one leading `*` followed by a suffix the file name already ends with, the name is kept as is. For example, `as: '*.css'` on a `'*.css'` rule leaves `styles.module.css` unchanged, so it's still handled as a CSS Module." Keep the scaffold rule as generated:
```ts
"*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" }
```
The getting-started example omits `as`; both forms are documented. Rule globs match on file name unless the glob contains `/` (then the full project-relative path).

Sources: app/api-reference/config/next-config-js/turbopack.md, app/getting-started/css.md (confidence: high)

### 156. Tailwind / loaders: documented limitations

The docs list no Tailwind-specific limitations for `@tailwindcss/turbopack`; the only documented limits are the general Turbopack webpack-loader limits and the fact that the setup is Turbopack-only.

General loader limits: only a core subset of the webpack loader API; loader options must be plain JS primitives/objects/arrays (no `require()`d plugin modules); `emitFile` and `loadModule` unsupported; `importModule` ignores options; `fs` is partial (async readFile/stat only). Webpack plugins are not supported at all. Consequence for this project: running `next build --webpack` would ignore `turbopack.rules`, so Tailwind would not be processed unless the PostCSS setup is added. Keep `dev` and `build` scripts on the default bundler (`next dev`, `next build`).

Sources: app/api-reference/config/next-config-js/turbopack.md, app/api-reference/turbopack.md, app/getting-started/css.md (confidence: medium)

### 157. Global CSS: where it may be imported and why to keep it minimal

Global CSS can be imported in any layout, page or component under `app`, but stylesheets are NOT removed on client navigation, so global rules from one route can leak into another.

Docs: "since Next.js uses React's built-in support for stylesheets to integrate with Suspense, this currently does not remove stylesheets as you navigate between routes which can lead to conflicts. We recommend using global styles for truly global CSS (like Tailwind's base styles), Tailwind CSS for component styling, and CSS Modules for custom scoped CSS when needed." Apply: import `./globals.css` only in `src/app/layout.tsx`; put per-tool custom CSS in `*.module.css`. Package stylesheets (`import 'pkg/dist/x.css'`) may be imported anywhere in `app`. Imported stylesheets are emitted as `<link rel="stylesheet">` in `<head>` of the server HTML, so first paint is styled; on client navigation React waits for the new route's stylesheets before showing it.

Sources: app/getting-started/css.md, app/guides/preventing-flash-before-hydration.md (confidence: high)

### 158. CSS ordering and chunking

CSS order follows JS import order, production merges CSS into code-split chunks, and order can differ between dev and build.

Rules from the docs: keep CSS imports in a single entry file where possible; import global/Tailwind styles at the root; use `<name>.module.css` naming; extract shared styles into shared components; turn off import auto-sorting (ESLint `sort-imports`, or a Prettier import sorter) because reordering imports reorders CSS; "always ensure to check the build (`next build`) to verify the final CSS order". Turbopack orders CSS Modules by JS import order; to force an order have one module `@import` the other. `experimental.cssChunking` defaults to `true` (merge); `'graph'` is a Turbopack-only tuning mode; `false` and `'strict'` are webpack-only.

Sources: app/getting-started/css.md, app/api-reference/turbopack.md, app/api-reference/config/next-config-js/cssChunking.md (confidence: high)

### 159. CSS Modules: Turbopack unsupported features

Turbopack (Lightning CSS) does not support several legacy CSS Modules features, and a plain `.css` file is always global.

Unsupported: standalone `:local` / `:global` pseudo-classes (only the function form `:global(...)` works); the `@value` rule (use CSS variables); `:import` / `:export` ICSS rules; `composes` from a plain `.css` file and `@import` of a `.css` file as a module (rename the target to `.module.css`). Write `:global(.dark) .swatch { ... }`, never `:global .dark .swatch`.

Sources: app/api-reference/turbopack.md (confidence: high)

### 160. CSS transpilation: Lightning CSS, feature flags, numeric precision

Turbopack always compiles CSS with Lightning CSS, which decides what to transpile from the browserslist targets, and it rounds numeric CSS values to 5 decimal digits.

`experimental.useLightningcss` has no effect on Turbopack ("Turbopack always uses Lightning CSS"). To force or forbid transpiling a feature regardless of targets (applies to Turbopack too, added in 16.2.0):
```ts
experimental: { lightningCssFeatures: { include: ['light-dark'], exclude: ['oklab-colors', 'nesting'] } }
```
Feature names include `nesting`, `custom-media-queries`, `media-range-syntax`, `oklab-colors` (oklab()/oklch()), `lab-colors` (lab()/lch()), `p3-colors`, `color-function`, `light-dark`, `hex-alpha-colors`, `space-separated-color-notation`, `logical-properties`, `vendor-prefixes`; groups `selectors`, `media-queries`, `colors`. For a color tool: if authored CSS must keep `oklch()` / `lab()` / `color()` literally (no rewritten fallbacks), add those names to `exclude`. Precision: "Lightning CSS uses 5 digits of decimal precision for numeric CSS values, while webpack uses 10", so `1.4705882353` becomes `1.47059` in compiled CSS files. Do not rely on stylesheet files to carry high-precision color numbers; compute and apply precise values at runtime. CSS nesting is listed as supported.

Sources: app/api-reference/config/next-config-js/useLightningcss.md, app/api-reference/turbopack.md (confidence: high)

### 161. Browser targets

Default supported browsers are Chrome 111+, Edge 111+, Firefox 111+ and Safari 16.4+, and they are overridable with a `browserslist` key in package.json.

Default config Next.js uses:
```json
{ "browserslist": ["chrome 111", "edge 111", "firefox 111", "safari 16.4"] }
```
This list drives both JS downleveling and which CSS features Lightning CSS transpiles. Minimums for v16: Node.js 20.9+, TypeScript 5.1+. Custom polyfills in the App Router go in `instrumentation-client.ts` (`import './polyfills'`), or are loaded conditionally with `await import(...)`.

Sources: architecture/supported-browsers.md, app/guides/upgrading/version-16.md (confidence: high)

### 162. next/font: API and options

`next/font/google` exports one function per font (underscores for spaces) and `next/font/local` exports a default `localFont`; both return `{ className, style, variable }`.

Options: `weight` (string, range like `'100 900'`, or array for non-variable Google fonts; REQUIRED when the font is not variable), `style`, `subsets` (google only; which subsets to preload), `axes` (google only, extra variable axes such as `['slnt']`; by default only weight is included), `display` (`'auto' | 'block' | 'swap' | 'fallback' | 'optional'`, default `'swap'`), `preload` (default `true`), `fallback` (array, no default), `adjustFontFallback` (google: boolean, default true; local: `'Arial' | 'Times New Roman' | false`, default `'Arial'`), `variable` (CSS variable name), and local-only `src` (string or `Array<{path, weight?, style?}>`, relative to the calling file) and `declarations`.
```ts
import { Geist, Geist_Mono } from 'next/font/google'
const sans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
```
Not specifying `subsets` while `preload` is true produces a warning ("Missing specified subset"). Each call hosts one font instance, so define fonts once in a shared file (for example `src/app/fonts.ts`) and import the objects. Preload scope follows where the font is used: root layout means all routes. `@next/font` no longer exists (use `next/font`).

Sources: app/api-reference/components/font.md, app/getting-started/fonts.md, messages/google-fonts-missing-subsets.md, messages/built-in-next-font.md (confidence: high)

### 163. next/font/google: self-hosting, runtime network, offline

Google font CSS and font files are downloaded at build time and self-hosted with the other static assets, so the browser makes no request to Google at runtime.

Docs: "CSS and font files are downloaded at build time and self-hosted with the rest of your static assets. No requests are sent to Google by the browser." Font files are served from `/_next/static/` with `Cache-Control: public, max-age=31536000, immutable`. For the PWA this means fonts are same-origin hashed static assets that a service worker can cache like any other `/_next/static/` file; no `fonts.googleapis.com` / `fonts.gstatic.com` entries are needed in a CSP or precache list. `next/font/local` is the documented way to load a font file kept in the repo (`localFont({ src: './my-font.woff2' })`, path relative to the calling file).

Sources: app/api-reference/components/font.md, app/getting-started/fonts.md, app/guides/preventing-flash-before-hydration.md (confidence: high)

### 164. next/font: CSS variable for Tailwind v4

Expose fonts to Tailwind v4 by setting the `variable` option, putting `font.variable` on `<html>`, and mapping it in `@theme inline` in the global CSS.

```tsx
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' })
<html lang="en" className={`${inter.variable} ${mono.variable} antialiased`}>
```
```css
@import 'tailwindcss';
@theme inline {
  --font-sans: var(--font-inter);
  --font-mono: var(--font-roboto-mono);
}
```
Then `font-sans` / `font-mono` utilities work. The scaffold already does this with `--font-geist-sans` / `--font-geist-mono`. Note the scaffold's `body { font-family: Arial, Helvetica, sans-serif; }` in globals.css overrides the font unless it is changed to use the variable or the `font-sans` class. The `tailwind.config.js` `fontFamily` form shown in the docs is Tailwind v3 only.

Sources: app/api-reference/components/font.md (confidence: high)

### 165. Turbopack is the default bundler; webpack opt-out

Since Next.js 16 Turbopack is the default for both `next dev` and `next build`; webpack is still available only via the `--webpack` flag.

`next dev --webpack` / `next build --webpack` select webpack. `--turbopack` / `--turbo` flags are no longer needed. If next.config contains a `webpack()` function (often added by a plugin), a default `next build` FAILS to prevent misconfiguration; Turbopack does not read `webpack()` config and does not support webpack plugins. Config moved from `experimental.turbo` (13.0 to 15.2) / `experimental.turbopack` to top-level `turbopack`. Type checking is not done by Turbopack (run `tsc`). Any PWA or other integration that works as a webpack plugin (for example a `withX(nextConfig)` wrapper that injects `webpack`) will break the default build; pick Turbopack-compatible tooling.

Sources: app/api-reference/turbopack.md, app/guides/upgrading/version-16.md, app/api-reference/config/next-config-js/turbopack.md (confidence: high)

### 166. Turbopack: Web Workers

`new Worker(new URL('./worker.ts', import.meta.url))` is recognized by Turbopack, which bundles the worker script and rewrites the URL.

Docs: "Turbopack treats `new URL('./file', import.meta.url)` as a reference to a file in your project. It includes that file in the build output and rewrites the URL to point at it. For `new Worker(new URL(...))`, it also bundles the worker script." Use exactly this static form inside a Client Component (create it in an effect or event handler, terminate it in cleanup):
```ts
const worker = new Worker(new URL('./kmeans.worker.ts', import.meta.url))
```
Magic comments apply to `new Worker()` and `new URL()`: `/* turbopackIgnore: true */` leaves the expression unbundled, `/* turbopackOptional: true */` suppresses a missing-file build error. `experimental.turbopackWorkerAssetPrefix` overrides the asset prefix for worker entry and chunk URLs. `next/script strategy="worker"` (Partytown) is unrelated, experimental, and does not work in the App Router.

Sources: app/guides/lazy-loading.md, app/api-reference/turbopack.md, app/api-reference/components/script.md (confidence: high)

### 167. Turbopack: importing JSON, images, SVG, text and binary assets

JSON and static images import with zero config; raw text, bytes and asset-URL imports need a `turbopack.rules` entry with a `type`, or a per-import attribute.

Built in: `import data from './x.json'` (named or default imports); `import img from './img.png'` returns an object for `<Image>`. There is NO built-in `?raw` or `?url` handling (unlike Vite). Module types for rules: `asset` (emit file, return URL), `ecmascript`, `typescript`, `css`, `css-module`, `json`, `wasm`, `node`, `raw`/`text` (string), `bytes` (Uint8Array).
```ts
turbopack: { rules: {
  '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
  '*.txt': { condition: { query: '?raw' }, type: 'text' },
  '*.svg': { type: 'asset' },            // import url from './icon.svg'
} }
```
SVG as React components needs `{ loaders: ['@svgr/webpack'], as: '*.js' }`. Per-import form (16.2+, Turbopack only, must use `with` not `assert`): `import t from '../data.txt' with { turbopackModuleType: 'text' }` or `with { turbopackLoader: 'raw-loader', turbopackAs: '*.js' }`. `with { type: 'bytes' }` needs `experimental.turbopackImportTypeBytes` (default false). `import.meta.glob()` is supported on Turbopack only. `new URL('./file', import.meta.url)` emits the file and gives its URL.

Sources: app/api-reference/turbopack.md, app/api-reference/config/next-config-js/turbopack.md, app/guides/lazy-loading.md (confidence: high)

### 168. Turbopack: `turbopack.rules` syntax

`turbopack.rules` maps a glob to an object (or array of objects) with `loaders`, `as`, `type` and `condition`, evaluated in order until the module type is determined.

Glob matches the file NAME unless it contains `/` (then the full project-relative path). `loaders` entries are strings or `{ loader, options }`. `as: '*.js'` renames for matching and restarts rule matching; `type: 'ecmascript'` sets the type directly and stops further rule evaluation. Conditions (16.0+): boolean `{ all: [] }`, `{ any: [] }`, `{ not: x }`; operators `{ path: glob | RegExp }`, `{ content: RegExp }`, `{ query: string | RegExp }`, `{ contentType: string | RegExp }`; built-ins `'browser'`, `'foreign'` (node_modules), `'development'`, `'production'`, `'node'`, `'edge-light'` (deprecated). Example restricting a loader to app code: `condition: { not: 'foreign' }`. Before 13.4.4 this was `turbo.loaders` with bare extensions; that form is gone.

Sources: app/api-reference/config/next-config-js/turbopack.md (confidence: high)

### 169. Turbopack: resolveAlias and path aliases

tsconfig `paths`/`baseUrl` are read automatically; extra aliases go in `turbopack.resolveAlias`, which also supports a `browser` condition.

```ts
turbopack: { resolveAlias: {
  underscore: 'lodash',
  fs: { browser: './empty.ts' },   // stub a Node module in client bundles (replacement for webpack resolve.fallback)
} }
```
Only the `browser` condition is supported. The docs prefer refactoring so client code never imports Node-only modules. `turbopack.resolveExtensions` REPLACES the default list (`.tsx .ts .jsx .js .mjs .json`), so list every extension still needed. Turbopack does not resolve files outside the detected project root (the directory with the lockfile) unless `turbopack.root` is set.

Sources: app/api-reference/config/next-config-js/turbopack.md, app/api-reference/turbopack.md, app/guides/upgrading/version-16.md (confidence: high)

### 170. Lazy loading: choosing the pattern for client-only tools

Next.js already code-splits Client Components per route; lazy loading is for splitting within a route, using `next/dynamic` for components and plain `import()` for libraries.

Decision table from the docs: visible on load -> import normally (prerendered); visible on load but browser-only -> `use(browser())` inside `<Suspense>`; likely to be opened -> preload before interaction; opened by few visitors -> load on interaction; built on a module that reads `window`/`document` at import time -> `next/dynamic` with `ssr: false`. Rules: `ssr: false` is allowed ONLY inside a Client Component ("`ssr: false` is not allowed with `next/dynamic` in Server Components" is a build error); a Server Component that dynamically imports a Client Component gets no automatic code splitting; with `loading` or `ssr: false`, `next/dynamic` renders its own Suspense boundary. Load on interaction inside a transition so no fallback flashes:
```tsx
const Exporter = dynamic(() => import('./exporter'))
onClick={() => startTransition(() => setOpen(true))}
```
Preload on intent by sharing one loader: `const load = () => import('./x'); const X = dynamic(load); onMouseEnter={load} onFocus={load}`. "Each lazy loaded component adds a network request ... Lazy load code that is large or that few visitors need, and import small components normally."

Sources: app/guides/lazy-loading.md, app/guides/single-page-applications.md (confidence: high)

### 171. Lazy loading: large libraries and data files (for example a 1 MB color-name list)

The documented pattern for heavy client-side modules is an `await import()` inside the event handler or effect that first needs them, and for data that only produces static output, doing the work in a Server Component so it never reaches the client bundle.

Docs example: `const Fuse = (await import('fuse.js')).default` inside `onChange`, so "the module is only loaded on the client after the user types". The docs do not show a JSON-specific example, but JSON imports and dynamic `import()` are both listed as fully supported by Turbopack, so the same form applies to a data module: `const { default: names } = await import('@/data/color-names.json')` (cache the promise in module scope so it loads once). For `/color/[hex]` SEO pages, resolve the color name on the server (Server Component / cached function) per the "Heavy client workloads" guidance, so the list is not shipped for those pages. PDF/ASE/PNG exporters fit the "opened by few visitors" row: import them on click. Inspect results with the Turbopack bundle analyzer described in the package-bundling guide.

Sources: app/guides/lazy-loading.md, app/guides/package-bundling.md, app/api-reference/turbopack.md (confidence: medium)

### 172. React 19.3 `use(browser())`: browser-only rendering without effects

React 19.3 adds `browser` from `react-dom`; calling `use(browser())` in a Client Component inside `<Suspense>` skips prerendering it and renders it only in the browser.

```tsx
'use client'
import { use, useState } from 'react'
import { browser } from 'react-dom'
export default function Favorites() {
  use(browser('Favorites are stored in localStorage.'))
  const [items] = useState(() => JSON.parse(localStorage.getItem('favorites') ?? '[]'))
  ...
}
// parent: <Suspense fallback={<Skeleton />}><Favorites /></Suspense>
```
The Suspense fallback becomes the prerendered HTML (crawlers see the fallback, so keep indexable content outside). The module is still IMPORTED on the server, so a library that touches `window` at import time still needs `next/dynamic` with `ssr: false`. This is the documented replacement for the old "setState in a mount effect to read localStorage" pattern, which now fails lint: `eslint-config-next@16` ships `eslint-plugin-react-hooks` v7 with `react-hooks/set-state-in-effect` as an error. Use this for localStorage-backed favorites, projects and palette history.

Sources: app/guides/single-page-applications.md, app/guides/upgrading/version-16.md, app/guides/preventing-flash-before-hydration.md (confidence: high)

### 173. next/image: requirements and v16 changes

`<Image>` requires `src` and `alt`, plus `width` and `height` unless the image is statically imported or uses `fill`; several defaults and props changed in v16.

Remote URLs must match `images.remotePatterns` (`images.domains` is deprecated). v16 changes: `priority` is DEPRECATED, use `preload` (or `loading="eager"`, optionally with `fetchPriority="high"`); `images.qualities` default is now `[75]` and other `quality` values are coerced to the nearest allowed one (direct `/_next/image` requests with an unlisted `q` return 400); local `src` with a query string needs `images.localPatterns` with `search`; `minimumCacheTTL` default is 4 hours; `16` was removed from default `imageSizes`; optimizing images from local IPs is blocked unless `images.dangerouslyAllowLocalIP`; `next/legacy/image` is deprecated; `onLoadingComplete` is deprecated (use `onLoad`). Function props (`onLoad`, `onError`, `loader`) require a Client Component. `unoptimized` serves the source as-is and is applied automatically when `src` ends in `.svg`. With `fill`, the parent must be `position: relative | fixed | absolute`.

Sources: app/api-reference/components/image.md, app/getting-started/images.md, app/guides/upgrading/version-16.md (confidence: high)

### 174. Plain <img> and canvas for user-supplied blob/data URLs

Plain `<img>` triggers the `@next/next/no-img-element` lint rule, which is a warning (not an error) in both `eslint-config-next` and `core-web-vitals`; `<canvas>` is not linted.

The docs do not describe `blob:` or `data:` sources for `next/image` (its `src` is documented as an internal path, a configured remote URL, or a static import), so user-uploaded images should use `<img>` or `<canvas>`. Documented escape hatches for the rule: `<Image unoptimized />`, an `<img>` nested inside `<picture>` (the rule skips it), a custom loader, or turning the rule off:
```js
// eslint.config.mjs
{ files: ['src/features/image-palette/**'], rules: { '@next/next/no-img-element': 'off' } }
```
or `// eslint-disable-next-line @next/next/no-img-element` on the line. Verified in the installed plugin source: the rule is `'warn'` in `recommendedRules`; `core-web-vitals` only raises `no-html-link-for-pages` and `no-sync-scripts` to errors; the rule also ignores `opengraph-image`, `twitter-image` and `icon` files in `app`. A warning still fails CI if lint runs with `--max-warnings 0`. `getImageProps()` exists to obtain the computed props for use on a raw `<img>`, style or canvas, but is for optimizable sources. If a CSP is added later, the docs' example policy uses `img-src 'self' blob: data:`.

Sources: app/api-reference/config/eslint.md, messages/no-img-element.md, app/api-reference/components/image.md, app/guides/content-security-policy.md, ../../../@next/eslint-plugin-next/dist/index.js, ../../../@next/eslint-plugin-next/dist/rules/no-img-element.js (confidence: high)

### 175. next/script strategies

`next/script` has four strategies: `beforeInteractive`, `afterInteractive` (default), `lazyOnload`, and experimental `worker` which does not work in the App Router.

`beforeInteractive`: injected into the initial server HTML, always placed in `<head>`, must be in a ROOT layout, runs once per document load (not on client navigations), and "does not block page hydration". `afterInteractive`: injected client-side after some hydration. `lazyOnload`: during browser idle time. Inline `<Script>` content REQUIRES an `id` (lint rule `@next/next/inline-script-id` is an error). `onLoad`, `onReady`, `onError` only work in Client Components; `onLoad`/`onError` cannot be used with `beforeInteractive`. `next/script` is aimed at third-party scripts; this project has none planned, and it is not the documented tool for the theme script (see next fact).

Sources: app/api-reference/components/script.md, app/guides/scripts.md, messages/inline-script-id.md, messages/no-before-interactive-script-outside-document.md (confidence: high)

### 176. Theme: inline script before paint (no flash)

The documented way to apply a stored theme before first paint is a raw inline `<script dangerouslySetInnerHTML>` inside `<head>` in the root layout, with `suppressHydrationWarning` on `<html>`.

From the guide (adapt `data-theme` to a `dark` class if Tailwind's dark variant is class-based, and add the system-preference fallback):
```tsx
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem("theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()` }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
```
The script runs synchronously during HTML parsing; `try/catch` covers unavailable localStorage. `<head>` in `app/layout.tsx` is fine: the `no-head-element` lint rule only applies outside the app directory (checked in the plugin source), and `no-sync-scripts` only fires for `<script src>`. Do NOT read a theme cookie with `cookies()` in the root layout: it opts the whole app out of static prerendering and under Cache Components blocks every segment. Inline scripts are blocked by a strict CSP without `'unsafe-inline'` or a nonce. Alternative: return the script from `useServerInsertedHTML` in a Client Component guarded by a `useRef` flag, but the docs say to prefer declaring inline scripts in Server Components, and Next.js adds no nonce to hook-returned scripts. Keep a lazy `useState` initializer in the toggle that reads the same storage key so React state matches the DOM.

Sources: app/guides/preventing-flash-before-hydration.md, app/api-reference/functions/use-server-inserted-html.md, ../../../@next/eslint-plugin-next/dist/rules/no-head-element.js, ../../../@next/eslint-plugin-next/dist/rules/no-sync-scripts.js (confidence: high)

### 177. Theme: dev-only attribute reset under Strict Mode

In development, React Strict Mode's remount resets `<html>`, `<head>` and `<body>` to only the attributes in JSX, wiping the attribute or class the inline theme script set.

Production is unaffected. Fix by re-applying in the component that owns the theme, in a `useLayoutEffect` (runs before paint):
```tsx
'use client'
useLayoutEffect(() => {
  const theme = localStorage.getItem('theme')
  if (theme) document.documentElement.setAttribute('data-theme', theme)
}, [])
```
Without this the theme appears to "not stick" in `next dev` only. `useLayoutEffect` alone (without the inline script) does not prevent the flash, because the browser can paint server HTML before React loads. For inline scripts rendered by Client Components, React logs a dev warning; the docs' workaround is a helper that renders `type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}` with `suppressHydrationWarning`.

Sources: app/guides/preventing-flash-before-hydration.md (confidence: high)

### 178. public/ folder: URLs and caching

Files in `public/` are served from `/` with `Cache-Control: public, max-age=0`, because Next.js cannot safely cache files that may change.

`public/icons/icon-192.png` is served at `/icons/icon-192.png`. Unlike `/_next/static/*`, these files are revalidated on every use, so do not put large, frequently requested assets there if they could instead be imported (imported assets get content-hashed URLs with `public, max-age=31536000, immutable`, which "cannot be overridden" from next.config `headers`). Headers for other paths, including public files, CAN be set in `next.config` `headers()`. For `robots.txt`, favicon, icons, manifest and sitemap, the docs say to use the special metadata files in `app/` instead of `public/`. PWA manifest icons referenced by `app/manifest.ts` are placed in `public/`.

Sources: app/api-reference/file-conventions/public-folder.md, app/guides/cdn-caching.md, app/api-reference/config/next-config-js/headers.md, app/guides/progressive-web-apps.md (confidence: high)

### 179. Service worker and offline: what Next.js provides

Next.js has no built-in service worker or offline asset caching; the PWA guide covers manifest, push and install only and points to Serwist for offline caching.

The guide's registration example bundles the worker through Turbopack:
```ts
await navigator.serviceWorker.register(
  new URL('../lib/service-worker.js', import.meta.url),
  { scope: '/', updateViaCache: 'none' }
)
```
while its security-headers example targets a root file `source: '/sw.js'` with `Content-Type: application/javascript; charset=utf-8`, `Cache-Control: no-cache, no-store, must-revalidate`, and `Content-Security-Policy: default-src 'self'; script-src 'self'`. Apply those headers to whichever URL the worker is served from. For full offline caching the docs name Serwist, with a Turbopack-specific example (`serwist/examples/next-turbo-basic`), which matters because webpack-plugin-based PWA tools do not run on the default bundler. Installability needs only a valid manifest (`app/manifest.ts`) plus HTTPS; test locally with `next dev --experimental-https`. The docs advise against a custom `beforeinstallprompt` button (not cross-browser). `experimental.useOffline` + `useOffline()` from `next/offline` is EXPERIMENTAL and only retries failed soft navigations, prefetches and Server Actions; "A full page reload while offline still fails ... full offline loads would need a service worker". Test offline behaviour with `next build && next start`, not dev.

Sources: app/guides/progressive-web-apps.md, app/guides/offline-support.md, app/api-reference/config/next-config-js/useOffline.md (confidence: high)

### 180. React Compiler: status and recommendation

`reactCompiler` is a stable top-level config option since v16.0.0 but is NOT enabled by default, and it requires installing `babel-plugin-react-compiler`.

```ts
// npm i -D babel-plugin-react-compiler
const nextConfig: NextConfig = { reactCompiler: true }
```
Moved from `experimental.reactCompiler`. Docs: "It is not enabled by default as we continue gathering build performance data" and "Expect compile times in development and during builds to be higher ... as the React Compiler relies on Babel". create-next-app's recommended defaults say "No React Compiler", and the upgrade checklist says not to enable it merely to complete an upgrade. Opt-in mode: `reactCompiler: { compilationMode: 'annotation' }` plus a `'use memo'` directive per component; `'use no memo'` opts one out. `reactCompiler.environment.enablePreserveExistingMemoizationGuarantees` should be set explicitly for consistent behaviour. Experimental since 16.3.0: `experimental.turbopackRustReactCompiler: true` runs a native Rust port inside Turbopack (no Babel plugin needed, Turbopack only, errors on webpack). For this project: leave it off initially, and consider it only if profiling of the picker/drag interactions shows a need.

Sources: app/api-reference/config/next-config-js/reactCompiler.md, app/api-reference/config/next-config-js/turbopackRustReactCompiler.md, app/guides/upgrading/version-16.md, app/api-reference/cli/create-next-app.md (confidence: high)

### 181. View transitions

View transitions work in the App Router with no configuration via React 19.3's `<ViewTransition>` (imported from `react`), and the old `experimental.viewTransition` flag was removed in 16.3.0.

Remove `experimental.viewTransition` if copied from older examples. Animations are activated only by Transitions, `<Suspense>` reveals and `useDeferredValue`; plain `setState` does not trigger them. `<Link>`, `router.push()` and `router.replace()` are transitions; browser Back/Forward, `router.back()` and `router.forward()` do NOT animate. Tag direction with `<Link href="/x" transitionTypes={['nav-forward']}>` (also accepted by `router.push`/`replace`). Put enter/exit `<ViewTransition>` wrappers in each `page.tsx`, not in layouts (layouts persist so enter/exit never fire). Shared-element morph: same `name` on both pages; with `default="none"` keep an explicit `share`. Needs Chromium 125+ or recent Safari/Firefox; without support nothing animates and the app works normally. Recommended global CSS:
```css
::view-transition { pointer-events: none; }
@media (prefers-reduced-motion: reduce) {
  ::view-transition-old(*), ::view-transition-new(*), ::view-transition-group(*) {
    animation-duration: 0s !important; animation-delay: 0s !important;
  }
}
```
A good fit here: morphing a swatch from the palette library into the `/color/[hex]` page.

Sources: app/guides/view-transitions.md, app/guides/upgrading/version-16.md, app/api-reference/components/link.md (confidence: high)

### 182. cacheComponents: routes are hidden with <Activity>, not unmounted

With `cacheComponents: true`, navigating away hides the previous page with React `<Activity>` (`display: none`, up to 3 routes kept) instead of unmounting it, so state and DOM persist and effects are cleaned up and re-run.

Consequences for this project: (1) Effects run cleanup on hide and run again on show, so every global listener (spacebar randomize, keyboard shortcuts, paste handlers), Web Worker and object URL must be created in an effect with a real cleanup, and setup must be safe to repeat; a shortcut registered without cleanup would keep firing from a hidden tool page. (2) Tool state (picker value, undo stack) survives navigating away and back without a store. (3) Page-level `<style>` tags or CSS variables set by a hidden page still apply; disable them on hide with a ref callback that sets `style.media = 'not all'` in cleanup, and prefer `data-*` attributes on `<html>` over `:root:has(...)`. (4) Playwright: hidden pages stay in the DOM, so `.locator()`, `getByLabel`, `getByPlaceholder` can match hidden duplicates and hit strict-mode violations; use `getByRole` (excludes hidden) or `.filter({ visible: true })`. (5) `display: none` does not stop media; pause in a `useLayoutEffect` cleanup. `<Activity mode="hidden">` can also be used directly to preload a lazy component.

Sources: app/guides/preserving-ui-state.md, app/guides/lazy-loading.md (confidence: high)

### 183. URL state on the client without navigation

Native `window.history.pushState` / `replaceState` are integrated with the Next.js router, so URL search params can be updated without a navigation and `useSearchParams` / `usePathname` consumers still update.

```ts
const sp = new URLSearchParams(window.location.search)
sp.set('fg', '112233')
window.history.replaceState(null, '', `?${sp.toString()}`)
```
Use `replaceState` for continuous changes (dragging a slider) and `pushState` for discrete steps. Docs: "When an event handler is the only place a component needs the URL, read `window.location` in the handler instead of calling `usePathname` or `useSearchParams`. Both hooks affect prerendering."

Sources: app/guides/single-page-applications.md (confidence: high)

### 184. Linting: `next lint` removed, flat config, stricter hooks rules

`next lint` and the `eslint` key in next.config were removed in v16, and `next build` no longer runs linting.

Lint with the ESLint CLI (`eslint .`) as a separate CI step; the project's `lint` script already does this. Config is flat (`eslint.config.mjs` with `defineConfig`, `eslint-config-next/core-web-vitals`, `eslint-config-next/typescript`, `globalIgnores`). `eslint-config-next` 16.4+ supports ESLint 10 (needs Node `^20.19.0`, `^22.13.0` or `>=24`); some bundled plugins may show peer-dependency warnings. `eslint-plugin-react-hooks` v7 recommended rules are on, so `react-hooks/set-state-in-effect` is an ERROR; fix the code (`use(browser())`, lazy `useState` initializer, inline script) rather than disabling. Auto-sorting imports is discouraged because it changes CSS order. With TypeScript 7, `eslint-config-next` still needs the TypeScript 6 API (project is on TS 5.9, so unaffected).

Sources: app/api-reference/config/eslint.md, app/guides/upgrading/version-16.md, app/getting-started/css.md (confidence: high)

### 185. Static asset caching and optional CSS inlining

Everything under `/_next/static/` (JS, CSS, imported images, fonts) is content-hashed and served with `public, max-age=31536000, immutable`; `experimental.inlineCss` can inline CSS into `<head>` instead of `<link>` tags.

Hashed assets are safe to cache-first in a service worker. `experimental.inlineCss: true` replaces stylesheet `<link>` tags with `<style>` tags; the docs say to enable it "if you use atomic CSS (like Tailwind) and want to optimize first-load performance for new visitors" and skip it when returning visitors are common. Limits: experimental, global only (not per page), production builds only, styles duplicated in the RSC payload on first load, and inlined CSS cannot be cached separately from HTML. For a tool people return to (and a PWA), leave it off unless Lighthouse FCP/LCP needs it.

Sources: app/guides/cdn-caching.md, app/api-reference/config/next-config-js/inlineCss.md, app/api-reference/config/next-config-js/headers.md (confidence: high)

### 186. Other v16 behaviour changes touching styling

Next.js 16 no longer overrides `scroll-behavior: smooth` during route transitions unless `<html>` has `data-scroll-behavior="smooth"`.

If global CSS sets `html { scroll-behavior: smooth }`, navigations will smooth-scroll to top unless you add:
```tsx
<html lang="en" data-scroll-behavior="smooth">
```
Also from the same pages: Turbopack exposes Vite-style `import.meta.env` (`DEV`, `PROD`, `MODE`, `BASE_URL`, `SSR`) for dead-code elimination; Sass `~` imports are unsupported on Turbopack; automatic root-layout creation is unsupported on Turbopack (the root layout must exist); CSS-in-JS libraries need a style registry with `useServerInsertedHTML` and are client-component only, so Tailwind plus CSS Modules is the lower-friction choice for this app.

Sources: app/guides/upgrading/version-16.md, app/api-reference/turbopack.md, app/guides/css-in-js.md (confidence: high)

## tooling

### 187. Vitest: packages and config

The bundled guide's manual Vitest setup is vitest + @vitejs/plugin-react + jsdom + @testing-library/react + @testing-library/dom + vite-tsconfig-paths (+ @types/node@24), with a vitest.config.mts that uses the tsconfigPaths() and react() plugins and environment 'jsdom'.

Install (TS): `npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/dom vite-tsconfig-paths @types/node@24`.

vitest.config.mts (exact from docs):
```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',
  },
})
```
Path aliases: the docs do not hand-write `resolve.alias`; `vite-tsconfig-paths` reads the `@/*` -> `./src/*` mapping from tsconfig.json. Script: `"test": "vitest"` (watch mode by default, so CI needs `vitest run`; the `run` subcommand is Vitest's, not stated in the Next docs). Tests may live in `__tests__/` or be colocated inside `app`.

Project gap: package.json currently has vitest ^5.1.2, jsdom ^31.3.0, @testing-library/react, but NOT `@vitejs/plugin-react`, `vite-tsconfig-paths` or `@testing-library/dom`, and has `@types/node` ^22 (docs say @types/node@24 to satisfy Vitest 5's peer dependency). Pure color-math tests (culori conversions, contrast, k-means) need no DOM, so they can run in the default node environment per file; only component tests need jsdom (per-file environment selection is a Vitest feature, not covered in the Next docs).

Sources: app/guides/testing/vitest.md, ../../../../package.json, ../../../../tsconfig.json (confidence: high)

### 188. Vitest: Node version requirement (local mismatch found)

The guide says Vitest 5 and jsdom 31 need a newer Node than Next's minimum and tells you to use Node.js 24.15 or later in the 24 line; this machine runs Node v22.22.1, which is below the installed jsdom 31.3.0 engines range.

Docs: "Vitest 5 and jsdom 31 require a newer Node.js version than the Next.js minimum. Use Node.js 24.15 or later in the Node.js 24 release line... If you use another Node.js version, choose compatible dependency versions."

Installed engines fields (read from node_modules): vitest 5.1.2 -> `^22.12.0 || ^24.0.0 || >=26.0.0`; jsdom 31.3.0 -> `^22.22.2 || ^24.15.0 || >=26.0.0`; eslint 10.17.0 -> `^20.19.0 || ^22.13.0 || >=24`. `node -v` here printed v22.22.1, i.e. one patch below jsdom's 22.x floor. I did not run the tests, so whether jsdom actually breaks on 22.22.1 is unverified, but the safe choices are: move local dev and CI to Node 24.15+ (and bump @types/node to 24), or pin jsdom to a version whose engines range includes the Node in use. Tell the user rather than silently ignoring engine warnings.

Sources: app/guides/testing/vitest.md, ../../../vitest/package.json, ../../../jsdom/package.json, ../../../eslint/package.json (confidence: high)

### 189. Vitest: stated limitations

Vitest does not support async Server Components, and its jsdom setup does not run the App Router navigation runtime.

Docs: "Since async Server Components are new to the React ecosystem, Vitest currently does not support them... we recommend using E2E tests for async components." Synchronous Server and Client Components can be unit tested.

Also: "Vitest's jsdom setup does not run the App Router navigation runtime. Use explicit mocks to test your own onNavigate logic or UI that uses useLinkStatus. To verify navigation and pending state, use Playwright E2E tests against a running Next.js application."

For this project: keep Vitest for pure functions (conversion, contrast, extraction, export serializers) and sync client components; test `/color/[hex]`, `/palette/[colors]` (async pages), URL-search-param state and navigation with Playwright. Anything using `next/navigation` hooks in a component test needs `vi.mock('next/navigation', ...)`.

Sources: app/guides/testing/vitest.md, app/guides/testing/index.md (confidence: high)

### 190. Playwright: setup and server to test against

The docs recommend running Playwright against production code (`npm run build` then `npm run start`), mention Playwright's `webServer` as the way to have Playwright start the server, and set `baseURL` to http://localhost:3000.

Setup: `npm init playwright` (creates playwright.config.ts). "We recommend running your tests against your production code... Run `npm run build` and `npm run start`, then run `npx playwright test` in another terminal." "Alternatively, you can use the webServer feature to let Playwright start the development server and wait until it's fully available." With `baseURL: 'http://localhost:3000'` in config you can write `page.goto('/')`. CI: headless by default; `npx playwright install-deps` installs OS deps.

The only full config the docs print is for `output: 'standalone'`:
```ts
import { defineConfig } from '@playwright/test'
const baseURL = 'http://localhost:3000'
export default defineConfig({
  webServer: {
    command: 'node .next/standalone/server.js',
    env: { HOSTNAME: 'localhost', PORT: '3000' },
    url: baseURL,
  },
  use: { baseURL },
})
```
Adapting it for this (non-standalone, Vercel) project means `command: 'npm run build && npm run start'` with the same `url`/`use.baseURL` shape; that exact command string is my adaptation, not printed in the docs. Offline/PWA behaviour must be tested on `next build && next start` ("Dev mode is not a reliable reference for offline behavior").

Sources: app/guides/testing/playwright.md, app/guides/offline-support.md (confidence: high)

### 191. Playwright with cacheComponents: hidden preserved routes

With Cache Components (enabled in this project) previous pages stay in the DOM hidden with display:none after client navigation, so non-role locators can match hidden elements and cause strict-mode violations.

Use `getByRole` (excludes hidden elements by default) or filter explicitly:
```ts
await page.getByRole('button', { name: 'Submit' }).click()
await page.getByLabel('Email').filter({ visible: true }).fill('x')
await page.locator('.product-card').filter({ visible: true }).first().click()
```
`getByLabel`, `getByPlaceholder`, `.locator()` and `getByText` can match hidden content. For this app: after navigating Picker -> Palettes -> Contrast in one test, a selector like `page.locator('input[name=hex]')` may match the hidden picker page too. Write E2E tests role-first from the start. On client navigations also `await page.waitForURL(...)` before asserting, so a shared selector does not match the source page.

Sources: app/guides/preserving-ui-state.md, app/guides/testing/playwright.md, app/guides/instant-navigation.md (confidence: high)

### 192. Playwright: instant() helper and page.route() caveat

`@next/playwright` provides an experimental `instant(page, callback, { baseURL })` helper to assert on the static shell / prefetched UI, and registering any `page.route()` handler in dev makes `next dev` bypass server caches and skip Instant Navigation validation.

`npm install -D @next/playwright`. Works in `next dev` automatically when `cacheComponents` is on. For `next build`/`next start` you must set `experimental.exposeTestingApiInProductionBuild` at BOTH build and start, e.g. gated by `process.env.EXPOSE_TESTING_API === '1'`, and never on the user-facing deployment.
```ts
await instant(page, async () => {
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
}, { baseURL })
```
`baseURL` is required before the first page load. Nested/concurrent `instant()` calls in one browser context throw. Search-param-only updates can time out inside `instant()` because React keeps the previous content; test those without the pause (relevant to `/contrast?fg=..&bg=..`).

`page.route()` / `browserContext.route()` disable the browser HTTP cache even if nothing matches, Chromium sends `Cache-Control: no-cache`, and `next dev` then skips validation, so a test can pass without reporting a blocking navigation. For this app, mocking `/api/extract` with `page.route()` is fine for the result UI, but do not rely on that same context to prove the page is non-blocking.

Sources: app/guides/testing/playwright.md, app/api-reference/config/next-config-js/exposeTestingApiInProductionBuild.md, ../messages/cache-bypass-in-dev.md (confidence: high)

### 193. Playwright in dev: DevTools badge can cover controls

In `next dev` the Next.js DevTools indicator sits bottom-left by default and can obstruct clicks; the docs say to collapse or move it in automation instead of disabling validation.

```ts
const collapse = page.getByRole('button', { name: 'Collapse badge' })
if (await collapse.isVisible()) {
  await collapse.click()
}
```
Or set `devIndicators: { position: 'bottom-right' }` / `devIndicators: false` in next.config.ts (errors and Insights still appear when false). Not an issue when tests run against `next start`.

Sources: app/guides/devtools.md, app/api-reference/config/next-config-js/devIndicators.md (confidence: high)

### 194. ESLint: next lint removed, build does not lint

`next lint` was removed in Next.js 16, the `eslint` key in next.config is removed, and `next build` no longer runs any linter.

Run ESLint yourself: scripts `"lint": "eslint"` and `"lint:fix": "eslint --fix"` (docs also show `npx eslint .`). The scaffold already has `"lint": "eslint"`. Lint must be an explicit step in the per-milestone check and CI, since a green `next build` says nothing about lint. Do not add `eslint: { ignoreDuringBuilds }` to next.config.ts (option no longer supported). Biome is the documented alternative (`biome check`). Migration codemod for old projects: `npx @next/codemod@canary next-lint-to-eslint-cli .`.

Sources: app/guides/upgrading/version-16.md, app/api-reference/config/eslint.md, app/getting-started/installation.md, app/guides/upgrading/codemods.md (confidence: high)

### 195. ESLint: flat config shape, rule sets, ignores

eslint-config-next@16 is flat-config only by default and exposes three entry points: `eslint-config-next` (base), `eslint-config-next/core-web-vitals` (base + some rules upgraded to error) and `eslint-config-next/typescript` (typescript-eslint recommended); ignores are added with `globalIgnores([...])`, which overrides the package defaults.

```js
// eslint.config.mjs
import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  { rules: { /* overrides, e.g. 'react/no-unescaped-entities': 'off' */ } },
  // Override default ignores of eslint-config-next.
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
])
```
This is exactly what the scaffold's eslint.config.mjs contains. Because the docs label the list as overriding the defaults, keep the four defaults and append project paths (e.g. `'coverage/**'`, `'playwright-report/**'`, `'test-results/**'`, a generated `public/sw.js`). Prettier: add `import prettier from 'eslint-config-prettier/flat'` after the Next configs (package not yet installed here). eslint-config-next requires ESLint >= 9 and supports ESLint 10 from 16.4.0; ESLint 10 needs Node `^20.19.0`, `^22.13.0` or `>=24`; some bundled plugins do not list ESLint 10 as a peer yet, so peer warnings (or failures under strict peer deps) are expected. Installed here: eslint 10.17.0, eslint-config-next 16.5.2, whose peer range for TypeScript is `>=4.8.4 <6.1.0` (project has 5.9.3). TypeScript 7 installed as `typescript` breaks ESLint config loading.

Sources: app/api-reference/config/eslint.md, app/guides/upgrading/version-16.md, ../../../eslint-config-next/package.json, ../../../../eslint.config.mjs (confidence: high)

### 196. ESLint: exact rules the config enables

The base config spreads eslint-plugin-react recommended, eslint-plugin-react-hooks v7 recommended and @next/next recommended, plus a few jsx-a11y and import rules; the react-hooks v7 set enables many React Compiler style rules as errors.

Docs only name `react-hooks/set-state-in-effect` and `react-hooks/purity`; the full list below was read from the installed packages (eslint-plugin-react-hooks 7.1.1, @next/eslint-plugin-next 16.5.2).

react-hooks recommended: rules-of-hooks=error, exhaustive-deps=warn, static-components=error, use-memo=error, preserve-manual-memoization=error, incompatible-library=warn, immutability=error, globals=error, refs=error, set-state-in-effect=error, error-boundaries=error, purity=error, set-state-in-render=error, unsupported-syntax=warn, config=error, gating=error. There is no separate `react-compiler/*` plugin in the config.

@next/next recommended (warn): google-font-display, google-font-preconnect, next-script-for-ga, no-async-client-component, no-before-interactive-script-outside-document, no-css-tags, no-head-element, no-html-link-for-pages, no-img-element, no-location-assign-relative-destination, no-page-custom-font, no-styled-jsx-in-document, no-sync-scripts, no-title-in-document-head, no-typos, no-unwanted-polyfillio; (error): inline-script-id, no-assign-module-variable, no-document-import-in-page, no-duplicate-head, no-head-import-in-document, no-script-component-in-head. `core-web-vitals` only changes `no-html-link-for-pages` and `no-sync-scripts` to error; `no-img-element` stays a warning.

Extra rules set in eslint-config-next itself: import/no-anonymous-default-export=warn, jsx-a11y/alt-text=warn (img, Image), jsx-a11y/aria-props, aria-proptypes, aria-unsupported-elements, role-has-required-aria-props, role-supports-aria-props = warn; react/no-unknown-property, react/react-in-jsx-scope, react/prop-types, react/jsx-no-target-blank = off. Default ignores: `.next/**`, `out/**`, `build/**`, `next-env.d.ts`.

Sources: app/api-reference/config/eslint.md, ../../../eslint-config-next/dist/index.js, ../../../eslint-config-next/dist/core-web-vitals.js, ../../../eslint-plugin-react-hooks/package.json, ../../../@next/eslint-plugin-next (configs printed via node) (confidence: high)

### 197. ESLint: rules that will fire in this client-heavy app

`react-hooks/set-state-in-effect` is an error in eslint-config-next@16, so the classic 'read localStorage in a mount effect then setState' pattern fails lint; the docs say to change the code rather than silence the rule.

Docs: "Code that passed lint on Next.js 15 can fail after the upgrade... for example a Client Component that calls setState in a mount effect to restore persisted state. Prefer updating the code instead of silencing the rule." Documented replacements:
1. Browser-only render: `use(browser())` inside `<Suspense>` plus a lazy `useState` initializer:
```tsx
'use client'
import { use, useState } from 'react'
import { browser } from 'react-dom'
export default function Favorites() {
  use(browser('Favorites are stored in localStorage.'))
  const [items] = useState(() => localStorage.getItem('favorites') ?? '[]')
  ...
}
```
(React 19.3 API; the server/prerender shows the Suspense fallback, so crawlers do not see this content.)
2. Inline `<script>` in `<head>` for values needed before first paint (theme) plus a lazy initializer reading the same source.
3. `useSyncExternalStore` with a server snapshot for subscribed browser values.
Temporary escape hatches: `// eslint-disable-next-line react-hooks/set-state-in-effect` or `'react-hooks/set-state-in-effect': 'warn'` in a rules block.

Other likely hits here: `react-hooks/purity` (error) flags `Math.random()` / `Date.now()` during render, so palette randomization and ids must be generated in event handlers, not render; `react-hooks/refs` (error) and `react-hooks/immutability` (error) are enabled and will matter for canvas, drag and pointer code (their semantics are not described in the bundled docs); `react-hooks/exhaustive-deps` is a warning; `@next/next/no-img-element` is a warning for every `<img>` (uploaded image preview, website screenshot). For blob:/data: URLs use `next/image` with `unoptimized`, or keep `<img>` with a scoped disable comment and a reason.

Sources: app/guides/upgrading/version-16.md, app/guides/single-page-applications.md, app/guides/preventing-flash-before-hydration.md, ../messages/no-img-element.md, ../messages/blocking-prerender-random.md, ../../../eslint-config-next/dist/index.js (confidence: high)

### 198. Theme without flash (ties to lint rules)

The documented no-flash theme pattern is an inline script in `<head>` that sets an attribute on `<html>` before paint, `suppressHydrationWarning` on `<html>`, and a `useLayoutEffect` re-apply because React Strict Mode in dev clears script-set attributes on remount.

```tsx
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem("theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()` }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
```
In the toggle component: `useLayoutEffect(() => { const t = localStorage.getItem('theme'); if (t) document.documentElement.setAttribute('data-theme', t) }, [])` ("no-op in production"). The toggle writes localStorage and the attribute directly in the click handler, with no setState in an effect. For system-following default, extend the script with `matchMedia('(prefers-color-scheme: dark)')` (my adaptation; the docs sample only reads localStorage). Note `@next/next/no-head-element` is a warn-level rule for `<head>`; the docs' own sample uses `<head>` in the root layout.

Sources: app/guides/preventing-flash-before-hydration.md (confidence: high)

### 199. TypeScript: minimum version and what the build checks

Minimum TypeScript is 5.1.0, `next build` still fails on type errors, and in this version it type-checks by running the project-local `tsc` CLI over the whole tsconfig project, including test files.

"The build checks TypeScript unless typescript.ignoreBuildErrors is enabled." `experimental.useTypeScriptCli` is on by default: diagnostics come straight from `tsc` (no Next code frames), and "the complete project selected by your tsconfig file" is checked, "including test files and .next/dev/types when they are included". `--debug-build-paths` does not narrow the type check.

Consequence for this project: tsconfig `include` has `**/*.ts`, `**/*.tsx`, `**/*.mts`, so `vitest.config.mts`, `playwright.config.ts`, unit tests, e2e specs and the `.scratch/` folder are all type-checked by `next build` (and on Vercel). A type error in a test, or missing types for a dev-only tool, fails the production build. Either keep everything type-clean, or add an `exclude` for throwaway folders such as `.scratch`, or point builds at a narrower config with `typescript: { tsconfigPath: 'tsconfig.build.json' }` (that file is then used by `next dev`, `next build` and `next typegen`). Async Server Components need TS >= 5.1.3 and @types/react >= 18.2.8.

Sources: app/api-reference/config/typescript.md, app/api-reference/config/next-config-js/useTypeScriptCli.md, app/guides/building.md, app/getting-started/installation.md, ../../../../tsconfig.json (confidence: high)

### 200. TypeScript: next typegen and global route helpers

`PageProps`, `LayoutProps` and `RouteContext` are global types generated by `next dev`, `next build` or `next typegen`; a bare `tsc --noEmit` on a clean checkout fails to find them unless `next typegen` runs first.

Type-check script for this project and CI:
```json
"typecheck": "next typegen && tsc --noEmit"
```
`next typegen` writes route types to `<distDir>/types` (`.next/types`) and also generates `next-env.d.ts`. `next dev` writes its own to `.next/dev/types`; when no dev server is running, `next typegen` deletes `.next/dev/types` so stale routes do not fail the check. It loads next.config using the production build phase, so env vars/deps the config needs must be present.

Usage: `export default async function Page(props: PageProps<'/color/[hex]'>) { const { hex } = await props.params }`, `LayoutProps<'/'>` for the root layout, `RouteContext<'/api/...'>` for handlers. Route literals exclude route-group folders (`app/(tools)/layout.tsx` is `LayoutProps<'/'>`). The scaffold's `LayoutProps<"/">` in src/app/layout.tsx therefore shows as an unknown type in the editor until one of the three commands has run.

Sources: app/api-reference/cli/next.md, app/api-reference/config/typescript.md, app/api-reference/file-conventions/layout.md, app/guides/upgrading/version-16.md (confidence: high)

### 201. TypeScript: next-env.d.ts, tsconfig include, incremental, typedRoutes

`next-env.d.ts` is regenerated by dev/build/typegen and should be git-ignored; tsconfig must include it plus `.next/types/**/*.ts`; incremental type checking is supported when `incremental` is set; `typedRoutes` is a stable top-level option.

- "Add it to .gitignore... Do not edit this file manually." The scaffold's .gitignore already lists `next-env.d.ts` and `*.tsbuildinfo`; ESLint ignores it by default. Custom global types go in a separate `.d.ts` added to `include`.
- Scaffold tsconfig already has `"incremental": true`, `"plugins": [{ "name": "next" }]`, and includes both `.next/types/**/*.ts` and `.next/dev/types/**/*.ts`. Next.js rewrites tsconfig `include` itself when `distDir` changes.
- `typedRoutes: true` (not `experimental.typedRoutes`) types `next/link` href and `router.push/replace/prefetch`; non-literal strings need `as Route` (`import type { Route } from 'next'`). For this app, dynamically built hrefs like `/color/${hex}` are accepted as template literals, but concatenated strings need the cast.
- `next.config.ts` module resolution is CommonJS-limited unless Node's native TS resolver is active (Node 22.18+ enables `process.features.typescript` by default; docs recommend `next.config.mts` for ESM syntax in CommonJS projects).
- TypeScript 7 works for `next build` via the tsc CLI but breaks eslint-config-next unless aliased; stay on TS 5.9 here.

Sources: app/api-reference/config/typescript.md, app/api-reference/config/next-config-js/typedRoutes.md, app/api-reference/cli/next.md, ../../../../tsconfig.json, ../../../../.gitignore (confidence: high)

### 202. CLI: next dev

`next dev` uses Turbopack by default, outputs to `.next/dev`, and its notable flags are -p/--port, -H/--hostname, --webpack, --turbopack, --experimental-https (and key/cert/ca), --inspect, --experimental-cpu-prof and --internal-trace.

- Port: `next dev -p 4000` or `PORT=4000 next dev`; `PORT` cannot be set in `.env`. Default hostname 0.0.0.0, port 3000.
- With `npm run`, flags need `--`: `npm run dev -- --webpack`.
- `next` with no command is an alias for `next dev`.
- `--experimental-https` generates a mkcert certificate and serves https://localhost:3000; the PWA guide uses it for local testing of features that need a secure context.
- Debug server code: `next dev --inspect` (value passed to Node; `--inspect=0.0.0.0` for containers). For `--inspect-brk`/`--inspect-wait` use `NODE_OPTIONS=--inspect-brk next dev`.
- Profiling: `--experimental-cpu-prof` writes `.cpuprofile` files to `.next-profiles/` on exit (`dev-server-*` is the useful one); `--internal-trace` writes `.next-profiles/trace-turbopack.bin`, viewed with `npx next internal trace .next-profiles/trace-turbopack.bin` then https://trace.nextjs.org/.
- `--custom-webpack` uses project-installed webpack; `--experimental-upload-trace <url>` exists.
Add `.next-profiles/` to .gitignore if profiling is used (not in the scaffold's .gitignore).

Sources: app/api-reference/cli/next.md, app/guides/debugging.md, app/guides/local-development.md, app/guides/progressive-web-apps.md (confidence: high)

### 203. CLI: next build

`next build` uses Turbopack by default and its notable flags are --webpack, --debug/-d, --debug-prerender, --debug-build-paths, --profile, --no-mangling, --analyze, --experimental-build-mode, --experimental-app-only, --experimental-cpu-prof and --experimental-debug-memory-usage.

- `-d/--debug`: verbose output incl. rewrites, redirects, headers.
- `--debug-prerender`: sets `experimental.serverMinification=false`, `experimental.turbopackMinify=false`, `experimental.serverSourceMaps=true`, `experimental.prerenderEarlyExit=false` (build continues past the first failing route). Never deploy such a build.
- `--debug-build-paths="app/page.tsx,app/**/page.tsx,!app/admin/**"`: build only matching routes; paths resolve with or without the `src/` prefix; `/_not-found` is always included.
- `--experimental-build-mode [compile|generate]`, `--profile` (React production profiling), `--analyze` (bundle analysis data during a Turbopack build).
- `--experimental-debug-memory-usage` prints heap/GC stats and takes heap snapshots (memory guide).
- The route table no longer prints `Size` / `First Load JS` (removed in 16.0); measure with Lighthouse instead. Symbols with Cache Components: `○` static, `◐` Partial Prerender (static shell + streamed content), `ƒ` dynamic; route handlers and dynamic metadata routes such as `opengraph-image` show `ƒ`. Cached routes also show `Revalidate`/`Expire` columns (default `use cache` profile: 15m / 1y).

Sources: app/api-reference/cli/next.md, app/guides/building.md, app/guides/memory-usage.md, app/guides/upgrading/version-16.md (confidence: high)

### 204. CLI: next start, typegen, info, analyze, upgrade, others

Other commands in 16.5: `next start` (-p, -H, --keepAliveTimeout, --experimental-cpu-prof, --experimental-new-server), `next typegen [dir]`, `next info [--verbose]`, `next analyze` (Turbopack bundle analyzer), `next upgrade`, `next telemetry`, `next experimental-request-insights`.

- `next start` requires a prior `next build`; default port 3000 / env PORT.
- `next info` prints OS, binaries, package versions and Next config; `--verbose` adds more. Use it in bug reports.
- `next analyze` starts a local viewer on port 4000 (`--port`), produces no build; `next analyze --output --snapshot audit-1` writes to `.next/diagnostics/analyze`; `next analyze export --snapshot audit-1 > graph.jsonl` (added 16.4). Useful for the Lighthouse 90+ goal to find heavy client bundles.
- `next upgrade [--revision <v>] [--agent [security|latest|experimental-future]] [--ci [policy]]` (command added 16.1; `--agent` cannot combine with `--revision`).
- `next telemetry --enable|--disable`.
- `next experimental-request-insights list|get` needs `experimental.requestInsights` and a running dev server.
- `next internal trace <file>` and `next internal agent-feedback-instructions` exist as internal subcommands referenced by the docs.
- `next lint` no longer exists.

Sources: app/api-reference/cli/next.md, app/guides/ai-agents/index.md, app/guides/local-development.md (confidence: high)

### 205. v16 breaking: Node, TypeScript, browsers

Next.js 16 requires Node.js 20.9.0+ (Node 18 dropped), TypeScript 5.1.0+, and supports Chrome 111+, Edge 111+, Firefox 111+, Safari 16.4+.

Set `engines.node` accordingly; given the Vitest 5 / jsdom 31 guidance, Node 24.15+ is the practical target for this repo. The browser floor matters for feature fallbacks in this app (EyeDropper API is still Chromium-only; that is outside these docs).

Sources: app/guides/upgrading/version-16.md, app/getting-started/installation.md (confidence: high)

### 206. v16 breaking: Turbopack is the default bundler for dev and build

Turbopack is used by default for both `next dev` and `next build`; `--turbopack` is no longer needed, a `webpack` config in next.config makes `next build` fail unless you pass `--webpack` or `--turbopack`, and the `turbopack` config key moved from `experimental.turbopack` to top level.

Scripts are just `next dev` / `next build`. "If you see failing builds because a webpack configuration was found, but you don't define one yourself, it is likely that a plugin is adding a webpack option"; this matters when choosing a PWA/service-worker library: any plugin that wraps next.config and injects `webpack()` (the usual pattern for older PWA plugins) breaks the default build, and Turbopack does not support webpack plugins at all (webpack loaders are supported via `turbopack.rules`, as the scaffold does for `@tailwindcss/turbopack`). Prefer a hand-written `public/sw.js` or a build step outside the bundler. Turbopack also has no support for Yarn PnP, `experimental.urlImports`, `sassOptions.functions`, legacy CSS Modules features (`@value`, `:import/:export`, standalone `:global`), and uses Lightning CSS with 5-digit decimal precision. `turbopack.resolveAlias` replaces webpack `resolve.fallback` (e.g. `fs: { browser: './empty.ts' }`). Platforms without native bindings must use `--webpack`.

Sources: app/guides/upgrading/version-16.md, app/api-reference/turbopack.md, app/guides/local-development.md, ../../../../next.config.ts (confidence: high)

### 207. v16 breaking: Turbopack filesystem cache on by default

Turbopack persists compiler artifacts on disk by default for dev (since 16.1, `.next/dev/cache/turbopack`) and build (since 16.3, `.next/cache/turbopack`).

Controlled by `experimental.turbopackFileSystemCacheForDev` and `experimental.turbopackFileSystemCacheForBuild` (both default true). If a build environment never restores `.next/cache`, set `turbopackFileSystemCacheForBuild: false` to skip writing it. Stale dev state can be cleared from DevTools > Preferences > Reset bundler cache instead of deleting `.next` by hand.

Sources: app/guides/upgrading/version-16.md, app/api-reference/config/next-config-js/turbopackFileSystemCache.md, app/guides/devtools.md (confidence: high)

### 208. v16 breaking: synchronous request APIs removed

`cookies()`, `headers()`, `draftMode()`, `params` (layout, page, route, default, opengraph-image, twitter-image, icon, apple-icon) and `searchParams` (page) can only be accessed asynchronously; the Next 15 sync compatibility layer is gone.

```tsx
export default async function Page(props: PageProps<'/color/[hex]'>) {
  const { hex } = await props.params
  const query = await props.searchParams
}
```
Route handler: `export async function POST(req: Request, ctx: RouteContext<'/api/extract'>)` and `await ctx.params` when the route has params. In synchronous Client Components unwrap with React `use()`. Codemod for old code: `npx @next/codemod@canary next-async-request-api .`.

Sources: app/guides/upgrading/version-16.md, app/guides/upgrading/codemods.md (confidence: high)

### 209. v16 breaking: opengraph-image / icon props are Promises

In `opengraph-image`, `twitter-image`, `icon` and `apple-icon` the image function now receives `params` and `id` as Promises, while `generateImageMetadata` still receives synchronous `params`.

```tsx
// src/app/color/[hex]/opengraph-image.tsx
export default async function Image({ params }: { params: Promise<{ hex: string }> }) {
  const { hex } = await params
  // ...
}
```
`id` is `Promise<string>` when `generateImageMetadata` is used. Directly affects this project's OG images for `/color/[hex]` and `/palette/[colors]`. (`ImageResponse` is imported from `next/og`, renamed from `next/server` back in v14.)

Sources: app/guides/upgrading/version-16.md, app/guides/upgrading/version-14.md (confidence: high)

### 210. v16 breaking: sitemap id is a Promise

When using `generateSitemaps`, the `sitemap` function now receives `id` as `Promise<string>` instead of the raw value.

```ts
export default async function sitemap({ id }) {
  const resolvedId = await id
  const start = Number(resolvedId) * 50000
}
```
Only relevant if the project splits its sitemap (e.g. named colors, curated palettes) with `generateSitemaps`; a single `sitemap.ts` is unaffected.

Sources: app/guides/upgrading/version-16.md (confidence: high)

### 211. v16 breaking: caching API changes

`revalidateTag` now requires a second argument (a cacheLife profile such as 'max'); `updateTag` (Server Actions only, read-your-writes) and `refresh` are new; `cacheLife` and `cacheTag` are stable without the `unstable_` prefix.

```ts
revalidateTag('posts', 'max')   // single-arg form is deprecated and a TypeScript error
updateTag(`user-${id}`)         // only inside Server Actions
import { cacheLife, cacheTag, refresh } from 'next/cache'
```
This app has no database, so these mostly matter if the dynamic SEO pages use `'use cache'` with `cacheLife` to be rendered on demand then cached.

Sources: app/guides/upgrading/version-16.md (confidence: high)

### 212. v16 breaking: PPR flags removed, replaced by cacheComponents

`experimental.ppr`, the `experimental_ppr` segment export, `experimental.dynamicIO` and `experimental.useCache` are removed; Partial Prerendering is opted into with top-level `cacheComponents: true`, which is not a rename and changes build validation.

"Enabling cacheComponents is not a rename-only change: it can surface build errors for uncached data outside of <Suspense> and requires adopting the Cache Components model." The scaffold already has `cacheComponents: true` (create-next-app now defaults to it for App Router), so with it `next build` validates that every App Router page can produce a static shell: reading `params`, `searchParams`, `cookies()`, `headers()` or uncached `fetch` outside `<Suspense>` is a build error, and `Math.random()`, `new Date()`, `crypto.randomUUID()` during prerender are errors too. Fix options printed in the error: `[stream]` wrap in `<Suspense>` / add `loading.tsx`, `[cache]` add `'use cache'`, `[block]` `export const instant = false`. With Cache Components, `generateStaticParams` must return at least one param (an empty array is a build error), which matters for `/color/[hex]` (16.7M values): either return a small seed list or omit it and provide a Suspense/loading fallback.

Sources: app/guides/upgrading/version-16.md, app/guides/building.md, app/api-reference/cli/create-next-app.md, ../../../../next.config.ts (confidence: high)

### 213. v16 breaking: middleware renamed to proxy

The `middleware` file and export are deprecated in favour of `proxy.ts` exporting `proxy`; proxy always runs on the Node.js runtime (edge is not supported and not configurable), and config flags were renamed (e.g. `skipMiddlewareUrlNormalize` to `skipProxyUrlNormalize`).

```ts
// src/proxy.ts
export function proxy(request: Request) {}
```
Renamed experimental keys: `middlewarePrefetch` -> `proxyPrefetch`, `middlewareClientMaxBodySize` -> `proxyClientMaxBodySize`, `externalMiddlewareRewritesResolve` -> `externalProxyRewritesResolve`. If this project adds request-level logic (security headers, coarse rate limiting), create `proxy.ts`, not `middleware.ts`. Codemod: `npx @next/codemod@latest middleware-to-proxy .`.

Sources: app/guides/upgrading/version-16.md, app/guides/upgrading/codemods.md (confidence: high)

### 214. v16 breaking: next/image defaults

next/image defaults changed: `images.qualities` is now `[75]` only, `minimumCacheTTL` is 4 hours (was 60s), `16` was removed from `imageSizes`, `maximumRedirects` is 3 (was unlimited), local-IP optimization is blocked unless `dangerouslyAllowLocalIP`, and local images with query strings need `images.localPatterns[].search`.

A `quality` prop not in `images.qualities` is coerced to the nearest allowed value, and direct `/_next/image` requests with an unsupported `q` return 400. `next/legacy/image` and `images.domains` are deprecated (use `images.remotePatterns`). For this app most imagery is user blobs, data URLs or generated screenshots, which should bypass the optimizer (`unoptimized` or plain `<img>`); only add `qualities`/`remotePatterns` if optimized remote images are really used.

Sources: app/guides/upgrading/version-16.md (confidence: high)

### 215. v16 breaking: parallel route slots need default.js

Every parallel route slot (`@slot`) must have an explicit `default.js`; builds fail without it.

```tsx
// app/@modal/default.tsx
export default function Default() { return null }
```
Only relevant if the command palette or dialogs are built as parallel/intercepting routes.

Sources: app/guides/upgrading/version-16.md (confidence: high)

### 216. v16 breaking: removed configs and APIs

Removed in 16: AMP (`next/amp`, `amp` config), `next lint` and the `eslint` config key, `serverRuntimeConfig`/`publicRuntimeConfig` (`next/config` getConfig), `devIndicators.appIsrStatus/buildActivity/buildActivityPosition`, `unstable_rootParams`, and the experimental flags `viewTransition` (16.3), `appNewScrollHandler` (16.4) and `lockDistDir` (16.5).

Use env vars instead of runtime config: server values via `process.env.X` in server code, client values via `NEXT_PUBLIC_*`. To read an env var at request time rather than bundling it at build, call `await connection()` (from `next/server`) first. For this project: Upstash/Redis credentials and any extractor limits are plain server env vars read inside the route handler; never `NEXT_PUBLIC_`. `unstable_rootParams` is replaced by `next/root-params`. View transitions work in the App Router without a flag.

Sources: app/guides/upgrading/version-16.md, app/api-reference/config/next-config-js/devIndicators.md (confidence: high)

### 217. v16 behaviour changes: scroll-behavior, build output, config load, routing

Next 16 no longer overrides `scroll-behavior: smooth` during navigation, no longer prints bundle sizes in build output, no longer exposes 'dev' in `process.argv` while loading next.config, and makes more (smaller) prefetch requests.

- If global CSS sets `html { scroll-behavior: smooth }`, add `data-scroll-behavior="smooth"` on `<html>` to get the old instant-scroll-on-navigation behaviour.
- In next.config, detect dev with `process.env.NODE_ENV === 'development'` or the config `phase`, not `process.argv.includes('dev')` (`build` and `typegen` are still visible in argv).
- Layout deduplication and incremental prefetching need no code changes but show more individual prefetch requests in the network panel.
- `sass-loader` is v16; Turbopack does not support `~` imports in Sass.
- Build Adapters API exists (`adapterPath`, stable top-level since 16.2).

Sources: app/guides/upgrading/version-16.md (confidence: high)

### 218. v16: React 19.2 features and React Compiler

The App Router runs a React canary that includes React 19.2 features (View Transitions, `useEffectEvent`, `<Activity>`), and `reactCompiler` is a stable top-level option that is off by default and requires `babel-plugin-react-compiler`.

`reactCompiler: true` plus `npm install -D babel-plugin-react-compiler`; compile times go up because it relies on Babel. The scaffold did not enable it (create-next-app default is "No React Compiler"). The upgrade checklist says not to enable React Compiler or Cache Components merely to complete an upgrade. Even with the compiler off, the react-hooks v7 lint rules (purity, refs, immutability, set-state-in-render, preserve-manual-memoization) are enforced as errors. `useEffectEvent` is available for non-reactive logic inside effects (useful for keyboard-shortcut and pointer listeners that read latest state without re-subscribing).

Sources: app/guides/upgrading/version-16.md, app/getting-started/installation.md, ../../../eslint-config-next/dist/index.js (confidence: high)

### 219. Carry-over from v15/v14 that affects this project

Since v15: `fetch` and GET route handlers are not cached by default, `NextRequest.geo` and `.ip` are removed, `experimental.serverComponentsExternalPackages` is `serverExternalPackages`, React 19 is the minimum for App Router; since v14: `ImageResponse` comes from `next/og`.

- Rate limiting by IP in `/api/extract`: `request.ip` no longer exists. On Vercel use `import { ipAddress } from '@vercel/functions'` (`const ip = ipAddress(request)`), as shown in the v15 guide; otherwise read the forwarding header yourself.
- Headless Chromium packages (`puppeteer-core`, `@sparticuz/chromium`) are opted out of bundling with the top-level `serverExternalPackages: ['...']` key (name confirmed here; whether these two packages need listing is for the config/route-handler research to confirm).
- `useFormState` is replaced by `useActionState`.
- `runtime = 'experimental-edge'` errors; use `'edge'` or default nodejs.
- Speed Insights auto-instrumentation was removed in 15.

Sources: app/guides/upgrading/version-15.md, app/guides/upgrading/version-14.md (confidence: high)

### 220. AGENTS.md managed blocks

`next dev` (16.5+) creates and re-synchronizes on every startup up to three marker-delimited blocks in the project-root AGENTS.md: `nextjs-agent-rules` (on by default), `nextjs-agent-upgrade` (on by default) and `nextjs-agent-feedback` (only when `experimental.agentFeedback` and telemetry are enabled, outside CI).

Only the text between `<!-- BEGIN:nextjs-agent-rules -->` / `<!-- END:... -->` style markers is rewritten; everything else in AGENTS.md is preserved. Deleting a block just makes `next dev` re-add it, so commit AGENTS.md. Switches: top-level `agentRules: false`; `experimental.agentUpgrade: false`; `experimental.agentFeedback: false` (or omit). When disabled, the next `next dev` removes that block, and deletes the file if nothing else is left.

This project: AGENTS.md already contains the rules and upgrade blocks; next.config.ts sets neither agentFeedback nor agentUpgrade, so no feedback block will appear and reminders run with the default `security` policy. CLAUDE.md imports it with `@AGENTS.md`, so project conventions must stay in CLAUDE.md (or outside the markers), never inside a managed block. The installed generator source only writes AGENTS.md (no CLAUDE.md).

Sources: app/guides/ai-agents/index.md, app/api-reference/config/next-config-js/agentRules.md, app/api-reference/config/next-config-js/agentUpgrade.md, app/api-reference/config/next-config-js/agentFeedback.md, ../../../next/dist/server/lib/generate-agent-files.js, ../../../../AGENTS.md, ../../../../CLAUDE.md (confidence: high)

### 221. experimental.agentUpgrade and upgrade reminders

`experimental.agentUpgrade` (added 16.4, default `'security'`) selects the policy for `next upgrade --agent` and makes `next dev` and `next build` show upgrade reminders; when a coding agent runs the command, the first eligible reminder stops the command.

Values: `false | 'security' | 'latest' | 'experimental-future'`. It never upgrades automatically. Interactive terminal: prompt with Upgrade now / Skip / Skip until next version, auto-skips after ten seconds. Agent-run: "the first eligible reminder stops the command with instructions to report the upgrade. Retrying the same command promptly continues the original task with a warning." So if `next build` or `next dev` exits early in this workflow with an upgrade notice, report it to the user and simply re-run the same command; do not upgrade unless the user asks. To make CI and milestone checks deterministic, the user can opt out:
```ts
experimental: { agentUpgrade: false }
```
`next upgrade --agent=latest` hands a prepared migration task to a coding agent; `--ci` sets up a scheduled GitHub workflow. DevTools can also show a Vulnerability Insight in dev.

Sources: app/api-reference/config/next-config-js/agentUpgrade.md, app/guides/upgrading/agent-upgrade.md, app/api-reference/cli/next.md (confidence: high)

### 222. Agent feedback

"Agent feedback" (`experimental.agentFeedback`, added 16.4, off by default) makes `next dev` add AGENTS.md instructions telling coding agents to collect anonymized Next.js friction reports and, before their final response, run `npx --no-install next internal agent-feedback-instructions`, which opens a browser review form; nothing is sent until the user clicks Send feedback.

Requires Next.js Telemetry enabled and does not run in CI. `create-next-app` with recommended defaults enables it in the generated config (flags `--agent-feedback` / `--no-agent-feedback`); this project's next.config.ts does not have it, so it is off. Leave it off unless the user explicitly opts in, because it causes an agent-initiated browser window and outbound report drafts.

Sources: app/api-reference/config/next-config-js/agentFeedback.md, app/guides/ai-agents/index.md, app/api-reference/cli/create-next-app.md, ../../../../next.config.ts (confidence: high)

### 223. What next dev writes into the project

`next dev` writes AGENTS.md managed blocks, regenerates `next-env.d.ts`, may edit `tsconfig.json` (recommended options and `include` for generated types), and keeps all dev output under `.next/dev` (types, Turbopack cache, and a `lock` file with PID, port and URL).

- `.next/dev/types` (route types), `.next/dev/cache/turbopack` (persistent cache), `.next/dev/lock`.
- If the root layout is missing, `next dev` creates it.
- A development log file exists whose path is returned by the MCP `get_logs` tool (location not stated in the docs).
- Profiling flags write to `.next-profiles/` at the project root.
- Browser console warnings and errors are forwarded to the dev terminal by default (`logging.browserToTerminal`, default `'warn'`; `true` forwards everything, `false` disables), printed as `[browser] message (file:line:col)`. That lets an agent read client-side errors from the dev server output.
- Server Function calls and incoming requests are logged in dev by default.

Sources: app/guides/ai-agents/index.md, app/api-reference/config/typescript.md, app/api-reference/config/next-config-js/turbopackFileSystemCache.md, app/api-reference/config/next-config-js/logging.md, app/getting-started/installation.md, app/guides/mcp.md (confidence: high)

### 224. Next.js DevTools MCP server

Yes: the Next.js 16+ dev server exposes a built-in MCP endpoint at `/_next/mcp` (enabled by default), and the `next-devtools-mcp` package connects coding agents to it.

.mcp.json:
```json
{ "mcpServers": { "next-devtools": { "command": "npx", "args": ["-y", "next-devtools-mcp@latest"] } } }
```
Agent-facing tools: `nextjs_index` (discover running dev servers), `nextjs_call` (invoke a runtime tool), `nextjs_docs` (points at node_modules/next/dist/docs), `browser_eval` (points at the agent-browser CLI). Runtime tools via `nextjs_call`: `get_errors` (config validation, browser runtime errors, build errors with source-mapped stacks), `get_logs` (path of dev log file with browser console + server output), `get_page_metadata`, `get_project_metadata`, `get_routes`, `get_server_action_by_id`, `get_compilation_issues` (whole module graph, Turbopack only, no browser needed), `compile_route` (compile one route by specifier or path without an HTTP request), `get_request_insights` (needs `experimental.requestInsights`). `get_errors` and `get_page_metadata` read from active browser sessions, so the page must be open in a browser. Disable with `experimental.mcpServer: false`. The docs position `get_compilation_issues`/`compile_route` as a way to check that code compiles without running a full `next build` while editing. Installing it means adding a project `.mcp.json`, which is a configuration change to ask the user about first.

Sources: app/guides/mcp.md, app/guides/ai-agents/index.md (confidence: high)

### 225. Other agent tooling: bundled docs, skills, agent-browser

Next 16.2+ ships version-matched docs in `node_modules/next/dist/docs/` with an `llms.txt` index, and Next provides installable Skills (`next-dev-loop`, `next-performance`, `next-bundle-optimizer`, cache-components and partial-prefetching adoption/optimizer skills) plus React introspection through the `agent-browser` CLI.

Search the index: `grep -i 'modal' node_modules/next/dist/docs/llms.txt`. Skills install with `npx skills add vercel/next.js --skill next-dev-loop` (skills call `/_next/mcp` directly, no MCP client setup). React introspection: `agent-browser --enable react-devtools open http://localhost:3000`, then `agent-browser react tree --json`, `react inspect <id>`, `react suspense --json [--only-dynamic]`, `react renders start|stop`. `next-bundle-optimizer` uses the Turbopack analyzer and is relevant to the Lighthouse target. None of these are installed in this project.

Sources: app/guides/ai-agents/index.md, app/guides/ai-agents/react-introspection.md, app/guides/mcp.md (confidence: high)

### 226. .next layout and running dev and build together

`next dev` outputs to `.next/dev` and `next build` to `.next`, so one dev server and one build can run concurrently in the same project, but a lock prevents two `next dev` or two `next build` instances on the same project.

"Development builds output to .next/dev instead of .next. This allows you to run next dev and next build concurrently without conflicts." "A lockfile mechanism prevents multiple next dev or next build instances on the same project." (`experimental.lockDistDir` opt-out was removed in 16.5.) Starting a second `next dev` prints the existing server's URL and PID and a command to stop it; the docs say to continue with the existing server. Layout: `.next/dev/{types,cache/turbopack,lock}`, `.next/types`, `.next/cache` (build cache incl. `.next/cache/turbopack`), `.next/diagnostics/analyze`.

Caveats: "Deleting or moving .next discards that state, so the development server has to recreate it"; never `rm -rf .next` while the user's dev server is running. "To run an isolated production build, configure a separate distDir." For the per-milestone `next build` plus Playwright-on-`next start` flow this means a build can run while the user's dev server is up, but `next start` needs a different port (`next start -p 3100`) if dev holds 3000.

Sources: app/api-reference/cli/next.md, app/guides/upgrading/version-16.md, app/guides/building.md, app/guides/ai-agents/index.md, app/api-reference/config/next-config-js/turbopackFileSystemCache.md (confidence: high)

### 227. Local development performance tips

The dev-performance guidance is: stay on Turbopack, import narrowly from icon libraries and avoid barrel files, keep Tailwind scanning scoped, avoid Docker bind mounts and antivirus scanning of the project, and use fetch logging or Turbopack tracing to find problems.

- `next dev` compiles routes lazily on first visit.
- Icon libraries: the guide warns that icon packages can pull thousands of modules; this project uses `lucide-react`. Under Turbopack "imports are analyzed and optimized automatically" and `experimental.optimizePackageImports` is not required.
- Tailwind: do not let content scanning include `node_modules` (the guide's example is the v3 `content` array; this project is on Tailwind v4 via `@tailwindcss/turbopack`, so the equivalent is keeping source detection scoped to `src`).
- `logging: { fetches: { fullUrl: true } }` for fetch diagnostics; `experimental.serverComponentsHmrCache` caches Server Component fetches across HMR.
- `next dev --internal-trace` then `npx next internal trace .next-profiles/trace-turbopack.bin`.
- Windows: Defender exclusions / Dev Drive / WSL2 with the project inside the Linux filesystem. Avoid `watchOptions.pollIntervalMs` except as a last resort.
- Memory: `next build --experimental-debug-memory-usage`, `node --heap-prof node_modules/next/dist/bin/next build`, `enablePrerenderSourceMaps: false` to reduce prerender memory.

Sources: app/guides/local-development.md, app/guides/memory-usage.md (confidence: high)

### 228. Dev server origin blocking (testing on a phone or tunnel)

In development Next.js blocks cross-origin requests to dev-only assets and endpoints unless the requesting hostname is `localhost`, a localhost subdomain, the hostname the server was started with, or listed in `allowedDevOrigins`.

```ts
// next.config.ts
allowedDevOrigins: ['192.168.1.20', '*.tunnel.example.com']
```
Entries are hostnames only (no scheme or port); `*` matches one label, `**` one or more, only at the start. This is needed for the mobile-first requirement when opening the dev server from a phone on the LAN or via a tunnel; without it HMR and dev assets fail to load from that origin.

Sources: app/api-reference/config/next-config-js/allowedDevOrigins.md (confidence: high)

### 229. Debugging prerender and Suspense errors

The documented workflow for prerender errors is `next build --debug-prerender` (optionally with `--debug-build-paths`) for source-mapped stacks across all failing routes, or opening the route in `next dev`, where every validation error appears in the overlay and terminal with labelled fixes.

```bash
next build --debug-prerender --debug-build-paths="app/color/[hex]/page.tsx"
```
Without the flag, production builds minify server code and stop at the first failing route, and the stack may only show `at body / at html`. `enablePrerenderSourceMaps` (top-level, default true since 16.3) lets Node use existing source maps during prerender. Error text lists fixes: `[stream]` `<Suspense fallback>` or `loading.tsx`, `[cache]` `'use cache'`, `[block]` `export const instant = false`, with a `Learn more` link to `messages/blocking-prerender-dynamic.md` (the per-error pages are in `node_modules/next/dist/docs/messages/`). The dev overlay has Copy prompt / Copy Error Info buttons and a Node icon that copies a DevTools URL for inspecting the server process. Other tools: MCP `get_errors`; DevTools Navigation Inspector (pauses navigations to show the static shell; needs Cache Components); `agent-browser react suspense --json` to list Suspense boundaries; React DevTools Suspense panel. Insights are validated in the background and can appear after the page is visible.

Trap: Chrome DevTools "Disable cache", a hard refresh, Draft Mode, or any Playwright `page.route()` handler sends `cache-control: no-cache`, and `next dev` then bypasses caches and skips Instant Navigation validation for that request, so no errors or insights are reported.

Sources: app/api-reference/cli/next.md, app/guides/building.md, app/guides/ai-agents/index.md, app/guides/devtools.md, app/api-reference/config/next-config-js/enablePrerenderSourceMaps.md, ../messages/cache-bypass-in-dev.md, app/guides/ai-agents/react-introspection.md (confidence: high)

### 230. Instant navigation validation and opting out

With `cacheComponents`, dev mode validates every Page and Default segment by default (`validationLevel: 'warning'`); `export const instant = false` opts a segment out, but that export cannot live in a `'use client'` module.

For a route whose page is a Client Component, keep a Server Component `page.tsx` that renders the client component:
```tsx
// src/app/contrast/page.tsx
import Contrast from './contrast'
export const instant = false
export default function Page() { return <Contrast /> }
```
This matches the project's plan of server-rendered shells with metadata wrapping client tools, so `page.tsx` files should stay Server Components anyway (metadata exports also require that). Prefer fixing with `<Suspense>` over opting out; `instant = false` also disables the non-empty-static-shell check for that route. To validate only segments that export `instant`: `experimental: { instantInsights: { validationLevel: 'manual-warning' } }`. Codemod `cache-components-instant-false ./src/app` adds the opt-out everywhere (pass `./src/app` in a src project; a wrong path reports `0 ok` silently).

Sources: app/guides/instant-navigation.md, app/api-reference/file-conventions/route-segment-config/instant.md, app/guides/upgrading/codemods.md (confidence: high)

### 231. URL search-param state on the client

`window.history.pushState` / `replaceState` are integrated with the Next router (so `usePathname` / `useSearchParams` update), and `useSearchParams` affects prerendering, so a component using it should sit inside `<Suspense>`.

Shallow URL updates without navigation:
```tsx
const p = new URLSearchParams(window.location.search)
p.set('fg', '112233')
window.history.replaceState(null, '', `?${p.toString()}`)
```
"When an event handler is the only place a component needs the URL, read window.location in the handler instead of calling usePathname or useSearchParams. Both hooks affect prerendering." If a route is prerendered, `useSearchParams` makes the tree up to the nearest Suspense boundary client-rendered; outside Suspense under Cache Components it raises the `blocking-prerender-client-hook` error. For this app's tools (`/contrast?fg=..&bg=..`), wrap the stateful client tool in `<Suspense fallback={skeleton}>` in the server page, read initial state from `useSearchParams` (or `window.location` inside a browser-only component), and write with `replaceState` while dragging to avoid history spam.

Sources: app/guides/single-page-applications.md, app/api-reference/functions/use-search-params.md (confidence: high)

### 232. CI build caching

Next.js stores its build cache in `.next/cache`; CI must persist that directory between builds (Vercel does it automatically), otherwise builds are cold and a "No Cache Detected" message is shown.

GitHub Actions snippet from the docs:
```yaml
uses: actions/cache@v4
with:
  path: |
    ~/.npm
    ${{ github.workspace }}/.next/cache
  key: ${{ runner.os }}-nextjs-${{ hashFiles('**/package-lock.json') }}-${{ hashFiles('**/*.js', '**/*.jsx', '**/*.ts', '**/*.tsx') }}
  restore-keys: |
    ${{ runner.os }}-nextjs-${{ hashFiles('**/package-lock.json') }}-
```
The Turbopack build cache also lives there (`.next/cache/turbopack`); if CI never restores it, set `experimental.turbopackFileSystemCacheForBuild: false`. Suggested CI order for this repo, derived from the CLI docs: `npm ci` -> `next typegen && tsc --noEmit` -> `eslint` -> `vitest run` -> `next build` -> Playwright against `next start`. The message is ignorable on a first build.

Sources: app/guides/ci-build-caching.md, ../messages/no-cache.md, app/api-reference/config/next-config-js/turbopackFileSystemCache.md, app/api-reference/cli/next.md (confidence: high)

### 233. Debugging tools

Server-side debugging uses `next dev --inspect` (attach via chrome://inspect or VS Code), client-side uses browser DevTools, and the docs provide a ready `.vscode/launch.json` with server, client and full-stack configurations.

VS Code server config: `{ "name": "Next.js: debug server-side", "type": "node-terminal", "request": "launch", "command": "npm run dev -- --inspect" }`. Full stack: `"program": "${workspaceFolder}/node_modules/next/dist/bin/next", "runtimeArgs": ["--inspect"]` with a `serverReadyAction`. `--inspect-brk` / `--inspect-wait` must go through `NODE_OPTIONS`. Useful for the Puppeteer route handler, which cannot be debugged from the browser. DevTools Preferences also offers "Restart dev server" and "Reset bundler cache".

Sources: app/guides/debugging.md, app/guides/devtools.md (confidence: high)

### 234. create-next-app defaults in this version

The current create-next-app recommended defaults are TypeScript, ESLint, Tailwind CSS, App Router, Turbopack, Cache Components, AGENTS.md and Agent feedback, with no React Compiler and no src/ directory, and import alias `@/*`.

Flags of note: `--cache-components` (default for App Router), `--react-compiler`, `--biome`, `--no-linter`, `--src-dir`, `--agents-md` / `--no-agents-md`, `--agent-feedback` / `--no-agent-feedback`, `--api`, `--empty`, `--rspack`. This explains the scaffold's `cacheComponents: true` and the AGENTS.md file; `partialPrefetching: true` and the `@tailwindcss/turbopack` loader rule are in the generated next.config.ts but are not described in the create-next-app reference page.

Sources: app/api-reference/cli/create-next-app.md, app/getting-started/installation.md, ../../../../next.config.ts (confidence: medium)
