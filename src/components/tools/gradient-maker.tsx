"use client";

import { useState } from "react";
import { Check, Copy, Download, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { TextInput } from "@/components/ui/text-input";
import { fromHex, parseColor, toHex, type Hex } from "@/lib/color";

type GradientType = "linear" | "radial" | "conic" | "mesh";

interface Stop {
  id: string;
  color: Hex;
  position: number;
}

const DEFAULT_STOPS: Stop[] = [
  { id: "s1", color: "#3b82f6", position: 0 },
  { id: "s2", color: "#8b5cf6", position: 50 },
  { id: "s3", color: "#ec4899", position: 100 },
];

function buildGradientCss(
  type: GradientType,
  angle: number,
  stops: readonly Stop[],
): string {
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  const stopList = sorted.map((s) => `${s.color} ${s.position}%`).join(", ");

  if (type === "linear") return `linear-gradient(${angle}deg, ${stopList})`;
  if (type === "radial") return `radial-gradient(circle at center, ${stopList})`;
  if (type === "conic") return `conic-gradient(from ${angle}deg, ${stopList})`;

  // Mesh: layered radial gradients (CSS approximation)
  const positions = [
    "20% 25%",
    "80% 25%",
    "75% 80%",
    "25% 75%",
    "50% 50%",
  ];
  const layers = sorted.slice(0, 5).map((s, i) => {
    const pos = positions[i % positions.length]!;
    return `radial-gradient(at ${pos}, ${s.color} 0px, transparent 58%)`;
  });
  return `${layers.join(", ")}, ${sorted[0]?.color ?? "#3b82f6"}`;
}

export function GradientMaker() {
  const [type, setType] = useState<GradientType>("linear");
  const [angle, setAngle] = useState(135);
  const [stops, setStops] = useState<Stop[]>(DEFAULT_STOPS);
  const [copied, setCopied] = useState(false);

  const cssValue = buildGradientCss(type, angle, stops);
  const cssRule = `background: ${cssValue};`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(cssRule);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard errors.
    }
  }

  function handleDownloadPng() {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sorted = [...stops].sort((a, b) => a.position - b.position);
    if (type === "linear" || type === "conic") {
      const rad = ((angle - 90) * Math.PI) / 180;
      const x1 = 600 - Math.cos(rad) * 600;
      const y1 = 400 - Math.sin(rad) * 400;
      const x2 = 600 + Math.cos(rad) * 600;
      const y2 = 400 + Math.sin(rad) * 400;
      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      for (const s of sorted) grad.addColorStop(s.position / 100, s.color);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1200, 800);
    } else {
      ctx.fillStyle = sorted[0]?.color ?? "#3b82f6";
      ctx.fillRect(0, 0, 1200, 800);
      const grad = ctx.createRadialGradient(600, 400, 0, 600, 400, 650);
      for (const s of sorted) grad.addColorStop(s.position / 100, s.color);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1200, 800);
    }

    const link = document.createElement("a");
    link.download = `gradient-${type}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <div className="flex flex-col gap-6">
      <div
        role="img"
        aria-label={`${type} gradient preview`}
        className="border-line h-64 w-full rounded-xl border sm:h-80"
        style={{ background: cssValue }}
      />

      {type === "mesh" ? (
        <p className="text-muted text-xs">
          Mesh gradients are rendered using layered CSS radial gradients (an
          approximation of a true 2D mesh) so the output works directly in CSS.
        </p>
      ) : null}

      <div className="border-line bg-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["linear", "radial", "conic", "mesh"] as const).map((t) => (
            <Button
              key={t}
              size="sm"
              variant={type === t ? "primary" : "secondary"}
              onClick={() => setType(t)}
              className="capitalize"
            >
              {t}
            </Button>
          ))}
        </div>

        {type === "linear" || type === "conic" ? (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted text-xs font-medium">
              Angle: {angle}°
            </span>
            <input
              type="range"
              min={0}
              max={360}
              value={angle}
              onChange={(e) => setAngle(Number(e.target.value))}
              aria-label="Gradient angle"
            />
          </label>
        ) : null}

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={stops.length >= 6}
            onClick={() =>
              setStops((prev) => [
                ...prev,
                {
                  id: `s-${prev.length}-${prev[prev.length - 1]?.color.slice(1) ?? "00"}`,
                  color: "#10b981",
                  position: 75,
                },
              ])
            }
          >
            <Plus aria-hidden="true" className="size-4" />
            <span>Add stop</span>
          </Button>
          <Button size="sm" variant="secondary" onClick={handleDownloadPng}>
            <Download aria-hidden="true" className="size-4" />
            <span>PNG</span>
          </Button>
          <Button size="sm" variant="primary" onClick={handleCopy}>
            {copied ? (
              <Check aria-hidden="true" className="size-4" />
            ) : (
              <Copy aria-hidden="true" className="size-4" />
            )}
            <span>{copied ? "Copied CSS" : "Copy CSS"}</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {stops.map((stop, index) => (
          <div
            key={stop.id}
            className="border-line bg-surface flex items-center gap-2 rounded-lg border p-2.5"
          >
            <span
              className="border-line size-8 shrink-0 rounded-md border"
              style={{ backgroundColor: stop.color }}
            />
            <TextInput
              mono
              value={stop.color}
              aria-label={`Stop ${index + 1} color`}
              onChange={(e) => {
                const val = e.target.value;
                const parsed = parseColor(val);
                setStops((prev) =>
                  prev.map((s) =>
                    s.id === stop.id
                      ? { ...s, color: parsed ? toHex(parsed) : fromHex(s.color) && s.color }
                      : s,
                  ),
                );
              }}
              className="w-24"
            />
            <input
              type="range"
              min={0}
              max={100}
              value={stop.position}
              aria-label={`Stop ${index + 1} position`}
              onChange={(e) => {
                const pos = Number(e.target.value);
                setStops((prev) =>
                  prev.map((s) =>
                    s.id === stop.id ? { ...s, position: pos } : s,
                  ),
                );
              }}
              className="min-w-0 flex-1"
            />
            <span className="font-mono tabular text-muted w-9 text-right text-xs">
              {stop.position}%
            </span>
            {stops.length > 2 ? (
              <IconButton
                label={`Remove stop ${index + 1}`}
                size="sm"
                onClick={() =>
                  setStops((prev) => prev.filter((s) => s.id !== stop.id))
                }
              >
                <Trash2 aria-hidden="true" className="size-4" />
              </IconButton>
            ) : null}
          </div>
        ))}
      </div>

      <pre className="border-line bg-surface font-mono overflow-x-auto rounded-xl border p-4 text-xs">
        <code>{cssRule}</code>
      </pre>
    </div>
  );
}
