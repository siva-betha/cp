import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createPersistedStore } from "@/stores/persist";
import { StoreHydration } from "./store-hydration";

const schema = z.object({ colors: z.array(z.string()) });

function createStore(name: string) {
  return createPersistedStore({
    name,
    version: 1,
    schema,
    initial: () => ({ colors: [] as string[] }),
  });
}

function save(name: string, colors: string[]): void {
  localStorage.setItem(
    `ct:${name}`,
    JSON.stringify({ version: 1, state: { colors } }),
  );
}

/** What the browser sends to this tab when another tab writes to storage. */
function dispatchStorageEvent(key: string | null, storageArea: Storage): void {
  window.dispatchEvent(new StorageEvent("storage", { key, storageArea }));
}

describe("StoreHydration", () => {
  it("hydrates the persisted stores once mounted", () => {
    save("hydration-mount", ["#ff0000"]);
    const store = createStore("hydration-mount");
    expect(store.getState().colors).toEqual([]);

    render(<StoreHydration />);

    expect(store.persist.hasHydrated()).toBe(true);
    expect(store.getState().colors).toEqual(["#ff0000"]);
  });

  it("renders nothing", () => {
    const { container } = render(<StoreHydration />);
    expect(container).toBeEmptyDOMElement();
  });

  it("rehydrates a store when another tab changes its key", () => {
    const store = createStore("hydration-cross-tab");
    const other = createStore("hydration-other");
    render(<StoreHydration />);

    save("hydration-cross-tab", ["#00ff00"]);
    save("hydration-other", ["#0000ff"]);
    dispatchStorageEvent("ct:hydration-cross-tab", localStorage);

    expect(store.getState().colors).toEqual(["#00ff00"]);
    expect(other.getState().colors).toEqual([]);
  });

  it("ignores storage events for sessionStorage", () => {
    const store = createStore("hydration-session");
    render(<StoreHydration />);

    save("hydration-session", ["#00ff00"]);
    dispatchStorageEvent("ct:hydration-session", sessionStorage);

    expect(store.getState().colors).toEqual([]);
  });

  it("stops listening when unmounted", () => {
    const store = createStore("hydration-unmount");
    const { unmount } = render(<StoreHydration />);
    unmount();

    save("hydration-unmount", ["#00ff00"]);
    dispatchStorageEvent("ct:hydration-unmount", localStorage);

    expect(store.getState().colors).toEqual([]);
  });
});
