// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildHistoryUrl,
  DEFAULT_TIMEZONES,
  fetchIndexHistory,
  HISTORY_PROVIDER_HEADERS,
  parseHistoryPayload,
  resolveSessionDate,
} from "./indexHistory";
import { resolveIndex } from "./indexRegistry";
import { upstreamJson } from "./testHelpers";

const NIFTY = resolveIndex("NIFTY50")!;
const SENSEX = resolveIndex("SENSEX")!;
const SP500 = resolveIndex("SP500")!;
const NASDAQ = resolveIndex("NASDAQ")!;

/** Epoch seconds at 00:00 UTC for a calendar date. */
const epoch = (date: string): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 1000;
};

/** A realistic chart payload body. */
const chartBody = (
  rows: Array<{ date: string; close: number | null }>,
  meta: Record<string, unknown> = {},
) => ({
  chart: {
    result: [
      {
        meta: { exchangeTimezoneName: "Asia/Kolkata", regularMarketPrice: 26000, ...meta },
        timestamp: rows.map((r) => epoch(r.date)),
        indicators: { quote: [{ close: rows.map((r) => r.close) }] },
      },
    ],
    error: null,
  },
});

const stubFetch = (body: unknown, status = 200) => {
  const mock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => upstreamJson(body, status));
  vi.stubGlobal("fetch", mock);
  return mock;
};

afterEach(() => vi.unstubAllGlobals());

describe("buildHistoryUrl", () => {
  it("carries the resolved symbol and an inclusive date range", () => {
    const url = buildHistoryUrl("^NSEI", "2026-11-01", "2026-11-30");
    const parsed = new URL(url);

    expect(parsed.pathname).toBe("/v8/finance/chart/%5ENSEI");
    expect(decodeURIComponent(parsed.pathname)).toBe("/v8/finance/chart/^NSEI");
    expect(parsed.searchParams.get("interval")).toBe("1d");
    // period1 = start of 2026-11-01, period2 = start of 2026-12-01 (exclusive).
    expect(Number(parsed.searchParams.get("period1"))).toBe(epoch("2026-11-01"));
    expect(Number(parsed.searchParams.get("period2"))).toBe(epoch("2026-12-01"));
  });

  it("adds exactly one day to period2 so the end date is inclusive", () => {
    const a = new URL(buildHistoryUrl("^GSPC", "2026-11-01", "2026-11-01"));
    const p1 = Number(a.searchParams.get("period1"));
    const p2 = Number(a.searchParams.get("period2"));
    expect(p2 - p1).toBe(86_400);
  });
});

describe("resolveSessionDate", () => {
  it("resolves a date in the exchange's timezone, not the process's", () => {
    // 2026-11-02 00:30 IST is still 2026-11-01 in UTC. The Indian session must
    // read as the 2nd, regardless of the machine running this test.
    const istLateNight = Date.UTC(2026, 10, 1, 19, 0) / 1000; // 2026-11-02 00:30 IST
    expect(resolveSessionDate(istLateNight, "Asia/Kolkata")).toBe("2026-11-02");
    expect(resolveSessionDate(istLateNight, "UTC")).toBe("2026-11-01");
  });

  it("does not shift an Indian session when resolved from a US timezone", () => {
    // 2026-11-02 20:00 IST — a US viewer must still see 2026-11-02.
    const ts = Date.UTC(2026, 10, 2, 14, 30) / 1000; // 20:00 IST
    expect(resolveSessionDate(ts, "Asia/Kolkata")).toBe("2026-11-02");
  });

  it("handles DST in the US zone", () => {
    // US DST ended 2026-11-01; both sides must resolve their own calendar date.
    const beforeDst = Date.UTC(2026, 9, 30, 20, 0) / 1000; // 16:00 EDT
    const afterDst = Date.UTC(2026, 10, 3, 21, 0) / 1000; // 16:00 EST
    expect(resolveSessionDate(beforeDst, "America/New_York")).toBe("2026-10-30");
    expect(resolveSessionDate(afterDst, "America/New_York")).toBe("2026-11-03");
  });
});

describe("parseHistoryPayload", () => {
  it("parses sessions in ascending date order", () => {
    const result = parseHistoryPayload(
      chartBody([
        { date: "2026-11-03", close: 25820.5 },
        { date: "2026-11-02", close: 25767.7 },
      ]),
      "2026-11-01",
      "2026-11-30",
      "Asia/Kolkata",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions.map((s) => s.date)).toEqual(["2026-11-02", "2026-11-03"]);
    expect(result.sessions[0].close).toBe(25767.7);
  });

  it("treats a null series as no sessions and NEVER falls back to regularMarketPrice", () => {
    // Observed upstream behaviour: a no-session range returns HTTP 200 with
    // timestamp:null while meta.regularMarketPrice is still populated.
    const payload = {
      chart: {
        result: [
          {
            meta: { exchangeTimezoneName: "Asia/Kolkata", regularMarketPrice: 26000 },
            timestamp: null,
            indicators: { quote: [{ close: null }] },
          },
        ],
        error: null,
      },
    };
    const result = parseHistoryPayload(payload, "2026-11-01", "2026-11-30", "Asia/Kolkata");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions).toEqual([]);
    // The regression: no session may carry the current market price.
    expect(JSON.stringify(result.sessions)).not.toContain("26000");
  });

  it("treats an empty timestamp array as no sessions", () => {
    const result = parseHistoryPayload(
      chartBody([], { regularMarketPrice: 26000 }),
      "2026-11-01",
      "2026-11-30",
      "Asia/Kolkata",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions).toEqual([]);
  });

  it("omits sessions whose close is unusable", () => {
    const result = parseHistoryPayload(
      chartBody([
        { date: "2026-11-02", close: 25767.7 },
        { date: "2026-11-03", close: null },
        { date: "2026-11-04", close: 0 },
        { date: "2026-11-05", close: -10 },
      ]),
      "2026-11-01",
      "2026-11-30",
      "Asia/Kolkata",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions.map((s) => s.date)).toEqual(["2026-11-02"]);
  });

  it("excludes sessions outside the requested range", () => {
    const result = parseHistoryPayload(
      chartBody([
        { date: "2026-10-30", close: 25000 },
        { date: "2026-11-02", close: 25767.7 },
        { date: "2026-12-01", close: 26000 },
      ]),
      "2026-11-01",
      "2026-11-30",
      "Asia/Kolkata",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions.map((s) => s.date)).toEqual(["2026-11-02"]);
  });

  it("maps a provider error payload to not-found / unavailable", () => {
    const notFound = parseHistoryPayload(
      { chart: { result: null, error: { code: "Not Found", description: "No data found, symbol may be delisted" } } },
      "2026-11-01",
      "2026-11-30",
      "Asia/Kolkata",
    );
    expect(notFound.ok).toBe(false);
    if (notFound.ok) return;
    expect(notFound.reason).toBe("not-found");

    const other = parseHistoryPayload(
      { chart: { result: null, error: { code: "Internal Server Error" } } },
      "2026-11-01",
      "2026-11-30",
      "Asia/Kolkata",
    );
    expect(other.ok).toBe(false);
    if (other.ok) return;
    expect(other.reason).toBe("unavailable");
  });

  it("falls back to the exchange's zone when meta omits it", () => {
    const payload = {
      chart: {
        result: [
          {
            meta: {},
            timestamp: [Date.UTC(2026, 10, 1, 19, 0) / 1000],
            indicators: { quote: [{ close: [25767.7] }] },
          },
        ],
        error: null,
      },
    };
    const result = parseHistoryPayload(payload, "2026-11-01", "2026-11-30", DEFAULT_TIMEZONES.NSE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions[0].date).toBe("2026-11-02");
  });
});

describe("fetchIndexHistory", () => {
  it("reports an all-unusable payload as a failure, not an empty success", async () => {
    stubFetch(chartBody([{ date: "2026-11-02", close: null }]));
    const result = await fetchIndexHistory(NIFTY, "2026-11-01", "2026-11-30");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("unavailable");
  });

  it("still succeeds with an empty range when the provider returned no rows", async () => {
    stubFetch(chartBody([]));
    const result = await fetchIndexHistory(NIFTY, "2026-11-01", "2026-11-30");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions).toEqual([]);
  });

  it("maps an HTTP 404 to not-found and a 5xx to unavailable", async () => {
    stubFetch({}, 404);
    const notFound = await fetchIndexHistory(NIFTY, "2026-11-01", "2026-11-30");
    expect(notFound.ok).toBe(false);
    if (!notFound.ok) expect(notFound.reason).toBe("not-found");

    stubFetch({}, 503);
    const down = await fetchIndexHistory(SP500, "2026-11-01", "2026-11-30");
    expect(down.ok).toBe(false);
    if (!down.ok) expect(down.reason).toBe("unavailable");
  });

  it("requests the resolved symbol for each of the four supported indices", async () => {
    const cases = [
      [NIFTY, "/chart/^NSEI"],
      [SENSEX, "/chart/^BSESN"],
      [SP500, "/chart/^GSPC"],
      [NASDAQ, "/chart/^IXIC"],
    ] as const;

    for (const [index, expectedPath] of cases) {
      const mock = stubFetch(chartBody([{ date: "2026-11-02", close: 6800 }]));
      const result = await fetchIndexHistory(index, "2026-11-01", "2026-11-30");
      expect(result.ok).toBe(true);
      expect(decodeURIComponent(String(mock.mock.calls[0][0]))).toContain(expectedPath);
    }
  });

  it("sends browser-like User-Agent, Accept and Accept-Language headers to Yahoo", async () => {
    const mock = stubFetch(chartBody([{ date: "2026-11-02", close: 25767.7 }]));
    await fetchIndexHistory(NIFTY, "2026-11-01", "2026-11-30");

    const init = mock.mock.calls[0][1] as RequestInit | undefined;
    const headers = new Headers(init?.headers);
    expect(headers.get("User-Agent")).toBe(HISTORY_PROVIDER_HEADERS["User-Agent"]);
    expect(headers.get("User-Agent")).toContain("Mozilla/5.0");
    expect(headers.get("Accept")).toBe(HISTORY_PROVIDER_HEADERS.Accept);
    expect(headers.get("Accept-Language")).toBe(HISTORY_PROVIDER_HEADERS["Accept-Language"]);
  });

  it("maps an upstream 429 HTML response to unavailable without leaking HTML", async () => {
    const html = "<!DOCTYPE html><html><body><h1>Too Many Requests</h1><p>Edge blocked</p></body></html>";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(html, { status: 429, headers: { "Content-Type": "text/html" } })),
    );

    const result = await fetchIndexHistory(NIFTY, "2026-11-01", "2026-11-30");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("unavailable");
    expect(result.message).not.toContain("<html");
    expect(result.message).not.toContain("Edge blocked");
  });

  it("maps 5xx responses (500, 502, 503) to unavailable", async () => {
    for (const status of [500, 502, 503]) {
      stubFetch({ error: "upstream boom" }, status);
      const result = await fetchIndexHistory(NIFTY, "2026-11-01", "2026-11-30");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe("unavailable");
    }
  });

  it("maps timeout and network failures to unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const err = new Error("The operation was aborted");
        err.name = "AbortError";
        throw err;
      }),
    );
    const timedOut = await fetchIndexHistory(NIFTY, "2026-11-01", "2026-11-30");
    expect(timedOut.ok).toBe(false);
    if (!timedOut.ok) expect(timedOut.reason).toBe("unavailable");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    const network = await fetchIndexHistory(SP500, "2026-11-01", "2026-11-30");
    expect(network.ok).toBe(false);
    if (!network.ok) expect(network.reason).toBe("unavailable");
  });

  it("maps malformed JSON responses to unavailable without leaking raw body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>not json</html>", { status: 200, headers: { "Content-Type": "text/html" } })),
    );
    const result = await fetchIndexHistory(NIFTY, "2026-11-01", "2026-11-30");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("unavailable");
    expect(result.message).not.toContain("<html");
  });

  it("maps payloads containing only unusable closes (null, 0, negative) to unavailable", async () => {
    stubFetch(
      chartBody([
        { date: "2026-11-02", close: null },
        { date: "2026-11-03", close: 0 },
        { date: "2026-11-04", close: -120 },
      ]),
    );
    const result = await fetchIndexHistory(NIFTY, "2026-11-01", "2026-11-30");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("unavailable");
  });
});
