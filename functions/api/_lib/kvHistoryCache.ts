import { isValidSession } from "./historySchema";
import type { Env } from "./types";
import type { IndexHistorySession } from "./types";

/**
 * Per-month index-history cache (Workers KV, binding `PRICE_CACHE`).
 *
 * Design, mirroring `kvPriceCache.ts` in spirit but with its own key space and
 * invalidation rules:
 *  - ONE key per (index, month): `hist:{INDEX}:{YYYY-MM}`. Keying per month
 *    bounds both the value size and the write count, and is the shape the
 *    deferred multi-month views need.
 *  - A month entirely in the past is immutable: its sessions can never change,
 *    so it gets a LONG ttl. The month containing the current date is the only
 *    one whose contents still move, so it gets a SHORT ttl — a newly settled
 *    session becomes visible within a bounded delay.
 *  - "The current month" is resolved against the EXCHANGE's timezone, not the
 *    runtime's, so an Indian session is not over- or under-cached because the
 *    worker happens to run in UTC.
 *  - Entries are validated on read: a malformed or structurally wrong value is
 *    a cache MISS, never a source of fake sessions.
 *  - Provider errors are never cached.
 *  - Without the KV binding (local dev, tests, pre-approval) every call is a
 *    no-op and the endpoint degrades to live-only behaviour.
 */

/** A settled month is cached for half a year — it can never change. */
export const SETTLED_MONTH_TTL_SECONDS = 180 * 24 * 60 * 60;
/** The month containing the current date is refreshed within 15 min. */
export const LIVE_MONTH_TTL_SECONDS = 15 * 60;
/**
 * How long a live-month entry is retained in KV so an upstream outage after
 * `LIVE_MONTH_TTL_SECONDS` can still serve the last known month marked `stale`.
 */
export const LIVE_MONTH_STALE_TTL_SECONDS = 24 * 60 * 60;

export interface CachedHistory {
  /** Sessions in the month, ascending by date. */
  sessions: IndexHistorySession[];
  /** When these sessions were actually obtained upstream. */
  fetchedAt: string;
  /** The month key this entry describes, `YYYY-MM`. */
  month: string;
}

export const historyCacheKey = (indexId: string, month: string): string =>
  `hist:${indexId}:${month}`;

/** `YYYY-MM` for a calendar date. */
export const monthOf = (date: string): string => date.slice(0, 7);

/** Calendar month (`YYYY-MM`) of `now` resolved in the exchange's timezone. */
export const currentMonthIn = (timeZone: string, now: Date): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}`;
};

/** True when `month` is entirely before the exchange's current month. */
export const isSettledMonth = (month: string, timeZone: string, now = new Date()): boolean =>
  month < currentMonthIn(timeZone, now);

/** Calendar date (`YYYY-MM-DD`) of `now` in the exchange's timezone. */
export const currentDateIn = (timeZone: string, now: Date): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
};

/**
 * Drops any cached session dated after the exchange's own today.
 *
 * This is the second of the two future guards, and it is not redundant with
 * the one on the fetch path. A cached month is written once and then read back
 * for up to half a year; a row that was written while the exchange's date was
 * further along — or written by an earlier build with no guard at all — would
 * otherwise be replayed verbatim on every later request. Re-filtering on read
 * means an already-poisoned entry self-heals instead of needing a purge.
 *
 * `today` is passed in by the caller so this stays a pure function of its
 * inputs and the endpoint resolves the exchange clock exactly once per request.
 */
export const stripFutureSessions = (
  sessions: IndexHistorySession[],
  today: string,
): IndexHistorySession[] => sessions.filter((session) => session.date <= today);

export const ttlForMonth = (month: string, timeZone: string, now = new Date()): number =>
  isSettledMonth(month, timeZone, now) ? SETTLED_MONTH_TTL_SECONDS : LIVE_MONTH_TTL_SECONDS;

/**
 * KV retention TTL for a month. Settled months are immutable and kept for
 * `SETTLED_MONTH_TTL_SECONDS`; live months are retained for
 * `LIVE_MONTH_STALE_TTL_SECONDS` so stale-cache fallback remains possible after
 * the 15-minute freshness window (`LIVE_MONTH_TTL_SECONDS`) elapses.
 */
export const kvRetentionTtlForMonth = (
  month: string,
  timeZone: string,
  now = new Date(),
): number =>
  isSettledMonth(month, timeZone, now) ? SETTLED_MONTH_TTL_SECONDS : LIVE_MONTH_STALE_TTL_SECONDS;

/**
 * Whether a cached month entry is fresh enough to serve without contacting the
 * upstream provider. Settled months are immutable once cached; live months stay
 * fresh for `LIVE_MONTH_TTL_SECONDS` from `fetchedAt`.
 */
export const isCacheEntryFresh = (
  entry: CachedHistory,
  timeZone: string,
  now = new Date(),
): boolean => {
  if (isSettledMonth(entry.month, timeZone, now)) return true;
  const fetchedMs = Date.parse(entry.fetchedAt);
  if (Number.isNaN(fetchedMs)) return false;
  return now.getTime() - fetchedMs < LIVE_MONTH_TTL_SECONDS * 1000;
};

export const isValidCachedHistory = (value: unknown): value is CachedHistory => {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Partial<CachedHistory>;
  if (typeof entry.fetchedAt !== "string" || Number.isNaN(Date.parse(entry.fetchedAt))) return false;
  if (typeof entry.month !== "string" || !/^\d{4}-\d{2}$/.test(entry.month)) return false;
  if (!Array.isArray(entry.sessions)) return false;
  if (!entry.sessions.every((s) => isValidSession(s))) return false;
  // Sessions must belong to the month the key claims, ascending and distinct.
  let previous = "";
  for (const session of entry.sessions) {
    if (monthOf(session.date) !== entry.month) return false;
    if (session.date <= previous) return false;
    previous = session.date;
  }
  return true;
};

export const readHistoryCache = async (
  env: Env,
  indexId: string,
  month: string,
): Promise<CachedHistory | null> => {
  const binding = env.PRICE_CACHE;
  if (!binding) return null;
  try {
    const value = await binding.get(historyCacheKey(indexId, month), { type: "json", cacheTtl: 60 });
    return isValidCachedHistory(value) ? value : null;
  } catch {
    return null;
  }
};

/**
 * Stores a month's sessions. Never called with a failed fetch, so provider
 * errors cannot reach KV.
 */
export const writeHistoryCache = async (
  env: Env,
  indexId: string,
  month: string,
  sessions: IndexHistorySession[],
  timeZone: string,
  now = new Date(),
): Promise<boolean> => {
  const binding = env.PRICE_CACHE;
  if (!binding) return false;
  const entry: CachedHistory = { sessions, fetchedAt: now.toISOString(), month };
  if (!isValidCachedHistory({ ...entry })) return false;
  try {
    await binding.put(historyCacheKey(indexId, month), JSON.stringify(entry), {
      expirationTtl: kvRetentionTtlForMonth(month, timeZone, now),
    });
    return true;
  } catch {
    // A failed cache write must never fail the request.
    return false;
  }
};
