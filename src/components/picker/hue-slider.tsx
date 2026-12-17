"use client";

import { commitPickerColor, usePickerStore } from "@/stores/picker-store";
import { ChannelSlider } from "./channel-slider";

const HUE_TRACK = {
  backgroundImage:
    "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
};

export function HueSlider() {
  const hue = usePickerStore((state) => state.value.hue);
  const setHsv = usePickerStore((state) => state.setHsv);
  return (
    <ChannelSlider
      label="Hue"
      value={hue}
      min={0}
      max={360}
      step={1}
      largeStep={10}
      valueText={`${Math.round(hue)} degrees`}
      onChange={(next) => setHsv({ h: next })}
      onCommit={commitPickerColor}
      trackStyle={HUE_TRACK}
      thumbColor={`hsl(${hue} 100% 50%)`}
    />
  );
}
