/** Product-level constants used by metadata, the manifest and the UI shell. */
export const SITE_NAME = "Color Toolkit";

export const SITE_DESCRIPTION =
  "A fast, free color tool. Pick and convert colors, build palettes, extract them from images and websites, check contrast and export. No account needed.";

function normalizeOrigin(raw: string | undefined): string | null {
  const trimmed = raw?.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    return new URL(withScheme).origin;
  } catch {
    return null;
  }
}

/**
 * Canonical origin, without a trailing slash. Set NEXT_PUBLIC_SITE_URL in
 * production; falls back to Vercel's deployment URL or localhost so builds
 * never fail when the variable is unset or empty.
 */
export const SITE_URL =
  normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL) ??
  normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
  normalizeOrigin(process.env.VERCEL_URL) ??
  "http://localhost:3000";
