"use client";

import { type KeyboardEvent, useRef } from "react";
import { toHex } from "@/lib/color";
import { pickerHsv } from "@/lib/picker/model";
import { commitPickerColor, usePickerStore } from "@/stores/picker-store";
import { pointerDragHandlers } from "./use-pointer-drag";

const STEP = 0.01;
const LARGE_STEP = 0.1;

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
 * The two-dimensional part of the picker: saturation runs left to right and
 * brightness bottom to top, for the hue chosen on the hue slider.
 */
export function ColorArea() {
  const hue = usePickerStore((state) => state.value.hue);
  const saturation = usePickerStore((state) => state.value.saturation);
  const brightness = usePickerStore((state) => pickerHsv(state.value).v);
  const hex = usePickerStore((state) => toHex(state.value.color));
  const setHsv = usePickerStore((state) => state.setHsv);
  const thumb = useRef<HTMLDivElement>(null);

  const drag = pointerDragHandlers({
    onDrag: ({ x, y }) => setHsv({ s: x, v: 1 - y }),
    onEnd: commitPickerColor,
  });

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!HANDLED_KEYS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const step = event.shiftKey ? LARGE_STEP : STEP;
    switch (event.key) {
      case "ArrowLeft":
        return setHsv({ s: saturation - step });
      case "ArrowRight":
        return setHsv({ s: saturation + step });
      case "ArrowUp":
        return setHsv({ v: brightness + step });
      case "ArrowDown":
        return setHsv({ v: brightness - step });
      case "Home":
        return setHsv({ s: 0 });
      case "End":
        return setHsv({ s: 1 });
      case "PageUp":
        return setHsv({ v: brightness + LARGE_STEP });
      case "PageDown":
        return setHsv({ v: brightness - LARGE_STEP });
    }
  }

  function handleKeyUp(event: KeyboardEvent<HTMLDivElement>) {
    if (HANDLED_KEYS.has(event.key)) commitPickerColor();
  }

  return (
    <div
      className="border-line relative aspect-[4/3] max-h-[min(26rem,55vh)] w-full cursor-crosshair touch-none rounded-lg border select-none"
      style={{
        // The pure hue, with white fading in from the left and black from the
        // bottom: the standard saturation and brightness plane.
        backgroundColor: `hsl(${hue} 100% 50%)`,
        backgroundImage:
          "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
      }}
      {...drag}
      onPointerDown={(event) => {
        drag.onPointerDown(event);
        // Keep keyboard control with the thumb after a click or tap.
        thumb.current?.focus({ preventScroll: true });
      }}
    >
      <div
        ref={thumb}
        role="slider"
        tabIndex={0}
        aria-label="Saturation and brightness"
        aria-roledescription="2D slider"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(saturation * 100)}
        aria-valuetext={`Saturation ${Math.round(saturation * 100)}%, brightness ${Math.round(brightness * 100)}%`}
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        className="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white pointer-coarse:size-8"
        style={{
          left: `${saturation * 100}%`,
          top: `${(1 - brightness) * 100}%`,
          backgroundColor: hex,
          // A dark hairline keeps the white ring visible on light colors.
          boxShadow: "0 0 0 1px rgb(0 0 0 / 0.55)",
        }}
      />
    </div>
  );
}
