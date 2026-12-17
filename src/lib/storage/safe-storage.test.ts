import { describe, expect, it } from "vitest";
import { createSafeStorage } from "./safe-storage";

/** A minimal in-memory Storage with switches for the ways real storage fails. */
function createMemoryStorage(
  options: { quota?: number; denied?: boolean } = {},
): Storage {
  const items = new Map<string, string>();
  const guard = () => {
    if (options.denied) throw new DOMException("denied", "SecurityError");
  };
  return {
    get length() {
      guard();
      return items.size;
    },
    clear() {
      guard();
      items.clear();
    },
    getItem(key) {
      guard();
      return items.get(key) ?? null;
    },
    key(index) {
      guard();
      return [...items.keys()][index] ?? null;
    },
    removeItem(key) {
      guard();
      items.delete(key);
    },
    setItem(key, value) {
      guard();
      const used = [...items].reduce(
        (total, [k, v]) => (k === key ? total : total + k.length + v.length),
        0,
      );
      if (
        options.quota !== undefined &&
        used + key.length + value.length > options.quota
      ) {
        throw new DOMException("full", "QuotaExceededError");
      }
      items.set(key, value);
    },
  };
}

describe("createSafeStorage", () => {
  it("reads, writes and removes through a working storage", () => {
    const backing = createMemoryStorage();
    const storage = createSafeStorage(() => backing);

    expect(storage.isAvailable()).toBe(true);
    expect(storage.getItem("a")).toBeNull();
    expect(storage.setItem("a", "1")).toBe(true);
    expect(storage.getItem("a")).toBe("1");
    expect(backing.getItem("a")).toBe("1");
    expect(storage.removeItem("a")).toBe(true);
    expect(storage.getItem("a")).toBeNull();
  });

  it("treats removing a missing key as a success", () => {
    const storage = createSafeStorage(() => createMemoryStorage());
    expect(storage.removeItem("never-set")).toBe(true);
  });

  it("leaves nothing behind after the availability probe", () => {
    const backing = createMemoryStorage();
    createSafeStorage(() => backing).isAvailable();
    expect(backing.length).toBe(0);
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
  ])("degrades when the storage is %s", (_label, missing) => {
    const storage = createSafeStorage(() => missing);

    expect(storage.isAvailable()).toBe(false);
    expect(storage.getItem("a")).toBeNull();
    expect(storage.setItem("a", "1")).toBe(false);
    expect(storage.removeItem("a")).toBe(false);
  });

  it("degrades when reaching for the storage throws", () => {
    const storage = createSafeStorage(() => {
      throw new DOMException("denied", "SecurityError");
    });

    expect(storage.isAvailable()).toBe(false);
    expect(storage.getItem("a")).toBeNull();
    expect(storage.setItem("a", "1")).toBe(false);
    expect(storage.removeItem("a")).toBe(false);
  });

  it("degrades when every method of the storage throws", () => {
    const storage = createSafeStorage(() =>
      createMemoryStorage({ denied: true }),
    );

    expect(storage.isAvailable()).toBe(false);
    expect(storage.getItem("a")).toBeNull();
    expect(storage.setItem("a", "1")).toBe(false);
    expect(storage.removeItem("a")).toBe(false);
  });

  it("returns false instead of throwing when the quota is exceeded", () => {
    const backing = createMemoryStorage({ quota: 12 });
    const storage = createSafeStorage(() => backing);

    expect(storage.setItem("a", "12345")).toBe(true);
    expect(storage.setItem("b", "1234567890")).toBe(false);
    expect(storage.getItem("b")).toBeNull();
    // What was stored before the failure is untouched.
    expect(storage.getItem("a")).toBe("12345");
  });

  it("reports a full storage as available and an unwritable empty one as not", () => {
    const full = createMemoryStorage({ quota: 6 });
    full.setItem("a", "12345");
    expect(createSafeStorage(() => full).isAvailable()).toBe(true);

    const blocked = createMemoryStorage({ quota: 0 });
    expect(createSafeStorage(() => blocked).isAvailable()).toBe(false);
  });

  it("looks the storage up on every call, not once", () => {
    // eslint-disable-next-line prefer-const -- reassigned below; ESLint 10 misreports uninitialized let
    let backing: Storage | undefined;
    const storage = createSafeStorage(() => backing);

    expect(storage.setItem("a", "1")).toBe(false);
    backing = createMemoryStorage();
    expect(storage.setItem("a", "1")).toBe(true);
    expect(storage.getItem("a")).toBe("1");
  });
});
