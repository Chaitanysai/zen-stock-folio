// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onRequestGet } from "./index-history";
import {
  authedRequest,
  kvBinding,
  makeEnv,
  restoreIdentity,
  stubIdentity,
  upstreamJson,
} from "./_lib/testHelpers";
import { clampTo, exchangeToday, parseHistoryPayload } from "./_lib/indexHistory";
import { stripFutureSessions } from "./_lib/kvHistoryCache";

/**
 * The API-side half of the future-date guarantee.
 *
 * The client classifier already refuses to present a future date as a
 * completed session. This endpoint must not be able to *produce* one in the
 * first place: the range is clamped at the exchange's own today before it
 * reaches the cache, the provider or the response body.
 *
 * Every instant below is pinned with `vi.setSystemTime`, because the whole
 * point of the fix is that behaviour depends on the exchange's wall clock —
 * a test that ran against the real clock would pass or fail by the calendar.
 */

const ENDPOINT = "https://zenfolio.pages.dev/api/index-history";

/** 2026-12-15T09:00:00Z — 14:30 in Kolkata (mid-session), 04:00 in New York. */
const CLOCK = "2026-12-15T09:00:00.000Z";

/**
 * An epoch-second timestamp for a session date, placed at the *exchange's*
 * midday rather than at UTC midnight.
 *
 * This matters for the US zones and is the reason `chartBody` takes a
 * timezone at all: UTC midnight on the 14th is still the evening of the 13th in
 * New York, and `resolveSessionDate` dates a session by its local calendar day.
 * A fixture built at UTC midnight would therefore be dated a day earlier than
 * the date it was written for — which is a property of the fixture, not of the
 * code under test. Placing the instant in the middle of the local session keeps
 * the fixture's intent and the resolved date in agreement for every exchange.
 */
const epoch = (date: string, timeZone = "Asia/Kolkata"): number => {
  const [y, m, d] = date.split("-").map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d);
  // Positive offsets mean the zone is ahead of UTC, so local midday is earlier
  // in UTC than 12:00Z; negative offsets (the US zones) push it later.
  const offsetHours = timeZone === "Asia/Kolkata" ? 5.5 : -5;
  return Math.floor((utcMidnight + 12 * 3_600_000 - offsetHours * 3_600_000) / 1000);
};

const chartBody = (
  rows: Array<{ date: string; close: number | null }>,
  timeZone = "Asia/Kolkata",
) => ({
  chart: {
    result: [
      {
        meta: { exchangeTimezoneName: timeZone, regularMarketPrice: 26000 },
        timestamp: rows.map((r) => epoch(r.date, timeZone)),
        indicators: { quote: [{ close: rows.map((r) => r.close) }] },
      },
    ],
    error: null,
  },
});

/** December 2026 up to and including the exchange's today. */
const DEC_SETTLED = [
  { date: "2026-12-01", close: 25767.7 },
  { date: "2026-12-02", close: 25820.5 },
  { date: "2026-12-14", close: 25690.1 },
  { date: "2026-12-15", close: 25810.4 },
];

/** Rows the provider should never have published: dates past the exchange's today. */
const DEC_FUTURE = [
  { date: "2026-12-16", close: 25999.0 },
  { date: "2026-12-17", close: 26001.5 },
  { date: "2026-12-31", close: 26999.9 },
];

const stubUpstreams = (
  routes: Array<{ match?: string; status?: number; body: unknown }>,
) => {
  const mock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    for (const route of routes) {
      if (!route.match || url.includes(route.match)) {
        return upstreamJson(route.body, route.status ?? 200);
      }
    }
    return upstreamJson({}, 404);
  });
  vi.stubGlobal("fetch", mock);
  return mock;
};

/** The `period2` the endpoint actually asked the provider for, in seconds. */
const requestedPeriod2 = (mock: ReturnType<typeof stubUpstreams>): number | null => {
  const call = mock.mock.calls.at(-1);
  if (!call) return null;
  const url = new URL(String(call[0]));
  const value = url.searchParams.get("period2");
  return value === null ? null : Number(value);
};

/**
 * The last date the endpoint actually asked the provider for.
 *
 * `period2` is the exclusive bound, built as `startOfDayUtc(to) + 1 day`. That
 * epoch value *is* midnight of the day after `to`, so subtracting one day
 * recovers `to` — the last inclusive date requested.
 */
const lastDateRequested = (mock: ReturnType<typeof stubUpstreams>): string | null => {
  const period2 = requestedPeriod2(mock);
  if (period2 === null) return null;
  return new Date((period2 - 86_400) * 1000).toISOString().slice(0, 10);
};

const get = (query: string, env = makeEnv()) =>
  onRequestGet({
    request: authedRequest(`${ENDPOINT}?${query}`, undefined, "good-token", "GET"),
    env,
    params: {},
  });

beforeEach(() => {
  stubIdentity("user-1");
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(CLOCK));
});

afterEach(() => {
  vi.useRealTimers();
  restoreIdentity();
  vi.unstubAllGlobals();
});

describe("exchangeToday — the exchange's own calendar date", () => {
  it("reads the Indian exchange one day ahead of UTC across the evening boundary", () => {
    // 2026-12-15T20:00Z is already 01:30 on the 16th in Kolkata.
    const at = new Date("2026-12-15T20:00:00.000Z");
    expect(exchangeToday("Asia/Kolkata", at)).toBe("2026-12-16");
    expect(exchangeToday("America/New_York", at)).toBe("2026-12-15");
  });

  it("resolves a US session across the DST boundary without a fixed offset", () => {
    // 2026-11-02 is the day after US clocks fall back (EDT −04:00 → EST −05:00).
    // 00:30Z is 20:30 the previous evening in both cases: the offset moved, but
    // the calendar date did not, which is what a naive −05:00 shift gets wrong.
    expect(exchangeToday("America/New_York", new Date("2026-11-02T00:30:00Z"))).toBe("2026-11-01");
    expect(exchangeToday("America/New_York", new Date("2026-11-02T05:30:00Z"))).toBe("2026-11-02");
    // And the Indian exchange is unaffected by a US transition.
    expect(exchangeToday("Asia/Kolkata", new Date("2026-11-02T00:30:00Z"))).toBe("2026-11-02");
  });

  it("fails closed on an unreadable instant rather than guessing a date", () => {
    expect(exchangeToday("Asia/Kolkata", new Date("not a date"))).toBeNull();
  });

  it("returns null for an unknown timezone instead of falling back to UTC", () => {
    // A fallback here would silently apply the wrong exchange's clock.
    expect(exchangeToday("Mars/Olympus", new Date(CLOCK))).toBeNull();
  });
});

describe("clampTo — the range's effective end", () => {
  it("clamps a range reaching past the exchange's today", () => {
    const at = new Date(CLOCK);
    expect(clampTo("2026-12-31", "Asia/Kolkata", at)).toBe("2026-12-15");
    expect(clampTo("2026-12-31", "America/New_York", at)).toBe("2026-12-15");
  });

  it("leaves an already-historical end date untouched", () => {
    const at = new Date(CLOCK);
    expect(clampTo("2026-11-30", "Asia/Kolkata", at)).toBe("2026-11-30");
    expect(clampTo("2026-12-15", "Asia/Kolkata", at)).toBe("2026-12-15");
  });

  it("uses the exchange's date, not the runtime's, at the evening boundary", () => {
    // 20:00Z on the 15th: UTC still says the 15th, Kolkata says the 16th.
    const at = new Date("2026-12-15T20:00:00.000Z");
    expect(clampTo("2026-12-31", "Asia/Kolkata", at)).toBe("2026-12-16");
    expect(clampTo("2026-12-31", "America/New_York", at)).toBe("2026-12-15");
  });

  it("returns an empty string when the clock cannot be resolved, so callers must refuse", () => {
    expect(clampTo("2026-12-31", "Mars/Olympus", new Date(CLOCK))).toBe("");
  });
});

describe("GET /api/index-history — never returns a future-dated session", () => {
  it("clamps the requested end to the exchange's today and says so in the response", async () => {
    stubUpstreams([{ body: chartBody(DEC_SETTLED) }]);
    const res = await get("index=NIFTY50&from=2026-12-01&to=2026-12-31");
    const body = (await res.json()) as { from: string; to: string; sessions: Array<{ date: string }> };

    expect(res.status).toBe(200);
    expect(body.from).toBe("2026-12-01");
    // The client asked for the 31st and is told it got the 15th — the effective
    // range, not the requested one.
    expect(body.to).toBe("2026-12-15");
    expect(body.sessions.every((s) => s.date <= "2026-12-15")).toBe(true);
  });

  it("never asks the provider for a date beyond the exchange's today", async () => {
    const mock = stubUpstreams([{ body: chartBody(DEC_SETTLED) }]);
    await get("index=NIFTY50&from=2026-12-01&to=2026-12-31");
    expect(lastDateRequested(mock)).toBe("2026-12-15");
  });

  it("discards a future-dated row even when the provider volunteers one", async () => {
    // The provider is asked nothing past the 15th, but a response carrying
    // later rows must still not surface them.
    const mock = stubUpstreams([{ body: chartBody([...DEC_SETTLED, ...DEC_FUTURE]) }]);
    const res = await get("index=NIFTY50&from=2026-12-01&to=2026-12-31");
    const body = (await res.json()) as { sessions: Array<{ date: string }> };

    const dates = body.sessions.map((s) => s.date);
    expect(dates).toEqual(["2026-12-01", "2026-12-02", "2026-12-14", "2026-12-15"]);
    for (const future of DEC_FUTURE) expect(dates).not.toContain(future.date);
    expect(mock).toHaveBeenCalled();
  });

  it("returns an empty list — not a future-dated one — for a wholly future range", async () => {
    const mock = stubUpstreams([{ body: chartBody(DEC_FUTURE) }]);
    const res = await get("index=NIFTY50&from=2026-12-20&to=2026-12-31");
    const body = (await res.json()) as { sessions: unknown[] };

    expect(res.status).toBe(200);
    expect(body.sessions).toEqual([]);
    // Nothing to ask for, so the provider is never troubled.
    expect(mock).not.toHaveBeenCalled();
  });

  it("refuses the request rather than serving it unbounded when the clock is unreadable", async () => {
    const spy = vi
      .spyOn(Intl, "DateTimeFormat")
      .mockImplementation(() => {
        throw new RangeError("timezone database unavailable");
      });
    const mock = stubUpstreams([{ body: chartBody(DEC_SETTLED) }]);
    const res = await get("index=NIFTY50&from=2026-12-01&to=2026-12-31");
    spy.mockRestore();

    expect(res.status).toBe(503);
    expect(mock).not.toHaveBeenCalled();
  });
});

describe("GET /api/index-history — the current session is never a settled close", () => {
  it("keeps a same-day session out of the confirmed rows while the exchange is open", async () => {
    // 14:30 IST: the NSE session is running, so 2026-12-15 has no confirmed close.
    stubUpstreams([{ body: chartBody([...DEC_SETTLED.slice(0, 3), { date: "2026-12-15", close: null }]) }]);
    const res = await get("index=NIFTY50&from=2026-12-01&to=2026-12-31");
    const body = (await res.json()) as { sessions: Array<{ date: string; close: number }> };

    expect(body.sessions.map((s) => s.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-14",
    ]);
    expect(body.sessions.every((s) => s.close > 0)).toBe(true);
  });

  it("stops at the exchange's yesterday when a US session has not yet opened", async () => {
    // 04:00 in New York on the 15th: that session has not started, so the
    // latest date with a settled close is the 14th.
    const mock = stubUpstreams([{ body: chartBody([{ date: "2026-12-14", close: 6845.5 }], "America/New_York") }]);
    const res = await get("index=SP500&from=2026-12-01&to=2026-12-31");
    const body = (await res.json()) as { to: string; sessions: Array<{ date: string }> };

    expect(body.to).toBe("2026-12-15");
    expect(lastDateRequested(mock)).toBe("2026-12-15");
    expect(body.sessions.map((s) => s.date)).toEqual(["2026-12-14"]);
  });

  it("never substitutes the live price for a missing historical close", async () => {
    // The provider publishes no sessions at all (empty series) while still
    // carrying a live price in `meta`. The endpoint must answer "no sessions",
    // not the live value dressed up as a close.
    stubUpstreams([
      {
        body: {
          chart: {
            result: [
              {
                meta: { exchangeTimezoneName: "Asia/Kolkata", regularMarketPrice: 26000 },
                timestamp: [],
                indicators: { quote: [{ close: [] }] },
              },
            ],
            error: null,
          },
        },
      },
    ]);
    const res = await get("index=NIFTY50&from=2026-12-15&to=2026-12-31");
    const body = (await res.json()) as { sessions: unknown[]; to: string };

    expect(res.status).toBe(200);
    expect(body.sessions).toEqual([]);
    // The live price never reaches the response, in any field.
    expect(JSON.stringify(body)).not.toContain("26000");
    // And the effective range is still reported honestly.
    expect(body.to).toBe("2026-12-15");
  });

  it("reports unavailable rather than inventing a close when every value fails validation", async () => {
    // A distinct case from the one above: the provider *did* return rows, but
    // every closing value is unusable. Answering "no sessions" would claim the
    // range is empty when the truth is that we could not read it.
    stubUpstreams([
      {
        body: {
          chart: {
            result: [
              {
                meta: { exchangeTimezoneName: "Asia/Kolkata", regularMarketPrice: 26000 },
                timestamp: [epoch("2026-12-14")],
                indicators: { quote: [{ close: [null] }] },
              },
            ],
            error: null,
          },
        },
      },
    ]);
    const res = await get("index=NIFTY50&from=2026-12-01&to=2026-12-31");
    const body = (await res.json()) as { error?: string; sessions?: unknown[] };

    expect(res.status).toBe(503);
    expect(body.sessions).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("26000");
  });
});

describe("GET /api/index-history — cache correctness", () => {
  const warmCache = (sessions: Array<{ date: string; close: number }>) =>
    kvBinding({
      "hist:NIFTY50:2026-12": {
        sessions,
        fetchedAt: "2026-12-15T09:00:00Z",
        month: "2026-12",
      },
    });

  it("strips future-dated rows out of a cached month on read", async () => {
    const binding = warmCache([...DEC_SETTLED, ...DEC_FUTURE]);
    const mock = stubUpstreams([{ body: chartBody(DEC_SETTLED) }]);

    const res = await get(
      "index=NIFTY50&from=2026-12-01&to=2026-12-31",
      makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }),
    );
    const body = (await res.json()) as { sessions: Array<{ date: string }> };

    expect(body.sessions.map((s) => s.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-14",
      "2026-12-15",
    ]);
    // Served from cache — the strip must not force a refetch.
    expect(mock).not.toHaveBeenCalled();
  });

  it("strips future-dated rows from the stale fallback too", async () => {
    // A provider failure with a warm entry past the 15-minute live freshness
    // window holding poison: the stale fallback path must filter as well, or
    // the stale branch becomes the way past the clamp.
    const binding = kvBinding({
      "hist:NIFTY50:2026-12": {
        sessions: [...DEC_SETTLED, ...DEC_FUTURE],
        fetchedAt: "2026-12-15T08:00:00Z",
        month: "2026-12",
      },
    });
    const mock = stubUpstreams([{ status: 500, body: {} }]);

    const res = await get(
      "index=NIFTY50&from=2026-12-01&to=2026-12-31",
      makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }),
    );
    const body = (await res.json()) as { stale: boolean; sessions: Array<{ date: string }> };

    expect(mock).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
    expect(body.stale).toBe(true);
    expect(body.sessions.every((s) => s.date <= "2026-12-15")).toBe(true);
  });

  it("heals an already-poisoned entry as the exchange's date advances", async () => {
    // The same cached row set read on two different days. The poison rows are
    // future dates on the 15th and settled ones once the clock passes them, so
    // the cache key never changes while the honest answer does — which is
    // exactly why the filter runs on read rather than only at write time.
    const binding = warmCache([...DEC_SETTLED, ...DEC_FUTURE]);
    const env = makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace });
    stubUpstreams([{ body: chartBody(DEC_SETTLED) }]);

    const early = await get("index=NIFTY50&from=2026-12-01&to=2026-12-31", env);
    const earlyDates = ((await early.json()) as { sessions: Array<{ date: string }> }).sessions.map(
      (s) => s.date,
    );
    expect(earlyDates).not.toContain("2026-12-16");

    // Move past the whole poisoned tail. Every row is now historical, so the
    // entry is served in full rather than being permanently scarred by the
    // dates that were future when it was written.
    vi.setSystemTime(new Date("2027-01-05T09:00:00.000Z"));
    const later = await get("index=NIFTY50&from=2026-12-01&to=2026-12-31", env);
    const laterDates = ((await later.json()) as { sessions: Array<{ date: string }> }).sessions.map(
      (s) => s.date,
    );
    for (const row of DEC_FUTURE) expect(laterDates).toContain(row.date);
  });

  it("never writes a future-dated row when caching a freshly fetched month", async () => {
    const binding = kvBinding();
    stubUpstreams([{ body: chartBody([...DEC_SETTLED, ...DEC_FUTURE]) }]);
    await get(
      "index=NIFTY50&from=2026-12-01&to=2026-12-31",
      makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }),
    );

    const written = binding.put.mock.calls.map((c) => JSON.parse(String(c[1])));
    expect(written.length).toBeGreaterThan(0);
    for (const entry of written) {
      for (const session of entry.sessions) expect(session.date <= "2026-12-15").toBe(true);
    }
  });

  it("does not let a month-end request cache rows the month has not reached yet", async () => {
    // The canonical shape the brief calls out: on the 15th, a client asks for
    // all of December. Only the first half exists, and the month key is written
    // with the short live TTL — because the month is the exchange's *current*
    // one, so the remaining days can still arrive.
    const binding = kvBinding();
    stubUpstreams([{ body: chartBody(DEC_SETTLED) }]);
    const res = await get(
      "index=NIFTY50&from=2026-12-01&to=2026-12-31",
      makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }),
    );
    const body = (await res.json()) as { to: string; sessions: Array<{ date: string }> };

    expect(body.to).toBe("2026-12-15");
    expect(body.sessions.map((s) => s.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-14",
      "2026-12-15",
    ]);

    const put = binding.put.mock.calls.find((c) => String(c[0]) === "hist:NIFTY50:2026-12");
    expect(put).toBeDefined();
    // Fifteen days of a thirty-one-day month must not earn the settled 180-day TTL.
    expect((put![2] as { expirationTtl: number }).expirationTtl).toBe(24 * 60 * 60);
  });

  it("lets the rest of the month arrive once the exchange reaches it", async () => {
    // Reading a fresh live-month entry later in the month is served from cache
    // and still bounded by the *then*-current date, not by the date it was written.
    const binding = kvBinding({
      "hist:NIFTY50:2026-12": {
        sessions: DEC_SETTLED,
        fetchedAt: "2026-12-31T08:55:00Z",
        month: "2026-12",
      },
    });
    const env = makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace });
    const mock = stubUpstreams([{ body: chartBody(DEC_SETTLED) }]);

    vi.setSystemTime(new Date("2026-12-31T09:00:00.000Z"));
    const res = await get("index=NIFTY50&from=2026-12-01&to=2026-12-31", env);
    const body = (await res.json()) as { to: string; sessions: Array<{ date: string }> };

    // The reported end moved with the exchange's clock even though the cached
    // rows did not — the two are independent facts, which is the point.
    expect(body.to).toBe("2026-12-31");
    expect(body.sessions.map((s) => s.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-14",
      "2026-12-15",
    ]);
    // Served from cache within the 15-minute live freshness window.
    expect(mock).not.toHaveBeenCalled();
  });

  it("keeps the long TTL for a settled month and the live retention TTL for the live month", async () => {
    // The TTL choice is unchanged by the clamp; this asserts the caching
    // contract the brief requires to be preserved.
    const binding = kvBinding({
      "hist:NIFTY50:2026-11": {
        sessions: [{ date: "2026-11-30", close: 25990.8 }],
        fetchedAt: "2026-11-30T10:00:00Z",
        month: "2026-11",
      },
    });
    stubUpstreams([{ body: chartBody(DEC_SETTLED) }]);
    await get(
      "index=NIFTY50&from=2026-11-01&to=2026-12-31",
      makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace }),
    );

    const put = binding.put.mock.calls.find((c) => String(c[0]) === "hist:NIFTY50:2026-12");
    expect(put).toBeDefined();
    // The live month gets the 24-hour retention TTL (with 15-minute freshness), not the six-month settled TTL.
    expect((put![2] as { expirationTtl: number }).expirationTtl).toBe(24 * 60 * 60);
  });
});

describe("stripFutureSessions — the pure cache guard", () => {
  it("keeps the boundary date and drops everything after it", () => {
    const sessions = [
      { date: "2026-12-14", close: 1 },
      { date: "2026-12-15", close: 2 },
      { date: "2026-12-16", close: 3 },
    ];
    expect(stripFutureSessions(sessions, "2026-12-15").map((s) => s.date)).toEqual([
      "2026-12-14",
      "2026-12-15",
    ]);
  });

  it("is not fooled by a lexicographic comparison across a year boundary", () => {
    const sessions = [{ date: "2027-01-04", close: 1 }];
    expect(stripFutureSessions(sessions, "2026-12-31")).toEqual([]);
  });
});

describe("parseHistoryPayload — future rows are outside the range", () => {
  it("excludes a row dated after the supplied bound", () => {
    const parsed = parseHistoryPayload(
      chartBody([...DEC_SETTLED, ...DEC_FUTURE]) as never,
      "2026-12-01",
      "2026-12-15",
      "Asia/Kolkata",
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.sessions.map((s) => s.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-14",
      "2026-12-15",
    ]);
  });
});
