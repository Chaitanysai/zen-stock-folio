/**
 * Per-exchange trading calendars for the Market Calendar heat map.
 *
 * This module is a thin, exchange-aware ADAPTER over the exchange calendars the
 * app already ships and trusts. It deliberately holds no holiday data of its
 * own — there is one source of truth per exchange:
 *
 *   - NSE  → `nseHolidays.ts`  (hand-maintained circular, per-year coverage)
 *   - NYSE / NASDAQ → `usHolidays.ts` (hand-maintained, shared US schedule)
 *   - BSE  → shares the NSE holiday list (both follow the NSE/BSE exchange
 *            holiday circular; BSE observes the same Muhurat session), but is
 *            reported as `provisional` because BSE has not been independently
 *            verified against a BSE circular in this codebase.
 *
 * The wall-clock and civil-date arithmetic comes from `exchangeTime.ts`, so
 * timezone resolution agrees with the market-status indicator and the Worker
 * cache policy (exchanges are read in their own IANA zone via `Intl`, never in
 * the viewer's or the runtime's).
 *
 * This module answers exactly one question: "is this calendar date a trading
 * day on this exchange, and if not, why not?" It knows nothing about prices.
 * Trading-day status and price presence are INDEPENDENT facts:
 *
 *   - A date can be a trading day with no close published yet (today's session
 *     before the close, or a provider gap).
 *   - A date can be a non-trading day that nonetheless has a stale value in a
 *     provider's series.
 *
 * Consumers must never infer one from the other. In particular, a missing price
 * must never be rendered as a holiday, and a missing calendar year is reported
 * as coverage "missing" — never as "no holidays this year".
 */

import {
  getCalendarCoverage as getNseCalendarCoverage,
  getHolidayName as getNseHolidayName,
  getSpecialSession as getNseSpecialSession,
  type CalendarCoverage,
  type SpecialSession,
} from "./nseHolidays.ts";
import {
  US_HOLIDAY_CALENDAR,
  getUsCalendarCoverage,
  getUsHolidayName,
} from "./usHolidays.ts";
import {
  ET_TIME_ZONE,
  IST_TIME_ZONE,
  US_CLOSE_MINUTES,
  US_OPEN_MINUTES,
  getZonedParts,
  weekdayOf,
} from "./exchangeTime.ts";

export type { CalendarCoverage, SpecialSession };
export { weekdayOf };

/** The exchanges whose calendars the Market Calendar can resolve. */
export type ExchangeId = "NSE" | "BSE" | "NYSE" | "NASDAQ";

export const EXCHANGE_IDS: readonly ExchangeId[] = ["NSE", "BSE", "NYSE", "NASDAQ"];

/** Local timezone each exchange's calendar dates are expressed in. */
export const EXCHANGE_TIME_ZONES: Record<ExchangeId, string> = {
  NSE: IST_TIME_ZONE,
  BSE: IST_TIME_ZONE,
  NYSE: ET_TIME_ZONE,
  NASDAQ: ET_TIME_ZONE,
};

/** Human-readable exchange names, for caveats and detail panels. */
export const EXCHANGE_NAMES: Record<ExchangeId, string> = {
  NSE: "NSE",
  BSE: "BSE",
  NYSE: "NYSE",
  NASDAQ: "Nasdaq",
};

/** Earliest year covered by the US holiday table (kept in step with usHolidays). */
export const US_CALENDAR_START_YEAR = Math.min(
  ...Object.keys(US_HOLIDAY_CALENDAR).map(Number),
);

/** A registry descriptor for an exchange's calendar. */
export interface ExchangeCalendar {
  id: ExchangeId;
  timeZone: string;
}

/**
 * The four exchange calendars, as descriptors. Each is a distinct object (BSE
 * is not an alias of NSE's entry) so a future divergence has somewhere to live.
 */
export const EXCHANGE_CALENDARS: Record<ExchangeId, ExchangeCalendar> = {
  NSE: { id: "NSE", timeZone: EXCHANGE_TIME_ZONES.NSE },
  BSE: { id: "BSE", timeZone: EXCHANGE_TIME_ZONES.BSE },
  NYSE: { id: "NYSE", timeZone: EXCHANGE_TIME_ZONES.NYSE },
  NASDAQ: { id: "NASDAQ", timeZone: EXCHANGE_TIME_ZONES.NASDAQ },
};

/** True for Saturday and Sunday. US and Indian equity exchanges share this. */
export const isWeekend = (date: string): boolean => {
  const weekday = weekdayOf(date);
  return weekday === 0 || weekday === 6;
};

/**
 * How well the calendar for an exchange-year is known.
 *
 * NSE: the hand-maintained circular coverage (verified / provisional / missing).
 * NYSE/NASDAQ: the US table's coverage (verified 2026–2027, missing otherwise).
 * BSE: the NSE list's coverage, downgraded to `provisional` when present —
 *      BSE shares the NSE holiday schedule but has not been independently
 *      verified against a BSE circular, so it must never read as verified.
 */
export const getCalendarCoverage = (exchange: ExchangeId, year: number): CalendarCoverage => {
  if (exchange === "NSE") return getNseCalendarCoverage(year);
  if (exchange === "BSE") {
    const nse = getNseCalendarCoverage(year);
    return nse === "missing" ? "missing" : "provisional";
  }
  return getUsCalendarCoverage(year);
};

/**
 * Holiday name for a local calendar date, or null when the date is not a
 * configured holiday. A null result on an exchange-year whose coverage is
 * "missing" proves nothing — check `getCalendarCoverage` before concluding
 * that a weekday traded.
 */
export const getHolidayName = (exchange: ExchangeId, date: string): string | null => {
  if (exchange === "NSE" || exchange === "BSE") return getNseHolidayName(date);
  return getUsHolidayName(date);
};

/** The special session configured for a local date, or null. */
export const getSpecialSession = (exchange: ExchangeId, date: string): SpecialSession | null => {
  if (exchange === "NSE" || exchange === "BSE") return getNseSpecialSession(date);
  return null;
};

/**
 * Every configured holiday for an exchange-year, for calendars and audits.
 * Empty for a `missing` year — callers must consult coverage, not the map.
 */
export const getHolidayMap = (exchange: ExchangeId, year: number): Record<string, string> => {
  if (exchange === "NSE" || exchange === "BSE") {
    // NSE's own per-year table is private to nseHolidays; read via the
    // coverage-guarded accessors so BSE shares exactly the NSE list.
    const out: Record<string, string> = {};
    if (getNseCalendarCoverage(year) === "missing") return out;
    // Iterate the year's dates and collect the configured holiday names.
    const start = Date.UTC(year, 0, 1);
    const end = Date.UTC(year + 1, 0, 1);
    for (let ms = start; ms < end; ms += 86_400_000) {
      const date = new Date(ms).toISOString().slice(0, 10);
      const name = getNseHolidayName(date);
      if (name) out[date] = name;
    }
    return out;
  }
  if (getUsCalendarCoverage(year) === "missing") return {};
  const entry = US_HOLIDAY_CALENDAR[year];
  return { ...(entry?.holidays ?? {}) };
};

/** The timezone an exchange's calendar dates are expressed in. */
export const getExchangeTimeZone = (exchange: ExchangeId): string =>
  EXCHANGE_CALENDARS[exchange].timeZone;

/* ══════════════════════════════════════════════════════════════════════════
 * Exchange-local clock
 * ══════════════════════════════════════════════════════════════════════════ */

/**
 * The exchange's own wall-clock reading right now.
 *
 * Every "is this date in the future / is this session over" question must be
 * asked in the exchange's timezone, never the viewer's and never the runtime's.
 * Returns `null` when the run time lacks the timezone database, so callers can
 * refuse to classify rather than guess.
 */
export interface ExchangeNow {
  /** Local calendar date (`YYYY-MM-DD`). */
  date: string;
  /** Minutes since local midnight — the resolution session windows need. */
  minutes: number;
}

export const exchangeNow = (exchange: ExchangeId, at: Date = new Date()): ExchangeNow | null => {
  if (Number.isNaN(at.getTime())) return null;
  try {
    const parts = getZonedParts(at, EXCHANGE_CALENDARS[exchange].timeZone);
    if (!Number.isFinite(parts.year) || !Number.isFinite(parts.minutes)) return null;
    return { date: parts.date, minutes: parts.minutes };
  } catch {
    return null;
  }
};

/**
 * Regular cash-session window, in minutes since local midnight.
 *
 * A special session may run outside these bounds; treating only the regular
 * window as "open" is the conservative reading.
 */
export const SESSION_WINDOWS: Record<ExchangeId, { open: number; close: number }> = {
  NSE: { open: 9 * 60 + 15, close: 15 * 60 + 30 },
  BSE: { open: 9 * 60 + 15, close: 15 * 60 + 30 },
  NYSE: { open: US_OPEN_MINUTES, close: US_CLOSE_MINUTES },
  NASDAQ: { open: US_OPEN_MINUTES, close: US_CLOSE_MINUTES },
};

/* ══════════════════════════════════════════════════════════════════════════
 * Classification — the one function consumers should reach for
 * ══════════════════════════════════════════════════════════════════════════ */

export type NonTradingReason = "weekend" | "holiday";

/**
 * Whether a date is a trading day, and if not, why.
 *
 * `trading: false` with `reason: "holiday"` carries the name. `trading: false`
 * with `coverage: "missing"` is NOT a holiday claim — it means the exchange's
 * calendar for that year is unknown and the caller must not present the day as
 * a confirmed closure.
 */
export interface TradingDayStatus {
  date: string;
  exchange: ExchangeId;
  trading: boolean;
  reason: NonTradingReason | null;
  /** Name of the intervening holiday, when `reason` is "holiday". */
  holidayName: string | null;
  /** Name of a special session running on this date, when one is configured. */
  specialSessionName: string | null;
  coverage: CalendarCoverage;
  timeZone: string;
}

/**
 * Classifies a local calendar date on an exchange.
 *
 * Precedence, in order:
 *   1. A configured special session wins over everything — it is the only way a
 *      weekend or holiday can still hold a session.
 *   2. Weekend.
 *   3. Named holiday.
 *   4. Otherwise a trading day.
 *
 * Note the deliberate asymmetry: a weekend is knowable from the date alone, so
 * it is reported as a weekend even on an exchange-year whose coverage is
 * missing. A missing-coverage weekday is reported as trading, alongside
 * `coverage: "missing"`, so the caller can caveat it — this function never
 * fabricates a holiday it does not have data for.
 */
export const classifyTradingDay = (exchange: ExchangeId, date: string): TradingDayStatus => {
  const year = Number(date.slice(0, 4));
  const coverage = getCalendarCoverage(exchange, year);
  const special = getSpecialSession(exchange, date);
  const timeZone = EXCHANGE_CALENDARS[exchange].timeZone;

  const base = {
    date,
    exchange,
    holidayName: null as string | null,
    specialSessionName: special?.name ?? null,
    coverage,
    timeZone,
  };

  if (special) {
    return { ...base, trading: true, reason: null };
  }

  if (isWeekend(date)) {
    return { ...base, trading: false, reason: "weekend" };
  }

  const holidayName = getHolidayName(exchange, date);
  if (holidayName) {
    return { ...base, trading: false, reason: "holiday", holidayName };
  }

  return { ...base, trading: true, reason: null };
};

export const isTradingDay = (exchange: ExchangeId, date: string): boolean =>
  classifyTradingDay(exchange, date).trading;

/** Shifts a "YYYY-MM-DD" date by whole days in civil-calendar space. */
const shiftDays = (date: string, days: number): string => {
  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(
    shifted.getUTCDate(),
  ).padStart(2, "0")}`;
};

/**
 * Walks backwards from `date` (exclusive) to the previous date the exchange
 * actually held a session on, or null if none is found within `maxLookback`
 * days.
 *
 * The lookback exists so a long closure or a corrupted date can never spin.
 * Callers needing a previous-session baseline must handle the null case as
 * "baseline unavailable" — never as a zero baseline.
 */
export const previousTradingDay = (
  exchange: ExchangeId,
  date: string,
  maxLookback = 30,
): string | null => {
  let cursor = date;
  for (let step = 0; step < maxLookback; step++) {
    cursor = shiftDays(cursor, -1);
    if (isTradingDay(exchange, cursor)) return cursor;
  }
  return null;
};
