import type { Color, Rgb } from "./types";

/** Shorthand for an opaque sRGB color from 8-bit channels. */
export function rgb8(r: number, g: number, b: number, alpha = 1): Rgb {
  return { mode: "rgb", r: r / 255, g: g / 255, b: b / 255, alpha };
}

/** A deterministic random source (mulberry32) for repeatable tests. */
export function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A spread of 8-bit colors covering the cube corners, greys and random picks. */
export function sampleColors(count = 200): Rgb[] {
  const colors: Rgb[] = [];
  for (const r of [0, 255]) for (const g of [0, 255]) for (const b of [0, 255]) colors.push(rgb8(r, g, b));
  for (const v of [1, 2, 17, 64, 128, 200, 254]) colors.push(rgb8(v, v, v));
  const rng = seededRng(42);
  while (colors.length < count) {
    colors.push(rgb8(Math.floor(rng() * 256), Math.floor(rng() * 256), Math.floor(rng() * 256)));
  }
  return colors;
}

export function channelsOf(color: Color): Record<string, number> {
  return color as unknown as Record<string, number>;
}
