// @vitest-environment node
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { getHoldingDetails, getHoldings, getPortfolioSummary } from "./portfolio";
import { loadSnapshot, type ToolContext } from "../context";
import { project } from "../../../../../src/lib/portfolio/canonicalProjection";
import { economicLink } from "../../../../../src/lib/portfolio/headerClassification";
import { encodeFields } from "../../../_lib/firestore";
import type { PortfolioStock } from "../../../../../src/data/sampleData";
import type { EvidenceLedger } from "../../../../../src/lib/data/snapshotTypes";

/**
 * The dashboard and the assistant must describe the same portfolio with the
 * same words.
 *
 * Production showed the UI saying "4 holdings" while the assistant said
 * "6 active positions". Both were arithmetically right: the snapshot stores one
 * row per LOT, and a ticker can be held as several lots. The defect was the
 * assistant's wording, which implied it was counting distinct securities.
 *
 * These tests pin both numbers and the wording that distinguishes them.
 */

// Never allow a synthetic pricing request to reach an external provider.
beforeEach(() => { vi.stubGlobal("fetch", vi.fn(async () => new Response(null, {status: 503}))); });

afterEach(() => {
  vi.unstubAllGlobals();
});

/** One lot row, in the shape the snapshot stores. */
function lot(overrides: Record<string, unknown>) {
  return {
    id: String(overrides.id ?? Math.random()),
    ticker: "TICK",
    stockName: "Test Co",
    quantity: 10,
    entryPrice: 100,
    cmp: 110,
    exitPrice: null,
    status: "Active",
    market: "NSE",
    ...overrides,
  };
}

function ctxWith(stocks: unknown[]): ToolContext {
  const snapshot = { stocks, trades: [], watchlist: [], alerts: [], fnoTrades: [], executions: [] };
  // Explicitly typed so each memo entry keeps its own result shape.
  const memo = new Map<string, Promise<unknown>>();
  memo.set("snapshot", Promise.resolve({ status: "ok", snapshot, updateTime: null }));
  memo.set("quotes:", Promise.resolve({ quotes: {}, live: false, note: "quotes suppressed in test" }));
  memo.set("usd-inr", Promise.resolve(null));
  return {
    env: {} as never,
    uid: "user-1",
    token: "t",
    now: Date.UTC(2026, 10, 28, 6, 0, 0),
    memo,
  } as unknown as ToolContext;
}

describe("position counting — lots vs distinct holdings", () => {
  // Two tickers, one of which is held as three separate lots: 4 lots, 2 holdings.
  const snapshotStocks = [
    lot({ id: "a1", ticker: "TCS", quantity: 5 }),
    lot({ id: "a2", ticker: "TCS", quantity: 7 }),
    lot({ id: "a3", ticker: "TCS", quantity: 3 }),
    lot({ id: "b1", ticker: "INFY", quantity: 20 }),
  ];

  it("reports distinct holdings separately from active lots", async () => {
    const outcome = await getPortfolioSummary(ctxWith(snapshotStocks));
    expect(outcome.status).toBe("ok");
    if (outcome.status !== "ok") return;

    expect(outcome.data.activeLots).toBe(4);
    expect(outcome.data.holdings).toBe(2);
  });

  it("words the summary so a lot count cannot be mistaken for a holding count", async () => {
    const outcome = await getPortfolioSummary(ctxWith(snapshotStocks));
    if (outcome.status !== "ok") throw new Error("expected ok");

    // The ambiguity that caused the production discrepancy: saying only
    // "4 active positions" next to a UI that shows 2 holdings.
    expect(outcome.summary).toContain("4 active position lots");
    expect(outcome.summary).toContain("2 holdings");
  });

  it("does not say 'lots' for a single-lot-per-holding portfolio", async () => {
    const outcome = await getPortfolioSummary(
      ctxWith([lot({ id: "x", ticker: "TCS" }), lot({ id: "y", ticker: "INFY" })]),
    );
    if (outcome.status !== "ok") throw new Error("expected ok");

    expect(outcome.summary).toContain("2 active position");
    expect(outcome.summary).toContain("2 holdings");
    // With 2 lots across 2 holdings the words must agree, so no lot qualifier.
    expect(outcome.summary).not.toContain("position lots");
  });

  it("counts closed lots separately from closed holdings", async () => {
    const outcome = await getPortfolioSummary(
      ctxWith([
        lot({ id: "o1", ticker: "TCS", status: "Active" }),
        lot({ id: "c1", ticker: "INFY", status: "Sold Profit", exitPrice: 120 }),
        lot({ id: "c2", ticker: "INFY", status: "Sold Profit", exitPrice: 130 }),
      ]),
    );
    if (outcome.status !== "ok") throw new Error("expected ok");

    expect(outcome.data.activeLots).toBe(1);
    expect(outcome.data.closedLots).toBe(2);
    // `holdings` mirrors the dashboard's equity KPI (open tickers only), so it
    // stays 1 here; `closedHoldings` carries the closed side separately.
    expect(outcome.data.holdings).toBe(1);
    expect(outcome.data.closedHoldings).toBe(1);
  });

  it("get_holdings still lists lots, and states the holding count", async () => {
    const outcome = await getHoldings(ctxWith(snapshotStocks), { status: "active", limit: 10 });
    if (outcome.status !== "ok") throw new Error("expected ok");

    expect(outcome.data.count).toBe(4);
    expect(outcome.data.holdings).toBe(2);
    // The rows are lots, so three TCS rows plus one INFY row.
    const rows = outcome.data.rows as Array<{ ticker: string }>;
    expect(rows.filter((r) => r.ticker === "TCS")).toHaveLength(3);
  });

  it("matches the dashboard's own definition of holdings", async () => {
    // The dashboard groups by ticker+market; mirror that exact derivation here so
    // a future change to either side fails this test rather than production.
    const distinct = new Set(
      snapshotStocks.map((s) => `${(s as { market: string }).market}:${(s as { ticker: string }).ticker}`),
    );
    const outcome = await getPortfolioSummary(ctxWith(snapshotStocks));
    if (outcome.status !== "ok") throw new Error("expected ok");
    expect(outcome.data.holdings).toBe(distinct.size);
  });
});

describe("Stage 2.2 assistant canonical projection parity", () => {
  function ctxWithLedger(stocks: unknown[], ledger?: EvidenceLedger): ToolContext {
    const snapshot = { stocks, trades: [], watchlist: [], alerts: [], fnoTrades: [], executions: [], ...(ledger ? { ledger } : {}) };
    const memo = new Map<string, Promise<unknown>>();
    memo.set("snapshot", Promise.resolve({ status: "ok", snapshot, updateTime: "t1" }));
    memo.set("quotes:", Promise.resolve({ quotes: {}, live: false, note: "quotes suppressed in test" }));
    memo.set("usd-inr", Promise.resolve(null));
    return {
      env: {} as never,
      uid: "user-1",
      token: "t",
      now: Date.UTC(2026, 10, 28, 6, 0, 0),
      memo,
    } as unknown as ToolContext;
  }

  it("matches canonicalProjection.project across VOID, duplicates, superseded, partial sales, unresolved summaries, conflicting P&L, and quarantine evidence", async () => {
    const soldForConflict: PortfolioStock = {
      ticker: "RELIANCE",
      stockName: "Reliance",
      isin: "INE002A01018",
      market: "NSE",
      currency: "INR",
      source: "zerodha",
      quantity: 3,
      entryPrice: 83,
      cmp: 0,
      exitPrice: 97,
      status: "Sold Profit",
      statementPnl: 999,
      acquisitionDateKnown: false,
      statementBasis: "trade",
    };
    const link = economicLink(soldForConflict);
    const ledger: EvidenceLedger = {
      version: 1,
      statements: [
        {
          id: "stmt-dual",
          broker: "zerodha",
          venue: "NSE",
          route: "statement",
          payload: JSON.stringify([{
            sheet: "Equity",
            header: 1,
            columns: [{ raw: "Realised P&L", key: "realised p&l", field: "realizedPnl", meaning: "realizedPnl" }],
            rows: [{ number: 2, values: [-999], kind: "SELL", errors: [], links: [link], reported: -999 }],
          }]),
        },
        {
          id: "stmt-quarantine",
          broker: "zerodha",
          venue: "NSE",
          route: "quarantine",
          payload: JSON.stringify([{
            sheet: "Equity",
            header: 1,
            columns: [{ raw: "CashOut", key: "cashout", field: null, meaning: "unsupported" }],
            rows: [{ number: 3, values: [291], kind: "UNKNOWN", errors: ["Unsupported header CashOut"] }],
          }]),
        },
      ],
    };

    const stocks: PortfolioStock[] = [
      // Valid open parent lot (10 units) partially closed by 4-unit linked sale -> 6 remaining
      { ticker: "PART", stockName: "Partial Co", market: "NSE", currency: "INR", entryDate: "2026-01-01", entryPrice: 100, cmp: 120, quantity: 10, status: "Active", lotId: "P1", source: "manual" },
      { ticker: "PART", stockName: "Partial Co", market: "NSE", currency: "INR", entryDate: "2026-01-01", entryPrice: 100, cmp: 120, exitPrice: 130, exitDate: "2026-02-01", quantity: 4, status: "Sold Profit", parentLotId: "P1", tradeId: "T1", source: "manual" },
      // Superseded open lot fully closed by linked sale
      { ticker: "DONE", stockName: "Done Co", market: "NSE", currency: "INR", entryDate: "2026-01-01", entryPrice: 50, cmp: 60, quantity: 5, status: "Active", lotId: "S1", source: "manual" },
      { ticker: "DONE", stockName: "Done Co", market: "NSE", currency: "INR", entryDate: "2026-01-01", entryPrice: 50, cmp: 60, exitPrice: 70, exitDate: "2026-02-01", quantity: 5, status: "Sold Profit", parentLotId: "S1", tradeId: "T2", source: "manual" },
      // Exact duplicate open lot (only 1 counted)
      { ticker: "DUP", stockName: "Dup Co", market: "NSE", currency: "INR", entryDate: "2026-01-01", entryPrice: 200, cmp: 210, quantity: 2, status: "Active", source: "manual" },
      { ticker: "DUP", stockName: "Dup Co", market: "NSE", currency: "INR", entryDate: "2026-01-01", entryPrice: 200, cmp: 210, quantity: 2, status: "Active", source: "manual" },
      // Invalid status row — must never be counted as open or closed
      { ticker: "BADVOID", stockName: "Void Co", market: "NSE", currency: "INR", entryDate: "2026-01-01", entryPrice: 500, cmp: 500, exitPrice: 600, quantity: 10, status: "VOID" as PortfolioStock["status"], source: "manual" },
      // Unresolved summary holding
      { ticker: "UNRES", stockName: "Unresolved Co", market: "UNMAPPED", currency: "INR", entryPrice: 0, cmp: 0, costKnown: false, acquisitionDateKnown: false, quantity: 8, status: "Active", statementBasis: "summary-open-unresolved", source: "groww" },
      // Closed sale with conflicting reported P&L (999 on row + -999 in ledger; gross = 42)
      soldForConflict,
    ];

    const expected = project(stocks, null, ledger);
    const summary = await getPortfolioSummary(ctxWithLedger(stocks, ledger));
    expect(summary.status).toBe("ok");
    if (summary.status !== "ok") return;

    expect(summary.data.openPositions).toBe(expected.active.length);
    expect(summary.data.closedPositions).toBe(expected.closed.length);
    expect(summary.data.investedInr).toBe(expected.totals.investedInr);
    expect(summary.data.currentValueInr).toBe(expected.totals.valueInr);
    expect(summary.data.unrealisedPnlInr).toBe(expected.totals.pricePnlInr);
    expect(summary.data.realisedPnlInr).toBe(expected.realised);
    expect(summary.data.quarantinedCount).toBe(1);
    expect(summary.data.pnlDiscrepancyCount).toBe(1);
    expect(summary.data.excludedCount).toBe(expected.rows.filter((r) => !r.counted).length);
    expect(summary.data.unresolvedCount).toBe(expected.rows.filter((r) => r.unresolvedQuantity > 0).length);
    expect((summary.data.pnlDiscrepancies as Array<{ reportedValues: number[]; calculatedPnl: number }>)[0]).toMatchObject({
      calculatedPnl: 42,
      reportedValues: [-999, 999],
    });
    expect(summary.summary).toContain("quarantined for review");
    expect(summary.summary).toContain("Reported realised P&L differs");

    const closed = await getHoldings(ctxWithLedger(stocks, ledger), { status: "closed", limit: 20 });
    expect(closed.status).toBe("ok");
    if (closed.status === "ok") {
      expect(closed.data.count).toBe(expected.closed.length);
      const tickers = (closed.data.rows as Array<{ ticker: string }>).map((r) => r.ticker);
      expect(tickers).not.toContain("BADVOID");
      expect(tickers).toContain("RELIANCE");
    }

    const active = await getHoldings(ctxWithLedger(stocks, ledger), { status: "active", limit: 20 });
    expect(active.status).toBe("ok");
    if (active.status === "ok") {
      const part = (active.data.rows as Array<{ ticker: string; quantity: number }>).find((r) => r.ticker === "PART");
      expect(part?.quantity).toBe(6);
      const tickers = (active.data.rows as Array<{ ticker: string }>).map((r) => r.ticker);
      expect(tickers).not.toContain("DONE");
      expect(tickers).not.toContain("UNRES");
    }

    const voidDetails = await getHoldingDetails(ctxWithLedger(stocks, ledger), { ticker: "BADVOID" });
    expect(voidDetails.status).toBe("error");
    if (voidDetails.status === "error") {
      expect(voidDetails.message).toMatch(/excluded or pending reconciliation/i);
    }

    const relDetails = await getHoldingDetails(ctxWithLedger(stocks, ledger), { ticker: "RELIANCE" });
    expect(relDetails.status).toBe("ok");
    if (relDetails.status === "ok") {
      expect(relDetails.data.pnlDiscrepancyCount).toBe(1);
      expect((relDetails.data.pnlDiscrepancies as Array<{ reportedValues: number[] }>)[0].reportedValues).toEqual([-999, 999]);
    }
  });

  it("reports quarantined evidence even when stocks array is empty", async () => {
    const ledger: EvidenceLedger = {
      version: 1,
      statements: [{
        id: "Q-only",
        broker: "zerodha",
        venue: "NSE",
        route: "quarantine",
        payload: JSON.stringify([{
          sheet: "Equity",
          header: 1,
          columns: [{ raw: "CashOut", key: "cashout", field: null, meaning: "unsupported" }],
          rows: [{ number: 2, values: [291], kind: "UNKNOWN", errors: ["Unsupported"] }],
        }]),
      }],
    };
    const outcome = await getPortfolioSummary(ctxWithLedger([], ledger));
    expect(outcome.status).toBe("ok");
    if (outcome.status !== "ok") return;
    expect(outcome.data.openPositions).toBe(0);
    expect(outcome.data.quarantinedCount).toBe(1);
    expect(outcome.summary).toContain("1 source row is quarantined for review.");
  });

  it("preserves raw stocks and ledger from loadSnapshot without pre-stripping", async () => {
    const ledger: EvidenceLedger = {
      version: 1,
      statements: [{
        id: "Q1",
        broker: "zerodha",
        venue: "NSE",
        route: "quarantine",
        payload: JSON.stringify([{
          sheet: "Equity",
          header: 1,
          columns: [{ raw: "CashOut", key: "cashout", field: null, meaning: "unsupported" }],
          rows: [{ number: 2, values: [291], kind: "UNKNOWN", errors: ["Unsupported"] }],
        }]),
      }],
    };
    const rawStocks = [
      lot({ id: "v1", ticker: "VOIDED", status: "VOID" }),
      lot({ id: "a1", ticker: "TCS", status: "Active" }),
    ];
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      name: "projects/p/databases/(default)/documents/portfolios/u1",
      updateTime: "2026-11-01T00:00:00Z",
      fields: encodeFields({
        uid: "u1",
        snapshot: { stocks: rawStocks, trades: [], watchlist: [], alerts: [], fnoTrades: [], executions: [], ledger },
      }),
    }), { status: 200 })));
    const ctx = {
      env: { FIREBASE_PROJECT_ID: "p" } as never,
      uid: "u1",
      token: "tok",
      now: Date.UTC(2026, 10, 28, 6, 0, 0),
      memo: new Map<string, Promise<unknown>>(),
    } as ToolContext;
    const loaded = await loadSnapshot(ctx);
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;
    expect(loaded.snapshot.stocks).toHaveLength(2);
    expect(loaded.snapshot.ledger).toEqual(ledger);
  });
});
