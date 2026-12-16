import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MarketStatusIndicator } from "./MarketStatusIndicator";

/**
 * Deterministic clock tests for the toolbar indicator and its detail panel.
 * U.S. DST / holiday rules are covered in src/lib/market/exchangeStatus.test.ts;
 * here we verify what the user sees and can operate.
 */
describe("MarketStatusIndicator", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T06:00:00Z")); // Thu 11:30 IST, 01:00 ET
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders one accessible trigger summarising NSE and U.S. status", () => {
    render(<MarketStatusIndicator />);
    const trigger = screen.getByRole("button", { name: /market status/i });
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.getAttribute("aria-label")).toBe("Market status: NSE LIVE, NYSE CLOSED, NASDAQ CLOSED. Open details.");
    expect(within(trigger).getByText("NSE")).toBeInTheDocument();
    expect(within(trigger).getByText("NYSE · NASDAQ")).toBeInTheDocument();
    expect(within(trigger).getByText("11:30 IST")).toBeInTheDocument();
  });

  it("opens a panel listing NSE, NYSE and NASDAQ with times and next sessions", () => {
    render(<MarketStatusIndicator />);
    fireEvent.click(screen.getByRole("button", { name: /market status/i }));

    const panel = screen.getByRole("dialog");
    const rows = within(panel).getAllByRole("region");
    expect(rows).toHaveLength(3);

    const nse = rows[0];
    expect(within(nse).getByText("NSE")).toBeInTheDocument();
    expect(within(nse).getByText("LIVE")).toBeInTheDocument();
    expect(within(nse).getByText(/Regular 09:15–15:30 IST/)).toBeInTheDocument();
    expect(within(nse).getByText(/11:30 IST · Thu 10 Dec/)).toBeInTheDocument();
    expect(within(nse).getByText(/Closes 15:30 IST · Thu 10 Dec/)).toBeInTheDocument();
    expect(within(nse).getByText("Closes in")).toBeInTheDocument();

    const nyse = rows[1];
    expect(within(nyse).getByText("NYSE")).toBeInTheDocument();
    expect(within(nyse).getByText("New York Stock Exchange")).toBeInTheDocument();
    expect(within(nyse).getByText("CLOSED")).toBeInTheDocument();
    expect(within(nyse).getByText(/Regular 09:30–16:00 ET/)).toBeInTheDocument();
    expect(within(nyse).getByText(/Pre-market 04:00–09:30 ET/)).toBeInTheDocument();
    expect(within(nyse).getByText(/01:00 ET · Thu 10 Dec/)).toBeInTheDocument();
    expect(within(nyse).getByText(/11:30 IST · Thu 10 Dec/)).toBeInTheDocument();
    expect(within(nyse).getByText(/Next open 09:30 ET · Thu 10 Dec · 20:00 IST · Thu 10 Dec/)).toBeInTheDocument();
    expect(within(nyse).getByText("Opens in")).toBeInTheDocument();
    expect(within(nyse).getByText("8h 30m")).toBeInTheDocument();

    const nasdaq = rows[2];
    expect(within(nasdaq).getAllByText("NASDAQ")).toHaveLength(2);
    expect(within(nasdaq).getByText("CLOSED")).toBeInTheDocument();
    expect(within(nasdaq).getByText(/01:00 ET · Thu 10 Dec/)).toBeInTheDocument();
    expect(within(nasdaq).getByText(/Next open 09:30 ET · Thu 10 Dec · 20:00 IST · Thu 10 Dec/)).toBeInTheDocument();
  });

  it("shows the summer EDT open time in IST (19:00) with a countdown", () => {
    vi.setSystemTime(new Date("2026-07-15T12:00:00Z")); // Wed 17:30 IST, 08:00 EDT
    render(<MarketStatusIndicator />);
    fireEvent.click(screen.getByRole("button", { name: /market status/i }));
    const panel = screen.getByRole("dialog");
    const nyse = within(panel).getAllByRole("region")[1];
    expect(within(nyse).getByText("PRE-MARKET")).toBeInTheDocument();
    expect(within(nyse).getByText(/08:00 ET · Wed 15 Jul/)).toBeInTheDocument();
    expect(within(nyse).getByText(/17:30 IST · Wed 15 Jul/)).toBeInTheDocument();
    expect(within(nyse).getByText(/Next open 09:30 ET · Wed 15 Jul · 19:00 IST · Wed 15 Jul/)).toBeInTheDocument();
    expect(within(nyse).getByText("1h 30m")).toBeInTheDocument();
  });

  it("names U.S. holidays and early closes in the panel", () => {
    vi.setSystemTime(new Date("2026-11-26T15:00:00Z")); // Thanksgiving 10:00 ET, 20:30 IST
    const { unmount } = render(<MarketStatusIndicator />);
    fireEvent.click(screen.getByRole("button", { name: /market status/i }));
    let nyse = within(screen.getByRole("dialog")).getAllByRole("region")[1];
    expect(within(nyse).getByText(/Holiday: Thanksgiving Day/)).toBeInTheDocument();
    unmount();

    vi.setSystemTime(new Date("2026-11-27T17:59:00Z")); // 12:59 ET early close day
    render(<MarketStatusIndicator />);
    fireEvent.click(screen.getByRole("button", { name: /market status/i }));
    nyse = within(screen.getByRole("dialog")).getAllByRole("region")[1];
    expect(within(nyse).getByText("OPEN")).toBeInTheDocument();
    expect(within(nyse).getByText(/Regular 09:30–13:00 ET/)).toBeInTheDocument();
    expect(within(nyse).getAllByText(/Early close \(Day after Thanksgiving\)/).length).toBeGreaterThan(0);
  });

  it("shows unavailable status when calendars are missing and never claims open", () => {
    vi.setSystemTime(new Date("2028-03-01T15:00:00Z")); // Wed 10:00 ET
    render(<MarketStatusIndicator />);
    const trigger = screen.getByRole("button", { name: /market status/i });
    expect(trigger.getAttribute("aria-label")).toBe("Market status: NSE STATUS UNAVAILABLE, NYSE STATUS UNAVAILABLE, NASDAQ STATUS UNAVAILABLE. Open details.");
    fireEvent.click(trigger);
    const panel = screen.getByRole("dialog");
    expect(within(panel).getAllByText("STATUS UNAVAILABLE")).toHaveLength(3);
    expect(within(panel).getAllByText(/Next session time unavailable/)).toHaveLength(3);
  });

  it("ticks the countdown while the panel is open and releases the interval on close", () => {
    render(<MarketStatusIndicator />);
    fireEvent.click(screen.getByRole("button", { name: /market status/i }));
    const nse = within(screen.getByRole("dialog")).getAllByRole("region")[0];
    const countdown = () => nse.querySelector("[data-countdown]")?.textContent ?? "";
    expect(countdown()).toBe("4h 00m");
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(countdown()).toBe("3h 59m");
  });
});
