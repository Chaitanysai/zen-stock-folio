import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/token", () => ({
  getApiAuthToken: vi.fn(async () => "test-id-token"),
}));

import {
  fetchIndexMonth,
  IndexHistoryError,
  parseIndexHistoryPayload,
} from "./indexHistoryApi";

describe("parseIndexHistoryPayload", () => {
  it("preserves boolean cached and stale flags and filters unusable sessions", () => {
    const parsed = parseIndexHistoryPayload({
      index: "NIFTY50",
      name: "NIFTY 50",
      currency: "INR",
      from: "2026-11-01",
      to: "2026-11-30",
      sessions: [
        { date: "2026-11-02", close: 25767.7 },
        { date: "2026-11-03", close: 0 },
        { date: "2026-11-04", close: -10 },
        { date: "2026-11-05", close: null },
        { date: "bad-date", close: 25800 },
      ],
      cached: true,
      stale: true,
      fetchedAt: "2026-11-15T10:00:00.000Z",
    });

    expect(parsed.cached).toBe(true);
    expect(parsed.stale).toBe(true);
    expect(parsed.sessions).toEqual([{ date: "2026-11-02", close: 25767.7 }]);
  });

  it("defaults cached to false when omitted and coerces legacy numeric counts", () => {
    expect(parseIndexHistoryPayload({}).cached).toBe(false);
    expect(parseIndexHistoryPayload({ cached: false }).cached).toBe(false);
    expect(parseIndexHistoryPayload({ cached: 0 }).cached).toBe(false);
    expect(parseIndexHistoryPayload({ cached: 1 }).cached).toBe(true);
  });
});

describe("fetchIndexMonth", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("maps 401, 403, 429 (with Retry-After) and 503 into IndexHistoryError", async () => {
    const cases = [
      { status: 401, body: { error: "Authentication required" }, retryAfter: null },
      { status: 403, body: { error: "Email verification required" }, retryAfter: null },
      { status: 429, body: { error: "Rate limit exceeded" }, retryAfter: 15 },
      { status: 503, body: { error: "Index history is temporarily unavailable" }, retryAfter: null },
    ];

    for (const c of cases) {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          new Response(JSON.stringify(c.body), {
            status: c.status,
            headers: {
              "Content-Type": "application/json",
              ...(c.retryAfter ? { "Retry-After": String(c.retryAfter) } : {}),
            },
          }),
        ),
      );

      let caught: unknown;
      try {
        await fetchIndexMonth("NIFTY50", "2026-11");
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(IndexHistoryError);
      const err = caught as IndexHistoryError;
      expect(err.status).toBe(c.status);
      expect(err.message).toBe(c.body.error);
      expect(err.retryAfterSeconds).toBe(c.retryAfter);
    }
  });

  it("maps invalid JSON and network/timeout errors into IndexHistoryError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>broken</html>", { status: 200 })),
    );
    await expect(fetchIndexMonth("NIFTY50", "2026-11")).rejects.toMatchObject({
      name: "IndexHistoryError",
      status: 200,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const e = new Error("timed out");
        e.name = "TimeoutError";
        throw e;
      }),
    );
    await expect(fetchIndexMonth("NIFTY50", "2026-11")).rejects.toMatchObject({
      name: "IndexHistoryError",
      status: 0,
      cancelled: false,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const e = new Error("aborted");
        e.name = "AbortError";
        throw e;
      }),
    );
    await expect(fetchIndexMonth("NIFTY50", "2026-11")).rejects.toMatchObject({
      name: "IndexHistoryError",
      status: 0,
      cancelled: true,
    });
  });
});
