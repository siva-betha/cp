import { toSrgb } from "./gamut";
import { clamp } from "./internal";
import type { Color, Hex, Rgb } from "./types";

function linearize(channel: number): number {
  // WCAG 2.x transfer function. 0.04045 is the corrected threshold from the
  // sRGB standard; WCAG's 0.03928 gives identical results for 8-bit colors.
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

/**
 * WCAG 2.x relative luminance, 0 for black to 1 for white. The color is gamut
 * mapped to sRGB first and its alpha is ignored.
 */
export function relativeLuminance(color: Color): number {
  const rgb = toSrgb(color);
  return (
    0.2126 * linearize(rgb.r) +
    0.7152 * linearize(rgb.g) +
    0.0722 * linearize(rgb.b)
  );
}

/**
 * WCAG 2.x contrast ratio between two colors, from 1 to 21. Both colors are
 * treated as opaque; composite a transparent foreground with compositeOver
 * first.
 */
export function contrastRatio(a: Color, b: Color): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

const BLACK: Rgb = { mode: "rgb", r: 0, g: 0, b: 0, alpha: 1 };
const WHITE: Rgb = { mode: "rgb", r: 1, g: 1, b: 1, alpha: 1 };

/** Black or white, whichever reads better on the given background. */
export function readableTextOn(background: Color): Hex {
  return contrastRatio(background, BLACK) >= contrastRatio(background, WHITE)
    ? "#000000"
    : "#ffffff";
}

/**
 * The color you see when `foreground` is drawn over `background`: standard
 * source-over compositing in sRGB, the way browsers blend.
 */
export function compositeOver(foreground: Color, background: Color): Rgb {
  const top = toSrgb(foreground);
  const bottom = toSrgb(background);
  const alpha = top.alpha + bottom.alpha * (1 - top.alpha);
  if (alpha <= 0) return { mode: "rgb", r: 0, g: 0, b: 0, alpha: 0 };
  const blend = (t: number, b: number) =>
    clamp((t * top.alpha + b * bottom.alpha * (1 - top.alpha)) / alpha, 0, 1);
  return {
    mode: "rgb",
    r: blend(top.r, bottom.r),
    g: blend(top.g, bottom.g),
    b: blend(top.b, bottom.b),
    alpha: clamp(alpha, 0, 1),
  };
}
