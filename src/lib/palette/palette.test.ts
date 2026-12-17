import { describe, expect, it } from "vitest";
import { isHex } from "@/lib/color";
import {
  createHistory,
  decodePaletteSlug,
  encodePaletteSlug,
  generatePalette,
  pushHistory,
  redoHistory,
  undoHistory,
} from "./index";

function createDeterministicRng(seed = 42): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe("generatePalette", () => {
  it("generates the requested number of canonical hexes", () => {
    const colors = generatePalette({ count: 6, rng: createDeterministicRng() });
    expect(colors).toHaveLength(6);
    for (const c of colors) expect(isHex(c)).toBe(true);
  });

  it("preserves locked slots", () => {
    const current = ["#112233", "#445566", "#778899", "#aabbcc", "#ddeeff"] as const;
    const locked = [false, true, false, true, false];
    const next = generatePalette({
      count: 5,
      current,
      locked,
      rng: createDeterministicRng(99),
    });
    expect(next[1]).toBe("#445566");
    expect(next[3]).toBe("#aabbcc");
    expect(next[0]).not.toBe("#112233");
  });

  it("clamps count between 2 and 10", () => {
    expect(generatePalette({ count: 1, rng: createDeterministicRng() })).toHaveLength(2);
    expect(generatePalette({ count: 20, rng: createDeterministicRng() })).toHaveLength(10);
  });
});

describe("palette URL slug", () => {
  it("round-trips a valid palette", () => {
    const colors = ["#ff6b35", "#004e89", "#f7c59f"] as const;
    const slug = encodePaletteSlug(colors);
    expect(slug).toBe("ff6b35-004e89-f7c59f");
    expect(decodePaletteSlug(slug)).toEqual(colors);
  });

  it("rejects invalid or single-color slugs", () => {
    expect(decodePaletteSlug("ff6b35")).toBeNull();
    expect(decodePaletteSlug("ff6b35-zzzzzz")).toBeNull();
  });
});

describe("history", () => {
  it("pushes, undoes, and redoes", () => {
    let h = createHistory(["#111111", "#222222"]);
    h = pushHistory(h, ["#333333", "#444444"]);
    h = pushHistory(h, ["#555555", "#666666"]);

    expect(h.present).toEqual(["#555555", "#666666"]);
    h = undoHistory(h);
    expect(h.present).toEqual(["#333333", "#444444"]);
    h = undoHistory(h);
    expect(h.present).toEqual(["#111111", "#222222"]);
    h = redoHistory(h);
    expect(h.present).toEqual(["#333333", "#444444"]);
  });
});
