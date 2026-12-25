import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import TradeHistory from "./TradeHistory";

vi.mock("./IssuerIcon", () => ({ default: () => null }));

const sold: PortfolioStock = {
  ticker: "TEST", stockName: "Synthetic", market: "NSE", status: "Sold Profit",
  entryDate: "2025-03-13", exitDate: "2025-03-17", quantity: 3, entryPrice: 10, exitPrice: 12, cmp: 12,
};

describe("closed equity history", () => {
  it("counts sessions after entry through exit, skipping Holi and the weekend", () => {
    render(<TradeHistory stocks={[sold]} />);
    const row = within(screen.getByRole("row", { name: /TEST/ }));
    expect(row.getByRole("cell", { name: "1" })).toBeInTheDocument();
  });

  it("discloses provisional counts and missing cost without inventing a profit", () => {
    render(<TradeHistory stocks={[{ ...sold, market: "BSE", entryPrice: 0, entryDate: "2026-01-23", exitDate: "2026-01-27" }]} />);
    expect(screen.getByText("1 (provisional)")).toBeInTheDocument();
    expect(screen.getByText("No cost basis")).toBeInTheDocument();
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.queryByText(/Profit/)).toBeNull();
  });

  it("leaves a missing calendar year unscored", () => {
    render(<TradeHistory stocks={[{ ...sold, entryDate: "2020-02-01", exitDate: "2020-02-06" }]} />);
    expect(screen.getByRole("cell", { name: "—" })).toBeInTheDocument();
  });
});
