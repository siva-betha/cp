import { toHex, toHexAlpha } from "./hex";
import { CHANNEL_KEYS, clamp, isColorSpace, normalizeHue } from "./internal";
import { parseColor } from "./parse";
import type { Color } from "./types";

const MAX_PARAM_LENGTH = 120;
const HEX_DIGITS = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
/** Channel magnitudes beyond this are not colors anyone means. */
const MAX_CHANNEL = 1e4;

function number(value: number): string {
  return String(Math.round(value * 1e5) / 1e5 + 0);
}

/**
 * Compact, URL-safe text for a color, for query strings such as "?c=ff6b35".
 *
 * Colors in the sRGB-bound spaces (rgb, hsl, hsv, hwb) become hex digits
 * without "#": six, or eight when there is transparency. That rounds to 8
 * bits, which is what a shared sRGB color means anyway. Colors in the
 * perceptual and wide-gamut spaces keep full precision as
 * "mode_c1_c2_c3" (plus "_alpha" when not opaque), for example
 * "oklch_0.7_0.19_43", so a color outside sRGB survives the round trip.
 */
export function encodeColorParam(color: Color): string {
  const opaque = Math.round(color.alpha * 255) >= 255;
  switch (color.mode) {
    case "rgb":
    case "hsl":
    case "hsv":
    case "hwb":
      return (opaque ? toHex(color) : toHexAlpha(color)).slice(1);
    default: {
      const channels = color as unknown as Record<string, number>;
      const parts = CHANNEL_KEYS[color.mode].map((key) => number(channels[key] ?? 0));
      if (!opaque) parts.push(number(color.alpha));
      return `${color.mode}_${parts.join("_")}`;
    }
  }
}

function decodeTuple(value: string): Color | null {
  const [mode, ...rest] = value.split("_");
  if (mode === undefined || !isColorSpace(mode)) return null;
  if (rest.length !== 3 && rest.length !== 4) return null;
  const numbers = rest.map((part) => (part === "" ? Number.NaN : Number(part)));
  if (numbers.some((n) => !Number.isFinite(n) || Math.abs(n) > MAX_CHANNEL)) return null;
  const result: Record<string, number | string> = { mode };
  CHANNEL_KEYS[mode].forEach((key, index) => {
    // `numbers` has at least three finite entries (checked above).
    const channel = numbers[index] as number;
    result[key] = key === "h" ? normalizeHue(channel) : channel + 0;
  });
  result.alpha = numbers.length === 4 ? clamp(numbers[3] as number, 0, 1) : 1;
  // Built with exactly the channel keys of `mode`.
  return result as unknown as Color;
}

/**
 * Reads a color from a query-string value. Accepts what encodeColorParam
 * writes, hex with or without "#", and as a convenience any CSS color string
 * ("red", "rgb(255 0 0)"). Returns null when the value is not a color.
 */
export function decodeColorParam(value: string): Color | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (text.length === 0 || text.length > MAX_PARAM_LENGTH) return null;
  const hex = HEX_DIGITS.exec(text);
  if (hex) return parseColor(`#${hex[1]}`);
  if (text.includes("_")) {
    const tuple = decodeTuple(text.toLowerCase());
    if (tuple) return tuple;
  }
  return parseColor(text);
}
