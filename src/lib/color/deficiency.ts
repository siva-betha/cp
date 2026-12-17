import {
  filterDeficiencyDeuter,
  filterDeficiencyProt,
  filterDeficiencyTrit,
  filterGrayscale,
} from "culori";
import { toSrgb } from "./gamut";
import { toHex } from "./hex";
import type { Color, Hex } from "./types";

export type DeficiencyType =
  | "protanopia"
  | "deuteranopia"
  | "tritanopia"
  | "achromatopsia";

export const DEFICIENCY_TYPES: readonly {
  readonly id: DeficiencyType;
  readonly label: string;
  readonly description: string;
}[] = [
  {
    id: "protanopia",
    label: "Protanopia",
    description: "Red-blindness (L-cone deficiency).",
  },
  {
    id: "deuteranopia",
    label: "Deuteranopia",
    description: "Green-blindness (M-cone deficiency).",
  },
  {
    id: "tritanopia",
    label: "Tritanopia",
    description: "Blue-yellow blindness (S-cone deficiency).",
  },
  {
    id: "achromatopsia",
    label: "Achromatopsia",
    description: "Complete color vision deficiency (monochromacy).",
  },
];

const protan = filterDeficiencyProt(1);
const deutan = filterDeficiencyDeuter(1);
const tritan = filterDeficiencyTrit(1);
const mono = filterGrayscale(1);

export function simulateDeficiency(color: Color, type: DeficiencyType): Hex {
  const srgb = toSrgb(color);
  const result =
    type === "protanopia"
      ? protan(srgb)
      : type === "deuteranopia"
        ? deutan(srgb)
        : type === "tritanopia"
          ? tritan(srgb)
          : mono(srgb);
  return toHex(toSrgb({ mode: "rgb", r: result.r, g: result.g, b: result.b, alpha: 1 }));
}
