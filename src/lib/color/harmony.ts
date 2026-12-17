import { isAchromatic } from "./convert";
import { toSrgb } from "./gamut";
import { clamp, convert, normalizeHue } from "./internal";
import type { Color, Rgb } from "./types";

export type HarmonyId =
  | "complementary"
  | "analogous"
  | "triadic"
  | "tetradic"
  | "split-complementary"
  | "monochromatic";

/**
 * Which hue wheel to rotate on. "perceptual" rotates OKLCH hue and keeps
 * perceived lightness and colorfulness steady. "classic" rotates HSL hue, the
 * wheel most design tools have used, where red sits opposite cyan.
 */
export type HarmonyWheel = "perceptual" | "classic";

export interface HarmonySpec {
  readonly id: HarmonyId;
  readonly label: string;
  readonly description: string;
  /** Hue rotations in degrees. 0 is the base color. Empty for monochromatic. */
  readonly offsets: readonly number[];
}

export const HARMONIES: readonly HarmonySpec[] = [
  {
    id: "complementary",
    label: "Complementary",
    description: "The color directly opposite on the wheel. Strong contrast.",
    offsets: [0, 180],
  },
  {
    id: "analogous",
    label: "Analogous",
    description: "Neighbors on the wheel. Calm and cohesive.",
    offsets: [-30, 0, 30],
  },
  {
    id: "triadic",
    label: "Triadic",
    description: "Three colors evenly spaced around the wheel. Balanced and lively.",
    offsets: [0, 120, 240],
  },
  {
    id: "tetradic",
    label: "Tetradic",
    description: "Two complementary pairs. Rich, best with one color dominant.",
    offsets: [0, 60, 180, 240],
  },
  {
    id: "split-complementary",
    label: "Split complementary",
    description: "The two neighbors of the opposite color. Contrast with less tension.",
    offsets: [0, 150, 210],
  },
  {
    id: "monochromatic",
    label: "Monochromatic",
    description: "One hue at several lightness levels.",
    offsets: [],
  },
];

export interface HarmonyResult {
  readonly id: HarmonyId;
  /** The harmony's colors, gamut mapped to sRGB. */
  readonly colors: readonly Rgb[];
  /** Position of the base color within `colors`. */
  readonly baseIndex: number;
  /** A grey has no hue to rotate, so hue-based harmonies repeat it. */
  readonly achromatic: boolean;
}

const MONOCHROME_COUNT = 5;

/** Evenly spaced lightness values around `base`, with `base` itself included. */
function lightnessRamp(base: number, min: number, max: number, spread: number): number[] {
  let low = Math.max(min, base - spread);
  let high = Math.min(max, base + spread);
  // Near either end there is no room on one side; widen the other side so the
  // ramp still spans a useful range.
  if (high - low < spread) {
    if (low === min) high = Math.min(max, low + spread);
    else low = Math.max(min, high - spread);
  }
  const values = Array.from(
    { length: MONOCHROME_COUNT },
    (_, index) => low + ((high - low) * index) / (MONOCHROME_COUNT - 1),
  );
  let nearest = 0;
  values.forEach((value, index) => {
    // `values[nearest]` exists: nearest is always a visited index.
    if (Math.abs(value - base) < Math.abs((values[nearest] as number) - base)) {
      nearest = index;
    }
  });
  values[nearest] = base;
  return values;
}

function monochromatic(color: Color, wheel: HarmonyWheel): { colors: Rgb[]; baseIndex: number } {
  const base = toSrgb(color);
  if (wheel === "classic") {
    const hsl = convert(base, "hsl");
    const ramp = lightnessRamp(hsl.l, 0.12, 0.92, 0.5);
    return {
      colors: ramp.map((l) => (l === hsl.l ? base : toSrgb({ ...hsl, l }))),
      baseIndex: ramp.indexOf(hsl.l),
    };
  }
  const oklch = convert(color, "oklch");
  const ramp = lightnessRamp(clamp(oklch.l, 0, 1), 0.2, 0.96, 0.5);
  return {
    colors: ramp.map((l) => (l === oklch.l ? base : toSrgb({ ...oklch, l }))),
    baseIndex: ramp.indexOf(oklch.l),
  };
}

function rotate(color: Color, degrees: number, wheel: HarmonyWheel): Rgb {
  if (degrees === 0) return toSrgb(color);
  if (wheel === "classic") {
    const hsl = convert(toSrgb(color), "hsl");
    return toSrgb({ ...hsl, h: normalizeHue(hsl.h + degrees) });
  }
  const oklch = convert(color, "oklch");
  return toSrgb({ ...oklch, h: normalizeHue(oklch.h + degrees) });
}

/** Builds one harmony from a base color. */
export function harmony(
  color: Color,
  id: HarmonyId,
  wheel: HarmonyWheel = "perceptual",
): HarmonyResult {
  const achromatic = isAchromatic(color);
  if (id === "monochromatic") {
    // A lightness ramp works for greys too, so it is never flagged.
    return { id, ...monochromatic(color, wheel), achromatic: false };
  }
  const spec = HARMONIES.find((entry) => entry.id === id);
  if (!spec) throw new Error(`Unknown harmony: ${id}`);
  return {
    id,
    colors: spec.offsets.map((offset) => rotate(color, offset, wheel)),
    baseIndex: spec.offsets.indexOf(0),
    achromatic,
  };
}

/** Every harmony of a color, in the order of HARMONIES. */
export function allHarmonies(color: Color, wheel: HarmonyWheel = "perceptual"): HarmonyResult[] {
  return HARMONIES.map((spec) => harmony(color, spec.id, wheel));
}
