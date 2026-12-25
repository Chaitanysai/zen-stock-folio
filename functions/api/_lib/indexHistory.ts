import { fetchJson, type UpstreamResult } from "./upstream";
import { isValidSession, spanInDays } from "./historySchema";
import type { IndexDefinition } from "./indexRegistry";
import type { IndexHistorySession } from "./types";

/**
 * The exchange's own calendar date right now (`YYYY-MM-DD`).
 *
 * `Intl` resolves the zone, so the reading follows DST without a hard-coded
 * offset and never depends on where the Worker happens to run: an Indian
 * session is not called "past" because the runtime clock sits in UTC, and a US
 * session across a daylight-saving transition lands on the correct side of its
 * own close.
 *
 * Returns `null` when the runtime lacks the timezone database. Callers must
 * treat that as "cannot bound the range" and refuse, never as "no bound" —
 * guessing here is exactly how a future date acquires a historical close.
 */
export const exchangeToday = (
  timeZone: string,
  now: Date = new Date(),
): string | null => {
  if (Number.isNaN(now.getTime())) return null;
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
  } catch {
    return null;
  }
  const get = (type: string): string =>
    parts.find((p) => p.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  if (!year || !month || !day) return null;
  return `${year}-${month}-${day}`;
};

/**
 * The latest calendar date a history request for this exchange may reach.
 *
 * The requested range is clamped to *this*, not to the client's idea of today,
 * and not to the runtime's. Two consequences worth stating because they look
 * like omissions:
 *
 *  - A day that is the exchange's today is still allowed through. It is a real
 *    date the exchange has reached; whether its close is *settled* is the
 *    caller's business, and this layer deliberately reports only what the
 *    provider published for it (usually a null close, which drops the row).
 *    Cutting at yesterday instead would discard a legitimately settled session
 *    for any viewer whose clock sits ahead of the exchange's.
 *  - Nothing here substitutes a live price for a historical close. A date with
 *    no published close simply has no session row.
 */
export const clampTo = (
  to: string,
  timeZone: string,
  now: Date = new Date(),
): string => {
  const today = exchangeToday(timeZone, now);
  // Fail closed: an unresolvable "today" cannot bound the range, so the range
  // is refused rather than served unbounded.
  if (today === null) return "";
  return to > today ? today : to;
};

/**
 * Upstream daily-history fetch for a benchmark index.
 *
 * Provider: the Yahoo `v8/finance/chart` endpoint already used by
 * `/api/prices` for quotes. The quote path reads only `meta`; this path asks
 * for an explicit `period1`/`period2` range at `interval=1d` and reads
 * `indicators.quote[0].close` — the daily series the quote path discards. No
 * second provider is involved.
 *
 * Two observed upstream behaviours are handled explicitly:
 *  1. A range containing no sessions returns HTTP 200 with `timestamp: null`
 *     — NOT an error — while `meta.regularMarketPrice` is still populated.
 *     A null/empty series therefore means "no sessions in this range", and we
 *     must NEVER fall back to `meta.regularMarketPrice`: that would present a
 *     current price as a historical close for a non-trading date.
 *  2. An unknown symbol returns HTTP 404 with `chart.error`. That is mapped
 *     to a distinguishable "not found" result rather than a transport failure.
 */

export const HISTORY_PROVIDER_TIMEOUT_MS = 8000;

/**
 * Browser-like request headers matching `src/lib/market-data/yahoo.ts`.
 * Yahoo Finance rate-limits (HTTP 429 with an HTML body) some non-browser
 * requests that send only an `Accept` header.
 */
const HISTORY_PROVIDER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export const HISTORY_PROVIDER_HEADERS: Record<string, string> = {
  "User-Agent": HISTORY_PROVIDER_USER_AGENT,
  Accept: "application/json,text/plain,*/*",
  "Accept-Language": "en-US,en;q=0.9",
};

interface YahooChartPayload {
  chart?: {
    result?: Array<{
      meta?: {
        exchangeTimezoneName?: string;
        regularMarketPrice?: number;
      };
      timestamp?: number[] | null;
      indicators?: {
        quote?: Array<{ close?: Array<number | null> | null }>;
      };
    } | null> | null;
    error?: { code?: string; description?: string } | null;
  };
}

export interface HistoryFetchSuccess {
  ok: true;
  sessions: IndexHistorySession[];
}

export interface HistoryFetchFailure {
  ok: false;
  /**
   * `not-found` means the provider does not recognise the symbol; `unavailable`
   * covers transport failures, non-2xx responses and payloads whose values all
   * failed validation.
   */
  reason: "not-found" | "unavailable";
  message: string;
}

export type HistoryFetchResult = HistoryFetchSuccess | HistoryFetchFailure;

/** Builds the provider URL for an explicit inclusive date range. */
export const buildHistoryUrl = (
  symbol: string,
  from: string,
  to: string,
): string => {
  const period1 = Math.floor(startOfDayUtcSeconds(from));
  // `period2` is exclusive upstream, so add one day to make `to` inclusive.
  const period2 = Math.floor(startOfDayUtcSeconds(to) + 86_400);
  const params = new URLSearchParams({
    period1: String(period1),
    period2: String(period2),
    interval: "1d",
    events: "div,splits",
  });
  return `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?${params}`;
};

const startOfDayUtcSeconds = (date: string): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 1000;
};

/**
 * Formats an epoch-second timestamp as a calendar date in the exchange's own
 * timezone. `Intl` resolves the zone (including DST), so nothing here depends
 * on the runtime's local timezone or on a hard-coded offset.
 */
export const resolveSessionDate = (
  epochSeconds: number,
  timeZone: string,
): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(epochSeconds * 1000));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
};

/**
 * Parses a chart payload into validated sessions within `[from, to]`.
 * Exported for direct testing of the parser's edge cases.
 */
export const parseHistoryPayload = (
  payload: YahooChartPayload,
  from: string,
  to: string,
  fallbackTimeZone: string,
): HistoryFetchResult => {
  const chart = payload.chart;

  if (chart?.error) {
    const code = chart.error.code ?? "";
    if (code === "Not Found" || /not found/i.test(chart.error.description ?? "")) {
      return { ok: false, reason: "not-found", message: "provider does not recognise the symbol" };
    }
    return { ok: false, reason: "unavailable", message: `provider error: ${code || "unknown"}` };
  }

  const result = chart?.result?.[0];
  if (!result) {
    return { ok: false, reason: "unavailable", message: "provider returned no chart result" };
  }

  const timeZone = result.meta?.exchangeTimezoneName || fallbackTimeZone;
  const timestamps = result.timestamp;
  // A null series is a legitimate "no sessions in this range" answer. It is
  // deliberately NOT an error and deliberately NOT back-filled from `meta`.
  if (!timestamps || timestamps.length === 0) return { ok: true, sessions: [] };

  const closes = result.indicators?.quote?.[0]?.close ?? [];

  const byDate = new Map<string, IndexHistorySession>();
  timestamps.forEach((ts, index) => {
    if (typeof ts !== "number" || !Number.isFinite(ts)) return;
    const date = resolveSessionDate(ts, timeZone);
    if (date < from || date > to) return;
    const close = closes[index];
    const candidate = { date, close };
    if (!isValidSession(candidate)) return;
    // Same calendar date can appear twice across a DST or provider quirk;
    // keep the first, which is the earlier observation.
    if (!byDate.has(date)) byDate.set(date, candidate as IndexHistorySession);
  });

  return {
    ok: true,
    sessions: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
};

/** Fetches and validates daily history for one index over an inclusive range. */
export const fetchIndexHistory = async (
  index: IndexDefinition,
  from: string,
  to: string,
): Promise<HistoryFetchResult> => {
  // The hard stop, applied at the one place every history read passes through.
  // A range reaching past the exchange's own today is truncated here rather
  // than trusted from the caller, so no future-dated row can enter the system
  // whether it comes from a request, a warm cache, or provider drift.
  const boundedTo = clampTo(to, DEFAULT_TIMEZONES[index.exchange] ?? "UTC");
  if (!boundedTo) {
    return { ok: false, reason: "unavailable", message: "could not resolve the exchange's current date" };
  }
  if (boundedTo < from) {
    // The whole requested window is still in the future. That is an empty
    // range, not a failure: no session has happened yet, so there is nothing
    // to report and nothing to invent. Returning early also keeps the provider
    // from being asked for a range that cannot contain a session.
    return { ok: true, sessions: [] };
  }

  const url = buildHistoryUrl(index.symbol, from, boundedTo);
  const result: UpstreamResult<YahooChartPayload> = await fetchJson<YahooChartPayload>(
    url,
    { headers: HISTORY_PROVIDER_HEADERS },
    HISTORY_PROVIDER_TIMEOUT_MS,
  );

  if (!result.ok) {
    // `fetchJson` surfaces the HTTP status; 404 is the unknown-symbol case.
    if (result.status === 404) {
      return { ok: false, reason: "not-found", message: "provider does not recognise the symbol" };
    }
    return { ok: false, reason: "unavailable", message: result.error };
  }

  const parsed = parseHistoryPayload(
    result.data,
    from,
    boundedTo,
    DEFAULT_TIMEZONES[index.exchange],
  );
  if (!parsed.ok) return parsed;

  // Every value failed validation: treat the call as failed for caching and
  // error-reporting purposes rather than reporting a misleading empty success
  // for a range the provider did return rows for.
  if (parsed.sessions.length === 0 && hadRows(result.data)) {
    return { ok: false, reason: "unavailable", message: "no usable closing values in provider response" };
  }
  return parsed;
};

const hadRows = (payload: YahooChartPayload): boolean =>
  (payload.chart?.result?.[0]?.timestamp?.length ?? 0) > 0;

/** Fallback zones when the provider omits `exchangeTimezoneName`. */
export const DEFAULT_TIMEZONES: Record<string, string> = {
  NSE: "Asia/Kolkata",
  BSE: "Asia/Kolkata",
  NYSE: "America/New_York",
  NASDAQ: "America/New_York",
};

/** Sanity guard used by the endpoint: a range never spans more than this. */
export const withinMaxSpan = (from: string, to: string, maxDays: number): boolean =>
  spanInDays(from, to) <= maxDays;
