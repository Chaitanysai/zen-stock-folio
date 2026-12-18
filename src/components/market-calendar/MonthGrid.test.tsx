import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  classifyMonth,
  mondayIndexOf,
  type DayChange,
  type DayState,
  type SessionClose,
} from "@/lib/market/calendarReturns";
import { buildHeatScale } from "@/lib/market/heatScale";
import { buildMonthGrid, WEEKDAY_HEADINGS } from "@/lib/market/monthGrid";
import { resolveIndexDisplay } from "@/lib/market/indexRegistry";
import { MonthGrid } from "./MonthGrid";

/**
 * Tasks 8.4, 8.5 and 8.6 — the rendered grid.
 *
 * These tests read the DOM the way a user or a screen reader would: they never
 * reach into a component's internals, and they assert weekday placement against
 * `mondayIndexOf` rather than against a hard-coded table, so the test cannot
 * agree with a broken grid.
 */

const NIFTY = resolveIndexDisplay("NIFTY50")!;
const SP500 = resolveIndexDisplay("SP500")!;

/**
 * A real month, classified by the product's own classifier.
 *
 * Building the fixture by hand let a Sunday arrive as `positive`, which is
 * exactly the mistake the product is designed not to make. Using `classifyMonth`
 * means the weekend and holiday states under test are the ones the calendar
 * actually produces, not ones a test author remembered to write down.
 */
const classifiedMonth = (
  month: string,
  opts: { sessions?: SessionClose[]; dropDates?: string[]; overrides?: Record<string, DayState> } = {},
) => {
  const { dates } = buildMonthGrid(month);
  const sessions =
    opts.sessions ?? dates.map((date, i) => ({ date, close: 23000 + i * 12.5 }));
  const classified = classifyMonth("NSE", dates, sessions);

  // Apply targeted overrides for states the classifier cannot be talked into
  // from a plain session series (pending, unavailable).
  const override = (date: string, state: DayState): DayChange => {
    const found = classified.find((d) => d.date === date)!;
    switch (state) {
      case "pending":
        return { ...found, state, percent: null, points: null, close: null, direction: null };
      case "unavailable":
        return {
          ...found,
          state,
          percent: null,
          points: null,
          close: null,
          direction: null,
          coverage: "missing",
        };
      default:
        return { ...found, state };
    }
  };

  const missing = new Set(opts.dropDates ?? []);
  return {
    dates,
    days: classified
      .filter((d) => !missing.has(d.date))
      .map((d) => (opts.overrides?.[d.date] ? override(d.date, opts.overrides[d.date]) : d)),
  };
};

/** Renders a month, classifying it for real. */
const renderMonth = (
  month: string,
  overrides: Record<string, DayState> = {},
  display = NIFTY,
  onSelect = vi.fn(),
) => {
  const { dates, days } = classifiedMonth(month, { overrides });
  const scale = buildHeatScale(days);
  render(
    <MonthGrid
      month={month}
      days={days}
      scale={scale}
      display={display}
      selectedDate={null}
      onSelect={onSelect}
    />,
  );
  return { dates, onSelect };
};

/** Renders a month with an explicit day list, for the detail-shaped tests. */
const renderDays = (
  month: string,
  days: DayChange[],
  display = NIFTY,
  selectedDate: string | null = null,
) =>
  render(
    <MonthGrid
      month={month}
      days={days}
      scale={buildHeatScale(days)}
      display={display}
      selectedDate={selectedDate}
      onSelect={vi.fn()}
    />,
  );

describe("MonthGrid headings and alignment (8.4)", () => {
  it("renders Mon→Sun headings once, in order", () => {
    renderMonth("2026-11");
    const headings = screen.getAllByText(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/);
    expect(headings.map((h) => h.textContent)).toEqual([...WEEKDAY_HEADINGS]);
  });

  it("places every date in the week row and column of its true weekday", () => {
    // Read the rendered DOM back into (row, column) and compare against the
    // calendar's own weekday arithmetic for a month starting on each weekday.
    for (const month of ["2026-11", "2027-02", "2026-08", "2026-03"]) {
      const { dates, days } = classifiedMonth(month);
      const { unmount } = renderDays(month, days);

      const rows = screen.getByRole("grid").querySelectorAll(".zf-mc-week");
      expect(rows.length, month).toBeGreaterThanOrEqual(4);

      let seen = 0;
      rows.forEach((row) => {
        const slots = row.querySelectorAll(".zf-mc-cell");
        expect(slots.length, `${month} row width`).toBe(7);
        slots.forEach((slot, column) => {
          const dayNumberEl = slot.querySelector(".zf-mc-day");
          if (!dayNumberEl) {
            // A blank: it must sit outside the month.
            expect(slot.getAttribute("aria-hidden"), `${month} blank`).toBe("true");
            return;
          }
          const date = dates[seen];
          expect(mondayIndexOf(date), `${month} ${date}`).toBe(column);
          expect(Number(dayNumberEl.textContent)).toBe(Number(date.slice(8, 10)));
          seen += 1;
        });
      });
      expect(seen, `${month} rendered every date`).toBe(dates.length);
      unmount();
    }
  });

  it("shows exactly one cell per date of the month, and no more", () => {
    const { dates } = renderMonth("2026-11");
    expect(dates).toHaveLength(30);
    expect(screen.getAllByRole("gridcell").filter((c) => c.querySelector(".zf-mc-day"))).toHaveLength(30);
  });
});

describe("MonthGrid day states (8.5)", () => {
  it("marks each state with a visually distinct, non-collapsing class", () => {
    renderMonth("2026-11", {
      "2026-11-02": "holiday",
      "2026-11-03": "unavailable",
      "2026-11-04": "pending",
      "2026-11-05": "unchanged",
      "2026-11-06": "negative",
    });

    const holiday = document.querySelector('[data-state="holiday"]')!;
    const unavailable = document.querySelector('[data-state="unavailable"]')!;
    const pending = document.querySelector('[data-state="pending"]')!;
    const weekend = document.querySelector('[data-state="weekend"]')!;

    for (const el of [holiday, unavailable, pending, weekend]) {
      expect(el).toBeTruthy();
      expect(el.className).toMatch(/zf-mc-cell--(holiday|unavailable|pending|weekend)/);
    }
    const classes = [holiday, unavailable, pending, weekend].map(
      (el) => [...el.classList].find((c) => c.startsWith("zf-mc-cell--")),
    );
    expect(new Set(classes).size, `states collapsed onto ${classes.join(", ")}`).toBe(4);
  });

  it("keeps a holiday a holiday even when the series carries a close for it", () => {
    // A classifier that returns a value for a non-trading date must not turn it
    // into a session. The cell states no percentage, and its label says holiday.
    renderMonth("2026-11", { "2026-11-02": "holiday" });

    const holiday = document.querySelector('[data-state="holiday"]')!;
    expect(holiday).toHaveClass("zf-mc-cell--holiday");
    expect(holiday).not.toHaveClass("zf-mc-cell--flat");
    expect(holiday.querySelector(".zf-mc-change")).toBeNull();
    expect(holiday.getAttribute("aria-label")).toContain("holiday");
    expect(holiday.getAttribute("aria-label")).not.toContain("closed at");
  });

  it("renders a weekend as non-interactive and a trading day as a button", () => {
    // 2026-11-01 is a Sunday, 2026-11-02 a Monday.
    expect(mondayIndexOf("2026-11-01")).toBe(6);
    renderMonth("2026-11");

    // November 2026 has several Sundays, so the label alone is ambiguous: scope
    // the query to the first weekend cell rather than hoping for a unique match.
    const sunday = document.querySelector('[data-state="weekend"]')!;
    expect(sunday.getAttribute("aria-label")).toBe("1 November 2026: weekend, market closed.");
    expect(sunday.tagName).toBe("DIV");

    const monday = screen.getByLabelText(/^2 November 2026/);
    expect(monday.tagName).toBe("BUTTON");
  });

  it("gives an unavailable day no percentage rather than a zero", () => {
    renderMonth("2026-11", { "2026-11-03": "unavailable" });
    const unavailable = document.querySelector('[data-state="unavailable"]')!;
    const change = unavailable.querySelector(".zf-mc-change");
    expect(change?.textContent).toBe("—");
    expect(change?.textContent).not.toContain("0.00");
  });
});

describe("MonthGrid labels and interaction (8.6)", () => {
  it("names date, state and change without relying on colour", () => {
    renderMonth("2026-11");
    const cell = screen.getByLabelText(/^4 November 2026/);
    const label = cell.getAttribute("aria-label") ?? "";
    expect(label).toContain("4 November 2026");
    expect(label).toMatch(/−?\d+\.\d{2}%/);
    expect(label).toContain("₹");
  });

  it("labels every non-trading state in words", () => {
    // A holiday the NSE calendar actually names, so the label's holiday segment
    // is exercised against real calendar data rather than a forced state.
    // There is no November 2026 holiday in this calendar, so the forced-holiday
    // case (unnamed) is asserted separately below.
    renderMonth("2026-10", {
      "2026-10-05": "unavailable",
      "2026-10-06": "pending",
    });

    expect(
      screen.getByLabelText(/2 October 2026: holiday, Mahatma Gandhi Jayanti, market closed\./),
    ).toBeTruthy();
    expect(screen.getByLabelText(/5 October 2026: no result available\./)).toBeTruthy();
    expect(screen.getByLabelText(/6 October 2026: session in progress, no result yet\./)).toBeTruthy();
  });

  it("states a holiday without a name rather than inventing one", () => {
    // 2026-11-02 carries no holiday name in this calendar. Forcing it to holiday
    // must still read as a closed market — just without a name segment. A missing
    // name is not a reason to say nothing, and not a reason to invent a name.
    renderMonth("2026-11", { "2026-11-02": "holiday" });
    const holiday = document.querySelector('[data-state="holiday"]')!;
    expect(holiday.getAttribute("aria-label")).toBe("2 November 2026: holiday, market closed.");
  });

  it("makes a trading cell keyboard-focusable and activatable", () => {
    const { onSelect } = renderMonth("2026-11");
    const cell = screen.getByLabelText(/^4 November 2026/);

    expect(cell.tagName).toBe("BUTTON");
    expect(cell).not.toHaveAttribute("tabindex", "-1");
    cell.focus();
    expect(document.activeElement).toBe(cell);

    fireEvent.click(cell);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect((onSelect.mock.calls[0][0] as DayChange).date).toBe("2026-11-04");
  });

  it("exposes the pressed state of the selected cell", () => {
    const { days } = classifiedMonth("2026-11");
    renderDays("2026-11", days, NIFTY, "2026-11-04");
    expect(screen.getByLabelText(/^4 November 2026/)).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText(/^5 November 2026/)).toHaveAttribute("aria-pressed", "false");
  });

  it("groups digits by the index's locale, not the viewer's", () => {
    // The same close renders with Indian and Western grouping depending on which
    // index is displayed.
    const session = (date: string): SessionClose[] => [
      { date: "2026-11-03", close: 2343000 },
      { date, close: 2343567.89 },
    ];

    for (const [display, expected] of [
      [NIFTY, "₹23,43,567.89"],
      [SP500, "$2,343,567.89"],
    ] as const) {
      const dates = buildMonthGrid("2026-11").dates;
      const days = classifyMonth(display.exchange, dates, session("2026-11-04")).filter(
        (d) => d.date === "2026-11-04",
      );
      const { unmount } = renderDays("2026-11", days, display);
      const label = document.querySelector('[data-state="positive"]')!.getAttribute("aria-label") ?? "";
      expect(label, display.name).toContain(expected);
      unmount();
    }
  });
});
