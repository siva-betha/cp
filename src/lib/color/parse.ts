import { parse } from "culori";
import { clamp, fromCulori } from "./internal";
import type { Color } from "./types";

/** Longest input worth looking at. Real CSS colors are far shorter. */
const MAX_INPUT_LENGTH = 200;

/**
 * CSS clamps the legacy sRGB functions at parse time: rgb(300 0 0) is plain
 * red, and hsl saturation above 100% is 100%. The color() function is not
 * clamped, so only inputs written with these functions are.
 */
function clampLegacy(color: Color, source: string): Color {
  if (color.mode === "rgb" && source.startsWith("rgb")) {
    return {
      ...color,
      r: clamp(color.r, 0, 1),
      g: clamp(color.g, 0, 1),
      b: clamp(color.b, 0, 1),
    };
  }
  if (color.mode === "hsl") {
    return { ...color, s: clamp(color.s, 0, 1), l: clamp(color.l, 0, 1) };
  }
  if (color.mode === "hwb") {
    let w = clamp(color.w, 0, 1);
    let b = clamp(color.b, 0, 1);
    // Whiteness and blackness that add up to more than 100% are scaled down
    // proportionally, as CSS does.
    if (w + b > 1) {
      const sum = w + b;
      w /= sum;
      b /= sum;
    }
    return { ...color, w, b };
  }
  return color;
}

/**
 * Parses any CSS color string: hex (with or without "#", 3, 4, 6 or 8
 * digits), named colors, "transparent", rgb(), hsl(), hwb(), lab(), lch(),
 * oklab(), oklch() and color(). Leading and trailing space and letter case do
 * not matter. Returns null for anything that is not a color.
 *
 * The result keeps the space the color was written in, so "oklch(...)" comes
 * back as an oklch color and can be edited without drifting.
 */
export function parseColor(input: string): Color | null {
  if (typeof input !== "string") return null;
  const source = input.trim().toLowerCase();
  if (source.length === 0 || source.length > MAX_INPUT_LENGTH) return null;
  const parsed = parse(source);
  if (!parsed) return null;
  return clampLegacy(fromCulori(parsed), source);
}
