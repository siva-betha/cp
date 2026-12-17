import { useCallback, useSyncExternalStore } from "react";
import type { z } from "zod";
import {
  create,
  type Mutate,
  type StateCreator,
  type StoreApi,
  type UseBoundStore,
} from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import { createSafeStorage } from "@/lib/storage/safe-storage";
import { defineVersioned, type Migrations } from "@/lib/storage/versioned";

/** Every key this app writes to localStorage starts with this. */
export const STORAGE_KEY_PREFIX = "ct:";

export interface PersistedStoreOptions<
  T extends object,
  P extends Partial<T> = T,
> {
  /** Unique name. The localStorage key is "ct:" + name. */
  name: string;
  /** Version of the persisted slice. Raise it by one with each breaking change. */
  version: number;
  /** Validates the persisted slice at the current version. */
  schema: z.ZodType<P>;
  /** Keyed by the version each one upgrades from: `{ 1: fn }` turns v1 into v2. */
  migrations?: Migrations;
  /** The usual Zustand state creator. Its result is also the server-rendered state. */
  initial: StateCreator<T>;
  /**
   * Picks what is stored. Needed whenever the state holds more than the
   * schema describes (transient fields); actions are dropped by JSON anyway.
   */
  partialize?: (state: T) => P;
}

export type PersistedStore<T, P = T> = UseBoundStore<
  Mutate<StoreApi<T>, [["zustand/persist", P]]>
>;

interface RegisteredStore {
  /** First read from storage. Does nothing on later calls. */
  hydrate: () => void;
  /** Re-read after the stored value was changed from outside this tab. */
  sync: () => void;
}

// A guarded accessor rather than the object itself: reading
// window.localStorage throws when the browser blocks storage. The window check
// also keeps the server away from Node's own experimental localStorage global.
function getLocalStorage(): Storage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

const browserStorage = createSafeStorage(getLocalStorage);

function isLocalStorage(area: Storage | null): boolean {
  try {
    return area !== null && area === getLocalStorage();
  } catch {
    return false;
  }
}

const registry = new Map<string, RegisteredStore>();

// Set by the first hydratePersistedStores() call. A store created after that
// (a lazily loaded tool, a hot-reloaded module) hydrates as soon as it exists.
let hydrationRequested = false;

/**
 * Creates a Zustand store whose state, or the slice chosen by `partialize`,
 * is kept in localStorage.
 *
 * The store starts from `initial` on the server and on the first client
 * render, and only reads storage when `hydratePersistedStores()` runs after
 * mount, so server and client markup always match. Stored data is migrated
 * and validated first; anything invalid is ignored and the defaults stay.
 */
export function createPersistedStore<
  T extends object,
  P extends Partial<T> = T,
>(options: PersistedStoreOptions<T, P>): PersistedStore<T, P> {
  const key = STORAGE_KEY_PREFIX + options.name;
  const versioned = defineVersioned<P>({
    version: options.version,
    schema: options.schema,
    migrations: options.migrations,
  });

  // Closed until the saved value has been read. A state change that lands
  // before hydration (an effect in a component mounted earlier) would
  // otherwise replace the visitor's saved collection with the defaults.
  let writable = false;

  const storage: PersistStorage<P> = {
    getItem(name) {
      const text = browserStorage.getItem(name);
      writable = true;
      const state = versioned.parse(text);
      return state === null ? null : versioned.wrap(state);
    },
    setItem(name, value) {
      if (!writable) return;
      const text = versioned.stringify(value.state);
      if (text !== null) browserStorage.setItem(name, text);
    },
    removeItem(name) {
      browserStorage.removeItem(name);
    },
  };

  const store = create<T>()(
    persist<T, [], [], P>(options.initial, {
      name: key,
      version: options.version,
      storage,
      skipHydration: true,
      ...(options.partialize ? { partialize: options.partialize } : {}),
    }),
  );

  // The storage above is synchronous, so rehydrate() has finished by the time
  // it returns and the promise carries nothing.
  const readFromStorage = () => void store.persist.rehydrate();

  let started = false;

  const entry: RegisteredStore = {
    hydrate() {
      if (started) return;
      started = true;
      readFromStorage();
    },
    sync() {
      // Not read yet: the first hydration will pick up the latest value.
      if (!started) return;
      if (browserStorage.getItem(key) !== null) {
        readFromStorage();
        return;
      }
      // The key was removed in another tab. Follow it back to the defaults,
      // without writing them and so recreating the key that was just cleared.
      const initial = store.getInitialState();
      writable = false;
      try {
        store.setState(
          options.partialize ? options.partialize(initial) : initial,
        );
      } finally {
        writable = true;
      }
    },
  };

  // A hot reload re-creates a store under the same key: the newest one wins.
  registry.set(key, entry);
  if (hydrationRequested) entry.hydrate();

  return store;
}

/**
 * Reads localStorage into every persisted store. Each store is read once, so
 * calling this again is harmless. Call it on the client after mount, never
 * during render: `<StoreHydration />` does.
 */
export function hydratePersistedStores(): void {
  hydrationRequested = true;
  for (const entry of registry.values()) entry.hydrate();
}

/**
 * Handles a `storage` event, which the browser sends to every other tab of
 * this origin when localStorage changes, by re-reading the store behind the
 * changed key. `key` is null when the whole storage was cleared.
 */
export function syncPersistedStores(
  event: Pick<StorageEvent, "key" | "storageArea">,
): void {
  // sessionStorage raises the same event.
  if (!isLocalStorage(event.storageArea)) return;
  if (event.key === null) {
    for (const entry of registry.values()) entry.sync();
    return;
  }
  registry.get(event.key)?.sync();
}

interface HydrationSource {
  persist: {
    hasHydrated: () => boolean;
    onFinishHydration: (listener: () => void) => () => void;
  };
}

/**
 * False on the server, during the first client render, and until `store` has
 * read localStorage; true after. Use it to hold back interface that would
 * otherwise show the defaults for a moment, such as an empty-collection
 * message.
 */
export function usePersistHydrated(store: HydrationSource): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => store.persist.onFinishHydration(onChange),
    [store],
  );
  return useSyncExternalStore(
    subscribe,
    () => store.persist.hasHydrated(),
    () => false,
  );
}
