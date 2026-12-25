import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import PnlCharts from "./PnlCharts";

// Recharts needs layout; the text tables carry the figures under test.
vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return { ...actual, ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div> };
});

const lot = (over: Partial<PortfolioStock>): PortfolioStock => ({
  ticker: "AAA", stockName: "Alpha", sector: "IT", entryDate: "01-Jan-2026", entryPrice: 100, cmp: 110,
  weekHigh52: 0, weekLow52: 0, quantity: 10, status: "Active", market: "NSE", ...over,
} as PortfolioStock);

const active = [lot({ ticker: "AAA", cmp: 110 }), lot({ ticker: "BBB", cmp: 80, source: "indmoney" }), lot({ ticker: "CCC", cmp: Number.NaN })];
const closed = [
  lot({ ticker: "DDD", status: "Sold Profit", exitPrice: 130, exitDate: "10-Jan-2025" }),
  lot({ ticker: "EEE", status: "Sold Loss", exitPrice: 95, exitDate: "05-Mar-2026", source: "indmoney" }),
];

describe("PnlCharts", () => {
  it("distinguishes unknown basis from unavailable exchange rates", () => {
    render(<PnlCharts active={[lot({ costKnown: false }), lot({ market: "US", currency: "USD" })]} closed={[]} usdInr={null} />);
    const chart = screen.getByRole("region", { name: "Unrealised P&L" });
    expect(chart).toHaveTextContent(/acquisition cost/);
    expect(chart).toHaveTextContent(/exchange rate/);
    expect(chart).not.toHaveTextContent(/without a market price/);
  });
  it("reconciles realised, unrealised and combined figures with the lots", () => {
    render(<PnlCharts active={active} closed={closed} usdInr={null} />);
    expect(screen.getByRole("region", { name: "Realised P&L" })).toHaveTextContent("total +₹250");
    expect(screen.getByRole("region", { name: "Unrealised P&L" })).toHaveTextContent("total −₹100");
    expect(screen.getByRole("region", { name: "Unrealised P&L" })).toHaveTextContent("1 open lot without a market price not shown");
    const combined = screen.getByRole("region", { name: "Combined P&L" });
    expect(within(combined).getByRole("img")).toHaveAccessibleName("Realised +₹250, unrealised −₹100, combined +₹150");
    expect(combined).toHaveTextContent("Partial · 1 lot without a result left out");
  });

  it("switches realised buckets between months and years", () => {
    render(<PnlCharts active={[]} closed={closed} usdInr={null} />);
    const card = screen.getByRole("region", { name: "Realised P&L" });
    const table = within(card).getByRole("table", { hidden: true });
    expect(within(table).getByText("Mar '26")).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Yearly" }));
    const yearly = within(card).getByRole("table", { hidden: true });
    expect(within(yearly).getByText("2025")).toBeInTheDocument();
    expect(within(yearly).getByText("2026")).toBeInTheDocument();
  });

  it("scores outcomes and splits figures by source", () => {
    render(<PnlCharts active={active} closed={closed} usdInr={null} />);
    expect(screen.getByRole("region", { name: "Profit vs loss" })).toHaveTextContent("1 of 2 scored lots profitable");
    const sources = screen.getByRole("region", { name: "Broker breakdown" });
    expect(sources).toHaveTextContent("INDmoney");
    expect(sources).toHaveTextContent("Manual");
  });

  it("shows honest empty states without data", () => {
    render(<PnlCharts active={[]} closed={[]} usdInr={null} />);
    expect(screen.getByText(/Realised P&L appears once a sold lot/)).toBeInTheDocument();
    expect(screen.getByText(/Unrealised P&L needs an open lot/)).toBeInTheDocument();
  });
});
