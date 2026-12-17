"use client";

import type { Color } from "@/lib/color";
import { UrlStateSync } from "@/components/providers/url-state-sync";
import { readPickerColor, writePickerColor } from "@/lib/picker/url";
import { usePickerStore } from "@/stores/picker-store";

/** Keeps the picker's color and the "?c=" query parameter in step. Renders nothing. */
export function PickerUrlSync() {
  return (
    <UrlStateSync<Color>
      read={readPickerColor}
      write={writePickerColor}
      apply={(color) => usePickerStore.getState().setColor(color)}
      subscribe={(listener) => usePickerStore.subscribe(listener)}
      getState={() => usePickerStore.getState().value.color}
    />
  );
}
