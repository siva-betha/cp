import { toSrgb } from "./gamut";
import { convert } from "./internal";
import { mix } from "./mix";
import type { Color, Oklab, Rgb } from "./types";

function ramp(color: Color, target: Oklab, count: number): Rgb[] {
  const steps = Math.max(0, Math.floor(count));
  const from = convert(color, "oklab");
  const result: Rgb[] = [];
  for (let index = 1; index <= steps; index += 1) {
    // Evenly spaced strictly between the base color and the target, so
    // neither end is repeated in the list.
    result.push(toSrgb(mix(from, target, index / (steps + 1), "oklab")));
  }
  return result;
}

/** Lighter versions of a color: steps toward white, mixed in OKLAB. */
export function tints(color: Color, count = 9): Rgb[] {
  return ramp(color, { mode: "oklab", l: 1, a: 0, b: 0, alpha: color.alpha }, count);
}

/** Darker versions of a color: steps toward black, mixed in OKLAB. */
export function shades(color: Color, count = 9): Rgb[] {
  return ramp(color, { mode: "oklab", l: 0, a: 0, b: 0, alpha: color.alpha }, count);
}

/**
 * Muted versions of a color: steps toward the grey of the same lightness, so
 * only the colorfulness changes.
 */
export function tones(color: Color, count = 9): Rgb[] {
  const base = convert(color, "oklab");
  return ramp(color, { mode: "oklab", l: base.l, a: 0, b: 0, alpha: color.alpha }, count);
}
