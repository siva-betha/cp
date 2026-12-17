"use client";

import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import { parseColor, toHex } from "@/lib/color";
import {
  exportAse,
  exportCss,
  exportGpl,
  exportScss,
  exportSvg,
  exportTailwind,
  exportTokensJson,
  type ExportColor,
} from "@/lib/export";

type TextFormat = "css" | "scss" | "tailwind" | "json" | "svg" | "gpl";

function downloadBlob(data: BlobPart, filename: string, mime: string) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExportStudio() {
  const [input, setInput] = useState("#264653, #2a9d8f, #e9c46a, #f4a261, #e76f51");
  const [prefix, setPrefix] = useState("brand");
  const [format, setFormat] = useState<TextFormat>("css");
  const [copied, setCopied] = useState(false);

  const items: ExportColor[] = input
    .split(/[\s,]+/)
    .map((s) => parseColor(s.trim()))
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .map((c, i) => ({ name: `${i + 1}`, hex: toHex(c) }));

  const cleanPrefix =
    prefix.trim().toLowerCase().replace(/[^a-z0-9-]/g, "") || "color";

  const code =
    format === "css"
      ? exportCss(items, cleanPrefix)
      : format === "scss"
        ? exportScss(items, cleanPrefix)
        : format === "tailwind"
          ? exportTailwind(items, cleanPrefix)
          : format === "json"
            ? exportTokensJson(items, cleanPrefix)
            : format === "svg"
              ? exportSvg(items)
              : exportGpl(items, cleanPrefix);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard errors.
    }
  }

  function handleDownloadPng() {
    if (items.length === 0) return;
    const width = 160;
    const height = 200;
    const canvas = document.createElement("canvas");
    canvas.width = items.length * width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    items.forEach((item, i) => {
      ctx.fillStyle = item.hex;
      ctx.fillRect(i * width, 0, width, height);
    });
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${cleanPrefix}-palette.png`, "image/png");
    });
  }

  async function handleDownloadPdf() {
    const { exportPdf } = await import("@/lib/export/pdf");
    const bytes = await exportPdf(items, `${cleanPrefix} palette`);
    downloadBlob(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      `${cleanPrefix}-palette.pdf`,
      "application/pdf",
    );
  }

  function handleDownloadAse() {
    const bytes = exportAse(items);
    downloadBlob(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      `${cleanPrefix}-palette.ase`,
      "application/octet-stream",
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="border-line bg-surface grid grid-cols-1 gap-4 rounded-xl border p-4 sm:grid-cols-[1fr_12rem]">
        <label className="flex flex-col gap-1">
          <span className="text-muted text-xs font-medium">
            Colors (comma or space separated)
          </span>
          <TextInput
            mono
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted text-xs font-medium">Prefix / Name</span>
          <TextInput
            mono
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["css", "CSS"],
              ["scss", "SCSS"],
              ["tailwind", "Tailwind"],
              ["json", "JSON Tokens"],
              ["svg", "SVG"],
              ["gpl", "GIMP (.gpl)"],
            ] as const
          ).map(([id, label]) => (
            <Button
              key={id}
              size="sm"
              variant={format === id ? "primary" : "secondary"}
              onClick={() => setFormat(id)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={handleDownloadPng}>
            <Download aria-hidden="true" className="size-4" />
            <span>PNG</span>
          </Button>
          <Button size="sm" variant="secondary" onClick={handleDownloadPdf}>
            <Download aria-hidden="true" className="size-4" />
            <span>PDF</span>
          </Button>
          <Button size="sm" variant="secondary" onClick={handleDownloadAse}>
            <Download aria-hidden="true" className="size-4" />
            <span>ASE</span>
          </Button>
          <Button size="sm" variant="primary" onClick={handleCopy}>
            {copied ? (
              <Check aria-hidden="true" className="size-4" />
            ) : (
              <Copy aria-hidden="true" className="size-4" />
            )}
            <span>{copied ? "Copied" : "Copy"}</span>
          </Button>
        </div>
      </div>

      <pre className="border-line bg-surface font-mono overflow-x-auto rounded-xl border p-4 text-xs">
        <code>{code}</code>
      </pre>
    </div>
  );
}
