import { describe, expect, it } from "vitest";
import { parseSnapshot } from "./parseSnapshot";
import { preservesLedger, validLedger } from "./snapshotTypes";

it("retains independent evidence without a stock and refuses unsupported ledger versions", () => {
  const ledger = { version: 1, statements: [{ id:"A", broker:"zerodha", venue:"NSE", route:"quarantine",
    payload: JSON.stringify([{sheet:"Equity",header:1,columns:[{raw:"SaleUnknown",key:"saleunknown",field:null,meaning:"unsupported"}],rows:[{number:2,values:["291"],kind:"UNKNOWN",errors:["Unsupported"]}]}]) }] };
  expect(parseSnapshot({...base,stocks:[],ledger})?.ledger).toEqual(ledger);
  expect(parseSnapshot({...base,ledger:{...ledger,version:2}})).toBeNull();
  expect(parseSnapshot({...base,ledger:{version:1,statements:[{}]}})).toBeNull();
});

describe("Stage 2.2 strict ledger validation and immutability", () => {
  const makeStatement = (blockOverrides: Record<string, unknown> = {}, stmtOverrides: Record<string, unknown> = {}) => ({
    id: "S1",
    broker: "zerodha",
    venue: "NSE",
    route: "quarantine" as const,
    payload: JSON.stringify([{
      sheet: "Equity",
      header: 1,
      columns: [{ raw: "CashOut", key: "cashout", field: null, meaning: "unsupported" }],
      rows: [{ number: 2, values: [291], kind: "UNKNOWN", errors: ["Unsupported"] }],
      ...blockOverrides,
    }]),
    ...stmtOverrides,
  });

  it("rejects non-positive header indexes, empty rows/columns, duplicate row numbers, and missing meaning", () => {
    expect(validLedger({ version: 1, statements: [makeStatement()] })).toBe(true);
    expect(validLedger({ version: 1, statements: [makeStatement({ header: 0 })] })).toBe(false);
    expect(validLedger({ version: 1, statements: [makeStatement({ header: -1 })] })).toBe(false);
    expect(validLedger({ version: 1, statements: [makeStatement({ columns: [] })] })).toBe(false);
    expect(validLedger({ version: 1, statements: [makeStatement({
      columns: [{ raw: "CashOut", key: "cashout", field: null }],
    })] })).toBe(false);
    expect(validLedger({ version: 1, statements: [makeStatement({
      columns: [{ raw: "CashOut", key: "cashout", field: null, meaning: "" }],
    })] })).toBe(false);
    expect(validLedger({ version: 1, statements: [makeStatement({ rows: [] })] })).toBe(false);
    expect(validLedger({ version: 1, statements: [makeStatement({
      rows: [
        { number: 2, values: [291], kind: "UNKNOWN", errors: [] },
        { number: 2, values: [300], kind: "UNKNOWN", errors: [] },
      ],
    })] })).toBe(false);
    expect(validLedger({ version: 1, statements: [makeStatement({
      rows: [{ number: 0, values: [291], kind: "UNKNOWN", errors: [] }],
    })] })).toBe(false);
  });

  it("detects added, removed, or modified statement metadata fields in preservesLedger", () => {
    const baseLedger = { version: 1 as const, statements: [makeStatement()] };
    expect(preservesLedger(baseLedger, baseLedger)).toBe(true);
    expect(preservesLedger(baseLedger, { version: 1, statements: [makeStatement({}, { charges: 10 })] })).toBe(false);
    expect(preservesLedger(
      { version: 1, statements: [makeStatement({}, { charges: 10 })] },
      { version: 1, statements: [makeStatement({}, { charges: 25 })] },
    )).toBe(false);
    expect(preservesLedger(
      { version: 1, statements: [makeStatement({}, { adjustments: 5 })] },
      baseLedger,
    )).toBe(false);
    expect(preservesLedger(baseLedger, { version: 1, statements: [] })).toBe(false);
    expect(preservesLedger(baseLedger, { version: 1, statements: [makeStatement({ header: 0 })] })).toBe(false);
  });
});

const base = {
  stocks: [
    { ticker: "RELIANCE", stockName: "Reliance", entryDate: "2025-01-01", entryPrice: 100, cmp: 110, weekHigh52: 120, quantity: 1, status: "Active" },
    { ticker: "AAPL", stockName: "Apple", entryDate: "2025-01-01", entryPrice: 100, cmp: 110, weekHigh52: 120, quantity: 1, status: "Active", market: "US", currency: "USD" },
  ],
  trades: [],
  watchlist: [],
  alerts: [],
};

describe("parseSnapshot market defaults", () => {
  it("defaults legacy rows to NSE / INR / manual", () => {
    const parsed = parseSnapshot(base);
    expect(parsed?.stocks[0]).toMatchObject({ market: "NSE", currency: "INR", source: "manual" });
    expect(parsed?.stocks[1]).toMatchObject({ market: "US", currency: "USD", source: "manual" });
  });

  it("derives an absent currency from the market, not always INR", () => {
    // A U.S. row without a stored currency must not reload as INR: at fx = 1
    // that would value a dollar position as rupees.
    const parsed = parseSnapshot({
      ...base,
      stocks: [
        { ticker: "AAPL", stockName: "Apple", entryDate: "2025-01-01", entryPrice: 100, cmp: 110, quantity: 1, status: "Active", market: "US" },
        { ticker: "MSFT", stockName: "Microsoft", entryDate: "2025-01-01", entryPrice: 100, cmp: 110, quantity: 1, status: "Active", market: "US", currency: "INR" },
        { ticker: "RELIANCE", stockName: "Reliance", entryDate: "2025-01-01", entryPrice: 100, cmp: 110, quantity: 1, status: "Active", market: "NSE" },
        { ticker: "TSLA", stockName: "Tesla", entryDate: "2025-01-01", entryPrice: 100, cmp: 110, quantity: 1, status: "Active", market: "US", currency: "EUR" },
        { ticker: "INFY", stockName: "Infosys", entryDate: "2025-01-01", entryPrice: 100, cmp: 110, quantity: 1, status: "Active", market: "NSE", currency: "USD" },
      ],
    });
    expect(parsed?.stocks[0]).toMatchObject({ market: "US", currency: "USD" });
    // Market decides: a contradicting INR on a US row would be inert downstream
    // (`currencyOf` reads US as USD), so it is corrected instead of preserved.
    expect(parsed?.stocks[1]).toMatchObject({ market: "US", currency: "USD" });
    expect(parsed?.stocks[2]).toMatchObject({ market: "NSE", currency: "INR" });
    // Garbage falls back to the market default.
    expect(parsed?.stocks[3]).toMatchObject({ market: "US", currency: "USD" });
    expect(parsed?.stocks[4]).toMatchObject({ market: "NSE", currency: "INR" });
  });

  it("defaults executions to an empty array", () => {
    expect(parseSnapshot(base)?.executions).toEqual([]);
  });

  it("keeps valid executions and drops malformed ones", () => {
    const parsed = parseSnapshot({
      ...base,
      executions: [
        { id: "indmoney:1", source: "indmoney", market: "NSE", ticker: "RELIANCE", side: "BUY", quantity: 1, price: 100, executedAt: "2025-01-01T10:00:00.000Z", currency: "INR" },
        { id: "bad", source: "indmoney", market: "NSE", ticker: "", side: "BUY", quantity: 0, price: 0, executedAt: "nope", currency: "INR" },
      ],
    });
    expect(parsed?.executions).toHaveLength(1);
    expect(parsed?.executions?.[0].id).toBe("indmoney:1");
  });
});

it("retains explicit trading venues and never rewrites an unknown venue to NSE",()=>{
  const venues = ["NYSE","NASDAQ","US","BSE","NSE","OTHER"];
  const stocks = venues.map(market=>({...base.stocks[0],market,...(market==="OTHER"?{currency:"USD"}:{})}));
  const parsed = parseSnapshot({...base,stocks})!;
  expect(parsed.stocks.map(s=>s.market)).toEqual(venues);
  expect(parsed.stocks.map(s=>s.currency)).toEqual(["USD","USD","USD","INR","INR","USD"]);
});

it("preserves invalid statuses with rawStatus, omits blank entryDate, and keeps upstox source (F106-02, F106-03)", () => {
  const parsed = parseSnapshot({
    ...base,
    stocks: [
      { ...base.stocks[0], entryDate: "", status: "VOID", source: "upstox" },
      { ...base.stocks[0], entryDate: "   ", status: "Active", acquisitionDateKnown: false },
    ],
  })!;
  expect(parsed.stocks[0]).toMatchObject({ status: "VOID", rawStatus: "VOID", source: "upstox", acquisitionDateKnown: false });
  expect(parsed.stocks[0].entryDate).toBeUndefined();
  expect(parsed.stocks[1].acquisitionDateKnown).toBe(false);
  expect(parsed.stocks[1].entryDate).toBeUndefined();
});
