import { colorsNamed } from "culori";
import { fromHex, isHex, rgb8ToHex, toHex } from "./hex";
import { convert } from "./internal";
import type { Color, Hex } from "./types";

export interface NamedColor {
  readonly name: string;
  readonly hex: Hex;
}

export interface NameMatch extends NamedColor {
  /** OKLAB distance from the queried color. 0 is an exact match. */
  readonly distance: number;
  /** True when the named color is the same 8-bit sRGB color. */
  readonly exact: boolean;
}

/** The 148 named colors of CSS, in alphabetical order. */
export const CSS_NAMED_COLORS: readonly NamedColor[] = Object.entries(colorsNamed)
  .map(([name, value]) => ({
    name,
    hex: rgb8ToHex({ r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

const CSS_NAME_BY_HEX = new Map<Hex, string>();
for (const { name, hex } of CSS_NAMED_COLORS) {
  // Several CSS names share a value (gray and grey, aqua and cyan). Keep the
  // first alphabetically, except prefer the common American spelling of gray.
  const existing = CSS_NAME_BY_HEX.get(hex);
  if (existing === undefined || (existing.includes("grey") && name.includes("gray"))) {
    CSS_NAME_BY_HEX.set(hex, name);
  }
}

/**
 * The CSS keyword for a color, if its 8-bit sRGB value is exactly one of the
 * named colors and it is opaque. Otherwise null.
 */
export function cssColorName(color: Color): string | null {
  if (Math.round(color.alpha * 255) < 255) return null;
  return CSS_NAME_BY_HEX.get(toHex(color)) ?? null;
}

export interface ColorNameIndex {
  readonly size: number;
  /** The closest named colors, nearest first. */
  nearest(color: Color, count?: number): NameMatch[];
  /** Named colors whose name contains the query, names that start with it first. */
  find(query: string, limit?: number): NamedColor[];
}

/**
 * Builds a searchable index from [name, hex digits] pairs. Entries with an
 * invalid hex are skipped. Lookups scan a flat OKLAB table, which takes well
 * under a millisecond for a few thousand names.
 */
export function createColorNameIndex(
  entries: readonly (readonly string[])[],
): ColorNameIndex {
  const names: NamedColor[] = [];
  for (const entry of entries) {
    const [name, digits] = entry;
    if (typeof name !== "string" || typeof digits !== "string") continue;
    const hex = `#${digits.toLowerCase()}`;
    if (isHex(hex)) names.push({ name, hex });
  }
  const table = new Float32Array(names.length * 3);
  names.forEach(({ hex }, index) => {
    const lab = convert(fromHex(hex), "oklab");
    table[index * 3] = lab.l;
    table[index * 3 + 1] = lab.a;
    table[index * 3 + 2] = lab.b;
  });

  function nearest(color: Color, count = 1): NameMatch[] {
    const wanted = Math.max(0, Math.min(Math.floor(count), names.length));
    if (wanted === 0) return [];
    const target = convert(color, "oklab");
    const targetHex = toHex(color);
    // Indices of the best matches so far, nearest first.
    const best: { index: number; squared: number }[] = [];
    for (let index = 0; index < names.length; index += 1) {
      const dl = (table[index * 3] ?? 0) - target.l;
      const da = (table[index * 3 + 1] ?? 0) - target.a;
      const db = (table[index * 3 + 2] ?? 0) - target.b;
      const squared = dl * dl + da * da + db * db;
      const last = best[best.length - 1];
      if (best.length === wanted && last !== undefined && squared >= last.squared) continue;
      let position = best.length;
      while (position > 0 && (best[position - 1]?.squared ?? 0) > squared) position -= 1;
      best.splice(position, 0, { index, squared });
      if (best.length > wanted) best.pop();
    }
    return best.flatMap(({ index, squared }) => {
      const named = names[index];
      if (!named) return [];
      return [{ ...named, distance: Math.sqrt(squared), exact: named.hex === targetHex }];
    });
  }

  function find(query: string, limit = 20): NamedColor[] {
    const needle = query.trim().toLowerCase();
    if (needle === "") return [];
    const starts: NamedColor[] = [];
    const contains: NamedColor[] = [];
    for (const named of names) {
      const position = named.name.toLowerCase().indexOf(needle);
      if (position === 0) starts.push(named);
      else if (position > 0) contains.push(named);
    }
    return [...starts, ...contains].slice(0, Math.max(0, limit));
  }

  return { size: names.length, nearest, find };
}

let loading: Promise<ColorNameIndex> | null = null;

/**
 * Loads the descriptive color-name list (about 5,000 names from the open
 * color-name-list project) and returns a searchable index. The data is a
 * separate chunk fetched on first use and cached afterwards.
 */
export function loadColorNames(): Promise<ColorNameIndex> {
  loading ??= import("@/data/color-names/bestof.json").then((module) =>
    createColorNameIndex(module.default),
  );
  return loading;
}
