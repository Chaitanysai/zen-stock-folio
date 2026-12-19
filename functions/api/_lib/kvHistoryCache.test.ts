// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  currentMonthIn,
  historyCacheKey,
  isCacheEntryFresh,
  isSettledMonth,
  isValidCachedHistory,
  kvRetentionTtlForMonth,
  LIVE_MONTH_STALE_TTL_SECONDS,
  LIVE_MONTH_TTL_SECONDS,
  monthOf,
  readHistoryCache,
  SETTLED_MONTH_TTL_SECONDS,
  ttlForMonth,
  writeHistoryCache,
} from "./kvHistoryCache";
import { kvBinding, makeEnv } from "./testHelpers";

const SESSIONS = [
  { date: "2026-11-02", close: 25767.7 },
  { date: "2026-11-03", close: 25820.5 },
];

const cacheEnv = (entries: Record<string, unknown> = {}) =>
  makeEnv({ PRICE_CACHE: kvBinding(entries) as unknown as KVNamespace });

describe("history cache keys", () => {
  it("keys per index and per month", () => {
    expect(historyCacheKey("NIFTY50", "2026-11")).toBe("hist:NIFTY50:2026-11");
    expect(historyCacheKey("NASDAQ", "2025-01")).toBe("hist:NASDAQ:2025-01");
  });

  it("derives the month from a calendar date", () => {
    expect(monthOf("2026-11-02")).toBe("2026-11");
    expect(monthOf("2026-01-01")).toBe("2026-01");
  });
});

describe("settled versus live month", () => {
  // 2026-11-15 12:00 UTC == 17:30 IST on 15 Nov.
  const now = new Date("2026-11-15T12:00:00Z");

  it("resolves the current month in the exchange's timezone", () => {
    expect(currentMonthIn("Asia/Kolkata", now)).toBe("2026-11");
    expect(currentMonthIn("America/New_York", now)).toBe("2026-11");
    // 2026-11-30 20:00 UTC is already 1 Dec in IST.
    const monthEdge = new Date("2026-11-30T20:00:00Z");
    expect(currentMonthIn("Asia/Kolkata", monthEdge)).toBe("2026-12");
    expect(currentMonthIn("America/New_York", monthEdge)).toBe("2026-11");
  });

  it("treats a month entirely in the past as settled", () => {
    expect(isSettledMonth("2026-10", "Asia/Kolkata", now)).toBe(true);
    expect(isSettledMonth("2025-12", "Asia/Kolkata", now)).toBe(true);
    expect(isSettledMonth("2026-11", "Asia/Kolkata", now)).toBe(false);
    expect(isSettledMonth("2026-12", "Asia/Kolkata", now)).toBe(false);
  });

  it("selects a long ttl for settled months and a short one for the live month", () => {
    expect(ttlForMonth("2026-10", "Asia/Kolkata", now)).toBe(SETTLED_MONTH_TTL_SECONDS);
    expect(ttlForMonth("2026-11", "Asia/Kolkata", now)).toBe(LIVE_MONTH_TTL_SECONDS);
    expect(ttlForMonth("2026-12", "Asia/Kolkata", now)).toBe(LIVE_MONTH_TTL_SECONDS);
  });

  it("does not over-cache the current month", () => {
    expect(LIVE_MONTH_TTL_SECONDS).toBeLessThanOrEqual(30 * 60);
    expect(SETTLED_MONTH_TTL_SECONDS).toBeGreaterThan(30 * 24 * 60 * 60);
  });
});

describe("cached entry validation", () => {
  const good = { sessions: SESSIONS, fetchedAt: "2026-11-30T10:00:00Z", month: "2026-11" };

  it("accepts a well-formed entry", () => {
    expect(isValidCachedHistory(good)).toBe(true);
    expect(isValidCachedHistory({ ...good, sessions: [] })).toBe(true);
  });

  it("rejects a corrupted value", () => {
    expect(isValidCachedHistory(null)).toBe(false);
    expect(isValidCachedHistory("nope")).toBe(false);
    expect(isValidCachedHistory({ ...good, fetchedAt: "not-a-date" })).toBe(false);
    expect(isValidCachedHistory({ ...good, month: "November" })).toBe(false);
    expect(isValidCachedHistory({ ...good, sessions: "nope" })).toBe(false);
    expect(isValidCachedHistory({ ...good, sessions: [{ date: "2026-11-02", close: null }] })).toBe(false);
    expect(isValidCachedHistory({ ...good, sessions: [{ date: "2026-11-02", close: 0 }] })).toBe(false);
  });

  it("rejects sessions that do not belong to the key's month", () => {
    expect(isValidCachedHistory({ ...good, sessions: [{ date: "2026-10-30", close: 100 }] })).toBe(false);
  });

  it("rejects unsorted or duplicate session dates", () => {
    const reversed = [{ date: "2026-11-03", close: 2 }, { date: "2026-11-02", close: 1 }];
    expect(isValidCachedHistory({ ...good, sessions: reversed })).toBe(false);
    const duplicated = [{ date: "2026-11-02", close: 1 }, { date: "2026-11-02", close: 2 }];
    expect(isValidCachedHistory({ ...good, sessions: duplicated })).toBe(false);
  });
});

describe("read / write round trip", () => {
  it("returns null for a corrupted KV value (treated as a miss)", async () => {
    const env = cacheEnv({ "hist:NIFTY50:2026-11": { sessions: "garbage" } });
    expect(await readHistoryCache(env, "NIFTY50", "2026-11")).toBeNull();
  });

  it("returns null on a cache miss and on a read error", async () => {
    expect(await readHistoryCache(cacheEnv(), "NIFTY50", "2026-11")).toBeNull();
    const throwing = makeEnv({
      PRICE_CACHE: { get: vi.fn(async () => { throw new Error("kv down"); }) } as unknown as KVNamespace,
    });
    expect(await readHistoryCache(throwing, "NIFTY50", "2026-11")).toBeNull();
  });

  it("writes with the settled ttl for a past month", async () => {
    const binding = kvBinding();
    const env = makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace });
    const wrote = await writeHistoryCache(
      env,
      "NIFTY50",
      "2026-10",
      [{ date: "2026-10-30", close: 25000 }],
      "Asia/Kolkata",
      new Date("2026-11-15T12:00:00Z"),
    );
    expect(wrote).toBe(true);
    const [key, , opts] = binding.put.mock.calls[0];
    expect(key).toBe("hist:NIFTY50:2026-10");
    expect((opts as { expirationTtl: number }).expirationTtl).toBe(SETTLED_MONTH_TTL_SECONDS);
  });

  it("writes with the live retention ttl for the current month so stale fallback remains available", async () => {
    const binding = kvBinding();
    const env = makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace });
    const now = new Date("2026-11-15T12:00:00Z");
    await writeHistoryCache(env, "NIFTY50", "2026-11", SESSIONS, "Asia/Kolkata", now);
    const [, , opts] = binding.put.mock.calls[0];
    expect((opts as { expirationTtl: number }).expirationTtl).toBe(LIVE_MONTH_STALE_TTL_SECONDS);
    expect(kvRetentionTtlForMonth("2026-11", "Asia/Kolkata", now)).toBe(LIVE_MONTH_STALE_TTL_SECONDS);
  });

  it("evaluates freshness against LIVE_MONTH_TTL_SECONDS for live months and forever for settled months", () => {
    const now = new Date("2026-11-15T12:00:00Z");
    const settled = { sessions: [], fetchedAt: "2026-10-31T00:00:00Z", month: "2026-10" };
    const freshLive = { sessions: SESSIONS, fetchedAt: "2026-11-15T11:50:00Z", month: "2026-11" };
    const staleLive = { sessions: SESSIONS, fetchedAt: "2026-11-15T11:30:00Z", month: "2026-11" };

    expect(isCacheEntryFresh(settled, "Asia/Kolkata", now)).toBe(true);
    expect(isCacheEntryFresh(freshLive, "Asia/Kolkata", now)).toBe(true);
    expect(isCacheEntryFresh(staleLive, "Asia/Kolkata", now)).toBe(false);
  });

  it("refuses to write a structurally invalid entry", async () => {
    const binding = kvBinding();
    const env = makeEnv({ PRICE_CACHE: binding as unknown as KVNamespace });
    const wrote = await writeHistoryCache(env, "NIFTY50", "2026-11", [{ date: "2026-10-30", close: 100 }], "Asia/Kolkata");
    expect(wrote).toBe(false);
    expect(binding.put).not.toHaveBeenCalled();
  });

  it("degrades to a no-op without the KV binding", async () => {
    const env = makeEnv();
    expect(await readHistoryCache(env, "NIFTY50", "2026-11")).toBeNull();
    expect(await writeHistoryCache(env, "NIFTY50", "2026-11", SESSIONS, "Asia/Kolkata")).toBe(false);
  });

  it("swallows a write failure without throwing", async () => {
    const env = makeEnv({
      PRICE_CACHE: {
        get: vi.fn(),
        put: vi.fn(async () => { throw new Error("quota"); }),
      } as unknown as KVNamespace,
    });
    await expect(writeHistoryCache(env, "NIFTY50", "2026-11", SESSIONS, "Asia/Kolkata")).resolves.toBe(false);
  });
});
