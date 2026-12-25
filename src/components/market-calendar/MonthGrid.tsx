/**
 * The calendar grid: weekday headings plus Monday-first week rows.
 *
 * `buildMonthGrid` has already done the geometry (which slot holds which date, and
 * where the blanks go). This component's only job is to render that structure and
 * to hand each date its classified day. It never computes a weekday, a column or
 * a date of its own — if the alignment is ever wrong, the fault is in
 * `monthGrid.ts` where it is tested, not here.
 */

import type { DayChange } from "@/lib/market/calendarReturns";
import { buildMonthGrid, WEEKDAY_FULL_NAMES, WEEKDAY_HEADINGS } from "@/lib/market/monthGrid";
import { stepForDay, type HeatScale } from "@/lib/market/heatScale";
import type { IndexDisplay } from "@/lib/market/indexRegistry";
import { CalendarBlank, CalendarCell, CalendarMissing } from "./CalendarCell";

export interface MonthGridProps {
  month: string;
  days: readonly DayChange[];
  scale: HeatScale;
  display: IndexDisplay;
  selectedDate: string | null;
  onSelect: (day: DayChange) => void;
}

export const MonthGrid = ({ month, days, scale, display, selectedDate, onSelect }: MonthGridProps) => {
  const { weeks } = buildMonthGrid(month);
  const byDate = new Map(days.map((day) => [day.date, day]));

  return (
    <div className="zf-mc-grid-wrap">
      <div className="zf-mc-weekdays" aria-hidden="true">
        {WEEKDAY_HEADINGS.map((heading, column) => (
          <span
            key={heading}
            className={`zf-mc-weekday${column >= 5 ? " zf-mc-weekday--weekend" : ""}`}
            title={WEEKDAY_FULL_NAMES[column]}
          >
            {heading}
          </span>
        ))}
      </div>

      <div className="zf-mc-weeks" role="grid" aria-label={`Daily returns for ${display.name}`}>
        {weeks.map((week, index) => (
          <div className="zf-mc-week" role="row" key={week[0].date ?? `blank-week-${index}`}>
            {week.map((slot) => {
              if (slot.date === null) return <CalendarBlank key={`blank-${slot.column}`} />;
              const day = byDate.get(slot.date);
              if (!day) {
                // A date the classifier returned nothing for. Should not happen,
                // but showing a visible unavailable slot is honest where a blank
                // would hide the gap and a holiday would invent a fact.
                return <CalendarMissing key={slot.date} date={slot.date} display={display} />;
              }
              return (
                <CalendarCell
                  key={slot.date}
                  day={day}
                  step={stepForDay(day, scale)}
                  display={display}
                  selected={day.date === selectedDate}
                  onSelect={onSelect}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export default MonthGrid;
