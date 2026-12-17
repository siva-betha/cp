"use client";

import { useState } from "react";
import { TextInput } from "@/components/ui/text-input";
import { estimateLrv, fromHex, parseColor, toHex } from "@/lib/color";

export function InteriorsPreview() {
  const [dominantText, setDominantText] = useState("#f3efe6");
  const [secondaryText, setSecondaryText] = useState("#4a5d4e");
  const [accentText, setAccentText] = useState("#c86d51");

  const dominant = parseColor(dominantText) ?? fromHex("#f3efe6");
  const secondary = parseColor(secondaryText) ?? fromHex("#4a5d4e");
  const accent = parseColor(accentText) ?? fromHex("#c86d51");

  const domHex = toHex(dominant);
  const secHex = toHex(secondary);
  const accHex = toHex(accent);

  return (
    <div className="flex flex-col gap-6">
      <div className="border-line bg-surface grid grid-cols-1 gap-4 rounded-xl border p-4 sm:grid-cols-3">
        {[
          ["60% Dominant (Walls)", dominantText, setDominantText, domHex, estimateLrv(dominant)],
          ["30% Secondary (Furniture / Trim)", secondaryText, setSecondaryText, secHex, estimateLrv(secondary)],
          ["10% Accent (Cushions / Art)", accentText, setAccentText, accHex, estimateLrv(accent)],
        ].map(([label, val, setter, hex, lrv]) => (
          <label key={label as string} className="flex flex-col gap-1.5">
            <span className="text-muted text-xs font-medium">
              {label as string}
            </span>
            <div className="flex items-center gap-2">
              <span
                className="border-line size-9 shrink-0 rounded-md border"
                style={{ backgroundColor: hex as string }}
              />
              <TextInput
                mono
                value={val as string}
                onChange={(e) =>
                  (setter as (v: string) => void)(e.target.value)
                }
              />
            </div>
            <span className="text-muted font-mono tabular text-xs">
              Estimated LRV: {lrv as number}
            </span>
          </label>
        ))}
      </div>

      <div className="border-line bg-surface overflow-hidden rounded-xl border p-4">
        <svg
          viewBox="0 0 800 420"
          role="img"
          aria-label="Living room 60-30-10 color preview"
          className="h-auto w-full rounded-lg"
        >
          {/* Back wall (60% dominant) */}
          <rect x="0" y="0" width="800" height="310" fill={domHex} />
          {/* Floor */}
          <rect x="0" y="310" width="800" height="110" fill="#d8cfc2" />
          {/* Framed art (10% accent) */}
          <rect
            x="330"
            y="60"
            width="140"
            height="100"
            rx="4"
            fill={accHex}
            stroke="#222"
            strokeOpacity="0.15"
            strokeWidth="4"
          />
          {/* Sofa (30% secondary) */}
          <rect x="190" y="210" width="420" height="110" rx="14" fill={secHex} />
          <rect x="210" y="185" width="380" height="45" rx="10" fill={secHex} />
          {/* Accent cushions (10% accent) */}
          <rect x="235" y="215" width="52" height="44" rx="8" fill={accHex} />
          <rect x="513" y="215" width="52" height="44" rx="8" fill={accHex} />
        </svg>
      </div>

      <div className="border-line bg-surface rounded-xl border p-4 text-xs">
        <p className="font-medium">Screen vs. paint note</p>
        <p className="text-muted mt-1">
          LRV (Light Reflectance Value, 0–100) is estimated from CIE relative
          luminance (Y). Physical paint LRV is measured under controlled
          lighting and varies with sheen and substrate—always test physical
          paint samples in the room before ordering.
        </p>
      </div>
    </div>
  );
}
