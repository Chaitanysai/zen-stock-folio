/**
 * The session detail panel.
 *
 * It answers one question — "what happened on this date?" — and it answers it
 * with the two closes that produce the change, not just the change. That is the
 * point of listing the baseline: a percentage with no stated base cannot be
 * checked, and a reader who wants to verify the figure needs both ends of it.
 *
 * Two rules shape the text:
 *
 *  - **A missing value is a dash, never a zero.** A session with no stored close
 *    shows `—`; the panel never fills the gap with 0 or 0.00%.
 *  - **A non-result is stated, not dressed up.** Selecting a weekend, a holiday,
 *    an unavailable day or a pending session shows what the state *is* and that
 *    there is no result to show. It does not show an empty set of rows that
 *    could be misread as a session with blank values.
 *
 * The panel is presentational: it closes through the parent's callback so the
 * selection, the month and the index all stay where the view put them.
 */

import type { DayChange } from "@/lib/market/calendarReturns";
import {
  formatLongDate,
  formatPoints,
  formatPrice,
  formatSignedPercent,
  stateLabel,
} from "@/lib/market/calendarFormat";
import type { IndexDisplay } from "@/lib/market/indexRegistry";

export interface SessionDetailProps {
  day: DayChange | null;
  display: IndexDisplay;
  onClose: () => void;
}

/** States that are a session result rather than an absence of one. */
const isSessionState = (state: DayChange["state"]): boolean =>
  state === "positive" || state === "negative" || state === "unchanged";

/** Which chip class a session's direction takes. */
const chipClass = (day: DayChange): string => {
  if (!isSessionState(day.state)) return "zf-mc-state-chip zf-mc-state-chip--none";
  if (day.direction === "positive") return "zf-mc-state-chip zf-mc-state-chip--pos";
  if (day.direction === "negative") return "zf-mc-state-chip zf-mc-state-chip--neg";
  return "zf-mc-state-chip zf-mc-state-chip--flat";
};

interface RowProps {
  label: string;
  value: string;
  /** Marks the value as absent, so it is rendered in the muted style. */
  missing?: boolean;
}

const Row = ({ label, value, missing = false }: RowProps) => (
  <div className={`zf-mc-detail-row${missing ? " zf-mc-detail-row--none" : ""}`}>
    <span>{label}</span>
    <span>{value}</span>
  </div>
);

export const SessionDetail = ({ day, display, onClose }: SessionDetailProps) => {
  if (!day) {
    return (
      <aside className="zf-mc-detail" aria-label="Session detail">
        <div className="zf-mc-detail-empty">
          <p>Select a day to see its session.</p>
          <p className="zf-mc-sum-sub">
            The panel shows the previous session's close, this session's close, the point and
            percentage change, and how the day was classified.
          </p>
        </div>
      </aside>
    );
  }

  const date = formatLongDate(day.date, display.locale);
  const session = isSessionState(day.state);

  return (
    <aside className="zf-mc-detail" aria-label="Session detail" data-state={day.state}>
      <div className="zf-mc-detail-head">
        <div>
          <h3 className="zf-mc-detail-date">{date}</h3>
          <p className="zf-mc-detail-index">
            {display.name} · {display.currency}
          </p>
        </div>
        <button
          type="button"
          className="zf-mc-detail-close"
          aria-label="Close session detail"
          onClick={onClose}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>

      <div className="zf-mc-detail-hero">
        <span className={`zf-mc-detail-price${session ? "" : " zf-mc-detail-price--none"}`}>
          {session ? formatPrice(day.close, display) : "—"}
        </span>
        {session && day.percent !== null && (
          <span className={chipClass(day)}>{formatSignedPercent(day.percent)}</span>
        )}
      </div>

      <div className={`zf-mc-state-chip ${session ? chipClass(day) : "zf-mc-state-chip--none"}`}>
        {stateLabel(day)}
      </div>

      {session ? (
        <div className="zf-mc-detail-rows">
          <Row label="Classification" value={classificationText(day)} />
          <Row
            label="Previous session"
            value={day.baselineDate ? formatLongDate(day.baselineDate, display.locale) : "—"}
            missing={!day.baselineDate}
          />
          <Row
            label="Previous close"
            value={formatPrice(day.baselineClose, display)}
            missing={day.baselineClose === null}
          />
          <Row
            label="Session close"
            value={formatPrice(day.close, display)}
            missing={day.close === null}
          />
          <Row
            label="Point change"
            value={formatPoints(day.points, display)}
            missing={day.points === null}
          />
          <Row
            label="Change"
            value={day.percent === null ? "—" : formatSignedPercent(day.percent)}
            missing={day.percent === null}
          />
        </div>
      ) : (
        <div className="zf-mc-detail-empty">
          <p>{noResultText(day)}</p>
          <p className="zf-mc-sum-sub">
            No close is shown because there is no classified session result for this date. Trading
            status and price availability are recorded separately, so this says nothing about
            whether the exchange was open.
          </p>
        </div>
      )}
    </aside>
  );
};

/** How a classified session reads in words. */
const classificationText = (day: DayChange): string => {
  if (day.state === "unchanged") return "Unchanged";
  if (day.direction === "positive") return "Positive session";
  if (day.direction === "negative") return "Negative session";
  return "Session";
};

/** Why a non-result date has no session, stated in the date's own terms. */
const noResultText = (day: DayChange): string => {
  switch (day.state) {
    case "weekend":
      return "Weekend — the exchange was closed.";
    case "holiday":
      return day.holidayName
        ? `Holiday — ${day.holidayName}. The exchange was closed.`
        : "Holiday — the exchange was closed.";
    case "pending":
      return "Session in progress — today's close is not final, so no result is available yet.";
    case "unavailable":
      // `coverage` describes the *exchange calendar's* confidence for the year,
      // not the price's. An unverified calendar is the one case where the panel
      // knows something extra worth saying; otherwise the honest statement is
      // simply that no result was produced.
      return day.coverage === "missing"
        ? "No result available — this year is absent from the exchange calendar, so the day's status could not be resolved and no change can be computed."
        : "No result available — no change could be computed for this session. This does not mean the exchange was closed.";
    default:
      return "No result available.";
  }
};

export default SessionDetail;
