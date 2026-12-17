import { describe, expect, it } from "vitest";
import {
  formatHex,
  fromHex,
  fromRgb8,
  hexToRgb8,
  isHex,
  parseHex,
  rgb8ToHex,
  toHex,
  toHexAlpha,
  toRgb8,
} from "./hex";
import { parseColor } from "./parse";
import { rgb8 } from "./test-helpers";

describe("parseHex", () => {
  it.each([
    ["#ff6b35", "#ff6b35"],
    ["FF6B35", "#ff6b35"],
    ["#F60", "#ff6600"],
    ["f60", "#ff6600"],
    ["  #abc  ", "#aabbcc"],
  ])("canonicalizes %s", (input, expected) => {
    expect(parseHex(input)).toBe(expected);
  });

  it.each(["", "#", "#12", "#1234", "#12345", "#1234567", "#12345678", "ggg", "red", "#ff 000"])(
    "rejects %j",
    (input) => {
      expect(parseHex(input)).toBeNull();
    },
  );
});

describe("isHex", () => {
  it("accepts only the canonical form", () => {
    expect(isHex("#ff6b35")).toBe(true);
    expect(isHex("#FF6B35")).toBe(false);
    expect(isHex("ff6b35")).toBe(false);
    expect(isHex("#f60")).toBe(false);
    expect(isHex("#ff6b3580")).toBe(false);
    expect(isHex(null)).toBe(false);
    expect(isHex(0xff6b35)).toBe(false);
  });
});

describe("8-bit conversions", () => {
  it("round-trips every channel value", () => {
    for (let value = 0; value <= 255; value += 1) {
      const hex = rgb8ToHex({ r: value, g: 255 - value, b: (value * 7) % 256 });
      expect(isHex(hex)).toBe(true);
      expect(hexToRgb8(hex)).toEqual({ r: value, g: 255 - value, b: (value * 7) % 256 });
      expect(toRgb8(fromHex(hex))).toEqual(hexToRgb8(hex));
    }
  });

  it("clamps and rounds out-of-range channels", () => {
    expect(rgb8ToHex({ r: 300, g: -5, b: 127.6 })).toBe("#ff0080");
    expect(fromRgb8({ r: 300, g: -5, b: 0 }, 3)).toEqual({ mode: "rgb", r: 1, g: 0, b: 0, alpha: 1 });
  });
});

describe("toHex and friends", () => {
  it("drops alpha in toHex and keeps it in toHexAlpha", () => {
    const color = rgb8(255, 107, 53, 0.5);
    expect(toHex(color)).toBe("#ff6b35");
    expect(toHexAlpha(color)).toBe("#ff6b3580");
    expect(toHexAlpha(rgb8(255, 107, 53))).toBe("#ff6b35ff");
  });

  it("uses six digits for opaque colors and eight otherwise", () => {
    expect(formatHex(rgb8(1, 2, 3))).toBe("#010203");
    expect(formatHex(rgb8(1, 2, 3, 0))).toBe("#01020300");
    expect(formatHex(rgb8(1, 2, 3, 0.999))).toBe("#010203");
  });

  it("gamut maps instead of clipping", () => {
    const color = parseColor("oklch(0.7 0.4 150)");
    expect(color).not.toBeNull();
    // Non-null: asserted above. Clipping would give #00d600.
    expect(toHex(color!)).not.toBe("#00d600");
  });

  it("round-trips 8-digit hex through parse", () => {
    for (const hex of ["#12345678", "#ff6b3500", "#000000ff", "#abcdef01"]) {
      const color = parseColor(hex);
      expect(color).not.toBeNull();
      // Non-null: asserted above.
      expect(toHexAlpha(color!)).toBe(hex);
    }
  });
});
