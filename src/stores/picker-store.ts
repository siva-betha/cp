import { create } from "zustand";
import { type Color, parseColor, toHex } from "@/lib/color";
import {
  DEFAULT_PICKER_VALUE,
  type PickerHsv,
  type PickerValue,
  createPickerValue,
  withPickerAlpha,
  withPickerHsv,
} from "@/lib/picker/model";
import { useRecentColorsStore } from "./recent-colors-store";

interface PickerState {
  value: PickerValue;
  /** Sets a color that came from an input, a paste, a swatch or the URL. */
  setColor: (color: Color) => void;
  /** Edits through the saturation and value area or the hue slider. */
  setHsv: (patch: Partial<PickerHsv>) => void;
  setAlpha: (alpha: number) => void;
  /** Parses any CSS color text. Returns false and changes nothing if it is not a color. */
  setFromText: (text: string) => boolean;
}

/**
 * The picker's current color. Not persisted: the page always starts from the
 * default or from the color in the URL, so the static HTML is already right.
 */
export const usePickerStore = create<PickerState>()((set, get) => ({
  value: DEFAULT_PICKER_VALUE,
  setColor: (color) => set({ value: createPickerValue(color, get().value) }),
  setHsv: (patch) => set({ value: withPickerHsv(get().value, patch) }),
  setAlpha: (alpha) => set({ value: withPickerAlpha(get().value, alpha) }),
  setFromText: (text) => {
    const color = parseColor(text);
    if (!color) return false;
    get().setColor(color);
    return true;
  },
}));

export const useCurrentColor = (): Color => usePickerStore((state) => state.value.color);

/** Six-digit hex of the current color, for labels and links. */
export const useCurrentHex = (): string => usePickerStore((state) => toHex(state.value.color));

/**
 * Records the current color in the recent list. Call it when an interaction
 * ends (pointer released, input committed, color pasted), not on every frame
 * of a drag.
 */
export function commitPickerColor(): void {
  useRecentColorsStore.getState().add(usePickerStore.getState().value.color);
}

/** Sets a color and records it in one step: for swatches, paste and the eyedropper. */
export function pickColor(color: Color): void {
  usePickerStore.getState().setColor(color);
  commitPickerColor();
}
