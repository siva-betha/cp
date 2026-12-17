"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Bookmark, Check, Globe, Palette } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import { fromHex, readableTextOn, toCss, type Hex } from "@/lib/color";
import { encodePaletteSlug } from "@/lib/palette";
import { useSavedStore } from "@/stores/saved-store";

interface ExtractedEntry {
  hex: Hex;
  role: string;
  weight: number;
}

interface ExtractResponse {
  url: string;
  colors: ExtractedEntry[];
  screenshot: string;
}

export function WebsiteExtractor() {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExtractResponse | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const savePalette = useSavedStore((s) => s.savePalette);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = (await res.json()) as Partial<ExtractResponse> & {
        error?: string;
      };
      if (!res.ok || !data.colors) {
        setError(data.error ?? "Failed to extract colors from that URL.");
        setResult(null);
        return;
      }
      setResult({
        url: data.url ?? trimmed,
        colors: data.colors,
        screenshot: data.screenshot ?? "",
      });
    } catch {
      setError("Network error while contacting the extraction service.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const slug =
    result && result.colors.length >= 2
      ? encodePaletteSlug(result.colors.map((c) => c.hex))
      : null;

  return (
    <div className="flex flex-col gap-6">
      <form
        onSubmit={handleSubmit}
        className="border-line bg-surface flex flex-wrap items-end gap-3 rounded-xl border p-4"
      >
        <label className="flex min-w-60 flex-1 flex-col gap-1">
          <span className="text-muted text-xs font-medium">Website URL</span>
          <TextInput
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com"
          />
        </label>
        <Button type="submit" variant="primary" loading={loading}>
          <Globe aria-hidden="true" className="size-4" />
          <span>Extract palette</span>
        </Button>
      </form>

      {error ? (
        <div
          role="alert"
          className="border-error/40 bg-surface text-error rounded-xl border p-4 text-sm"
        >
          {error}
        </div>
      ) : null}

      {result ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Extracted Colors</h2>
              <div className="flex items-center gap-2">
                {result.colors.length >= 2 ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      savePalette(
                        result.url,
                        result.colors.map((c) => c.hex),
                      );
                      setSavedNotice(true);
                      window.setTimeout(() => setSavedNotice(false), 1500);
                    }}
                  >
                    {savedNotice ? (
                      <Check aria-hidden="true" className="text-success size-4" />
                    ) : (
                      <Bookmark aria-hidden="true" className="size-4" />
                    )}
                    <span>{savedNotice ? "Saved" : "Save"}</span>
                  </Button>
                ) : null}
                {slug ? (
                  <Link
                    href={`/palette?colors=${slug}`}
                    className="bg-accent text-on-accent hover:bg-accent/85 inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium"
                  >
                    <Palette aria-hidden="true" className="size-4" />
                    <span>Open in Generator</span>
                  </Link>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {result.colors.map((entry) => {
                const color = fromHex(entry.hex);
                return (
                  <Link
                    key={entry.hex}
                    href={`/?c=${entry.hex.slice(1)}`}
                    className="border-line flex min-h-24 flex-col justify-between rounded-xl border p-3 transition-transform hover:-translate-y-0.5"
                    style={{
                      backgroundColor: toCss(color),
                      color: readableTextOn(color),
                    }}
                  >
                    <Badge variant="neutral" className="w-fit capitalize">
                      {entry.role}
                    </Badge>
                    <span className="font-mono tabular text-sm font-semibold uppercase">
                      {entry.hex}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {result.screenshot ? (
            <div className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold">Page Screenshot</h2>
              <div className="border-line bg-surface overflow-hidden rounded-xl border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={result.screenshot}
                  alt={`Screenshot of ${result.url}`}
                  className="h-auto w-full"
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
