import { formatAlpha } from "./format";
import { formatHex } from "./hex";
import { CHANNEL_KEYS } from "./internal";
import type { Color, ColorSpace } from "./types";

/** CSS color() identifiers of the RGB and XYZ spaces. */
const COLOR_FUNCTION_SPACE: Partial<Record<ColorSpace, string>> = {
  lrgb: "srgb-linear",
  p3: "display-p3",
  rec2020: "rec2020",
  a98: "a98-rgb",
  prophoto: "prophoto-rgb",
  xyz50: "xyz-d50",
  xyz65: "xyz-d65",
};

function number(value: number): string {
  return String(Math.round(value * 1e5) / 1e5 + 0);
}

/**
 * A CSS color string that renders this color as faithfully as the display
 * allows. sRGB-bound spaces become hex. Wide-gamut spaces keep their own CSS
 * syntax, so a P3 display shows the true color and other displays let the
 * browser map it into range.
 */
export function toCss(color: Color): string {
  const mode = color.mode;
  if (mode === "rgb" || mode === "hsl" || mode === "hsv" || mode === "hwb") {
    return formatHex(color);
  }
  const channels = color as unknown as Record<string, number>;
  const values = CHANNEL_KEYS[mode].map((key) => number(channels[key] ?? 0));
  const alpha =
    Math.round(color.alpha * 255) < 255 ? ` / ${formatAlpha(color.alpha)}` : "";
  const space = COLOR_FUNCTION_SPACE[mode];
  return space
    ? `color(${space} ${values.join(" ")}${alpha})`
    : `${mode}(${values.join(" ")}${alpha})`;
}
