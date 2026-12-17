"use client";

import { useEffect } from "react";
import { hydratePersistedStores, syncPersistedStores } from "@/stores/persist";

/**
 * Loads the visitor's saved collections into the persisted stores after the
 * page has hydrated, and keeps them current when another tab changes them.
 *
 * Render it once in the root layout, before the page content: effects run in
 * document order, so the stores are then filled before any tool's own effects.
 */
export function StoreHydration() {
  useEffect(() => {
    hydratePersistedStores();
    window.addEventListener("storage", syncPersistedStores);
    return () => window.removeEventListener("storage", syncPersistedStores);
  }, []);

  return null;
}
