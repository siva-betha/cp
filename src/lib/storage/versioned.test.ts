import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { defineVersioned } from "./versioned";

const hexSchema = z.string().regex(/^#[0-9a-f]{6}$/);

/** v1: a bare array of hex strings. v2: `{ items }`. v3: items gain a name. */
const favoritesSchema = z.object({
  items: z.array(z.object({ hex: hexSchema, name: z.string() })),
});
type Favorites = z.infer<typeof favoritesSchema>;

const fromV1 = vi.fn((state: unknown) => ({ items: state }));
const fromV2 = vi.fn((state: unknown) => {
  const { items } = z.object({ items: z.array(z.string()) }).parse(state);
  return { items: items.map((hex) => ({ hex, name: "" })) };
});

const favorites = defineVersioned<Favorites>({
  version: 3,
  schema: favoritesSchema,
  migrations: { 1: fromV1, 2: fromV2 },
});

const current: Favorites = { items: [{ hex: "#ff0000", name: "Red" }] };

describe("defineVersioned", () => {
  it("exposes the current version", () => {
    expect(favorites.version).toBe(3);
  });

  it("rejects a version that is not a non-negative integer", () => {
    for (const version of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => defineVersioned({ version, schema: z.string() })).toThrow(
        RangeError,
      );
    }
  });

  describe("wrap", () => {
    it("builds the envelope at the current version", () => {
      expect(favorites.wrap(current)).toEqual({ version: 3, state: current });
    });

    it("round-trips through read", () => {
      expect(favorites.read(favorites.wrap(current))).toEqual(current);
    });
  });

  describe("read", () => {
    it("returns current-version state without running migrations", () => {
      fromV1.mockClear();
      fromV2.mockClear();

      expect(favorites.read({ version: 3, state: current })).toEqual(current);
      expect(fromV1).not.toHaveBeenCalled();
      expect(fromV2).not.toHaveBeenCalled();
    });

    it("runs the whole migration chain in order from the stored version", () => {
      fromV1.mockClear();
      fromV2.mockClear();

      expect(favorites.read({ version: 1, state: ["#ff0000"] })).toEqual({
        items: [{ hex: "#ff0000", name: "" }],
      });
      expect(fromV1).toHaveBeenCalledTimes(1);
      expect(fromV2).toHaveBeenCalledTimes(1);
      expect(fromV1.mock.invocationCallOrder[0]).toBeLessThan(
        fromV2.mock.invocationCallOrder[0] ?? 0,
      );
    });

    it("starts the chain part-way for a later stored version", () => {
      fromV1.mockClear();

      expect(
        favorites.read({ version: 2, state: { items: ["#00ff00"] } }),
      ).toEqual({ items: [{ hex: "#00ff00", name: "" }] });
      expect(fromV1).not.toHaveBeenCalled();
    });

    it("migrates from version 0", () => {
      const counter = defineVersioned({
        version: 1,
        schema: z.object({ count: z.number() }),
        migrations: { 0: (state) => ({ count: state }) },
      });
      expect(counter.read({ version: 0, state: 4 })).toEqual({ count: 4 });
    });

    it("returns the schema's output, dropping keys it does not know", () => {
      expect(
        favorites.read({ version: 3, state: { ...current, extra: true } }),
      ).toEqual(current);
    });

    it.each([
      ["null", null],
      ["undefined", undefined],
      ["a string", "nope"],
      ["a number", 3],
      ["an array", [3, current]],
      ["an empty object", {}],
      ["an envelope without state", { version: 3 }],
      ["an envelope without version", { state: current }],
      ["a string version", { version: "3", state: current }],
      ["a fractional version", { version: 2.5, state: current }],
      ["a negative version", { version: -1, state: current }],
      ["a NaN version", { version: Number.NaN, state: current }],
    ])("discards a malformed envelope: %s", (_label, raw) => {
      expect(favorites.read(raw)).toBeNull();
    });

    it("discards data from a newer version, even if it would validate", () => {
      expect(favorites.read({ version: 4, state: current })).toBeNull();
    });

    it("discards data when a migration step is missing", () => {
      const gap = defineVersioned<Favorites>({
        version: 3,
        schema: favoritesSchema,
        migrations: { 2: fromV2 },
      });
      expect(gap.read({ version: 1, state: ["#ff0000"] })).toBeNull();
    });

    it("discards old data when there are no migrations at all", () => {
      const none = defineVersioned({ version: 2, schema: z.string() });
      expect(none.read({ version: 1, state: "still a string" })).toBeNull();
    });

    it("does not take an inherited property for a migration", () => {
      // "constructor" and friends live on Object.prototype; a lookup by
      // version must not find them.
      const inherited = defineVersioned({
        version: 1,
        schema: z.unknown(),
        migrations: Object.create({ 0: (state: unknown) => state }) as Record<
          number,
          (state: unknown) => unknown
        >,
      });
      expect(inherited.read({ version: 0, state: "x" })).toBeNull();
    });

    it("discards data when a migration throws", () => {
      // v2 data that is not the shape the v2 migration expects.
      expect(favorites.read({ version: 2, state: { items: 7 } })).toBeNull();
    });

    it("discards data that fails the schema after migrating", () => {
      expect(favorites.read({ version: 1, state: ["not-a-hex"] })).toBeNull();
    });

    it("discards current-version data that fails the schema", () => {
      expect(
        favorites.read({ version: 3, state: { items: [{ hex: "#ff0000" }] } }),
      ).toBeNull();
      expect(favorites.read({ version: 3, state: null })).toBeNull();
    });

    it("discards data when the schema itself throws", () => {
      const throwing = defineVersioned({
        version: 1,
        schema: z.string().transform((): string => {
          throw new Error("boom");
        }),
      });
      expect(throwing.read({ version: 1, state: "x" })).toBeNull();
    });
  });

  describe("parse and stringify", () => {
    it("round-trips state through JSON text", () => {
      const text = favorites.stringify(current);
      expect(text).toBe(JSON.stringify({ version: 3, state: current }));
      expect(favorites.parse(text)).toEqual(current);
    });

    it("migrates old JSON text", () => {
      expect(favorites.parse('{"version":1,"state":["#0000ff"]}')).toEqual({
        items: [{ hex: "#0000ff", name: "" }],
      });
    });

    it.each([
      ["null", null],
      ["undefined", undefined],
      ["an empty string", ""],
      ["truncated JSON", '{"version":3,"state":{"items":['],
      ["plain text", "hello"],
      ["JSON null", "null"],
      ["a JSON array", "[]"],
      ["a newer version", JSON.stringify({ version: 9, state: current })],
    ])("discards %s", (_label, text) => {
      expect(favorites.parse(text)).toBeNull();
    });

    it("returns null when the state cannot be serialized", () => {
      const anything = defineVersioned({ version: 1, schema: z.unknown() });
      const circular: Record<string, unknown> = {};
      circular.self = circular;

      expect(anything.stringify(circular)).toBeNull();
      expect(anything.stringify(BigInt(10))).toBeNull();
    });
  });
});
