"use client";

import { useEffect, useState } from "react";
import { SwatchButton } from "@/components/color/swatch-button";
import { Badge } from "@/components/ui/badge";
import {
  cssColorName,
  fromHex,
  loadColorNames,
  type ColorNameIndex,
} from "@/lib/color";
import { pickColor, useCurrentColor } from "@/stores/picker-store";

export function PickerNames() {
  const color = useCurrentColor();
  const [index, setIndex] = useState<ColorNameIndex | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadColorNames()
      .then((loaded) => {
        if (!cancelled) setIndex(loaded);
      })
      .catch(() => {
        // Optional descriptive names; CSS name still works if chunk fails.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cssName = cssColorName(color);
  const nearest = index ? index.nearest(color, 3) : [];

  return (
    <section aria-labelledby="color-names-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="color-names-heading" className="text-sm font-medium">
          Color names
        </h2>
        {cssName ? (
          <Badge variant="strong">CSS: {cssName}</Badge>
        ) : null}
      </div>

      {nearest.length > 0 ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {nearest.map((match) => (
            <div
              key={`${match.name}-${match.hex}`}
              className="border-line bg-surface flex items-center gap-3 rounded-lg border p-2"
            >
              <div className="w-12 shrink-0">
                <SwatchButton
                  color={fromHex(match.hex)}
                  label={match.name}
                  onPick={pickColor}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{match.name}</p>
                <p className="text-muted font-mono tabular text-xs">
                  {match.hex}
                  {match.exact ? " · Exact" : ""}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-muted text-sm">Loading descriptive color names...</p>
      )}
    </section>
  );
}
