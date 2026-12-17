/** A key/value store whose methods never throw. */
export interface SafeStorage {
  /** The stored string, or null when the key is missing or storage cannot be read. */
  getItem: (key: string) => string | null;
  /** False when the value was not stored (no storage, access denied, quota exceeded). */
  setItem: (key: string, value: string) => boolean;
  /** False when storage could not be reached. Removing a missing key is a success. */
  removeItem: (key: string) => boolean;
  /** True when storage can be reached and accepts a write, or is merely full. */
  isAvailable: () => boolean;
}

const PROBE_KEY = "ct:probe";

/**
 * Wraps a Web Storage area so callers never have to guard against it.
 *
 * Storage fails in three ways: the object does not exist (server, old
 * embedded browsers), touching it throws (blocked cookies, some privacy
 * modes), or `setItem` throws because the quota is used up. `getStorage` is
 * called on every operation, inside the guard, because merely reading
 * `window.localStorage` is one of the things that can throw.
 */
export function createSafeStorage(
  getStorage: () => Storage | undefined | null,
): SafeStorage {
  function resolve(): Storage | null {
    try {
      return getStorage() ?? null;
    } catch {
      return null;
    }
  }

  return {
    getItem(key) {
      try {
        return resolve()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },

    setItem(key, value) {
      const storage = resolve();
      if (!storage) return false;
      try {
        storage.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },

    removeItem(key) {
      const storage = resolve();
      if (!storage) return false;
      try {
        storage.removeItem(key);
        return true;
      } catch {
        return false;
      }
    },

    isAvailable() {
      const storage = resolve();
      if (!storage) return false;
      try {
        storage.setItem(PROBE_KEY, "1");
        storage.removeItem(PROBE_KEY);
        return true;
      } catch {
        // A full storage rejects the probe but is still there and readable.
        // A blocked one rejects it while holding nothing.
        try {
          return storage.length > 0;
        } catch {
          return false;
        }
      }
    },
  };
}
