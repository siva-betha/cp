import { useSyncExternalStore } from "react";

// Nothing to listen for: the value only differs between the hydration render
// and every render after it, and React makes that switch by itself.
function subscribe(): () => void {
  return () => {};
}

/**
 * False while rendering on the server and while hydrating, true afterwards.
 * Lets a component show a browser-only value (storage, media queries, the
 * location) without a hydration mismatch and without setting state in an effect.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
