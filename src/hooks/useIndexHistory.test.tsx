import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/token", () => ({
  getApiAuthToken: vi.fn(async () => "test-id-token"),
}));

import {
  currentMonthForExchange,
  indexHistoryKey,
  isSettledMonth,
  shouldRetryIndexHistory,
  useIndexHistory,
} from "./useIndexHistory";
import { IndexHistoryError } from "@/lib/market/indexHistoryApi";

/** Sessions for a month, generated so any month the tests navigate to is non-empty. */
const sessionsFor = (month: string): Array<{ date: string; close: number }> => {
  if (month === "2026-10") {
    return [
      { date: "2026-10-29", close: 23000 },
      { date: "2026-10-30", close: 23053.0996 },
    ];
  }
  if (month === "2026-11") {
    return [
      { date: "2026-11-02", close: 23300.5 },
      { date: "2026-11-03", close: 23450 },
      { date: "2026-11-04", close: 23960.5996 },
    ];
  }
  // A settled month: three ordinary weekday sessions, distinct closes.
  return [
    { date: `${month}-02`, close: 21000.25 },
    { date: `${month}-03`, close: 21150.5 },
    { date: `${month}-04`, close: 21040.75 },
  ];
};

const okPayload = (index: string, from: string, to: string, stale = false) => ({
  index,
  name: "NIFTY 50",
  currency: "INR",
  from,
  to,
  sessions: sessionsFor(from.slice(0, 7)),
  cached: false,
  stale,
  fetchedAt: "2026-11-15T10:00:00.000Z",
});

const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText: status === 200 ? "OK" : "Error",
  headers: new Headers(headers),
  json: async () => body,
  clone() {
    return this;
  },
});

const monthOfUrl = (url: unknown): string =>
  new URL(String(url), "http://localhost").searchParams.get("from")!.slice(0, 7);

const createWrapper = (client: QueryClient) =>
  ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client }, children);

const newClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } },
  });

/** The exchange's live month for the frozen clock the tests run under. */
const liveMonth = currentMonthForExchange("NSE", new Date("2026-11-15T10:00:00.000Z"));
const settledMonth = "2026-06";

describe("useIndexHistory month requests", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockImplementation(async (url: unknown) => {
      const month = monthOfUrl(url);
      return jsonResponse(okPayload("NIFTY50", `${month}-01`, `${month}-28`));
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    fetchMock.mockReset();
  });

  it("requests the displayed month's exact inclusive bounds", async () => {
    const client = newClient();
    const { result, unmount } = renderHook(
      () => useIndexHistory("NIFTY50", "2026-11"),
      { wrapper: createWrapper(client) },
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await waitFor(() => expect(result.current.status).toBe("ready"));

    const called = String(fetchMock.mock.calls[0][0]);
    expect(called).toContain("/api/index-history");
    expect(called).toContain("index=NIFTY50");
    expect(called).toContain("from=2026-11-01");
    expect(called).toContain("to=2026-11-30");
    unmount();
  });

  it("sends the ID token so the fail-closed endpoint does not 401", async () => {
    const client = newClient();
    const { unmount } = renderHook(() => useIndexHistory("NIFTY50", "2026-11"), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const init = fetchMock.mock.calls[0][1] as { headers: HeadersInit };
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer test-id-token");
    unmount();
  });

  /* ── 7.2 repeated calls share one request ─────────────────────────────── */

  it("issues one request when two components ask for the same month", async () => {
    const client = newClient();
    const wrapper = createWrapper(client);

    const first = renderHook(() => useIndexHistory("NIFTY50", "2026-11"), { wrapper });
    const second = renderHook(() => useIndexHistory("NIFTY50", "2026-11"), { wrapper });

    await waitFor(() => expect(first.result.current.status).toBe("ready"));
    await waitFor(() => expect(second.result.current.status).toBe("ready"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    first.unmount();
    second.unmount();
  });

  it("does not refetch a settled month when the view is left and re-entered", async () => {
    const client = newClient();
    const wrapper = createWrapper(client);

    const view = renderHook(() => useIndexHistory("NIFTY50", settledMonth), { wrapper });
    await waitFor(() => expect(view.result.current.status).toBe("ready"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    view.unmount();

    // A fresh mount of the same (index, month) must reuse the cached entry.
    const reopened = renderHook(() => useIndexHistory("NIFTY50", settledMonth), { wrapper });
    await waitFor(() => expect(reopened.result.current.status).toBe("ready"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(isSettledMonth(settledMonth, "NSE")).toBe(true);
    reopened.unmount();
  });

  it("treats the live month as settled-never, so it stays refetchable", async () => {
    const client = newClient();
    const wrapper = createWrapper(client);

    const view = renderHook(() => useIndexHistory("NIFTY50", liveMonth), { wrapper });
    await waitFor(() => expect(view.result.current.status).toBe("ready"));
    view.unmount();

    // `staleTime: 60_000` is what makes a remount refetch; assert the policy
    // rather than racing a fake clock past it. (The installed react-query
    // version types `options` narrowly, so read the two policy fields directly.)
    const options = client.getQueryCache().find({
      queryKey: indexHistoryKey("NIFTY50", liveMonth),
    })?.options as { staleTime?: number; refetchOnWindowFocus?: boolean | "always" } | undefined;
    expect(options?.staleTime).toBe(60_000);
    expect(options?.refetchOnWindowFocus).not.toBe(false);
    expect(isSettledMonth(liveMonth, "NSE")).toBe(false);
  });

  it("keys the cache by index as well as month", async () => {
    const client = newClient();
    const wrapper = createWrapper(client);

    const nifty = renderHook(() => useIndexHistory("NIFTY50", settledMonth), { wrapper });
    await waitFor(() => expect(nifty.result.current.status).toBe("ready"));
    const sp = renderHook(() => useIndexHistory("SP500", settledMonth), { wrapper });
    await waitFor(() => expect(sp.result.current.status).toBe("ready"));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(client.getQueryData(indexHistoryKey("NIFTY50", settledMonth))).toBeDefined();
    expect(client.getQueryData(indexHistoryKey("SP500", settledMonth))).toBeDefined();
    nifty.unmount();
    sp.unmount();
  });
});

/* ── 7.3 the neighbouring month and the single loading cell ─────────────── */

describe("useIndexHistory neighbouring-month baseline", () => {
  const fetchMock = vi.fn();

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

  it("does not request a neighbour when the caller does not need one", async () => {
    fetchMock.mockImplementation(async (url: unknown) => {
      const month = monthOfUrl(url);
      return jsonResponse(okPayload("NIFTY50", `${month}-01`, `${month}-28`));
    });

    const client = newClient();
    const { result, unmount } = renderHook(() => useIndexHistory("NIFTY50", "2026-11"), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(result.current.status).toBe("ready"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.neighbourSessions).toEqual([]);
    expect(result.current.neighbourLoading).toBe(false);
    unmount();
  });

  it("requests the previous month and exposes its sessions as baselines", async () => {
    fetchMock.mockImplementation(async (url: unknown) => {
      const month = monthOfUrl(url);
      return jsonResponse(okPayload("NIFTY50", `${month}-01`, `${month}-28`));
    });

    const client = newClient();
    const { result, unmount } = renderHook(
      () => useIndexHistory("NIFTY50", "2026-11", { requiresNeighbour: true }),
      { wrapper: createWrapper(client) },
    );

    await waitFor(() => expect(result.current.status).toBe("ready"));
    await waitFor(() => expect(result.current.neighbourLoading).toBe(false));

    const requested = fetchMock.mock.calls.map((call) => monthOfUrl(call[0]));
    expect(requested).toContain("2026-10");
    expect(requested).toContain("2026-11");
    // The 30 Oct session is the baseline the 2 Nov cell needs.
    expect(result.current.neighbourSessions.map((s) => s.date)).toContain("2026-10-30");
    unmount();
  });

  it("reports the neighbour as loading rather than absent while it is in flight", async () => {
    let releaseNeighbour: (() => void) | null = null;
    fetchMock.mockImplementation(async (url: unknown) => {
      const month = monthOfUrl(url);
      if (month === "2026-10") {
        // Hold the neighbour open so the hook's state is observable mid-flight.
        await new Promise<void>((resolve) => {
          releaseNeighbour = resolve;
        });
      }
      return jsonResponse(okPayload("NIFTY50", `${month}-01`, `${month}-28`));
    });

    const client = newClient();
    const { result, unmount } = renderHook(
      () => useIndexHistory("NIFTY50", "2026-11", { requiresNeighbour: true }),
      { wrapper: createWrapper(client) },
    );

    await waitFor(() => expect(result.current.status).toBe("ready"));
    // The month itself is ready, but the first cell's baseline is not: the
    // grid must show that one cell as loading, never as unavailable.
    expect(result.current.neighbourLoading).toBe(true);
    expect(result.current.neighbourSessions).toEqual([]);

    releaseNeighbour?.();
    await waitFor(() => expect(result.current.neighbourLoading).toBe(false));
    expect(result.current.neighbourSessions.length).toBeGreaterThan(0);
    unmount();
  });
});

/* ── 7.4 loading / error / empty / stale ────────────────────────────────── */

describe("useIndexHistory states", () => {
  const fetchMock = vi.fn();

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

  it("is loading before the first response", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const client = newClient();
    const { result, unmount } = renderHook(() => useIndexHistory("NIFTY50", "2026-11"), {
      wrapper: createWrapper(client),
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe("loading");
    expect(result.current.sessions).toEqual([]);
    unmount();
  });

  it("reports an upstream failure with no cached data as an error", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "Index history is temporarily unavailable" }, 503));

    const client = newClient();
    const { result, unmount } = renderHook(() => useIndexHistory("NIFTY50", settledMonth), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toContain("temporarily unavailable");
    // No fabricated values: the failure yields no sessions, not zeros.
    expect(result.current.sessions).toEqual([]);
    expect(result.current.stale).toBe(false);
    unmount();
  });

  it("surfaces a 401 as unauthenticated rather than as an empty month or generic error", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "Authentication required" }, 401));

    const client = newClient();
    const { result, unmount } = renderHook(() => useIndexHistory("NIFTY50", settledMonth), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(result.current.status).toBe("unauthenticated"));
    expect(result.current.error).toMatch(/sign in/i);
    unmount();
  });

  it("surfaces a 403 as email-unverified with an accurate verification message", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "Email verification required" }, 403));

    const client = newClient();
    const { result, unmount } = renderHook(() => useIndexHistory("NIFTY50", settledMonth), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(result.current.status).toBe("email-unverified"));
    expect(result.current.error).toMatch(/verify your email/i);
    unmount();
  });

  it("surfaces a 429 as rate-limited and includes Retry-After when present", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: "Rate limit exceeded" }, 429, { "Retry-After": "12" }),
    );

    const client = newClient();
    const { result, unmount } = renderHook(() => useIndexHistory("NIFTY50", settledMonth), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(result.current.status).toBe("rate-limited"));
    expect(result.current.error).toMatch(/12 seconds/i);
    unmount();
  });

  it("does not retry 401, 403 or 429 even under React Query's default retry policy", async () => {
    expect(shouldRetryIndexHistory(0, new IndexHistoryError("Auth", 401))).toBe(false);
    expect(shouldRetryIndexHistory(0, new IndexHistoryError("Verify", 403))).toBe(false);
    expect(shouldRetryIndexHistory(0, new IndexHistoryError("Limit", 429))).toBe(false);
    expect(shouldRetryIndexHistory(0, new IndexHistoryError("Down", 503))).toBe(true);
    expect(shouldRetryIndexHistory(1, new IndexHistoryError("Down", 503))).toBe(false);

    for (const status of [401, 403, 429]) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(jsonResponse({ error: `HTTP ${status}` }, status));
      // Default QueryClient (matching App.tsx, where React Query defaults to retry: 3).
      const defaultClient = new QueryClient();
      const { result, unmount } = renderHook(() => useIndexHistory("NIFTY50", settledMonth), {
        wrapper: createWrapper(defaultClient),
      });

      await waitFor(() => expect(result.current.status).not.toBe("loading"));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      unmount();
    }
  });

  it("marks server-served cached data stale instead of calling it live", async () => {
    fetchMock.mockImplementation(async (url: unknown) => {
      const month = monthOfUrl(url);
      return jsonResponse(okPayload("NIFTY50", `${month}-01`, `${month}-28`, true));
    });

    const client = newClient();
    const { result, unmount } = renderHook(() => useIndexHistory("NIFTY50", settledMonth), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(result.current.status).toBe("stale"));
    expect(result.current.stale).toBe(true);
    expect(result.current.sessions.length).toBeGreaterThan(0);
    expect(result.current.fetchedAt).toBe("2026-11-15T10:00:00.000Z");
    unmount();
  });

  it("distinguishes a genuinely empty range from a failure", async () => {
    fetchMock.mockImplementation(async (url: unknown) => {
      const month = monthOfUrl(url);
      return jsonResponse({
        index: "NIFTY50",
        name: "NIFTY 50",
        currency: "INR",
        from: `${month}-01`,
        to: `${month}-28`,
        sessions: [],
        cached: 0,
        stale: false,
        fetchedAt: "2026-11-15T10:00:00.000Z",
      });
    });

    const client = newClient();
    const { result, unmount } = renderHook(() => useIndexHistory("NIFTY50", settledMonth), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(result.current.status).toBe("empty"));
    expect(result.current.error).toBeNull();
    unmount();
  });

  it("errors without issuing a request for an unregistered index", async () => {
    const client = newClient();
    const { result, unmount } = renderHook(() => useIndexHistory("DOWJONES", settledMonth), {
      wrapper: createWrapper(client),
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(result.current.status).toBe("error");
    expect(result.current.error).toContain("DOWJONES");
    expect(fetchMock).not.toHaveBeenCalled();
    unmount();
  });

  it("issues no request when disabled, e.g. on the signed-out path", async () => {
    const client = newClient();
    const { result, unmount } = renderHook(
      () => useIndexHistory("NIFTY50", settledMonth, { enabled: false }),
      { wrapper: createWrapper(client) },
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.sessions).toEqual([]);
    unmount();
  });
});
