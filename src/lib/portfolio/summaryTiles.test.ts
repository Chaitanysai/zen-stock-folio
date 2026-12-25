import { describe, expect, it } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import { assetMix, dayMovers, returnLeaders } from "./summaryTiles";

const lot = (over: Partial<PortfolioStock>): PortfolioStock => ({
  ticker: "AAA", stockName: "Alpha", sector: "IT", entryDate: "01-Jan-2026", entryPrice: 100, cmp: 110,
  weekHigh52: 0, weekLow52: 0, quantity: 10, status: "Active", market: "NSE", ...over,
} as PortfolioStock);

describe("dayMovers", () => {
  it("ranks only eligible current-session moves and adds lots of one listing", () => {
    const result = dayMovers([
      { stock: lot({ ticker: "AAA" }), eligible: true, change: 2, changePercent: 1.8 },
      { stock: lot({ ticker: "AAA", quantity: 5 }), eligible: true, change: 2, changePercent: 1.8 },
      { stock: lot({ ticker: "BBB" }), eligible: true, change: -5, changePercent: -4 },
      { stock: lot({ ticker: "CCC" }), eligible: false, change: 50, changePercent: 40 },
    ], null);
    expect(result.gainer).toMatchObject({ ticker: "AAA", dayPnl: 30 });
    expect(result.loser).toMatchObject({ ticker: "BBB", dayPnl: -50 });
    expect(result.rows.map((r) => r.ticker)).toEqual(["BBB", "AAA"]);
    expect(result.missing).toBe(1);
  });

  it("has no gainer when nothing rose, and excludes USD without a rate", () => {
    const result = dayMovers([
      { stock: lot({ ticker: "BBB" }), eligible: true, change: -1, changePercent: -1 },
      { stock: lot({ ticker: "AAPL", market: "US", currency: "USD" }), eligible: true, change: 3, changePercent: 2 },
    ], null);
    expect(result.gainer).toBeNull();
    expect(result.loser?.ticker).toBe("BBB");
    expect(result.missing).toBe(1);
  });
});

describe("returnLeaders", () => {
  it("ranks listings by return and skips a listing with an unpriced lot", () => {
    const result = returnLeaders([
      lot({ ticker: "AAA", cmp: 150 }),
      lot({ ticker: "BBB", cmp: 80 }),
      lot({ ticker: "CCC", cmp: 300 }),
      lot({ ticker: "CCC", cmp: Number.NaN }),
    ], null);
    expect(result.gainer).toMatchObject({ ticker: "AAA", pct: 50, pnl: 500 });
    expect(result.loser).toMatchObject({ ticker: "BBB", pct: -20 });
    expect(result.unpriced).toBe(1);
  });

  it("returns no loser when every listing is up", () => {
    expect(returnLeaders([lot({ cmp: 120 })], null).loser).toBeNull();
  });
});

describe("assetMix", () => {
  it("keeps unknown values unknown instead of zero", () => {
    const mix = assetMix({ equityValueInr: 0, pricedEquity: 0, activeListings: 2, unpricedEquity: 2, fnoOpen: 1, fnoPricedGross: [Number.NaN], watchlist: 3 });
    expect(mix).toMatchObject({ equityValue: null, fnoGross: null, fnoPriced: 0, watchlist: 3 });
  });
});
