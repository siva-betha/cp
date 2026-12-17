"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import {
  MATERIAL_PALETTE,
  TAILWIND_PALETTE,
  type LibraryFamily,
} from "@/data/color-libraries";
import {
  CSS_NAMED_COLORS,
  fromHex,
  readableTextOn,
  toCss,
  toHex,
  toSrgb,
} from "@/lib/color";

type ExploreTab = "css" | "tailwind" | "material" | "spectrum";

const SPECTRUM_HUES = Array.from({ length: 24 }, (_, i) => i * 15);
const SPECTRUM_STEPS = [0.92, 0.82, 0.7, 0.58, 0.45, 0.32];

function FamilyGrid({
  families,
  query,
}: {
  families: readonly LibraryFamily[];
  query: string;
}) {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? families.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.swatches.some((s) => s.hex.includes(q)),
      )
    : families;

  return (
    <div className="flex flex-col gap-4">
      {filtered.map((family) => (
        <section key={family.name} className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">{family.name}</h2>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-11">
            {family.swatches.map((swatch) => {
              const color = fromHex(swatch.hex);
              return (
                <Link
                  key={`${family.name}-${swatch.step}`}
                  href={`/?c=${swatch.hex.slice(1)}`}
                  className="border-line flex min-h-14 flex-col justify-between rounded-md border p-1.5 font-mono text-[10px] transition-transform hover:-translate-y-0.5"
                  style={{
                    backgroundColor: toCss(color),
                    color: readableTextOn(color),
                  }}
                >
                  <span className="font-semibold">{swatch.step}</span>
                  <span className="tabular">{swatch.hex}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export function ExploreClient() {
  const [tab, setTab] = useState<ExploreTab>("css");
  const [query, setQuery] = useState("");

  const cssFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CSS_NAMED_COLORS;
    return CSS_NAMED_COLORS.filter(
      (c) => c.name.includes(q) || c.hex.includes(q),
    );
  }, [query]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Color libraries"
          className="border-line bg-surface inline-flex flex-wrap gap-1 rounded-lg border p-1"
        >
          {(
            [
              ["css", `CSS Named (${CSS_NAMED_COLORS.length})`],
              ["tailwind", "Tailwind CSS"],
              ["material", "Material Design"],
              ["spectrum", "Spectrum"],
            ] as const
          ).map(([id, label]) => (
            <Button
              key={id}
              role="tab"
              aria-selected={tab === id}
              size="sm"
              variant={tab === id ? "primary" : "ghost"}
              onClick={() => setTab(id)}
            >
              {label}
            </Button>
          ))}
        </div>

        {tab !== "spectrum" ? (
          <TextInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name or hex..."
            className="w-full sm:w-64"
          />
        ) : null}
      </div>

      {tab === "css" ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {cssFiltered.map((item) => {
            const color = fromHex(item.hex);
            return (
              <Link
                key={item.name}
                href={`/?c=${item.hex.slice(1)}`}
                className="border-line flex min-h-16 flex-col justify-between rounded-lg border p-2 transition-transform hover:-translate-y-0.5"
                style={{
                  backgroundColor: toCss(color),
                  color: readableTextOn(color),
                }}
              >
                <span className="truncate text-xs font-medium">{item.name}</span>
                <span className="font-mono tabular text-[11px]">
                  {item.hex}
                </span>
              </Link>
            );
          })}
        </div>
      ) : null}

      {tab === "tailwind" ? (
        <div className="flex flex-col gap-4">
          <p className="text-muted text-xs">
            Tailwind CSS color palette (MIT License).
          </p>
          <FamilyGrid families={TAILWIND_PALETTE} query={query} />
        </div>
      ) : null}

      {tab === "material" ? (
        <div className="flex flex-col gap-4">
          <p className="text-muted text-xs">
            Material Design color palette (Apache 2.0 License).
          </p>
          <FamilyGrid families={MATERIAL_PALETTE} query={query} />
        </div>
      ) : null}

      {tab === "spectrum" ? (
        <div className="flex flex-col gap-2">
          <p className="text-muted text-xs">
            Perceptual OKLCH spectrum across 24 hues and 6 lightness levels.
          </p>
          <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
            {SPECTRUM_STEPS.flatMap((l) =>
              SPECTRUM_HUES.map((h) => {
                const hex = toHex(
                  toSrgb({ mode: "oklch", l, c: 0.16, h, alpha: 1 }),
                );
                const color = fromHex(hex);
                return (
                  <Link
                    key={`${l}-${h}`}
                    href={`/?c=${hex.slice(1)}`}
                    aria-label={`Hue ${h} lightness ${Math.round(l * 100)}%, ${hex}`}
                    className="border-line flex min-h-11 items-end rounded-sm border p-1 font-mono text-[9px]"
                    style={{
                      backgroundColor: toCss(color),
                      color: readableTextOn(color),
                    }}
                  >
                    <span className="tabular truncate">{hex}</span>
                  </Link>
                );
              }),
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
