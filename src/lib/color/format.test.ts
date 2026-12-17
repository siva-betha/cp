import { describe, expect, it } from "vitest";
import {
  FORMATS,
  formatAlpha,
  formatColor,
  fromChannels,
  getChannels,
  getFormat,
  toCmyk,
} from "./format";
import { toHex } from "./hex";
import { parseColor } from "./parse";
import { rgb8, sampleColors } from "./test-helpers";
import type { Color, FormatId } from "./types";

const orange = rgb8(255, 107, 53);

function parsed(input: string): Color {
  const color = parseColor(input);
  if (!color) throw new Error(`Test input did not parse: ${input}`);
  return color;
}

describe("FORMATS", () => {
  it("lists the ten formats in display order", () => {
    expect(FORMATS.map((format) => format.id)).toEqual([
      "hex", "rgb", "hsl", "hsv", "hwb", "lab", "lch", "oklab", "oklch", "cmyk",
    ]);
  });

  it("marks only CMYK as approximate, and HSV and CMYK as not CSS", () => {
    expect(FORMATS.filter((format) => format.approximate).map((format) => format.id)).toEqual(["cmyk"]);
    expect(FORMATS.filter((format) => !format.css).map((format) => format.id)).toEqual(["hsv", "cmyk"]);
  });

  it("gives every channel a sane range", () => {
    for (const format of FORMATS) {
      for (const spec of format.channels) {
        expect(spec.max).toBeGreaterThan(spec.min);
        expect(spec.step).toBeGreaterThan(0);
        expect(spec.name.length).toBeGreaterThan(0);
      }
    }
    expect(getFormat("oklch").channels).toHaveLength(3);
    expect(getFormat("hex").channels).toHaveLength(0);
  });
});

describe("formatColor", () => {
  it.each<[FormatId, string]>([
    ["hex", "#ff6b35"],
    ["rgb", "rgb(255 107 53)"],
    ["hsl", "hsl(16 100% 60.4%)"],
    ["hsv", "hsv(16 79.2% 100%)"],
    ["hwb", "hwb(16 20.8% 0%)"],
    ["cmyk", "cmyk(0% 58% 79% 0%)"],
  ])("formats #ff6b35 as %s", (id, expected) => {
    expect(formatColor(orange, id)).toBe(expected);
  });

  it("formats the perceptual spaces with enough precision", () => {
    expect(formatColor(rgb8(255, 0, 0), "oklch")).toBe("oklch(0.62796 0.25768 29.234)");
    expect(formatColor(rgb8(255, 0, 0), "oklab")).toBe("oklab(0.62796 0.22486 0.12585)");
    expect(formatColor(rgb8(255, 255, 255), "lab")).toBe("lab(100 0 0)");
    expect(formatColor(rgb8(0, 0, 0), "lch")).toBe("lch(0 0 0)");
  });

  it("appends alpha only when the color is not opaque", () => {
    expect(formatColor(rgb8(255, 107, 53, 0.5), "rgb")).toBe("rgb(255 107 53 / 0.5)");
    expect(formatColor(rgb8(255, 107, 53, 0.5), "hex")).toBe("#ff6b3580");
    expect(formatColor(rgb8(255, 107, 53, 0.5), "oklch")).toMatch(/ \/ 0\.5\)$/);
    expect(formatColor(rgb8(255, 107, 53, 0.5), "rgb", { alpha: false })).toBe("rgb(255 107 53)");
    expect(formatColor(rgb8(255, 107, 53, 0.5), "hex", { alpha: false })).toBe("#ff6b35");
  });

  it("never prints a negative zero or a hue of 360", () => {
    for (const color of sampleColors(150)) {
      for (const format of FORMATS) {
        const text = formatColor(color, format.id);
        expect(text).not.toMatch(/-0(?![.\d])/);
        expect(text).not.toMatch(/\b360\b/);
      }
    }
  });

  it("writes CSS that parses back to the same 8-bit color", () => {
    const cssFormats = FORMATS.filter((format) => format.css);
    for (const color of sampleColors(200)) {
      for (const format of cssFormats) {
        const text = formatColor(color, format.id);
        expect(toHex(parsed(text)), `${format.id}: ${text}`).toBe(toHex(color));
      }
    }
  });

  it("round-trips alpha through every CSS format", () => {
    for (const byte of [0, 1, 64, 127, 128, 200, 254]) {
      const color = rgb8(20, 120, 220, byte / 255);
      for (const format of FORMATS.filter((entry) => entry.css)) {
        const back = parsed(formatColor(color, format.id));
        expect(Math.round(back.alpha * 255)).toBe(byte);
      }
    }
  });

  it("gamut maps the sRGB-only formats but not the perceptual ones", () => {
    const vivid = parsed("oklch(0.7 0.4 150)");
    expect(formatColor(vivid, "oklch")).toBe("oklch(0.7 0.4 150)");
    const [r, g, b] = getChannels(vivid, "rgb");
    for (const value of [r, g, b]) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(255);
    }
  });
});

describe("getChannels", () => {
  it("returns display units", () => {
    expect(getChannels(orange, "rgb")).toEqual([255, 107, 53]);
    expect(getChannels(orange, "hsl")).toEqual([16, 100, 60.4]);
    expect(getChannels(orange, "cmyk")).toEqual([0, 58, 79, 0]);
    expect(getChannels(orange, "hex")).toEqual([]);
  });

  it("keeps the hue of a color that is already in the format's space", () => {
    const greyWithHue: Color = { mode: "hsl", h: 210, s: 0, l: 0.5, alpha: 1 };
    expect(getChannels(greyWithHue, "hsl")).toEqual([210, 0, 50]);
    // Seen through another space the hue is gone.
    expect(getChannels(greyWithHue, "hsv")[0]).toBe(0);
  });

  it("wraps a hue that rounds up to 360 back to 0", () => {
    const color: Color = { mode: "hsl", h: 359.97, s: 1, l: 0.5, alpha: 1 };
    expect(getChannels(color, "hsl")[0]).toBe(0);
  });
});

describe("fromChannels", () => {
  it("builds a color in the format's own space", () => {
    expect(fromChannels("rgb", [255, 107, 53])).toEqual(orange);
    expect(fromChannels("hsl", [210, 50, 40])).toEqual({ mode: "hsl", h: 210, s: 0.5, l: 0.4, alpha: 1 });
    expect(fromChannels("oklch", [0.7, 0.19, 43], 0.5)).toEqual({ mode: "oklch", l: 0.7, c: 0.19, h: 43, alpha: 0.5 });
    expect(toHex(fromChannels("cmyk", [0, 58, 79, 0]))).toBe("#ff6b36");
  });

  it("clamps channels, wraps hue and tolerates bad input", () => {
    expect(fromChannels("rgb", [300, -5, 128])).toMatchObject({ r: 1, g: 0 });
    expect(fromChannels("hsl", [370, 150, -20])).toMatchObject({ h: 10, s: 1, l: 0 });
    expect(fromChannels("hsl", [-30, 50, 50])).toMatchObject({ h: 330 });
    expect(fromChannels("rgb", [Number.NaN, 10])).toMatchObject({ r: 0, b: 0 });
    expect(fromChannels("rgb", [1, 2, 3], 7).alpha).toBe(1);
  });

  it("inverts getChannels for every format with channels", () => {
    for (const color of sampleColors(120)) {
      for (const format of FORMATS) {
        if (format.id === "hex" || format.id === "cmyk") continue;
        const rebuilt = fromChannels(format.id, getChannels(color, format.id));
        expect(toHex(rebuilt), format.id).toBe(toHex(color));
      }
    }
  });
});

describe("toCmyk and formatAlpha", () => {
  it("computes CMYK from the gamut-mapped color", () => {
    expect(toCmyk(rgb8(0, 0, 0))).toEqual({ c: 0, m: 0, y: 0, k: 1 });
    const cmyk = toCmyk(parsed("color(display-p3 1 0 0)"));
    for (const value of Object.values(cmyk)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it("prints alpha with at most three decimals", () => {
    expect(formatAlpha(0.5)).toBe("0.5");
    expect(formatAlpha(128 / 255)).toBe("0.502");
    expect(formatAlpha(1)).toBe("1");
    expect(formatAlpha(0)).toBe("0");
    expect(formatAlpha(4)).toBe("1");
  });
});
