import { describe, expect, it } from "vitest";
import { isHex } from "@/lib/color";
import { extractPaletteKmeans, sampleRgbaPixels } from "./index";

describe("image extraction", () => {
  it("skips transparent pixels when sampling", () => {
    const rgba = new Uint8ClampedArray([
      255, 0, 0, 255, // opaque red
      0, 255, 0, 0, // transparent green
      0, 0, 255, 255, // opaque blue
    ]);
    const samples = sampleRgbaPixels(rgba, 100);
    expect(samples).toHaveLength(2);
  });

  it("extracts dominant colors with shares summing to 1", () => {
    const pixels: number[] = [];
    for (let i = 0; i < 60; i += 1) pixels.push(255, 0, 0, 255);
    for (let i = 0; i < 40; i += 1) pixels.push(0, 0, 255, 255);
    const samples = sampleRgbaPixels(new Uint8ClampedArray(pixels), 200);
    const result = extractPaletteKmeans(samples, 2, () => 0.25);

    expect(result).toHaveLength(2);
    for (const item of result) expect(isHex(item.hex)).toBe(true);
    const totalShare = result.reduce((acc, r) => acc + r.share, 0);
    expect(totalShare).toBeCloseTo(1, 5);
    expect(result[0]!.hex).toBe("#ff0000");
  });
});
