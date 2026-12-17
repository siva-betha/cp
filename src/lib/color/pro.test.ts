import { describe, expect, it } from "vitest";
import {
  apcaContrast,
  estimateLrv,
  fromHex,
  generateOklchScale,
  isHex,
  simulateDeficiency,
} from "./index";

describe("M5 color helpers", () => {
  it("computes APCA Lc with expected sign and magnitude", () => {
    const black = fromHex("#000000");
    const white = fromHex("#ffffff");
    expect(apcaContrast(black, white)).toBeGreaterThan(100);
    expect(apcaContrast(white, black)).toBeLessThan(-100);
  });

  it("simulates color vision deficiencies to valid hexes", () => {
    const red = fromHex("#ef4444");
    expect(isHex(simulateDeficiency(red, "protanopia"))).toBe(true);
    expect(isHex(simulateDeficiency(red, "deuteranopia"))).toBe(true);
    expect(isHex(simulateDeficiency(red, "tritanopia"))).toBe(true);
    const mono = simulateDeficiency(red, "achromatopsia");
    expect(mono.slice(1, 3)).toBe(mono.slice(3, 5));
  });

  it("estimates LRV in [0, 100]", () => {
    expect(estimateLrv(fromHex("#000000"))).toBe(0);
    expect(estimateLrv(fromHex("#ffffff"))).toBe(100);
    expect(estimateLrv(fromHex("#808080"))).toBeGreaterThan(15);
  });

  it("generates an 11-step 50-950 OKLCH scale", () => {
    const scale = generateOklchScale(fromHex("#3b82f6"));
    expect(scale).toHaveLength(11);
    expect(scale[0]!.step).toBe(50);
    expect(scale[10]!.step).toBe(950);
    for (const entry of scale) expect(isHex(entry.hex)).toBe(true);
  });
});
