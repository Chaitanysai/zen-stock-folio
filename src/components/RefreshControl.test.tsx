import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RefreshControl from "./RefreshControl";

afterEach(() => vi.useRealTimers());

/** Mirrors `useLivePrices`: the request is pending until the test resolves it. */
function pendingRefresh() {
  let resolve: () => void = () => {};
  const refresh = vi.fn(() => new Promise<void>((r) => { resolve = r; }));
  return { refresh, finish: () => act(async () => { resolve(); }) };
}

async function click(name: string) {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
}

const rerenderWith = (view: { rerender: (ui: ReactElement) => void }, ui: ReactElement) => act(() => view.rerender(ui));

describe("RefreshControl", () => {
  it("spins only while a request is in flight and ignores repeat clicks", async () => {
    const { refresh, finish } = pendingRefresh();
    const view = render(<RefreshControl refresh={refresh} loading={false} error={null} />);
    expect(screen.getByRole("button", { name: "Refresh prices" })).toHaveAttribute("data-phase", "idle");
    await click("Refresh prices");
    rerenderWith(view, <RefreshControl refresh={refresh} loading error={null} />);
    expect(screen.getByRole("button", { name: "Refreshing prices" })).toHaveAttribute("data-phase", "loading");
    await click("Refreshing prices");
    await click("Refreshing prices");
    expect(refresh).toHaveBeenCalledTimes(1);
    rerenderWith(view, <RefreshControl refresh={refresh} loading={false} error={null} />);
    await finish();
    expect(screen.getByRole("button", { name: "Refresh prices" })).not.toHaveAttribute("data-phase", "loading");
  });

  it("announces success, then returns to idle", async () => {
    vi.useFakeTimers();
    const { refresh, finish } = pendingRefresh();
    const view = render(<RefreshControl refresh={refresh} loading={false} error={null} />);
    await click("Refresh prices");
    rerenderWith(view, <RefreshControl refresh={refresh} loading error={null} />);
    rerenderWith(view, <RefreshControl refresh={refresh} loading={false} error={null} />);
    await finish();
    expect(screen.getByRole("status")).toHaveTextContent("Prices refreshed");
    act(() => { vi.advanceTimersByTime(2500); });
    expect(screen.getByRole("button", { name: "Refresh prices" })).toHaveAttribute("data-phase", "idle");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("announces a failure with the reason", async () => {
    const { refresh, finish } = pendingRefresh();
    const view = render(<RefreshControl refresh={refresh} loading={false} error={null} />);
    await click("Refresh prices");
    rerenderWith(view, <RefreshControl refresh={refresh} loading error={null} />);
    rerenderWith(view, <RefreshControl refresh={refresh} loading={false} error="Provider unavailable" />);
    await finish();
    expect(screen.getByRole("status")).toHaveTextContent("Price refresh failed: Provider unavailable");
    expect(screen.getByRole("button", { name: "Refresh failed. Try again" })).toHaveAttribute("data-phase", "failed");
  });

  it("settles a collapsed request that never toggled loading", async () => {
    const refresh = vi.fn(async () => {});
    render(<RefreshControl refresh={refresh} loading={false} error={null} />);
    await click("Refresh prices");
    expect(screen.getByRole("status")).toHaveTextContent("Prices refreshed");
  });

  it("does not announce a background poll", () => {
    const refresh = vi.fn();
    const view = render(<RefreshControl refresh={refresh} loading={false} error={null} />);
    rerenderWith(view, <RefreshControl refresh={refresh} loading error={null} />);
    expect(screen.getByRole("button", { name: "Refreshing prices" })).toHaveAttribute("data-phase", "loading");
    rerenderWith(view, <RefreshControl refresh={refresh} loading={false} error={null} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(refresh).not.toHaveBeenCalled();
  });
});
