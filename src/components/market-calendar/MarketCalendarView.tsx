/**
 * The Market Calendar view.
 *
 * This is the container the whole feature was built toward: it owns the index,
 * the month and the selection, and hands the derived month to the pieces that
 * render it. Everything else in the feature is presentational, which is why this
 * file holds the only `useState`.
 *
 * Three decisions are made here and nowhere else.
 *
 * **The index resolves once.** A single `resolveIndexDisplay` call produces the
 * `IndexDisplay` that every child receives, so the currency, the digit grouping,
 * the locale and the exchange calendar cannot disagree with one another —
 * switching the index is what changes all four together.
 *
 * **The selection is dropped when the context changes.** A selection made in
 * November means nothing in December, or under another index, so moving month or
 * index clears it rather than leaving a detail panel describing a date that is no
 * longer on the grid.
 *
 * **Month and index survive a close.** Closing the detail panel is a change of
 * selection, not of context. The panel takes an `onClose` callback and owns no
 * context of its own, which is why it cannot reset either one.
 *
 * Nothing here invents data. While a month loads it renders a skeleton; an
 * unavailable index is stated rather than drawn as a month of closed days; and an
 * empty month is reported without a retry that could not help.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarRange } from "lucide-react";
import { useIndexHistory, currentMonthForExchange } from "@/hooks/useIndexHistory";
import {
  classifyMonth,
  computeMonthSummary,
  type DayChange,
} from "@/lib/market/calendarReturns";
import { buildHeatScale } from "@/lib/market/heatScale";
import {
  DEFAULT_INDEX_ID,
  INDEX_DISPLAY,
  resolveIndexDisplay,
  type IndexDisplay,
} from "@/lib/market/indexRegistry";
import { monthDates, nextMonth, previousMonth } from "@/lib/market/monthMath";
import { CalendarLoading, CalendarNotice } from "./CalendarStates";
import { IndexSelector } from "./IndexSelector";
import { Legend } from "./Legend";
import { MonthGrid } from "./MonthGrid";
import { MonthNav } from "./MonthNav";
import { MonthSummaryPanel } from "./MonthSummaryPanel";
import { SessionDetail } from "./SessionDetail";
import { MobileDetailSheet } from "./MobileDetailSheet";

export interface MarketCalendarViewProps {
  /** Starts the view on this index. Falls back to the registry's default. */
  initialIndexId?: string;
  /** Rendered above the controls, matching the neighbouring Analytics panels. */
  title?: string;
  description?: string;
  /** Called with the index and month on screen whenever either changes. */
  onContextChange?: (context: { indexId: string; month: string }) => void;
  /**
   * When false, the title and description are omitted (a host card supplies
   * its own heading); the index/currency/exchange scope line is kept.
   */
  showHeading?: boolean;
}

/**
 * Shown when an unknown index id reaches the view.
 *
 * The view cannot render a month without an index, and it must not borrow
 * another index's currency or calendar to do it, so the notice is given a
 * neutral display whose only job is to carry a name and a locale.
 */
const UNKNOWN_DISPLAY: IndexDisplay = {
  id: "",
  name: "this index",
  shortName: "—",
  currency: "",
  exchange: "NSE",
  locale: "en-US",
};

export const MarketCalendarView = ({
  initialIndexId = DEFAULT_INDEX_ID,
  title = "Market Calendar",
  description = "How each index moved, day by day.",
  onContextChange,
  showHeading = true,
}: MarketCalendarViewProps) => {
  // Resolved once. `initialIndexId` may be anything, so an unregistered id falls
  // back to a real index rather than rendering a broken shell — the fallback is
  // a fix to the input, not a silent second source of the index's identity.
  const [indexId, setIndexId] = useState(() =>
    resolveIndexDisplay(initialIndexId) ? initialIndexId : DEFAULT_INDEX_ID,
  );

  const display = resolveIndexDisplay(indexId) ?? UNKNOWN_DISPLAY;

  // The month defaults to the index's own current month, so the grid opens on a
  // month that has sessions rather than on the viewer's calendar month, which
  // can be a day or more out of step with the exchange.
  const [month, setMonth] = useState(() => currentMonthForExchange(display.exchange));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const currentMonth = currentMonthForExchange(display.exchange);

  useEffect(() => {
    onContextChange?.({ indexId, month });
  }, [onContextChange, indexId, month]);

  /**
   * A month's first trading day needs the previous month to resolve a baseline
   * (design D4). Only this view can decide that it is needed, because whether the
   * first trading day of the month is the month's first *date* depends on the
   * calendar — so the neighbour is requested whenever the month is not the
   * earliest the exchange could have, and the hook de-duplicates the repeat.
   */
  const requiresNeighbour = true;
  const history = useIndexHistory(indexId, month, { requiresNeighbour });

  const dates = useMemo(() => monthDates(month), [month]);

  /**
   * The month as classified days.
   *
   * The neighbour's sessions are passed as a lead-in, never merged into the
   * month: `classifyMonth` maps over this month's dates only, so nothing from
   * the previous month can appear in the grid — the neighbour exists solely to
   * give the month's first session a baseline to measure from.
   */
  const days = useMemo<DayChange[]>(
    () =>
      classifyMonth(display.exchange, dates, [
        ...history.neighbourSessions,
        ...history.sessions,
      ]),
    [display.exchange, dates, history.neighbourSessions, history.sessions],
  );

  // Built from the month's own days, so the ramp matches what is on screen, and
  // bounded per month so a quiet month still shows distinguishable steps.
  const scale = useMemo(() => buildHeatScale(days), [days]);

  const summary = useMemo(
    () => computeMonthSummary(display.exchange, month, days),
    [display.exchange, month, days],
  );

  const selected = useMemo(
    () => (selectedDate ? (days.find((day) => day.date === selectedDate) ?? null) : null),
    [days, selectedDate],
  );

  // Changing either context drops the selection, so the panel can never describe
  // a date that is no longer on the grid.
  const changeIndex = useCallback((next: string) => {
    setIndexId(next);
    setSelectedDate(null);
  }, []);

  const changeMonth = useCallback((next: string) => {
    setMonth(next);
    setSelectedDate(null);
  }, []);

  const closeDetail = useCallback(() => setSelectedDate(null), []);

  const { status } = history;
  // The controls are inert while a month is in flight, so a click cannot queue a
  // second month against an index whose data has not landed yet.
  const loading = status === "loading";

  return (
    <div className="zf-mc" data-index={indexId} data-month={month}>
      <header className="zf-mc-head">
        {showHeading && (
          <div className="zf-mc-head-text">
            <h2 className="zf-mc-title">
              <CalendarRange className="zf-mc-title-icon" size={15} aria-hidden="true" />
              {title}
            </h2>
            <p className="zf-mc-desc">{description}</p>
          </div>
        )}
        <p className="zf-mc-scope">
          {display.name} · {display.currency} · {display.exchange}
        </p>
      </header>

      <div className="zf-mc-bar">
        <IndexSelector
          options={INDEX_DISPLAY}
          selectedId={indexId}
          onSelect={changeIndex}
          disabled={loading}
        />
        <span className="zf-mc-bar-spacer" />
        <MonthNav
          month={month}
          currentMonth={currentMonth}
          display={display}
          disabled={loading}
          onPrevious={() => changeMonth(previousMonth(month))}
          onNext={() => changeMonth(nextMonth(month))}
          onCurrent={() => changeMonth(currentMonth)}
        />
      </div>

      {status === "unauthenticated" ? (
        <CalendarNotice
          kind="unauthenticated"
          display={display}
          message={history.error ?? "Sign in to view index history."}
        />
      ) : status === "email-unverified" ? (
        <CalendarNotice
          kind="email-unverified"
          display={display}
          message={history.error ?? "Verify your email address to view index history."}
        />
      ) : status === "rate-limited" ? (
        <CalendarNotice
          kind="rate-limited"
          display={display}
          message={history.error}
          onRetry={history.retry}
        />
      ) : status === "error" ? (
        <CalendarNotice
          kind="error"
          display={display}
          message={history.error}
          onRetry={history.retry}
        />
      ) : status === "loading" ? (
        <CalendarLoading />
      ) : status === "empty" ? (
        // An empty month is a fact, not a failure: no retry is offered, because
        // asking again would return the same nothing.
        <CalendarNotice kind="empty" display={display} />
      ) : (
        <>
          {status === "stale" && (
            <CalendarNotice
              kind="stale"
              display={display}
              message={history.error}
              onRetry={history.retry}
            />
          )}
          <div className="zf-mc-main">
            <div className="zf-mc-grid-col">
              <MonthGrid
                month={month}
                days={days}
                scale={scale}
                display={display}
                selectedDate={selectedDate}
                onSelect={(day) => setSelectedDate(day.date)}
              />
              <Legend />
            </div>
            <div className="zf-mc-side-col">
              <MonthSummaryPanel summary={summary} display={display} />
              {/*
                The detail is a sibling of the summary in the side column, which
                is the "properly allocated side panel" the layout calls for: it
                cannot cover a cell, because the grid occupies the other column
                outright. It used to be a child of `.zf-mc`, placed after both
                columns at full panel width and sticky, so it tracked the scroll
                and covered the last calendar rows.

                The column is the right home rather than the space under the
                grid: the summary is shorter than the calendar, so a panel here
                fills space that would otherwise sit empty, and opening a day
                never pushes the calendar down out from under the pointer.
                `SessionDetail` renders its own empty state, so nothing extra is
                needed when no day is selected.
              */}
              <SessionDetail day={selected} display={display} onClose={closeDetail} />
            </div>
          </div>
        </>
      )}

      {/*
        Mobile: the same detail, presented as a bottom sheet. `MobileDetailSheet`
        decides which surface to show from the viewport, so the two presentations
        cannot drift in what they say — only in how they are framed.
      */}
      <MobileDetailSheet
        open={selected !== null}
        onClose={closeDetail}
        title={selected ? display.name : undefined}
      >
        {selected && <SessionDetail day={selected} display={display} onClose={closeDetail} />}
      </MobileDetailSheet>
    </div>
  );
};

export default MarketCalendarView;
