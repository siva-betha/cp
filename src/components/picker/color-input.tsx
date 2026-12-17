"use client";

import { useState, type FormEvent } from "react";
import { formatHex, parseColor } from "@/lib/color";
import { Field } from "@/components/ui/field";
import { TextInput } from "@/components/ui/text-input";
import { pickColor, useCurrentColor } from "@/stores/picker-store";

/**
 * Free-form color input: accepts any CSS color (hex, rgb, hsl, oklch, named).
 * Commits on Enter or blur; invalid text stays in the field with an error until
 * corrected or cleared.
 */
export function ColorInput() {
  const color = useCurrentColor();
  const formatted = formatHex(color);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);

  const value = draft ?? formatted;

  function commit(raw: string) {
    const trimmed = raw.trim();
    if (trimmed === "") {
      setDraft(null);
      setError(undefined);
      return;
    }
    const parsed = parseColor(trimmed);
    if (!parsed) {
      setError("Enter a valid CSS color (e.g. #ff6b35, oklch(0.7 0.15 40), coral).");
      return;
    }
    pickColor(parsed);
    setDraft(null);
    setError(undefined);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    commit(value);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <Field label="Color value" error={error}>
        <TextInput
          mono
          value={value}
          placeholder="#3b82f6 or oklch(...)"
          onChange={(event) => {
            setDraft(event.target.value);
            if (error) setError(undefined);
          }}
          onBlur={() => {
            if (draft !== null) commit(draft);
          }}
        />
      </Field>
    </form>
  );
}
