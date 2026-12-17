import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

type PersistModule = typeof import("./persist");

interface RecentState {
  colors: string[];
  /** Not persisted. */
  draft: string;
  add: (color: string) => void;
}

const recentSchema = z.object({ colors: z.array(z.string()) });

// The registry and the "hydration requested" flag are module state, so every
// test loads a fresh copy of the module.
let persist: PersistModule;

beforeEach(async () => {
  vi.resetModules();
  persist = await import("./persist");
});

afterEach(() => {
  vi.restoreAllMocks();
});

function createRecentStore(name = "recent") {
  return persist.createPersistedStore<RecentState, z.infer<typeof recentSchema>>(
    {
      name,
      version: 1,
      schema: recentSchema,
      initial: (set) => ({
        colors: [],
        draft: "",
        add: (color) =>
          set((state) => ({ colors: [...state.colors, color] })),
      }),
      partialize: (state) => ({ colors: state.colors }),
    },
  );
}

function save(name: string, version: number, state: unknown): void {
  localStorage.setItem(`ct:${name}`, JSON.stringify({ version, state }));
}

function saved(name: string): unknown {
  const text = localStorage.getItem(`ct:${name}`);
  return text === null ? null : JSON.parse(text);
}

function storageEvent(key: string | null, storageArea: Storage = localStorage) {
  return { key, storageArea };
}

describe("createPersistedStore", () => {
  it("starts from the defaults and does not read storage until asked", () => {
    save("recent", 1, { colors: ["#ff0000"] });
    const store = createRecentStore();

    expect(store.getState().colors).toEqual([]);
    expect(store.persist.hasHydrated()).toBe(false);
  });

  it("loads the saved slice on hydration and keeps the rest of the state", () => {
    save("recent", 1, { colors: ["#ff0000"] });
    const store = createRecentStore();

    persist.hydratePersistedStores();

    expect(store.getState().colors).toEqual(["#ff0000"]);
    expect(store.getState().draft).toBe("");
    expect(store.persist.hasHydrated()).toBe(true);

    // Actions survive the merge and still work.
    store.getState().add("#00ff00");
    expect(store.getState().colors).toEqual(["#ff0000", "#00ff00"]);
  });

  it('stores a versioned envelope of the partialized slice under "ct:" + name', () => {
    const store = createRecentStore();
    persist.hydratePersistedStores();

    store.setState({ draft: "#12" });
    store.getState().add("#ff0000");

    expect(saved("recent")).toEqual({
      version: 1,
      state: { colors: ["#ff0000"] },
    });
  });

  it("stores the whole state when there is no partialize", () => {
    const store = persist.createPersistedStore({
      name: "settings",
      version: 2,
      schema: z.object({ format: z.enum(["hex", "oklch"]) }),
      initial: () => ({ format: "hex" as "hex" | "oklch" }),
    });
    persist.hydratePersistedStores();

    store.setState({ format: "oklch" });

    expect(saved("settings")).toEqual({
      version: 2,
      state: { format: "oklch" },
    });
  });

  it("migrates older data through every step", () => {
    // v1 stored a bare array, v2 stored { list }, v3 stores { colors }.
    save("recent", 1, ["#ff0000"]);
    const store = persist.createPersistedStore<
      RecentState,
      z.infer<typeof recentSchema>
    >({
      name: "recent",
      version: 3,
      schema: recentSchema,
      migrations: {
        1: (state) => ({ list: state }),
        2: (state) => ({
          colors: z.object({ list: z.array(z.string()) }).parse(state).list,
        }),
      },
      initial: () => ({ colors: [], draft: "", add: () => {} }),
      partialize: (state) => ({ colors: state.colors }),
    });

    persist.hydratePersistedStores();

    expect(store.getState().colors).toEqual(["#ff0000"]);
  });

  it.each([
    ["corrupt JSON", "{not json"],
    ["a value that fails the schema", '{"version":1,"state":{"colors":7}}'],
    ["a newer version", '{"version":2,"state":{"colors":["#ff0000"]}}'],
    ["an older version with no migration", '{"version":0,"state":{"colors":[]}}'],
    ["a bare value without the envelope", '["#ff0000"]'],
  ])("ignores %s and keeps the defaults", (_label, text) => {
    localStorage.setItem("ct:recent", text);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const store = createRecentStore();

    persist.hydratePersistedStores();

    expect(store.getState().colors).toEqual([]);
    expect(store.persist.hasHydrated()).toBe(true);
    expect(errors).not.toHaveBeenCalled();

    // The store works normally afterwards and replaces the bad value.
    store.getState().add("#00ff00");
    expect(saved("recent")).toEqual({
      version: 1,
      state: { colors: ["#00ff00"] },
    });
  });

  it("does not overwrite saved data with a change made before hydration", () => {
    save("recent", 1, { colors: ["#ff0000"] });
    const store = createRecentStore();

    store.setState({ draft: "#12" });
    expect(saved("recent")).toEqual({
      version: 1,
      state: { colors: ["#ff0000"] },
    });

    persist.hydratePersistedStores();
    expect(store.getState().colors).toEqual(["#ff0000"]);
    expect(store.getState().draft).toBe("#12");
  });

  it("keeps working when the storage is full", () => {
    const store = createRecentStore();
    persist.hydratePersistedStores();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    expect(() => store.getState().add("#ff0000")).not.toThrow();
    expect(store.getState().colors).toEqual(["#ff0000"]);
  });

  it("keeps working when the browser blocks storage", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    const store = createRecentStore();

    expect(() => persist.hydratePersistedStores()).not.toThrow();
    expect(store.persist.hasHydrated()).toBe(true);
    expect(() => store.getState().add("#ff0000")).not.toThrow();
    expect(store.getState().colors).toEqual(["#ff0000"]);
  });
});

describe("hydratePersistedStores", () => {
  it("hydrates every registered store", () => {
    save("a", 1, { colors: ["#aaaaaa"] });
    save("b", 1, { colors: ["#bbbbbb"] });
    const a = createRecentStore("a");
    const b = createRecentStore("b");

    persist.hydratePersistedStores();

    expect(a.getState().colors).toEqual(["#aaaaaa"]);
    expect(b.getState().colors).toEqual(["#bbbbbb"]);
  });

  it("reads each store once, however often it is called", () => {
    save("recent", 1, { colors: ["#ff0000"] });
    const store = createRecentStore();
    const hydrations = vi.fn();
    store.persist.onFinishHydration(hydrations);

    persist.hydratePersistedStores();
    persist.hydratePersistedStores();
    persist.hydratePersistedStores();

    expect(hydrations).toHaveBeenCalledTimes(1);
  });

  it("hydrates a store created after hydration was requested straight away", () => {
    save("late", 1, { colors: ["#ff0000"] });
    persist.hydratePersistedStores();

    const store = createRecentStore("late");

    expect(store.persist.hasHydrated()).toBe(true);
    expect(store.getState().colors).toEqual(["#ff0000"]);
  });
});

describe("usePersistHydrated", () => {
  it("is false until the store has hydrated, then true", () => {
    save("recent", 1, { colors: ["#ff0000"] });
    const store = createRecentStore();
    const { result } = renderHook(() => persist.usePersistHydrated(store));

    expect(result.current).toBe(false);

    act(() => persist.hydratePersistedStores());

    expect(result.current).toBe(true);
  });

  it("is true from the first render for a store that has already hydrated", () => {
    const store = createRecentStore();
    persist.hydratePersistedStores();

    const { result } = renderHook(() => persist.usePersistHydrated(store));

    expect(result.current).toBe(true);
  });

  it("gives components the saved state once hydrated", () => {
    save("recent", 1, { colors: ["#ff0000"] });
    const store = createRecentStore();
    const { result } = renderHook(() => store((state) => state.colors));

    expect(result.current).toEqual([]);

    act(() => persist.hydratePersistedStores());

    expect(result.current).toEqual(["#ff0000"]);
  });
});

describe("syncPersistedStores", () => {
  it("re-reads the store whose key another tab changed", () => {
    const a = createRecentStore("a");
    const b = createRecentStore("b");
    persist.hydratePersistedStores();
    a.setState({ draft: "#12" });

    // What another tab would have written.
    save("a", 1, { colors: ["#aaaaaa"] });
    save("b", 1, { colors: ["#bbbbbb"] });
    persist.syncPersistedStores(storageEvent("ct:a"));

    expect(a.getState().colors).toEqual(["#aaaaaa"]);
    // Only the persisted slice follows the other tab.
    expect(a.getState().draft).toBe("#12");
    expect(b.getState().colors).toEqual([]);
  });

  it("ignores keys that belong to no store", () => {
    const store = createRecentStore();
    persist.hydratePersistedStores();
    save("recent", 1, { colors: ["#ff0000"] });

    persist.syncPersistedStores(storageEvent("theme"));
    persist.syncPersistedStores(storageEvent("recent"));

    expect(store.getState().colors).toEqual([]);
  });

  it("ignores events from sessionStorage", () => {
    const store = createRecentStore();
    persist.hydratePersistedStores();
    save("recent", 1, { colors: ["#ff0000"] });

    persist.syncPersistedStores(storageEvent("ct:recent", sessionStorage));

    expect(store.getState().colors).toEqual([]);
  });

  it("keeps the current state when the other tab wrote something invalid", () => {
    const store = createRecentStore();
    persist.hydratePersistedStores();
    store.getState().add("#ff0000");

    localStorage.setItem("ct:recent", '{"version":5,"state":{}}');
    persist.syncPersistedStores(storageEvent("ct:recent"));

    expect(store.getState().colors).toEqual(["#ff0000"]);
  });

  it("returns to the defaults when the key was removed, without recreating it", () => {
    const store = createRecentStore();
    persist.hydratePersistedStores();
    store.setState({ draft: "#12" });
    store.getState().add("#ff0000");

    localStorage.removeItem("ct:recent");
    persist.syncPersistedStores(storageEvent("ct:recent"));

    expect(store.getState().colors).toEqual([]);
    expect(store.getState().draft).toBe("#12");
    expect(localStorage.getItem("ct:recent")).toBeNull();

    // Later changes are saved again.
    store.getState().add("#00ff00");
    expect(saved("recent")).toEqual({
      version: 1,
      state: { colors: ["#00ff00"] },
    });
  });

  it("re-reads every store when the whole storage was cleared", () => {
    const a = createRecentStore("a");
    const b = createRecentStore("b");
    persist.hydratePersistedStores();
    a.getState().add("#aaaaaa");
    b.getState().add("#bbbbbb");

    localStorage.clear();
    persist.syncPersistedStores(storageEvent(null));

    expect(a.getState().colors).toEqual([]);
    expect(b.getState().colors).toEqual([]);
  });

  it("leaves a store alone that has not hydrated yet", () => {
    const store = createRecentStore();
    save("recent", 1, { colors: ["#ff0000"] });

    persist.syncPersistedStores(storageEvent("ct:recent"));

    expect(store.getState().colors).toEqual([]);
    expect(store.persist.hasHydrated()).toBe(false);
  });

  it("does not write back what it just read", () => {
    const store = createRecentStore();
    persist.hydratePersistedStores();
    save("recent", 1, { colors: ["#ff0000"] });
    const writes = vi.spyOn(Storage.prototype, "setItem");

    persist.syncPersistedStores(storageEvent("ct:recent"));

    expect(store.getState().colors).toEqual(["#ff0000"]);
    expect(writes).not.toHaveBeenCalled();
  });
});
