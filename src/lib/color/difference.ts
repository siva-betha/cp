import { differenceCiede2000 } from "culori";
import { convert, toCulori } from "./internal";
import type { Color } from "./types";

/**
 * Perceptual distance between two colors: Euclidean distance in OKLAB. Zero
 * means identical, about 0.02 is a just noticeable difference, and black to
 * white is 1. Alpha is ignored.
 */
export function deltaEOk(a: Color, b: Color): number {
  const x = convert(a, "oklab");
  const y = convert(b, "oklab");
  return Math.hypot(x.l - y.l, x.a - y.a, x.b - y.b);
}

const ciede2000 = differenceCiede2000();

/**
 * CIEDE2000 color difference. About 1 is a just noticeable difference and
 * black to white is 100. Alpha is ignored.
 */
export function deltaE2000(a: Color, b: Color): number {
  return ciede2000(toCulori(a), toCulori(b));
}

/**
 * True when two colors are the same color within a tolerance, whatever spaces
 * they are written in. Compares OKLAB coordinates and alpha.
 */
export function colorsEqual(a: Color, b: Color, tolerance = 1e-4): boolean {
  return (
    Math.abs(a.alpha - b.alpha) <= tolerance && deltaEOk(a, b) <= tolerance
  );
}
