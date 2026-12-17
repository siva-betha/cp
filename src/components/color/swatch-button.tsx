"use client";

import { type Color, formatHex, readableTextOn, toCss } from "@/lib/color";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

interface SwatchButtonProps {
  color: Color;
  /** Accessible name. The hex value is appended, so "Tint 3" reads "Tint 3, #aabbcc". */
  label: string;
  onPick: (color: Color) => void;
  /** Marks the swatch that is the current or base color. */
  current?: boolean;
  /** Print the hex inside the swatch. Use only where the swatch is wide enough. */
  showValue?: boolean;
  className?: string;
}

/** A color you can click to pick. Its value is always available as text. */
export function SwatchButton({
  color,
  label,
  onPick,
  current = false,
  showValue = false,
  className,
}: SwatchButtonProps) {
  const hex = formatHex(color);
  const opaque = color.alpha >= 1;
  const button = (
    <button
      type="button"
      aria-label={`${label}, ${hex}`}
      aria-current={current ? "true" : undefined}
      onClick={() => onPick(color)}
      className={cn(
        "border-line relative block min-h-11 w-full cursor-pointer overflow-hidden rounded-md border",
        !opaque && "checkerboard",
        className,
      )}
    >
      <span
        className="font-mono tabular absolute inset-0 flex items-end justify-start p-1.5 text-xs"
        style={{
          backgroundColor: toCss(color),
          // Text on a see-through color cannot be guaranteed readable, so the
          // value is only printed on opaque swatches.
          color: readableTextOn(color),
        }}
      >
        {showValue && opaque ? hex : null}
        {current ? (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 size-2 rounded-full"
            style={{ backgroundColor: readableTextOn(color) }}
          />
        ) : null}
      </span>
    </button>
  );
  // With the value printed inside, a tooltip would only repeat it.
  if (showValue && opaque) return button;
  return <Tooltip content={hex}>{button}</Tooltip>;
}
