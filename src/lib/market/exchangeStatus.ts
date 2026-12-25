/**
 * Multi-exchange market status (NSE, NYSE, NASDAQ).
 *
 * Status is derived from the clock plus checked-in exchange calendars only —
 * never from a price API response. Every exchange wall clock is resolved with
 * `Intl` in that exchange's IANA zone, and every boundary is converted back to
 * epoch with the offset in effect on that date, so U.S. session times mapped to
 * IST follow EDT/EST automatically (09:30 ET = 19:00 IST in summer, 20:00 IST
 * in winter).
 *
 * Fail-closed rule: an exchange whose calendar does not cover the current year
 * reports `STATUS UNAVAILABLE` and is never open.
 */

import {
  type CalendarCoverage,
  getCalendarCoverage,
  getHolidayName,
  getSpecialSession,
  getSpecialSessionNote,
} from "./nseHolidays.ts";
import {
  type UsEarlyClose,
  getUsCalendarCoverage,
  getUsEarlyClose,
  getUsHolidayName,
} from "./usHolidays.ts";
import {
  ET_TIME_ZONE,
  IST_TIME_ZONE,
  US_AFTER_HOURS_END_MINUTES,
  US_CLOSE_MINUTES,
  US_EARLY_AFTER_HOURS_END_MINUTES,
  US_OPEN_MINUTES,
  US_PRE_MARKET_START_MINUTES,
  addDays,
  formatCalendarDate,
  formatHhMm,
  getZonedParts,
  type ZonedParts,
  weekdayOf,
  zonedWallClockToEpoch,
} from "./exchangeTime.ts";

export type ExchangeId = "NSE" | "NYSE" | "NASDAQ";
export const EXCHANGE_IDS: readonly ExchangeId[] = ["NSE", "NYSE", "NASDAQ"];

export type ExchangePhase =
  | "pre-market"
  | "open"
  | "after-hours"
  | "closed"
  | "weekend"
  | "holiday"
  | "unknown";

/** Tone bucket used by the UI for dots, labels and pills. */
export type ExchangeTone = "open" | "extended" | "closed" | "unavailable";

export interface ExchangeStatus {
  exchange: ExchangeId;
  name: string;
  timeZone: string;
  /** Short zone label shown next to local times: "IST" or "ET". */
  zoneLabel: string;
  /** Exchange-local wall clock, "HH:mm". */
  localTime: string;
  /** Exchange-local calendar date, "YYYY-MM-DD". */
  localDate: string;
  /** 0 = Sunday … 6 = Saturday in the exchange zone. */
  localWeekday: number;
  localMinutes: number;
  /** IST equivalent of the same instant. */
  istTime: string;
  istDate: string;
  istMinutes: number;
  phase: ExchangePhase;
  /** True only during the regular tradeable session, never in extended hours. */
  isOpen: boolean;
  tone: ExchangeTone;
  /** Short status badge: LIVE | OPEN | PRE-OPEN | PRE-MARKET | AFTER-HOURS | CLOSED | STATUS UNAVAILABLE. */
  label: string;
  description: string;
  /** Regular session in exchange-local minutes since midnight. */
  regularHours: { openMinutes: number; closeMinutes: number };
  /** e.g. "09:30–16:00 ET" (early-close day: "09:30–13:00 ET"). */
  regularHoursLabel: string;
  /** e.g. "Pre-market 04:00–09:30 ET · After-hours 16:00–20:00 ET". */
  extendedHoursLabel: string | null;
  /** Epoch ms of the next status boundary (for the shared scheduler). */
  nextChangeAt: number | null;
  /** Epoch ms of the next regular-session open strictly after now, when known. */
  nextOpenAt: number | null;
  /** Epoch ms of the running regular session's close while open. */
  nextCloseAt: number | null;
  /** IST "HH:mm" of `nextOpenAt`, derived from the epoch (DST-safe). */
  istOpenTime: string | null;
  /** "Today" | "Tomorrow" | "Mon 16 Nov" for `nextOpenAt` in IST. */
  istOpenDayLabel: string | null;
  /** IST "HH:mm" of `nextCloseAt` while open. */
  istCloseTime: string | null;
  holidayName: string | null;
  earlyClose: UsEarlyClose | null;
  specialSessionName: string | null;
  specialSessionNote: string | null;
  calendarCoverage: CalendarCoverage;
  holidayDataStale: boolean;
  calendarYear: number;
}

export interface ExchangeStatuses {
  NSE: ExchangeStatus;
  NYSE: ExchangeStatus;
  NASDAQ: ExchangeStatus;
}

const MINUTES_IN_DAY = 24 * 60;
const NSE_PRE_OPEN_MINUTES = 9 * 60;
const NSE_OPEN_MINUTES = 9 * 60 + 15;
const NSE_CLOSE_MINUTES = 15 * 60 + 30;
const NEXT_OPEN_SCAN_DAYS = 14;

const EXCHANGE_NAMES: Record<ExchangeId, string> = {
  NSE: "National Stock Exchange of India",
  NYSE: "New York Stock Exchange",
  NASDAQ: "NASDAQ",
};

function toneFor(phase: ExchangePhase): ExchangeTone {
  if (phase === "open") return "open";
  if (phase === "pre-market" || phase === "after-hours") return "extended";
  if (phase === "unknown") return "unavailable";
  return "closed";
}

/** Tone for the combined U.S. toolbar segment (NYSE and NASDAQ share one calendar). */
export function usToneFor(statuses: ExchangeStatuses): ExchangeTone {
  return toneFor(statuses.NYSE.phase);
}

function istProjection(epochMs: number): { time: string; date: string } {
  const parts = getZonedParts(new Date(epochMs), IST_TIME_ZONE);
  return { time: parts.time, date: parts.date };
}

function istDayLabel(targetIstDate: string, nowIstDate: string): string {
  if (targetIstDate === nowIstDate) return "Today";
  if (targetIstDate === addDays(nowIstDate, 1)) return "Tomorrow";
  return formatCalendarDate(targetIstDate);
}

interface NextOpen {
  at: number | null;
  specialName: string | null;
}

function nextNseOpen(nowMs: number, istDate: string, istMinutes: number): NextOpen {
  for (let offset = 0; offset < NEXT_OPEN_SCAN_DAYS; offset++) {
    const dateKey = addDays(istDate, offset);
    const year = Number(dateKey.slice(0, 4));
    const coverage = getCalendarCoverage(year);
    const special = getSpecialSession(dateKey);
    if (special) {
      const at = zonedWallClockToEpoch(dateKey, special.openMinutes, IST_TIME_ZONE);
      if (at > nowMs && (offset > 0 || istMinutes < special.openMinutes)) {
        return { at, specialName: special.name };
      }
      if (offset === 0 && istMinutes >= special.openMinutes && istMinutes < special.closeMinutes) {
        // Running special session: the next open is the next configured one.
        continue;
      }
    }
    if (coverage === "missing") continue;
    const weekday = weekdayOf(dateKey);
    if (weekday === 0 || weekday === 6) continue;
    if (getHolidayName(dateKey)) continue;
    const at = zonedWallClockToEpoch(dateKey, NSE_OPEN_MINUTES, IST_TIME_ZONE);
    if (at > nowMs) return { at, specialName: null };
  }
  return { at: null, specialName: null };
}

function nextUsOpen(nowMs: number, etDate: string, etMinutes: number): { at: number | null } {
  for (let offset = 0; offset < NEXT_OPEN_SCAN_DAYS; offset++) {
    const dateKey = addDays(etDate, offset);
    const year = Number(dateKey.slice(0, 4));
    if (getUsCalendarCoverage(year) === "missing") return { at: null };
    const weekday = weekdayOf(dateKey);
    if (weekday === 0 || weekday === 6) continue;
    if (getUsHolidayName(dateKey)) continue;
    const at = zonedWallClockToEpoch(dateKey, US_OPEN_MINUTES, ET_TIME_ZONE);
    if (at > nowMs && (offset > 0 || etMinutes < US_OPEN_MINUTES)) return { at };
  }
  return { at: null };
}

function withIstProjections(base: ExchangeStatus, nowIstDate: string): ExchangeStatus {
  const nextOpen = base.nextOpenAt != null ? istProjection(base.nextOpenAt) : null;
  const nextClose = base.nextCloseAt != null ? istProjection(base.nextCloseAt) : null;
  return {
    ...base,
    tone: toneFor(base.phase),
    istOpenTime: nextOpen?.time ?? null,
    istOpenDayLabel: nextOpen ? istDayLabel(nextOpen.date, nowIstDate) : null,
    istCloseTime: nextClose?.time ?? null,
  };
}

function evaluateNse(now: Date): ExchangeStatus {
  const ist = getZonedParts(now, IST_TIME_ZONE);
  const nowMs = now.getTime();
  const year = Number(ist.date.slice(0, 4));
  const coverage = getCalendarCoverage(year);
  const nextMidnight = zonedWallClockToEpoch(ist.date, MINUTES_IN_DAY, IST_TIME_ZONE);
  const special = getSpecialSession(ist.date);
  const specialNote = getSpecialSessionNote(ist.date);
  const holidayName = getHolidayName(ist.date);
  const next = nextNseOpen(nowMs, ist.date, ist.minutes);

  const base: ExchangeStatus = {
    exchange: "NSE",
    name: EXCHANGE_NAMES.NSE,
    timeZone: IST_TIME_ZONE,
    zoneLabel: "IST",
    localTime: ist.time,
    localDate: ist.date,
    localWeekday: ist.weekday,
    localMinutes: ist.minutes,
    istTime: ist.time,
    istDate: ist.date,
    istMinutes: ist.minutes,
    phase: "closed",
    isOpen: false,
    tone: "closed",
    label: "MARKET CLOSED",
    description: "",
    regularHours: { openMinutes: NSE_OPEN_MINUTES, closeMinutes: NSE_CLOSE_MINUTES },
    regularHoursLabel: "09:15–15:30 IST",
    extendedHoursLabel: "Pre-open 09:00–09:15 IST",
    nextChangeAt: nextMidnight,
    nextOpenAt: next.at,
    nextCloseAt: null,
    istOpenTime: null,
    istOpenDayLabel: null,
    istCloseTime: null,
    holidayName: null,
    earlyClose: null,
    specialSessionName: special?.name ?? null,
    specialSessionNote: specialNote,
    calendarCoverage: coverage,
    holidayDataStale: coverage === "missing",
    calendarYear: year,
  };

  // Fail closed: without a calendar for this year we cannot tell a holiday from
  // a trading day, so we never claim the exchange is live.
  if (coverage === "missing" && !special) {
    return withIstProjections({
      ...base,
      phase: "unknown",
      label: "STATUS UNAVAILABLE",
      description: `No NSE holiday calendar configured for ${year}; market status cannot be confirmed.`,
      nextOpenAt: null,
    }, ist.date);
  }

  // Explicitly configured special session overrides weekend/holiday rules.
  if (special) {
    const specialHolidayName = holidayName;
    if (ist.minutes < special.openMinutes) {
      const openAt = zonedWallClockToEpoch(ist.date, special.openMinutes, IST_TIME_ZONE);
      return withIstProjections({
        ...base,
        phase: "closed",
        label: "MARKET CLOSED",
        description: `${special.name} opens later today.`,
        holidayName: specialHolidayName,
        nextChangeAt: openAt,
        nextOpenAt: openAt,
      }, ist.date);
    }
    if (ist.minutes < special.closeMinutes) {
      const closeAt = zonedWallClockToEpoch(ist.date, special.closeMinutes, IST_TIME_ZONE);
      return withIstProjections({
        ...base,
        phase: "open",
        isOpen: true,
        label: "LIVE",
        description: `${special.name} is in progress.`,
        holidayName: specialHolidayName,
        nextChangeAt: closeAt,
        nextCloseAt: closeAt,
      }, ist.date);
    }
    return withIstProjections({
      ...base,
      phase: "closed",
      label: "MARKET CLOSED",
      description: `${special.name} has ended.`,
      holidayName: specialHolidayName,
    }, ist.date);
  }

  if (ist.weekday === 0 || ist.weekday === 6) {
    return withIstProjections({
      ...base,
      phase: "weekend",
      label: "MARKET CLOSED",
      description: specialNote
        ? `Weekend — NSE equity trading is closed. ${specialNote}`
        : "Weekend — NSE equity trading is closed.",
    }, ist.date);
  }

  if (holidayName) {
    return withIstProjections({
      ...base,
      phase: "holiday",
      label: "MARKET CLOSED",
      description: `NSE trading holiday — ${holidayName}.`,
      holidayName,
    }, ist.date);
  }

  if (ist.minutes < NSE_PRE_OPEN_MINUTES) {
    return withIstProjections({
      ...base,
      label: "MARKET CLOSED",
      description: `Pre-open session starts at 09:00 IST. ${describeNextOpen(next.at, ist.date)}`.trimEnd(),
      nextChangeAt: zonedWallClockToEpoch(ist.date, NSE_PRE_OPEN_MINUTES, IST_TIME_ZONE),
    }, ist.date);
  }

  if (ist.minutes < NSE_OPEN_MINUTES) {
    return withIstProjections({
      ...base,
      phase: "pre-market",
      label: "PRE-OPEN",
      description: "Pre-open call auction — regular trading starts at 09:15 IST.",
      nextChangeAt: zonedWallClockToEpoch(ist.date, NSE_OPEN_MINUTES, IST_TIME_ZONE),
    }, ist.date);
  }

  if (ist.minutes < NSE_CLOSE_MINUTES) {
    const closeAt = zonedWallClockToEpoch(ist.date, NSE_CLOSE_MINUTES, IST_TIME_ZONE);
    return withIstProjections({
      ...base,
      phase: "open",
      isOpen: true,
      label: "LIVE",
      description: "Regular NSE equity session (09:15–15:30 IST).",
      nextChangeAt: closeAt,
      nextCloseAt: closeAt,
    }, ist.date);
  }

  return withIstProjections({
    ...base,
    label: "MARKET CLOSED",
    description: `Regular session closed at 15:30 IST. ${describeNextOpen(next.at, ist.date)}`.trimEnd(),
  }, ist.date);
}

function describeNextOpen(at: number | null, nowIstDate: string): string {
  if (at == null) return "";
  const p = istProjection(at);
  return `Next open ${istDayLabel(p.date, nowIstDate)} at ${p.time} IST.`;
}

function evaluateUs(exchange: "NYSE" | "NASDAQ", now: Date, ist: ZonedParts): ExchangeStatus {
  const et = getZonedParts(now, ET_TIME_ZONE);
  const nowIstDate = ist.date;
  const nowMs = now.getTime();
  const year = Number(et.date.slice(0, 4));
  const coverage = getUsCalendarCoverage(year);
  const nextMidnight = zonedWallClockToEpoch(et.date, MINUTES_IN_DAY, ET_TIME_ZONE);
  const earlyClose = getUsEarlyClose(et.date);
  const closeMinutes = earlyClose?.closeMinutes ?? US_CLOSE_MINUTES;
  const afterHoursEnd = earlyClose ? US_EARLY_AFTER_HOURS_END_MINUTES : US_AFTER_HOURS_END_MINUTES;
  const next = nextUsOpen(nowMs, et.date, et.minutes);

  const base: ExchangeStatus = {
    exchange,
    name: EXCHANGE_NAMES[exchange],
    timeZone: ET_TIME_ZONE,
    zoneLabel: "ET",
    localTime: et.time,
    localDate: et.date,
    localWeekday: et.weekday,
    localMinutes: et.minutes,
    istTime: ist.time,
    istDate: ist.date,
    istMinutes: ist.minutes,
    phase: "closed",
    isOpen: false,
    tone: "closed",
    label: "CLOSED",
    description: "",
    regularHours: { openMinutes: US_OPEN_MINUTES, closeMinutes },
    regularHoursLabel: earlyClose
      ? `09:30–${formatHhMm(closeMinutes)} ET`
      : "09:30–16:00 ET",
    extendedHoursLabel: earlyClose
      ? `Pre-market 04:00–09:30 ET · After-hours 13:00–${formatHhMm(afterHoursEnd)} ET`
      : "Pre-market 04:00–09:30 ET · After-hours 16:00–20:00 ET",
    nextChangeAt: nextMidnight,
    nextOpenAt: next.at,
    nextCloseAt: null,
    istOpenTime: null,
    istOpenDayLabel: null,
    istCloseTime: null,
    holidayName: null,
    earlyClose,
    specialSessionName: null,
    specialSessionNote: null,
    calendarCoverage: coverage,
    holidayDataStale: coverage === "missing",
    calendarYear: year,
  };

  if (coverage === "missing") {
    return withIstProjections({
      ...base,
      phase: "unknown",
      label: "STATUS UNAVAILABLE",
      description: `No ${exchange} holiday calendar configured for ${year}; market status cannot be confirmed.`,
      nextOpenAt: null,
      extendedHoursLabel: null,
    }, nowIstDate);
  }

  if (et.weekday === 0 || et.weekday === 6) {
    return withIstProjections({
      ...base,
      phase: "weekend",
      label: "CLOSED",
      description: `Weekend — ${exchange} regular trading is closed.`,
    }, nowIstDate);
  }

  const holidayName = getUsHolidayName(et.date);
  if (holidayName) {
    return withIstProjections({
      ...base,
      phase: "holiday",
      label: "CLOSED",
      description: `${exchange} trading holiday — ${holidayName}.`,
      holidayName,
    }, nowIstDate);
  }

  if (et.minutes < US_PRE_MARKET_START_MINUTES) {
    const preStart = zonedWallClockToEpoch(et.date, US_PRE_MARKET_START_MINUTES, ET_TIME_ZONE);
    return withIstProjections({
      ...base,
      label: "CLOSED",
      description: `Pre-market starts at 04:00 ET (04:00 = ${istProjection(preStart).time} IST).`,
      nextChangeAt: preStart,
    }, nowIstDate);
  }

  if (et.minutes < US_OPEN_MINUTES) {
    return withIstProjections({
      ...base,
      phase: "pre-market",
      label: "PRE-MARKET",
      description: `${exchange} pre-market session — extended hours only, not the regular session.`,
      nextChangeAt: zonedWallClockToEpoch(et.date, US_OPEN_MINUTES, ET_TIME_ZONE),
    }, nowIstDate);
  }

  if (et.minutes < closeMinutes) {
    const closeAt = zonedWallClockToEpoch(et.date, closeMinutes, ET_TIME_ZONE);
    return withIstProjections({
      ...base,
      phase: "open",
      isOpen: true,
      label: "OPEN",
      description: earlyClose
        ? `Regular ${exchange} session — early close at ${formatHhMm(closeMinutes)} ET (${earlyClose.name}).`
        : `Regular ${exchange} session (09:30–16:00 ET).`,
      nextChangeAt: closeAt,
      nextCloseAt: closeAt,
    }, nowIstDate);
  }

  if (et.minutes < afterHoursEnd) {
    return withIstProjections({
      ...base,
      phase: "after-hours",
      label: "AFTER-HOURS",
      description: earlyClose
        ? `After-hours only — regular session closed early at ${formatHhMm(closeMinutes)} ET (${earlyClose.name}).`
        : "After-hours session — extended hours only, not the regular session.",
      nextChangeAt: zonedWallClockToEpoch(et.date, afterHoursEnd, ET_TIME_ZONE),
    }, nowIstDate);
  }

  return withIstProjections({
    ...base,
    label: "CLOSED",
    description: `${exchange} regular session closed at ${formatHhMm(closeMinutes)} ET.${next.at != null ? ` ${describeNextOpen(next.at, nowIstDate)}` : ""}`,
  }, nowIstDate);
}

/** Computes status for one exchange. Pure and deterministic for a given instant. */
export function getExchangeStatus(exchange: ExchangeId, now: Date = new Date()): ExchangeStatus {
  if (exchange === "NSE") return evaluateNse(now);
  return evaluateUs(exchange, now, getZonedParts(now, IST_TIME_ZONE));
}

/** NSE, NYSE and NASDAQ statuses for the same instant, sharing one IST projection. */
export function getAllExchangeStatuses(now: Date = new Date()): ExchangeStatuses {
  const istNow = getZonedParts(now, IST_TIME_ZONE);
  return {
    NSE: evaluateNse(now),
    NYSE: evaluateUs("NYSE", now, istNow),
    NASDAQ: evaluateUs("NASDAQ", now, istNow),
  };
}

/** Compact status summary used for the trigger's accessible name. */
export function summarizeExchangeStatuses(statuses: ExchangeStatuses): string {
  const { NSE: nse, NYSE: nyse, NASDAQ: nasdaq } = statuses;
  return `NSE ${nse.label}, NYSE ${nyse.label}, NASDAQ ${nasdaq.label}`;
}

const SHORT_LABELS: Record<string, string> = {
  LIVE: "LIVE",
  OPEN: "OPEN",
  "PRE-OPEN": "PRE",
  "PRE-MARKET": "PRE",
  "AFTER-HOURS": "AFTER",
  "MARKET CLOSED": "CLOSED",
  CLOSED: "CLOSED",
  "STATUS UNAVAILABLE": "N/A",
};

/** Abbreviated status label for narrow toolbar triggers. */
export function shortExchangeLabel(label: string): string {
  return SHORT_LABELS[label] ?? label;
}

/** Longer tooltip text for the trigger; also exposes each market's reason. */
export function describeExchangeStatuses(statuses: ExchangeStatuses): string {
  const { NSE: nse, NYSE: nyse, NASDAQ: nasdaq } = statuses;
  const us = nyse.label === nasdaq.label
    ? `NYSE and NASDAQ ${nyse.label}: ${nyse.description}`
    : `NYSE ${nyse.label}: ${nyse.description} · NASDAQ ${nasdaq.label}: ${nasdaq.description}`;
  return `NSE: ${nse.description} · ${us}`;
}

/** Formats a duration in ms as a short countdown ("2h 14m", "14m 05s", "45s"). */
export function formatCountdown(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0s";
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  if (minutes > 0) return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  return `${seconds}s`;
}
