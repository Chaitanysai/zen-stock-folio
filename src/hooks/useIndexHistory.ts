/**
 * `useIndexHistory` — per-month index history for the market calendar.
 *
 * Built on the `@tanstack/react-query` provider already mounted in `App.tsx`
 * (see design D10). Query keys are `(indexId, month)`, which buys three things
 * the spec asks for that a hand-rolled `useState` + `useEffect` pair would have
 * to reimplement:
 *
 *  - **De-duplication.** Clicking prev/next rapidly cannot stampede the
 *    endpoint; concurrent requests for the same month share one in-flight call.
 *  - **A per-month client cache.** Navigating away from a settled month and back
 *    is instant and issues no request.
 *  - **Loading / error / stale state** per month, which the grid renders directly.
 *
 * Refetch policy (design D10):
 *  - a **settled** month (entirely before the exchange's current month) is
 *    immutable once its request succeeds — `staleTime: Infinity`, and it is not
 *    refetched on focus, mount or reconnect;
 *  - the **live** month is refetchable on focus with a short `staleTime`, since
 *    new sessions appear during the day.
 *
 * Nothing here fabricates a value. A month with no sessions returns an empty
 * array, which the grid renders as non-trading/unavailable by composing it with
 * the exchange calendar — never as zero, and never as a holiday.
 */

import { useCallback, useMemo } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { INDEX_DISPLAY_IDS, resolveIndexDisplay } from "@/lib/market/indexRegistry";
import {
  fetchIndexMonth,
  IndexHistoryError,
  type IndexHistoryPayload,
  type IndexHistorySession,
} from "@/lib/market/indexHistoryApi";
import {
  isAfterMonth,
  monthBounds,
  nextMonth,
  previousMonth,
} from "@/lib/market/monthMath";
import { EXCHANGE_TIME_ZONES, type ExchangeId } from "@/lib/market/tradingCalendar";

/** The exchange's current calendar month, e.g. `2026-12`. */
export const currentMonthForExchange = (exchange: ExchangeId, now = new Date()): string => {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: EXCHANGE_TIME_ZONES[exchange],
      year: "numeric",
      month: "2-digit",
    }).formatToParts(now);
    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    if (year && month) return `${year}-${month}`;
  } catch {
    // No timezone database — fall through to UTC rather than to a wrong month.
  }
  return now.toISOString().slice(0, 7);
};

/**
 * Query-key factory. Exported so tests and prefetchers build identical keys —
 * a key built by hand elsewhere is how a cache silently stops being shared.
 */
export const indexHistoryKey = (indexId: string, month: string) =>
  ["index-history", indexId, month] as const;

/** A month is settled when it lies entirely before the exchange's current month. */
export const isSettledMonth = (month: string, exchange: ExchangeId): boolean =>
  !isAfterMonth(month, currentMonthForExchange(exchange)) &&
  month !== currentMonthForExchange(exchange);

/** Why a month produced no sessions, so the UI can say something true. */
export type IndexHistoryStatus =
  | "loading"
  | "ready"
  | "empty"
  | "stale"
  | "unauthenticated"
  | "email-unverified"
  | "rate-limited"
  | "error";

export interface IndexMonthResult {
  /** Sessions for the displayed month only, ascending. */
  sessions: IndexHistorySession[];
  /** Sessions of the previous month, present only when a baseline needed them. */
  neighbourSessions: IndexHistorySession[];
  status: IndexHistoryStatus;
  /** The server's own staleness flag, passed through unaltered. */
  stale: boolean;
  /** Server-reported upstream fetch time (ISO), or null. */
  fetchedAt: string | null;
  /** Message to display when `status` is `error`. */
  error: string | null;
  /**
   * True while the neighbouring month needed for this month's first session's
   * baseline is still being fetched. The grid renders that single cell as
   * loading rather than unavailable while this holds.
   */
  neighbourLoading: boolean;
  /** Reissues the request for this month (and its neighbour, if required). */
  retry: () => void;
}

const belongsToMonth = (session: IndexHistorySession, month: string): boolean =>
  session.date.startsWith(`${month}-`);

const sortByDate = (
  sessions: IndexHistorySession[],
): IndexHistorySession[] =>
  [...sessions].sort((a, b) => a.date.localeCompare(b.date));

/**
 * Retry policy scoped to `/api/index-history` queries.
 *
 * Overrides React Query's app-wide default (`retry: 3`) so deterministic client
 * or quota rejections (400, 401, 403, 404, 405, 429) and cancelled requests do
 * not generate repeated requests. Transient server/network failures retry once.
 */
const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 405, 429]);

export const shouldRetryIndexHistory = (failureCount: number, error: unknown): boolean => {
  if (error instanceof IndexHistoryError) {
    if (error.cancelled) return false;
    if (NON_RETRYABLE_STATUSES.has(error.status)) return false;
  }
  return failureCount < 1;
};

/** Maps a transport failure onto a status the UI can act on. */
const statusForError = (error: unknown): IndexHistoryStatus => {
  if (error instanceof IndexHistoryError) {
    if (error.status === 401) return "unauthenticated";
    if (error.status === 403) return "email-unverified";
    if (error.status === 429) return "rate-limited";
  }
  return "error";
};

const messageForError = (error: unknown): string => {
  if (error instanceof IndexHistoryError) {
    if (error.status === 401) {
      return "Sign in to view index history.";
    }
    if (error.status === 403) {
      return "Verify your email address to view index history.";
    }
    if (error.status === 429) {
      return error.retryAfterSeconds !== null
        ? `Too many requests. Please wait ${error.retryAfterSeconds} seconds and try again.`
        : "Too many requests. Please wait a moment and try again.";
    }
    return error.message;
  }
  return error instanceof Error
    ? error.message
    : "Index history could not be loaded.";
};

export interface UseIndexHistoryOptions {
  /**
   * Whether the month's first session needs the previous month to resolve its
   * baseline (design D4). Only the view knows this — it depends on whether the
   * month's first trading day is the first trading day of the month.
   */
  requiresNeighbour?: boolean;
  /** Disables the queries entirely, e.g. for an unconfigured or guest session. */
  enabled?: boolean;
}

/**
 * Sessions for one index and one displayed month.
 *
 * `month` is `YYYY-MM`. An unregistered `indexId` yields an empty, `error`-free
 * result immediately rather than a doomed request.
 */
export const useIndexHistory = (
  indexId: string,
  month: string,
  options: UseIndexHistoryOptions = {},
): IndexMonthResult => {
  const { requiresNeighbour = false, enabled = true } = options;

  const display = resolveIndexDisplay(indexId);
  const known = display !== null;
  const exchange: ExchangeId = display?.exchange ?? "NSE";
  const settled = isSettledMonth(month, exchange);

  const primary: UseQueryResult<IndexHistoryPayload, unknown> = useQuery({
    queryKey: indexHistoryKey(indexId, month),
    queryFn: ({ signal }) => fetchIndexMonth(indexId, month, signal),
    enabled: enabled && known,
    retry: shouldRetryIndexHistory,
    // A settled month never changes once fetched; the live month is worth
    // re-checking on focus because sessions accumulate through the day.
    staleTime: settled ? Infinity : 60_000,
    refetchOnWindowFocus: !settled,
    refetchOnMount: !settled,
    refetchOnReconnect: !settled,
    gcTime: settled ? 24 * 60 * 60 * 1000 : 5 * 60 * 1000,
  });

  const neighbourMonth = previousMonth(month);
  const neighbour: UseQueryResult<IndexHistoryPayload, unknown> = useQuery({
    queryKey: indexHistoryKey(indexId, neighbourMonth),
    queryFn: ({ signal }) => fetchIndexMonth(indexId, neighbourMonth, signal),
    enabled: enabled && known && requiresNeighbour,
    retry: shouldRetryIndexHistory,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    gcTime: 24 * 60 * 60 * 1000,
  });

  const retry = useCallback(() => {
    void primary.refetch();
    if (requiresNeighbour) void neighbour.refetch();
  }, [primary, neighbour, requiresNeighbour]);

  const sessions = useMemo(
    () => sortByDate((primary.data?.sessions ?? []).filter((s) => belongsToMonth(s, month))),
    [primary.data, month],
  );

  // The neighbour is only ever used as a source of baselines, so every session
  // of it is passed on, unfiltered.
  const neighbourSessions = useMemo(
    () => sortByDate(neighbour.data?.sessions ?? []),
    [neighbour.data],
  );

  const status: IndexHistoryStatus = !known
    ? "error"
    : primary.isPending
      ? "loading"
      : primary.isError
        ? statusForError(primary.error)
        : sessions.length === 0
          ? "empty"
          : primary.data?.stale
            ? "stale"
            : "ready";

  return {
    sessions,
    neighbourSessions,
    status,
    stale: primary.data?.stale === true,
    fetchedAt: primary.data?.fetchedAt || null,
    error:
      status === "error" ||
      status === "unauthenticated" ||
      status === "email-unverified" ||
      status === "rate-limited"
        ? known
          ? messageForError(primary.error)
          : `Unknown index: ${indexId}`
        : null,
    neighbourLoading: requiresNeighbour && neighbour.isPending,
    retry,
  };
};

/**
 * Warms a month's cache without rendering it.
 *
 * Month navigation calls this one step ahead so the next click is instant
 * without the grid ever mounting an unused month.
 */
export const prefetchIndexMonth = (
  queryClient: { prefetchQuery: (options: unknown) => Promise<void> },
  indexId: string,
  month: string,
): void => {
  if (!resolveIndexDisplay(indexId)) return;
  void queryClient.prefetchQuery({
    queryKey: indexHistoryKey(indexId, month),
    queryFn: ({ signal }: { signal?: AbortSignal }) => fetchIndexMonth(indexId, month, signal),
    staleTime: Infinity,
  });
};

/** Every index id the selector may offer — kept in step with the registry. */
export const SELECTABLE_INDEX_IDS = INDEX_DISPLAY_IDS;

/** Convenience for callers that need the bounds of a month without importing monthMath. */
export const indexMonthBounds = monthBounds;
export { nextMonth, previousMonth };
