/**
 * Market-calendar grid primitives.
 *
 * These are the leaf pieces the calendar composes: one weekday heading row, one
 * week row, one cell, and one blank slot. They exist as separate components
 * because each has a state of its own that the parent should not have to restate
 * — a blank is inert, a non-trading cell is not activatable, a trading cell is a
 * real button.
 *
 * **Every state maps to a class that is backed by a `dashboard.css` token.** No
 * colour is written here. `cellStateClass` is the single place a day state
 * becomes a class name, and `cellsByState.test.tsx` asserts that every one of the
 * seven states produces a class that the stylesheet actually defines and that
 * none of them collapses into another.
 */

import type { DayChange } from "@/lib/market/calendarReturns";
import { type HeatStep } from "@/lib/market/heatScale";
import { cellLabel, formatSignedPercent } from "@/lib/market/calendarFormat";
import type { IndexDisplay } from "@/lib/market/indexRegistry";

import { cellVisual, cellVisualClass, isInert, dayNumber } from "./cellVisual";

export interface CalendarCellProps {
  day: DayChange;
  step: HeatStep | null;
  display: IndexDisplay;
  selected: boolean;
  onSelect: (day: DayChange) => void;
}

/**
 * One dated cell.
 *
 * A trading day is a real `button` so it is keyboard-reachable and activatable;
 * a weekend is a non-interactive element because it has nothing to open. The
 * accessible name carries date, state and change in words, so the cell is
 * understandable with colour ignored — which is the point of having one.
 */
export const CalendarCell = ({ day, step, display, selected, onSelect }: CalendarCellProps) => {
  const visual = cellVisual(day, step);
  const className = `zf-mc-cell ${cellVisualClass(visual)}`;
  const label = cellLabel(day, display);
  const showsPercent =
    visual !== "weekend" && visual !== "holiday" && visual !== "pending" && visual !== "future";

  const change =
    showsPercent && day.percent !== null ? formatSignedPercent(day.percent) : day.state === "unavailable" ? "—" : null;

  if (isInert(day.state)) {
    return (
      <div className={className} role="gridcell" aria-label={label} data-state={day.state}>
        <span className="zf-mc-day" aria-hidden="true">
          {dayNumber(day.date)}
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={className}
      role="gridcell"
      aria-label={label}
      aria-pressed={selected}
      data-state={day.state}
      data-heat={step === null ? "none" : String(step)}
      onClick={() => onSelect(day)}
    >
      <span className="zf-mc-day" aria-hidden="true">
        {dayNumber(day.date)}
      </span>
      {change !== null && (
        <span className="zf-mc-change" aria-hidden="true">
          {change}
        </span>
      )}
    </button>
  );
};

/**
 * A leading or trailing slot that keeps the first of the month under its true
 * weekday. It carries no state and is not reachable — there is no date here.
 */
export const CalendarBlank = () => <div className="zf-mc-cell zf-mc-blank" aria-hidden="true" />;

/**
 * A dated slot the classifier returned nothing for.
 *
 * This should not happen, but rendering it as blank would hide the gap and
 * rendering it as non-trading would invent a fact. It is drawn as a plain
 * unavailable cell so the gap is visible.
 */
export const CalendarMissing = ({ date, display }: { date: string; display: IndexDisplay }) => (
  <div className="zf-mc-cell zf-mc-cell--unavailable" role="gridcell" data-state="unavailable">
    <span className="zf-mc-day" aria-hidden="true">
      {dayNumber(date)}
    </span>
    <span className="zf-mc-sr-only">No result available for {date}.</span>
  </div>
);
