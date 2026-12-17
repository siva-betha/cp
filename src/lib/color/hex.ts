import { clamp } from "./internal";
import { toSrgb } from "./gamut";
import type { Color, Hex, Rgb, Rgb8 } from "./types";

const CANONICAL_HEX = /^#[0-9a-f]{6}$/;
const LOOSE_HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** True only for the canonical form: lowercase "#rrggbb". */
export function isHex(value: unknown): value is Hex {
  return typeof value === "string" && CANONICAL_HEX.test(value);
}

/**
 * Parses an opaque hex color written as "#rgb", "rgb", "#rrggbb" or "rrggbb"
 * in any letter case, and returns the canonical form. Anything else is null.
 */
export function parseHex(input: string): Hex | null {
  const match = LOOSE_HEX.exec(input.trim());
  if (!match) return null;
  // The pattern guarantees one capture group of 3 or 6 hex digits.
  let digits = (match[1] as string).toLowerCase();
  if (digits.length === 3) {
    digits = digits.replace(/./g, (digit) => digit + digit);
  }
  return `#${digits}`;
}

function byte(value: number): number {
  return Math.round(clamp(value, 0, 1) * 255);
}

function pair(value: number): string {
  return value.toString(16).padStart(2, "0");
}

/** 8-bit sRGB channels of a color, gamut mapped first. Alpha is ignored. */
export function toRgb8(color: Color): Rgb8 {
  const rgb = toSrgb(color);
  return { r: byte(rgb.r), g: byte(rgb.g), b: byte(rgb.b) };
}

export function fromRgb8(rgb8: Rgb8, alpha = 1): Rgb {
  return {
    mode: "rgb",
    r: clamp(Math.round(rgb8.r), 0, 255) / 255,
    g: clamp(Math.round(rgb8.g), 0, 255) / 255,
    b: clamp(Math.round(rgb8.b), 0, 255) / 255,
    alpha: clamp(alpha, 0, 1),
  };
}

export function rgb8ToHex(rgb8: Rgb8): Hex {
  const r = clamp(Math.round(rgb8.r), 0, 255);
  const g = clamp(Math.round(rgb8.g), 0, 255);
  const b = clamp(Math.round(rgb8.b), 0, 255);
  return `#${pair(r)}${pair(g)}${pair(b)}`;
}

export function hexToRgb8(hex: Hex): Rgb8 {
  const value = Number.parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

/** The opaque sRGB color a canonical hex stands for. */
export function fromHex(hex: Hex): Rgb {
  return fromRgb8(hexToRgb8(hex));
}

/** Canonical six-digit hex of a color, gamut mapped. Alpha is dropped. */
export function toHex(color: Color): Hex {
  return rgb8ToHex(toRgb8(color));
}

/** Eight-digit hex "#rrggbbaa", always including the alpha byte. */
export function toHexAlpha(color: Color): string {
  return `${toHex(color)}${pair(byte(color.alpha))}`;
}

/** Six digits for an opaque color, eight when it has transparency. */
export function formatHex(color: Color): string {
  return byte(color.alpha) === 255 ? toHex(color) : toHexAlpha(color);
}
