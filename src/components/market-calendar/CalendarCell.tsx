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

import type { DayChange, DayState } from "@/lib/market/calendarReturns";
import { heatStepKey, type HeatStep } from "@/lib/market/heatScale";
import { cellLabel, formatSignedPercent } from "@/lib/market/calendarFormat";
import type { IndexDisplay } from "@/lib/market/indexRegistry";

/**
 * The complete set of visual classes one cell can carry, besides selection.
 *
 * `flat` covers both the classified-unchanged state and the neutral heat step:
 * a session that moved 0.01% and a session that did not move are both genuinely
 * flat, and the stylesheet gives them one treatment on purpose.
 */
export type CellVisual =
  | "pos-1"
  | "pos-2"
  | "neg-1"
  | "neg-2"
  | "flat"
  | "weekend"
  | "holiday"
  | "unavailable"
  | "pending"
  | "future";

/**
 * Maps a classified day and its heat step to a visual class.
 *
 * The non-trading and no-data states win over any heat step: a holiday that
 * happens to carry a close is still a holiday, and an unavailable day has no
 * step to show. That ordering is the whole reason this function takes both.
 */
export const cellVisual = (day: DayChange, step: HeatStep | null): CellVisual => {
  switch (day.state) {
    case "weekend":
      return "weekend";
    case "holiday":
      return "holiday";
    case "unavailable":
      return "unavailable";
    case "pending":
      return "pending";
    case "future":
      return "future";
    default:
      break;
  }
  if (step === null) return day.state === "unchanged" ? "flat" : "unavailable";
  return heatStepKey(step) as CellVisual;
};

/** The class `dashboard.css` provides for each visual. */
export const cellVisualClass = (visual: CellVisual): string => `zf-mc-cell--${visual}`;

/** Convenience: a day's class in one call. */
export const cellStateClass = (day: DayChange, step: HeatStep | null): string =>
  cellVisualClass(cellVisual(day, step));

/** States whose cell cannot be opened — there is no session result to show. */
export const isInert = (state: DayState): boolean => state === "weekend" || state === "future";

/** The day number shown in a cell's corner. */
export const dayNumber = (date: string): string => date.slice(8, 10).replace(/^0/, "");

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
