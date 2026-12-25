import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import { CompletedSessionPnl } from "./CompletedSessionPnl";

const fetchCandles = vi.hoisted(() => vi.fn());
vi.mock("@/lib/market-data/client", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/market-data/client")>(), fetchCandles,
}));

const now = new Date("2026-06-15T05:30:00Z");
const stock: PortfolioStock = { ticker: "TEST", stockName: "Test", market: "NSE", entryPrice: 80,
  entryDate: "2026-05-01", status: "Active", quantity: 3, cmp: 900 };
afterEach(() => fetchCandles.mockReset());

it("measures Friday's held exposure once per lot, including units sold on Monday", async () => {
  fetchCandles.mockResolvedValue({
    symbol: "TEST", resolution: "1d", dataMode: "eod", stale: false, cacheAgeMs: 0,
    fetchedAt: "2026-06-12T11:00Z",
    candles: [11,12].map((d, i) => ({ time: Date.UTC(2026, 5, d, 4) / 1000, close: 100 + i })),
  });
  render(<CompletedSessionPnl active={[stock]} closed={[
    { ...stock, status: "Sold", exitDate: "2026-06-15", quantity: 2 },
    { ...stock, status: "Sold", exitDate: "2026-06-12", quantity: 4 },
  ]} now={now} usdInr={null} />);
  expect(await screen.findByText(/₹5\.00/)).toHaveTextContent("12 Jun 2026");
  expect(fetchCandles).toHaveBeenCalledTimes(1);
});

it("withholds the result when historical ownership cannot be established", async () => {
  render(<CompletedSessionPnl active={[{ ...stock, entryDate: undefined }]} closed={[]} now={now} usdInr={null} />);
  expect(await screen.findByText(/Insufficient history/)).toBeVisible();
  expect(fetchCandles).not.toHaveBeenCalled();
});
