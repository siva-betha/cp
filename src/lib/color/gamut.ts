import { toGamut } from "culori";
import { clamp, convert, fromCulori, toCulori } from "./internal";
import type { Color, P3, Rgb } from "./types";

export type Gamut = "srgb" | "p3" | "rec2020";

const GAMUT_SPACE = { srgb: "rgb", p3: "p3", rec2020: "rec2020" } as const;

/**
 * How far outside 0..1 a channel may be and still count as in gamut. A color
 * on the gamut boundary that was written with rounded numbers (for example
 * pure red typed as oklch with four decimals) lands a hair outside; half an
 * 8-bit step is invisible, so such colors are treated as in gamut.
 */
export const GAMUT_TOLERANCE = 1e-3;

function channelsInRange(color: { r: number; g: number; b: number }, tolerance: number) {
  return (
    color.r >= -tolerance &&
    color.r <= 1 + tolerance &&
    color.g >= -tolerance &&
    color.g <= 1 + tolerance &&
    color.b >= -tolerance &&
    color.b <= 1 + tolerance
  );
}

/** True when the color can be shown in the given RGB gamut without change. */
export function isInGamut(
  color: Color,
  gamut: Gamut = "srgb",
  tolerance = GAMUT_TOLERANCE,
): boolean {
  return channelsInRange(convert(color, GAMUT_SPACE[gamut]), tolerance);
}

// CSS Color 4 gamut mapping: hold OKLCH lightness and hue, reduce chroma until
// the color fits, stopping when the clipped result is within a just noticeable
// difference of the unclipped one.
const mapToRgb = toGamut("rgb", "oklch");
const mapToP3 = toGamut("p3", "oklch");

function clampChannels<C extends Rgb | P3>(color: C): C {
  return {
    ...color,
    r: clamp(color.r, 0, 1),
    g: clamp(color.g, 0, 1),
    b: clamp(color.b, 0, 1),
  };
}

/**
 * The nearest color the sRGB gamut can show. In-gamut colors come back
 * unchanged apart from removing floating point overshoot; others are gamut
 * mapped by reducing chroma, which keeps their lightness and hue.
 */
export function toSrgb(color: Color): Rgb {
  const rgb = convert(color, "rgb");
  if (channelsInRange(rgb, GAMUT_TOLERANCE)) return clampChannels(rgb);
  return clampChannels(convert(fromCulori(mapToRgb(toCulori(color))), "rgb"));
}

/** The nearest color the Display P3 gamut can show. */
export function toP3Gamut(color: Color): P3 {
  const p3 = convert(color, "p3");
  if (channelsInRange(p3, GAMUT_TOLERANCE)) return clampChannels(p3);
  return clampChannels(convert(fromCulori(mapToP3(toCulori(color))), "p3"));
}
