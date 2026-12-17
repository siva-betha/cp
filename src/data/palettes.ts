import { toHex, toSrgb, type Hex } from "@/lib/color";

export type PaletteUse =
  | "ui"
  | "brand"
  | "editorial"
  | "data-viz"
  | "interior"
  | "illustration";

export type CuratedMood =
  | "vibrant"
  | "pastel"
  | "muted"
  | "earth"
  | "monochrome"
  | "warm"
  | "cool";

export interface CuratedPalette {
  readonly id: string;
  readonly name: string;
  readonly colors: readonly Hex[];
  readonly use: readonly PaletteUse[];
  readonly mood: readonly CuratedMood[];
}

export const PALETTE_USES: readonly { id: PaletteUse; label: string }[] = [
  { id: "ui", label: "UI & Product" },
  { id: "brand", label: "Brand" },
  { id: "editorial", label: "Editorial" },
  { id: "data-viz", label: "Data Viz" },
  { id: "interior", label: "Interiors" },
  { id: "illustration", label: "Illustration" },
];

export const CURATED_MOODS: readonly { id: CuratedMood; label: string }[] = [
  { id: "vibrant", label: "Vibrant" },
  { id: "pastel", label: "Pastel" },
  { id: "muted", label: "Muted" },
  { id: "earth", label: "Earth" },
  { id: "monochrome", label: "Monochrome" },
  { id: "warm", label: "Warm" },
  { id: "cool", label: "Cool" },
];

interface SeedEntry {
  readonly name: string;
  readonly hue: number;
  readonly use: readonly PaletteUse[];
}

const SEEDS: readonly SeedEntry[] = [
  { name: "Crimson", hue: 22, use: ["brand", "editorial"] },
  { name: "Terracotta", hue: 36, use: ["interior", "editorial"] },
  { name: "Amber", hue: 55, use: ["ui", "brand"] },
  { name: "Ochre", hue: 72, use: ["interior", "illustration"] },
  { name: "Citron", hue: 98, use: ["brand", "illustration"] },
  { name: "Moss", hue: 128, use: ["interior", "editorial"] },
  { name: "Sage", hue: 148, use: ["ui", "interior"] },
  { name: "Emerald", hue: 162, use: ["ui", "data-viz"] },
  { name: "Teal", hue: 185, use: ["ui", "data-viz"] },
  { name: "Lagoon", hue: 202, use: ["brand", "illustration"] },
  { name: "Cerulean", hue: 224, use: ["ui", "data-viz"] },
  { name: "Cobalt", hue: 248, use: ["ui", "brand"] },
  { name: "Indigo", hue: 268, use: ["ui", "editorial"] },
  { name: "Violet", hue: 292, use: ["brand", "illustration"] },
  { name: "Plum", hue: 318, use: ["editorial", "interior"] },
  { name: "Rose", hue: 344, use: ["brand", "illustration"] },
  { name: "Coral", hue: 16, use: ["brand", "ui"] },
  { name: "Sandstone", hue: 64, use: ["interior", "editorial"] },
  { name: "Pine", hue: 155, use: ["interior", "data-viz"] },
  { name: "Slate", hue: 238, use: ["ui", "editorial"] },
  { name: "Orchid", hue: 306, use: ["illustration", "brand"] },
  { name: "Saffron", hue: 82, use: ["editorial", "data-viz"] },
  { name: "Marine", hue: 215, use: ["ui", "data-viz"] },
  { name: "Copper", hue: 44, use: ["interior", "brand"] },
  { name: "Mint", hue: 170, use: ["ui", "illustration"] },
  { name: "Garnet", hue: 8, use: ["editorial", "brand"] },
  { name: "Periwinkle", hue: 258, use: ["illustration", "ui"] },
  { name: "Olive", hue: 112, use: ["interior", "editorial"] },
  { name: "Sky", hue: 210, use: ["ui", "data-viz"] },
  { name: "Magenta", hue: 332, use: ["brand", "data-viz"] },
  { name: "Bronze", hue: 50, use: ["interior", "editorial"] },
  { name: "Jade", hue: 158, use: ["brand", "interior"] },
];

interface Profile {
  readonly suffix: string;
  readonly mood: readonly CuratedMood[];
  readonly offsets: readonly number[];
  readonly l: readonly [number, number, number, number, number];
  readonly c: readonly [number, number, number, number, number];
}

const PROFILES: readonly Profile[] = [
  {
    suffix: "Studio",
    mood: ["vibrant"],
    offsets: [0, 32, 180, 212, 0],
    l: [0.96, 0.72, 0.58, 0.44, 0.2],
    c: [0.02, 0.19, 0.21, 0.17, 0.04],
  },
  {
    suffix: "Mist",
    mood: ["pastel", "cool"],
    offsets: [0, 24, 48, -24, 180],
    l: [0.97, 0.89, 0.84, 0.78, 0.34],
    c: [0.015, 0.06, 0.08, 0.07, 0.04],
  },
  {
    suffix: "Linen",
    mood: ["muted", "earth"],
    offsets: [0, 18, -18, 42, 0],
    l: [0.94, 0.81, 0.65, 0.47, 0.25],
    c: [0.015, 0.04, 0.06, 0.05, 0.025],
  },
  {
    suffix: "Noir",
    mood: ["monochrome"],
    offsets: [0, 0, 0, 0, 0],
    l: [0.95, 0.78, 0.58, 0.38, 0.18],
    c: [0.01, 0.05, 0.09, 0.07, 0.02],
  },
  {
    suffix: "Sun",
    mood: ["warm", "vibrant"],
    offsets: [-25, 0, 25, 55, 190],
    l: [0.95, 0.76, 0.64, 0.5, 0.22],
    c: [0.03, 0.16, 0.2, 0.16, 0.05],
  },
  {
    suffix: "Dusk",
    mood: ["cool", "muted"],
    offsets: [0, 28, 60, 165, 200],
    l: [0.93, 0.74, 0.55, 0.39, 0.19],
    c: [0.02, 0.08, 0.11, 0.09, 0.04],
  },
  {
    suffix: "Prism",
    mood: ["vibrant", "cool"],
    offsets: [0, 72, 144, 216, 288],
    l: [0.64, 0.68, 0.6, 0.56, 0.62],
    c: [0.18, 0.19, 0.17, 0.18, 0.19],
  },
];

function oklchHex(l: number, c: number, h: number): Hex {
  const hue = ((h % 360) + 360) % 360;
  return toHex(toSrgb({ mode: "oklch", l, c, h: hue, alpha: 1 }));
}

export const CURATED_PALETTES: readonly CuratedPalette[] = SEEDS.flatMap(
  (seed) =>
    PROFILES.map((profile): CuratedPalette => {
      const id = `${seed.name.toLowerCase()}-${profile.suffix.toLowerCase()}`;
      const colors = [0, 1, 2, 3, 4].map((i) =>
        oklchHex(
          profile.l[i]!,
          profile.c[i]!,
          seed.hue + profile.offsets[i]!,
        ),
      );
      return {
        id,
        name: `${seed.name} ${profile.suffix}`,
        colors,
        use: seed.use,
        mood: profile.mood,
      };
    }),
);
