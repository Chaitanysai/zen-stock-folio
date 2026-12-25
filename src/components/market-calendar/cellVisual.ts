import type { DayChange, DayState } from "@/lib/market/calendarReturns";
import { heatStepKey, type HeatStep } from "@/lib/market/heatScale";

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
