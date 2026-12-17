import { interpolateWithPremultipliedAlpha } from "culori";
import { clamp, convert, fromCulori, toCuloriForMixing } from "./internal";
import type { Color } from "./types";

export type MixSpace = "oklab" | "oklch" | "rgb" | "lrgb" | "lab" | "lch" | "hsl";

/**
 * Blends two colors. `t` runs from 0 (all `a`) to 1 (all `b`). The blend
 * happens in `space` (OKLAB by default, which keeps mixes from going muddy)
 * with premultiplied alpha, the way CSS gradients and color-mix() work. In
 * the polar spaces a grey takes the other color's hue instead of dragging the
 * blend through an arbitrary one.
 */
export function mix(a: Color, b: Color, t: number, space: MixSpace = "oklab"): Color {
  const amount = Number.isFinite(t) ? clamp(t, 0, 1) : 0;
  const blend = interpolateWithPremultipliedAlpha(
    [toCuloriForMixing(convert(a, space)), toCuloriForMixing(convert(b, space))],
    space,
  );
  return fromCulori(blend(amount));
}
