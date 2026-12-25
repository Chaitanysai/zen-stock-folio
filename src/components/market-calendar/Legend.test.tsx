import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type { DayChange, DayState } from "@/lib/market/calendarReturns";
import { buildHeatScale } from "@/lib/market/heatScale";
import { cellVisual } from "./cellVisual";
import { Legend } from "./Legend";
import { legendEntries, LEGEND_STEP_COUNT } from "./legendEntries";

/**
 * Task 9.3 — the legend covers everything the grid can draw.
 *
 * The test does not compare the legend against a list written here. It *derives*
 * the set of visuals the grid can emit — by running the real `cellVisual` over
 * every day state and every heat step — and asserts the legend has an entry for
 * each one. A legend that silently omits a state is the failure this catches.
 *
 * The stylesheet is read for real as well, so a legend entry whose swatch class
 * does not exist is caught rather than rendering as an invisible span.
 */

const STYLESHEET = readFileSync(resolve(__dirname, "../../styles/market-calendar.css"), "utf8");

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

const ALL_STATES: readonly DayState[] = [
  "positive",
  "negative",
  "unchanged",
  "weekend",
  "holiday",
  "unavailable",
  "pending",
  "future",
];

/** Every visual the grid can actually produce, derived rather than listed. */
const visualsTheGridCanEmit = (): Set<string> => {
  const scale = buildHeatScale([day({ percent: 2.5 }), day({ percent: -2.5 })]);
  const emitted = new Set<string>();
  for (const state of ALL_STATES) {
    for (const percent of [2.5, 0.4, 0, -0.4, -2.5]) {
      const d = day({ state, percent });
      emitted.add(cellVisual(d, scale.stepFor(percent)));
    }
  }
  return emitted;
};

describe("Legend (9.3)", () => {
  it("has an entry for every visual the grid can emit", () => {
    const emitted = visualsTheGridCanEmit();
    const covered = new Set(legendEntries().map((entry) => entry.visual));

    const missing = [...emitted].filter((visual) => !covered.has(visual as never));
    expect(missing, `legend omits ${missing.join(", ")}`).toEqual([]);
  });

  it("covers the five-step scale explicitly", () => {
    const scale = legendEntries().filter((entry) => entry.group === "scale");
    expect(scale).toHaveLength(LEGEND_STEP_COUNT);
    expect(scale.map((e) => e.visual)).toEqual(["pos-2", "pos-1", "flat", "neg-1", "neg-2"]);
  });

  it("names every no-result state separately, including one not yet reached", () => {
    const text = legendEntries().map((entry) => entry.text);
    expect(text).toContain("Weekend");
    expect(text).toContain("Holiday");
    expect(text).toContain("No result available");
    // And pending, which is a fourth no-result state and must not merge away.
    expect(text).toContain("Session in progress");
    // And future, which the grid now renders for dates the exchange has not
    // reached — it must be named, not left to look like a missing result.
    expect(text).toContain("Not yet reached");
  });

  it("gives every swatch a class the stylesheet defines", () => {
    for (const entry of legendEntries()) {
      const selector = `.zf-mc-swatch--${entry.visual}`;
      expect(STYLESHEET.includes(selector), `${selector} missing from market-calendar.css`).toBe(true);
    }
  });

  it("renders each entry with words, so colour is not the only cue", () => {
    render(<Legend />);
    for (const entry of legendEntries()) {
      expect(screen.getByText(entry.text)).toBeTruthy();
    }
    // Every swatch is decorative: the text beside it carries the meaning.
    for (const swatch of document.querySelectorAll(".zf-mc-swatch")) {
      expect(swatch.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("distinguishes direction in words, not only in hue", () => {
    // "Larger gain" and "Larger loss" differ by more than their colour: the
    // labels themselves carry direction, which is what survives a colour-blind
    // reading of the grid.
    const scale = legendEntries().filter((entry) => entry.group === "scale");
    expect(scale.map((e) => e.text)).toEqual([
      "Larger gain",
      "Smaller gain",
      "Unchanged",
      "Smaller loss",
      "Larger loss",
    ]);
  });
});

describe("Legend against the grid (9.3)", () => {
  it("has no entry the grid cannot produce", () => {
    // The converse check: a legend entry for a visual no day can ever carry
    // would promise a state that never appears.
    const emitted = visualsTheGridCanEmit();
    for (const entry of legendEntries()) {
      expect(emitted.has(entry.visual), `${entry.visual} is unreachable`).toBe(true);
    }
  });

  it("keys off the same names the cells carry", () => {
    // The legend's `visual` and the cell's class suffix come from one
    // `CellVisual` union. Assert that by rendering a cell at each scale end and
    // matching its class against the legend's swatch suffix, with the prefix
    // stripped — two names for one state is the drift this rules out.
    const scale = buildHeatScale([
      { ...day({ percent: 2.5 }) },
      { ...day({ percent: -2.5 }) },
    ]);
    const suffixes = new Set(
      legendEntries().map((entry) => entry.visual),
    );

    for (const percent of [2.5, 0.4, -0.4, -2.5]) {
      const cell = day({ state: percent > 0 ? "positive" : "negative", percent });
      const visual = cellVisual(cell, scale.stepFor(percent));
      expect(suffixes.has(visual), `cell emitted ${visual}, which no legend entry names`).toBe(true);
    }

    // The neutral step is named `flat` by both sides, not `neutral` or `zero`.
    expect(cellVisual(day({ state: "unchanged", percent: 0 }), scale.stepFor(0))).toBe("flat");
    expect(legendEntries().some((entry) => entry.visual === "flat")).toBe(true);
  });
});
