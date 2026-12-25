import { describe, expect, it } from "vitest";
import { brokerHoldingKey, mergeBrokerHoldings } from "./merge";
import { reconcileLots } from "@/lib/portfolio/positions";
import { portfolioTotals } from "@/lib/portfolio/valuation";
import { buildHistory } from "@/components/history/positionHistory";
import type { PortfolioStock } from "@/data/sampleData";
import type { NormalizedHolding } from "./contracts";

const CONNECTION = "conn-1";
const SYNCED_AT = "2026-10-28T04:00:00.000Z";

const manual: PortfolioStock = {
  ticker: "INFY",
  stockName: "Infosys",
  entryDate: "2025-01-01",
  entryPrice: 100,
  cmp: 110,
  weekHigh52: 120,
  quantity: 3,
  status: "Active",
};

const synced: PortfolioStock = {
  ...manual,
  broker: {
    provider: "zerodha",
    connectionId: CONNECTION,
    key: brokerHoldingKey("zerodha", CONNECTION, "INE009A01021"),
    instrumentId: "INE009A01021",
    source: "holding",
    quantity: 10,
    averagePrice: 1500,
    lastSyncedAt: "2026-10-01T00:00:00.000Z",
  },
};

const otherConnection: PortfolioStock = {
  ...manual,
  broker: {
    provider: "groww",
    connectionId: "conn-2",
    key: brokerHoldingKey("groww", "conn-2", "INE002A01018"),
    instrumentId: "INE002A01018",
    source: "holding",
    quantity: 5,
    averagePrice: 2500,
    lastSyncedAt: "2026-10-01T00:00:00.000Z",
  },
};

const holding = (over: Partial<NormalizedHolding> = {}): NormalizedHolding => ({
  instrumentId: "INE009A01021",
  ticker: "INFY",
  exchange: "NSE",
  currency: "INR",
  quantity: 12,
  averagePrice: 1550,
  lastPrice: 1600,
  asOf: SYNCED_AT,
  ...over,
});

describe("mergeBrokerHoldings", () => {
  it("updates only rows carrying this connection's provenance", () => {
    const result = mergeBrokerHoldings(
      [manual, synced, otherConnection],
      "zerodha",
      CONNECTION,
      [holding()],
      SYNCED_AT,
    );

    expect(result.stocks).toHaveLength(3);
    expect(result.added).toBe(0);
    expect(result.updated).toBe(1);
    expect(result.skipped).toBe(0);

    const [nextManual, nextSynced, nextOther] = result.stocks;
    expect(nextManual).toBe(manual);
    expect(nextOther).toBe(otherConnection);
    expect(nextSynced).toMatchObject({
      ticker: "INFY",
      quantity: 12,
      entryPrice: 1550,
      cmp: 1600,
      status: "Active",
      broker: {
        provider: "zerodha",
        connectionId: CONNECTION,
        quantity: 12,
        averagePrice: 1550,
        lastSyncedAt: SYNCED_AT,
      },
    });
  });

  it("adds a new provenance row without fabricating missing mark or acquisition date (F02)", () => {
    const result = mergeBrokerHoldings(
      [manual],
      "zerodha",
      CONNECTION,
      [holding({ instrumentId: "INE002A01018", ticker: "RELIANCE", quantity: 7, averagePrice: 2500, lastPrice: undefined })],
      SYNCED_AT,
    );

    expect(result.added).toBe(1);
    expect(result.updated).toBe(0);
    expect(result.missing).toBe(0);
    expect(result.stocks).toHaveLength(2);
    const added = result.stocks[1];
    expect(added.weekHigh52).toBeUndefined();
    expect(added).toMatchObject({
      ticker: "RELIANCE",
      entryDate: "",
      entryPrice: 2500,
      costKnown: true,
      cmp: 0,
      market: "NSE",
      currency: "INR",
      quantity: 7,
      status: "Active",
      broker: {
        provider: "zerodha",
        connectionId: CONNECTION,
        key: brokerHoldingKey("zerodha", CONNECTION, "INE002A01018"),
        instrumentId: "INE002A01018",
        source: "holding",
        quantity: 7,
        averagePrice: 2500,
        costKnown: true,
        priceKnown: false,
        acquisitionDateKnown: false,
        snapshotState: "present",
        lastSyncedAt: SYNCED_AT,
      },
    });
    expect(portfolioTotals([added].map((stock) => ({ stock, cmp: stock.cmp })), null)).toMatchObject({
      pricedCount: 0,
      unpricedCount: 1,
      valueInr: 0,
    });
  });

  it("flags vanished holdings on a complete snapshot without fabricating sales or erasing history (F01)", () => {
    const first = mergeBrokerHoldings(
      [],
      "groww",
      "mock",
      [
        holding({ instrumentId: "JPL", ticker: "JPL", quantity: 10, averagePrice: 100, lastPrice: 120 }),
        holding({ instrumentId: "HEROMOTORS", ticker: "HEROMOTORS", quantity: 10, averagePrice: 100, lastPrice: 120 }),
      ],
      "2026-06-15T05:30:00Z",
    );
    const second = mergeBrokerHoldings(
      first.stocks,
      "groww",
      "mock",
      [holding({ instrumentId: "HEROMOTORS", ticker: "HEROMOTORS", quantity: 10, averagePrice: 100, lastPrice: 120 })],
      "2026-06-16T05:30:00Z",
      { completeSnapshot: true },
    );

    expect(second.missing).toBe(1);
    expect(second.stocks).toHaveLength(2);
    expect(second.stocks[0].status).toBe("Active");
    expect(second.stocks[0].exitPrice).toBeUndefined();
    expect(second.stocks[0].broker?.snapshotState).toBe("missing_from_snapshot");
    expect(second.stocks[0].broker?.absentSinceSyncAt).toBe("2026-06-16T05:30:00Z");

    const check = reconcileLots(second.stocks);
    expect(check.activeIndexes).toEqual([1]);
    expect(check.closedIndexes).toEqual([]);
    expect(check.issues).toEqual([expect.objectContaining({ index: 0, kind: "missing-from-snapshot", ticker: "JPL" })]);
    expect(portfolioTotals(check.activeIndexes.map((i) => ({ stock: second.stocks[i], cmp: second.stocks[i].cmp })), null)).toMatchObject({
      investedInr: 1000,
      valueInr: 1200,
      pricePnlInr: 200,
      pricedCount: 1,
    });
  });

  it("reconciles complete empty snapshots, ignores omissions on partial snapshots, and respects venue scope (F01)", () => {
    const first = mergeBrokerHoldings(
      [manual],
      "groww",
      "mock",
      [
        holding({ instrumentId: "NSE:A", ticker: "A", exchange: "NSE", quantity: 1, averagePrice: 100, lastPrice: 110 }),
        holding({ instrumentId: "BSE:B", ticker: "B", exchange: "BSE", quantity: 1, averagePrice: 100, lastPrice: 110 }),
      ],
      SYNCED_AT,
    );

    const partial = mergeBrokerHoldings(first.stocks, "groww", "mock", [], "2026-10-29T04:00:00.000Z", { completeSnapshot: false });
    expect(partial.missing).toBe(0);
    expect(reconcileLots(partial.stocks).activeIndexes).toHaveLength(3);

    const nseOnly = mergeBrokerHoldings(
      first.stocks,
      "groww",
      "mock",
      [],
      "2026-10-29T04:00:00.000Z",
      { completeSnapshot: true, exchanges: ["NSE"] },
    );
    expect(nseOnly.missing).toBe(1);
    expect(nseOnly.stocks[1].broker?.snapshotState).toBe("missing_from_snapshot");
    expect(nseOnly.stocks[2].broker?.snapshotState).toBe("present");

    const emptyAll = mergeBrokerHoldings(first.stocks, "groww", "mock", [], "2026-10-30T04:00:00.000Z", { completeSnapshot: true });
    expect(emptyAll.missing).toBe(2);
    expect(reconcileLots(emptyAll.stocks).activeIndexes).toEqual([0]); // manual row preserved
  });

  it("keeps unknown zero broker cost as unknown across dashboard and history (F03)", () => {
    const merged = mergeBrokerHoldings(
      [],
      "groww",
      "mock",
      [holding({ instrumentId: "X", ticker: "X", quantity: 10, averagePrice: 0, lastPrice: 120 })],
      "2026-06-15T05:30:00Z",
    );
    const row = merged.stocks[0];
    expect(row.costKnown).toBe(false);
    expect(row.broker?.averagePrice).toBeNull();
    expect(portfolioTotals([{ stock: row, cmp: row.cmp }], null)).toMatchObject({
      valueInr: 1200,
      investedInr: null,
      pricePnlInr: null,
      pricedCount: 1,
      unknownCostCount: 1,
      costKnownCount: 0,
    });
    expect(buildHistory([row], null)[0].unrealisedInr).toBeNull();

    const confirmed = mergeBrokerHoldings(
      [],
      "groww",
      "mock",
      [holding({ instrumentId: "Y", ticker: "Y", quantity: 10, averagePrice: 0, costKnown: true, lastPrice: 120 })],
      "2026-06-15T05:30:00Z",
    );
    expect(portfolioTotals([{ stock: confirmed.stocks[0], cmp: 120 }], null)).toMatchObject({
      valueInr: 1200,
      investedInr: 0,
      pricePnlInr: 1200,
      costKnownCount: 1,
      unknownCostCount: 0,
    });
    expect(buildHistory(confirmed.stocks, null)[0].unrealisedInr).toBe(1200);
  });

  it("clears missing_from_snapshot if the holding reappears in a later complete snapshot (F01)", () => {
    const first = mergeBrokerHoldings([], "groww", "mock", [holding({ instrumentId: "JPL", ticker: "JPL", lastPrice: 120 })], SYNCED_AT);
    const absent = mergeBrokerHoldings(first.stocks, "groww", "mock", [], "2026-10-29T04:00:00.000Z");
    expect(absent.stocks[0].broker?.snapshotState).toBe("missing_from_snapshot");
    const back = mergeBrokerHoldings(absent.stocks, "groww", "mock", [holding({ instrumentId: "JPL", ticker: "JPL", lastPrice: 125 })], "2026-10-30T04:00:00.000Z");
    expect(back.stocks[0].broker?.snapshotState).toBe("present");
    expect(back.stocks[0].broker?.absentSinceSyncAt).toBeUndefined();
    expect(reconcileLots(back.stocks).activeIndexes).toEqual([0]);
  });

  it("preserves a sold lot on re-entry and keeps the broker venue", () => {
    const sold = { ...synced, status: "Sold Profit" as const, exitPrice: 1600 };
    const result = mergeBrokerHoldings([sold], "zerodha", CONNECTION, [holding({exchange: "BSE"})], SYNCED_AT);
    expect(result.stocks[0]).toEqual(sold);
    expect(result.stocks[1].market).toBe("BSE");
  });

  it("skips non-positive quantities instead of importing a closed position", () => {
    const result = mergeBrokerHoldings(
      [],
      "zerodha",
      CONNECTION,
      [holding({ quantity: 0 }), holding({ instrumentId: "X", quantity: -4 })],
      SYNCED_AT,
    );

    expect(result.stocks).toHaveLength(0);
    expect(result.added).toBe(0);
    expect(result.skipped).toBe(2);
  });

  it("keeps the existing cmp when the provider omits a last price", () => {
    const result = mergeBrokerHoldings(
      [synced],
      "zerodha",
      CONNECTION,
      [holding({ lastPrice: undefined })],
      SYNCED_AT,
    );

    expect(result.stocks[0].cmp).toBe(manual.cmp);
  });
});

describe("P102 broker evidence precedence", () => {
  const sync = (rows: PortfolioStock[], changes: Partial<NormalizedHolding>, connection = CONNECTION) =>
    mergeBrokerHoldings(rows, "zerodha", connection, [holding({ averagePrice: 100, acquiredOn: "2025-01-01", isin: "A", ...changes })], SYNCED_AT).stocks;
  const unknown = { costKnown: false, averagePrice: null };
  it("retains known cost only for unchanged lots and honours corrections and confirmed zero", () => {
    const first = sync([], {});
    const twice = sync(sync(first, unknown), unknown);
    expect(twice[0]).toMatchObject({ entryPrice: 100, costKnown: true, broker: { averagePrice: 100, costKnown: true } });
    expect(sync(twice, { averagePrice: 110 })[0].entryPrice).toBe(110);
    const free = sync(first, { costKnown: true, averagePrice: 0 });
    expect(sync(free, unknown)[0]).toMatchObject({ costKnown: true, entryPrice: 0 });
    expect(sync(sync([], unknown), {})[0].entryPrice).toBe(100);
    for (const change of [{ quantity: 20 }, { isin: "B" }, { acquiredOn: "2026-01-01" }, { ticker: "NEW" }]) {
      expect(sync(first, { ...unknown, ...change })[0].costKnown).toBe(false);
    }
    expect(sync(first, unknown, "other").map(s => s.costKnown)).toEqual([true, false]);
    expect(sync(first, { ...unknown, instrumentId: "other" }).map(s => s.costKnown)).toEqual([true, false]);
  });
  it("excludes positive unknown marks across mixed totals and history until verified", () => {
    const stale = { ...synced, cmp: 120, broker: { ...synced.broker!, priceKnown: false } };
    expect(portfolioTotals([manual, stale].map(stock => ({ stock, cmp: stock.cmp })), null)).toMatchObject({
      pricedCount: 1, unpricedCount: 1, valueInr: 330, pricePnlInr: 30,
    });
    expect(buildHistory([stale], null)[0]).toMatchObject({ marketValueInr: null, unrealisedInr: null });
    const verified = sync([stale], { lastPrice: 120 })[0];
    expect(portfolioTotals([{ stock: verified, cmp: 120 }], null).pricedCount).toBe(1);
  });
});
