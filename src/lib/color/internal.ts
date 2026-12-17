/**
 * Bridge between this app's Color objects and culori.
 * Only files in src/lib/color may import culori.
 */
import { converter, type Color as CuloriColor } from "culori";
import type { Color, ColorIn, ColorSpace } from "./types";

/** Channel keys of every supported space, in their conventional order. */
export const CHANNEL_KEYS = {
  rgb: ["r", "g", "b"],
  lrgb: ["r", "g", "b"],
  p3: ["r", "g", "b"],
  rec2020: ["r", "g", "b"],
  a98: ["r", "g", "b"],
  prophoto: ["r", "g", "b"],
  hsl: ["h", "s", "l"],
  hsv: ["h", "s", "v"],
  hwb: ["h", "w", "b"],
  lab: ["l", "a", "b"],
  lch: ["l", "c", "h"],
  oklab: ["l", "a", "b"],
  oklch: ["l", "c", "h"],
  xyz50: ["x", "y", "z"],
  xyz65: ["x", "y", "z"],
} as const satisfies Record<ColorSpace, readonly [string, string, string]>;

const SPACES = new Set<string>(Object.keys(CHANNEL_KEYS));

export function isColorSpace(mode: string): mode is ColorSpace {
  return SPACES.has(mode);
}

/** Below these chroma or saturation values a hue carries no information. */
const ACHROMATIC_EPSILON: Partial<Record<ColorSpace, number>> = {
  hsl: 1e-6,
  hsv: 1e-6,
  lch: 5e-3,
  oklch: 5e-5,
};

export function normalizeHue(hue: number): number {
  if (!Number.isFinite(hue)) return 0;
  const wrapped = hue % 360;
  // `+ 0` turns -0 into 0.
  return (wrapped < 0 ? wrapped + 360 : wrapped) + 0;
}

function finite(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value + 0 : 0;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

type Channels = Record<string, number | undefined>;

/**
 * True when the color's hue is powerless in its own space: no saturation or
 * chroma, or, for hwb, whiteness and blackness that leave no room for color.
 */
export function hasPowerlessHue(color: Color): boolean {
  switch (color.mode) {
    case "hsl":
      return color.s <= 1e-6 || color.l <= 1e-6 || color.l >= 1 - 1e-6;
    case "hsv":
      return color.s <= 1e-6 || color.v <= 1e-6;
    case "hwb":
      return color.w + color.b >= 1 - 1e-6;
    case "lch":
      return color.c <= 5e-3;
    case "oklch":
      return color.c <= 5e-5;
    default:
      return false;
  }
}

/** Converts a culori color into a normalized Color of the same space. */
export function fromCulori(source: CuloriColor): Color {
  const mode: string = source.mode;
  if (!isColorSpace(mode)) {
    // culori can parse a few spaces this app does not model (okhsl, luv...).
    // Carry those as sRGB so nothing downstream sees an unknown mode.
    return fromCulori(converter("rgb")(source));
  }
  const raw = source as unknown as Channels;
  const result: Record<string, number | string> = { mode };
  for (const key of CHANNEL_KEYS[mode]) {
    const value = finite(raw[key]);
    result[key] = key === "h" ? normalizeHue(value) : value;
  }
  const epsilon = ACHROMATIC_EPSILON[mode];
  if (epsilon !== undefined) {
    const chroma = mode === "hsl" || mode === "hsv" ? result.s : result.c;
    if (typeof chroma === "number" && chroma <= epsilon) result.h = 0;
  }
  result.alpha =
    raw.alpha === undefined ? 1 : clamp(finite(raw.alpha), 0, 1);
  // The object was built channel by channel for `mode`, so it has exactly the
  // shape of that member of the Color union.
  return result as unknown as Color;
}

/** Our Color objects are structurally valid culori colors. */
export function toCulori(color: Color): CuloriColor {
  return color as unknown as CuloriColor;
}

/**
 * Like toCulori, but drops a powerless hue so that culori's interpolation
 * treats it as "missing" and takes the hue from the other color instead of
 * sweeping through hue 0.
 */
export function toCuloriForMixing(color: Color): CuloriColor {
  if (!hasPowerlessHue(color)) return toCulori(color);
  const copy: Record<string, unknown> = { ...color };
  delete copy.h;
  return copy as unknown as CuloriColor;
}

const converters = new Map<ColorSpace, (color: CuloriColor) => CuloriColor>();

function converterFor(mode: ColorSpace) {
  let convert = converters.get(mode);
  if (!convert) {
    convert = converter(mode) as (color: CuloriColor) => CuloriColor;
    converters.set(mode, convert);
  }
  return convert;
}

/** Converts between any two supported spaces. Alpha is preserved. */
export function convert<M extends ColorSpace>(
  color: Color,
  mode: M,
): ColorIn<M> {
  if (color.mode === mode) return color as ColorIn<M>;
  return fromCulori(converterFor(mode)(toCulori(color))) as ColorIn<M>;
}
