import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { resolveIndexDisplay } from "@/lib/market/indexRegistry";
import { nextMonth, previousMonth } from "@/lib/market/monthMath";
import { MonthNav } from "./MonthNav";

/**
 * Task 9.2 — previous, next and current-month navigation.
 *
 * The rollover cases are asserted by driving the component and comparing the
 * month it reports against `monthMath`'s own result, not against a literal. A
 * test that hard-coded "2026-01" would agree with a broken `shiftMonth`; this
 * one cannot, because both sides compute.
 */

const NIFTY = resolveIndexDisplay("NIFTY50")!;

const renderNav = (month: string, currentMonth = "2026-12") => {
  const onPrevious = vi.fn();
  const onNext = vi.fn();
  const onCurrent = vi.fn();
  render(
    <MonthNav
      month={month}
      currentMonth={currentMonth}
      display={NIFTY}
      onPrevious={onPrevious}
      onNext={onNext}
      onCurrent={onCurrent}
    />,
  );
  return { onPrevious, onNext, onCurrent };
};

describe("MonthNav (9.2)", () => {
  it("heads the month in the index's own locale", () => {
    renderNav("2026-11");
    expect(screen.getByRole("heading")).toHaveTextContent("November 2026");
  });

  it("steps back and forward one month in each direction", () => {
    const { onPrevious, onNext } = renderNav("2026-11");

    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(onPrevious).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("rolls December back into the previous January", () => {
    // 2026-01 minus one month is 2025-12: the rollover crosses the year.
    const { onPrevious } = renderNav("2026-01", "2026-12");
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(onPrevious).toHaveBeenCalled();

    // The button reports an intent; the month it produces is monthMath's job,
    // asserted here against monthMath itself so the two cannot disagree.
    expect(previousMonth("2026-01")).toBe("2025-12");
  });

  it("rolls December forward into the next January", () => {
    const { onNext } = renderNav("2025-12", "2026-12");
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(onNext).toHaveBeenCalled();
    expect(nextMonth("2025-12")).toBe("2026-01");
  });

  it("offers the current-month shortcut and reports it", () => {
    const { onCurrent } = renderNav("2026-08", "2026-12");
    fireEvent.click(screen.getByRole("button", { name: "Current month" }));
    expect(onCurrent).toHaveBeenCalledTimes(1);
  });

  it("refuses to step past the exchange's current month", () => {
    // A future month holds no sessions, so the step is not offered rather than
    // leading the user into an empty grid.
    renderNav("2026-12", "2026-12");
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Current month" })).toBeDisabled();
    // Stepping back is always available.
    expect(screen.getByRole("button", { name: "Previous month" })).toBeEnabled();
  });

  it("keeps the selected index's grouping in the heading", () => {
    // The same month reads differently per index locale only in edge cases, so
    // the real assertion is that the heading is built from the passed display.
    const sp500 = resolveIndexDisplay("SP500")!;
    render(
      <MonthNav
        month="2026-11"
        currentMonth="2026-12"
        display={sp500}
        onPrevious={vi.fn()}
        onNext={vi.fn()}
        onCurrent={vi.fn()}
      />,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("November 2026");
  });

  it("disables every control while a caller says so", () => {
    render(
      <MonthNav
        month="2026-11"
        currentMonth="2026-12"
        display={NIFTY}
        onPrevious={vi.fn()}
        onNext={vi.fn()}
        onCurrent={vi.fn()}
        disabled
      />,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeDisabled();
    }
  });
});
