import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/token", () => ({
  getApiAuthToken: vi.fn(async () => "test-id-token"),
}));

import MarketCalendar from "./MarketCalendar";

const jsonResponse = (body: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText: status === 200 ? "OK" : "Error",
  headers: new Headers(),
  json: async () => body,
  clone() {
    return this;
  },
});

const fetchMock = vi.fn();

const renderSection = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}
    >
      <MarketCalendar />
    </QueryClientProvider>,
  );

const coverage = () => document.querySelector(".zf-mc-coverage")?.textContent ?? "";

describe("MarketCalendar C2 section", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    fetchMock.mockReset();
  });

  it("renders as a C2 card with one section heading", async () => {
    fetchMock.mockImplementation(async () => jsonResponse({ index: "NIFTY50", name: "NIFTY 50", currency: "INR", from: "2026-11-01", to: "2026-11-15", sessions: [], cached: false, stale: false, fetchedAt: "2026-11-15T10:00:00.000Z" }));
    renderSection();
    const section = screen.getByRole("region", { name: "Market Calendar" });
    expect(section.className).toContain("zf-card");
    // The view's own title is suppressed, so the card heading is not repeated.
    expect(screen.queryByText("Market Calendar", { selector: ".zf-mc-title" })).toBeNull();
    await waitFor(() => expect(coverage()).toContain("no sessions"));
  });

  it("states the first and last dates actually returned, never the requested range", async () => {
    fetchMock.mockImplementation(async (url: unknown) => {
      const from = new URL(String(url), "http://localhost").searchParams.get("from")!;
      const month = from.slice(0, 7);
      return jsonResponse({
        index: "NIFTY50", name: "NIFTY 50", currency: "INR", from, to: `${month}-15`,
        sessions: [
          { date: `${month}-03`, close: 100 },
          { date: `${month}-04`, close: 101 },
          { date: `${month}-05`, close: 102 },
        ],
        cached: false, stale: false, fetchedAt: "2026-11-15T10:00:00.000Z",
      });
    });
    renderSection();
    await waitFor(() => expect(coverage()).toContain("3 sessions, 3 Nov 2026 to 5 Nov 2026"));
    expect(coverage()).not.toContain("provisional");
  });

  it("shows an unavailable state, not zeros, when the provider is unreachable", async () => {
    fetchMock.mockImplementation(async () => jsonResponse({ error: "Index history is temporarily unavailable" }, 503));
    renderSection();
    // The hook retries a 503 once (about one second) before settling on the error.
    await waitFor(() => expect(coverage()).toContain("No daily closes are available"), { timeout: 5000 });
    expect(screen.getByRole("button", { name: /try again/i })).toBeTruthy();
    expect(coverage()).not.toMatch(/\b0 sessions\b/);
    expect(screen.queryAllByRole("gridcell")).toHaveLength(0);
  });
});
