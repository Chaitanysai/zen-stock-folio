/**
 * The states that stand in for the grid when there is no grid to draw.
 *
 * Three rules shape everything here, and they all exist to stop one state being
 * mistaken for another:
 *
 *  - **Loading is not empty.** A month in flight renders a skeleton with a
 *    labelled spinner, never blank cells. Blanks would read as "no trading
 *    happened", which is a claim we have not earned yet.
 *  - **An unavailable index is not a month of holidays.** When the request
 *    failed we know nothing about which days traded, so the grid is replaced
 *    entirely. Rendering 30 holiday cells would state, falsely, that the
 *    exchange was shut for a month.
 *  - **An empty month is not an error.** A settled month can legitimately have
 *    no sessions in our range; that is a different message from a failure, and
 *    it offers no retry because retrying would not change anything.
 *
 * None of these ever shows a zero. A state with no data shows no numbers.
 */

import type { IndexDisplay } from "@/lib/market/indexRegistry";

/** A labelled spinner, so "loading" is announced and not merely animated. */
export const CalendarSpinner = ({ label = "Loading sessions" }: { label?: string }) => (
  <span className="zf-mc-spin" role="status" aria-live="polite">
    <span className="zf-mc-spin-ring" aria-hidden="true" />
    <span className="zf-mc-spin-text">{label}…</span>
  </span>
);

export interface CalendarSkeletonProps {
  /** How many week rows to draw. Six covers every month. */
  rows?: number;
}

/**
 * The loading month.
 *
 * It draws the real week geometry — seven columns, six rows — so the page does
 * not reflow when data lands, but every cell is a skeleton. The cells carry no
 * `data-state`, so nothing here can be read as a classification.
 */
export const CalendarSkeleton = ({ rows = 6 }: CalendarSkeletonProps) => (
  <div className="zf-mc-grid-wrap" aria-hidden="true">
    <div className="zf-mc-weekdays">
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((heading, column) => (
        <span
          key={heading}
          className={`zf-mc-weekday${column >= 5 ? " zf-mc-weekday--weekend" : ""}`}
        >
          {heading}
        </span>
      ))}
    </div>
    <div className="zf-mc-weeks">
      {Array.from({ length: rows }, (_, row) => (
        <div className="zf-mc-week" key={row}>
          {Array.from({ length: 7 }, (_, column) => (
            <div className="zf-mc-cell zf-mc-cell--skeleton" key={column} />
          ))}
        </div>
      ))}
    </div>
  </div>
);

export type CalendarNoticeKind =
  | "empty"
  | "error"
  | "stale"
  | "unauthenticated"
  | "email-unverified"
  | "rate-limited";

export interface CalendarNoticeProps {
  kind: CalendarNoticeKind;
  display: IndexDisplay;
  /** The server's message, when there is one. */
  message?: string | null;
  /** Shown only where retrying could plausibly help. */
  onRetry?: (() => void) | null;
}

const TITLES: Record<CalendarNoticeKind, string> = {
  empty: "No sessions in this month",
  error: "Index history unavailable",
  stale: "Showing cached data",
  unauthenticated: "Sign in required",
  "email-unverified": "Email verification required",
  "rate-limited": "Too many requests",
};

const RETRYABLE_KINDS = new Set<CalendarNoticeKind>(["error", "rate-limited", "stale"]);

const defaultDetailFor = (kind: CalendarNoticeKind, display: IndexDisplay): string | null => {
  switch (kind) {
    case "empty":
      return `The ${display.name} has no recorded sessions in this month.`;
    case "stale":
      return `Live data for the ${display.name} could not be reached, so the last stored month is shown.`;
    case "unauthenticated":
      return `Sign in to view index history for ${display.name}.`;
    case "email-unverified":
      return `Verify your email address to view index history for ${display.name}.`;
    case "rate-limited":
      return `Too many requests for ${display.name}. Please wait a moment and try again.`;
    default:
      return null;
  }
};

export const CalendarNotice = ({ kind, display, message, onRetry = null }: CalendarNoticeProps) => {
  const detail = message ?? defaultDetailFor(kind, display);

  // Only offer retry when retrying could plausibly help: empty, unauthenticated
  // and email-unverified states cannot be resolved by re-issuing the request.
  const canRetry = RETRYABLE_KINDS.has(kind) && onRetry !== null;
  const role = kind === "error" || kind === "rate-limited" ? "alert" : "status";

  return (
    <div className={`zf-mc-notice zf-mc-notice--${kind}`} role={role}>
      <div className="zf-mc-notice-copy">
        <p className="zf-mc-notice-title">{TITLES[kind]}</p>
        {detail && <p className="zf-mc-notice-body">{detail}</p>}
      </div>
      {canRetry && (
        <button type="button" className="zf-mc-retry-btn" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
};

/** The whole month body while its first request is in flight. */
export const CalendarLoading = () => (
  <div className="zf-mc-body-state" data-loading="true">
    <CalendarSpinner />
    <CalendarSkeleton />
  </div>
);

export default CalendarLoading;
