import {
  fromHex,
  harmony,
  toHex,
  toOklch,
  toSrgb,
  type HarmonyId,
  type Hex,
  type Rng,
} from "@/lib/color";
import { getMoodSpec, type PaletteMood } from "./moods";

export interface GeneratePaletteOptions {
  count?: number;
  mood?: PaletteMood;
  harmony?: HarmonyId | "auto";
  seed?: Hex | null;
  current?: readonly Hex[];
  locked?: readonly boolean[];
  rng?: Rng;
}

function lerp(min: number, max: number, t: number): number {
  return min + (max - min) * t;
}

function normalizeHue(h: number): number {
  const mod = h % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * Generates a palette of canonical sRGB hexes, preserving any locked slots.
 */
export function generatePalette({
  count = 5,
  mood = "any",
  harmony: harmonyMode = "auto",
  seed = null,
  current = [],
  locked = [],
  rng = Math.random,
}: GeneratePaletteOptions = {}): Hex[] {
  const size = Math.max(2, Math.min(10, Math.floor(count)));
  const spec = getMoodSpec(mood);

  // Determine base hue from first locked color, seed, or random.
  const firstLockedIndex = locked.findIndex((isLocked, i) => isLocked && current[i]);
  const anchorHex =
    (firstLockedIndex >= 0 ? current[firstLockedIndex] : undefined) ?? seed;

  let baseHue: number;
  if (anchorHex) {
    baseHue = toOklch(fromHex(anchorHex)).h ?? 220;
  } else if (spec.hRange) {
    baseHue = lerp(spec.hRange[0], spec.hRange[1], rng());
  } else {
    baseHue = rng() * 360;
  }

  // Build candidate hues from harmony if requested.
  let harmonyHues: number[] | null = null;
  if (harmonyMode !== "auto") {
    const baseColor = anchorHex
      ? fromHex(anchorHex)
      : toSrgb({
          mode: "oklch",
          l: lerp(spec.lRange[0], spec.lRange[1], 0.5),
          c: lerp(spec.cRange[0], spec.cRange[1], 0.5),
          h: baseHue,
          alpha: 1,
        });
    harmonyHues = harmony(baseColor, harmonyMode, "perceptual").colors.map(
      (c) => toOklch(c).h ?? baseHue,
    );
  }

  const result: Hex[] = [];
  for (let i = 0; i < size; i += 1) {
    const existing = current[i];
    if (locked[i] && existing) {
      result.push(existing);
      continue;
    }

    const t = size === 1 ? 0.5 : i / (size - 1);
    const l =
      mood === "monochrome"
        ? lerp(spec.lRange[0], spec.lRange[1], t)
        : lerp(spec.lRange[0], spec.lRange[1], rng());
    const c = lerp(spec.cRange[0], spec.cRange[1], rng());

    let h: number;
    if (mood === "monochrome") {
      h = baseHue;
    } else if (harmonyHues && harmonyHues.length > 0) {
      const targetHue = harmonyHues[i % harmonyHues.length] ?? baseHue;
      h = normalizeHue(targetHue + (rng() - 0.5) * 14);
    } else if (spec.hRange) {
      h = lerp(spec.hRange[0], spec.hRange[1], rng());
    } else {
      const goldenAngle = 137.508;
      h = normalizeHue(baseHue + i * goldenAngle + (rng() - 0.5) * 24);
    }

    const srgb = toSrgb({ mode: "oklch", l, c, h, alpha: 1 });
    result.push(toHex(srgb));
  }

  return result;
}
