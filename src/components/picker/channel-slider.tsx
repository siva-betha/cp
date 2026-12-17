"use client";

import { type CSSProperties, type KeyboardEvent, type ReactNode, useRef } from "react";
import { cn } from "@/lib/cn";
import { pointerDragHandlers } from "./use-pointer-drag";

interface ChannelSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  largeStep: number;
  /** Spoken value, such as "210 degrees" or "50%". */
  valueText: string;
  onChange: (value: number) => void;
  /** Called when a drag or key press ends. */
  onCommit?: () => void;
  /** Painted on the track, for example a hue or transparency ramp. */
  trackStyle?: CSSProperties;
  trackClassName?: string;
  /** Fill of the thumb, normally the color at the current position. */
  thumbColor: string;
  children?: ReactNode;
}

const HANDLED_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

/**
 * A horizontal slider whose track shows the colors it selects. Follows the
 * ARIA slider pattern: arrows step, Shift and Page keys take bigger steps,
 * Home and End jump to the ends.
 */
export function ChannelSlider({
  label,
  value,
  min,
  max,
  step,
  largeStep,
  valueText,
  onChange,
  onCommit,
  trackStyle,
  trackClassName,
  thumbColor,
  children,
}: ChannelSliderProps) {
  const thumb = useRef<HTMLDivElement>(null);
  const range = max - min;
  const ratio = range <= 0 ? 0 : Math.min(1, Math.max(0, (value - min) / range));
  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  const drag = pointerDragHandlers({
    onDrag: ({ x }) => onChange(clamp(min + x * range)),
    onEnd: onCommit,
  });

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!HANDLED_KEYS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const amount = event.shiftKey ? largeStep : step;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp":
        return onChange(clamp(value + amount));
      case "ArrowLeft":
      case "ArrowDown":
        return onChange(clamp(value - amount));
      case "PageUp":
        return onChange(clamp(value + largeStep));
      case "PageDown":
        return onChange(clamp(value - largeStep));
      case "Home":
        return onChange(min);
      case "End":
        return onChange(max);
    }
  }

  return (
    <div
      // Taller than the visible track so it is easy to hit with a finger.
      className="relative flex h-8 cursor-pointer touch-none items-center select-none pointer-coarse:h-11"
      {...drag}
      onPointerDown={(event) => {
        drag.onPointerDown(event);
        thumb.current?.focus({ preventScroll: true });
      }}
    >
      <div
        className={cn("border-line relative h-4 w-full overflow-hidden rounded-full border", trackClassName)}
        style={trackStyle}
      >
        {children}
      </div>
      <div
        ref={thumb}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-orientation="horizontal"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 100) / 100}
        aria-valuetext={valueText}
        onKeyDown={handleKeyDown}
        onKeyUp={(event) => {
          if (HANDLED_KEYS.has(event.key)) onCommit?.();
        }}
        className="absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white pointer-coarse:size-8"
        style={{
          left: `${ratio * 100}%`,
          backgroundColor: thumbColor,
          boxShadow: "0 0 0 1px rgb(0 0 0 / 0.55)",
        }}
      />
    </div>
  );
}
