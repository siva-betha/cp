"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatHex, randomColor, toHex } from "@/lib/color";
import { registerCommands } from "@/stores/command-store";
import { pickColor, useCurrentHex, usePickerStore } from "@/stores/picker-store";
import { AlphaSlider } from "./alpha-slider";
import { ColorArea } from "./color-area";
import { ColorInput } from "./color-input";
import { ColorPreview } from "./color-preview";
import { EyeDropperButton } from "./eyedropper-button";
import { FormatsPanel } from "./formats-panel";
import { HueSlider } from "./hue-slider";
import { PasteColorHandler } from "./paste-handler";
import { PickerHarmonies } from "./picker-harmonies";
import { PickerNames } from "./picker-names";
import { PickerUrlSync } from "./picker-url-sync";
import { PickerVariations } from "./picker-variations";
import { RecentColors } from "./recent-colors";

export function PickerWorkspace() {
  const router = useRouter();
  const hex = useCurrentHex();
  const hexDigits = hex.slice(1);

  useEffect(() => {
    return registerCommands([
      {
        id: "color.random",
        title: "Random color",
        group: "Color",
        shortcut: "r",
        keywords: ["shuffle", "randomize", "new"],
        run: () => pickColor(randomColor(Math.random)),
      },
      {
        id: "color.copy-hex",
        title: "Copy current HEX",
        group: "Color",
        shortcut: "c",
        keywords: ["clipboard", "hex"],
        run: () => {
          const current = usePickerStore.getState().value.color;
          void navigator.clipboard?.writeText(formatHex(current)).catch(() => {});
        },
      },
      {
        id: "color.open-detail",
        title: "Open color detail page",
        group: "Color",
        keywords: ["info", "contrast", "page"],
        run: () => {
          const currentHex = toHex(usePickerStore.getState().value.color).slice(1);
          router.push(`/color/${currentHex}`);
        },
      },
    ]);
  }, [router]);

  return (
    <div className="flex flex-col gap-8">
      <PickerUrlSync />
      <PasteColorHandler />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-4">
          <ColorPreview />
          <ColorArea />
          <HueSlider />
          <AlphaSlider />
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-48 flex-1">
              <ColorInput />
            </div>
            <EyeDropperButton />
            <Button
              variant="secondary"
              onClick={() => pickColor(randomColor(Math.random))}
            >
              <Shuffle aria-hidden="true" className="size-4" />
              <span>Random</span>
            </Button>
            <Link
              href={`/color/${hexDigits}`}
              className="border-line bg-surface hover:bg-hover text-fg inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors md:min-h-9"
            >
              <span>Details</span>
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <FormatsPanel />
        </div>
      </div>

      <PickerNames />
      <RecentColors />
      <PickerVariations />
      <PickerHarmonies />
    </div>
  );
}
