# Code Standards

## General

- Keep modules small and single-purpose.
- Fix root causes. Do not layer workarounds.
- Pure logic goes in `lib`, interaction goes in components. Do not mix them.
- No placeholder UI, fake data or TODO features. A control that is visible works.
- Approximations (CMYK, LRV, mesh gradients, APCA status) are labelled as such in the UI.

## TypeScript

- `strict` and `noUncheckedIndexedAccess` are on.
- No `any`. Use explicit interfaces, generics or `unknown` with narrowing.
- Infer types from Zod schemas with `z.infer` instead of declaring them twice.
- Prefer discriminated unions for results that can fail: `{ ok: true, ... } | { ok: false, error }`.
- No non-null assertions without a comment explaining why the value exists.

## Next.js

- Server components by default. Add `"use client"` only where browser interactivity requires it.
- Each route exports metadata. Color and palette routes generate it from params.
- Route params are validated before use. Invalid params return `notFound()`.
- The route handler does validation, rate limiting and delegation only. Logic lives in `lib/website`.
- Load heavy client code with dynamic imports.

## Color

- Use the functions in `lib/color`. Never import `culori` elsewhere.
- Never round-trip through hex inside the app. Keep full precision and format at the edge.
- Interpolate and generate scales in OKLCH or OKLAB, not RGB or HSL.
- Measure color difference in OKLAB.
- Every public function has tests against known reference values, including edge cases: black, white, greys (undefined hue), out-of-gamut values, alpha.

## Styling

- Use the CSS custom property tokens in `ui-context.md`. No hardcoded hex values for interface colors.
- User colors are applied with inline `style`, never with generated class names.
- No decorative gradients, shadows or color in the interface chrome.
- Follow the radius and spacing scales in `ui-context.md`.
- Mobile-first: base styles are the small-screen layout.

## Accessibility

- Every control is reachable and operable by keyboard with a visible focus ring.
- Custom sliders and the 2D picker area follow the ARIA slider pattern: arrow keys, Shift for larger steps, Home and End, `aria-valuetext` with a readable value.
- Drag and drop always has a keyboard alternative.
- Never convey information by color alone. Swatches always carry a text value.
- Text placed on a user color picks black or white by contrast.
- Respect `prefers-reduced-motion`.

## API Routes

- Parse and validate input before any logic runs.
- Return a consistent shape: `{ ok: true, data }` or `{ ok: false, error: { code, message } }` with a matching HTTP status.
- Error codes are a closed union the UI maps to plain-language messages.
- Never echo internal errors, stack traces or resolved IP addresses to the client.

## Data and Storage

- Only stores touch localStorage. Every persisted shape has a version and a Zod schema.
- Handle storage being unavailable or full without breaking the tool.
- URL codecs are pure, tested for round-trip, and tolerant of malformed input.
- Static data sets are typed and validated by a test.

## Testing

- Unit tests sit beside the source as `*.test.ts`.
- Every function in `lib/color`, `lib/palette`, `lib/extract`, `lib/website` and `lib/export` is tested.
- The IP classifier and URL guard have table-driven tests covering every blocked range, IPv6 forms and encoding tricks (decimal, octal and hex IPv4, IPv4-mapped IPv6).
- Playwright covers key flows only: pick and copy, generate and share a palette, image extraction, website extraction against a local fixture, export.

## File Organization

- `src/app/` — routes, layouts, metadata, route handlers
- `src/components/ui/` — reusable primitives
- `src/components/<feature>/` — feature components
- `src/lib/<domain>/` — pure logic and its tests
- `src/stores/` — Zustand stores
- `src/workers/` — worker entry points
- `src/data/` — static data sets
- `src/styles/` — tokens and global CSS
- `e2e/` — Playwright specs
