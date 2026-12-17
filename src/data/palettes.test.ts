import { describe, expect, it } from "vitest";
import { isHex } from "@/lib/color";
import { CURATED_MOODS, CURATED_PALETTES, PALETTE_USES } from "./palettes";

describe("CURATED_PALETTES", () => {
  it("contains at least 200 palettes", () => {
    expect(CURATED_PALETTES.length).toBeGreaterThanOrEqual(200);
  });

  it("has unique ids and valid canonical hex colors", () => {
    const ids = new Set<string>();
    for (const p of CURATED_PALETTES) {
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
      expect(p.colors.length).toBeGreaterThanOrEqual(3);
      for (const hex of p.colors) expect(isHex(hex)).toBe(true);
    }
  });

  it("covers every use and mood tag", () => {
    for (const { id } of PALETTE_USES) {
      expect(CURATED_PALETTES.some((p) => p.use.includes(id))).toBe(true);
    }
    for (const { id } of CURATED_MOODS) {
      expect(CURATED_PALETTES.some((p) => p.mood.includes(id))).toBe(true);
    }
  });
});
