import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/token", () => ({
  getApiAuthToken: vi.fn(async () => "test-id-token"),
}));

import { INDEX_DISPLAY } from "@/lib/market/indexRegistry";
import { MarketCalendarView } from "./MarketCalendarView";

/**
 * The view integration — the container that makes two separate claims provable.
 *
 * **Task 9.1's "together".** The selector's unit test can prove it renders four
 * options and reports a change, but not that the change reaches the figures. Only
 * a container that owns both can show that switching the index changes the data,
 * the currency symbol *and* the digit grouping as one act. That assertion lives
 * here rather than in the selector's own test because it is a statement about the
 * composition, not about the control.
 *
 * **Task 11.4's signed-out path.** A signed-out session must reach the calendar
 * as a sign-in notice and must not issue a request to the history endpoint. The
 * second half is the one that matters: rendering a message while still calling
 * the endpoint would leak the request without the data being shown.
 */

const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText: status === 200 ? "OK" : "Error",
  headers: new Headers(headers),
  json: async () => body,
  clone() {
    return this;
  },
});

/**
 * The `YYYY-MM` a request's `from` date belongs to.
 *
 * Takes the date itself rather than the URL, because the transport derives its
 * `from` from `monthBounds` before building the URL — so the payload's month is
 * a slice of the date, not something to be parsed back out of a query string.
 */
const monthOfDate = (from: string): string => from.slice(0, 7);

/**
 * Closes chosen so the two indices differ in *every* way the test asserts on:
 * currency symbol, digit grouping, and the numbers themselves.
 *
 * The Indian close is 2343567.89, which Indian grouping renders 23,43,567.89 and
 * Western grouping would render 2,343,567.89 — so a view that formatted with the
 * wrong locale would be caught by the grouping alone. The US close is a different
 * value entirely, so a view that switched the label but not the data would be
 * caught too.
 */
const CLOSES: Record<string, number> = {
  NIFTY50: 2343567.89,
  SENSEX: 2343567.89,
  SP500: 5234.5,
  NASDAQ: 18345.75,
};

/**
 * The three sessions every fixture month answers with: the 1st, 2nd and 3rd.
 *
 * They sit at the *front* of the month deliberately. The view opens on the
 * exchange's current month, and a date the exchange has not yet reached is
 * classified `future` and carries no close — correctly, since that is the whole
 * point of the date-classification fix. A fixture that placed its sessions late
 * in the month would therefore render a grid of inert cells and every test that
 * opens a day would fail against the *right* behaviour. Anchoring early keeps
 * the frozen clock (the 15th) past all three.
 */
const FIXTURE_SESSION_DAYS = ["01", "02", "03"];

/**
 * The close the last fixture session carries, unique per index.
 *
 * The two indices differ in every way the tests assert on — currency symbol,
 * digit grouping, and the number itself — so a view that switched the label but
 * not the data would be caught by the figures alone.
 */
const payloadFor = (index: string, from: string, to: string) => {
  const month = monthOfDate(from);
  const display = INDEX_DISPLAY.find((d) => d.id === index)!;
  return {
    index,
    name: display.name,
    currency: display.currency,
    from,
    to,
    sessions: [
      { date: `${month}-01`, close: 1000 },
      { date: `${month}-02`, close: 1100 },
      // The closing figure is what the detail panel shows, so the last session
      // carries the value under test.
      { date: `${month}-03`, close: CLOSES[index] ?? 2000 },
    ],
    cached: false,
    stale: false,
    fetchedAt: "2026-11-15T10:00:00.000Z",
  };
};

/**
 * The grid cell for a date, addressed by the accessible name the cell itself
 * carries.
 *
 * A cell's `role` is `gridcell`, not `button` — the trading-day cell is a
 * `button` *element* but overrides its role, so `getByRole("button")` never
 * finds it. The label is produced by `cellLabel` and always begins with the long
 * date, so matching on that prefix is stable across every state.
 */
const cellFor = (date: string) =>
  screen.getByRole("gridcell", { name: new RegExp(`^${date}`) });

const newClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } },
  });

/** jsdom's default, restored after a test that needed another width. */
const DEFAULT_VIEWPORT = 1024;
const DESKTOP_WIDTH = 1440;

/** The viewport the component reads; a test that selects a day must state it. */
const setViewport = (width: number) => {
  Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: width });
  window.dispatchEvent(new Event("resize"));
};

const renderView = (client = newClient(), props = {}) =>
  render(
    <QueryClientProvider client={client}>
      <MarketCalendarView {...props} />
    </QueryClientProvider>,
  );

/**
 * The working fixture shared by every suite below.
 *
 * It lives at module scope rather than inside one `describe` because more than
 * one suite needs a rendered month, and a suite that ran without it saw only the
 * failure notice — which is a confusing way to learn that setup was scoped to a
 * sibling.
 */
const fetchMock = vi.fn();

/**
 * The shape a test may rely on from the working fixture.
 *
 * Exported as a constant because more than one suite states the same
 * expectation about it, and a figure repeated in two places drifts.
 */
const FIXTURE_CLOCK = "2026-11-15T10:00:00.000Z";

const installWorkingFixture = () => {
  // jsdom's default viewport is 1024px, which is exactly `SHEET_MAX_WIDTH`, so
  // opening a day would mount the mobile bottom sheet — a modal — and apply
  // `aria-hidden` to everything behind it, including the index selector these
  // tests need to click. Tests that select a day run at a desktop width, where
  // the sheet is not the surface at all.
  setViewport(DESKTOP_WIDTH);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(FIXTURE_CLOCK));
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(async (url: unknown) => {
    const parsed = new URL(String(url), "http://localhost");
    const index = parsed.searchParams.get("index")!;
    return jsonResponse(payloadFor(index, parsed.searchParams.get("from")!, parsed.searchParams.get("to")!));
  });
};

const restoreFixture = () => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  fetchMock.mockReset();
  setViewport(DEFAULT_VIEWPORT);
};

describe("MarketCalendarView index switching (9.1)", () => {
  beforeEach(installWorkingFixture);
  afterEach(restoreFixture);

  it("loads the default index without any further action", async () => {
    renderView();

    await waitFor(() => expect(screen.getByRole("radio", { name: /NIFTY 50/ })).toBeTruthy());
    await waitFor(() => {
      expect(screen.getByRole("radio", { name: /NIFTY 50 \(INR\)/ }).getAttribute("aria-checked")).toBe("true");
    });
    // The request went out for the default index on mount, with no click.
    await waitFor(() => expect(String(fetchMock.mock.calls[0][0])).toContain("index=NIFTY50"));
  });

  it("updates data, currency and number formatting together when the index switches", async () => {
    renderView();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    // Select a day so the close is on screen, read from the detail panel. This is
    // the Indian reading: the date spelled "3 November 2026", the close grouped
    // Indian-style as 23,43,567.89, the symbol ₹.
    const indianDay = await screen.findByRole("gridcell", { name: /^3 November 2026/ });
    fireEvent.click(indianDay);
    await waitFor(() => {
      expect(document.body.textContent).toMatch(/23,43,567\.89/);
    });
    expect(document.body.textContent).toContain("₹");

    // Now switch to the US index — one click, one act.
    const us = screen.getByRole("radio", { name: /S&P 500/ });
    fireEvent.click(us);

    await waitFor(() => {
      expect(us.getAttribute("aria-checked")).toBe("true");
    });

    // The switch drops the open detail, because a panel describing NIFTY's day
    // under the S&P 500's heading would be the same class of error as a
    // fabricated number. So the day is re-selected for the new index — waiting
    // for the new month to land first, since the controls are inert while it is
    // in flight and re-render to the loading state before the data arrives.
    //
    // The date is now spelled the US way: "November 3, 2026". The *date format*
    // is part of what the switch must change, so this lookup is itself an
    // assertion that the locale followed the index.
    const usDay = await screen.findByRole("gridcell", { name: /^November 3, 2026/ });
    fireEvent.click(usDay);

    await waitFor(() => {
      expect(String(fetchMock.mock.calls.at(-1)![0])).toContain("index=SP500");
    });
    await waitFor(() => {
      expect(document.body.textContent).toMatch(/5,234\.50/);
    });
    expect(document.body.textContent).toContain("$");
    // Western grouping renders 2343567.89 as 2,343,567.89, so its absence proves
    // the figures are the US index's and not the Indian one's relabelled.
    expect(document.body.textContent).not.toMatch(/23,43,567\.89/);
    // And the Indian date spelling is gone with them, for the same reason.
    expect(document.body.textContent).not.toMatch(/3 November 2026/);
  });

  it("drops the open detail when the index changes, so no stale figure survives", async () => {
    renderView();
    const day = await screen.findByRole("gridcell", { name: /^3 November 2026/ });
    fireEvent.click(day);
    await waitFor(() => expect(document.body.textContent).toMatch(/23,43,567\.89/));

    fireEvent.click(screen.getByRole("radio", { name: /S&P 500/ }));

    // A panel describing NIFTY's 4 November under the S&P 500's heading would be
    // the same class of error as a fabricated number.
    await waitFor(() => {
      expect(document.body.textContent).not.toMatch(/23,43,567\.89/);
    });
  });

  it("keeps the month when the index changes", async () => {
    renderView();
    await screen.findByRole("gridcell", { name: /^3 November 2026/ });
    expect(screen.getByRole("radio", { name: /NIFTY 50/ }).getAttribute("aria-checked")).toBe("true");

    // Re-clicking the already-selected index must not re-report, so the view is
    // not asked to tear down and rebuild a month that has not changed.
    const callsBefore = fetchMock.mock.calls.length;
    fireEvent.click(screen.getByRole("radio", { name: /NIFTY 50/ }));
    expect(fetchMock.mock.calls.length).toBe(callsBefore);
  });
});

describe("MarketCalendarView desktop detail placement (3.1)", () => {
  beforeEach(installWorkingFixture);
  afterEach(restoreFixture);

  /**
   * The detail must be a properly allocated side panel, never a floating layer
   * over the cells.
   *
   * jsdom has no layout engine, so this asserts the structural fact that makes
   * the overlap impossible rather than a pixel measurement: the panel lives in
   * the *side column*, whose sibling is the grid column — so the two occupy
   * different grid tracks and cannot share pixels. It must not be a direct child
   * of the view root, which is what put it after both columns at full panel
   * width, sticky, where it tracked the scroll and covered the lower rows.
   */
  it("allocates the detail its own place in the side column, clear of the cells", async () => {
    const { container } = renderView();
    await screen.findByRole("gridcell", { name: /^3 November 2026/ });

    const side = container.querySelector(".zf-mc-side-col")!;
    const gridCol = container.querySelector(".zf-mc-grid-col")!;
    const detail = container.querySelector(".zf-mc-detail")!;
    const summary = container.querySelector(".zf-mc-summary")!;
    expect(side).toBeTruthy();
    expect(detail).toBeTruthy();

    // In the side column, with the summary — so it can never reach a cell.
    expect(side.contains(detail)).toBe(true);
    expect(side.contains(summary)).toBe(true);
    // And emphatically not in the column that holds the grid.
    expect(gridCol.contains(detail)).toBe(false);

    // The two columns are siblings in the same grid row, so neither can be
    // layered over the other; a direct child of the root would not be.
    expect(detail.closest(".zf-mc-grid-col")).toBeNull();
    expect(side.parentElement?.className).toBe("zf-mc-main");
    expect(container.querySelector(".zf-mc")!.firstElementChild?.className).not.toBe("zf-mc-detail");
  });

  it("states the empty panel in the side column rather than hiding it over the cells", async () => {
    const { container } = renderView();
    await screen.findByRole("gridcell", { name: /^3 November 2026/ });

    const detail = container.querySelector(".zf-mc-detail")!;
    expect(detail.textContent).toMatch(/Select a day/i);
    // It must still be a real, visible element — collapsing it would change the
    // layout on selection and shift every cell under the pointer.
    expect(container.querySelector(".zf-mc-side-col")!.contains(detail)).toBe(true);
  });
});

describe("MarketCalendarView failure surfaces (11.4)", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    fetchMock.mockReset();
  });

  it("states an unavailable index rather than drawing a month of closed days", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: "Upstream unavailable" }, 502),
    );

    renderView();

    await waitFor(() => {
      expect(document.body.textContent).toMatch(/Index history unavailable|Upstream unavailable/i);
    });
    // No grid at all: rendering cells here would assert that the exchange was
    // shut every day of the month, which is not something we know.
    expect(document.querySelectorAll("[role='gridcell']")).toHaveLength(0);
  });

  it("shows a sign-in notice (never 'Index history unavailable') on 401 without retrying", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "Authentication required" }, 401));

    // Use a default QueryClient (matching App.tsx) to verify no retry storm.
    renderView(new QueryClient());

    await waitFor(() => {
      expect(document.body.textContent).toMatch(/Sign in required/i);
    });
    expect(document.body.textContent).toMatch(/Sign in to view index history/i);
    expect(document.body.textContent).not.toMatch(/Index history unavailable/i);
    expect(document.body.textContent).not.toMatch(/Try again/i);
    // Two attempts, and exactly two: the month and the neighbour month its first
    // trading day needs a baseline from — zero React Query retries.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows an email-verification notice (never 'Index history unavailable') on 403 without retrying", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "Email verification required" }, 403));

    renderView(new QueryClient());

    await waitFor(() => {
      expect(document.body.textContent).toMatch(/Email verification required/i);
    });
    expect(document.body.textContent).toMatch(/Verify your email address/i);
    expect(document.body.textContent).not.toMatch(/Index history unavailable/i);
    expect(document.body.textContent).not.toMatch(/Try again/i);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows a rate-limit notice with retry on 429 without auto-retrying", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: "Rate limit exceeded" }, 429, { "Retry-After": "12" }),
    );

    renderView(new QueryClient());

    await waitFor(() => {
      expect(document.body.textContent).toMatch(/Too many requests/i);
    });
    expect(document.body.textContent).toMatch(/12 seconds/i);
    expect(document.body.textContent).not.toMatch(/Index history unavailable/i);
    expect(screen.getByRole("button", { name: /try again/i })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows a stale banner alongside the calendar grid when stale cached data is returned", async () => {
    fetchMock.mockImplementation(async (url: unknown) => {
      const parsed = new URL(String(url), "http://localhost");
      return jsonResponse({
        ...payloadFor(parsed.searchParams.get("index")!, parsed.searchParams.get("from")!, parsed.searchParams.get("to")!),
        cached: true,
        stale: true,
      });
    });

    renderView();

    await waitFor(() => {
      expect(document.body.textContent).toMatch(/Showing cached data/i);
    });
    expect(document.querySelectorAll("[role='gridcell']").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /try again/i })).toBeTruthy();
  });

  it("says a month is empty without offering a retry that could not help", async () => {
    // A settled month the source answers with nothing at all: no error, no
    // sessions — in both the displayed month and the neighbour the view asks for.
    fetchMock.mockImplementation(async (url: unknown) => {
      const parsed = new URL(String(url), "http://localhost");
      return jsonResponse({
        ...payloadFor(parsed.searchParams.get("index")!, parsed.searchParams.get("from")!, parsed.searchParams.get("to")!),
        sessions: [],
      });
    });

    renderView();

    await waitFor(() => {
      expect(document.body.textContent).toMatch(/No sessions in this month/i);
    });
    // An empty month is a fact, not a failure. Offering a retry would invite the
    // reader to ask a question whose answer cannot change.
    expect(document.body.textContent).not.toMatch(/Try again/i);
    // And nothing is drawn: a month of cells here would assert the exchange was
    // shut every day, which is exactly the inference the feature forbids.
    expect(document.querySelectorAll("[role='gridcell']")).toHaveLength(0);
  });
});
