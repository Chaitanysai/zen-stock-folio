/**
 * Isomorphic session state for the two listing markets.
 *
 * The NSE side delegates to `marketStatus.ts`, which already owns the IST
 * holiday calendar and its "missing year means unknown" rule. The U.S. side
 * reads the shared NYSE/NASDAQ calendar in `usHolidays.ts`: holidays and early
 * closes are modelled, and an uncovered year is `unknown`, never `open` — the
 * safe direction, because claiming a session that is not running would make
 * settled closes look live.
 */

import { getMarketStatus } from "./marketStatus.ts";
import { getZonedParts } from "./exchangeTime.ts";
import { getUsCalendarCoverage, getUsEarlyClose, getUsHolidayName } from "./usHolidays.ts";
import type { Market } from "../market-data/types.ts";

export type SessionState = "open" | "closed" | "unknown";

export { ET_TIME_ZONE, US_OPEN_MINUTES, US_CLOSE_MINUTES } from "./exchangeTime.ts";
export { US_MARKET_HOLIDAYS } from "./usHolidays.ts";

export function usSessionState(date = new Date()): SessionState {
  const { date: dateKey, weekday, minutes } = getZonedParts(date, "America/New_York");
  if (getUsCalendarCoverage(Number(dateKey.slice(0, 4))) === "missing") return "unknown";
  if (weekday === 0 || weekday === 6 || getUsHolidayName(dateKey)) return "closed";
  const closeMinutes = getUsEarlyClose(dateKey)?.closeMinutes ?? 16 * 60;
  return minutes >= 9 * 60 + 30 && minutes < closeMinutes ? "open" : "closed";
}

export function isUsMarketOpen(date = new Date()): boolean {
  return usSessionState(date) === "open";
}

export function nseSessionState(date = new Date()): SessionState {
  const status = getMarketStatus(date);
  if (status.phase === "unknown" || status.holidayDataStale) return "unknown";
  return status.isOpen ? "open" : "closed";
}

/** Boolean form used by server cache policy; never claims open without a calendar. */
export function isNseMarketOpen(date = new Date()): boolean {
  return nseSessionState(date) === "open";
}

export function marketSessionState(market: Market, date = new Date()): SessionState {
  return market === "US" ? usSessionState(date) : nseSessionState(date);
}
