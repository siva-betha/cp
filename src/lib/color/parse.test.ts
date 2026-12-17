import { describe, expect, it } from "vitest";
import { parseColor } from "./parse";
import { toHex } from "./hex";

describe("parseColor", () => {
  it.each([
    ["#f00", "#ff0000"],
    ["#FF6B35", "#ff6b35"],
    ["ff6b35", "#ff6b35"],
    ["f60", "#ff6600"],
    ["red", "#ff0000"],
    ["RebeccaPurple", "#663399"],
    ["  RED  ", "#ff0000"],
    ["rgb(255, 107, 53)", "#ff6b35"],
    ["RGB(255 107 53)", "#ff6b35"],
    ["rgb(100% 0% 0%)", "#ff0000"],
    ["rgba(255, 0, 0, 0.5)", "#ff0000"],
    ["hsl(120 100% 50%)", "#00ff00"],
    ["hsl(120deg, 100%, 50%)", "#00ff00"],
    ["hsl(0.5turn 100% 50%)", "#00ffff"],
    ["hwb(240 0% 0%)", "#0000ff"],
    ["color(srgb 1 0 0)", "#ff0000"],
    ["oklch(0.62796 0.25768 29.2339)", "#ff0000"],
    ["oklab(0.62796 0.22486 0.12585)", "#ff0000"],
    ["lab(54.2905 80.8049 69.891)", "#ff0000"],
    ["lch(54.2905 106.8372 40.8577)", "#ff0000"],
  ])("parses %s", (input, hex) => {
    const color = parseColor(input);
    expect(color).not.toBeNull();
    // Non-null: asserted on the line above.
    expect(toHex(color!)).toBe(hex);
  });

  it("keeps the space the color was written in", () => {
    expect(parseColor("oklch(0.7 0.19 43)")?.mode).toBe("oklch");
    expect(parseColor("lab(50 20 -30)")?.mode).toBe("lab");
    expect(parseColor("hsl(10 50% 50%)")?.mode).toBe("hsl");
    expect(parseColor("hwb(10 20% 30%)")?.mode).toBe("hwb");
    expect(parseColor("color(display-p3 1 0 0)")?.mode).toBe("p3");
    expect(parseColor("color(rec2020 1 0 0)")?.mode).toBe("rec2020");
    expect(parseColor("color(xyz-d65 0.4 0.2 0.1)")?.mode).toBe("xyz65");
    expect(parseColor("#abc")?.mode).toBe("rgb");
  });

  it("always sets alpha and reads it from every syntax", () => {
    expect(parseColor("#ff0000")?.alpha).toBe(1);
    expect(parseColor("#ff000080")?.alpha).toBeCloseTo(128 / 255, 10);
    expect(parseColor("#f008")?.alpha).toBeCloseTo(136 / 255, 10);
    expect(parseColor("rgb(255 0 0 / 50%)")?.alpha).toBe(0.5);
    expect(parseColor("oklch(0.7 0.19 43 / 0.25)")?.alpha).toBe(0.25);
    expect(parseColor("transparent")).toMatchObject({ mode: "rgb", r: 0, g: 0, b: 0, alpha: 0 });
  });

  it("gives every channel a finite number, with hue 0 when it is missing", () => {
    expect(parseColor("hsl(none 0% 50%)")).toEqual({ mode: "hsl", h: 0, s: 0, l: 0.5, alpha: 1 });
    expect(parseColor("oklch(0.5 0 none)")).toEqual({ mode: "oklch", l: 0.5, c: 0, h: 0, alpha: 1 });
  });

  it("normalizes hue into 0..360", () => {
    expect(parseColor("hsl(-90 100% 50%)")).toMatchObject({ h: 270 });
    expect(parseColor("hsl(450 100% 50%)")).toMatchObject({ h: 90 });
  });

  it("clamps the legacy sRGB functions as CSS does", () => {
    expect(parseColor("rgb(300 -20 0)")).toMatchObject({ r: 1, g: 0, b: 0 });
    expect(parseColor("hsl(0 150% 50%)")).toMatchObject({ s: 1 });
    expect(parseColor("hwb(0 80% 80%)")).toMatchObject({ w: 0.5, b: 0.5 });
  });

  it("does not clamp color(), which may describe out-of-gamut values", () => {
    expect(parseColor("color(srgb 1.2 0 0)")).toMatchObject({ mode: "rgb", r: 1.2 });
  });

  it.each([
    "",
    "   ",
    "currentColor",
    "inherit",
    "notacolor",
    "#12",
    "#12345",
    "#gggggg",
    "rgb(",
    "rgb(1 2)",
    "hsv(16 79% 100%)",
    "color-mix(in srgb, red, blue)",
    "var(--brand)",
    "1234567",
  ])("rejects %j", (input) => {
    expect(parseColor(input)).toBeNull();
  });

  it("rejects absurdly long input and non-strings", () => {
    expect(parseColor(`rgb(${"1".repeat(300)} 0 0)`)).toBeNull();
    expect(parseColor(undefined as unknown as string)).toBeNull();
    expect(parseColor(42 as unknown as string)).toBeNull();
  });
});
