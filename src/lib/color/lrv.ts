import { relativeLuminance } from "./contrast";
import type { Color } from "./types";

/**
 * Estimates Light Reflectance Value (0-100) from CIE relative luminance (Y).
 * Real paint LRV is measured physically, so this is an estimate.
 */
export function estimateLrv(color: Color): number {
  return Math.round(relativeLuminance(color) * 1000) / 10;
}
