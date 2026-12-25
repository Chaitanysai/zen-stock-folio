/**
 * Month navigation: previous, next, and a jump back to the current month.
 *
 * The component owns no state and computes no month of its own. `previousMonth`
 * and `nextMonth` come from `monthMath` so the December↔January rollover is
 * handled in one tested place rather than by string arithmetic at the call site,
 * and `currentMonth` is passed in already resolved against the *exchange's*
 * timezone — a viewer in London looking at the S&P 500 must land on New York's
 * current month, not their own.
 *
 * Next is disabled at the exchange's current month. There is no useful future:
 * `/api/index-history` has no sessions there, so offering the step would let the
 * user navigate into an empty grid and mistake it for broken data.
 */

import { formatMonth } from "@/lib/market/calendarFormat";
import type { IndexDisplay } from "@/lib/market/indexRegistry";

export interface MonthNavProps {
  month: string;
  currentMonth: string;
  display: IndexDisplay;
  onPrevious: () => void;
  onNext: () => void;
  onCurrent: () => void;
  disabled?: boolean;
}

export const MonthNav = ({
  month,
  currentMonth,
  display,
  onPrevious,
  onNext,
  onCurrent,
  disabled = false,
}: MonthNavProps) => {
  const atCurrent = month >= currentMonth;
  const heading = formatMonth(month, display.locale);

  return (
    <div className="zf-mc-nav">
      <button
        type="button"
        className="zf-mc-nav-btn"
        aria-label="Previous month"
        disabled={disabled}
        onClick={onPrevious}
      >
        <span aria-hidden="true">‹</span>
      </button>

      <h2 className="zf-mc-month" aria-live="polite">
        {heading}
      </h2>

      <button
        type="button"
        className="zf-mc-nav-btn"
        aria-label="Next month"
        // A future month can hold no sessions, so the step is not offered.
        disabled={disabled || atCurrent}
        onClick={onNext}
      >
        <span aria-hidden="true">›</span>
      </button>

      <button
        type="button"
        className="zf-mc-today"
        disabled={disabled || atCurrent}
        onClick={onCurrent}
      >
        Current month
      </button>
    </div>
  );
};

export default MonthNav;
