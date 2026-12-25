/**
 * Number and date formatting for the market calendar.
 *
 * Two rules govern everything here.
 *
 * **Grouping follows the index, not the viewer.** The NIFTY 50 and the BSE
 * SENSEX report in Indian grouping (23,43,567.89) and the S&P 500 and NASDAQ
 * Composite report in Western grouping (2,343,567.89). Using the browser's own
 * locale would render the same US close differently for a user in Mumbai and a
 * user in New York, so the locale is taken from the index's registry entry.
 *
 * **A missing value is never a zero.** Every formatter returns a dash for null
 * rather than `0` or `0.00%`, so a day without a result cannot be mistaken for a
 * flat session.
 */

import type { DayChange, MonthSummary } from "./calendarReturns";
import type { IndexDisplay } from "./indexRegistry";

/** Shown wherever a real value does not exist. */
export const NO_VALUE = "—";

const DASH = NO_VALUE;

/** Formats a price in the index's own grouping and currency. */
export const formatPrice = (value: number | null | undefined, display: IndexDisplay): string => {
  if (typeof value !== "number" || !Number.isFinite(value)) return DASH;
  return new Intl.NumberFormat(display.locale, {
    style: "currency",
    currency: display.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

/** Formats a points change with an explicit sign. */
export const formatPoints = (value: number | null | undefined, display: IndexDisplay): string => {
  if (typeof value !== "number" || !Number.isFinite(value)) return DASH;
  const magnitude = new Intl.NumberFormat(display.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
  return `${value < 0 ? "−" : "+"}${magnitude}`;
};

/** Formats a signed percentage. `null` is a dash, never `0.00%`. */
export const formatPercent = (value: number | null | undefined, places = 2): string => {
  if (typeof value !== "number" || !Number.isFinite(value)) return DASH;
  const magnitude = Math.abs(value).toFixed(places);
  // A negative sign must show, but a positive one is noise in a table cell.
  return value < 0 ? `−${magnitude}%` : `${magnitude}%`;
};

/** Same, but always carrying an explicit sign — used where direction is the point. */
export const formatSignedPercent = (value: number | null | undefined, places = 2): string => {
  if (typeof value !== "number" || !Number.isFinite(value)) return DASH;
  const magnitude = Math.abs(value).toFixed(places);
  return `${value < 0 ? "−" : "+"}${magnitude}%`;
};

/** Formats a count in the index's grouping. */
export const formatCount = (value: number, display: IndexDisplay): string =>
  new Intl.NumberFormat(display.locale, { maximumFractionDigits: 0 }).format(value);

/** `2026-11-04` → `4 November 2026`, without timezone drift. */
export const formatLongDate = (date: string | null | undefined, locale: string): string => {
  if (!date) return DASH;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return DASH;
  const [, year, month, day] = match;
  // Anchored at noon UTC so no timezone can push it into an adjacent day.
  const at = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12));
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(at);
};

/** `2026-11-04` → `Wed 4 Nov`, for compact cell and panel captions. */
export const formatShortDate = (date: string | null | undefined, locale: string): string => {
  if (!date) return DASH;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return DASH;
  const [, year, month, day] = match;
  const at = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12));
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(at);
};

/** `2026-11` → `November 2026`. */
export const formatMonth = (month: string, locale: string): string => {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;
  const [, year, mm] = match;
  const at = new Date(Date.UTC(Number(year), Number(mm) - 1, 1, 12));
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(at);
};

/** How a day's state reads in text, independent of its colour. */
export const stateLabel = (day: DayChange): string => {
  switch (day.state) {
    case "weekend":
      return "Weekend — market closed";
    case "holiday":
      return day.holidayName ? `Holiday — ${day.holidayName}` : "Holiday — market closed";
    case "unavailable":
      return "No result available";
    case "pending":
      return "Session still in progress";
    case "future":
      return "Not yet reached";
    case "unchanged":
      return "Unchanged";
    case "positive":
    case "negative":
      return formatSignedPercent(day.percent);
    default:
      return DASH;
  }
};

/**
 * The accessible name for one cell.
 *
 * Conveys the date, the state and the change in words, so the cell is fully
 * understandable with colour ignored — which is the point of having it.
 */
export const cellLabel = (day: DayChange, display: IndexDisplay): string => {
  const date = formatLongDate(day.date, display.locale);
  if (day.state === "weekend") return `${date}: weekend, market closed.`;
  if (day.state === "holiday") {
    return day.holidayName
      ? `${date}: holiday, ${day.holidayName}, market closed.`
      : `${date}: holiday, market closed.`;
  }
  if (day.state === "unavailable") return `${date}: no result available.`;
  if (day.state === "pending") return `${date}: session in progress, no result yet.`;
  if (day.state === "future") return `${date}: date not yet reached, no session.`;
  const close = formatPrice(day.close, display);
  if (day.state === "unchanged") return `${date}: unchanged, closed at ${close}.`;
  return `${date}: ${formatSignedPercent(day.percent)}, closed at ${close}.`;
};

/** The month summary's headline numbers, already formatted. */
export interface FormattedSummary {
  positive: string;
  negative: string;
  unchanged: string;
  unavailable: string;
  monthlyPercent: string;
  monthlyPoints: string;
  sumOfDaily: string;
  best: string;
  worst: string;
  baseline: string;
}

export const formatSummary = (summary: MonthSummary, display: IndexDisplay): FormattedSummary => {
  const session = (entry: MonthSummary["best"]): string =>
    entry ? `${formatSignedPercent(entry.percent)} · ${formatShortDate(entry.date, display.locale)}` : DASH;

  return {
    positive: formatCount(summary.positiveCount, display),
    negative: formatCount(summary.negativeCount, display),
    unchanged: formatCount(summary.unchangedCount, display),
    unavailable: formatCount(summary.unavailableCount, display),
    monthlyPercent: formatSignedPercent(summary.monthlyChangePercent),
    monthlyPoints: formatPoints(summary.monthlyChangePoints, display),
    sumOfDaily: formatSignedPercent(summary.sumOfDailyChanges),
    best: session(summary.best),
    worst: session(summary.worst),
    baseline: summary.baselineClose === null ? DASH : formatPrice(summary.baselineClose, display),
  };
};
