import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { DayChange, DayState } from "@/lib/market/calendarReturns";
import { buildHeatScale } from "@/lib/market/heatScale";
import { cellStateClass, cellVisual, isInert, type CellVisual } from "./cellVisual";

/**
 * Task 8.3 — every cell state maps to a token-backed class, not a colour.
 *
 * The assertion is deliberately made against the real stylesheet rather than
 * against a list copied into the test: a class the test knows about but the
 * stylesheet does not define would render as an unstyled cell, and copying the
 * list here would let the two drift silently.
 */

const STYLESHEET = readFileSync(resolve(__dirname, "../../styles/market-calendar.css"), "utf8");

/** Every visual a cell can carry, per the component's own union. */
const ALL_VISUALS: readonly CellVisual[] = [
  "pos-1",
  "pos-2",
  "neg-1",
  "neg-2",
  "flat",
  "weekend",
  "holiday",
  "unavailable",
  "pending",
  "future",
];

const day = (over: Partial<DayChange>): DayChange => ({
  date: "2026-11-04",
  state: "positive",
  percent: 0.65,
  points: 152.3,
  close: 23456.7,
  baselineDate: "2026-11-03",
  baselineClose: 23304.4,
  direction: "positive",
  holidayName: null,
  coverage: "verified",
  ...over,
});

const SCALE = buildHeatScale([day({ percent: 1 }), day({ percent: -1 })]);

const stateDay = (state: DayState): DayChange =>
  day({
    state,
    percent: state === "positive" ? 0.8 : state === "negative" ? -0.8 : null,
    points: null,
    close: state === "holiday" ? 23456.7 : null,
    direction: state === "unchanged" ? "neutral" : null,
    holidayName: state === "holiday" ? "Diwali" : null,
    coverage: state === "holiday" ? "verified" : "missing",
  });

describe("cell state → class mapping (8.3)", () => {
  it("defines every visual's class in the stylesheet", () => {
    for (const visual of ALL_VISUALS) {
      const selector = `.zf-mc-cell--${visual}`;
      expect(STYLESHEET.includes(selector), `${selector} missing from market-calendar.css`).toBe(true);
    }
  });

  it("never emits a class that is not token-backed", () => {
    // Each visual's rule must reference a custom property, so no colour is
    // hard-coded in the class the component emits.
    for (const visual of ALL_VISUALS) {
      const rule = new RegExp(`\\.zf-mc-cell--${visual}\\s*\\{[^}]*\\}`, "s").exec(STYLESHEET);
      expect(rule, `.zf-mc-cell--${visual} has no rule body`).toBeTruthy();
      expect(rule![0], `.zf-mc-cell--${visual} references no token`).toContain("var(--");
    }
  });

  it("gives each of the eight day states a visual, and no two collapse", () => {
    const states: readonly DayState[] = [
      "positive",
      "negative",
      "unchanged",
      "weekend",
      "holiday",
      "unavailable",
      "pending",
      "future",
    ];

    const seen = new Map<DayState, CellVisual>();
    for (const state of states) {
      seen.set(state, cellVisual(stateDay(state), SCALE.stepFor(stateDay(state).percent ?? 0)));
    }

    // All eight states are accounted for.
    expect([...seen.keys()]).toHaveLength(8);

    // The five no-result states each own a distinct visual.
    const distinct = ["weekend", "holiday", "unavailable", "pending", "future"] as const;
    const visuals = distinct.map((s) => seen.get(s));
    expect(
      new Set(visuals).size,
      "weekend/holiday/unavailable/pending/future must not share a visual",
    ).toBe(5);
    for (const v of visuals) expect(ALL_VISUALS).toContain(v);

    // Unchanged is flat; a direction is signed.
    expect(seen.get("unchanged")).toBe("flat");
    expect(seen.get("positive")).toMatch(/^pos-/);
    expect(seen.get("negative")).toMatch(/^neg-/);
  });

  it("keeps a holiday with an incidental price a holiday", () => {
    // The classifier can carry a close for a non-trading date. Its intensity must
    // still refuse the value: no heat step exists, and the visual stays holiday.
    const holiday = stateDay("holiday");
    expect(holiday.close).toBe(23456.7);
    expect(cellVisual(holiday, null)).toBe("holiday");
    // Even handed a step by a caller that got it wrong, the state wins.
    expect(cellVisual(holiday, 2)).toBe("holiday");
    expect(cellStateClass(holiday, 2)).toBe("zf-mc-cell--holiday");
  });

  it("refuses a heat step for every non-trading and no-data state", () => {
    // Belt and braces for the same rule at the class boundary.
    for (const state of ["weekend", "holiday", "unavailable", "pending", "future"] as const) {
      expect(cellVisual(stateDay(state), 2), state).not.toMatch(/^pos-/);
      expect(cellVisual(stateDay(state), -2), state).not.toMatch(/^neg-/);
    }
  });

  it("renders an unavailable day as unavailable, never as flat", () => {
    const unavailable = stateDay("unavailable");
    expect(cellStateClass(unavailable, null)).toBe("zf-mc-cell--unavailable");
    expect(cellStateClass(unavailable, null)).not.toBe(cellStateClass(stateDay("unchanged"), 0));
  });

  it("treats only the weekend and a future date as inert", () => {
    expect(isInert("weekend")).toBe(true);
    expect(isInert("future")).toBe(true);
    for (const state of ["positive", "negative", "unchanged", "holiday", "unavailable", "pending"] as const) {
      expect(isInert(state), state).toBe(false);
    }
  });

  it("styles the five no-result states distinguishably", () => {
    // Holiday is striped, unavailable is dashed, future is dotted, weekend is
    // unadorned and pending is an accent-tinted dot. Assert the stylesheet
    // actually carries those distinct treatments rather than merely distinct
    // class names.
    expect(/\.zf-mc-cell--holiday\s*\{[^}]*repeating-linear-gradient/s.test(STYLESHEET)).toBe(true);
    expect(/\.zf-mc-cell--unavailable\s*\{[^}]*dashed/s.test(STYLESHEET)).toBe(true);
    expect(/\.zf-mc-cell--pending\s*\{[^}]*var\(--accent/s.test(STYLESHEET)).toBe(true);
    expect(/\.zf-mc-cell--weekend\s*\{[^}]*var\(--/s.test(STYLESHEET)).toBe(true);
    expect(/\.zf-mc-cell--future\s*\{[^}]*dotted/s.test(STYLESHEET)).toBe(true);
  });
});
