import { fromCmyk, rgbToCmyk } from "./convert";
import { toSrgb } from "./gamut";
import { formatHex, toHex } from "./hex";
import { clamp, convert, normalizeHue } from "./internal";
import type { Cmyk, Color, ColorSpace, FormatId } from "./types";

export interface ChannelSpec {
  /** Channel key inside the format, for example "r" or "h". */
  readonly key: string;
  /** Short label for the input. */
  readonly label: string;
  /** Full name for assistive technology. */
  readonly name: string;
  /** Range in display units. */
  readonly min: number;
  readonly max: number;
  /** Arrow key step in display units. */
  readonly step: number;
  /**
   * Decimals shown and kept. Chosen so that a copied value pastes back as the
   * same 8-bit color: the perceptual spaces need one more digit than is usual.
   */
  readonly decimals: number;
  readonly unit: "" | "%" | "°";
  /** Hue channels wrap around instead of clamping. */
  readonly wraps: boolean;
  /** Multiplier from the stored channel value to the display value. */
  readonly scale: number;
}

export interface FormatSpec {
  readonly id: FormatId;
  readonly label: string;
  /** The space this format edits in. Hex and CMYK edit sRGB. */
  readonly space: ColorSpace;
  /** Empty for hex, which is edited as text. */
  readonly channels: readonly ChannelSpec[];
  /** Whether the copied string is valid CSS. */
  readonly css: boolean;
  /** CMYK is a formula conversion without a color profile. */
  readonly approximate: boolean;
  /** These formats can only describe sRGB colors, so values are gamut mapped. */
  readonly srgbOnly: boolean;
}

function channel(
  key: string,
  label: string,
  name: string,
  min: number,
  max: number,
  options: Partial<Pick<ChannelSpec, "step" | "decimals" | "unit" | "wraps" | "scale">> = {},
): ChannelSpec {
  return {
    key,
    label,
    name,
    min,
    max,
    step: options.step ?? 1,
    decimals: options.decimals ?? 0,
    unit: options.unit ?? "",
    wraps: options.wraps ?? false,
    scale: options.scale ?? 1,
  };
}

const hue = (decimals: number) =>
  channel("h", "H", "Hue", 0, 360, { decimals, unit: "°", wraps: true });

const percent = (key: string, label: string, name: string, decimals = 1) =>
  channel(key, label, name, 0, 100, { decimals, unit: "%", scale: 100 });

export const FORMATS: readonly FormatSpec[] = [
  {
    id: "hex",
    label: "HEX",
    space: "rgb",
    channels: [],
    css: true,
    approximate: false,
    srgbOnly: true,
  },
  {
    id: "rgb",
    label: "RGB",
    space: "rgb",
    channels: [
      channel("r", "R", "Red", 0, 255, { scale: 255 }),
      channel("g", "G", "Green", 0, 255, { scale: 255 }),
      channel("b", "B", "Blue", 0, 255, { scale: 255 }),
    ],
    css: true,
    approximate: false,
    srgbOnly: true,
  },
  {
    id: "hsl",
    label: "HSL",
    space: "hsl",
    channels: [
      hue(1),
      percent("s", "S", "Saturation"),
      percent("l", "L", "Lightness"),
    ],
    css: true,
    approximate: false,
    srgbOnly: true,
  },
  {
    id: "hsv",
    label: "HSV",
    space: "hsv",
    channels: [
      hue(1),
      percent("s", "S", "Saturation"),
      percent("v", "V", "Value"),
    ],
    css: false,
    approximate: false,
    srgbOnly: true,
  },
  {
    id: "hwb",
    label: "HWB",
    space: "hwb",
    channels: [
      hue(1),
      percent("w", "W", "Whiteness"),
      percent("b", "B", "Blackness"),
    ],
    css: true,
    approximate: false,
    srgbOnly: true,
  },
  {
    id: "lab",
    label: "LAB",
    space: "lab",
    channels: [
      channel("l", "L", "Lightness", 0, 100, { decimals: 3 }),
      channel("a", "A", "Green to red", -125, 125, { decimals: 3 }),
      channel("b", "B", "Blue to yellow", -125, 125, { decimals: 3 }),
    ],
    css: true,
    approximate: false,
    srgbOnly: false,
  },
  {
    id: "lch",
    label: "LCH",
    space: "lch",
    channels: [
      channel("l", "L", "Lightness", 0, 100, { decimals: 3 }),
      channel("c", "C", "Chroma", 0, 150, { decimals: 3 }),
      hue(3),
    ],
    css: true,
    approximate: false,
    srgbOnly: false,
  },
  {
    id: "oklab",
    label: "OKLAB",
    space: "oklab",
    channels: [
      channel("l", "L", "Lightness", 0, 1, { decimals: 5, step: 0.01 }),
      channel("a", "A", "Green to red", -0.4, 0.4, { decimals: 5, step: 0.01 }),
      channel("b", "B", "Blue to yellow", -0.4, 0.4, { decimals: 5, step: 0.01 }),
    ],
    css: true,
    approximate: false,
    srgbOnly: false,
  },
  {
    id: "oklch",
    label: "OKLCH",
    space: "oklch",
    channels: [
      channel("l", "L", "Lightness", 0, 1, { decimals: 5, step: 0.01 }),
      channel("c", "C", "Chroma", 0, 0.4, { decimals: 5, step: 0.01 }),
      hue(3),
    ],
    css: true,
    approximate: false,
    srgbOnly: false,
  },
  {
    id: "cmyk",
    label: "CMYK",
    space: "rgb",
    channels: [
      percent("c", "C", "Cyan", 0),
      percent("m", "M", "Magenta", 0),
      percent("y", "Y", "Yellow", 0),
      percent("k", "K", "Black", 0),
    ],
    css: false,
    approximate: true,
    srgbOnly: true,
  },
];

const FORMAT_BY_ID = new Map(FORMATS.map((format) => [format.id, format]));

export function getFormat(id: FormatId): FormatSpec {
  const format = FORMAT_BY_ID.get(id);
  // FORMATS lists every FormatId, so the lookup cannot miss.
  if (!format) throw new Error(`Unknown color format: ${id}`);
  return format;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  // `+ 0` avoids a negative zero after rounding small negatives.
  return Math.round(value * factor) / factor + 0;
}

function toDisplay(value: number, spec: ChannelSpec): number {
  const scaled = value * spec.scale;
  if (spec.wraps) {
    const rounded = roundTo(normalizeHue(scaled), spec.decimals);
    return rounded >= spec.max ? spec.min : rounded;
  }
  return roundTo(clamp(scaled, spec.min, spec.max), spec.decimals);
}

/** The color expressed in the format's own space, gamut mapped if needed. */
function inFormatSpace(color: Color, format: FormatSpec): Color {
  // A color already in this space is shown as is, so that for example an HSL
  // hue is kept while saturation is zero.
  if (color.mode === format.space) return color;
  return convert(format.srgbOnly ? toSrgb(color) : color, format.space);
}

/** Naive device CMYK of a color (approximate, no color profile). */
export function toCmyk(color: Color): Cmyk {
  return rgbToCmyk(toSrgb(color));
}

/**
 * Channel values of a color in a format, in display units and rounded to the
 * format's precision: RGB 0 to 255, percentages 0 to 100, hue in degrees.
 * Hex has no channels and returns an empty list.
 */
export function getChannels(color: Color, id: FormatId): number[] {
  const format = getFormat(id);
  if (format.channels.length === 0) return [];
  const source: Record<string, number> =
    id === "cmyk"
      ? { ...toCmyk(color) }
      : (inFormatSpace(color, format) as unknown as Record<string, number>);
  return format.channels.map((spec) => toDisplay(source[spec.key] ?? 0, spec));
}

/**
 * Builds a color from display-unit channel values, in the format's own space
 * so that editing one channel never disturbs the others. Values are clamped
 * to the channel range; hue wraps. Missing or non-finite values count as the
 * channel minimum.
 */
export function fromChannels(
  id: Exclude<FormatId, "hex">,
  values: readonly number[],
  alpha = 1,
): Color {
  const format = getFormat(id);
  const stored: Record<string, number> = {};
  format.channels.forEach((spec, index) => {
    const raw = values[index];
    const value = typeof raw === "number" && Number.isFinite(raw) ? raw : spec.min;
    const display = spec.wraps
      ? normalizeHue(value)
      : clamp(value, spec.min, spec.max);
    stored[spec.key] = display / spec.scale;
  });
  const safeAlpha = Number.isFinite(alpha) ? clamp(alpha, 0, 1) : 1;
  if (id === "cmyk") {
    return fromCmyk(stored as unknown as Cmyk, safeAlpha);
  }
  // `stored` has exactly the channel keys of `format.space`.
  return { mode: format.space, ...stored, alpha: safeAlpha } as unknown as Color;
}

function formatNumber(value: number, decimals: number): string {
  return String(roundTo(value, decimals));
}

/** Alpha with up to three decimals, enough to round-trip every 8-bit value. */
export function formatAlpha(alpha: number): string {
  return formatNumber(clamp(alpha, 0, 1), 3);
}

export interface FormatOptions {
  /** Include the alpha when the color is not opaque. Default true. */
  readonly alpha?: boolean;
}

/**
 * The color as a string in the given format, using modern space-separated CSS
 * syntax: "#ff6b35", "rgb(255 107 53)", "hsl(16.2 100% 60.4%)",
 * "oklch(0.70523 0.19032 42.943)". Transparency is appended as " / 0.5". HSV and
 * CMYK are not CSS but follow the same shape.
 */
export function formatColor(
  color: Color,
  id: FormatId,
  options: FormatOptions = {},
): string {
  const withAlpha = (options.alpha ?? true) && Math.round(color.alpha * 255) < 255;
  if (id === "hex") return withAlpha ? formatHex(color) : toHex(color);
  const format = getFormat(id);
  const values = getChannels(color, id);
  const parts = format.channels.map((spec, index) => {
    const text = formatNumber(values[index] ?? 0, spec.decimals);
    return spec.unit === "%" ? `${text}%` : text;
  });
  const suffix = withAlpha ? ` / ${formatAlpha(color.alpha)}` : "";
  return `${id}(${parts.join(" ")}${suffix})`;
}
