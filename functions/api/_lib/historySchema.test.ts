// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  INDEX_HISTORY_MAX_SPAN_DAYS,
  indexHistoryQuerySchema,
  isCalendarDate,
  isValidSession,
  MAX_DATE,
  MIN_DATE,
} from "./historySchema";

describe("index history request schema", () => {
  it("accepts a valid query", () => {
    const parsed = indexHistoryQuerySchema.safeParse({
      index: "NIFTY50",
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects a missing index id", () => {
    const parsed = indexHistoryQuerySchema.safeParse({ from: "2026-11-01", to: "2026-11-30" });
    expect(parsed.success).toBe(false);
  });

  it("rejects an unparseable date", () => {
    for (const bad of ["2026-13-01", "26-11-01", "2026-02-30", "not-a-date", "2026-11-1"]) {
      const parsed = indexHistoryQuerySchema.safeParse({ index: "NIFTY50", from: bad, to: "2026-12-01" });
      expect(parsed.success, `expected ${bad} to be rejected`).toBe(false);
    }
  });

  it("rejects a range whose end precedes its start", () => {
    const parsed = indexHistoryQuerySchema.safeParse({
      index: "NIFTY50",
      from: "2026-11-30",
      to: "2026-11-01",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts a single-day range", () => {
    const parsed = indexHistoryQuerySchema.safeParse({
      index: "NASDAQ",
      from: "2026-11-02",
      to: "2026-11-02",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects a range beyond the documented maximum span", () => {
    const parsed = indexHistoryQuerySchema.safeParse({
      index: "NASDAQ",
      from: "2025-01-01",
      to: "2026-12-01",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts a range exactly at the maximum span", () => {
    const parsed = indexHistoryQuerySchema.safeParse({
      index: "NASDAQ",
      from: "2026-01-01",
      to: "2026-01-31",
    });
    expect(parsed.success).toBe(true);
    expect(INDEX_HISTORY_MAX_SPAN_DAYS).toBeGreaterThanOrEqual(31);
  });
});

describe("calendar date validation", () => {
  it("accepts real calendar dates", () => {
    expect(isCalendarDate("2026-02-28")).toBe(true);
    expect(isCalendarDate("2024-02-29")).toBe(true); // leap year
    expect(isCalendarDate("2026-12-31")).toBe(true);
    expect(isCalendarDate(MIN_DATE)).toBe(true);
    expect(isCalendarDate(MAX_DATE)).toBe(true);
  });

  it("rejects impossible dates, including a non-leap 29 February", () => {
    expect(isCalendarDate("2026-02-29")).toBe(false);
    expect(isCalendarDate("2026-04-31")).toBe(false);
    expect(isCalendarDate("2026-00-10")).toBe(false);
    expect(isCalendarDate("2026-01-00")).toBe(false);
  });

  it("rejects dates outside the supported window", () => {
    expect(isCalendarDate("1990-01-01")).toBe(false);
    expect(isCalendarDate("2200-01-01")).toBe(false);
  });
});

describe("session validation", () => {
  it("accepts a usable session", () => {
    expect(isValidSession({ date: "2026-11-02", close: 25767.7 })).toBe(true);
  });

  it("rejects a session whose close is unusable", () => {
    for (const close of [null, undefined, NaN, Infinity, -Infinity, 0, -5, "100", {}]) {
      expect(isValidSession({ date: "2026-11-02", close }), `close=${String(close)}`).toBe(false);
    }
  });

  it("rejects a session whose date is malformed", () => {
    expect(isValidSession({ date: "02/11/2026", close: 100 })).toBe(false);
    expect(isValidSession({ close: 100 })).toBe(false);
  });
});
