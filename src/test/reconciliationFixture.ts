import type { PortfolioStock } from "@/data/sampleData";
import { mergeBrokerHoldings } from "@/lib/brokers/merge";
import type { NormalizedHolding } from "@/lib/brokers/contracts";

/** The same synthetic ledger drives shell, analytics and both download handlers. */
export function reconciliationFixture(): PortfolioStock[] {
  const open: PortfolioStock = {
    ticker: "JPL", stockName: "Synthetic", entryDate: "2026-02-02", status: "Active", market: "NSE",
    currency: "INR", entryPrice: 100, quantity: 10, cmp: 120, lotId: "L", tradeId: "T1", weekHigh52: 130,
  };
  const sale: PortfolioStock = { ...open, status: "Sold Profit", lotId: undefined, parentLotId: "L",
    quantity: 4, exitPrice: 130, exitDate: "2026-02-05" };
  const asOf = "2026-02-06T06:00:00Z";
  const holding: NormalizedHolding = { instrumentId: "I", ticker: "COST", exchange: "NSE",
    currency: "INR", quantity: 10, averagePrice: 100, lastPrice: 120, asOf };
  const first = mergeBrokerHoldings([], "zerodha", "fixture", [holding], asOf);
  const [retained] = mergeBrokerHoldings(first.stocks, "zerodha", "fixture",
    [{ ...holding, averagePrice: null, costKnown: false }], asOf).stocks;
  return [open, sale, { ...retained, ticker: "STALE", broker: { ...retained.broker!, priceKnown: false, instrumentId: "S" } },
    { ...open, ticker: "REVIEW", tradeId: undefined }, { ...sale, ticker: "REVIEW", parentLotId: undefined, tradeId: undefined },
    { ...open, ticker: "OVER" }, { ...sale, ticker: "OVER", quantity: 12 }, retained,
    { ...open, ticker: "FULL" }, { ...sale, ticker: "FULL", quantity: 10 }];
}
