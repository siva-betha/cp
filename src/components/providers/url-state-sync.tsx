"use client";

import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { URL_STATE_ATTRIBUTE } from "@/lib/url-state/init-script";

export interface UrlStateSyncProps<T> {
  /** Read state from the query string. Return null when it carries no valid state. */
  read: (params: URLSearchParams) => T | null;
  /** Write state into a copy of the current params (set or delete keys; delete them when state equals the default so clean URLs stay clean). */
  write: (state: T, params: URLSearchParams) => void;
  /** Apply state that arrived from the URL (first load, back/forward, or a navigation to the same page with a new query). */
  apply: (state: T) => void;
  /** Subscribe to app state changes. Returns an unsubscribe function. */
  subscribe: (listener: () => void) => () => void;
  /** The current app state to serialize. */
  getState: () => T;
  /** Debounce for URL writes in milliseconds. Default 250. */
  delay?: number;
}

const DEFAULT_DELAY_MS = 250;

/** The address bar's query in the same normalized form as URLSearchParams.toString(). */
function currentQuery(): string {
  return new URLSearchParams(window.location.search).toString();
}

/**
 * True when `query` already holds exactly what `state` serializes to, whatever
 * its other parameters are.
 */
function carries<T>(
  write: UrlStateSyncProps<T>["write"],
  state: T,
  query: string,
): boolean {
  const probe = new URLSearchParams(query);
  write(state, probe);
  return probe.toString() === query;
}

function UrlStateSyncInner<T>(props: UrlStateSyncProps<T>) {
  const query = useSearchParams().toString();

  // Callers pass inline functions. Reading them through a ref keeps the
  // effects below from restarting on every render of the parent.
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });

  // The state this component last wrote to the URL or applied from it: what
  // the URL is known to say about this component's keys. Null when unknown.
  const synced = useRef<{ state: T } | null>(null);

  // URL to app. Runs on first load and whenever the router reports a new query.
  useEffect(() => {
    const { read, write, apply } = latest.current;
    const known = synced.current;
    const isOwnOrUnrelated =
      known !== null &&
      // This component's own write coming back, or a change to parameters
      // that belong to something else on the page.
      (carries(write, known.state, query) ||
        // Next.js updates useSearchParams in a transition, so `query` can be
        // an older URL than the one in the address bar. If the address bar
        // still holds the known state, there is nothing new to apply.
        carries(write, known.state, currentQuery()));

    if (!isOwnOrUnrelated) {
      const state = read(new URLSearchParams(query));
      if (state !== null) {
        synced.current = { state };
        apply(state);
      }
    }

    // State from a shared link is in place (or there was none): show the
    // regions the inline script hid before first paint.
    document.documentElement.removeAttribute(URL_STATE_ATTRIBUTE);
  }, [query]);

  // App to URL. Next.js keeps a page mounted but hidden after navigating away
  // and cleans its effects up, so everything here is undone in the cleanup and
  // redone on return.
  useEffect(() => {
    const pathname = window.location.pathname;
    let timer: number | undefined;

    const flush = () => {
      // A navigation started while the write was waiting: the URL now belongs
      // to another page.
      if (window.location.pathname !== pathname) return;

      const { write, getState } = latest.current;
      const state = getState();
      const before = currentQuery();
      const params = new URLSearchParams(before);
      write(state, params);
      const after = params.toString();
      synced.current = { state };
      if (after === before) return;

      const url = `${pathname}${after ? `?${after}` : ""}${window.location.hash}`;
      try {
        // `null` is the form the Next.js docs use: the router copies its own
        // entry state over and updates useSearchParams. Passing
        // window.history.state back would look like one of the router's own
        // writes and skip that update.
        window.history.replaceState(null, "", url);
      } catch {
        // Safari throws a SecurityError past 100 history writes in 30
        // seconds. The debounce stays far below that, and a URL that lags
        // behind must never break the tool.
      }
    };

    const unsubscribe = latest.current.subscribe(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(
        flush,
        latest.current.delay ?? DEFAULT_DELAY_MS,
      );
    });

    // Cancel, never flush: after a navigation the URL is another entry's, or
    // another page's, and a late write would put this state into it. What is
    // known about the URL stops holding too, so the next pass re-reads it.
    const abandon = () => {
      window.clearTimeout(timer);
      synced.current = null;
    };
    // Back and forward within this page.
    window.addEventListener("popstate", abandon);

    return () => {
      unsubscribe();
      window.removeEventListener("popstate", abandon);
      abandon();
    };
  }, []);

  return null;
}

/**
 * Binds a piece of app state to the query string, in both directions, without
 * a navigation and without making the page dynamic. Renders nothing.
 *
 * The page's static HTML shows default state. On a shared link the inline
 * script in `src/lib/url-state/init-script.ts` hides the regions marked with
 * `data-url-state-region` until this component has applied the state.
 */
export function UrlStateSync<T>(props: UrlStateSyncProps<T>): ReactNode {
  return (
    // useSearchParams() needs a Suspense boundary under Cache Components. The
    // empty fallback is what gets prerendered, so the page stays static.
    <Suspense fallback={null}>
      <UrlStateSyncInner {...props} />
    </Suspense>
  );
}
