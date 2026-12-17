import { describe, expect, it } from "vitest";
import {
  convert,
  fromCmyk,
  isAchromatic,
  rgbToCmyk,
  toHsl,
  toHsv,
  toHwb,
  toLab,
  toLch,
  toOklab,
  toOklch,
  toRgb,
  withAlpha,
} from "./convert";
import { toHex } from "./hex";
import { parseColor } from "./parse";
import { channelsOf, rgb8, sampleColors } from "./test-helpers";
import type { ColorSpace } from "./types";

const red = rgb8(255, 0, 0);
const green = rgb8(0, 255, 0);
const blue = rgb8(0, 0, 255);

describe("conversions against published reference values", () => {
  it("converts the sRGB primaries to OKLCH (Björn Ottosson's OKLab)", () => {
    expect(toOklch(red).l).toBeCloseTo(0.62796, 4);
    expect(toOklch(red).c).toBeCloseTo(0.25768, 4);
    expect(toOklch(red).h).toBeCloseTo(29.234, 2);
    expect(toOklch(green).l).toBeCloseTo(0.86644, 4);
    expect(toOklch(green).c).toBeCloseTo(0.29483, 4);
    expect(toOklch(green).h).toBeCloseTo(142.495, 2);
    expect(toOklch(blue).l).toBeCloseTo(0.45201, 4);
    expect(toOklch(blue).c).toBeCloseTo(0.31321, 4);
    expect(toOklch(blue).h).toBeCloseTo(264.052, 2);
  });

  it("converts red to OKLAB", () => {
    const lab = toOklab(red);
    expect(lab.l).toBeCloseTo(0.62796, 4);
    expect(lab.a).toBeCloseTo(0.22486, 4);
    expect(lab.b).toBeCloseTo(0.12585, 4);
  });

  it("converts the primaries to CIE Lab with a D50 white point, as CSS lab() uses", () => {
    // Published tables disagree in the second decimal of a and b depending on
    // the chromatic adaptation matrix, so those are checked to one decimal.
    expect(toLab(red).l).toBeCloseTo(54.2905, 2);
    expect(toLab(red).a).toBeCloseTo(80.8049, 1);
    expect(toLab(red).b).toBeCloseTo(69.891, 1);
    expect(toLab(green).l).toBeCloseTo(87.8185, 2);
    expect(toLab(green).a).toBeCloseTo(-79.2873, 1);
    expect(toLab(green).b).toBeCloseTo(80.9902, 1);
    expect(toLab(blue).l).toBeCloseTo(29.5683, 2);
    expect(toLab(blue).a).toBeCloseTo(68.2987, 1);
    expect(toLab(blue).b).toBeCloseTo(-112.0294, 1);
  });

  it("converts red to CIE LCH", () => {
    expect(toLch(red).c).toBeCloseTo(106.8372, 1);
    expect(toLch(red).h).toBeCloseTo(40.8577, 1);
  });

  it("puts white and mid grey where the standards say", () => {
    const white = rgb8(255, 255, 255);
    expect(toLab(white).l).toBeCloseTo(100, 3);
    expect(toOklab(white).l).toBeCloseTo(1, 4);
    expect(toLab(rgb8(128, 128, 128)).l).toBeCloseTo(53.585, 2);
    expect(toOklab(rgb8(128, 128, 128)).l).toBeCloseTo(0.59987, 4);
    expect(convert(white, "xyz65").y).toBeCloseTo(1, 4);
  });

  it("converts #ff6b35 to the cylindrical sRGB spaces", () => {
    const color = rgb8(255, 107, 53);
    expect(toHsl(color).h).toBeCloseTo(16.04, 1);
    expect(toHsl(color).s).toBeCloseTo(1, 5);
    expect(toHsl(color).l).toBeCloseTo(0.6039, 3);
    expect(toHsv(color).s).toBeCloseTo(0.7922, 3);
    expect(toHsv(color).v).toBeCloseTo(1, 5);
    expect(toHwb(color).w).toBeCloseTo(0.2078, 3);
    expect(toHwb(color).b).toBeCloseTo(0, 5);
  });
});

describe("convert", () => {
  const spaces: ColorSpace[] = [
    "rgb", "lrgb", "hsl", "hsv", "hwb", "lab", "lch", "oklab", "oklch",
    "p3", "rec2020", "a98", "prophoto", "xyz50", "xyz65",
  ];

  it.each(spaces)("round-trips sRGB colors through %s", (space) => {
    for (const color of sampleColors(120)) {
      expect(toHex(toRgb(convert(color, space)))).toBe(toHex(color));
    }
  });

  it.each(spaces)("produces only finite channels in %s", (space) => {
    for (const color of sampleColors(60)) {
      const converted = channelsOf(convert(color, space));
      for (const [key, value] of Object.entries(converted)) {
        if (key !== "mode") expect(Number.isFinite(value)).toBe(true);
      }
    }
  });

  it("returns the same object when the space already matches", () => {
    expect(convert(red, "rgb")).toBe(red);
  });

  it("preserves alpha", () => {
    expect(convert(rgb8(10, 20, 30, 0.4), "oklch").alpha).toBe(0.4);
  });

  it("gives greys, black and white a hue of exactly 0", () => {
    for (const value of [0, 1, 128, 254, 255]) {
      const grey = rgb8(value, value, value);
      expect(toHsl(grey).h).toBe(0);
      expect(toHsv(grey).h).toBe(0);
      expect(toHwb(grey).h).toBe(0);
      expect(toLch(grey).h).toBe(0);
      expect(toOklch(grey).h).toBe(0);
    }
  });

  it("keeps hue inside 0..360", () => {
    for (const color of sampleColors(120)) {
      for (const hue of [toHsl(color).h, toLch(color).h, toOklch(color).h]) {
        expect(hue).toBeGreaterThanOrEqual(0);
        expect(hue).toBeLessThan(360);
      }
    }
  });
});

describe("isAchromatic", () => {
  it("is true for greys in any space", () => {
    expect(isAchromatic(rgb8(0, 0, 0))).toBe(true);
    expect(isAchromatic(rgb8(128, 128, 128))).toBe(true);
    expect(isAchromatic(rgb8(255, 255, 255))).toBe(true);
    expect(isAchromatic({ mode: "hsl", h: 200, s: 0, l: 0.4, alpha: 1 })).toBe(true);
    expect(isAchromatic({ mode: "hsv", h: 200, s: 0.8, v: 0, alpha: 1 })).toBe(true);
    expect(isAchromatic({ mode: "oklch", l: 0.5, c: 0, h: 120, alpha: 1 })).toBe(true);
  });

  it("is false for colors with visible chroma", () => {
    expect(isAchromatic(red)).toBe(false);
    expect(isAchromatic(rgb8(120, 128, 128))).toBe(false);
  });
});

describe("withAlpha", () => {
  it("replaces alpha and clamps it", () => {
    expect(withAlpha(red, 0.3).alpha).toBe(0.3);
    expect(withAlpha(red, 2).alpha).toBe(1);
    expect(withAlpha(red, -1).alpha).toBe(0);
    expect(withAlpha(red, Number.NaN).alpha).toBe(1);
    expect(withAlpha(red, 0.3).mode).toBe("rgb");
  });
});

describe("CMYK (naive, no profile)", () => {
  it("converts the usual corner cases", () => {
    expect(rgbToCmyk(rgb8(0, 0, 0))).toEqual({ c: 0, m: 0, y: 0, k: 1 });
    expect(rgbToCmyk(rgb8(255, 255, 255))).toEqual({ c: 0, m: 0, y: 0, k: 0 });
    expect(rgbToCmyk(red)).toEqual({ c: 0, m: 1, y: 1, k: 0 });
    const orange = rgbToCmyk(rgb8(255, 107, 53));
    expect(orange.c).toBeCloseTo(0, 5);
    expect(orange.m).toBeCloseTo(0.5804, 3);
    expect(orange.y).toBeCloseTo(0.7922, 3);
    expect(orange.k).toBeCloseTo(0, 5);
  });

  it("round-trips through fromCmyk", () => {
    for (const color of sampleColors(120)) {
      expect(toHex(fromCmyk(rgbToCmyk(color)))).toBe(toHex(color));
    }
  });

  it("clamps out-of-range input", () => {
    expect(fromCmyk({ c: 2, m: -1, y: 0, k: 0 })).toMatchObject({ r: 0, g: 1, b: 1 });
    expect(toHex(fromCmyk({ c: 0, m: 0, y: 0, k: 5 }))).toBe("#000000");
  });
});

describe("parse then convert", () => {
  it("agrees with the browser for a Display P3 color outside sRGB", () => {
    const p3Red = parseColor("color(display-p3 1 0 0)");
    expect(p3Red).not.toBeNull();
    // Non-null: asserted above. P3 red is redder than sRGB can show.
    const asRgb = toRgb(p3Red!);
    expect(asRgb.r).toBeGreaterThan(1);
    expect(asRgb.g).toBeLessThan(0);
  });
});
