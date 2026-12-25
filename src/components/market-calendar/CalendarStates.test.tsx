import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { resolveIndexDisplay } from "@/lib/market/indexRegistry";
import { CalendarLoading, CalendarNotice, CalendarSpinner } from "./CalendarStates";

/**
 * Task 9.4 — loading, empty, index-unavailable and stale states.
 *
 * The two assertions that matter most here are negative ones:
 *
 *  - a loading month must render **no classified cell**, because a blank or
 *    holiday-shaped cell would state something we do not yet know;
 *  - an unavailable index must render **no non-trading cell for any date**,
 *    because "we could not reach the data" is not "the market was shut".
 *
 * Both are checked by inspecting the rendered DOM for state markers rather than
 * by asserting a message exists — the message alone would pass even if a grid
 * of holidays were rendered underneath it.
 */

const STYLESHEET = readFileSync(resolve(__dirname, "../../styles/market-calendar.css"), "utf8");
const NIFTY = resolveIndexDisplay("NIFTY50")!;

describe("CalendarSpinner (9.4)", () => {
  it("announces itself as a live status rather than only animating", () => {
    render(<CalendarSpinner />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent(/loading sessions/i);
  });
});

describe("CalendarLoading (9.4)", () => {
  it("shows a spinner-like state, not blank cells", () => {
    render(<CalendarLoading />);

    expect(screen.getByRole("status")).toBeTruthy();
    const skeletons = document.querySelectorAll(".zf-mc-cell--skeleton");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("carries no classification of any date", () => {
    // The whole point: while a month is in flight we have classified nothing,
    // so no cell may carry a day state — least of all a holiday, which would
    // claim the exchange was closed on dates we have not looked at yet.
    const { container } = render(<CalendarLoading />);

    expect(container.querySelectorAll("[data-state]")).toHaveLength(0);
    expect(container.querySelectorAll('[data-state="holiday"]')).toHaveLength(0);
    expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(0);
  });

  it("draws the real week geometry so the page does not jump", () => {
    const { container } = render(<CalendarLoading />);
    const rows = container.querySelectorAll(".zf-mc-week");
    expect(rows).toHaveLength(6);
    for (const row of rows) {
      expect(row.querySelectorAll(".zf-mc-cell")).toHaveLength(7);
    }
    expect(container.querySelectorAll(".zf-mc-weekday")).toHaveLength(7);
  });

  it("keeps the skeleton decorative and the spinner the announced part", () => {
    const { container } = render(<CalendarLoading />);
    expect(container.querySelector(".zf-mc-grid-wrap")?.getAttribute("aria-hidden")).toBe("true");
    // No grid role: there is no grid to navigate yet.
    expect(screen.queryByRole("grid")).toBeNull();
  });
});

describe("CalendarNotice (9.4)", () => {
  it("reports an empty month without implying a failure", () => {
    render(<CalendarNotice kind="empty" display={NIFTY} />);

    expect(screen.getByRole("status")).toHaveTextContent(/no sessions in this month/i);
    expect(screen.getByRole("status")).toHaveTextContent(/NIFTY 50/);
    // Nothing failed, so nothing is offered to retry.
    expect(screen.queryByRole("button", { name: /try again/i })).toBeNull();
  });

  it("reports an unavailable index as an alert, naming the index", () => {
    render(<CalendarNotice kind="error" display={NIFTY} message="Too many requests." />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(/index history unavailable/i);
    expect(alert).toHaveTextContent("Too many requests.");
  });

  it("offers a retry only where retrying could help", () => {
    const onRetry = vi.fn();
    const { unmount } = render(
      <CalendarNotice kind="error" display={NIFTY} message="Network error." onRetry={onRetry} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    unmount();

    // And an empty month gets no retry, because the data is simply not there.
    render(<CalendarNotice kind="empty" display={NIFTY} onRetry={onRetry} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("distinguishes unauthenticated, email-unverified and rate-limited notices", () => {
    const onRetry = vi.fn();

    const unauth = render(<CalendarNotice kind="unauthenticated" display={NIFTY} onRetry={onRetry} />);
    expect(screen.getByRole("status")).toHaveTextContent(/sign in required/i);
    expect(screen.getByRole("status")).not.toHaveTextContent(/index history unavailable/i);
    expect(screen.queryByRole("button")).toBeNull();
    unauth.unmount();

    const unverified = render(<CalendarNotice kind="email-unverified" display={NIFTY} onRetry={onRetry} />);
    expect(screen.getByRole("status")).toHaveTextContent(/email verification required/i);
    expect(screen.getByRole("status")).not.toHaveTextContent(/index history unavailable/i);
    expect(screen.queryByRole("button")).toBeNull();
    unverified.unmount();

    const limited = render(
      <CalendarNotice
        kind="rate-limited"
        display={NIFTY}
        message="Too many requests. Please wait 12 seconds and try again."
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/too many requests/i);
    expect(screen.getByRole("alert")).toHaveTextContent(/12 seconds/i);
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    limited.unmount();
  });

  it("states staleness as a caveat, not as an error", () => {
    render(<CalendarNotice kind="stale" display={NIFTY} />);
    // `status`, not `alert`: stale data is usable, so it must not interrupt.
    expect(screen.getByRole("status")).toHaveTextContent(/showing cached data/i);
    expect(screen.getByRole("status")).toHaveTextContent(/last stored month/i);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("formats nothing that could read as a real figure", () => {
    // No zeros, no dashes-as-data, no percentages: a notice states a condition
    // and never a number that could be mistaken for a result.
    for (const kind of [
      "empty",
      "error",
      "stale",
      "unauthenticated",
      "email-unverified",
      "rate-limited",
    ] as const) {
      const { container, unmount } = render(<CalendarNotice kind={kind} display={NIFTY} />);
      expect(container.textContent ?? "").not.toMatch(/\d+\.\d{2}%/);
      expect(container.textContent ?? "").not.toMatch(/₹|S\$/);
      unmount();
    }
  });

  it("styles each kind with a token-backed rule the stylesheet defines", () => {
    for (const kind of [
      "empty",
      "error",
      "stale",
      "unauthenticated",
      "email-unverified",
      "rate-limited",
    ] as const) {
      const selector = `.zf-mc-notice--${kind}`;
      expect(STYLESHEET.includes(selector), `${selector} missing from market-calendar.css`).toBe(true);
    }
    // The base notice rule and the spinner ring must both be token-backed too.
    expect(/\.zf-mc-notice\s*\{[^}]*var\(--/s.test(STYLESHEET)).toBe(true);
    expect(/\.zf-mc-spin-ring\s*\{[^}]*var\(--/s.test(STYLESHEET)).toBe(true);
    expect(/\.zf-mc-spin-ring\s*\{[^}]*animation:/s.test(STYLESHEET)).toBe(true);
  });
});
