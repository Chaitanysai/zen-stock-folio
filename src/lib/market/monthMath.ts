/**
 * Calendar-month arithmetic for the market calendar, in plain `YYYY-MM` /
 * `YYYY-MM-DD` strings.
 *
 * Deliberately string-based and timezone-free: a calendar month is not an
 * instant, and `new Date("2026-11-01")` is parsed as UTC midnight while
 * `new Date(2026, 10, 1)` is local midnight — the two disagree west of
 * Greenwich. All month/day arithmetic here therefore uses `Date.UTC` for
 * *measurement* (how many days does February have?) and never for identifying
 * which day or month something is.
 */

/** `YYYY-MM` from a `YYYY-MM-DD` date. */
export const monthOf = (date: string): string => date.slice(0, 7);

/** `YYYY` from a `YYYY-MM-DD` date or a `YYYY-MM` month. */
export const yearOf = (month: string): number => Number(month.slice(0, 4));

export const monthIndex = (month: string): number => Number(month.slice(5, 7)) - 1;

/** Whether a string is well-formed `YYYY-MM` with a real month number. */
export const isCalendarMonth = (value: string): boolean =>
  /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

/** Number of days in a month: 28–31, leap years included. */
export const daysInMonth = (month: string): number =>
  new Date(Date.UTC(yearOf(month), monthIndex(month) + 1, 0)).getUTCDate();

/** `YYYY-MM-DD` for a day number in a month, zero-padded. */
export const dateInMonth = (month: string, day: number): string =>
  `${month}-${String(day).padStart(2, "0")}`;

/** Every calendar date in a month, ascending — weekends and holidays included. */
export const monthDates = (month: string): string[] => {
  const total = daysInMonth(month);
  const dates: string[] = [];
  for (let day = 1; day <= total; day++) dates.push(dateInMonth(month, day));
  return dates;
};

/** The month `offset` months from `month` (negative goes back). */
export const shiftMonth = (month: string, offset: number): string => {
  const total = yearOf(month) * 12 + monthIndex(month) + offset;
  const year = Math.floor(total / 12);
  const index = total - year * 12;
  return `${String(year).padStart(4, "0")}-${String(index + 1).padStart(2, "0")}`;
};

export const previousMonth = (month: string): string => shiftMonth(month, -1);
export const nextMonth = (month: string): string => shiftMonth(month, 1);

/** First and last calendar date of a month, inclusive. */
export const monthBounds = (month: string): { from: string; to: string } => ({
  from: dateInMonth(month, 1),
  to: dateInMonth(month, daysInMonth(month)),
});

/** Month formatted for display, e.g. `November 2026`. */
export const monthLabel = (month: string, locale = "en-US"): string => {
  // Noon UTC on the 1st: far enough from both midnights that no timezone can
  // shift the rendered month, whichever zone the formatter resolves in.
  const anchor = new Date(Date.UTC(yearOf(month), monthIndex(month), 1, 12));
  if (Number.isNaN(anchor.getTime())) return month;
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(anchor);
};

/** Whether `month` precedes `other` (both `YYYY-MM`, so lexicographic is fine). */
export const isBeforeMonth = (month: string, other: string): boolean => month < other;
export const isAfterMonth = (month: string, other: string): boolean => month > other;
