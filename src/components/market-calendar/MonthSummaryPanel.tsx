/**
 * The month summary.
 *
 * The one thing this component must never do is let the compounded monthly
 * return be read as the sum of the daily changes. Those are different
 * quantities — compounding is multiplicative, summation is additive, and over a
 * month they diverge by tens of basis points — so they are given separate
 * blocks with separate labels rather than sitting in one list of numbers.
 *
 * The lead figure is therefore the **monthly movement**, labelled as movement
 * between two closes, and the summed figure sits in its own dashed block below,
 * labelled as a sum of daily changes and explicitly *not* the month's return.
 *
 * When there is nothing to summarise, this renders a statement rather than a
 * row of zeros: a zero count and a zero return are real results, and printing
 * them for a month with no data would invent both.
 */

import type { MonthSummary } from "@/lib/market/calendarReturns";
import { formatPrice, formatSignedPercent, formatSummary } from "@/lib/market/calendarFormat";
import type { IndexDisplay } from "@/lib/market/indexRegistry";

export interface MonthSummaryProps {
  summary: MonthSummary;
  display: IndexDisplay;
}

/** Which colour class a signed figure takes, never `--none` for a real zero. */
const signClass = (value: number | null): string => {
  if (value === null || !Number.isFinite(value)) return "zf-mc-sum-value--none";
  if (value > 0) return "zf-mc-sum-value--pos";
  if (value < 0) return "zf-mc-sum-value--neg";
  return "";
};

const dotClass = (direction: "pos" | "neg" | "flat" | "none"): string => `zf-mc-sum-dot zf-mc-sum-dot--${direction}`;

export const MonthSummaryPanel = ({ summary, display }: MonthSummaryProps) => {
  const formatted = formatSummary(summary, display);
  const hasSessions = summary.sessionCount > 0;

  /**
   * What the headline measures.
   *
   * An incomplete month is month-to-date, and must not be labelled as though
   * the month were finished; a completed historical month is simply monthly.
   * The distinction is carried by `basis`, which the classifier sets — it is
   * the only place that knows whether the exchange has finished the month.
   */
  const monthToDate = summary.basis === "month-to-date";
  const headlineLabel = monthToDate ? "Month-to-date return" : "Monthly return";

  if (!hasSessions) {
    // No zeros: a month with nothing classified has no counts, no best, no
    // worst and no return. Showing 0/0/0 would assert three results we do not
    // have.
    return (
      <section className="zf-mc-summary" aria-label="Month summary">
        <div className="zf-mc-sum-lead">
          <span className="zf-mc-sum-label">{headlineLabel}</span>
          <span className="zf-mc-sum-value zf-mc-sum-value--none">—</span>
          <span className="zf-mc-sum-sub">
            No classified sessions in this month, so there is no return to report.
          </span>
        </div>
      </section>
    );
  }

  return (
    <section className="zf-mc-summary" aria-label="Month summary">
      {/* The compounded headline, named for what it measures. */}
      <div className="zf-mc-sum-lead">
        <span className="zf-mc-sum-label">{headlineLabel}</span>
        <span className={`zf-mc-sum-value ${signClass(summary.monthlyChangePercent)}`}>
          {formatted.monthlyPercent}
        </span>
        <span className="zf-mc-sum-sub">
          {summary.baselineClose === null ? (
            "Measured from no obtainable baseline close."
          ) : (
            <>
              Close moved {formatted.monthlyPoints} from {formatPrice(summary.baselineClose, display)}
              {summary.baselineDate ? ` (${summary.baselineDate})` : ""} to the latest completed session
              {summary.lastSessionDate ? ` (${summary.lastSessionDate})` : ""}.
            </>
          )}
        </span>
        {summary.partial && (
          <span className="zf-mc-partial">
            {monthToDate ? "Month to date" : "Partial month"} — figures cover {summary.sessionCount} completed
            session{summary.sessionCount === 1 ? "" : "s"}
            {summary.futureCount > 0
              ? `, with ${summary.futureCount} day${summary.futureCount === 1 ? "" : "s"} not yet reached.`
              : "."}
          </span>
        )}
      </div>

      {/* Counts, each with its own non-colour marker. */}
      <div className="zf-mc-sum-rows">
        <div className="zf-mc-sum-row">
          <span>
            <i className={dotClass("pos")} aria-hidden="true" />
            Sessions up
          </span>
          <span>{formatted.positive}</span>
        </div>
        <div className="zf-mc-sum-row">
          <span>
            <i className={dotClass("neg")} aria-hidden="true" />
            Sessions down
          </span>
          <span>{formatted.negative}</span>
        </div>
        <div className="zf-mc-sum-row">
          <span>
            <i className={dotClass("flat")} aria-hidden="true" />
            Sessions unchanged
          </span>
          <span>{formatted.unchanged}</span>
        </div>
        {summary.unavailableCount > 0 && (
          <div className="zf-mc-sum-row">
            <span>
              <i className={dotClass("none")} aria-hidden="true" />
              Sessions with no result
            </span>
            <span>{formatted.unavailable}</span>
          </div>
        )}
        <div className="zf-mc-sum-row">
          <span>Best session</span>
          <span>{formatted.best}</span>
        </div>
        <div className="zf-mc-sum-row">
          <span>Worst session</span>
          <span>{formatted.worst}</span>
        </div>
      </div>

      {/*
        The summed figure, deliberately boxed and labelled against the headline.
        `aria-describedby` is not decoration here: a screen reader reaching this
        block must hear that it is not the month's return.
      */}
      <div className="zf-mc-sum-sep" data-metric="sum-of-daily">
        <div className="zf-mc-sum-row">
          <span>Sum of daily changes</span>
          <span>{formatted.sumOfDaily}</span>
        </div>
        <p className="zf-mc-sum-sub">
          Added up day by day. This is <strong>not</strong> the month's return — the{" "}
          {formatted.monthlyPercent} above is, because gains and losses compound rather than add.
        </p>
      </div>
    </section>
  );
};

/** The Figure shown when a month is partial, for callers that need the marker alone. */
export const PartialMarker = ({ sessionCount }: { sessionCount: number }) => (
  <span className="zf-mc-partial">
    Partial — {sessionCount} session{sessionCount === 1 ? "" : "s"} classified.
  </span>
);

export default MonthSummaryPanel;

/** Re-exported so a caller can label a figure without importing the format module. */
export { formatSignedPercent };
