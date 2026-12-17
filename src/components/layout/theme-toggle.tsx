"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import {
  THEME_ATTRIBUTE,
  THEME_STORAGE_KEY,
  type ThemePreference,
  parseStoredTheme,
  resolveTheme,
} from "@/lib/theme/theme";

const THEME_CHANGE_EVENT = "ct-theme-change";

function readThemePreference(): ThemePreference {
  try {
    return parseStoredTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function readSystemDark(): boolean {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

function applyThemeToDocument(preference: ThemePreference): void {
  const resolved = resolveTheme(preference, readSystemDark());
  document.documentElement.setAttribute(THEME_ATTRIBUTE, resolved);
}

/** Sets the theme preference, persists it, and updates the document attribute. */
export function setThemePreference(preference: ThemePreference): void {
  try {
    if (preference === "system") {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Storage may be blocked in private browsing; still apply in memory.
  }
  applyThemeToDocument(preference);
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

function subscribeTheme(onChange: () => void): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onMediaChange = () => {
    if (readThemePreference() === "system") {
      applyThemeToDocument("system");
    }
    onChange();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      applyThemeToDocument(readThemePreference());
      onChange();
    }
  };
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  media.addEventListener("change", onMediaChange);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
    media.removeEventListener("change", onMediaChange);
  };
}

const NEXT_PREFERENCE: Record<ThemePreference, ThemePreference> = {
  system: "light",
  light: "dark",
  dark: "system",
};

const LABELS: Record<ThemePreference, string> = {
  system: "Theme: System (switch to Light)",
  light: "Theme: Light (switch to Dark)",
  dark: "Theme: Dark (switch to System)",
};

export function ThemeToggle() {
  const preference = useSyncExternalStore<ThemePreference>(
    subscribeTheme,
    readThemePreference,
    () => "system",
  );

  const Icon =
    preference === "light" ? Sun : preference === "dark" ? Moon : Monitor;

  return (
    <IconButton
      label={LABELS[preference]}
      onClick={() => setThemePreference(NEXT_PREFERENCE[preference])}
    >
      <Icon aria-hidden="true" className="size-4" />
    </IconButton>
  );
}
