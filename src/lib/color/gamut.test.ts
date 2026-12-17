import { describe, expect, it } from "vitest";
import { convert } from "./internal";
import { isInGamut, toP3Gamut, toSrgb } from "./gamut";
import { parseColor } from "./parse";
import { rgb8, sampleColors } from "./test-helpers";
import type { Color } from "./types";

function parsed(input: string): Color {
  const color = parseColor(input);
  if (!color) throw new Error(`Test input did not parse: ${input}`);
  return color;
}

const vividGreen = parsed("oklch(0.7 0.4 150)");
const p3Red = parsed("color(display-p3 1 0 0)");

describe("isInGamut", () => {
  it("accepts every 8-bit sRGB color in every gamut", () => {
    for (const color of sampleColors(100)) {
      expect(isInGamut(color)).toBe(true);
      expect(isInGamut(color, "p3")).toBe(true);
      expect(isInGamut(color, "rec2020")).toBe(true);
    }
  });

  it("stays true after a trip through another space", () => {
    for (const color of sampleColors(100)) {
      expect(isInGamut(convert(color, "oklch"))).toBe(true);
      expect(isInGamut(convert(color, "lab"))).toBe(true);
    }
  });

  it("orders the gamuts sRGB, P3, Rec. 2020", () => {
    expect(isInGamut(p3Red, "srgb")).toBe(false);
    expect(isInGamut(p3Red, "p3")).toBe(true);
    // P3 red itself sits a hair outside Rec. 2020, so green shows containment.
    expect(isInGamut(parsed("color(display-p3 0 1 0)"), "rec2020")).toBe(true);
    expect(isInGamut(vividGreen, "srgb")).toBe(false);
    expect(isInGamut(vividGreen, "p3")).toBe(false);
  });

  it("treats a boundary color written with rounded numbers as in gamut", () => {
    expect(isInGamut(parsed("oklch(0.628 0.2577 29.23)"))).toBe(true);
    expect(isInGamut(parsed("oklch(1 0 0)"))).toBe(true);
  });
});

describe("toSrgb", () => {
  it("leaves in-gamut colors alone", () => {
    const color = rgb8(12, 200, 99, 0.5);
    expect(toSrgb(color)).toEqual(color);
  });

  it("always returns channels inside 0..1", () => {
    for (const input of ["oklch(0.7 0.4 150)", "color(display-p3 1 0 0)", "lab(50 120 -120)", "oklch(0.2 0.4 30)", "color(rec2020 0 1 0)", "oklch(1.4 0.1 20)", "oklch(-0.2 0.1 20)"]) {
      const mapped = toSrgb(parsed(input));
      for (const value of [mapped.r, mapped.g, mapped.b]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it("keeps lightness and hue and gives up chroma, rather than clipping channels", () => {
    const before = convert(vividGreen, "oklch");
    const after = convert(toSrgb(vividGreen), "oklch");
    expect(after.l).toBeCloseTo(before.l, 1);
    expect(Math.abs(after.h - before.h)).toBeLessThan(4);
    expect(after.c).toBeLessThan(before.c);
    // Naive clipping of this color would give pure (0, 214, 0); mapping keeps
    // some blue so the hue stays put.
    expect(toSrgb(vividGreen).b).toBeGreaterThan(0.1);
  });

  it("preserves alpha", () => {
    expect(toSrgb({ ...vividGreen, alpha: 0.25 }).alpha).toBe(0.25);
  });

  it("maps impossible lightness to white and black", () => {
    const white = toSrgb(parsed("oklch(1.5 0.1 20)"));
    const black = toSrgb(parsed("oklch(-0.5 0.1 20)"));
    expect([white.r, white.g, white.b]).toEqual([1, 1, 1]);
    expect([black.r, black.g, black.b]).toEqual([0, 0, 0]);
  });
});

describe("toP3Gamut", () => {
  it("keeps a P3 color and maps what P3 cannot show", () => {
    expect(toP3Gamut(p3Red)).toMatchObject({ mode: "p3", r: 1, g: 0, b: 0 });
    const mapped = toP3Gamut(vividGreen);
    for (const value of [mapped.r, mapped.g, mapped.b]) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});
