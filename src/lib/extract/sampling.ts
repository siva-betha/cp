import { fromRgb8, toOklab, type Oklab } from "@/lib/color";

/**
 * Samples up to `maxSamples` opaque pixels from an RGBA buffer, returning
 * OKLAB coordinates for clustering.
 */
export function sampleRgbaPixels(
  rgba: Uint8ClampedArray,
  maxSamples = 4000,
): Oklab[] {
  const totalPixels = Math.floor(rgba.length / 4);
  if (totalPixels === 0) return [];
  const stride = Math.max(1, Math.floor(totalPixels / maxSamples));
  const samples: Oklab[] = [];

  for (let i = 0; i < totalPixels; i += stride) {
    const offset = i * 4;
    const a = rgba[offset + 3] ?? 0;
    if (a < 128) continue;
    const r = rgba[offset] ?? 0;
    const g = rgba[offset + 1] ?? 0;
    const b = rgba[offset + 2] ?? 0;
    samples.push(toOklab(fromRgb8({ r, g, b }, 1)));
  }

  return samples;
}
