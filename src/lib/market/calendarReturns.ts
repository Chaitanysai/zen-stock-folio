/**
 * Market-calendar return calculations — pure, DOM-free, fetch-free.
 *
 * Everything the heat map *states* about a day passes through here. Keeping it
 * free of React and network code is what lets the correctness rules below be
 * tested exhaustively at millisecond cost.
 *
 * Invariants this module must never break:
 *
 *  1. A change is computed against the previous session that **actually
 *     traded** — never the previous calendar date. The baseline comes from
 *     `tradingCalendar.previousTradingDay` and, when the calendar cannot supply
 *     one, from the observed series (a real close on an earlier date).
 *  2. Trading-day status and price presence are independent. A trading date with
 *     no obtainable baseline is `unavailable`, NOT a holiday and NOT 0%. Weekend
 *     and holiday cells are non-trading regardless of any value present.
 *  3. No value is ever fabricated, interpolated or back-filled. An unusable
 *     baseline yields `unavailable`, never a substituted price and never a
 *     division by zero (`Infinity`/`NaN` must be structurally impossible here).
 *  4. The current date is `pending` while its exchange is genuinely trading —
 *     an open session has no close yet, so it is not yet positive or negative.
 *  5. **A date the exchange has not reached is `future`, and never carries a
 *     close.** A provider's series may hold a value for such a date (a live
 *     session, or a `regularMarketPrice`); that value is discarded, because a
 *     confirmed historical return for a session that has not happened is a
 *     fabrication regardless of who supplied it. Only a date at or before the
 *     exchange's own today can receive a green, red or unchanged classification.
 *
 * The compounded monthly movement is deliberately distinct from the sum of the
 * daily percentage changes; see `computeMonthSummary`.
 */

import {
  classifyTradingDay,
  exchangeNow,
  EXCHANGE_TIME_ZONES,
  previousTradingDay,
  SESSION_WINDOWS,
  weekdayOf,
  type CalendarCoverage,
  type ExchangeId,
} from "./tradingCalendar";

/** One trading session's official daily close, as the API returns it. */
export interface SessionClose {
  /** Calendar date (`YYYY-MM-DD`) in the exchange's own timezone. */
  date: string;
  close: number;
}

export type ChangeDirection = "positive" | "negative" | "neutral";

/**
 * How a calendar date is presented.
 *
 * `pending` covers a session in progress AND a session that has closed on the
 * exchange's clock but whose official close the provider has not yet settled.
 * `future` covers a date that has not arrived at the exchange at all.
 */
export type DayState =
  | "positive"
  | "negative"
  | "unchanged"
  | "weekend"
  | "holiday"
  | "unavailable"
  | "pending"
  | "future";

export interface DayChange {
  date: string;
  state: DayState;
  /** Signed percentage change, or null when unavailable/pending/non-trading. */
  percent: number | null;
  /** Signed point change, or null under the same conditions. */
  points: number | null;
  /** Close for this date, when one exists. */
  close: number | null;
  /** Date of the session the change is measured from. */
  baselineDate: string | null;
  /** Close of that baseline session. */
  baselineClose: number | null;
  direction: ChangeDirection | null;
  /** Holiday name when the date is a named holiday. */
  holidayName: string | null;
  /** Presence of the exchange calendar for the date's year. */
  coverage: CalendarCoverage;
}

/** Whether a value is a usable closing price. */
const isUsablePrice = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

/**
 * Builds a lookup over an observed series, rejecting unusable closes.
 *
 * The series may span more than one month (the client fetches a neighbour month
 * to resolve a first-session baseline); later duplicates win, which cannot
 * happen for a well-formed series.
 */
const sessionLookup = (sessions: readonly SessionClose[]): Map<string, number> => {
  const byDate = new Map<string, number>();
  for (const session of sessions ?? []) {
    if (!session || typeof session.date !== "string") continue;
    if (!isUsablePrice(session.close)) continue;
    byDate.set(session.date, session.close);
  }
  return byDate;
};

/**
 * The most recent observed session strictly before `date`, or null.
 *
 * This is the fallback baseline when the exchange calendar cannot reach back far
 * enough (a year with missing coverage, or a series whose first session's
 * predecessor falls outside the requested window).
 */
const observedPreviousSession = (
  byDate: Map<string, number>,
  date: string,
): { date: string; close: number } | null => {
  let best: string | null = null;
  for (const candidate of byDate.keys()) {
    if (candidate >= date) continue;
    if (best === null || candidate > best) best = candidate;
  }
  return best === null ? null : { date: best, close: byDate.get(best) as number };
};

/**
 * Resolves the baseline session for `date`.
 *
 * The calendar is preferred because it is the only thing that can name a
 * previous session the requested window does not contain; when the calendar has
 * no coverage for that year (or its lookback is exhausted) the observed series
 * decides, which keeps the baseline an actual traded close and never a guess.
 */
const resolveBaseline = (
  exchange: ExchangeId,
  date: string,
  byDate: Map<string, number>,
): { date: string; close: number } | null => {
  const calendarDate = previousTradingDay(exchange, date);
  if (calendarDate) {
    const close = byDate.get(calendarDate);
    // A calendar baseline with no observed close is a genuine gap (a holiday
    // the exchange announced late, or a session the provider omitted). Falling
    // back keeps the change honest rather than dropping the cell.
    if (isUsablePrice(close)) return { date: calendarDate, close };
  }
  return observedPreviousSession(byDate, date);
};

/**
 * Whether the exchange has a live session running on `date` right now.
 *
 * Resolved from the exchange's own wall clock, never from the viewer's local
 * time and never from the presence of a price. A date other than the exchange's
 * current date is never in progress.
 */
const isSessionInProgress = (exchange: ExchangeId, date: string): boolean => {
  const now = exchangeNow(exchange);
  if (!now) return false;
  if (now.date !== date) return false;
  if (!classifyTradingDay(exchange, date).trading) return false;

  // A special session may run outside the regular bounds, but treating only the
  // regular window as "in progress" is the conservative choice: it can mark a
  // session pending that is technically mid-special-session, never the reverse.
  const window = SESSION_WINDOWS[exchange];
  return now.minutes >= window.open && now.minutes < window.close;
};

/**
 * Classifies every date in `dates`, in the order given.
 *
 * `dates` are the calendar dates of the displayed month (weekends and holidays
 * included) so the caller gets one entry per grid cell. Non-trading dates are
 * reported as such even when `sessions` happens to hold a value for them, and a
 * trading date with no obtainable baseline is `unavailable` — the two failure
 * modes are kept distinct on purpose.
 *
 * `sessions` may include dates outside `dates`; they are used as baselines only.
 */
export const classifyMonth = (
  exchange: ExchangeId,
  dates: readonly string[],
  sessions: readonly SessionClose[],
): DayChange[] => {
  const byDate = sessionLookup(sessions);

  return dates.map((date): DayChange => {
    const status = classifyTradingDay(exchange, date);
    const close = byDate.get(date) ?? null;

    const base = {
      date,
      close,
      baselineDate: null as string | null,
      baselineClose: null as number | null,
      coverage: status.coverage,
      holidayName: status.holidayName,
    };

    if (status.reason === "weekend") {
      return { ...base, state: "weekend", percent: null, points: null, direction: null };
    }
    if (status.reason === "holiday") {
      return { ...base, state: "holiday", percent: null, points: null, direction: null };
    }

    // ── The future guard. ──────────────────────────────────────────────────
    // This runs BEFORE the close is consulted, and that ordering is the whole
    // point of it.
    //
    // A date after the exchange's own today is therefore always `future`: it
    // has no close to report, whatever the payload claims, and `close` is
    // dropped rather than echoed so no caller can render it as historical.
    //
    // What the guard is defending against, measured rather than assumed (a live
    // probe on 2026-12-18, all four symbols, range 2026-12-01..2026-12-31):
    // the provider returned 13 sessions ending 2026-12-17 and NO future-dated
    // row at all — so today's Yahoo chart endpoint is not itself the source of
    // the defect. Two things still make this guard load-bearing:
    //
    //   1. The API's range filter is `date < from || date > to`, and the client
    //      sets `to` to the month's last calendar day with no clamp at today
    //      (`monthBounds`), so a payload carrying a later row would pass it
    //      through untouched.
    //   2. NIFTY50 and SENSEX returned their most recent session (2026-12-17)
    //      with `close: null`. That is the shape which makes the naive reading
    //      attractive: treat the provider's own "today" row as this exchange's
    //      settled close. It is not settled, and the ordering below is what
    //      keeps a same-day session out of the confirmed bucket.
    //
    // The guard is therefore correct as an invariant and is not removed when a
    // probe fails to reproduce the original trigger: it is what makes a future
    // date unrepresentable as a completed session regardless of provider drift.
    const clock = exchangeNow(exchange);
    if (clock && date > clock.date) {
      return {
        ...base,
        close: null,
        state: "future",
        percent: null,
        points: null,
        direction: null,
      };
    }

    const baseline = resolveBaseline(exchange, date, byDate);

    if (close === null) {
      // A trading day with no close. If its baseline already exists the session
      // has not closed yet (pending); otherwise there is nothing to compare from
      // and the honest answer is unavailable.
      if (baseline && isSessionInProgress(exchange, date)) {
        return {
          ...base,
          baselineDate: baseline.date,
          baselineClose: baseline.close,
          state: "pending",
          percent: null,
          points: null,
          direction: null,
        };
      }
      return {
        ...base,
        baselineDate: baseline?.date ?? null,
        baselineClose: baseline?.close ?? null,
        state: "unavailable",
        percent: null,
        points: null,
        direction: null,
      };
    }

    // The session has a close. While a session is still running its value is not
    // final, so the direction is withheld until the close is settled.
    if (isSessionInProgress(exchange, date)) {
      return {
        ...base,
        baselineDate: baseline?.date ?? null,
        baselineClose: baseline?.close ?? null,
        state: "pending",
        percent: null,
        points: null,
        direction: null,
      };
    }

    if (!baseline) {
      return { ...base, state: "unavailable", percent: null, points: null, direction: null };
    }

    const { percent, points } = changeAgainst(baseline.close, close);
    return {
      ...base,
      baselineDate: baseline.date,
      baselineClose: baseline.close,
      state: percent > 0 ? "positive" : percent < 0 ? "negative" : "unchanged",
      percent,
      points,
      direction: percent > 0 ? "positive" : percent < 0 ? "negative" : "neutral",
    };
  });
};

/**
 * The daily change: `((close − previousClose) / previousClose) × 100`, with the
 * point difference alongside it.
 *
 * Both are computed in one pass and rounded exactly once, at the end — a
 * 97-point move on a base of 3 must not be rounded into a different answer by an
 * intermediate step. Callers must supply a usable (finite, positive) baseline;
 * `changeAgainst` returns nulls rather than a non-finite value if they do not.
 */
export const changeAgainst = (
  previousClose: number,
  close: number,
): { percent: number | null; points: number | null } => {
  if (!isUsablePrice(previousClose) || !isUsablePrice(close)) {
    return { percent: null, points: null };
  }
  const points = close - previousClose;
  const percent = (points / previousClose) * 100;
  if (!Number.isFinite(percent) || !Number.isFinite(points)) {
    return { percent: null, points: null };
  }
  return { percent, points };
};

/** A session ranked in the month summary. */
export interface RankedSession {
  date: string;
  percent: number;
}

export interface MonthSummary {
  /** Index label, echoed for convenience by the view layer. */
  exchange: ExchangeId;
  month: string;
  positiveCount: number;
  negativeCount: number;
  unchangedCount: number;
  /** Sessions that could not be classified; never counted as unchanged. */
  unavailableCount: number;
  /**
   * Change from the close of the session preceding the month's first available
   * session to the last available session's close — the month's actual return.
   * This is NOT the sum of the daily percentages; see `sumOfDailyChanges`.
   */
  monthlyChangePercent: number | null;
  monthlyChangePoints: number | null;
  firstSessionDate: string | null;
  lastSessionDate: string | null;
  /** Close the monthly movement is measured from (before the month began). */
  baselineClose: number | null;
  baselineDate: string | null;
  best: RankedSession | null;
  worst: RankedSession | null;
  /**
   * The sum of the classified daily percentages, exposed so the UI can show why
   * it differs from `monthlyChangePercent`. Reported and never used as the
   * month's return.
   */
  sumOfDailyChanges: number | null;
  sessionCount: number;
  /**
   * True when the figures cover less than a settled month: the month is the
   * current month on this exchange, or an expected session could not be
   * classified.
   */
  partial: boolean;
  /**
   * Which wording the return deserves. "month-to-date" while the month is the
   * exchange's current one and still accruing; "monthly" once the month is
   * settled history. The UI must not print a completed-month label over a month
   * that is still running.
   */
  basis: "month-to-date" | "monthly";
  /** Sessions excluded because the exchange has not reached their date yet. */
  futureCount: number;
}

/** Whether a month is the exchange's current month right now. */
const isCurrentMonthFor = (exchange: ExchangeId, month: string): boolean => {
  const now = new Date();
  if (Number.isNaN(now.getTime())) return false;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: EXCHANGE_TIME_ZONES[exchange],
      year: "numeric",
      month: "2-digit",
    }).formatToParts(now);
    const year = parts.find((p) => p.type === "year")?.value;
    const monthValue = parts.find((p) => p.type === "month")?.value;
    if (!year || !monthValue) return false;
    return `${year}-${monthValue}` === month;
  } catch {
    return false;
  }
};

/**
 * Summarises a displayed month from its classified days.
 *
 * `monthlyChangePercent` is the index-level return: the end value divided by the
 * start value, expressed as a percentage. For a single index that is exactly the
 * compounded product of the daily returns, which is why it differs from — and
 * must never be replaced by — `sumOfDailyChanges`.
 */
export const computeMonthSummary = (
  exchange: ExchangeId,
  month: string,
  days: readonly DayChange[],
): MonthSummary => {
  const withChange = days.filter((day) => day.state === "positive" || day.state === "negative" || day.state === "unchanged");

  const positiveCount = withChange.filter((d) => d.direction === "positive").length;
  const negativeCount = withChange.filter((d) => d.direction === "negative").length;
  const unchangedCount = withChange.filter((d) => d.direction === "neutral").length;

  const unavailableCount = days.filter((day) => day.state === "unavailable").length;
  const futureCount = days.filter((day) => day.state === "future").length;

  // Ranking is by percentage; ties break on the earlier date so the reported
  // best/worst is stable across renders and across refetches.
  const rank = (pick: "best" | "worst"): RankedSession | null => {
    let chosen: DayChange | null = null;
    for (const day of withChange) {
      if (chosen === null) {
        chosen = day;
        continue;
      }
      const difference = (day.percent as number) - (chosen.percent as number);
      const better =
        pick === "best" ? difference > 0 : difference < 0;
      const equalButEarlier = difference === 0 && day.date < chosen.date;
      if (better || equalButEarlier) chosen = day;
    }
    return chosen === null
      ? null
      : { date: chosen.date, percent: chosen.percent as number };
  };

  // A month's return is measured from the last close *before* the month, so the
  // first classified session's baseline is the starting point. Sessions are in
  // ascending date order, so the first available session owns that baseline.
  const availableSessions = withChange;
  const first = availableSessions[0] ?? null;
  const last = availableSessions[availableSessions.length - 1] ?? null;

  let monthlyChangePercent: number | null = null;
  let monthlyChangePoints: number | null = null;
  if (
    first &&
    last &&
    isUsablePrice(first.baselineClose) &&
    isUsablePrice(last.close) &&
    first.baselineDate !== null
  ) {
    const result = changeAgainst(first.baselineClose as number, last.close as number);
    monthlyChangePercent = result.percent;
    monthlyChangePoints = result.points;
  }

  const sumOfDailyChanges = withChange.length
    ? withChange.reduce((total, day) => total + (day.percent as number), 0)
    : null;

  const isCurrentMonth = isCurrentMonthFor(exchange, month);

  // `withChange` already excludes `future`, `pending` and `unavailable`, because
  // only a completed session with a real close can earn a direction. The return
  // is therefore compounded from completed sessions alone, and a future date can
  // never move it however the payload is shaped.
  const partial = isCurrentMonth || days.some((day) => day.state === "unavailable" || day.state === "pending");

  return {
    exchange,
    month,
    positiveCount,
    negativeCount,
    unchangedCount,
    unavailableCount,
    monthlyChangePercent,
    monthlyChangePoints,
    firstSessionDate: first?.date ?? null,
    lastSessionDate: last?.date ?? null,
    baselineClose: (first?.baselineClose as number) ?? null,
    baselineDate: first?.baselineDate ?? null,
    best: rank("best"),
    worst: rank("worst"),
    sumOfDailyChanges,
    sessionCount: withChange.length,
    partial,
    // A settled past month is "monthly"; the exchange's current month is
    // "month-to-date" because it is still accruing sessions.
    basis: isCurrentMonth ? "month-to-date" : "monthly",
    futureCount,
  };
};

/** Monday-first weekday index (0 = Monday … 6 = Sunday) for a calendar date. */
export const mondayIndexOf = (date: string): number => (weekdayOf(date) + 6) % 7;
