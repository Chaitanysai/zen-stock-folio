/**
 * Month grid geometry.
 *
 * The grid is Monday-first, which is the convention the Indian and US exchange
 * calendars in this app are already rendered against elsewhere. Weekday numbers
 * come from `calendarReturns.mondayIndexOf`, which derives them from a
 * timezone-free weekday calculation rather than from `new Date(...)`, so a grid
 * built here cannot drift by a day depending on where the browser runs.
 *
 * The builder emits one entry per slot in the displayed weeks. A slot is either
 * a real date (`date` set) or one of the leading/trailing blanks that pad the
 * first and last weeks to a whole number of weeks (`date: null`). Blank slots
 * are never given a state: they are not part of the month and must not be
 * rendered as a weekend, a holiday or an unavailable day.
 */

import { mondayIndexOf } from "./calendarReturns";
import { daysInMonth, dateInMonth } from "./monthMath";

/** A single position in the month grid. */
export interface GridSlot {
  /** `YYYY-MM-DD`, or null for a leading/trailing blank. */
  date: string | null;
  /** Monday-based column, 0 = Monday … 6 = Sunday. */
  column: number;
  /** Days since the 1st, so a caller can address a day without re-parsing. */
  dayOfMonth: number | null;
}

export interface MonthGrid {
  /** Whole weeks, each exactly seven slots, Monday first. */
  weeks: GridSlot[][];
  /** Every real date of the month, in order. */
  dates: string[];
}

/**
 * Builds the Monday-first grid for a calendar month.
 *
 * Always returns whole weeks: 4 for a 28-day February starting on a Monday, up
 * to 6 when a 31-day month starts on a Sunday.
 */
export const buildMonthGrid = (month: string): MonthGrid => {
  const total = daysInMonth(month);
  const dates = Array.from({ length: total }, (_, i) => dateInMonth(month, i + 1));

  const leadingBlanks = mondayIndexOf(dates[0]);
  const slots: GridSlot[] = [];

  for (let i = 0; i < leadingBlanks; i += 1) {
    slots.push({ date: null, column: i, dayOfMonth: null });
  }
  for (let day = 1; day <= total; day += 1) {
    const date = dateInMonth(month, day);
    slots.push({ date, column: mondayIndexOf(date), dayOfMonth: day });
  }
  // Pad the final week out to seven so the last row keeps its column widths.
  while (slots.length % 7 !== 0) {
    slots.push({ date: null, column: slots.length % 7, dayOfMonth: null });
  }

  const weeks: GridSlot[][] = [];
  for (let i = 0; i < slots.length; i += 7) {
    weeks.push(slots.slice(i, i + 7));
  }

  return { weeks, dates };
};

/** Weekday headings for a Monday-first grid. */
export const WEEKDAY_HEADINGS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/**
 * A weekday heading long enough for a screen reader, without abbreviating.
 *
 * `WEEKDAY_HEADINGS` is what sighted users read; several of the three-letter
 * forms are ambiguous out of context ("Thu"/"Tue" in some voices), so the
 * accessible name spells the day out.
 */
export const WEEKDAY_FULL_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;
