// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onRequest, onRequestGet, onRequestOptions } from "./index-history";
import { authedRequest, kvBinding, makeEnv, restoreIdentity, stubIdentity, upstreamJson } from "./_lib/testHelpers";
import { INDEX_HISTORY_MAX_SPAN_DAYS } from "./_lib/historySchema";

const URL = "https://zenfolio.pages.dev/api/index-history";

const epoch = (date: string): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 1000;
};

const chartBody = (
  rows: Array<{ date: string; close: number | null }>,
  timeZone = "Asia/Kolkata",
) => ({
  chart: {
    result: [
      {
        meta: { exchangeTimezoneName: timeZone, regularMarketPrice: 26000 },
        timestamp: rows.map((r) => epoch(r.date)),
        indicators: { quote: [{ close: rows.map((r) => r.close) }] },
      },
    ],
    error: null,
  },
});

/** November 2026 closes, including the two real gaps (no 11-10, no 11-24). */
const NOV_2026: Array<{ date: string; close: number }> = [
  { date: "2026-11-02", close: 25767.7 },
  { date: "2026-11-03", close: 25820.5 },
  { date: "2026-11-04", close: 25690.1 },
  { date: "2026-11-05", close: 25810.4 },
  { date: "2026-11-06", close: 25740.2 },
  { date: "2026-11-09", close: 25895.3 },
  { date: "2026-11-11", close: 25990.8 },
  { date: "2026-11-12", close: 25890.4 },
  { date: "2026-11-13", close: 25935.6 },
  { date: "2026-11-16", close: 26110.2 },
  { date: "2026-11-17", close: 26150.9 },
  { date: "2026-11-18", close: 26220.4 },
  { date: "2026-11-19", close: 26160.7 },
  { date: "2026-11-20", close: 26310.5 },
];

const stubUpstreams = (
  routes: Array<{ match?: string; status?: number; body: unknown }>,
) => {
  const mock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    for (const route of routes) {
      if (!route.match || url.includes(route.match)) return upstreamJson(route.body, route.status ?? 200);
    }
    return upstreamJson({}, 404);
  });
  vi.stubGlobal("fetch", mock);
  return mock;
};

const get = (query: string, env = makeEnv()) =>
  onRequestGet({
    request: authedRequest(`${URL}?${query}`, undefined, "good-token", "GET"),
    env,
    params: {},
  });

beforeEach(() => stubIdentity("user-1"));
afterEach(() => {
  restoreIdentity();
  vi.unstubAllGlobals();
});

describe("GET /api/index-history — authentication", () => {
  it("returns 401 without a token and never contacts a provider", async () => {
    const mock = stubUpstreams([{ body: chartBody(NOV_2026) }]);
    const res = await onRequestGet({
      request: new Request(`${URL}?index=NIFTY50&from=2026-11-01&to=2026-11-30`),
      env: makeEnv(),
      params: {},
    });
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: string }).error).toMatch(/Authentication required/i);
    expect(mock).not.toHaveBeenCalled();
  });

  it("returns 403 for an unverified email and never contacts a provider", async () => {
    stubIdentity("user-unverified", false);
    const mock = stubUpstreams([{ body: chartBody(NOV_2026) }]);
    const res = await get("index=NIFTY50&from=2026-11-01&to=2026-11-30");
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toMatch(/Email verification required/i);
    expect(mock).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After once the per-user budget is spent", async () => {
    stubUpstreams([{ body: chartBody(NOV_2026) }]);
    const env = makeEnv({ PRICE_CACHE: kvBinding() as unknown as KVNamespace });
    let last: Response | null = null;
    for (let i = 0; i < 65; i++) {
      last = await get("index=NIFTY50&from=2026-11-01&to=2026-11-30", env);
      if (last.status === 429) break;
    }
    expect(last?.status).toBe(429);
    expect(last?.headers.get("Retry-After")).toBeTruthy();
  });
});

describe("GET /api/index-history — request validation", () => {
  it("rejects an unknown index without contacting any provider", async () => {
    const mock = stubUpstreams([{ body: chartBody(NOV_2026) }]);
    const res = await get("index=RELIANCE&from=2026-11-01&to=2026-11-30");
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain("RELIANCE");
    expect(mock).not.toHaveBeenCalled();
  });

  it("rejects a missing index id naming the offending field", async () => {
    const res = await get("from=2026-11-01&to=2026-11-30");
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain("index");
  });

  it("rejects an unparseable date naming the offending field", async () => {
    const res = await get("index=NIFTY50&from=2026-13-45&to=2026-12-01");
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain("from");
  });

  it("rejects a range whose end precedes its start", async () => {
    const res = await get("index=NIFTY50&from=2026-11-30&to=2026-11-01");
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toMatch(/to/);
  });

  it("rejects a range beyond the documented maximum span, stating that maximum", async () => {
    const res = await get("index=NIFTY50&from=2025-01-01&to=2026-12-01");
    const body = (await res.json()) as { error: string };
    expect(res.status).toBe(400);
    expect(body.error).toContain(String(INDEX_HISTORY_MAX_SPAN_DAYS));
  });

  it("answers preflight and rejects non-GET methods with JSON 405", async () => {
    const options = await onRequestOptions({
      request: new Request(URL, { method: "OPTIONS" }),
      env: makeEnv(),
      params: {},
    });
    expect(options.status).toBe(204);

    const corsOptions = await onRequest({
      request: new Request(URL, {
        method: "OPTIONS",
        headers: { Origin: "https://zenfolio.pages.dev" },
      }),
      env: makeEnv({ ALLOWED_ORIGINS: "https://zenfolio.pages.dev" }),
      params: {},
    });
    expect(corsOptions.status).toBe(204);
    expect(corsOptions.headers.get("Access-Control-Allow-Origin")).toBe("https://zenfolio.pages.dev");

    const post = await onRequest({
      request: new Request(URL, { method: "POST" }),
      env: makeEnv(),
      params: {},
    });
    expect(post.status).toBe(405);
    expect(post.headers.get("Content-Type")).toContain("application/json");
    expect(post.headers.get("Allow")).toContain("GET");
    expect(((await post.json()) as { error: string }).error).toMatch(/method not allowed/i);
  });
});

describe("GET /api/index-history — successful range", () => {
  it("returns validated sessions ascending, with index metadata", async () => {
    stubUpstreams([{ body: chartBody(NOV_2026) }]);
    const res = await get("index=NIFTY50&from=2026-11-01&to=2026-11-30");
    const body = (await res.json()) as {
      index: string;
      name: string;
      currency: string;
      sessions: Array<{ date: string; close: number }>;
      cached: boolean;
      stale: boolean;
      fetchedAt: string;
    };

    expect(res.status).toBe(200);
    expect(body.index).toBe("NIFTY50");
    expect(body.name).toBe("NIFTY 50");
    expect(body.currency).toBe("INR");
    expect(body.stale).toBe(false);
    expect(body.fetchedAt).toBeTruthy();
    expect(body.sessions.map((s) => s.date)).toEqual(
      [...body.sessions.map((s) => s.date)].sort(),
    );
    expect(body.sessions).toHaveLength(NOV_2026.length);
  });

  it("omits weekends and holidays rather than returning placeholders or zeros", async () => {
    stubUpstreams([{ body: chartBody(NOV_2026) }]);
    const res = await get("index=NIFTY50&from=2026-11-01&to=2026-11-30");
    const body = (await res.json()) as { sessions: Array<{ date: string; close: number }> };

    const dates = body.sessions.map((s) => s.date);
    // Real November 2026 gaps: no 11-10 and no 11-24.
    expect(dates).not.toContain("2026-11-10");
    expect(dates).not.toContain("2026-11-24");
    // Weekends never appear at all.
    for (const day of ["2026-11-01", "2026-11-07", "2026-11-08", "2026-11-14", "2026-11-15"]) {
      expect(dates).not.toContain(day);
    }
    // And no zero-valued placeholder slipped in.
    expect(body.sessions.every((s) => s.close > 0)).toBe(true);
  });

  it("does not leak credentials, upstream URLs or provider error bodies", async () => {
    stubUpstreams([{ body: chartBody(NOV_2026) }]);
    const res = await get("index=NIFTY50&from=2026-11-01&to=2026-11-30", makeEnv({ FIREBASE_API_KEY: "secret-key-value" }));
    const text = JSON.stringify(await res.json());

    expect(text).not.toContain("secret-key-value");
    expect(text).not.toContain("query1.finance.yahoo.com");
    expect(text).not.toContain("regularMarketPrice");
    expect(res.headers.get("Authorization")).toBeNull();
  });

  it("returns an empty session list — not a failure — for a range with no sessions", async () => {
    stubUpstreams([{ body: { chart: { result: [{ meta: { exchangeTimezoneName: "Asia/Kolkata", regularMarketPrice: 26000 }, timestamp: null, indicators: { quote: [{ close: null }] } }], error: null } } }]);
    const res = await get("index=NIFTY50&from=2026-11-07&to=2026-11-08");
    const body = (await res.json()) as { sessions: unknown[] };
    expect(res.status).toBe(200);
    expect(body.sessions).toEqual([]);
  });
});

describe("GET /api/index-history — caching", () => {
  it("serves a warm month from cache without contacting the provider", async () => {
    const binding = kvBinding({
      "hist:NIFTY50:2026-11": { sessions: NOV_2026, fetchedAt: "2026-11-30T10:00:00Z", month: "2026-11" },
    });
    const mock = stubUpstreams([{ body: chartBody(NOV_2026) }]);

    const res = await get("index=NIFTY50&from=2026-11-01&to=2026-11-30", makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }));
    const body = (await res.json()) as { sessions: unknown[]; cached: boolean; fetchedAt: string };

    expect(res.status).toBe(200);
    expect(body.cached).toBe(true);
    expect(body.sessions).toHaveLength(NOV_2026.length);
    expect(body.fetchedAt).toBe("2026-11-30T10:00:00Z");
    expect(mock).not.toHaveBeenCalled();
    void binding;
  });

  it("caches a freshly fetched month for reuse", async () => {
    const binding = kvBinding();
    stubUpstreams([{ body: chartBody(NOV_2026) }]);
    await get("index=NIFTY50&from=2026-11-01&to=2026-11-30", makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }));

    const keys = binding.put.mock.calls.map((c) => c[0]);
    expect(keys).toContain("hist:NIFTY50:2026-11");
  });

  it("never caches a provider failure", async () => {
    const binding = kvBinding();
    stubUpstreams([{ status: 500, body: {} }]);
    const res = await get("index=NIFTY50&from=2026-11-01&to=2026-11-30", makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }));
    expect(res.status).toBe(503);
    expect(binding.put).not.toHaveBeenCalled();
  });

  it("serves warm cached sessions marked stale when a live-month refresh fails upstream", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-20T12:00:00Z"));
    try {
      const binding = kvBinding({
        "hist:NIFTY50:2026-11": {
          sessions: NOV_2026,
          // 30 minutes old — past the 15-minute live-month freshness window.
          fetchedAt: "2026-11-20T11:30:00Z",
          month: "2026-11",
        },
      });
      const env = makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace });
      const mock = stubUpstreams([{ status: 503, body: {} }]);
      const res = await get("index=NIFTY50&from=2026-11-01&to=2026-11-30", env);
      const body = (await res.json()) as {
        stale: boolean;
        fetchedAt: string;
        cached: boolean;
        sessions: Array<{ date: string }>;
      };
      expect(mock).toHaveBeenCalledTimes(1);
      expect(res.status).toBe(200);
      expect(body.cached).toBe(true);
      expect(body.stale).toBe(true);
      expect(body.fetchedAt).toBe("2026-11-20T11:30:00Z");
      expect(body.sessions).toHaveLength(NOV_2026.length);
    } finally {
      vi.useRealTimers();
    }
  });

  it("serves a valid empty cached settled month from cache without contacting the provider", async () => {
    const binding = kvBinding({
      "hist:NIFTY50:2026-11": {
        sessions: [],
        fetchedAt: "2026-11-30T10:00:00Z",
        month: "2026-11",
      },
    });
    const mock = stubUpstreams([{ status: 500, body: {} }]);
    const res = await get(
      "index=NIFTY50&from=2026-11-01&to=2026-11-30",
      makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }),
    );
    const body = (await res.json()) as { sessions: unknown[]; cached: boolean; stale: boolean; fetchedAt: string };

    expect(res.status).toBe(200);
    expect(body.sessions).toEqual([]);
    expect(body.cached).toBe(true);
    expect(body.stale).toBe(false);
    expect(body.fetchedAt).toBe("2026-11-30T10:00:00Z");
    expect(mock).not.toHaveBeenCalled();
  });

  it("serves a valid empty stale live-month cache as 200 stale when upstream fails", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-01T12:00:00Z"));
    try {
      const binding = kvBinding({
        "hist:NIFTY50:2026-11": {
          sessions: [],
          fetchedAt: "2026-11-01T11:00:00Z",
          month: "2026-11",
        },
      });
      const mock = stubUpstreams([{ status: 503, body: {} }]);
      const res = await get(
        "index=NIFTY50&from=2026-11-01&to=2026-11-30",
        makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }),
      );
      const body = (await res.json()) as { sessions: unknown[]; cached: boolean; stale: boolean; fetchedAt: string };

      expect(mock).toHaveBeenCalledTimes(1);
      expect(res.status).toBe(200);
      expect(body.sessions).toEqual([]);
      expect(body.cached).toBe(true);
      expect(body.stale).toBe(true);
      expect(body.fetchedAt).toBe("2026-11-01T11:00:00Z");
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns 503 without leaking HTML when upstream responds 429 HTML", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html><body>Too Many Requests</body></html>", { status: 429 })),
    );
    const res = await get(
      "index=NIFTY50&from=2026-11-01&to=2026-11-30",
      makeEnv({ PRICE_CACHE: kvBinding() as unknown as KVNamespace }),
    );
    const text = await res.text();
    expect(res.status).toBe(503);
    expect(text).not.toContain("<html");
    expect(JSON.parse(text)).toEqual({ error: "Index history is temporarily unavailable" });
  });

  it("serves all four supported indices with their expected metadata", async () => {
    const expected = [
      { id: "NIFTY50", name: "NIFTY 50", currency: "INR", tz: "Asia/Kolkata" },
      { id: "SENSEX", name: "BSE SENSEX", currency: "INR", tz: "Asia/Kolkata" },
      { id: "SP500", name: "S&P 500", currency: "USD", tz: "America/New_York" },
      { id: "NASDAQ", name: "NASDAQ Composite", currency: "USD", tz: "America/New_York" },
    ] as const;

    for (const item of expected) {
      stubUpstreams([{ body: chartBody([{ date: "2026-11-02", close: 1000 }], item.tz) }]);
      const res = await get(`index=${item.id}&from=2026-11-01&to=2026-11-30`);
      const body = (await res.json()) as { index: string; name: string; currency: string; cached: boolean };
      expect(res.status).toBe(200);
      expect(body.index).toBe(item.id);
      expect(body.name).toBe(item.name);
      expect(body.currency).toBe(item.currency);
      expect(typeof body.cached).toBe("boolean");
    }
  });

  it("reports 503 with no invented values when the provider fails and nothing is cached", async () => {
    stubUpstreams([{ status: 503, body: {} }]);
    const res = await get("index=NIFTY50&from=2026-11-01&to=2026-11-30", makeEnv({ PRICE_CACHE: kvBinding() as unknown as KVNamespace }));
    const body = (await res.json()) as { error: string; sessions?: unknown };
    expect(res.status).toBe(503);
    expect(body.sessions).toBeUndefined();
  });

  it("still answers without the KV binding (no-cache degradation)", async () => {
    stubUpstreams([{ body: chartBody(NOV_2026) }]);
    const res = await get("index=NIFTY50&from=2026-11-01&to=2026-11-30", makeEnv());
    expect(res.status).toBe(200);
  });
});

describe("GET /api/index-history — multi-month ranges", () => {
  it("assembles a range spanning a month boundary from both months", async () => {
    const october = [{ date: "2026-10-30", close: 25000 }];
    const november = [{ date: "2026-11-02", close: 25767.7 }];
    const binding = kvBinding({
      "hist:NIFTY50:2026-10": { sessions: october, fetchedAt: "2026-10-31T10:00:00Z", month: "2026-10" },
      "hist:NIFTY50:2026-11": { sessions: november, fetchedAt: "2026-11-30T10:00:00Z", month: "2026-11" },
    });
    const mock = stubUpstreams([{ body: chartBody([]) }]);

    const res = await get("index=NIFTY50&from=2026-10-30&to=2026-11-02", makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }));
    const body = (await res.json()) as { sessions: Array<{ date: string }> };

    expect(body.sessions.map((s) => s.date)).toEqual(["2026-10-30", "2026-11-02"]);
    expect(mock).not.toHaveBeenCalled();
  });
});
