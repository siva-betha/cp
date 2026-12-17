import { parseHex, type Hex } from "@/lib/color";

/** Encodes canonical hexes as `ff6b35-004e89-...` for `/palette/[colors]`. */
export function encodePaletteSlug(colors: readonly Hex[]): string {
  return colors.map((hex) => hex.slice(1)).join("-");
}

/** Decodes a `/palette/[colors]` slug. Returns null if fewer than 2 valid hexes. */
export function decodePaletteSlug(slug: string): Hex[] | null {
  const parts = slug
    .trim()
    .split("-")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2 || parts.length > 10) return null;
  const result: Hex[] = [];
  for (const part of parts) {
    const parsed = parseHex(part);
    if (!parsed) return null;
    result.push(parsed);
  }
  return result;
}
