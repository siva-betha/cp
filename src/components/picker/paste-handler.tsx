"use client";

import { useEffect } from "react";
import { parseColor } from "@/lib/color";
import { isTypingTarget } from "@/lib/shortcuts";
import { pickColor } from "@/stores/picker-store";

/**
 * Listens for paste anywhere outside text inputs and applies any valid CSS
 * color on the clipboard.
 */
export function PasteColorHandler() {
  useEffect(() => {
    function handlePaste(event: ClipboardEvent) {
      const target = event.target as EventTarget & Partial<Element>;
      if (target && isTypingTarget(target)) return;
      const text = event.clipboardData?.getData("text")?.trim();
      if (!text) return;
      const color = parseColor(text);
      if (!color) return;
      event.preventDefault();
      pickColor(color);
    }

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, []);

  return null;
}
