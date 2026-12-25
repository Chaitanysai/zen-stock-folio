import { describe, expect, it } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import { outcomeDistribution, realisedByPeriod, sourceBreakdown, unrealisedByHolding } from "./pnlCharts";
import { realisedPnlInr } from "./valuation";

const lot = (over: Partial<PortfolioStock>): PortfolioStock => ({
  ticker: "AAA", stockName: "Alpha", sector: "IT", entryDate: "01-Jan-2026", entryPrice: 100, cmp: 110,
  weekHigh52: 0, weekLow52: 0, quantity: 10, status: "Active", market: "NSE", ...over,
} as PortfolioStock);

const sold = (exitPrice: number, exitDate: string | undefined, over: Partial<PortfolioStock> = {}) =>
  lot({ status: exitPrice >= 100 ? "Sold Profit" : "Sold Loss", exitPrice, exitDate, ...over });

describe("realisedByPeriod", () => {
  it("zero-fills months between exits and sums to the dashboard realised total", () => {
    const closed = [sold(120, "15-Jan-2026"), sold(90, "03-Mar-2026"), sold(105, "20-Mar-2026")];
    const result = realisedByPeriod(closed, null);
    expect(result.months.map((m) => [m.label, m.value, m.lots])).toEqual([
      ["Jan '26", 200, 1], ["Feb '26", 0, 0], ["Mar '26", -50, 2],
    ]);
    expect(result.years).toEqual([{ key: "2026", label: "2026", value: 150, lots: 3 }]);
    const dashboard = closed.reduce((sum, s) => sum + (realisedPnlInr(s, null) ?? 0), 0);
    expect(result.total).toBe(dashboard);
  });

  it("counts undated, unscoreable and rate-less lots instead of valuing them", () => {
    const result = realisedByPeriod([
      sold(120, undefined),
      lot({ status: "Sold Profit", exitPrice: Number.NaN, exitDate: "01-Feb-2026" }),
      sold(120, "01-Feb-2026", { market: "US", currency: "USD" }),
    ], null);
    expect(result).toMatchObject({ months: [], total: 0, undated: 1, unscoreable: 1, fxExcluded: 1 });
  });

  it("converts USD lots at the supplied rate", () => {
    const result = realisedByPeriod([sold(120, "01-Feb-2026", { market: "US", currency: "USD" })], 80);
    expect(result.total).toBe(16000);
  });
});

describe("unrealisedByHolding", () => {
  it("groups lots of one listing, ranks by size and discloses unpriced lots", () => {
    const result = unrealisedByHolding([
      lot({ ticker: "AAA", cmp: 110 }),
      lot({ ticker: "AAA", cmp: 110, entryPrice: 105 }),
      lot({ ticker: "BBB", cmp: 50 }),
      lot({ ticker: "CCC", cmp: Number.NaN }),
    ], null);
    expect(result.holdings.map((h) => [h.label, h.value, h.lots])).toEqual([["BBB", -500, 1], ["AAA", 150, 2]]);
    expect(result.total).toBe(-350);
    expect(result.excluded).toBe(1);
  });

  it("labels the same ticker on two exchanges by market", () => {
    const result = unrealisedByHolding([lot({ ticker: "X", market: "NSE" }), lot({ ticker: "X", market: "BSE", cmp: 120 })], null);
    expect(result.holdings.map((h) => h.label)).toEqual(["X · BSE", "X · NSE"]);
  });
});

describe("outcomeDistribution", () => {
  it("never counts an unknown result as a loss", () => {
    const result = outcomeDistribution([
      sold(120, "01-Jan-2026"), sold(90, "01-Jan-2026"), sold(100, "01-Jan-2026"),
      lot({ status: "Sold Loss", exitPrice: Number.NaN }),
    ], null);
    expect(result).toMatchObject({ wins: 1, losses: 1, breakEven: 1, unknown: 1, grossProfit: 200, grossLoss: -100, net: 100 });
  });
});

describe("sourceBreakdown", () => {
  it("sums each source and reconciles with portfolio totals", () => {
    const rows = [
      lot({ source: "manual", cmp: 110 }),
      lot({ source: "indmoney", cmp: 90 }),
      sold(130, "01-Feb-2026", { source: "indmoney" }),
      lot({ source: "indmoney", cmp: Number.NaN }),
    ];
    const result = sourceBreakdown(rows, null);
    expect(result.map((r) => [r.label, r.lots, r.invested, r.realised, r.unrealised, r.excluded])).toEqual([
      ["INDmoney", 3, 2000, 300, -100, 1],
      ["Manual", 1, 1000, null, 100, 0],
    ]);
    expect(result.reduce((s, r) => s + (r.unrealised ?? 0), 0)).toBe(unrealisedByHolding(rows, null).total);
    expect(result.reduce((s, r) => s + (r.realised ?? 0), 0)).toBe(realisedByPeriod(rows, null).total);
  });
});
