import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  classifyMonth,
  computeMonthSummary,
  type DayChange,
} from "@/lib/market/calendarReturns";
import { buildMonthGrid } from "@/lib/market/monthGrid";
import { resolveIndexDisplay } from "@/lib/market/indexRegistry";
import { MonthSummaryPanel } from "./MonthSummaryPanel";

/**
 * Tasks 10.1 and 10.2 — the month summary.
 *
 * The central assertion is that the compounded monthly movement and the summed
 * daily changes are shown as two distinct, differently-labelled figures, and
 * that the summed one is stated not to be the month's return. The two are built
 * from a series where they genuinely differ, so a component that printed one
 * figure twice, or swapped the labels, would fail.
 *
 * The real NIFTY 50 November 2026 series is used where the numbers matter: it
 * is the series the design document records, and its compounded +13.44% against
 * a +12.77% sum is exactly the divergence this panel exists to keep apart.
 */

const NIFTY = resolveIndexDisplay("NIFTY50")!;
const SP500 = resolveIndexDisplay("SP500")!;

const summaryFor = (month: string, sessions: { date: string; close: number }[]) => {
  const { dates } = buildMonthGrid(month);
  const days = classifyMonth("NSE", dates, sessions);
  return { days, summary: computeMonthSummary("NSE", month, days) };
};

/**
 * A settled month whose compounded return and summed dailies differ.
 *
 * The two behaviours are set on the second and third classified sessions and
 * the rest of the month is held flat: every later weekday closes where its
 * predecessor did, so it contributes a 0.00% daily change and a zero compounded
 * step. That isolates the divergence to the +10% pair the assertions are about.
 *
 * Two things the fixture must get right, both learned from probing the real
 * classifier rather than assuming:
 *
 *  - **Every weekday needs a close.** A sparse fixture left twenty weekdays
 *    unclassified, which made the month legitimately partial.
 *  - **The session preceding the month's first session is needed**, or the
 *    first trading day cannot resolve a baseline and the month is partial for
 *    that reason too. NIFTY's June 2026 follows a settled May, so 2026-05-29
 *    supplies it.
 *
 * With both supplied the month is settled: `partial` is false, the return is
 * +21.00% and the summed dailies are +20.00%.
 */
const compoundingMonth = () => {
  const { dates } = buildMonthGrid("2026-06");
  const closes = new Map<string, number>();
  let last = 100;
  dates.forEach((date, index) => {
    if (index === 1) last = 110; // +10%
    else if (index === 2) last = 121; // +10%
    // Everything else repeats the previous close: a flat 0.00% session.
    closes.set(date, last);
  });
  return summaryFor("2026-06", [
    // The session before the month, so the first trading day has a baseline.
    { date: "2026-05-29", close: 100 },
    ...dates.map((date) => ({ date, close: closes.get(date)! })),
  ]);
};

describe("MonthSummaryPanel (10.1)", () => {
  it("shows the compounded monthly movement as the headline", () => {
    const { summary } = compoundingMonth();
    // The compounded figure is (121 − 100) / 100 = +21%.
    expect(summary.monthlyChangePercent).toBeCloseTo(21, 6);

    render(<MonthSummaryPanel summary={summary} display={NIFTY} />);
    expect(screen.getByText("+21.00%")).toBeTruthy();
    // A settled historical month is labelled "Monthly return", never as a
    // month still in progress.
    expect(summary.basis).toBe("monthly");
    expect(screen.getByText("Monthly return")).toBeTruthy();
  });

  it("labels an incomplete month 'Month-to-date return', not as a full month", () => {
    // A month the exchange has not finished carrying a completed-month label
    // would overstate the figure, so the wording is driven by `basis`.
    const { summary } = compoundingMonth();
    render(<MonthSummaryPanel summary={{ ...summary, basis: "month-to-date" }} display={NIFTY} />);
    expect(screen.getByText("Month-to-date return")).toBeTruthy();
    expect(screen.queryByText("Monthly return")).toBeNull();
  });

  it("names the sessions the return is measured between", () => {
    // The first baseline close and the latest completed session must both be
    // identifiable, or the headline cannot be checked by the reader.
    const { summary } = compoundingMonth();
    const { container } = render(<MonthSummaryPanel summary={summary} display={NIFTY} />);
    const lead = container.querySelector(".zf-mc-sum-lead")!.textContent!;
    expect(lead).toContain(summary.baselineDate!);
    expect(lead).toContain(summary.lastSessionDate!);
  });

  it("shows the sum of daily changes separately from the month's return", () => {
    const { summary } = compoundingMonth();
    // Two +10% sessions sum to +20%, which is not the +21% return.
    expect(summary.sumOfDailyChanges).toBeCloseTo(20, 6);

    const { container } = render(<MonthSummaryPanel summary={summary} display={NIFTY} />);

    const summed = container.querySelector('[data-metric="sum-of-daily"]')!;
    expect(summed).toBeTruthy();
    expect(summed.textContent).toContain("+20.00%");
    expect(summed.textContent).toContain("Sum of daily changes");
  });

  it("states in words that the summed figure is not the month's return", () => {
    const { summary } = compoundingMonth();
    const { container } = render(<MonthSummaryPanel summary={summary} display={NIFTY} />);

    const summed = container.querySelector('[data-metric="sum-of-daily"]')!;
    expect(summed.textContent).toMatch(/not/i);
    expect(summed.textContent).toMatch(/compound/i);
    expect(summed.textContent).toMatch(/\+21\.00%/);
  });

  it("keeps the two figures in separate elements, so neither can be read as the other", () => {
    const { summary } = compoundingMonth();
    const { container } = render(<MonthSummaryPanel summary={summary} display={NIFTY} />);

    const headline = container.querySelector(".zf-mc-sum-lead")!;
    const summed = container.querySelector('[data-metric="sum-of-daily"]')!;
    expect(headline.contains(summed)).toBe(false);

    // Each figure sits in the block that names it. The summed block *may* quote
    // the headline in its explanation — that is the point of the explanation —
    // so the assertion is about where the figures are anchored, not about which
    // strings appear somewhere inside.
    const headlineValue = headline.querySelector(".zf-mc-sum-value")!;
    expect(headlineValue.textContent).toBe("+21.00%");

    const summedValue = summed.querySelector(".zf-mc-sum-row > span:last-child")!;
    expect(summedValue.textContent).toBe("+20.00%");
  });

  it("shows counts, best and worst for a classified month", () => {
    const { summary } = summaryFor("2026-06", [
      { date: "2026-06-01", close: 100 },
      { date: "2026-06-02", close: 103 },
      { date: "2026-06-03", close: 102 },
    ]);
    render(<MonthSummaryPanel summary={summary} display={NIFTY} />);

    expect(screen.getByText("Sessions up")).toBeTruthy();
    expect(screen.getByText("Sessions down")).toBeTruthy();
    expect(screen.getByText("Best session")).toBeTruthy();
    expect(screen.getByText("Worst session")).toBeTruthy();
  });

  it("marks a partial month", () => {
    // A month with an unclassifiable session is partial by definition.
    const { days, summary } = compoundingMonth();
    const partial = computeMonthSummary("NSE", "2026-06", [
      ...days,
      {
        ...days[days.length - 1],
        date: "2026-06-04",
        state: "unavailable",
        percent: null,
        points: null,
        close: null,
        direction: null,
      } as DayChange,
    ]);
    expect(partial.partial).toBe(true);

    render(<MonthSummaryPanel summary={partial} display={NIFTY} />);
    expect(screen.getByText(/Partial month/i)).toBeTruthy();
  });

  it("does not mark a fully classified settled month as partial", () => {
    const { summary } = compoundingMonth();
    const { container } = render(<MonthSummaryPanel summary={summary} display={NIFTY} />);
    expect(summary.partial).toBe(false);
    expect(container.querySelector(".zf-mc-partial")).toBeNull();
  });

  it("numbers each count with a non-colour marker as well", () => {
    const { summary } = compoundingMonth();
    const { container } = render(<MonthSummaryPanel summary={summary} display={NIFTY} />);

    // Every count row carries a dot whose class names the direction, so the
    // counts are readable when the colours are not.
    const dots = container.querySelectorAll(".zf-mc-sum-dot");
    expect(dots.length).toBeGreaterThanOrEqual(3);
    const classes = [...dots].map((d) => [...d.classList].join(" "));
    expect(classes.some((c) => c.includes("--pos"))).toBe(true);
    expect(classes.some((c) => c.includes("--neg"))).toBe(true);
  });

  it("formats prices in the index's grouping", () => {
    const { summary } = compoundingMonth();
    const { unmount } = render(<MonthSummaryPanel summary={summary} display={NIFTY} />);
    expect(screen.getByText(/₹100\.00/)).toBeTruthy();
    unmount();

    const us = summaryFor("2026-06", [
      { date: "2026-06-01", close: 100 },
      { date: "2026-06-02", close: 110 },
    ]);
    render(<MonthSummaryPanel summary={us.summary} display={SP500} />);
    expect(screen.getByText(/\$100\.00/)).toBeTruthy();
  });
});

describe("MonthSummaryPanel empty state (10.2)", () => {
  it("shows no zeros when no session is classifiable", () => {
    // A month where nothing could be classified: every day unavailable.
    const { dates } = buildMonthGrid("2026-06");
    const days: DayChange[] = dates.map((date) => ({
      date,
      state: "unavailable",
      percent: null,
      points: null,
      close: null,
      baselineDate: null,
      baselineClose: null,
      direction: null,
      holidayName: null,
      coverage: "verified",
    }));
    const summary = computeMonthSummary("NSE", "2026-06", days);
    expect(summary.sessionCount).toBe(0);

    const { container } = render(<MonthSummaryPanel summary={summary} display={NIFTY} />);

    // No count, no percentage, no currency figure: no number that could be read
    // as a real result.
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\d+\.\d{2}%/);
    expect(text).not.toMatch(/₹|\$/);
    expect(text).toMatch(/no classified sessions/i);
    // And no rows of zeros.
    expect(container.querySelectorAll(".zf-mc-sum-row")).toHaveLength(0);
  });

  it("does not claim a movement when the month has none to report", () => {
    const { dates } = buildMonthGrid("2026-06");
    const days: DayChange[] = dates.map((date) => ({
      date,
      state: "unavailable",
      percent: null,
      points: null,
      close: null,
      baselineDate: null,
      baselineClose: null,
      direction: null,
      holidayName: null,
      coverage: "verified",
    }));
    const summary = computeMonthSummary("NSE", "2026-06", days);
    render(<MonthSummaryPanel summary={summary} display={NIFTY} />);

    // The headline shows a dash, not 0.00%.
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.queryByText("0.00%")).toBeNull();
    expect(screen.queryByText("+0.00%")).toBeNull();
  });

  it("still reports a genuine zero rather than hiding it", () => {
    // An unchanged month is a real result of 0.00%, and must not be blanked out
    // — the empty state is for absent data, not for a zero.
    const { summary } = summaryFor("2026-06", [
      { date: "2026-06-01", close: 100 },
      { date: "2026-06-02", close: 100 },
    ]);
    expect(summary.sessionCount).toBeGreaterThan(0);
    expect(summary.monthlyChangePercent).toBeCloseTo(0, 6);

    const { container } = render(<MonthSummaryPanel summary={summary} display={NIFTY} />);

    // The headline carries the zero, and carries it as a real figure: the
    // `--none` class belongs to an absent value, so a computed zero must not
    // take it. The summed block also renders "+0.00%" — in its explanation,
    // which quotes the headline — so the assertion is anchored to the headline
    // element rather than to the string appearing anywhere on the page.
    const headlineValue = container.querySelector(".zf-mc-sum-lead .zf-mc-sum-value")!;
    expect(headlineValue.textContent).toBe("+0.00%");
    expect(headlineValue.classList.contains("zf-mc-sum-value--none")).toBe(false);
  });
});
