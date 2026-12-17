# UI Context

## Theme

Light and dark, following the system setting with a manual override. The
interface is strictly neutral: achromatic greys, hairline borders, no decorative
gradients, no tinted surfaces, no brand color. The only color on screen is the
user's color. Swatches are large and edge-to-edge where possible. The feel is a
quiet instrument, not a marketing site.

## Colors

All interface colors are CSS custom properties defined in
`src/styles/tokens.css`. Components use these tokens only. Values are neutral
(zero chroma) so they never bias how a user's color is perceived.

| Role | CSS Variable | Light | Dark |
| ---- | ------------ | ----- | ---- |
| Page background | `--bg-base` | `#ffffff` | `#111111` |
| Surface | `--bg-surface` | `#f6f6f6` | `#1a1a1a` |
| Raised surface | `--bg-raised` | `#ffffff` | `#222222` |
| Hover | `--bg-hover` | `#ededed` | `#2a2a2a` |
| Primary text | `--text-primary` | `#111111` | `#f2f2f2` |
| Muted text | `--text-muted` | `#5c5c5c` | `#a3a3a3` |
| Primary accent | `--accent-primary` | `#111111` | `#f2f2f2` |
| Text on accent | `--accent-contrast` | `#ffffff` | `#111111` |
| Border | `--border-default` | `#e2e2e2` | `#2e2e2e` |
| Strong border | `--border-strong` | `#8a8a8a` | `#6e6e6e` |
| Focus ring | `--focus-ring` | `#111111` | `#ffffff` |
| Error | `--state-error` | `#b42318` | `#ff8a7a` |
| Success | `--state-success` | `#1a7f37` | `#6fdd8b` |

All text and control pairings meet WCAG AA; this is verified by a unit test
that runs the tokens through the project's own contrast function. Error and
success are the only chromatic tokens and are always paired with an icon and text.

Transparency is shown with a neutral checkerboard behind the swatch.

## Typography

| Role | Font | Variable |
| ---- | ---- | -------- |
| UI text | Instrument Sans | `--font-sans` |
| Values and code | JetBrains Mono | `--font-mono` |

Loaded with `next/font` and self-hosted. Color values are always set in mono
with tabular figures so they do not shift while dragging. Base size 16px on
mobile inputs to avoid zoom.

## Border Radius

| Context | Class |
| ------- | ----- |
| Inline / small UI | `rounded-sm` (4px) |
| Controls, swatches | `rounded-md` (6px) |
| Cards / panels | `rounded-lg` (8px) |
| Modals / overlays | `rounded-xl` (12px) |

## Component Library

Radix UI primitives styled in-house with Tailwind, in `src/components/ui/`.
`cmdk` for the command palette, `@dnd-kit` for reordering. No pre-styled kit.
Color-specific controls (2D area, hue and alpha sliders, swatch, copy field)
are custom and follow the ARIA slider pattern.

## Layout Patterns

- App shell: slim top bar with tool navigation, command palette trigger and theme toggle. On mobile the navigation collapses into a sheet.
- Home: the picker is the first thing on the page. Mobile: color area, sliders, formats stacked. Desktop: picker left, formats and details right.
- Palette generator: full-height columns on desktop, full-width rows on mobile, with controls on each swatch.
- Tool pages: controls in one column, live result in the other; stacked on mobile with the result first.
- Dialogs: centered on desktop, bottom sheet on mobile, plain dimmed backdrop.
- Touch targets are at least 44px.
- Toasts confirm copy and save actions and are announced to screen readers.

## Keyboard

- `Cmd/Ctrl+K` command palette, `?` shortcut help
- `Space` randomize in the generator, `L` lock, `Cmd/Ctrl+Z` and `Shift+Cmd/Ctrl+Z` undo and redo
- `C` copy the current color, `Cmd/Ctrl+V` paste a color anywhere
- Single-key shortcuts are disabled while typing in an input

## Icons

Lucide React. Stroke icons only, 1.5 stroke width. `h-4 w-4` inline,
`h-5 w-5` in buttons. Icon-only buttons always have an accessible name.
