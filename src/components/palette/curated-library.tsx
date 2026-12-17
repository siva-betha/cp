"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import {
  CURATED_MOODS,
  CURATED_PALETTES,
  PALETTE_USES,
  type CuratedMood,
  type PaletteUse,
} from "@/data/palettes";
import { fromHex, readableTextOn, toCss } from "@/lib/color";
import { encodePaletteSlug } from "@/lib/palette";
import { useSavedStore } from "@/stores/saved-store";

export function CuratedLibrary() {
  const [query, setQuery] = useState("");
  const [selectedUse, setSelectedUse] = useState<PaletteUse | "all">("all");
  const [selectedMood, setSelectedMood] = useState<CuratedMood | "all">("all");
  const [savedId, setSavedId] = useState<string | null>(null);
  const savePalette = useSavedStore((s) => s.savePalette);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CURATED_PALETTES.filter((p) => {
      if (selectedUse !== "all" && !p.use.includes(selectedUse)) return false;
      if (selectedMood !== "all" && !p.mood.includes(selectedMood)) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [query, selectedMood, selectedUse]);

  return (
    <div className="flex flex-col gap-6">
      <div className="border-line bg-surface flex flex-wrap items-end gap-3 rounded-xl border p-3">
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="text-muted text-xs font-medium">Search</span>
          <TextInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name..."
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-muted text-xs font-medium">Use</span>
          <select
            value={selectedUse}
            onChange={(e) =>
              setSelectedUse(e.target.value as PaletteUse | "all")
            }
            className="border-line bg-canvas text-fg h-9 rounded-md border px-2.5 text-sm"
          >
            <option value="all">All uses</option>
            {PALETTE_USES.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-muted text-xs font-medium">Mood</span>
          <select
            value={selectedMood}
            onChange={(e) =>
              setSelectedMood(e.target.value as CuratedMood | "all")
            }
            className="border-line bg-canvas text-fg h-9 rounded-md border px-2.5 text-sm"
          >
            <option value="all">All moods</option>
            {CURATED_MOODS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-muted text-sm">
        Showing {filtered.length} of {CURATED_PALETTES.length} palettes
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((palette) => {
          const slug = encodePaletteSlug(palette.colors);
          const isSaved = savedId === palette.id;
          return (
            <div
              key={palette.id}
              className="border-line bg-surface flex flex-col gap-3 rounded-xl border p-3"
            >
              <div className="border-line flex h-24 overflow-hidden rounded-lg border">
                {palette.colors.map((hex, i) => {
                  const color = fromHex(hex);
                  return (
                    <Link
                      key={`${palette.id}-${i}`}
                      href={`/?c=${hex.slice(1)}`}
                      className="flex flex-1 items-end justify-center p-1 font-mono text-[10px] transition-all hover:flex-[1.5]"
                      style={{
                        backgroundColor: toCss(color),
                        color: readableTextOn(color),
                      }}
                    >
                      <span className="tabular truncate">{hex}</span>
                    </Link>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold">
                    {palette.name}
                  </h2>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {palette.use.map((u) => (
                      <Badge key={u} variant="neutral">
                        {u}
                      </Badge>
                    ))}
                    {palette.mood.map((m) => (
                      <Badge key={m} variant="neutral">
                        {m}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      savePalette(palette.name, palette.colors);
                      setSavedId(palette.id);
                      window.setTimeout(() => setSavedId(null), 1500);
                    }}
                  >
                    {isSaved ? (
                      <Check aria-hidden="true" className="text-success size-4" />
                    ) : (
                      <Bookmark aria-hidden="true" className="size-4" />
                    )}
                    <span>{isSaved ? "Saved" : "Save"}</span>
                  </Button>
                  <Link
                    href={`/palette?colors=${slug}`}
                    className="border-line bg-raised hover:bg-hover inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-medium"
                  >
                    Edit
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
