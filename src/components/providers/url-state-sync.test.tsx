import { act, render } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { URL_STATE_ATTRIBUTE } from "@/lib/url-state/init-script";
import { UrlStateSync, type UrlStateSyncProps } from "./url-state-sync";

// Stands in for the Next.js router: useSearchParams() returns `router.query`
// and re-renders when it changes. Tests move it together with the address bar,
// or apart from it to reproduce the router lagging behind.
const router = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  let query = "";
  return {
    get query() {
      return query;
    },
    set(next: string) {
      query = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
});

vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useSearchParams: () =>
      new URLSearchParams(
        useSyncExternalStore(router.subscribe, () => router.query),
      ),
  };
});

const DEFAULT_COLOR = "000000";

/** The app state under test: one color, kept under the `c` parameter. */
function createColorState(initial = DEFAULT_COLOR) {
  let color = initial;
  const listeners = new Set<() => void>();
  return {
    get color() {
      return color;
    },
    set(next: string) {
      color = next;
      for (const listener of listeners) listener();
    },
    subscribe: vi.fn((listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
  };
}

type ColorState = ReturnType<typeof createColorState>;

function createProps(
  state: ColorState,
  overrides: Partial<UrlStateSyncProps<string>> = {},
) {
  return {
    read: vi.fn((params: URLSearchParams) => {
      const value = params.get("c");
      return value !== null && /^[0-9a-f]{6}$/.test(value) ? value : null;
    }),
    write: vi.fn((color: string, params: URLSearchParams) => {
      if (color === DEFAULT_COLOR) params.delete("c");
      else params.set("c", color);
    }),
    apply: vi.fn((color: string) => state.set(color)),
    subscribe: state.subscribe,
    getState: () => state.color,
    ...overrides,
  } satisfies UrlStateSyncProps<string>;
}

const realReplaceState = window.history.replaceState.bind(window.history);
let replaceState: ReturnType<typeof vi.fn<History["replaceState"]>>;
// When false, history writes reach the address bar but not the router, as
// while Next.js has the matching transition still pending.
let routerFollowsHistory = true;

/** Puts the page at `url` as a fresh load would, router included. */
function open(url: string): void {
  realReplaceState(null, "", url);
  router.set(window.location.search.slice(1));
}

/** A back/forward move or a router navigation to another query on this page. */
function navigate(url: string): void {
  act(() => {
    realReplaceState(null, "", url);
    window.dispatchEvent(new PopStateEvent("popstate"));
    router.set(window.location.search.slice(1));
  });
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function currentUrl(): string {
  const { pathname, search, hash } = window.location;
  return pathname + search + hash;
}

beforeEach(() => {
  vi.useFakeTimers();
  routerFollowsHistory = true;
  open("/picker");
  replaceState = vi.fn<History["replaceState"]>((data, unused, url) => {
    realReplaceState(data, unused, url);
    // Next.js patches replaceState so that useSearchParams follows it.
    if (routerFollowsHistory) router.set(window.location.search.slice(1));
  });
  window.history.replaceState = replaceState;
});

afterEach(() => {
  window.history.replaceState = realReplaceState;
  document.documentElement.removeAttribute(URL_STATE_ATTRIBUTE);
  vi.useRealTimers();
});

describe("UrlStateSync", () => {
  it("renders nothing", () => {
    const { container } = render(
      <UrlStateSync {...createProps(createColorState())} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  describe("from the URL", () => {
    it("applies the state in the URL on mount", () => {
      open("/picker?c=ff0000");
      const state = createColorState();
      const props = createProps(state);

      render(<UrlStateSync {...props} />);

      expect(props.apply).toHaveBeenCalledExactlyOnceWith("ff0000");
      expect(state.color).toBe("ff0000");
    });

    it("applies nothing when the URL carries no valid state", () => {
      open("/picker?c=not-a-color&utm=x");
      const state = createColorState("123456");
      const props = createProps(state);

      render(<UrlStateSync {...props} />);

      expect(props.read).toHaveBeenCalled();
      expect(props.apply).not.toHaveBeenCalled();
      expect(state.color).toBe("123456");
    });

    it.each([
      ["with state to apply", "/picker?c=ff0000"],
      ["with nothing to apply", "/picker?utm=x"],
    ])("reveals the hidden regions after the first pass %s", (_label, url) => {
      open(url);
      document.documentElement.setAttribute(URL_STATE_ATTRIBUTE, "pending");

      render(<UrlStateSync {...createProps(createColorState())} />);

      expect(document.documentElement).not.toHaveAttribute(URL_STATE_ATTRIBUTE);
    });

    it("applies the state of the entry reached with back or forward", () => {
      open("/picker?c=ff0000");
      const state = createColorState();
      const props = createProps(state);
      render(<UrlStateSync {...props} />);

      navigate("/picker?c=00ff00");

      expect(props.apply).toHaveBeenLastCalledWith("00ff00");
      expect(state.color).toBe("00ff00");

      navigate("/picker?c=ff0000");

      expect(props.apply).toHaveBeenCalledTimes(3);
      expect(state.color).toBe("ff0000");
    });

    it("does not apply again when only someone else's parameter changes", () => {
      open("/picker?c=ff0000");
      const props = createProps(createColorState());
      render(<UrlStateSync {...props} />);

      act(() => window.history.replaceState(null, "", "/picker?c=ff0000&tab=2"));

      expect(props.apply).toHaveBeenCalledTimes(1);
    });

    it("keeps an unsaved change when someone else's parameter changes", () => {
      open("/picker?c=ff0000");
      const state = createColorState();
      const props = createProps(state);
      render(<UrlStateSync {...props} />);

      act(() => state.set("00ff00"));
      act(() => window.history.replaceState(null, "", "/picker?c=ff0000&tab=2"));

      expect(state.color).toBe("00ff00");
      advance(250);
      expect(currentUrl()).toBe("/picker?c=00ff00&tab=2");
    });
  });

  describe("to the URL", () => {
    it("writes a state change after the debounce, in one history write", () => {
      const state = createColorState();
      render(<UrlStateSync {...createProps(state)} />);

      act(() => state.set("ff0000"));
      advance(200);
      act(() => state.set("ff8800"));
      advance(249);

      expect(replaceState).not.toHaveBeenCalled();
      expect(currentUrl()).toBe("/picker");

      advance(1);

      expect(replaceState).toHaveBeenCalledExactlyOnceWith(
        null,
        "",
        "/picker?c=ff8800",
      );
      expect(currentUrl()).toBe("/picker?c=ff8800");
    });

    it("uses the given delay", () => {
      const state = createColorState();
      render(<UrlStateSync {...createProps(state, { delay: 1000 })} />);

      act(() => state.set("ff0000"));
      advance(999);
      expect(replaceState).not.toHaveBeenCalled();

      advance(1);
      expect(currentUrl()).toBe("/picker?c=ff0000");
    });

    it("does not touch history when the query would not change", () => {
      open("/picker?c=ff0000");
      const state = createColorState();
      render(<UrlStateSync {...createProps(state)} />);

      act(() => state.set("00ff00"));
      act(() => state.set("ff0000"));
      advance(250);

      expect(replaceState).not.toHaveBeenCalled();
    });

    it("does not rewrite a query that is merely encoded differently", () => {
      open("/picker?q=a%20b");
      const state = createColorState();
      render(<UrlStateSync {...createProps(state)} />);

      act(() => state.set(DEFAULT_COLOR));
      advance(250);

      expect(replaceState).not.toHaveBeenCalled();
      expect(currentUrl()).toBe("/picker?q=a%20b");
    });

    it("preserves unrelated parameters and the hash", () => {
      open("/picker?utm=x&c=ff0000&tab=2#formats");
      const state = createColorState();
      render(<UrlStateSync {...createProps(state)} />);

      act(() => state.set("00ff00"));
      advance(250);

      expect(currentUrl()).toBe("/picker?utm=x&c=00ff00&tab=2#formats");
    });

    it("leaves a clean URL when the state returns to its default", () => {
      open("/picker?c=ff0000#formats");
      const state = createColorState();
      render(<UrlStateSync {...createProps(state)} />);

      act(() => state.set(DEFAULT_COLOR));
      advance(250);

      expect(currentUrl()).toBe("/picker#formats");
    });

    it("does not apply its own write when the router reports it back", () => {
      const state = createColorState();
      const props = createProps(state);
      render(<UrlStateSync {...props} />);

      act(() => state.set("ff0000"));
      advance(250);

      expect(router.query).toBe("c=ff0000");
      expect(props.apply).not.toHaveBeenCalled();
    });

    it("does not apply an older write that the router reports late", () => {
      const state = createColorState();
      const props = createProps(state);
      render(<UrlStateSync {...props} />);

      routerFollowsHistory = false;
      act(() => state.set("ff0000"));
      advance(250);
      act(() => state.set("00ff00"));
      advance(250);
      expect(currentUrl()).toBe("/picker?c=00ff00");

      // The router catches up one write at a time.
      act(() => router.set("c=ff0000"));
      act(() => router.set("c=00ff00"));

      expect(props.apply).not.toHaveBeenCalled();
      expect(state.color).toBe("00ff00");
    });

    it("survives history.replaceState throwing", () => {
      const state = createColorState();
      render(<UrlStateSync {...createProps(state)} />);
      replaceState.mockImplementationOnce(() => {
        throw new DOMException("too many calls", "SecurityError");
      });

      act(() => state.set("ff0000"));
      expect(() => advance(250)).not.toThrow();
      expect(currentUrl()).toBe("/picker");

      // The next change is written as usual.
      act(() => state.set("00ff00"));
      advance(250);
      expect(currentUrl()).toBe("/picker?c=00ff00");
    });
  });

  describe("navigation and cleanup", () => {
    it("cancels a pending write on unmount instead of flushing it", () => {
      const state = createColorState();
      const { unmount } = render(<UrlStateSync {...createProps(state)} />);

      act(() => state.set("ff0000"));
      unmount();
      advance(1000);

      expect(replaceState).not.toHaveBeenCalled();
      expect(currentUrl()).toBe("/picker");
    });

    it("unsubscribes on unmount", () => {
      const state = createColorState();
      const { unmount } = render(<UrlStateSync {...createProps(state)} />);
      unmount();

      act(() => state.set("ff0000"));
      advance(1000);

      expect(replaceState).not.toHaveBeenCalled();
    });

    it("skips a write when the pathname is no longer this page's", () => {
      const state = createColorState();
      render(<UrlStateSync {...createProps(state)} />);

      act(() => state.set("ff0000"));
      // A client navigation has changed the URL, but this page is still mounted.
      realReplaceState(null, "", "/contrast?fg=112233");
      advance(250);

      expect(replaceState).not.toHaveBeenCalled();
      expect(currentUrl()).toBe("/contrast?fg=112233");
    });

    it("drops a pending write when back or forward is used", () => {
      open("/picker?c=ff0000");
      const state = createColorState();
      const props = createProps(state);
      render(<UrlStateSync {...props} />);

      act(() => state.set("00ff00"));
      navigate("/picker?c=0000ff");
      advance(1000);

      expect(currentUrl()).toBe("/picker?c=0000ff");
      expect(state.color).toBe("0000ff");
      expect(replaceState).not.toHaveBeenCalled();
    });

    it("applies the URL again when the page is shown again", () => {
      open("/picker?c=ff0000");
      const state = createColorState();
      const props = createProps(state);
      // StrictMode cleans up and re-runs effects, as Next.js does for a page
      // that was hidden after navigating away and is then returned to.
      render(
        <StrictMode>
          <UrlStateSync {...props} />
        </StrictMode>,
      );

      expect(props.apply).toHaveBeenCalledTimes(2);
      expect(state.subscribe).toHaveBeenCalledTimes(2);

      act(() => state.set("00ff00"));
      advance(250);

      expect(replaceState).toHaveBeenCalledTimes(1);
      expect(currentUrl()).toBe("/picker?c=00ff00");
    });
  });

  describe("props", () => {
    it("does not resubscribe when the parent passes new functions", () => {
      const state = createColorState();
      const { rerender } = render(<UrlStateSync {...createProps(state)} />);

      rerender(<UrlStateSync {...createProps(state)} />);
      rerender(<UrlStateSync {...createProps(state)} />);

      expect(state.subscribe).toHaveBeenCalledTimes(1);
    });

    it("uses the functions from the latest render", () => {
      const state = createColorState();
      const first = createProps(state);
      const { rerender } = render(<UrlStateSync {...first} />);
      const second = createProps(state, {
        write: vi.fn((color: string, params: URLSearchParams) => {
          params.set("color", color);
        }),
        delay: 50,
      });
      rerender(<UrlStateSync {...second} />);
      vi.mocked(first.write).mockClear();

      act(() => state.set("ff0000"));
      advance(50);

      expect(first.write).not.toHaveBeenCalled();
      expect(currentUrl()).toBe("/picker?color=ff0000");

      navigate("/picker?c=00ff00");

      expect(second.apply).toHaveBeenCalledExactlyOnceWith("00ff00");
      expect(first.apply).not.toHaveBeenCalled();
    });
  });
});
