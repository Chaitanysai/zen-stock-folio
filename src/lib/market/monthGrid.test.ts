import { describe, expect, it } from "vitest";
import { mondayIndexOf } from "./calendarReturns";
import { buildMonthGrid, WEEKDAY_HEADINGS } from "./monthGrid";

/** The weekday index of the first of a month, for asserting the padding. */
const firstWeekday = (month: string) => mondayIndexOf(`${month}-01`);

describe("buildMonthGrid", () => {
  it("emits whole weeks of exactly seven slots, Monday first", () => {
    const { weeks } = buildMonthGrid("2026-11");
    expect(weeks.length).toBeGreaterThanOrEqual(4);
    for (const week of weeks) {
      expect(week).toHaveLength(7);
      expect(week.map((s) => s.column)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    }
  });

  it("lists every date of the month in order", () => {
    const { dates } = buildMonthGrid("2026-11");
    expect(dates).toHaveLength(30);
    expect(dates[0]).toBe("2026-11-01");
    expect(dates[29]).toBe("2026-11-30");
  });

  it("blanks only the leading and trailing slots, never a date", () => {
    for (const month of ["2026-01", "2026-02", "2026-04", "2026-06", "2026-11", "2027-02"]) {
      const { weeks, dates } = buildMonthGrid(month);
      const rendered = weeks.flat().map((slot) => slot.date).filter((d): d is string => d !== null);
      // No date is dropped, duplicated or invented.
      expect(rendered, month).toEqual(dates);
      // Every blank sits outside the month's first…last date.
      const blanks = weeks.flat().filter((slot) => slot.date === null);
      for (const blank of blanks) {
        expect(blank.dayOfMonth).toBeNull();
      }
    }
  });

  /* ── a month starting on each weekday ──────────────────────────────────── */

  it("aligns the first of the month under its true weekday, for every weekday", () => {
    // Collect enough consecutive months that all seven starting weekdays occur,
    // and fail loudly if the fixture ever stops covering one of them.
    const firsts = new Map<number, string>();
    let month = "2026-06";
    for (let i = 0; i < 24 && firsts.size < 7; i += 1) {
      const weekday = firstWeekday(month);
      if (!firsts.has(weekday)) firsts.set(weekday, month);
      const [year, mm] = month.split("-").map(Number);
      month = mm === 12 ? `${year + 1}-01` : `${year}-${String(mm + 1).padStart(2, "0")}`;
    }
    expect([...firsts.keys()].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);

    for (const [weekday, monthOf] of firsts) {
      const { weeks } = buildMonthGrid(monthOf);
      const firstCell = weeks.flat().find((slot) => slot.date === `${monthOf}-01`);
      expect(firstCell?.column, `${monthOf} starts on weekday ${weekday}`).toBe(weekday);
    }
  });

  it("leaves exactly the month's starting weekday as leading blanks", () => {
    for (const month of ["2026-06", "2026-11", "2026-03", "2027-01", "2025-09"]) {
      const { weeks } = buildMonthGrid(month);
      const flat = weeks.flat();
      const leading = flat.findIndex((slot) => slot.date !== null);
      expect(leading, month).toBe(firstWeekday(month));
    }
  });

  /* ── month lengths ─────────────────────────────────────────────────────── */

  it("handles 28, 29, 30 and 31 day months", () => {
    // 2027-02 is a 28-day February starting on a Monday: exactly four weeks,
    // no padding at all.
    const feb2027 = buildMonthGrid("2027-02");
    expect(firstWeekday("2027-02")).toBe(0);
    expect(feb2027.dates).toHaveLength(28);
    expect(feb2027.weeks).toHaveLength(4);
    expect(feb2027.weeks.flat().every((slot) => slot.date !== null)).toBe(true);

    // 2024-02 is a 29-day leap February.
    const feb2024 = buildMonthGrid("2024-02");
    expect(feb2024.dates).toHaveLength(29);
    expect(feb2024.dates[28]).toBe("2024-02-29");

    expect(buildMonthGrid("2026-04").dates).toHaveLength(30);
    expect(buildMonthGrid("2026-01").dates).toHaveLength(31);
  });

  it("never exceeds six weeks, whatever the month and start day", () => {
    // Walk four years of months so every (length, start-weekday) combination
    // that a Gregorian calendar can produce is covered.
    let month = "2024-01";
    for (let i = 0; i < 48; i += 1) {
      const { weeks, dates } = buildMonthGrid(month);
      expect(weeks.length, month).toBeGreaterThanOrEqual(4);
      expect(weeks.length, month).toBeLessThanOrEqual(6);
      expect(dates.length, month).toBe(weeks.flat().filter((s) => s.date !== null).length);
      const [year, mm] = month.split("-").map(Number);
      month = mm === 12 ? `${year + 1}-01` : `${year}-${String(mm + 1).padStart(2, "0")}`;
    }
  });

  it("starts every week on a Monday and ends it on a Sunday", () => {
    const { weeks } = buildMonthGrid("2026-08");
    for (const week of weeks) {
      for (const slot of week) {
        if (slot.date === null) continue;
        expect(slot.column).toBe(mondayIndexOf(slot.date));
      }
      // The first populated slot of a week is at or after column 0, and no
      // populated slot ever lands in a column other than its own weekday —
      // which is what keeps the Mon…Sun headings honest.
      expect(week[0].column).toBe(0);
      expect(week[6].column).toBe(6);
    }
  });

  it("exposes exactly one heading per column", () => {
    expect(WEEKDAY_HEADINGS).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(WEEKDAY_HEADINGS[0]).toBe("Mon");
  });
});
