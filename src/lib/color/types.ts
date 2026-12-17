/**
 * Color model used across the app.
 *
 * A Color is a plain immutable object tagged with the color space it is
 * expressed in. Every channel is a finite number and `alpha` is always present
 * (0 to 1). Hue is in degrees, normalized to [0, 360), and is 0 for achromatic
 * colors (use `isAchromatic` to detect them).
 *
 * Channel ranges follow culori's conventions:
 * - rgb, lrgb, p3, rec2020, a98, prophoto: r, g, b in 0..1 (values outside
 *   that range mean the color is outside that space's gamut)
 * - hsl: h 0..360, s 0..1, l 0..1
 * - hsv: h 0..360, s 0..1, v 0..1
 * - hwb: h 0..360, w 0..1, b 0..1
 * - lab (CIE Lab, D50, same as CSS lab()): l 0..100, a and b about -125..125
 * - lch (CIE LCH, D50, same as CSS lch()): l 0..100, c 0..150, h 0..360
 * - oklab: l 0..1, a and b about -0.4..0.4
 * - oklch: l 0..1, c 0..0.4, h 0..360
 * - xyz50, xyz65: x, y, z with y = 1 for white
 */

export type ColorSpace =
  | "rgb"
  | "lrgb"
  | "hsl"
  | "hsv"
  | "hwb"
  | "lab"
  | "lch"
  | "oklab"
  | "oklch"
  | "p3"
  | "rec2020"
  | "a98"
  | "prophoto"
  | "xyz50"
  | "xyz65";

interface ColorBase<M extends ColorSpace> {
  readonly mode: M;
  readonly alpha: number;
}

interface RgbChannels {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface Rgb extends ColorBase<"rgb">, RgbChannels {}
export interface Lrgb extends ColorBase<"lrgb">, RgbChannels {}
export interface P3 extends ColorBase<"p3">, RgbChannels {}
export interface Rec2020 extends ColorBase<"rec2020">, RgbChannels {}
export interface A98 extends ColorBase<"a98">, RgbChannels {}
export interface Prophoto extends ColorBase<"prophoto">, RgbChannels {}

export interface Hsl extends ColorBase<"hsl"> {
  readonly h: number;
  readonly s: number;
  readonly l: number;
}

export interface Hsv extends ColorBase<"hsv"> {
  readonly h: number;
  readonly s: number;
  readonly v: number;
}

export interface Hwb extends ColorBase<"hwb"> {
  readonly h: number;
  readonly w: number;
  readonly b: number;
}

export interface Lab extends ColorBase<"lab"> {
  readonly l: number;
  readonly a: number;
  readonly b: number;
}

export interface Lch extends ColorBase<"lch"> {
  readonly l: number;
  readonly c: number;
  readonly h: number;
}

export interface Oklab extends ColorBase<"oklab"> {
  readonly l: number;
  readonly a: number;
  readonly b: number;
}

export interface Oklch extends ColorBase<"oklch"> {
  readonly l: number;
  readonly c: number;
  readonly h: number;
}

interface XyzChannels {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Xyz50 extends ColorBase<"xyz50">, XyzChannels {}
export interface Xyz65 extends ColorBase<"xyz65">, XyzChannels {}

export type Color =
  | Rgb
  | Lrgb
  | Hsl
  | Hsv
  | Hwb
  | Lab
  | Lch
  | Oklab
  | Oklch
  | P3
  | Rec2020
  | A98
  | Prophoto
  | Xyz50
  | Xyz65;

/** Maps a space id to its Color interface, e.g. ColorIn<"oklch"> is Oklch. */
export type ColorIn<M extends ColorSpace> = Extract<Color, { mode: M }>;

/** Canonical opaque sRGB hex: lowercase, six digits, leading "#". */
export type Hex = `#${string}`;

/** 8-bit sRGB channels, each an integer from 0 to 255. */
export interface Rgb8 {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/**
 * Naive device CMYK, each channel 0..1. This is a formula conversion without
 * an ICC profile, so it is approximate and must be labelled as such in the UI.
 */
export interface Cmyk {
  readonly c: number;
  readonly m: number;
  readonly y: number;
  readonly k: number;
}

/** The formats the picker shows and copies. */
export type FormatId =
  | "hex"
  | "rgb"
  | "hsl"
  | "hsv"
  | "hwb"
  | "lab"
  | "lch"
  | "oklab"
  | "oklch"
  | "cmyk";

/** A source of random numbers in [0, 1). Passed in so color code stays pure. */
export type Rng = () => number;
