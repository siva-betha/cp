import { afterEach, describe, expect, it, vi } from "vitest";
import {
  THEME_ATTRIBUTE,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  parseStoredTheme,
  resolveTheme,
} from "./theme";

function stubSystem(prefersDark: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: prefersDark && query.includes("dark"),
    media: query,
  }));
}

function runScript() {
  // The script is our own constant; running it here checks the exact source
  // that ships in <head>.
  new Function(THEME_INIT_SCRIPT)();
  return document.documentElement.getAttribute(THEME_ATTRIBUTE);
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute(THEME_ATTRIBUTE);
});

describe("THEME_INIT_SCRIPT", () => {
  const stored = [null, "light", "dark", "system", "garbage"];

  for (const value of stored) {
    for (const prefersDark of [true, false]) {
      it(`matches resolveTheme for stored=${String(value)} system dark=${prefersDark}`, () => {
        if (value === null) localStorage.removeItem(THEME_STORAGE_KEY);
        else localStorage.setItem(THEME_STORAGE_KEY, value);
        stubSystem(prefersDark);
        expect(runScript()).toBe(
          resolveTheme(parseStoredTheme(value), prefersDark),
        );
      });
    }
  }

  it("does not throw when storage is unavailable", () => {
    stubSystem(false);
    const spy = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    expect(() => runScript()).not.toThrow();
    spy.mockRestore();
  });
});
