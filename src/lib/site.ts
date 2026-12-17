/** Product-level constants used by metadata, the manifest and the UI shell. */
export const SITE_NAME = "Color Toolkit";

export const SITE_DESCRIPTION =
  "A fast, free color tool. Pick and convert colors, build palettes, extract them from images and websites, check contrast and export. No account needed.";

/**
 * Canonical origin, without a trailing slash. Set NEXT_PUBLIC_SITE_URL in
 * production; the localhost fallback keeps local builds working.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");
