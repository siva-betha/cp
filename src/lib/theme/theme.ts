/** A stored preference. "system" means no override is stored. */
export type ThemePreference = "system" | "light" | "dark";

/** The theme that is actually applied to the document. */
export type ResolvedTheme = "light" | "dark";

/** localStorage key holding "light" or "dark". Absent means "system". */
export const THEME_STORAGE_KEY = "ct-theme";

/** Attribute on <html> that carries the resolved theme. */
export const THEME_ATTRIBUTE = "data-theme";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

/** Reads a raw stored value, treating anything unexpected as "system". */
export function parseStoredTheme(raw: string | null): ThemePreference {
  return raw === "light" || raw === "dark" ? raw : "system";
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}

/**
 * Source of the tiny script that runs in <head> before first paint, so the
 * page never flashes the wrong theme. It must stay dependency-free and must
 * mirror parseStoredTheme and resolveTheme above.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute(${JSON.stringify(
  THEME_ATTRIBUTE,
)},d?"dark":"light")}catch(e){}})()`;
