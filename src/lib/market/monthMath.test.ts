import { describe, expect, it } from "vitest";
import {
  dateInMonth,
  daysInMonth,
  isCalendarMonth,
  isBeforeMonth,
  monthBounds,
  monthDates,
  monthLabel,
  monthOf,
  nextMonth,
  previousMonth,
  shiftMonth,
} from "./monthMath";

describe("month arithmetic", () => {
  it("reads the month and year out of a date", () => {
    expect(monthOf("2026-11-04")).toBe("2026-11");
    expect(monthOf("2026-01-01")).toBe("2026-01");
  });

  it("accepts only well-formed month strings", () => {
    expect(isCalendarMonth("2026-11")).toBe(true);
    expect(isCalendarMonth("2026-01")).toBe(true);
    for (const bad of ["2026-13", "2026-00", "2026-1", "26-11", "2026-11-04", ""]) {
      expect(isCalendarMonth(bad), bad).toBe(false);
    }
  });

  it("knows how long each month is, leap years included", () => {
    expect(daysInMonth("2026-01")).toBe(31);
    expect(daysInMonth("2026-04")).toBe(30);
    expect(daysInMonth("2026-02")).toBe(28);
    expect(daysInMonth("2024-02")).toBe(29);
    expect(daysInMonth("2000-02")).toBe(29);
    expect(daysInMonth("2026-12")).toBe(31);
  });

  it("enumerates every date in a month, weekends included", () => {
    const april = monthDates("2026-04");
    expect(april).toHaveLength(30);
    expect(april[0]).toBe("2026-04-01");
    expect(april[29]).toBe("2026-04-30");

    const february = monthDates("2024-02");
    expect(february).toHaveLength(29);
    expect(february[28]).toBe("2024-02-29");
  });

  it("zero-pads single-digit days", () => {
    expect(dateInMonth("2026-11", 4)).toBe("2026-11-04");
    expect(dateInMonth("2026-11", 14)).toBe("2026-11-14");
  });

  it("gives inclusive bounds covering the whole month", () => {
    expect(monthBounds("2026-11")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(monthBounds("2026-02")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthBounds("2024-02")).toEqual({ from: "2024-02-01", to: "2024-02-29" });
  });

  it("rolls over the year in both directions", () => {
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(previousMonth("2026-01")).toBe("2025-12");
    expect(nextMonth("2026-11")).toBe("2026-12");
    expect(previousMonth("2026-11")).toBe("2026-10");
    expect(shiftMonth("2026-11", 0)).toBe("2026-11");
    expect(shiftMonth("2026-03", -6)).toBe("2025-09");
    expect(shiftMonth("2026-03", 22)).toBe("2028-01");
  });

  it("compares months lexicographically, which is chronological for YYYY-MM", () => {
    expect(isBeforeMonth("2025-12", "2026-01")).toBe(true);
    expect(isBeforeMonth("2026-01", "2026-01")).toBe(false);
    expect(isBeforeMonth("2026-02", "2026-01")).toBe(false);
  });

  it("labels the month without letting a timezone shift it", () => {
    expect(monthLabel("2026-11")).toBe("November 2026");
    expect(monthLabel("2026-01")).toBe("January 2026");
    expect(monthLabel("2026-12")).toBe("December 2026");
  });
});
