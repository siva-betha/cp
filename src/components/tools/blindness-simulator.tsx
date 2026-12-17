"use client";

import { useState } from "react";
import { TextInput } from "@/components/ui/text-input";
import {
  DEFICIENCY_TYPES,
  fromHex,
  parseColor,
  readableTextOn,
  simulateDeficiency,
  toCss,
  toHex,
  type Hex,
} from "@/lib/color";

const DEFAULT_SWATCHES: readonly Hex[] = [
  "#ef4444",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
];

export function BlindnessSimulator() {
  const [input, setInput] = useState(DEFAULT_SWATCHES.join(", "));

  const colors = input
    .split(/[\s,]+/)
    .map((s) => parseColor(s.trim()))
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .slice(0, 8);

  const active = colors.length > 0 ? colors : DEFAULT_SWATCHES.map(fromHex);

  return (
    <div className="flex flex-col gap-6">
      <label className="border-line bg-surface flex flex-col gap-1.5 rounded-xl border p-4">
        <span className="text-muted text-xs font-medium">
          Palette colors (comma or space separated)
        </span>
        <TextInput
          mono
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="#ef4444, #f59e0b, #10b981, #3b82f6"
        />
      </label>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Original (Trichromatic)</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {active.map((c, i) => {
            const hex = toHex(c);
            return (
              <div
                key={`orig-${i}-${hex}`}
                className="border-line flex min-h-20 items-end rounded-lg border p-2.5 font-mono text-xs font-semibold"
                style={{ backgroundColor: toCss(c), color: readableTextOn(c) }}
              >
                <span className="tabular">{hex}</span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {DEFICIENCY_TYPES.map((def) => (
          <section
            key={def.id}
            className="border-line bg-surface flex flex-col gap-3 rounded-xl border p-4"
          >
            <div>
              <h2 className="text-base font-semibold">{def.label}</h2>
              <p className="text-muted text-xs">{def.description}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {active.map((c, i) => {
                const simHex = simulateDeficiency(c, def.id);
                const sim = fromHex(simHex);
                return (
                  <div
                    key={`${def.id}-${i}`}
                    className="border-line flex min-h-20 items-end rounded-lg border p-2 font-mono text-xs font-semibold"
                    style={{
                      backgroundColor: toCss(sim),
                      color: readableTextOn(sim),
                    }}
                  >
                    <span className="tabular">{simHex}</span>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
