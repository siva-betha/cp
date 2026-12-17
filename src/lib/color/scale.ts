import { toSrgb } from "./gamut";
import { toHex } from "./hex";
import { convert } from "./internal";
import type { Color, Hex } from "./types";

export const SCALE_STEPS = [
  50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950,
] as const;

export type ScaleStep = (typeof SCALE_STEPS)[number];

const TARGET_L: Record<ScaleStep, number> = {
  50: 0.97,
  100: 0.93,
  200: 0.87,
  300: 0.78,
  400: 0.68,
  500: 0.58,
  600: 0.49,
  700: 0.4,
  800: 0.32,
  900: 0.24,
  950: 0.16,
};

const CHROMA_FACTOR: Record<ScaleStep, number> = {
  50: 0.18,
  100: 0.32,
  200: 0.52,
  300: 0.75,
  400: 0.92,
  500: 1.0,
  600: 0.96,
  700: 0.86,
  800: 0.72,
  900: 0.56,
  950: 0.4,
};

export interface ScaleEntry {
  readonly step: ScaleStep;
  readonly hex: Hex;
}

/** Generates a 50-950 OKLCH scale from any seed color. */
export function generateOklchScale(color: Color): ScaleEntry[] {
  const base = convert(color, "oklch");
  const h = base.h ?? 240;
  const baseC = base.c ?? 0.12;

  return SCALE_STEPS.map((step) => {
    const l = TARGET_L[step];
    const c = baseC * CHROMA_FACTOR[step];
    const srgb = toSrgb({ mode: "oklch", l, c, h, alpha: 1 });
    return { step, hex: toHex(srgb) };
  });
}
