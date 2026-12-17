import { render, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { useHydrated } from "@/hooks/use-hydrated";

function Probe({ seen }: { seen?: boolean[] }) {
  const hydrated = useHydrated();
  seen?.push(hydrated);
  return <span>{hydrated ? "client" : "server"}</span>;
}

describe("useHydrated", () => {
  it("is false in server-rendered markup", () => {
    expect(renderToString(<Probe />)).toContain("server");
  });

  it("is true once rendered on the client", () => {
    const { result } = renderHook(() => useHydrated());
    expect(result.current).toBe(true);
  });

  it("starts false while hydrating server markup, then turns true", () => {
    const seen: boolean[] = [];
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(<Probe />);

    render(<Probe seen={seen} />, { container, hydrate: true });

    expect(seen[0]).toBe(false);
    expect(seen.at(-1)).toBe(true);
    expect(container).toHaveTextContent("client");
  });
});
