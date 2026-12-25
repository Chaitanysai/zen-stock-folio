import { requireVerifiedIdentity } from "./_lib/auth";
import { checkRateLimit, RATE_LIMITS } from "./_lib/ratelimit";
import { errorResponse, handleOptions, jsonResponse, retryAfterHeader } from "./_lib/http";
import { resolveIndex } from "./_lib/indexRegistry";
import { clampTo, exchangeToday, fetchIndexHistory } from "./_lib/indexHistory";
import { indexHistoryQuerySchema, monthOf } from "./_lib/historySchema";
import {
  isCacheEntryFresh,
  readHistoryCache,
  stripFutureSessions,
  writeHistoryCache,
} from "./_lib/kvHistoryCache";
import type { IndexHistoryResponse, IndexHistorySession, PagesHandler } from "./_lib/types";

/**
 * GET /api/index-history — daily closing values for a supported benchmark index.
 *
 *   query    ?index=NIFTY50&from=2026-11-01&to=2026-11-30   (inclusive)
 *   response { index, name, currency, from, to,
 *              sessions: [{ date, close }], cached, stale, fetchedAt }
 *
 * Same identity boundary, rate-limit discipline and stale contract as
 * `/api/prices`. Provider credentials, upstream URLs and raw provider error
 * bodies never reach the client.
 *
 * Caching is per (index, calendar month) overlapping the requested range. A
 * request may therefore touch two cached months (a range spanning a boundary);
 * months whose cache is warm cost nothing, and only the uncovered remainder is
 * fetched. This is what makes repeated month navigation cheap.
 *
 * Relevant timezone: the exchange's own, never the caller's and never the
 * runtime's — a calendar date here is not an instant.
 *
 * BOUNDED AT THE EXCHANGE'S TODAY. A requested range reaching beyond the
 * exchange's current local date is clamped before it is used for anything: not
 * for the cache lookup, not for the provider call, and not for the response
 * body. `to` in the response is the *effective* end of the range, so a client
 * asking for a whole month on the 3rd is told it received three days rather
 * than silently being handed a future-dated list. The same clamp is applied to
 * rows read back out of KV, because a cached month outlives the request that
 * wrote it.
 */

/** Fallback zones when the provider does not name one. */
const EXCHANGE_TIMEZONES: Record<string, string> = {
  NSE: "Asia/Kolkata",
  BSE: "Asia/Kolkata",
  NYSE: "America/New_York",
  NASDAQ: "America/New_York",
};

/** Months overlapping an inclusive range, ascending. */
const monthsInRange = (from: string, to: string): string[] => {
  const out: string[] = [];
  let [year, month] = from.split("-").map(Number);
  const [endYear, endMonth] = to.split("-").map(Number);
  while (year < endYear || (year === endYear && month <= endMonth)) {
    out.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return out;
};

/** The months of a range, with each month's own inclusive bounds clipped to it. */
const monthWindows = (from: string, to: string): Array<{ month: string; start: string; end: string }> => {
  const lastDayOf = (month: string): string => {
    const [y, m] = month.split("-").map(Number);
    const day = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return `${month}-${String(day).padStart(2, "0")}`;
  };
  return monthsInRange(from, to).map((month) => ({
    month,
    start: month === monthOf(from) ? from : `${month}-01`,
    end: month === monthOf(to) ? to : lastDayOf(month),
  }));
};

export const onRequestGet: PagesHandler = async ({ request, env }) => {
  const auth = await requireVerifiedIdentity(env, request);
  if (!auth.ok) return auth.response;

  const rl = checkRateLimit(
    `${auth.identity.uid}:indexHistory`,
    RATE_LIMITS.indexHistory.limit,
    RATE_LIMITS.indexHistory.windowMs,
  );
  if (!rl.allowed) {
    return errorResponse(env, request, 429, "Rate limit exceeded", retryAfterHeader(rl.resetInMs));
  }

  const params = new URL(request.url).searchParams;
  const raw = {
    index: params.get("index") ?? "",
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
  };

  const parsed = indexHistoryQuerySchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = String(issue?.path?.[0] ?? "request");
    return errorResponse(
      env,
      request,
      400,
      `Invalid ${field}: ${issue?.message ?? "invalid value"}`,
    );
  }

  const { index: indexId, from, to } = parsed.data;

  const definition = resolveIndex(indexId);
  if (!definition) {
    // Rejected before any upstream call — an unknown id never reaches the provider.
    return errorResponse(env, request, 400, `Unsupported index: ${indexId}`);
  }

  const timeZone = EXCHANGE_TIMEZONES[definition.exchange] ?? "UTC";

  // Resolve the exchange clock once, before anything consults it. `null` means
  // the runtime cannot read the timezone database; refusing the request is the
  // honest answer, because an unbounded range is exactly the defect this
  // guards against.
  const today = exchangeToday(timeZone);
  if (today === null) {
    return errorResponse(env, request, 503, "Index history is temporarily unavailable");
  }

  // The effective end of the range. Everything below — cache lookups, month
  // windows, the provider call and the response body — uses this and never the
  // raw request value.
  const effectiveTo = clampTo(to, timeZone);
  if (!effectiveTo) {
    return errorResponse(env, request, 503, "Index history is temporarily unavailable");
  }

  const now = new Date();
  const sessions: IndexHistorySession[] = [];
  let cachedCount = 0;
  let fetchedAt = "";
  let stale = false;
  let unrecoveredFailure = false;

  const recordFetchedAt = (iso: string): void => {
    if (!iso) return;
    if (!fetchedAt || iso < fetchedAt) fetchedAt = iso;
  };

  if (effectiveTo >= from) {
    for (const window of monthWindows(from, effectiveTo)) {
      const cached = await readHistoryCache(env, definition.id, window.month);
      if (cached && isCacheEntryFresh(cached, timeZone, now)) {
        cachedCount += 1;
        recordFetchedAt(cached.fetchedAt);
        // Filtered against the exchange's today as well as the window, so a
        // stale entry holding a future-dated row is healed on read.
        sessions.push(
          ...stripFutureSessions(cached.sessions, today).filter(
            (s) => s.date >= window.start && s.date <= window.end,
          ),
        );
        continue;
      }

      const result = await fetchIndexHistory(definition, window.start, window.end);
      if (result.ok) {
        sessions.push(...result.sessions);
        recordFetchedAt(now.toISOString());
        // Only a successful, validated fetch is ever cached, and only its
        // in-range rows — a settled month is written once and read for months.
        await writeHistoryCache(env, definition.id, window.month, result.sessions, timeZone, now);
        continue;
      }

      // A provider failure with a warm cache still serves what we have, labelled
      // stale. With no cache there is nothing honest to return for this month.
      if (cached) {
        cachedCount += 1;
        stale = true;
        recordFetchedAt(cached.fetchedAt);
        sessions.push(
          ...stripFutureSessions(cached.sessions, today).filter(
            (s) => s.date >= window.start && s.date <= window.end,
          ),
        );
      } else {
        unrecoveredFailure = true;
      }
    }
  }

  if (sessions.length === 0 && unrecoveredFailure) {
    return errorResponse(env, request, 503, "Index history is temporarily unavailable");
  }

  // A final belt-and-braces pass over everything assembled, so the invariant
  // holds for the response body whatever route a row arrived by.
  const unique = [
    ...new Map(
      stripFutureSessions(sessions, today).map((s) => [s.date, s]),
    ).values(),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const body: IndexHistoryResponse = {
    index: definition.id,
    name: definition.name,
    currency: definition.currency,
    from,
    to: effectiveTo,
    sessions: unique,
    cached: cachedCount > 0,
    stale,
    fetchedAt: fetchedAt || now.toISOString(),
  };

  return jsonResponse(env, request, body);
};

export const onRequestOptions: PagesHandler = async ({ request, env }) =>
  handleOptions(env, request) ?? new Response(null, { status: 204 });

export const onRequest: PagesHandler = async (context) => {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "OPTIONS") return onRequestOptions(context);
  return errorResponse(context.env, context.request, 405, "Method not allowed", {
    Allow: "GET, OPTIONS",
  });
};
