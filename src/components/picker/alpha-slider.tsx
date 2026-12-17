"use client";

import { toHex } from "@/lib/color";
import { commitPickerColor, usePickerStore } from "@/stores/picker-store";
import { ChannelSlider } from "./channel-slider";

export function AlphaSlider() {
  const alpha = usePickerStore((state) => state.value.color.alpha);
  const hex = usePickerStore((state) => toHex(state.value.color));
  const setAlpha = usePickerStore((state) => state.setAlpha);
  const percent = Math.round(alpha * 100);
  return (
    <ChannelSlider
      label="Opacity"
      value={alpha * 100}
      min={0}
      max={100}
      step={1}
      largeStep={10}
      valueText={`${percent}%`}
      onChange={(next) => setAlpha(next / 100)}
      onCommit={commitPickerColor}
      trackClassName="checkerboard"
      thumbColor={hex}
    >
      {/* The color fading in over the checkerboard shows what each position gives. */}
      <div
        className="absolute inset-0"
        style={{ backgroundImage: `linear-gradient(to right, transparent, ${hex})` }}
      />
    </ChannelSlider>
  );
}
