/**
 * NYSE / NASDAQ trading-holiday and early-close configuration.
 *
 * ──────────────────────────────────────────────────────────────────────────────
 * DATA LIMITATION — READ BEFORE TRUSTING THIS FILE
 * ──────────────────────────────────────────────────────────────────────────────
 * U.S. exchanges publish holiday calendars annually; there is no free, stable,
 * CORS-enabled API for them, so this file is hand-maintained configuration and
 * WILL go stale. Update it once a year from:
 *   NYSE:   https://www.nyse.com/trade/hours-calendars
 *   Nasdaq: https://www.nasdaq.com/market-activity/stock-market-holiday-schedule
 *
 * NYSE and NASDAQ observed the identical full-day and early-close schedule for
 * 2026 and 2027, so one calendar is shared. Early closes shorten the regular
 * session to 13:00 ET (after-hours until 17:00 ET). Dates are ET calendar dates.
 *
 * An uncovered year has coverage "missing": market status then refuses to
 * report the exchange open (fail closed) instead of guessing.
 */

import type { CalendarCoverage } from "./nseHolidays.ts";

export interface UsEarlyClose {
  name: string;
  /** Regular-session close in ET minutes since midnight (13:00 ET = 780). */
  closeMinutes: number;
}

interface UsHolidayYear {
  coverage: Exclude<CalendarCoverage, "missing">;
  /** ET date (YYYY-MM-DD) → holiday name. */
  holidays: Record<string, string>;
  /** ET date (YYYY-MM-DD) → early close that day. */
  earlyCloses: Record<string, UsEarlyClose>;
}

export const US_HOLIDAY_CALENDAR: Record<number, UsHolidayYear> = {
  2026: {
    coverage: "verified",
    holidays: {
      "2026-01-01": "New Year's Day",
      "2026-01-19": "Martin Luther King, Jr. Day",
      "2026-02-16": "Washington's Birthday",
      "2026-04-03": "Good Friday",
      "2026-05-25": "Memorial Day",
      "2026-06-19": "Juneteenth National Independence Day",
      "2026-07-03": "Independence Day (observed)",
      "2026-09-07": "Labor Day",
      "2026-11-26": "Thanksgiving Day",
      "2026-12-25": "Christmas Day",
    },
    earlyCloses: {
      "2026-11-27": { name: "Day after Thanksgiving", closeMinutes: 13 * 60 },
      "2026-12-24": { name: "Christmas Eve", closeMinutes: 13 * 60 },
    },
  },
  2027: {
    coverage: "verified",
    holidays: {
      "2027-01-01": "New Year's Day",
      "2027-01-18": "Martin Luther King, Jr. Day",
      "2027-02-15": "Washington's Birthday",
      "2027-03-26": "Good Friday",
      "2027-05-31": "Memorial Day",
      "2027-06-18": "Juneteenth National Independence Day (observed)",
      "2027-07-05": "Independence Day (observed)",
      "2027-09-06": "Labor Day",
      "2027-11-25": "Thanksgiving Day",
      "2027-12-24": "Christmas Day (observed)",
    },
    earlyCloses: {
      "2027-11-26": { name: "Day after Thanksgiving", closeMinutes: 13 * 60 },
    },
  },
};

/** Year → sorted full-day holiday ET dates (compatibility view for sessions.ts). */
export const US_MARKET_HOLIDAYS: Record<number, readonly string[]> = Object.fromEntries(
  Object.entries(US_HOLIDAY_CALENDAR).map(([year, entry]) => [Number(year), Object.keys(entry.holidays).sort()]),
);

export function getUsCalendarCoverage(year: number): CalendarCoverage {
  return US_HOLIDAY_CALENDAR[year]?.coverage ?? "missing";
}

/** Holiday name for an ET date, or null when the date is a regular trading day. */
export function getUsHolidayName(etDate: string): string | null {
  const year = Number(etDate.slice(0, 4));
  const holidays = US_HOLIDAY_CALENDAR[year]?.holidays;
  if (!holidays) return null;
  return holidays[etDate] ?? null;
}

/** Early close configured for an ET date, or null for a normal session/day. */
export function getUsEarlyClose(etDate: string): UsEarlyClose | null {
  const year = Number(etDate.slice(0, 4));
  const closes = US_HOLIDAY_CALENDAR[year]?.earlyCloses;
  if (!closes) return null;
  return closes[etDate] ?? null;
}
