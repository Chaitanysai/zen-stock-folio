/**
 * Exchange wall-clock resolution shared by the browser status indicator and the
 * Worker cache policy.
 *
 * Every exchange time is resolved with `Intl` in the exchange's IANA zone, never
 * with the host's local timezone. Converting an exchange wall-clock boundary
 * back to epoch uses the zone offset that is in effect at that boundary, so
 * U.S. session times follow EDT/EST automatically (09:30 ET is 13:30 UTC in
 * summer and 14:30 UTC in winter) while IST stays UTC+05:30 all year.
 */

export const IST_TIME_ZONE = "Asia/Kolkata";
export const ET_TIME_ZONE = "America/New_York";

/** U.S. regular session boundaries in America/New_York minutes since midnight. */
export const US_PRE_MARKET_START_MINUTES = 4 * 60; // 04:00 ET
export const US_OPEN_MINUTES = 9 * 60 + 30; // 09:30 ET
export const US_CLOSE_MINUTES = 16 * 60; // 16:00 ET
export const US_AFTER_HOURS_END_MINUTES = 20 * 60; // 20:00 ET
/** Early-close days shorten the regular session to 13:00 ET and after-hours to 17:00 ET. */
export const US_EARLY_CLOSE_MINUTES = 13 * 60; // 13:00 ET
export const US_EARLY_AFTER_HOURS_END_MINUTES = 17 * 60; // 17:00 ET

export interface ZonedParts {
  /** Calendar date in the zone, "YYYY-MM-DD". */
  date: string;
  /** Wall clock in the zone, "HH:mm". */
  time: string;
  /** Minutes since local midnight. */
  minutes: number;
  /** 0 = Sunday … 6 = Saturday in the zone. */
  weekday: number;
  year: number;
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      weekday: "short",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/** Resolves an instant into calendar/clock parts of `timeZone`. */
export function getZonedParts(now: Date, timeZone: string): ZonedParts {
  const parts = formatterFor(timeZone).formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  const year = Number(pick("year"));
  const month = pick("month");
  const day = pick("day");
  // `hourCycle: "h23"` keeps midnight at 00, but normalise defensively.
  const hour = Number(pick("hour")) % 24;
  const minute = Number(pick("minute"));

  return {
    date: `${year}-${month}-${day}`,
    time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    minutes: hour * 60 + minute,
    weekday: WEEKDAY_INDEX[pick("weekday")] ?? 0,
    year,
  };
}

/** UTC offset of `timeZone` at an instant, in milliseconds (negative west of UTC). */
function zoneOffsetMs(instantMs: number, timeZone: string): number {
  // Offsets are whole minutes; truncating keeps the arithmetic exact for minute boundaries.
  const truncated = Math.floor(instantMs / 60_000) * 60_000;
  const parts = getZonedParts(new Date(truncated), timeZone);
  const [year, month, day] = parts.date.split("-").map(Number);
  const wallAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0, 0) + parts.minutes * 60_000;
  return wallAsUtc - truncated;
}

/**
 * Converts an exchange-local wall-clock moment (`dateKey` + minutes since local
 * midnight) to epoch ms. Session boundaries sit far from 02:00 DST switches, so
 * iterating the offset converges in one or two passes; the third pass guards
 * the general case.
 */
export function zonedWallClockToEpoch(dateKey: string, minutes: number, timeZone: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  const naive = Date.UTC(year, month - 1, day, 0, 0, 0, 0) + minutes * 60_000;
  let guess = naive - zoneOffsetMs(naive, timeZone);
  guess = naive - zoneOffsetMs(guess, timeZone);
  guess = naive - zoneOffsetMs(guess, timeZone);
  return guess;
}

/** Adds calendar days to a "YYYY-MM-DD" key without involving timezones. */
export function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

/** 0 = Sunday … 6 = Saturday for a calendar date key. */
export function weekdayOf(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Formats minutes since midnight as "HH:mm". */
export function formatHhMm(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** "Thu 10 Dec" for a calendar date key. */
export function formatCalendarDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const weekday = weekdayOf(dateKey);
  return `${WEEKDAY_SHORT[weekday]} ${day} ${MONTH_SHORT[month - 1]}`;
}
