import { clamp, convert, hasPowerlessHue } from "./internal";
import type {
  Cmyk,
  Color,
  Hsl,
  Hsv,
  Hwb,
  Lab,
  Lch,
  Oklab,
  Oklch,
  P3,
  Rgb,
} from "./types";

export { convert };

export const toRgb = (color: Color): Rgb => convert(color, "rgb");
export const toHsl = (color: Color): Hsl => convert(color, "hsl");
export const toHsv = (color: Color): Hsv => convert(color, "hsv");
export const toHwb = (color: Color): Hwb => convert(color, "hwb");
export const toLab = (color: Color): Lab => convert(color, "lab");
export const toLch = (color: Color): Lch => convert(color, "lch");
export const toOklab = (color: Color): Oklab => convert(color, "oklab");
export const toOklch = (color: Color): Oklch => convert(color, "oklch");
export const toP3 = (color: Color): P3 => convert(color, "p3");

/** Returns the same color with a new alpha, clamped to 0..1. */
export function withAlpha<C extends Color>(color: C, alpha: number): C {
  const next = Number.isFinite(alpha) ? clamp(alpha, 0, 1) : 1;
  return { ...color, alpha: next };
}

/**
 * True when the color has no hue: a grey, black or white. Judged in OKLCH so
 * the answer does not depend on the space the color is written in.
 */
export function isAchromatic(color: Color, epsilon = 2e-3): boolean {
  if (hasPowerlessHue(color)) return true;
  return convert(color, "oklch").c <= epsilon;
}

/**
 * Naive device CMYK from an sRGB color. There is no ICC profile involved, so
 * this only approximates what a printer would use.
 */
export function rgbToCmyk(rgb: Rgb): Cmyk {
  const r = clamp(rgb.r, 0, 1);
  const g = clamp(rgb.g, 0, 1);
  const b = clamp(rgb.b, 0, 1);
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 1 };
  const scale = 1 - k;
  return {
    c: (1 - r - k) / scale + 0,
    m: (1 - g - k) / scale + 0,
    y: (1 - b - k) / scale + 0,
    k: k + 0,
  };
}

/** Inverse of rgbToCmyk. */
export function fromCmyk(cmyk: Cmyk, alpha = 1): Rgb {
  const c = clamp(cmyk.c, 0, 1);
  const m = clamp(cmyk.m, 0, 1);
  const y = clamp(cmyk.y, 0, 1);
  const k = clamp(cmyk.k, 0, 1);
  return {
    mode: "rgb",
    r: (1 - c) * (1 - k),
    g: (1 - m) * (1 - k),
    b: (1 - y) * (1 - k),
    alpha: clamp(alpha, 0, 1),
  };
}
