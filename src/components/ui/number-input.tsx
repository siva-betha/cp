"use client";

import {
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { cn } from "@/lib/cn";
import { useFieldControl } from "./field-context";
import {
  clampNumber,
  decimalsOf,
  fineStepOf,
  formatNumber,
  isInRange,
  isPartialNumberText,
  parseNumberText,
  roundTo,
  stepNumber,
} from "./number-input-math";

export interface NumberInputProps extends Omit<
  ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "min" | "max" | "step" | "role"
> {
  value: number;
  /**
   * Called with every valid value: while typing (only for numbers inside the
   * range, nothing is clamped mid-edit), on each key step and on commit.
   */
  onChange: (value: number) => void;
  /**
   * Called once when an edit is finished: on Enter or blur if the value
   * differs from the one the edit started with, and after each key step.
   * Use it for work that should not run on every keystroke (history, URL).
   */
  onCommit?: (value: number) => void;
  min?: number;
  max?: number;
  /** The ArrowUp / ArrowDown step. Default 1. */
  step?: number;
  /** Fraction digits kept and shown. Default: as many as `step` has. */
  decimals?: number;
  /** Shown after the number and accepted at the end of typed text: "°", "%". */
  unit?: string;
  /** Stepping past max continues from min and the reverse (for hue). Needs min and max. */
  wrap?: boolean;
  /** Class for the outer box, which sets the width. `className` goes to the input. */
  wrapperClassName?: string;
}

/**
 * A numeric text field with spinbutton semantics. Typing is free: the text is
 * only reformatted when the edit ends, so a partial number such as "-" or
 * "0." never loses the caret.
 *
 * Keys: ArrowUp / ArrowDown one step, with Shift ten steps, with Alt a tenth
 * of a step; PageUp / PageDown ten steps; Enter commits; Escape restores the
 * value the edit started with. Home and End move the caret, as they do in a
 * native number field.
 */
export function NumberInput({
  value,
  onChange,
  onCommit,
  min,
  max,
  step = 1,
  decimals,
  unit,
  wrap = false,
  wrapperClassName,
  className,
  inputMode,
  disabled,
  onKeyDown,
  onBlur,
  ...props
}: NumberInputProps) {
  const digits = decimals ?? decimalsOf(step);
  // null while the field shows the formatted value; the typed text during an edit.
  const [draft, setDraft] = useState<string | null>(null);
  const editStartValue = useRef(value);
  const field = useFieldControl(props);

  const text = draft ?? formatNumber(value, digits);
  const draftIsInvalid =
    draft !== null &&
    parseNumberText(draft, unit) === null &&
    !isPartialNumberText(draft, unit);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.value;
    if (draft === null) editStartValue.current = value;
    setDraft(next);
    const parsed = parseNumberText(next, unit);
    if (parsed === null || !isInRange(parsed, min, max)) return;
    const rounded = roundTo(parsed, digits);
    if (rounded !== value) onChange(rounded);
  }

  function commit() {
    if (draft === null) return;
    const start = editStartValue.current;
    const parsed = parseNumberText(draft, unit);
    setDraft(null);
    if (parsed === null) {
      if (value !== start) onChange(start);
      return;
    }
    const final = roundTo(clampNumber(parsed, min, max), digits);
    if (final !== value) onChange(final);
    if (final !== start) onCommit?.(final);
  }

  function revert() {
    if (draft === null) return;
    const start = editStartValue.current;
    setDraft(null);
    if (value !== start) onChange(start);
  }

  function stepBy(delta: number) {
    const start = draft === null ? value : editStartValue.current;
    const typed = draft === null ? null : parseNumberText(draft, unit);
    const base = typed ?? value;
    const next = stepNumber(base, delta, { min, max, wrap, decimals: digits });
    setDraft(null);
    if (next !== value) onChange(next);
    if (next !== start) onCommit?.(next);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.ctrlKey || event.metaKey) return;

    switch (event.key) {
      case "ArrowUp":
      case "ArrowDown": {
        event.preventDefault();
        const direction = event.key === "ArrowUp" ? 1 : -1;
        const size = event.shiftKey
          ? step * 10
          : event.altKey
            ? fineStepOf(step, digits)
            : step;
        stepBy(direction * size);
        break;
      }
      case "PageUp":
      case "PageDown":
        event.preventDefault();
        stepBy((event.key === "PageUp" ? 1 : -1) * step * 10);
        break;
      case "Enter":
        commit();
        break;
      case "Escape":
        if (draft !== null) {
          event.preventDefault();
          revert();
        }
        break;
    }
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    commit();
    onBlur?.(event);
  }

  const invalid = draftIsInvalid ? true : field["aria-invalid"];

  return (
    <span
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "border-line-strong bg-raised has-focus-visible:outline-focus has-aria-invalid:border-error inline-flex h-9 w-full min-w-0 items-center rounded-md border transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 data-disabled:opacity-50 pointer-coarse:h-11",
        wrapperClassName,
      )}
    >
      <input
        {...props}
        {...field}
        type="text"
        role="spinbutton"
        // Phone decimal keypads have no minus key, so a field that accepts
        // negative numbers needs the full keyboard.
        inputMode={
          inputMode ?? (min !== undefined && min < 0 ? "text" : "decimal")
        }
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        disabled={disabled}
        value={text}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={
          unit ? `${formatNumber(value, digits)}${unit}` : undefined
        }
        aria-invalid={invalid}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        // The focus ring is drawn by the box above so that it wraps the unit too.
        className={cn(
          "text-fg placeholder:text-muted tabular h-full w-full min-w-0 flex-1 rounded-md bg-transparent pl-2.5 font-mono text-base outline-none disabled:cursor-not-allowed pointer-fine:text-sm",
          unit ? "pr-1" : "pr-2.5",
          className,
        )}
      />
      {unit ? (
        <span
          aria-hidden
          className="text-muted pr-2.5 font-mono text-base select-none pointer-fine:text-sm"
        >
          {unit}
        </span>
      ) : null}
    </span>
  );
}
