/**
 * Pure number handling for NumberInput: parsing what a person typed,
 * formatting a value for display, and stepping with clamping or wrapping.
 */

/** More fraction digits than this are noise for any value the app shows. */
const MAX_DECIMALS = 10;

/** How many fraction digits a step such as 0.01 implies. */
export function decimalsOf(step: number): number {
  if (!Number.isFinite(step)) return 0;
  const text = String(Math.abs(step));
  const exponent = text.indexOf("e-");
  if (exponent !== -1) {
    return Math.min(MAX_DECIMALS, Number(text.slice(exponent + 2)));
  }
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : Math.min(MAX_DECIMALS, text.length - dot - 1);
}

/** Rounds half away from zero in decimal, so 1.005 becomes 1.01 at two digits. */
export function roundTo(value: number, decimals: number): number {
  const digits = Math.max(0, Math.min(MAX_DECIMALS, Math.trunc(decimals)));
  const text = String(Math.abs(value));
  // Shifting the decimal point in the string avoids binary rounding error;
  // values already in exponent form cannot be shifted that way.
  const rounded = text.includes("e")
    ? Number(Math.abs(value).toFixed(digits))
    : Number(`${Math.round(Number(`${text}e${digits}`))}e-${digits}`);
  const signed = value < 0 ? -rounded : rounded;
  return signed === 0 ? 0 : signed;
}

/** The display text of a value: at most `decimals` digits, no trailing zeros. */
export function formatNumber(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return "";
  const digits = Math.max(0, Math.min(MAX_DECIMALS, Math.trunc(decimals)));
  const fixed = roundTo(value, digits).toFixed(digits);
  if (!fixed.includes(".")) return fixed;
  return fixed.replace(/0+$/, "").replace(/\.$/, "");
}

const NUMBER_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const PARTIAL_PATTERN = /^[+-]?\.?$/;

function normalize(text: string, unit?: string): string {
  let cleaned = text.trim();
  if (unit && cleaned.endsWith(unit)) {
    cleaned = cleaned.slice(0, -unit.length).trimEnd();
  }
  // A lone comma is a decimal comma, as typed on many phone keypads.
  if (!cleaned.includes(".") && cleaned.split(",").length === 2) {
    cleaned = cleaned.replace(",", ".");
  }
  return cleaned;
}

/**
 * Reads typed text as a plain decimal number. Accepts a decimal comma and a
 * trailing unit ("120°", "50 %"). Returns null for anything else, including
 * exponent notation and partial input such as "-" or ".".
 */
export function parseNumberText(text: string, unit?: string): number | null {
  const cleaned = normalize(text, unit);
  if (!NUMBER_PATTERN.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/** True for text that is not a number yet but is a valid start of one: "", "-", ".", "-.". */
export function isPartialNumberText(text: string, unit?: string): boolean {
  return PARTIAL_PATTERN.test(normalize(text, unit));
}

export function clampNumber(value: number, min?: number, max?: number): number {
  let result = value;
  if (min !== undefined && result < min) result = min;
  if (max !== undefined && result > max) result = max;
  return result;
}

export function isInRange(value: number, min?: number, max?: number): boolean {
  return clampNumber(value, min, max) === value;
}

export interface StepOptions {
  min?: number;
  max?: number;
  /** Past either end, continue from the other one. Needs both min and max. */
  wrap?: boolean;
  decimals: number;
}

/**
 * Adds `delta` to `value`. Without wrap the result is clamped. With wrap the
 * range is a circle on which max and min are the same point (360° is 0°), so
 * stepping up from 359 by 1 gives 0 and stepping down from 0 by 1 gives 359.
 */
export function stepNumber(
  value: number,
  delta: number,
  { min, max, wrap = false, decimals }: StepOptions,
): number {
  const next = roundTo(value + delta, decimals);
  if (wrap && min !== undefined && max !== undefined && max > min) {
    const span = max - min;
    const offset = (((next - min) % span) + span) % span;
    return roundTo(min + offset, decimals);
  }
  return clampNumber(next, min, max);
}

/**
 * The size of a fine (Alt) step: a tenth of the step, but never smaller than
 * the smallest change the field can show, so the key always does something.
 */
export function fineStepOf(step: number, decimals: number): number {
  return Math.max(step / 10, 10 ** -Math.max(0, decimals));
}
