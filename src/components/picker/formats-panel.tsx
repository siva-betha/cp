"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/icon-button";
import { NumberInput } from "@/components/ui/number-input";
import {
  FORMATS,
  formatColor,
  fromChannels,
  getChannels,
  isInGamut,
  type FormatId,
  type FormatSpec,
} from "@/lib/color";
import {
  commitPickerColor,
  useCurrentColor,
  usePickerStore,
} from "@/stores/picker-store";

function FormatRow({ spec }: { spec: FormatSpec }) {
  const color = useCurrentColor();
  const setColor = usePickerStore((state) => state.setColor);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const formatted = formatColor(color, spec.id);
  const inSrgb = isInGamut(color, "srgb");
  const channels = spec.channels.length > 0 ? getChannels(color, spec.id) : [];

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  }

  function handleChannelChange(index: number, nextValue: number) {
    if (spec.id === "hex") return;
    const next = [...channels];
    next[index] = nextValue;
    setColor(fromChannels(spec.id, next, color.alpha));
  }

  return (
    <div className="border-line bg-surface flex flex-col rounded-lg border">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex items-center gap-1.5 sm:w-28 sm:shrink-0">
            <span className="text-xs font-semibold tracking-wide uppercase">
              {spec.label}
            </span>
            {spec.approximate ? (
              <Badge variant="neutral">Approx</Badge>
            ) : null}
            {spec.srgbOnly && !inSrgb ? (
              <Badge variant="neutral">sRGB</Badge>
            ) : null}
          </div>
          <code className="font-mono tabular text-fg truncate text-sm">
            {formatted}
          </code>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <IconButton
            label={copied ? `Copied ${spec.label}` : `Copy ${spec.label}`}
            size="sm"
            onClick={handleCopy}
          >
            {copied ? (
              <Check aria-hidden="true" className="text-success size-4" />
            ) : (
              <Copy aria-hidden="true" className="size-4" />
            )}
          </IconButton>

          {spec.channels.length > 0 ? (
            <IconButton
              label={
                expanded
                  ? `Hide ${spec.label} channel inputs`
                  : `Edit ${spec.label} channels`
              }
              aria-expanded={expanded}
              size="sm"
              onClick={() => setExpanded((open) => !open)}
            >
              {expanded ? (
                <ChevronUp aria-hidden="true" className="size-4" />
              ) : (
                <ChevronDown aria-hidden="true" className="size-4" />
              )}
            </IconButton>
          ) : null}
        </div>
      </div>

      {expanded && spec.channels.length > 0 ? (
        <div className="border-line grid grid-cols-3 gap-2 border-t px-3 py-2.5 sm:grid-cols-4">
          {spec.channels.map((ch, index) => (
            <label key={ch.key} className="flex flex-col gap-1">
              <span className="text-muted text-xs font-medium">{ch.name}</span>
              <NumberInput
                aria-label={`${spec.label} ${ch.name}`}
                value={channels[index] ?? 0}
                min={ch.min}
                max={ch.max}
                step={ch.step}
                decimals={ch.decimals}
                unit={ch.unit}
                wrap={ch.wraps}
                onChange={(next) => handleChannelChange(index, next)}
                onCommit={commitPickerColor}
              />
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function FormatsPanel({
  formats = FORMATS.map((f) => f.id),
}: {
  formats?: readonly FormatId[];
}) {
  const specs = FORMATS.filter((spec) => formats.includes(spec.id));
  return (
    <section aria-labelledby="formats-heading" className="flex flex-col gap-3">
      <h2 id="formats-heading" className="text-sm font-medium">
        Formats
      </h2>
      <div className="flex flex-col gap-2">
        {specs.map((spec) => (
          <FormatRow key={spec.id} spec={spec} />
        ))}
      </div>
    </section>
  );
}
