import type { Rgb, Rng } from "./types";

/**
 * A uniformly random opaque 8-bit sRGB color. The random source is passed in
 * so the function stays pure and tests can be deterministic.
 */
export function randomColor(rng: Rng): Rgb {
  const channel = () => Math.min(255, Math.floor(rng() * 256)) / 255;
  return { mode: "rgb", r: channel(), g: channel(), b: channel(), alpha: 1 };
}
