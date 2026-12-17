import {
  type Color,
  type Hsv,
  colorsEqual,
  fromHex,
  toHsv,
  toSrgb,
  withAlpha,
} from "@/lib/color";

/**
 * What the picker holds: the color itself, in whatever space it was last
 * edited in, plus the hue and saturation the controls show.
 *
 * The two hints exist because grey has no hue and black has neither hue nor
 * saturation. Without them, dragging through grey or black would snap the hue
 * slider and the area cursor back to zero.
 */
export interface PickerValue {
  readonly color: Color;
  /** HSV hue shown by the hue slider, 0 to 360 inclusive. */
  readonly hue: number;
  /** HSV saturation shown by the area, 0 to 1. */
  readonly saturation: number;
}

export const DEFAULT_PICKER_HEX = "#5b5bd6";
export const DEFAULT_PICKER_COLOR: Color = fromHex(DEFAULT_PICKER_HEX);

/** Below this, saturation or value is too small for hue to mean anything. */
const HINT_EPSILON = 1e-4;

function clamp01(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function clampHue(value: number): number {
  return Number.isFinite(value) ? Math.min(360, Math.max(0, value)) : 0;
}

/** The color as the area and sliders see it: gamut mapped, in HSV. */
function displayHsv(color: Color): Hsv {
  return color.mode === "hsv" ? color : toHsv(toSrgb(color));
}

/**
 * Wraps a color for the picker. Hue and saturation come from the color when
 * it has them, and from `previous` when it is grey or black.
 */
export function createPickerValue(color: Color, previous?: PickerValue): PickerValue {
  const hsv = displayHsv(color);
  const hasValue = hsv.v > HINT_EPSILON;
  const hasHue = hasValue && hsv.s > HINT_EPSILON;
  return {
    color,
    hue: hasHue ? hsv.h : (previous?.hue ?? 0),
    saturation: hasValue ? clamp01(hsv.s) : (previous?.saturation ?? 0),
  };
}

export const DEFAULT_PICKER_VALUE: PickerValue = createPickerValue(DEFAULT_PICKER_COLOR);

export interface PickerHsv {
  readonly h: number;
  readonly s: number;
  readonly v: number;
}

/** Position of the controls: hue slider, and saturation and value in the area. */
export function pickerHsv(value: PickerValue): PickerHsv {
  return { h: value.hue, s: value.saturation, v: clamp01(displayHsv(value.color).v) };
}

/**
 * Edits the color through the area or the hue slider. The result is an HSV
 * color built from exactly the values on screen, so dragging never drifts.
 */
export function withPickerHsv(value: PickerValue, patch: Partial<PickerHsv>): PickerValue {
  const current = pickerHsv(value);
  const hue = clampHue(patch.h ?? current.h);
  const saturation = clamp01(patch.s ?? current.s);
  const v = clamp01(patch.v ?? current.v);
  return {
    // The slider may rest at 360, which is the same hue as 0.
    color: { mode: "hsv", h: hue % 360, s: saturation, v, alpha: value.color.alpha },
    hue,
    saturation,
  };
}

export function withPickerAlpha(value: PickerValue, alpha: number): PickerValue {
  return { ...value, color: withAlpha(value.color, alpha) };
}

/** True when the picker shows its starting color. */
export function isDefaultPickerColor(color: Color): boolean {
  return colorsEqual(color, DEFAULT_PICKER_COLOR);
}
