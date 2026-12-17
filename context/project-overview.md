# Color Toolkit (working title)

## Overview

A fast, free color tool for developers, designers, architects, interior
designers, artists and marketers. It picks and converts colors, builds and
shares palettes, extracts palettes from images and live websites, and provides
professional tools for accessibility, design systems, gradients, export and
interior color planning. No account is needed. Everything except website
extraction runs in the browser.

## Goals

1. The picker is usable within one second of opening the home page, with no sign-in and no marketing in front of it.
2. Every conversion, contrast and extraction function is unit tested.
3. Lighthouse 90+ in all categories on key routes, WCAG AA, full keyboard support.
4. The picker and image tools work offline as an installed PWA.
5. Website extraction cannot be used to reach private or internal network addresses.

## Core User Flow

1. User opens the home page and picks, pastes or eyedrops a color.
2. User copies it in any format, or explores its names, variations and harmonies.
3. User sends the color to the palette generator, or starts from an image, a website, a mood or the curated library.
4. User refines the palette: lock, reorder, randomize, undo.
5. User checks it with the contrast, color blindness and preview tools.
6. User saves it to a project, shares a link, or exports it.

## Features

### Picker
- Saturation/lightness area, hue and alpha sliders, numeric inputs, EyeDropper with fallback
- HEX, RGB, HSL, HSV, HWB, LAB, LCH, OKLAB, OKLCH, CMYK (approximate), one-click copy
- Accepts any pasted CSS color
- Names, tints, shades, tones, harmonies (complementary, analogous, triadic, tetradic, split, monochrome)
- A page per color at `/color/[hex]`

### Palettes
- Generator: spacebar randomize, lock, drag reorder, add/remove, undo/redo
- Generate by mood, harmony or seed color
- 200+ curated palettes filterable by use (web, interiors, architecture, branding, print) and mood
- Favorites, projects, shareable links
- Explorer: named CSS colors, Tailwind, Material, spectrum

### Extraction
- From image: drag, drop, paste, upload; in-browser Web Worker; OKLAB k-means; 3 to 12 colors with shares; click to sample
- From website URL: computed colors and CSS variables weighted by visible area, merged, role-labelled, with screenshot

### Professional tools
- Contrast checker (WCAG 2.2 and APCA) with nearest passing suggestions
- Color blindness simulation
- UI preview: dashboard, landing page, mobile; light and dark
- Design system builder: 50 to 950 OKLCH scales with semantic tokens
- Gradient maker: linear, radial, conic, mesh
- Export: CSS variables, SCSS, Tailwind, JSON design tokens, SVG, PNG, PDF, ASE, GPL
- Interiors: room preview, 60-30-10 guide, LRV estimate, paint-matching caveat

### Platform
- Command palette and keyboard shortcuts
- Installable PWA, light and dark themes
- SEO: metadata, sitemap, Open Graph images for colors and palettes

## Scope

### In Scope
- Everything listed above
- localStorage and URL-encoded state
- Deployment to Vercel

### Out of Scope
- Accounts, sign-in, cloud sync
- A database for user data
- Proprietary color libraries (Pantone, RAL, NCS) without a license
- ICC-profile-accurate CMYK or print proofing
- Physical paint matching or paint brand catalogues
- Collaboration or comments
- Native mobile apps

## Success Criteria

1. A first-time visitor can pick a color and copy it in any of ten formats without leaving the home page.
2. A palette can be generated, edited, shared by link and reopened on another device with identical colors.
3. An image dropped on `/image` produces a palette with no network request.
4. A public URL submitted on `/website` returns a role-labelled palette and screenshot on a Vercel preview deployment.
5. Requests to localhost, private, link-local and metadata addresses are refused, including via redirect, DNS and subrequests, proven by tests.
6. Every export format opens correctly in its target tool.
7. Type check, lint, unit tests, Playwright and `next build` all pass.
