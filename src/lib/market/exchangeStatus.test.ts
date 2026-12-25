import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  getAllExchangeStatuses,
  getExchangeStatus,
  summarizeExchangeStatuses,
} from "./exchangeStatus";
import { zonedWallClockToEpoch } from "./exchangeTime";
import { getMarketStatus } from "./marketStatus";

const at = (iso: string) => new Date(iso);

/**
 * All instants are explicit UTC so the assertions hold in any host timezone.
 * Reference dates:
 *  - 2026-03-08: U.S. DST starts (EDT, UTC-4) → 09:30 ET = 13:30Z = 19:00 IST.
 *  - 2026-11-01: U.S. DST ends (EST, UTC-5)   → 09:30 ET = 14:30Z = 20:00 IST.
 *  - 2026-11-26: Thanksgiving (U.S. holiday).
 *  - 2026-11-27: day after Thanksgiving (early close 13:00 ET).
 *  - 2026-12-10: regular Thursday.
 *  - 2026-01-26: NSE Republic Day holiday (Monday).
 */
describe("US exchange phases across a regular session (EST)", () => {
  // Thursday 2026-12-10, EST: 09:30 ET = 14:30Z, 16:00 ET = 21:00Z.
  it("is CLOSED before pre-market opens at 04:00 ET", () => {
    const s = getExchangeStatus("NYSE", at("2026-12-10T08:30:00Z")); // 03:30 ET
    expect(s.phase).toBe("closed");
    expect(s.isOpen).toBe(false);
    expect(s.label).toBe("CLOSED");
    expect(s.nextChangeAt).toBe(at("2026-12-10T09:00:00Z").getTime()); // 04:00 ET
    expect(s.nextOpenAt).toBe(at("2026-12-10T14:30:00Z").getTime());
  });

  it("is PRE-MARKET between 04:00 and 09:30 ET and is not regular open", () => {
    const s = getExchangeStatus("NYSE", at("2026-12-10T10:00:00Z")); // 05:00 ET
    expect(s.phase).toBe("pre-market");
    expect(s.isOpen).toBe(false);
    expect(s.label).toBe("PRE-MARKET");
    expect(s.tone).toBe("extended");
    expect(s.nextChangeAt).toBe(at("2026-12-10T14:30:00Z").getTime());
  });

  it("opens at exactly 09:30 ET and stays open until 16:00 ET", () => {
    const open = getExchangeStatus("NYSE", at("2026-12-10T14:30:00Z"));
    expect(open.phase).toBe("open");
    expect(open.isOpen).toBe(true);
    expect(open.label).toBe("OPEN");
    expect(open.nextChangeAt).toBe(at("2026-12-10T21:00:00Z").getTime());
    expect(open.nextCloseAt).toBe(at("2026-12-10T21:00:00Z").getTime());
    expect(open.istCloseTime).toBe("02:30"); // 21:00Z = 02:30 IST next day
    expect(getExchangeStatus("NYSE", at("2026-12-10T20:59:00Z")).isOpen).toBe(true);
  });

  it("moves to AFTER-HOURS at 16:00 ET and to CLOSED at 20:00 ET", () => {
    const after = getExchangeStatus("NASDAQ", at("2026-12-10T21:00:00Z")); // 16:00 ET
    expect(after.phase).toBe("after-hours");
    expect(after.isOpen).toBe(false);
    expect(after.label).toBe("AFTER-HOURS");
    expect(after.tone).toBe("extended");
    expect(after.nextChangeAt).toBe(at("2026-12-11T01:00:00Z").getTime()); // 20:00 ET
    const closed = getExchangeStatus("NASDAQ", at("2026-12-11T01:00:00Z"));
    expect(closed.phase).toBe("closed");
    expect(closed.isOpen).toBe(false);
    expect(closed.label).toBe("CLOSED");
  });

  it("describes the regular and extended hours in ET", () => {
    const s = getExchangeStatus("NYSE", at("2026-12-10T14:30:00Z"));
    expect(s.name).toBe("New York Stock Exchange");
    expect(s.timeZone).toBe("America/New_York");
    expect(s.zoneLabel).toBe("ET");
    expect(s.regularHoursLabel).toBe("09:30–16:00 ET");
    expect(s.extendedHoursLabel).toContain("Pre-market 04:00–09:30 ET");
    expect(s.extendedHoursLabel).toContain("After-hours 16:00–20:00 ET");
    expect(getExchangeStatus("NASDAQ", at("2026-12-10T14:30:00Z")).name).toBe("NASDAQ");
  });
});

describe("US daylight saving vs standard time in IST", () => {
  it("EDT (summer): 09:30 ET is 13:30 UTC and 19:00 IST", () => {
    expect(zonedWallClockToEpoch("2026-03-09", 9 * 60 + 30, "America/New_York")).toBe(at("2026-03-09T13:30:00Z").getTime());
    const before = getExchangeStatus("NYSE", at("2026-03-09T13:29:00Z"));
    expect(before.phase).toBe("pre-market");
    expect(before.istTime).toBe("18:59");
    expect(before.nextOpenAt).toBe(at("2026-03-09T13:30:00Z").getTime());
    expect(before.istOpenTime).toBe("19:00");
    expect(before.istOpenDayLabel).toBe("Today");
    const open = getExchangeStatus("NYSE", at("2026-03-09T13:30:00Z"));
    expect(open.isOpen).toBe(true);
    expect(open.localTime).toBe("09:30");
    expect(open.istTime).toBe("19:00");
  });

  it("EST (winter): 09:30 ET is 14:30 UTC and 20:00 IST", () => {
    expect(zonedWallClockToEpoch("2026-11-02", 9 * 60 + 30, "America/New_York")).toBe(at("2026-11-02T14:30:00Z").getTime());
    const before = getExchangeStatus("NYSE", at("2026-11-02T13:00:00Z")); // 08:00 EST
    expect(before.phase).toBe("pre-market");
    expect(before.istTime).toBe("18:30");
    expect(before.istOpenTime).toBe("20:00");
    expect(getExchangeStatus("NYSE", at("2026-11-02T14:30:00Z")).isOpen).toBe(true);
  });

  it("next open across the DST end uses the EST offset (Mon 09:30 EST = 14:30Z = 20:00 IST)", () => {
    const friday = getExchangeStatus("NYSE", at("2026-10-30T20:00:00Z")); // Fri 16:00 EDT
    expect(friday.phase).toBe("after-hours");
    expect(friday.nextOpenAt).toBe(at("2026-11-02T14:30:00Z").getTime());
    expect(friday.istOpenTime).toBe("20:00");
    expect(friday.istOpenDayLabel).toBe("Mon 2 Nov");
    // A weekend check also resolves the Monday open through EST.
    const saturday = getExchangeStatus("NYSE", at("2026-10-31T15:00:00Z"));
    expect(saturday.phase).toBe("weekend");
    expect(saturday.nextOpenAt).toBe(at("2026-11-02T14:30:00Z").getTime());
    expect(saturday.istOpenTime).toBe("20:00");
  });

  it("keeps IST at 19:00 on a summer open and 20:00 on a winter open", () => {
    const summer = getAllExchangeStatuses(at("2026-07-15T12:00:00Z")); // 08:00 EDT
    expect(summer.NYSE.phase).toBe("pre-market");
    expect(summer.NYSE.istOpenTime).toBe("19:00");
    expect(summer.NASDAQ.istOpenTime).toBe("19:00");
    const winter = getAllExchangeStatuses(at("2026-12-10T06:00:00Z")); // 01:00 EST
    expect(winter.NYSE.istOpenTime).toBe("20:00");
    expect(winter.NASDAQ.istOpenTime).toBe("20:00");
  });
});

describe("weekends and holidays", () => {
  it("closes both U.S. exchanges on weekends", () => {
    for (const exchange of ["NYSE", "NASDAQ"] as const) {
      const s = getExchangeStatus(exchange, at("2026-12-12T16:00:00Z")); // Sat 11:00 ET
      expect(s.phase).toBe("weekend");
      expect(s.isOpen).toBe(false);
      expect(s.label).toBe("CLOSED");
    }
  });

  it("closes U.S. exchanges on Thanksgiving and names the holiday", () => {
    const s = getExchangeStatus("NYSE", at("2026-11-26T15:00:00Z")); // 10:00 ET
    expect(s.phase).toBe("holiday");
    expect(s.isOpen).toBe(false);
    expect(s.holidayName).toBe("Thanksgiving Day");
    expect(s.description).toContain("Thanksgiving Day");
    // The following day still opens (half day).
    expect(getExchangeStatus("NYSE", at("2026-11-27T15:00:00Z")).phase).toBe("open");
  });

  it("closes NSE on Republic Day while NYSE is unaffected", () => {
    const all = getAllExchangeStatuses(at("2026-01-26T06:00:00Z")); // Mon 11:30 IST, 01:00 ET Mon (before pre-market)
    expect(all.NSE.phase).toBe("holiday");
    expect(all.NSE.isOpen).toBe(false);
    expect(all.NSE.holidayName).toBe("Republic Day");
    expect(all.NYSE.phase).toBe("closed");
    expect(all.NYSE.isOpen).toBe(false);
    // 2026-01-26 has no U.S. holiday configured: the next open is still today 09:30 ET.
    expect(all.NYSE.nextOpenAt).toBe(at("2026-01-26T14:30:00Z").getTime());
  });

  it("closes NSE on the verified 2026 lunar holidays", () => {
    // 2026-03-03 Holi (Tuesday) 11:30 IST
    const holi = getExchangeStatus("NSE", at("2026-03-03T06:00:00Z"));
    expect(holi.phase).toBe("holiday");
    expect(holi.holidayName).toBe("Holi");
    expect(holi.calendarCoverage).toBe("verified");
    // 2026-11-10 Diwali-Balipratipada (Tuesday)
    expect(getExchangeStatus("NSE", at("2026-11-10T06:00:00Z")).phase).toBe("holiday");
  });

  it("notes the announced but untimed 2026 Muhurat session without opening a session", () => {
    const s = getExchangeStatus("NSE", at("2026-11-08T06:00:00Z")); // Sunday 11:30 IST
    expect(s.phase).toBe("weekend");
    expect(s.isOpen).toBe(false);
    expect(s.specialSessionName).toBeNull();
    expect(s.specialSessionNote).toContain("Muhurat Trading");
  });
});

describe("U.S. early closes", () => {
  // 2026-11-27: 13:00 ET = 18:00Z.
  it("ends the regular session at 13:00 ET and flags the early close", () => {
    const open = getExchangeStatus("NYSE", at("2026-11-27T17:59:00Z"));
    expect(open.phase).toBe("open");
    expect(open.isOpen).toBe(true);
    expect(open.regularHoursLabel).toBe("09:30–13:00 ET");
    expect(open.regularHours.closeMinutes).toBe(13 * 60);
    expect(open.earlyClose?.name).toBe("Day after Thanksgiving");
    expect(open.nextCloseAt).toBe(at("2026-11-27T18:00:00Z").getTime());

    const after = getExchangeStatus("NYSE", at("2026-11-27T18:00:00Z"));
    expect(after.phase).toBe("after-hours");
    expect(after.isOpen).toBe(false);
    expect(after.label).toBe("AFTER-HOURS");
    expect(after.earlyClose?.closeMinutes).toBe(13 * 60);
    expect(after.description).toContain("early");
    expect(after.nextChangeAt).toBe(at("2026-11-27T22:00:00Z").getTime()); // 17:00 ET

    const closed = getExchangeStatus("NYSE", at("2026-11-27T22:00:00Z"));
    expect(closed.phase).toBe("closed");
    expect(closed.isOpen).toBe(false);
  });

  it("marks Christmas Eve 2026 as an early close", () => {
    const s = getExchangeStatus("NASDAQ", at("2026-12-24T17:00:00Z")); // 12:00 ET
    expect(s.phase).toBe("open");
    expect(s.regularHoursLabel).toBe("09:30–13:00 ET");
    expect(s.earlyClose?.name).toBe("Christmas Eve");
  });
});

describe("fail-closed calendar coverage", () => {
  it("reports STATUS UNAVAILABLE for all markets in an uncovered year", () => {
    const all = getAllExchangeStatuses(at("2028-03-01T15:00:00Z")); // Wed 10:00 ET, 20:30 IST
    for (const id of ["NSE", "NYSE", "NASDAQ"] as const) {
      expect(all[id].phase).toBe("unknown");
      expect(all[id].isOpen).toBe(false);
      expect(all[id].label).toBe("STATUS UNAVAILABLE");
      expect(all[id].tone).toBe("unavailable");
      expect(all[id].nextOpenAt).toBeNull();
      expect(all[id].calendarCoverage).toBe("missing");
    }
  });

  it("uncovered year for one market does not affect the other", () => {
    // 2030-10-15 11:30 IST → NSE missing; NYSE is 02:00 ET on a covered... 2030 is also missing.
    // Use 2026-12-31 21:00Z: NYSE 16:00 ET on a 2026 trading day; NSE is 2027-01-01 02:30 IST (missing).
    const all = getAllExchangeStatuses(at("2026-12-31T21:00:00Z"));
    expect(all.NYSE.phase).toBe("after-hours"); // 2026 covered
    expect(all.NSE.phase).toBe("unknown"); // 2027 has no NSE calendar
    expect(all.NSE.calendarCoverage).toBe("missing");
  });
});

describe("NSE parity with the existing market-status service", () => {
  const instants = [
    "2026-12-10T03:00:00Z", // 08:30 IST closed
    "2026-12-10T03:50:00Z", // 09:20 IST live
    "2026-12-10T06:00:00Z", // 11:30 IST live
    "2026-12-10T10:00:00Z", // 15:30 IST closed
    "2026-12-12T06:00:00Z", // Saturday
    "2026-01-26T06:00:00Z", // Republic Day
    "2025-10-21T08:30:00Z", // Muhurat live
    "2030-10-15T06:00:00Z", // missing calendar
  ];
  it("matches isOpen, phase and nextChangeAt across representative instants", () => {
    for (const iso of instants) {
      const legacy = getMarketStatus(at(iso));
      const next = getExchangeStatus("NSE", at(iso));
      expect(next.isOpen, iso).toBe(legacy.isOpen);
      expect(next.nextChangeAt, iso).toBe(legacy.nextChangeAt);
      expect(next.holidayDataStale, iso).toBe(legacy.holidayDataStale);
      if (legacy.label === "STATUS UNAVAILABLE") {
        expect(next.label, iso).toBe("STATUS UNAVAILABLE");
      } else if (legacy.label !== "LIVE" && legacy.label !== "PRE-OPEN") {
        expect(next.label, iso).toBe("MARKET CLOSED");
      }
    }
  });

  it("shows NSE PRE-OPEN between 09:00 and 09:15 IST and LIVE from 09:15", () => {
    const pre = getExchangeStatus("NSE", at("2026-12-10T03:35:00Z")); // 09:05 IST
    expect(pre.phase).toBe("pre-market");
    expect(pre.label).toBe("PRE-OPEN");
    expect(pre.isOpen).toBe(false);
    const live = getExchangeStatus("NSE", at("2026-12-10T03:45:00Z")); // 09:15 IST
    expect(live.phase).toBe("open");
    expect(live.label).toBe("LIVE");
    expect(live.isOpen).toBe(true);
  });
});

describe("mixed-session summary", () => {
  it("reports NSE live and U.S. closed on a Thursday morning IST", () => {
    const all = getAllExchangeStatuses(at("2026-12-10T06:00:00Z")); // 11:30 IST, 01:00 ET
    expect(all.NSE.phase).toBe("open");
    expect(all.NYSE.label).toBe("CLOSED");
    expect(all.NASDAQ.label).toBe("CLOSED");
    expect(all.NYSE.localTime).toBe("01:00");
    expect(all.NYSE.istTime).toBe("11:30");
    expect(all.NYSE.nextOpenAt).not.toBeNull();
    expect(summarizeExchangeStatuses(all)).toBe("NSE LIVE, NYSE CLOSED, NASDAQ CLOSED");
  });

  it("reports U.S. open and NSE closed during the U.S. session (EST)", () => {
    const all = getAllExchangeStatuses(at("2026-12-10T16:00:00Z")); // 21:30 IST, 11:00 ET
    expect(all.NSE.isOpen).toBe(false);
    expect(all.NYSE.isOpen).toBe(true);
    expect(all.NASDAQ.isOpen).toBe(true);
    expect(all.NYSE.istTime).toBe("21:30");
    expect(summarizeExchangeStatuses(all)).toBe("NSE MARKET CLOSED, NYSE OPEN, NASDAQ OPEN");
  });
});

describe("formatCountdown", () => {
  it("formats hours, minutes and seconds", () => {
    expect(formatCountdown(4 * 3600_000 + 120_000)).toBe("4h 02m");
    expect(formatCountdown(14 * 60_000 + 5_000)).toBe("14m 05s");
    expect(formatCountdown(45_000)).toBe("45s");
    expect(formatCountdown(0)).toBe("0s");
  });
});
