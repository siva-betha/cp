"use client";

import { formatHex, isInGamut, toCss } from "@/lib/color";
import { useCurrentColor } from "@/stores/picker-store";

/** The current color as a large swatch, with a note when sRGB cannot show it. */
export function ColorPreview() {
  const color = useCurrentColor();
  const inSrgb = isInGamut(color, "srgb");
  const inP3 = inSrgb || isInGamut(color, "p3");
  return (
    <div className="flex flex-col gap-2">
      <div
        role="img"
        aria-label={`Current color ${formatHex(color)}`}
        className="checkerboard border-line h-20 overflow-hidden rounded-lg border"
      >
        {/* The color in its own space, so a wide-gamut screen shows it fully. */}
        <div className="size-full" style={{ backgroundColor: toCss(color) }} />
      </div>
      {inSrgb ? null : (
        <p className="text-muted text-sm">
          {inP3
            ? "This color is outside sRGB but inside Display P3. Hex and RGB values show the nearest sRGB color."
            : "This color is outside sRGB and Display P3. Hex and RGB values show the nearest sRGB color."}
        </p>
      )}
    </div>
  );
}
