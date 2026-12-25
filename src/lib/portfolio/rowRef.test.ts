import { describe, expect, it } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import { findRow, rowRef } from "./rowRef";

const row = (ticker: string, over: Partial<PortfolioStock> = {}): PortfolioStock => ({
  ticker, stockName: ticker, entryDate: "2026-01-01", entryPrice: 100, cmp: 110, quantity: 1, status: "Active", ...over,
});

describe("rowRef / findRow", () => {
  const stocks = [row("HEROMOTOCO"), row("TCS"), row("HEROMOTOCO", { quantity: 2 }), row("HEROMOTOCO", { market: "US" })];

  it("names each row uniquely even when the instrument repeats", () => {
    const refs = stocks.map((_, i) => rowRef(stocks, i));
    expect(refs).toEqual(["NSE:HEROMOTOCO#0", "NSE:TCS#0", "NSE:HEROMOTOCO#1", "US:HEROMOTOCO#0"]);
    expect(new Set(refs).size).toBe(stocks.length);
  });

  it("round-trips every row", () => {
    stocks.forEach((_, i) => expect(findRow(stocks, rowRef(stocks, i))).toBe(i));
  });

  it("resolves a bare instrument key only when it is unambiguous", () => {
    expect(findRow(stocks, "NSE:TCS")).toBe(1);
    expect(findRow(stocks, "NSE:HEROMOTOCO")).toBe(-1);
  });

  it("rejects malformed or missing references", () => {
    expect(findRow(stocks, "NSE:TCS#1")).toBe(-1);
    expect(findRow(stocks, "NSE:TCS#-1")).toBe(-1);
    expect(findRow(stocks, "NSE:TCS#x")).toBe(-1);
  });
});
