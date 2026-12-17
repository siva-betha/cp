"use client";

import { SwatchButton } from "@/components/color/swatch-button";
import { Button } from "@/components/ui/button";
import { decodeColorParam, formatHex } from "@/lib/color";
import { usePersistHydrated } from "@/stores/persist";
import { pickColor } from "@/stores/picker-store";
import { useRecentColorsStore } from "@/stores/recent-colors-store";

export function RecentColors() {
  const hydrated = usePersistHydrated(useRecentColorsStore);
  const entries = useRecentColorsStore((state) => state.colors);
  const clear = useRecentColorsStore((state) => state.clear);

  if (!hydrated || entries.length === 0) {
    return (
      <section aria-labelledby="recent-colors-heading" className="flex flex-col gap-2">
        <h2 id="recent-colors-heading" className="text-sm font-medium">
          Recent colors
        </h2>
        <p className="text-muted text-sm">
          Colors you pick or edit appear here in this browser.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="recent-colors-heading" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="recent-colors-heading" className="text-sm font-medium">
          Recent colors
        </h2>
        <Button variant="ghost" size="sm" onClick={clear}>
          Clear
        </Button>
      </div>
      <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 md:grid-cols-12">
        {entries.map((param) => {
          const color = decodeColorParam(param);
          if (!color) return null;
          return (
            <SwatchButton
              key={param}
              color={color}
              label={`Recent color ${formatHex(color)}`}
              onPick={pickColor}
            />
          );
        })}
      </div>
    </section>
  );
}
