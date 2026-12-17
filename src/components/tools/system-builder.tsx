"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import {
  fromHex,
  generateOklchScale,
  parseColor,
  readableTextOn,
  toCss,
  toHex,
} from "@/lib/color";
import { exportCss, exportTailwind } from "@/lib/export";

export function SystemBuilder() {
  const [seedText, setSeedText] = useState("#3b82f6");
  const [tokenName, setTokenName] = useState("brand");
  const [copied, setCopied] = useState<"css" | "tw" | null>(null);

  const seed = parseColor(seedText) ?? fromHex("#3b82f6");
  const scale = generateOklchScale(seed);
  const name = tokenName.trim().toLowerCase().replace(/[^a-z0-9-]/g, "") || "brand";

  const exportItems = scale.map((entry) => ({
    name: String(entry.step),
    hex: entry.hex,
  }));

  async function copyText(kind: "css" | "tw", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      // Ignore clipboard errors.
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="border-line bg-surface flex flex-wrap items-end justify-between gap-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-muted text-xs font-medium">Seed color</span>
            <div className="flex items-center gap-2">
              <span
                className="border-line size-9 rounded-md border"
                style={{ backgroundColor: toHex(seed) }}
              />
              <TextInput
                mono
                value={seedText}
                onChange={(e) => setSeedText(e.target.value)}
                className="w-32"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-muted text-xs font-medium">Token name</span>
            <TextInput
              mono
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              className="w-32"
            />
          </label>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => copyText("css", exportCss(exportItems, name))}
          >
            {copied === "css" ? (
              <Check aria-hidden="true" className="text-success size-4" />
            ) : (
              <Copy aria-hidden="true" className="size-4" />
            )}
            <span>Copy CSS</span>
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => copyText("tw", exportTailwind(exportItems, name))}
          >
            {copied === "tw" ? (
              <Check aria-hidden="true" className="size-4" />
            ) : (
              <Copy aria-hidden="true" className="size-4" />
            )}
            <span>Copy Tailwind @theme</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6 lg:grid-cols-11">
        {scale.map((entry) => {
          const color = fromHex(entry.hex);
          return (
            <Link
              key={entry.step}
              href={`/?c=${entry.hex.slice(1)}`}
              className="border-line flex min-h-24 flex-col justify-between rounded-lg border p-2 font-mono text-xs transition-transform hover:-translate-y-0.5"
              style={{
                backgroundColor: toCss(color),
                color: readableTextOn(color),
              }}
            >
              <span className="font-semibold">{entry.step}</span>
              <span className="tabular">{entry.hex}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
