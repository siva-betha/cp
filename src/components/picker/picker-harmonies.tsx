"use client";

import { useState } from "react";
import { SwatchButton } from "@/components/color/swatch-button";
import { Button } from "@/components/ui/button";
import {
  HARMONIES,
  allHarmonies,
  formatHex,
  type HarmonyWheel,
} from "@/lib/color";
import { pickColor, useCurrentColor } from "@/stores/picker-store";

export function PickerHarmonies() {
  const color = useCurrentColor();
  const [wheel, setWheel] = useState<HarmonyWheel>("perceptual");
  const results = allHarmonies(color, wheel);

  return (
    <section aria-labelledby="harmonies-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="harmonies-heading" className="text-sm font-medium">
          Harmonies
        </h2>
        <div
          role="group"
          aria-label="Color wheel"
          className="border-line bg-surface inline-flex rounded-md border p-0.5"
        >
          <Button
            size="sm"
            variant={wheel === "perceptual" ? "primary" : "ghost"}
            onClick={() => setWheel("perceptual")}
          >
            Perceptual (OKLCH)
          </Button>
          <Button
            size="sm"
            variant={wheel === "classic" ? "primary" : "ghost"}
            onClick={() => setWheel("classic")}
          >
            Classic (HSL)
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {results.map((result) => {
          const spec = HARMONIES.find((h) => h.id === result.id);
          if (!spec) return null;
          return (
            <div
              key={result.id}
              className="border-line bg-surface flex flex-col gap-2.5 rounded-lg border p-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-medium">{spec.label}</h3>
                {result.achromatic ? (
                  <span className="text-muted text-xs">
                    Neutral base (minimal hue)
                  </span>
                ) : null}
              </div>
              <p className="text-muted text-xs">{spec.description}</p>
              <div className="grid grid-cols-5 gap-2">
                {result.colors.map((swatch, index) => (
                  <SwatchButton
                    key={`${result.id}-${index}-${formatHex(swatch)}`}
                    color={swatch}
                    label={`${spec.label} ${index + 1}`}
                    current={index === result.baseIndex}
                    onPick={pickColor}
                    showValue
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
