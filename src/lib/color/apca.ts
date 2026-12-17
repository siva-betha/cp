import { APCAcontrast, sRGBtoY } from "apca-w3";
import { toRgb8 } from "./hex";
import type { Color } from "./types";

/**
 * Computes APCA Lc contrast (WCAG 3 working draft, unmodified `apca-w3`).
 * Positive Lc = dark text on light background; negative = light text on dark.
 */
export function apcaContrast(foreground: Color, background: Color): number {
  const fg = toRgb8(foreground);
  const bg = toRgb8(background);
  const fgY = sRGBtoY([fg.r, fg.g, fg.b]);
  const bgY = sRGBtoY([bg.r, bg.g, bg.b]);
  return Number(APCAcontrast(fgY, bgY));
}
