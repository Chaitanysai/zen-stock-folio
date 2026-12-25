import { describe, expect, it } from "vitest";
import {
  classifyTradingDay,
  EXCHANGE_CALENDARS,
  getCalendarCoverage,
  getExchangeTimeZone,
  getHolidayMap,
  getHolidayName,
  getSpecialSession,
  isTradingDay,
  isWeekend,
  previousTradingDay,
  US_CALENDAR_START_YEAR,
  weekdayOf,
} from "./tradingCalendar";

/* ── the production NSE calendar is the single source of truth ───────────── */

describe("NSE calendar comes from the production nseHolidays data", () => {
  it("keeps every 2025 verified circular holiday", () => {
    expect(getCalendarCoverage("NSE", 2025)).toBe("verified");
    expect(getHolidayName("NSE", "2025-01-26")).toBeNull(); // not a 2025 NSE holiday
    expect(getHolidayName("NSE", "2025-02-26")).toBe("Mahashivratri");
    expect(getHolidayName("NSE", "2025-08-15")).toBe("Independence Day");
    expect(getHolidayName("NSE", "2025-12-25")).toBe("Christmas");
    expect(getHolidayName("NSE", "2025-10-21")).toBe("Diwali Laxmi Pujan");
  });

  it("includes the 2026 circular and January election amendment", () => {
    expect(getHolidayName("NSE", "2026-01-15")).toContain("Election");
    expect(getCalendarCoverage("NSE", 2026)).toBe("verified");
    expect(getHolidayName("NSE", "2026-01-26")).toBe("Republic Day");
    expect(getHolidayName("NSE", "2026-03-03")).toBe("Holi");
    expect(getHolidayName("NSE", "2026-11-10")).not.toBeNull();
    expect(getHolidayName("NSE", "2026-11-24")).not.toBeNull();
  });

  it("resolves NSE and BSE dates in Asia/Kolkata", () => {
    expect(getExchangeTimeZone("NSE")).toBe("Asia/Kolkata");
    expect(getExchangeTimeZone("BSE")).toBe("Asia/Kolkata");
  });
});

/* ── US calendar from the production usHolidays data ─────────────────────── */

describe("US calendar comes from the production usHolidays data", () => {
  it("includes 2026's fixed-date and floating holidays", () => {
    expect(weekdayOf("2026-01-19")).toBe(1);
    expect(getHolidayName("NYSE", "2026-01-19")).toBe("Martin Luther King, Jr. Day");
    expect(getHolidayName("NYSE", "2026-05-25")).toBe("Memorial Day");
    expect(getHolidayName("NYSE", "2026-09-07")).toBe("Labor Day");
    expect(getHolidayName("NYSE", "2026-11-26")).toBe("Thanksgiving Day");
    expect(getHolidayName("NASDAQ", "2026-11-26")).toBe("Thanksgiving Day");
  });

  it("observes a Saturday fixed holiday on the preceding Friday", () => {
    // 2026-07-04 is a Saturday → observed Friday 2026-07-03.
    expect(weekdayOf("2026-07-04")).toBe(6);
    expect(getHolidayName("NYSE", "2026-07-03")).toBe("Independence Day (observed)");
    expect(getHolidayName("NYSE", "2026-07-04")).toBeNull();
  });

  it("covers 2027 as a verified year, including observed shifts", () => {
    expect(getCalendarCoverage("NYSE", 2027)).toBe("verified");
    expect(getHolidayName("NYSE", "2027-05-31")).toBe("Memorial Day");
    // 2027-12-25 is a Saturday → observed Friday 2027-12-24.
    expect(weekdayOf("2027-12-25")).toBe(6);
    expect(getHolidayName("NYSE", "2027-12-24")).toBe("Christmas Day (observed)");
  });

  it("reports an uncovered year as missing rather than empty", () => {
    expect(getCalendarCoverage("NYSE", US_CALENDAR_START_YEAR - 1)).toBe("missing");
    expect(getCalendarCoverage("NYSE", 2019)).toBe("missing");
    expect(getHolidayMap("NYSE", 2019)).toEqual({});
  });

  it("does not list a half-day early close as a holiday", () => {
    // The Friday after Thanksgiving is an early close, not a closure.
    expect(weekdayOf("2026-11-27")).toBe(5);
    expect(getHolidayName("NYSE", "2026-11-27")).toBeNull();
  });

  it("gives NYSE and Nasdaq their own timezone", () => {
    expect(getExchangeTimeZone("NYSE")).toBe("America/New_York");
    expect(getExchangeTimeZone("NASDAQ")).toBe("America/New_York");
  });
});

/* ── trading / non-trading classification with reason ───────────────────── */

describe("trading-day classification carries its reason", () => {
  it("classifies a Saturday as a weekend", () => {
    const status = classifyTradingDay("NSE", "2026-10-17");
    expect(status.trading).toBe(false);
    expect(status.reason).toBe("weekend");
    expect(status.holidayName).toBeNull();
  });

  it("classifies a Sunday as a weekend", () => {
    const status = classifyTradingDay("NSE", "2026-10-18");
    expect(status.trading).toBe(false);
    expect(status.reason).toBe("weekend");
  });

  it("classifies a weekday holiday with its name", () => {
    // 2026-01-26 is a Monday and a configured NSE holiday.
    expect(weekdayOf("2026-01-26")).toBe(1);
    const status = classifyTradingDay("NSE", "2026-01-26");
    expect(status.trading).toBe(false);
    expect(status.reason).toBe("holiday");
    expect(status.holidayName).toBe("Republic Day");
  });

  it("classifies an ordinary weekday as trading", () => {
    const status = classifyTradingDay("NSE", "2026-10-13");
    expect(status.trading).toBe(true);
    expect(status.reason).toBeNull();
    expect(isTradingDay("NSE", "2026-10-13")).toBe(true);
  });

  it("never labels a missing-coverage weekday as a holiday", () => {
    // 2027 has no NSE entry at all: unknown, not closed.
    const status = classifyTradingDay("NSE", "2027-03-10");
    expect(status.coverage).toBe("missing");
    expect(status.reason).toBeNull();
    expect(status.holidayName).toBeNull();
    // A weekend is still knowable from the date alone, even without coverage.
    const weekend = classifyTradingDay("NSE", "2027-03-13");
    expect(weekend.reason).toBe("weekend");
    expect(weekend.coverage).toBe("missing");
  });

  it("knows weekends are weekends for every exchange", () => {
    expect(isWeekend("2026-10-17")).toBe(true);
    expect(isWeekend("2026-10-18")).toBe(true);
    expect(isWeekend("2026-10-19")).toBe(false);
  });
});

/* ── special sessions override the regular rules ────────────────────────── */

describe("special sessions override the regular rules", () => {
  it("treats the 2025 Muhurat session as a trading day despite being a holiday", () => {
    // 2025-10-21 is both a configured NSE holiday and a Muhurat session.
    expect(getHolidayName("NSE", "2025-10-21")).toBe("Diwali Laxmi Pujan");
    const status = classifyTradingDay("NSE", "2025-10-21");
    expect(status.trading).toBe(true);
    expect(status.reason).toBeNull();
    expect(status.specialSessionName).toBe("Muhurat Trading");
    expect(isTradingDay("NSE", "2025-10-21")).toBe(true);
  });

  it("treats the following date as a non-trading holiday", () => {
    const next = classifyTradingDay("NSE", "2025-10-22");
    expect(next.trading).toBe(false);
    expect(next.reason).toBe("holiday");
    expect(next.holidayName).toBe("Balipratipada");
    expect(next.specialSessionName).toBeNull();
  });

  it("exposes the special session bounds", () => {
    expect(getSpecialSession("NSE", "2025-10-21")).toEqual({
      name: "Muhurat Trading",
      openMinutes: 13 * 60 + 45,
      closeMinutes: 14 * 60 + 45,
    });
    expect(getSpecialSession("NSE", "2025-10-22")).toBeNull();
  });

  it("shares the Muhurat session with BSE", () => {
    expect(classifyTradingDay("BSE", "2025-10-21").trading).toBe(true);
    expect(classifyTradingDay("BSE", "2025-10-21").specialSessionName).toBe("Muhurat Trading");
  });
});

/* ── coverage signal ────────────────────────────────────────────────────── */

describe("coverage signal for caveats", () => {
  it("reports the verified 2025 NSE year as verified and 2026 as verified", () => {
    expect(getCalendarCoverage("NSE", 2025)).toBe("verified");
    expect(classifyTradingDay("NSE", "2025-03-10").coverage).toBe("verified");
    expect(getCalendarCoverage("NSE", 2026)).toBe("verified");
    expect(classifyTradingDay("NSE", "2026-03-10").coverage).toBe("verified");
  });

  it("reports a year absent from the calendar as missing, not as empty", () => {
    expect(getCalendarCoverage("NSE", 2031)).toBe("missing");
    expect(getCalendarCoverage("BSE", 2031)).toBe("missing");
    // Crucially, "missing" must not be readable as "no holidays this year".
    expect(getHolidayMap("NSE", 2031)).toEqual({});
    expect(getCalendarCoverage("NSE", 2031)).not.toBe("verified");
  });

  it("labels BSE provisional: it shares the NSE list but is not independently verified", () => {
    // The NSE list is verified against the circular; BSE has no circular of its
    // own in this codebase, so its shared copy must never read as verified.
    expect(getCalendarCoverage("BSE", 2025)).toBe("provisional");
    expect(getCalendarCoverage("BSE", 2026)).toBe("provisional");
    expect(getHolidayName("BSE", "2026-01-26")).toBe("Republic Day");
    expect(getHolidayMap("BSE", 2026)["2026-12-25"]).toBe("Christmas");
  });

  it("carries coverage through on every classification", () => {
    expect(classifyTradingDay("NSE", "2025-06-10").coverage).toBe("verified");
    expect(classifyTradingDay("NSE", "2026-06-10").coverage).toBe("verified");
    expect(classifyTradingDay("BSE", "2026-06-10").coverage).toBe("provisional");
    expect(classifyTradingDay("NYSE", "2026-06-10").coverage).toBe("verified");
    expect(classifyTradingDay("NYSE", "2019-06-10").coverage).toBe("missing");
  });
});

/* ── previous-trading-session lookup (used by the return layer) ─────────── */

describe("previousTradingDay", () => {
  it("steps over a weekend", () => {
    // Monday 2026-10-12 → Friday 2026-10-09.
    expect(weekdayOf("2026-10-12")).toBe(1);
    expect(previousTradingDay("NSE", "2026-10-12")).toBe("2026-10-09");
  });

  it("steps over a holiday", () => {
    // 2026-01-27 (Tue) → previous session is 2026-01-23 (Fri); 01-26 is a holiday.
    expect(previousTradingDay("NSE", "2026-01-27")).toBe("2026-01-23");
  });

  it("crosses a month and year boundary", () => {
    // 2026-01-01 (Thu) → 2025-12-31 (Wed). 2025-12-25 is Christmas.
    expect(previousTradingDay("NSE", "2026-01-01")).toBe("2025-12-31");
    // Crossing into a year with no NSE entry still resolves via weekends only.
    expect(previousTradingDay("NSE", "2027-03-01")).toBe("2027-02-26");
  });

  it("returns null rather than spinning when no session is in reach", () => {
    expect(previousTradingDay("NSE", "2026-10-12", 0)).toBeNull();
    expect(previousTradingDay("NSE", "2026-10-12", 2)).toBeNull();
  });

  it("resolves a US previous session over a US holiday", () => {
    // 2026-11-27 (Fri, early close) → 2026-11-25 (Wed); the 26th is Thanksgiving.
    expect(weekdayOf("2026-11-27")).toBe(5);
    expect(previousTradingDay("NYSE", "2026-11-27")).toBe("2026-11-25");
  });

  it("steps over a verified NSE holiday", () => {
    // 2025-04-15 (Tue) → 2025-04-11 (Fri); 2025-04-14 (Mon) is the verified
    // Dr. Baba Saheb Ambedkar Jayanti holiday and the 12th/13th a weekend.
    expect(previousTradingDay("NSE", "2025-04-15")).toBe("2025-04-11");
  });

  it("steps over the confirmed November holiday", () => {
    expect(previousTradingDay("NSE", "2026-11-11")).toBe("2026-11-09");
  });
});

/* ── registry shape ─────────────────────────────────────────────────────── */

describe("exchange registry", () => {
  it("registers exactly the four supported exchanges", () => {
    expect(Object.keys(EXCHANGE_CALENDARS).sort()).toEqual(["BSE", "NASDAQ", "NSE", "NYSE"]);
  });

  it("gives BSE its own entry rather than aliasing NSE's object", () => {
    expect(EXCHANGE_CALENDARS.BSE).not.toBe(EXCHANGE_CALENDARS.NSE);
    expect(EXCHANGE_CALENDARS.BSE.id).toBe("BSE");
  });
});
