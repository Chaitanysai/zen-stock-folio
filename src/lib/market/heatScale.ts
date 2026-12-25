/**
 * Heat intensity for calendar cells.
 *
 * The scale maps a signed daily percentage change to one of five steps:
 *
 *     −2  −1   0  +1  +2
 *
 * **Why sign is carried in the step rather than in a separate colour.** A
 * +0.8% session and a −0.8% session are the same size and the opposite meaning.
 * Collapsing them onto one intensity axis and encoding direction only in hue
 * would make the two indistinguishable to anyone who cannot separate the red
 * and green hues, so the step itself takes the sign: positive steps and
 * negative steps can never render as the same class or the same legend entry.
 *
 * **Why the magnitude is bounded.** A month holding one −6% day and twenty
 * ±0.4% days would, under a linear scale against the month's own maximum, paint
 * nineteen of those days as visually indistinguishable near-zero and one as
 * full saturation. The step is therefore driven by a *clamped percentile of the
 * month's own observed magnitudes*, so a single outlier cannot flatten the rest
 * of the month, while that outlier still renders as the strongest step. When a
 * month is uniformly quiet the percentile is small and ordinary days still read
 * as ordinary rather than being normalised up into false drama.
 *
 * The percentile is computed from the month's own classified magnitudes only.
 * It is deliberately *not* a cross-month or cross-index constant: a 1% day means
 * different things to the NIFTY 50 and to the NASDAQ Composite, and the grid
 * shows one month at a time.
 */

import type { DayChange } from "./calendarReturns";

/** A cell's intensity step. Zero is the neutral step; the sign carries direction. */
export type HeatStep = -2 | -1 | 0 | 1 | 2;

/** Everything the grid needs to paint one cell, derived once per month. */
export interface HeatScale {
  /**
   * The clamped magnitude that maps to the strongest step. Exposed so a legend
   * or tooltip can state the month's own scale rather than an invented constant.
   */
  bound: number;
  /** Classifies one signed percentage into a step. */
  stepFor: (percent: number) => HeatStep;
  /** The clamped magnitude a step's inner (weakest) edge represents. */
  thresholdFor: (step: HeatStep) => number;
}

/**
 * Percentile of the month's magnitudes used as the upper bound.
 *
 * 0.9 rather than 1.0 so a single outsized session (or two) cannot stretch the
 * axis and flatten every ordinary day; rather than 0.75 so a month that is
 * genuinely volatile is not compressed into the top steps.
 */
export const HEAT_PERCENTILE = 0.9;

/**
 * Floor on the bound, in percent.
 *
 * Below this a month is so quiet that stepping it would present sub-0.1% noise
 * as a directional signal. A floor keeps "unchanged-looking" days unchanged.
 */
export const HEAT_MIN_BOUND = 0.25;

/**
 * Floor on a change that may be given a non-neutral step, in percent.
 *
 * Distinct from `HEAT_MIN_BOUND`. The bound is how the month's *strongest*
 * steps are laid out; this is the level below which a day is simply flat. A
 * month every one of whose sessions moved 0.01% is a quiet month, and painting
 * those days as directional would report noise as signal — the bound alone
 * cannot prevent that, because the inner step's edge is bound/2, which sits
 * under any sane bound. So the floor is applied to the step, not to the bound.
 */
export const HEAT_MIN_STEP_PERCENT = 0.15;

/** Percent of a change that rounds to the neutral step. */
export const HEAT_NEUTRAL_EPSILON = 0.005;

const round = (value: number, places: number): number => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

/** Linear-interpolated percentile over an ascending list of magnitudes. */
const percentileOf = (sortedAscending: readonly number[], fraction: number): number => {
  if (sortedAscending.length === 0) return 0;
  if (sortedAscending.length === 1) return sortedAscending[0];
  const position = fraction * (sortedAscending.length - 1);
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sortedAscending[lower];
  const weight = position - lower;
  return sortedAscending[lower] * (1 - weight) + sortedAscending[upper] * weight;
};

/**
 * Builds the heat scale for a month's classified days.
 *
 * Magnitudes are taken only from days that actually carry a change — the
 * weekend, holiday, unavailable and pending states contribute nothing, so a
 * month with many holidays is not treated as a quiet month.
 */
export const buildHeatScale = (days: readonly DayChange[]): HeatScale => {
  const magnitudes = days
    .map((day) => day.percent)
    .filter((percent): percent is number => percent !== null && Number.isFinite(percent))
    .map(Math.abs)
    .sort((a, b) => a - b);

  const raw = percentileOf(magnitudes, HEAT_PERCENTILE);
  const bound = Math.max(HEAT_MIN_BOUND, raw);

  const thresholdFor = (step: HeatStep): number => {
    // Step edges sit at 0, ¼, ½ and ¾ of the bound; the legend prints them.
    const magnitude = Math.abs(step);
    if (magnitude <= 0) return 0;
    if (magnitude >= 2) return bound;
    return round((bound * magnitude) / 2, 4);
  };

  const stepFor = (percent: number): HeatStep => {
    if (!Number.isFinite(percent)) return 0;
    const magnitude = Math.abs(percent);
    if (magnitude < HEAT_NEUTRAL_EPSILON) return 0;
    // A move too small to mean anything is flat however quiet the month is.
    if (magnitude < HEAT_MIN_STEP_PERCENT) return 0;
    // Half of the bound is the boundary between the inner and outer steps, so a
    // move at exactly the middle of the month's range earns the stronger step.
    const intense = magnitude >= bound / 2;
    const step = intense ? 2 : 1;
    return (percent > 0 ? step : -step) as HeatStep;
  };

  return { bound: round(bound, 4), stepFor, thresholdFor };
};

/**
 * The step for one classified day, or null when the day has no intensity.
 *
 * Null is returned for every non-trading and no-data state — including
 * `unavailable`, which must not be painted as a flat or neutral session, and
 * `future`, which has no session to have performed. A day with no intensity
 * must never inherit a performance colour from a neighbouring state.
 */
export const stepForDay = (day: DayChange, scale: HeatScale): HeatStep | null => {
  if (day.state === "weekend" || day.state === "holiday") return null;
  if (day.state === "unavailable" || day.state === "pending") return null;
  if (day.state === "future") return null;
  if (day.percent === null) return null;
  return scale.stepFor(day.percent);
};

/**
 * A stable, human-readable class suffix for a step.
 *
 * `pos-2` / `neg-1` / `flat` — appended to `zf-mc-cell--` by the grid. Named
 * here so the class name and the legend key are produced by one function and
 * cannot disagree.
 */
export const heatStepKey = (step: HeatStep): string =>
  step === 0 ? "flat" : step > 0 ? `pos-${step}` : `neg-${Math.abs(step)}`;

/** Every step, strongest negative first, for legend rendering and tests. */
export const HEAT_STEPS: readonly HeatStep[] = [-2, -1, 0, 1, 2] as const;
