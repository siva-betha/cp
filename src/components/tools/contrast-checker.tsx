"use client";

import { useState } from "react";
import { ArrowLeftRight, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import {
  apcaContrast,
  contrastRatio,
  fromHex,
  parseColor,
  toCss,
  toHex,
  toOklch,
  toSrgb,
  type Hex,
} from "@/lib/color";

function suggestPassingHex(fgHex: Hex, bgHex: Hex, targetRatio = 4.5): Hex | null {
  const fg = toOklch(fromHex(fgHex));
  const bg = fromHex(bgHex);
  const bgOklch = toOklch(bg);

  // Search lightness in the direction away from background lightness.
  const goDarker = bgOklch.l > 0.5;
  for (let step = 0; step <= 100; step += 1) {
    const l = goDarker ? Math.max(0, fg.l - step * 0.01) : Math.min(1, fg.l + step * 0.01);
    const candidate = toSrgb({ ...fg, l, alpha: 1 });
    if (contrastRatio(candidate, bg) >= targetRatio) {
      return toHex(candidate);
    }
  }
  return null;
}

export function ContrastChecker() {
  const [fgText, setFgText] = useState("#111827");
  const [bgText, setBgText] = useState("#ffffff");

  const fgColor = parseColor(fgText) ?? fromHex("#111827");
  const bgColor = parseColor(bgText) ?? fromHex("#ffffff");
  const fgHex = toHex(fgColor);
  const bgHex = toHex(bgColor);

  const ratio = contrastRatio(fgColor, bgColor);
  const lc = apcaContrast(fgColor, bgColor);
  const absLc = Math.abs(lc);

  const aaNormal = ratio >= 4.5;
  const aaLarge = ratio >= 3;
  const aaaNormal = ratio >= 7;
  const aaaLarge = ratio >= 4.5;
  const suggestion = !aaNormal ? suggestPassingHex(fgHex, bgHex, 4.5) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="border-line bg-surface grid grid-cols-1 gap-4 rounded-xl border p-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <label className="flex flex-col gap-1.5">
          <span className="text-muted text-xs font-medium">Foreground (text)</span>
          <div className="flex items-center gap-2">
            <span
              className="border-line size-9 shrink-0 rounded-md border"
              style={{ backgroundColor: fgHex }}
            />
            <TextInput
              mono
              value={fgText}
              onChange={(e) => setFgText(e.target.value)}
            />
          </div>
        </label>

        <Button
          variant="secondary"
          onClick={() => {
            setFgText(bgHex);
            setBgText(fgHex);
          }}
          aria-label="Swap foreground and background"
        >
          <ArrowLeftRight aria-hidden="true" className="size-4" />
          <span>Swap</span>
        </Button>

        <label className="flex flex-col gap-1.5">
          <span className="text-muted text-xs font-medium">Background</span>
          <div className="flex items-center gap-2">
            <span
              className="border-line size-9 shrink-0 rounded-md border"
              style={{ backgroundColor: bgHex }}
            />
            <TextInput
              mono
              value={bgText}
              onChange={(e) => setBgText(e.target.value)}
            />
          </div>
        </label>
      </div>

      <div
        className="border-line flex flex-col gap-3 rounded-xl border p-6"
        style={{ backgroundColor: toCss(bgColor), color: toCss(fgColor) }}
      >
        <p className="text-2xl font-semibold">
          The quick brown fox jumps over the lazy dog
        </p>
        <p className="text-sm">
          Body text preview at 14px. Readable contrast ensures every visitor can
          scan headings, labels, and long-form copy without strain.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="border-line bg-surface flex flex-col gap-3 rounded-xl border p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-medium">WCAG 2.2 Contrast Ratio</h2>
            <span className="font-mono tabular text-2xl font-semibold">
              {ratio.toFixed(2)}:1
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="flex items-center justify-between rounded-md border border-line px-3 py-2">
              <span>AA Normal (4.5:1)</span>
              <Badge variant={aaNormal ? "success" : "error"}>
                {aaNormal ? "Pass" : "Fail"}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-md border border-line px-3 py-2">
              <span>AA Large (3.0:1)</span>
              <Badge variant={aaLarge ? "success" : "error"}>
                {aaLarge ? "Pass" : "Fail"}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-md border border-line px-3 py-2">
              <span>AAA Normal (7.0:1)</span>
              <Badge variant={aaaNormal ? "success" : "error"}>
                {aaaNormal ? "Pass" : "Fail"}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-md border border-line px-3 py-2">
              <span>AAA Large (4.5:1)</span>
              <Badge variant={aaaLarge ? "success" : "error"}>
                {aaaLarge ? "Pass" : "Fail"}
              </Badge>
            </div>
          </div>

          {suggestion ? (
            <div className="border-line bg-raised flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
              <div className="flex items-center gap-2">
                <Sparkles aria-hidden="true" className="size-4" />
                <span>
                  Nearest AA passing foreground:{" "}
                  <code className="font-mono tabular font-semibold">
                    {suggestion}
                  </code>
                </span>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => setFgText(suggestion)}
              >
                Apply
              </Button>
            </div>
          ) : null}
        </div>

        <div className="border-line bg-surface flex flex-col gap-3 rounded-xl border p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-medium">APCA Contrast (Lc)</h2>
            <span className="font-mono tabular text-2xl font-semibold">
              Lc {lc.toFixed(1)}
            </span>
          </div>
          <p className="text-muted text-xs">
            Calculated with unmodified <code>apca-w3</code> from the WCAG 3
            working draft (informational, not a conformance criterion).
          </p>
          <div className="grid grid-cols-1 gap-2 text-sm">
            <div className="border-line flex items-center justify-between rounded-md border px-3 py-2">
              <span>Body text (|Lc| ≥ 75)</span>
              <Badge variant={absLc >= 75 ? "success" : "neutral"}>
                {absLc >= 75 ? "Suitable" : "Low"}
              </Badge>
            </div>
            <div className="border-line flex items-center justify-between rounded-md border px-3 py-2">
              <span>Large / headings (|Lc| ≥ 45)</span>
              <Badge variant={absLc >= 45 ? "success" : "neutral"}>
                {absLc >= 45 ? "Suitable" : "Low"}
              </Badge>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
