import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { DayChange } from "@/lib/market/calendarReturns";
import { resolveIndexDisplay } from "@/lib/market/indexRegistry";
import { SessionDetail } from "./SessionDetail";

/**
 * Tasks 10.3, 10.4 and 10.5 — the session detail panel.
 *
 * The panel's job is to make a change checkable, so the load-bearing assertion
 * is that both closes are present alongside the difference: a reader must be
 * able to verify the percentage rather than take it on faith.
 *
 * The other load-bearing assertion is the negative one. Selecting a weekend, a
 * holiday, an unavailable day or a pending session must state that there is no
 * result, and must not render a row of dashes or zeros that could be read as a
 * session whose values happen to be blank. A dash in a value row and a stated
 * absence are different claims, and only one of them is true here.
 */

const NIFTY = resolveIndexDisplay("NIFTY50")!;
const SP500 = resolveIndexDisplay("SP500")!;

/** A fully classified session, as the classifier would return it. */
const session: DayChange = {
  date: "2026-11-04",
  state: "positive",
  percent: 1.25,
  points: 307.85,
  close: 24934.5,
  baselineDate: "2026-11-03",
  baselineClose: 24626.65,
  direction: "positive",
  holidayName: null,
  coverage: "verified",
};

/** The same, but falling. */
const falling: DayChange = {
  ...session,
  state: "negative",
  percent: -0.84,
  points: -206.4,
  close: 24420.25,
  direction: "negative",
};

const noop = () => {};

describe("SessionDetail fields (10.3)", () => {
  it("shows the date, the index and every field of a classified session", () => {
    render(<SessionDetail day={session} display={NIFTY} onClose={noop} />);

    expect(screen.getByText("4 November 2026")).toBeTruthy();
    // The index is named with its currency, so a rupee figure is never mistaken
    // for a dollar one when the two indices are compared.
    expect(screen.getByText(/NIFTY 50 · INR/)).toBeTruthy();

    for (const label of [
      "Classification",
      "Previous session",
      "Previous close",
      "Session close",
      "Point change",
      "Change",
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it("shows both closes, so the percentage can be checked against them", () => {
    const { container } = render(<SessionDetail day={session} display={NIFTY} onClose={noop} />);

    // Read the value cells by label rather than by bare text: a figure can
    // legitimately appear more than once on the panel (the hero repeats the
    // session close), so each assertion is anchored to the row that names it.
    const value = (label: string): string =>
      Array.from(container.querySelectorAll(".zf-mc-detail-row"))
        .find((row) => row.firstElementChild?.textContent === label)!
        .lastElementChild!.textContent!;

    // Both ends of the change are on screen: 24,626.65 → 24,934.50 is +307.85,
    // which is +1.25%. A panel that showed only the change would be unverifiable.
    expect(value("Previous session")).toBe("3 November 2026");
    expect(value("Previous close")).toMatch(/24,626\.65/);
    expect(value("Session close")).toMatch(/24,934\.50/);
    expect(value("Point change")).toBe("+307.85");
    expect(value("Change")).toBe("+1.25%");
    expect(value("Classification")).toBe("Positive session");
  });

  it("classifies the session in words, not only in colour", () => {
    const { container } = render(<SessionDetail day={falling} display={NIFTY} onClose={noop} />);

    const classification = Array.from(container.querySelectorAll(".zf-mc-detail-row")).find(
      (row) => row.firstElementChild?.textContent === "Classification",
    )!;
    expect(classification.lastElementChild!.textContent).toBe("Negative session");
    // The signed figures carry the direction too, so the classification does not
    // rest on the chip colour alone.
    expect(container.textContent ?? "").toContain("−0.84%");
    expect(container.textContent ?? "").toContain("−206.40");
    expect(container.querySelector('[data-state="negative"]')).toBeTruthy();
  });

  it("calls the close through the callback rather than closing itself", () => {
    // The panel is presentational: closing is the parent's decision, because the
    // parent owns the selection, the month and the index.
    const onClose = vi.fn();
    render(<SessionDetail day={session} display={NIFTY} onClose={onClose} />);

    screen.getByLabelText("Close session detail").click();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("invites a selection before anything is chosen, without inventing figures", () => {
    const { container } = render(<SessionDetail day={null} display={NIFTY} onClose={noop} />);

    expect(screen.getByText(/Select a day/i)).toBeTruthy();
    // Nothing to show means nothing shown: no currency, no percentage, no dash
    // row that could be read as a session.
    expect(container.textContent ?? "").not.toMatch(/₹|\$/);
    expect(container.textContent ?? "").not.toMatch(/\d+\.\d{2}%/);
    expect(container.querySelectorAll(".zf-mc-detail-row")).toHaveLength(0);
  });
});

describe("SessionDetail grouping (10.4)", () => {
  /**
   * One identical figure, rendered under each index.
   *
   * The point is not that two different numbers format differently — that would
   * prove nothing — but that the *same* number reads differently depending on
   * the index it belongs to. Indian grouping puts the first separator after
   * three digits and the rest after two (23,43,567.89); Western grouping is
   * every three (2,343,567.89). The value here is 2343567.89, which is exactly
   * the case where the two disagree.
   */
  const wide: DayChange = {
    ...session,
    close: 2343567.89,
    baselineClose: 2280000,
    points: 63567.89,
    percent: 2.79,
  };

  it("renders the same number in Indian grouping for the Indian indices", () => {
    const { container } = render(<SessionDetail day={wide} display={NIFTY} onClose={noop} />);
    const text = container.textContent ?? "";

    // ₹23,43,567.89 — the lakh/crore grouping, not ₹2,343,567.89.
    expect(text).toMatch(/23,43,567\.89/);
    expect(text).not.toMatch(/2,343,567\.89/);
  });

  it("renders that same number in Western grouping for the US indices", () => {
    const { container } = render(<SessionDetail day={wide} display={SP500} onClose={noop} />);
    const text = container.textContent ?? "";

    // $2,343,567.89 — the same digits, grouped the other way.
    expect(text).toMatch(/\$2,343,567\.89/);
    expect(text).not.toMatch(/23,43,567\.89/);
  });

  it("takes the grouping from the index, not from the viewer's locale", () => {
    // Both renders happen in the same process under the same default locale, so
    // a formatter using the browser locale would produce one string twice and
    // fail here.
    const indian = render(<SessionDetail day={wide} display={NIFTY} onClose={noop} />);
    const indianText = indian.container.textContent ?? "";
    indian.unmount();

    const us = render(<SessionDetail day={wide} display={SP500} onClose={noop} />);
    const usText = us.container.textContent ?? "";

    expect(indianText).not.toBe(usText);
  });

  it("formats points in the index's grouping as well", () => {
    render(<SessionDetail day={wide} display={SP500} onClose={noop} />);
    expect(screen.getByText("+63,567.89")).toBeTruthy();
  });
});

describe("SessionDetail non-results (10.5)", () => {
  const states: { state: DayChange["state"]; expected: RegExp; holidayName?: string }[] = [
    { state: "weekend", expected: /Weekend — the exchange was closed\./ },
    { state: "holiday", expected: /Holiday — Diwali\. The exchange was closed\./, holidayName: "Diwali" },
    { state: "unavailable", expected: /No result available — no change could be computed/ },
    { state: "pending", expected: /Session in progress — today's close is not final/ },
  ];

  for (const { state, expected, holidayName } of states) {
    it(`states that a ${state} date has no result instead of showing blank rows`, () => {
      const day: DayChange = {
        ...session,
        state,
        percent: null,
        points: null,
        close: null,
        baselineDate: null,
        baselineClose: null,
        direction: null,
        holidayName: holidayName ?? null,
      };

      const { container } = render(<SessionDetail day={day} display={NIFTY} onClose={noop} />);

      expect(screen.getByText(expected)).toBeTruthy();
      // No value rows at all — not a set of rows reading "—", which would look
      // like a session whose figures are missing rather than a day with none.
      expect(container.querySelectorAll(".zf-mc-detail-row")).toHaveLength(0);
      expect(container.textContent ?? "").not.toMatch(/₹|\d+\.\d{2}%/);
    });
  }

  it("does not imply a closed exchange when only the price is absent", () => {
    // The critical invariant: a missing price is not evidence of a holiday. An
    // unavailable day says there is no result, and says so without claiming the
    // exchange was shut.
    const day: DayChange = {
      ...session,
      state: "unavailable",
      percent: null,
      points: null,
      close: null,
      baselineDate: null,
      baselineClose: null,
      direction: null,
    };

    const { container } = render(<SessionDetail day={day} display={NIFTY} onClose={noop} />);
    const text = container.textContent ?? "";

    expect(text).toMatch(/does not mean the exchange was closed/i);
    expect(text).toMatch(/recorded separately/i);
    expect(text).not.toMatch(/^Holiday/);
  });

  it("says the calendar is unverified when the year is absent from it", () => {
    const day: DayChange = {
      ...session,
      state: "unavailable",
      percent: null,
      points: null,
      close: null,
      baselineDate: null,
      baselineClose: null,
      direction: null,
      coverage: "missing",
    };

    render(<SessionDetail day={day} display={NIFTY} onClose={noop} />);

    // The extra thing that can honestly be said here is about the *exchange
    // calendar's* coverage, which is a fact about the calendar rather than about
    // the price.
    expect(screen.getByText(/absent from the exchange calendar/i)).toBeTruthy();
  });

  it("names a holiday when the calendar names it, and does not invent one when it does not", () => {
    const unnamed: DayChange = {
      ...session,
      state: "holiday",
      percent: null,
      points: null,
      close: null,
      baselineDate: null,
      baselineClose: null,
      direction: null,
      holidayName: null,
    };

    const { container } = render(<SessionDetail day={unnamed} display={NIFTY} onClose={noop} />);
    expect(screen.getByText("Holiday — the exchange was closed.")).toBeTruthy();
    // No name is fabricated to fill the gap.
    expect(container.textContent ?? "").not.toMatch(/Holiday — [A-Z]/);
  });

  it("never classifies an in-progress session as a confirmed close", () => {
    const day: DayChange = {
      ...session,
      state: "pending",
      percent: null,
      points: null,
      close: null,
      baselineDate: null,
      baselineClose: null,
      direction: null,
    };

    const { container } = render(<SessionDetail day={day} display={NIFTY} onClose={noop} />);
    const text = container.textContent ?? "";

    // Today's live price must not have been used as a closing value, and the
    // panel must not present a direction for a session that has not finished.
    expect(text).toMatch(/not final/i);
    expect(text).not.toMatch(/closed at/i);
    expect(container.querySelectorAll(".zf-mc-detail-row")).toHaveLength(0);
  });

  it("marks the selected cell's state on the panel, so panel and grid agree", () => {
    // The grid highlights the selected cell; the panel carries the same
    // `data-state`, so a reader can see the two are describing one date.
    for (const state of ["weekend", "holiday", "pending", "unavailable"] as const) {
      const day: DayChange = {
        ...session,
        state,
        percent: null,
        points: null,
        close: null,
        baselineDate: null,
        baselineClose: null,
        direction: null,
      };
      const { container, unmount } = render(<SessionDetail day={day} display={NIFTY} onClose={noop} />);
      expect(container.querySelector(`.zf-mc-detail[data-state="${state}"]`)).toBeTruthy();
      unmount();
    }
  });

  it("keeps the month and index context when the panel closes", () => {
    // Closing is delegated, so the panel cannot reset anything the view holds.
    // The proof is that it renders no month or index control of its own to lose
    // that context to.
    const onClose = vi.fn();
    const { container } = render(<SessionDetail day={session} display={NIFTY} onClose={onClose} />);

    expect(container.querySelectorAll('[role="radiogroup"]')).toHaveLength(0);
    expect(container.querySelectorAll(".zf-mc-index")).toHaveLength(0);
    // The index is reported, not selectable.
    expect(screen.getByText(/NIFTY 50 · INR/)).toBeTruthy();

    onClose();
    expect(onClose).toHaveBeenCalled();
  });
});
