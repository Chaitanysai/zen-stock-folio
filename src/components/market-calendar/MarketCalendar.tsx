/**
 * Market Calendar section (parity item H-11), framed in the C2 card system.
 *
 * Restored from the pre-release lineage (`b37a98a~1`). The month grid, summary
 * and session detail are the original `MarketCalendarView`; this wrapper adds
 * the C2 card chrome and a measured-coverage line.
 *
 * Data honesty: every close comes from `/api/index-history` (the server's
 * Yahoo daily series). Nothing is interpolated: a trading day with no close is
 * `unavailable`, an unreachable upstream renders the view's error notice, and
 * the coverage line states only the first and last dates the server actually
 * returned for the month on screen. Holiday names come from the checked-in
 * exchange tables, whose per-year coverage is stated rather than assumed.
 */

import { useState } from "react";
import { MarketCalendarView } from "./MarketCalendarView";
import { useIndexHistory, currentMonthForExchange } from "@/hooks/useIndexHistory";
import { DEFAULT_INDEX_ID, resolveIndexDisplay } from "@/lib/market/indexRegistry";
import { getCalendarCoverage } from "@/lib/market/tradingCalendar";

interface ViewContext {
  indexId: string;
  month: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** "4 Nov 2026" for a `YYYY-MM-DD` calendar date, with no timezone shift. */
const formatDay = (date: string): string => {
  const [year, month, day] = date.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
};

/**
 * The coverage line for the month on screen. It reads the same React Query
 * cache entry the view renders from (same key, de-duplicated), so it cannot
 * describe a different payload than the grid.
 */
const CoverageLine = ({ indexId, month }: ViewContext) => {
  const display = resolveIndexDisplay(indexId);
  const history = useIndexHistory(indexId, month);
  if (!display) return null;

  const year = Number(month.slice(0, 4));
  const calendarCoverage = getCalendarCoverage(display.exchange, year);
  const calendarNote =
    calendarCoverage === "verified"
      ? ""
      : calendarCoverage === "provisional"
        ? ` The ${display.exchange} ${year} holiday list is provisional, so a closed day it does not name shows as unavailable, not as a holiday.`
        : ` No ${display.exchange} holiday list is configured for ${year}, so closed weekdays show as unavailable.`;

  let dataNote: string;
  if (history.status === "loading") {
    dataNote = "Loading daily closes.";
  } else if (history.sessions.length > 0) {
    const first = history.sessions[0].date;
    const last = history.sessions[history.sessions.length - 1].date;
    const count = history.sessions.length;
    dataNote =
      `Coverage: ${count} session${count === 1 ? "" : "s"}, ${formatDay(first)} to ${formatDay(last)}.` +
      (history.stale ? " Served from cache because the provider was unreachable." : "");
  } else if (history.status === "empty") {
    dataNote = "The provider returned no sessions for this month.";
  } else {
    dataNote = "No daily closes are available for this month.";
  }

  return (
    <p className="c2-coverage zf-mc-coverage" role="status" aria-live="polite">
      {display.name} daily closes from the market-data provider. {dataNote}
      {calendarNote}
    </p>
  );
};

export default function MarketCalendar() {
  const [context, setContext] = useState<ViewContext>(() => ({
    indexId: DEFAULT_INDEX_ID,
    month: currentMonthForExchange(resolveIndexDisplay(DEFAULT_INDEX_ID)?.exchange ?? "NSE"),
  }));

  return (
    <section className="zf-card zf-mc-card" aria-labelledby="zf-mc-section-title">
      <div className="zf-card-head">
        <div>
          <h2 className="zf-card-title" id="zf-mc-section-title">Market Calendar</h2>
          <p className="zf-mc-desc">Each trading day's close against the previous session's close.</p>
        </div>
      </div>
      <CoverageLine indexId={context.indexId} month={context.month} />
      <div className="zf-mc-card-body">
        <MarketCalendarView showHeading={false} onContextChange={setContext} />
      </div>
    </section>
  );
}
