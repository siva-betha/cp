export type PaletteMood =
  | "any"
  | "vibrant"
  | "pastel"
  | "muted"
  | "earth"
  | "monochrome"
  | "warm"
  | "cool";

export interface MoodSpec {
  readonly id: PaletteMood;
  readonly label: string;
  readonly lRange: readonly [number, number];
  readonly cRange: readonly [number, number];
  readonly hRange?: readonly [number, number];
}

export const PALETTE_MOODS: readonly MoodSpec[] = [
  { id: "any", label: "Balanced", lRange: [0.35, 0.85], cRange: [0.05, 0.22] },
  { id: "vibrant", label: "Vibrant", lRange: [0.5, 0.78], cRange: [0.16, 0.28] },
  { id: "pastel", label: "Pastel", lRange: [0.78, 0.93], cRange: [0.04, 0.11] },
  { id: "muted", label: "Muted", lRange: [0.42, 0.78], cRange: [0.02, 0.08] },
  { id: "earth", label: "Earth", lRange: [0.32, 0.72], cRange: [0.03, 0.11], hRange: [25, 115] },
  { id: "monochrome", label: "Monochrome", lRange: [0.22, 0.9], cRange: [0.01, 0.14] },
  { id: "warm", label: "Warm", lRange: [0.45, 0.84], cRange: [0.08, 0.22], hRange: [10, 95] },
  { id: "cool", label: "Cool", lRange: [0.42, 0.82], cRange: [0.07, 0.22], hRange: [175, 295] },
];

export function getMoodSpec(mood: PaletteMood): MoodSpec {
  return PALETTE_MOODS.find((m) => m.id === mood) ?? PALETTE_MOODS[0]!;
}
