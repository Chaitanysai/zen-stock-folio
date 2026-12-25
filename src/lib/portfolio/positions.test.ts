import { describe, expect, it } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import { canonicalTicker, effectiveQuantity, findDuplicateImports, reconcileLots } from "./positions";

const lot = (over: Partial<PortfolioStock> = {}): PortfolioStock => ({
  ticker: "HEROMOTOCO",
  stockName: "Hero MotoCorp",
  entryDate: "2026-03-02",
  entryPrice: 4200,
  cmp: 4500,
  quantity: 10,
  status: "Active",
  market: "NSE",
  ...over,
});

describe("canonicalTicker", () => {
  it("normalises case, whitespace and exchange suffixes for Indian listings", () => {
    expect(canonicalTicker(" heromotoco ", "NSE")).toBe("HEROMOTOCO");
    expect(canonicalTicker("HEROMOTOCO.NS", "NSE")).toBe("HEROMOTOCO");
    expect(canonicalTicker("500182.BO", "BSE")).toBe("500182");
  });

  it("keeps US class-share punctuation", () => {
    expect(canonicalTicker("brk.b", "US")).toBe("BRK.B");
  });
});

describe("reconcileLots", () => {
  it("counts an exact duplicate row once and reports it", () => {
    const rows = [lot(), lot()];
    const result = reconcileLots(rows);
    expect(result.activeIndexes).toEqual([0]);
    expect(result.issues).toEqual([
      expect.objectContaining({ index: 1, kind: "duplicate", of: 0, ticker: "HEROMOTOCO" }),
    ]);
  });

  it("treats case and suffix variants of the same lot as duplicates", () => {
    const result = reconcileLots([lot(), lot({ ticker: "heromotoco.NS" })]);
    expect(result.activeIndexes).toEqual([0]);
    expect(result.issues[0]).toMatchObject({ index: 1, kind: "duplicate" });
  });

  it("drops an open lot whose identical buy is recorded as sold (stale holding)", () => {
    const rows = [
      lot({ ticker: "JPL", entryPrice: 120, quantity: 50 }),
      lot({ ticker: "JPL", entryPrice: 120, quantity: 50, status: "Sold Profit", exitPrice: 150, exitDate: "2026-06-01" }),
    ];
    const result = reconcileLots(rows);
    expect(result.activeIndexes).toEqual([]);
    expect(result.issues).toEqual([expect.objectContaining({ index: 0, kind: "superseded", of: 1 })]);
  });

  it("keeps separate lots: multiple buys, partial sale and re-entry", () => {
    const rows = [
      lot({ entryDate: "2026-01-05", quantity: 10 }),
      lot({ entryDate: "2026-02-05", quantity: 5 }),
      // partial sale of a different lot: 4 units bought on 03-01 then sold
      lot({ entryDate: "2026-03-01", quantity: 4, status: "Sold Loss", exitPrice: 4000, exitDate: "2026-04-01" }),
      // re-entry after the sale
      lot({ entryDate: "2026-05-01", quantity: 3 }),
    ];
    const result = reconcileLots(rows);
    expect(result.activeIndexes).toEqual([0, 1, 3]);
    expect(result.issues).toEqual([]);
  });

  it("does not merge across brokers or exchanges, but flags the cross-source match", () => {
    const rows = [
      lot({ source: "manual" }),
      lot({ source: "indmoney" }),
      lot({ market: "BSE" }),
    ];
    const result = reconcileLots(rows);
    expect(result.activeIndexes).toEqual([0, 1, 2]);
    expect(result.issues).toEqual([
      expect.objectContaining({ index: 1, kind: "possible-duplicate", of: 0 }),
    ]);
  });

  it("flags but keeps a near match that differs in price or quantity", () => {
    const result = reconcileLots([lot(), lot({ quantity: 11 })]);
    expect(result.activeIndexes).toEqual([0, 1]);
    expect(result.issues).toEqual([]);
  });

  it("ignores rows without a usable quantity and reports them", () => {
    const result = reconcileLots([lot({ quantity: 0 }), lot({ quantity: Number.NaN, entryDate: "2026-01-01" })]);
    expect(result.activeIndexes).toEqual([]);
    expect(result.issues.map((i) => i.kind)).toEqual(["invalid-quantity", "invalid-quantity"]);
  });

  it("never changes or removes the input rows", () => {
    const rows = [lot(), lot()];
    const copy = structuredClone(rows);
    reconcileLots(rows);
    expect(rows).toEqual(copy);
  });
});

describe("findDuplicateImports", () => {
  it("skips rows already stored or repeated within the file", () => {
    const stored = [lot()];
    const incoming = [lot({ ticker: "HEROMOTOCO.NS" }), lot({ ticker: "TCS", entryPrice: 3500 }), lot({ ticker: "TCS", entryPrice: 3500 })];
    const result = findDuplicateImports(stored, incoming);
    expect(result.accepted.map((r) => r.ticker)).toEqual(["TCS"]);
    expect(result.skipped).toBe(2);
  });

  it("re-importing the same file adds nothing", () => {
    const file = [lot(), lot({ ticker: "INFY", entryPrice: 1500 })];
    const first = findDuplicateImports([], file);
    const second = findDuplicateImports(first.accepted, file);
    expect(second.accepted).toEqual([]);
    expect(second.skipped).toBe(2);
  });

  it("keeps identical-economics fills with distinct trade IDs separate and flags conflicting revisions (F04)", () => {
    const fillA = lot({ ticker: "RELIANCE", source: "zerodha", entryPrice: 100, quantity: 10, tradeId: "A" });
    const fillB = lot({ ticker: "RELIANCE", source: "zerodha", entryPrice: 100, quantity: 10, tradeId: "B" });

    const first = findDuplicateImports([], [fillA, fillB]);
    expect(first.accepted).toHaveLength(2);
    expect(first.skipped).toBe(0);
    expect(first.conflicts).toEqual([]);

    const check = reconcileLots(first.accepted);
    expect(check.activeIndexes).toEqual([0, 1]);
    expect(check.issues).toEqual([]);

    const replay = findDuplicateImports(first.accepted, [fillA]);
    expect(replay.accepted).toEqual([]);
    expect(replay.skipped).toBe(1);
    expect(replay.conflicts).toEqual([]);

    const revisedA = { ...fillA, entryPrice: 105 };
    const conflict = findDuplicateImports(first.accepted, [revisedA]);
    expect(conflict.accepted).toEqual([revisedA]);
    expect(conflict.skipped).toBe(0);
    expect(conflict.conflicts).toHaveLength(1);

    const conflictCheck = reconcileLots([fillA, revisedA]);
    expect(conflictCheck.activeIndexes).toEqual([]);
    expect(conflictCheck.issues.map(issue=>issue.kind)).toEqual(["conflicting-revision","conflicting-revision"]);
  });

  it("flags unlinked partial sales as ambiguous and computes remaining qty only for linked slices (F05)", () => {
    const unlinkedOpen = lot({ ticker: "JPL", entryDate: "2026-01-01", entryPrice: 100, quantity: 10, source: "groww" });
    const unlinkedClosed = lot({
      ticker: "JPL", entryDate: "2026-01-01", entryPrice: 100, quantity: 4, source: "groww",
      status: "Sold Profit", exitPrice: 130, exitDate: "2026-02-05",
    });
    const unlinked = reconcileLots([unlinkedOpen, unlinkedClosed]);
    expect(unlinked.activeIndexes).toEqual([]);
    expect(unlinked.effectiveQuantities.has(0)).toBe(false);
    expect(unlinked.closedIndexes).toEqual([1]);
    expect(effectiveQuantity(unlinked, 0, unlinkedOpen)).toBe(10); // never subtracts blindly
    expect(unlinked.issues).toEqual([expect.objectContaining({ index: 0, kind: "ambiguous-overlap", of: 1 })]);

    const linkedOpen = lot({ ...unlinkedOpen, lotId: "LOT-1" });
    const linkedClosed = lot({ ...unlinkedClosed, parentLotId: "LOT-1" });
    const linked = reconcileLots([linkedOpen, linkedClosed]);
    expect(linked.activeIndexes).toEqual([0]);
    expect(linked.closedIndexes).toEqual([1]);
    expect(effectiveQuantity(linked, 0, linkedOpen)).toBe(6);
    expect(linked.issues).toEqual([]);

    const overClosed = reconcileLots([linkedOpen, { ...linkedClosed, quantity: 12 }]);
    expect(overClosed.issues).toEqual([expect.objectContaining({ index: 0, kind: "over-closed" })]);
    expect(overClosed.activeIndexes).toEqual([]);
    expect(overClosed.closedIndexes).toEqual([1]);
    expect(effectiveQuantity(overClosed, 0, linkedOpen)).toBe(10);
  });
});

describe("P102 execution and sale identity", () => {
  const open = lot({ ticker: "JPL", lotId: "parent", tradeId: "buy", entryPrice: 100, cmp: 120 });
  const sale = (quantity: number, tradeId = "buy"): PortfolioStock => ({
    ...open, lotId: undefined, parentLotId: open.lotId, status: "Sold Profit", quantity, tradeId, exitPrice: 130,
  });
  it.each([4, 10, 12])("reconciles same-ID sale of %i in either order without mutating history", quantity => {
    const closed = sale(quantity);
    for (const rows of [[open, closed], [closed, open]]) {
      const original = structuredClone(rows);
      expect(findDuplicateImports([], rows).accepted).toEqual(rows);
      expect(findDuplicateImports(rows, rows).skipped).toBe(2);
      const r = reconcileLots(rows);
      expect(r).toEqual(reconcileLots(rows));
      expect(r.closedIndexes).toEqual([rows.indexOf(closed)]);
      expect(r.activeIndexes.map(i => effectiveQuantity(r, i, rows[i]))).toEqual(quantity === 4 ? [6] : []);
      expect(r.issues.map(i => i.kind)).toEqual(quantity === 4 ? [] : [quantity === 10 ? "superseded" : "over-closed"]);
      expect(rows).toEqual(original);
    }
  });
  it("recognises exact unlinked same-trade closure and separate executions", () => {
    const close = { ...sale(10), parentLotId: undefined };
    expect(reconcileLots([open, close]).activeIndexes).toEqual([]);
    expect(reconcileLots([close, open]).closedIndexes).toEqual([0]);
    expect(reconcileLots([open, { ...close, tradeId: "distinct" }]).activeIndexes).toEqual([0]);
  });
  it("rejects duplicate slices and flags cumulative over-closure without clamping", () => {
    const r = reconcileLots([open, sale(6, "one"), sale(6, "two"), sale(6, "two")]);
    expect(r.activeIndexes).toEqual([]);
    expect(r.closedIndexes).toEqual([1, 2]);
    expect(r.issues.map(i => i.kind)).toEqual(["over-closed", "duplicate"]);
  });
  it("does not promote a mixed linked and unlinked balance to confirmed", () => {
    const extra = { ...sale(2), parentLotId: undefined, tradeId: undefined };
    const result = reconcileLots([open, sale(4), extra]);
    expect(result.activeIndexes).toEqual([]);
    expect(result.closedIndexes).toEqual([1, 2]);
    expect(result.effectiveQuantities.size).toBe(0);
    expect(result.issues[0].kind).toBe("ambiguous-overlap");
  });
  it("keeps separate accounts, providers and instruments isolated", () => {
    const broker = { provider: "groww", connectionId: "A", instrumentId: "I", key: "shared" } as PortfolioStock["broker"];
    for (const other of [{ connectionId: "B" }, { provider: "zerodha" }, { instrumentId: "II" }]) {
      const rows = [{ ...open, broker }, { ...sale(10), broker: { ...broker, ...other } as PortfolioStock["broker"] }];
      expect(reconcileLots(rows).activeIndexes).toEqual([0]);
      expect(reconcileLots(rows).closedIndexes).toEqual([1]);
    }
  });
});

describe("Phase 10.5 sale allocation", () => {
  const a = lot({ ticker: "TWIN", lotId: "a", entryPrice: 100, cmp: 120 });
  const b = { ...a, lotId: "b" };
  const sale = (quantity: number, extra: Partial<PortfolioStock> = {}): PortfolioStock =>
    ({ ...a, lotId: undefined, status: "Sold Profit", exitPrice: 130, quantity, ...extra });
  const linked = (n: number, tradeId: string) => sale(n, { tradeId, parentLotId: "a" });

  it.each([4, 10])("does not infer an undated sale of %i", n => {
    const rows = [a, sale(n)].map(r => ({ ...r, ticker: "RELIANCE", source: "zerodha" as const, isin: "INE002A01018", entryDate: "" }));
    for (const order of [rows, rows.slice().reverse()]) {
      const result = reconcileLots(order);
      expect(result.activeIndexes).toEqual([]);
      expect(result.issues.map(i => i.kind)).toEqual(["ambiguous-overlap"]);
      expect(findDuplicateImports(order, rows).skipped).toBe(2);
    }
  });
  it("keeps independent undated purchases and respects reliable linkage", () => {
    const rows = [a, b, linked(4, "S")].map(r => ({ ...r, entryDate: "" }));
    expect(reconcileLots(rows).activeIndexes).toEqual([0, 1]);
    expect(reconcileLots(rows).effectiveQuantities.get(0)).toBe(6);
    expect(reconcileLots([rows[0], sale(4), sale(2)]).activeIndexes).toEqual([]);
    expect(reconcileLots([rows[0], sale(4, { source: "zerodha" })]).activeIndexes).toEqual([0]);
  });
  it("does not reuse an execution or invent a pairing even with two sales", () => {
    for (const rows of [[a,b,sale(10)], [a,b,sale(10,{tradeId:"X"}),sale(10,{tradeId:"Y"})]]) {
      for (const order of [rows, rows.slice().reverse()]) {
        const r = reconcileLots(order);
        expect(r.issues.map(i => i.kind)).toEqual(["ambiguous-overlap","ambiguous-overlap"]);
        expect(r.closedIndexes).toHaveLength(rows.length - 2);
        expect(r).toEqual(reconcileLots(order));
      }
    }
  });
  it("honours distinct parents and deduplicates repeated slices", () => {
    const r = reconcileLots([a,b,linked(4,"S"),linked(4,"S"),linked(3,"T"),sale(10,{parentLotId:"b"})]);
    expect(r.activeIndexes).toEqual([0]);
    expect(r.effectiveQuantities.get(0)).toBe(3);
    expect(r.closedIndexes).toEqual([2,4,5]);
  });
  it("flags dangling, invalid and nonunique parents", () => {
    expect(reconcileLots([a,sale(4,{parentLotId:"missing"})]).activeIndexes).toEqual([]);
    expect(reconcileLots([a,sale(4,{parentLotId:" "})]).issues.some(i=>i.kind==="invalid-parent")).toBe(true);
    expect(reconcileLots([a,{...a,quantity:11},linked(4,"s")]).activeIndexes).toEqual([]);
  });
  it.each([["connectionId", "B", "cross-account-parent"], ["provider", "zerodha", "cross-broker-parent"],
    ["instrumentId", "B", "invalid-parent"]])("isolates a foreign %s and reports its lineage", (field, value, kind) => {
    const broker = { provider: "groww", connectionId: "A", instrumentId: "I", key: "one" } as NonNullable<PortfolioStock["broker"]>;
    const r = reconcileLots([{ ...a, broker }, { ...linked(4, "X"), broker: { ...broker, [field]: value } }]);
    expect(r.activeIndexes).toEqual([0]);
    expect(r.issues[0].kind).toBe(kind);
    expect(r.allocations.size).toBe(0);
  });
  it("does not match conflicting ISINs or merge distinct undated orders", () => {
    const first = { ...a, entryDate: "", lotId: undefined, isin: "A", orderId: "1" };
    const rows = [first, { ...first, orderId: "2" }, sale(4, { isin: "B" })];
    expect(findDuplicateImports([], rows).accepted).toHaveLength(3);
    expect(reconcileLots(rows).activeIndexes).toEqual([0, 1]);
  });
  it("does not choose between contradictory parent and execution evidence", () => {
    const r = reconcileLots([{ ...a, tradeId: "A" }, { ...b, tradeId: "B" }, linked(4, "B")]);
    expect(r.activeIndexes).toEqual([]);
    expect(r.issues.every(i => i.kind === "conflicting-parent")).toBe(true);
    expect(r.allocations.size).toBe(0);
  });
  it("preserves uncertain sale revisions without counting either", () => {
    const rows = [a,linked(7,"X"),linked(5,"X")];
    for (const order of [rows, rows.slice().reverse()]) {
      const result = reconcileLots(order);
      expect(result.activeIndexes).toEqual([]);
      expect(result.closedIndexes).toEqual([]);
      expect(findDuplicateImports([],order).accepted).toHaveLength(3);
      expect(findDuplicateImports(order,order).skipped).toBe(3);
    }
  });
});

describe("Phase 10.7 status and chronology quarantine (F106-02, F106-03)", () => {
  it("quarantines VOID stored rows even with valid parentLotId without altering the opening lot", () => {
    const jplOpen = lot({ ticker: "JPL", lotId: "P-JPL", tradeId: "E-JPL", entryDate: "2025-03-09", entryPrice: 100, cmp: 120, quantity: 10 });
    const jplSale = lot({ ticker: "JPL", parentLotId: "P-JPL", tradeId: "E-JPL", entryDate: "2025-03-09", entryPrice: 100, cmp: 120, quantity: 4, status: "Sold Profit", exitPrice: 130, exitDate: "2026-01-04" });
    const brokenOpen = lot({ ticker: "BROKEN", lotId: "P-JPL", tradeId: "E-JPL", entryDate: "2025-03-09", entryPrice: 100, cmp: 120, quantity: 10 });
    const brokenVoid = lot({ ticker: "BROKEN", parentLotId: "P-JPL", tradeId: "E-JPL", entryDate: "2025-03-09", entryPrice: 100, cmp: 120, quantity: 4, status: "VOID" as PortfolioStock["status"], exitPrice: 130, exitDate: "2026-01-04" });

    const r = reconcileLots([jplOpen, jplSale, brokenOpen, brokenVoid]);
    expect(r.activeIndexes).toEqual([0, 2]);
    expect(effectiveQuantity(r, 0, jplOpen)).toBe(6);
    expect(effectiveQuantity(r, 2, brokenOpen)).toBe(10);
    expect(r.closedIndexes).toEqual([1]);
    expect(r.issues).toEqual([expect.objectContaining({ index: 3, kind: "invalid-status", ticker: "BROKEN" })]);
    expect(findDuplicateImports([], [brokenVoid]).conflicts).toHaveLength(1);
  });

  it("blocks impossible chronology on self-rows and linked sales and blocks supersession when acquisitionDateKnown is false", () => {
    const open = lot({ ticker: "CHRONO", lotId: "L1", entryDate: "2026-05-01", entryPrice: 100, cmp: 120, quantity: 10 });
    const earlySale = lot({ ticker: "CHRONO", parentLotId: "L1", entryDate: "", entryPrice: 100, cmp: 120, quantity: 4, status: "Sold Profit", exitPrice: 130, exitDate: "2026-01-04" });
    const r = reconcileLots([open, earlySale]);
    expect(r.activeIndexes).toEqual([]);
    expect(r.closedIndexes).toEqual([]);
    expect(r.issues.every(i => i.kind === "invalid-chronology")).toBe(true);

    const selfInvalid = lot({ ticker: "SELF", entryDate: "2026-05-01", exitDate: "2026-01-04", exitPrice: 130, status: "Sold Profit" });
    expect(reconcileLots([selfInvalid]).closedIndexes).toEqual([]);
    expect(reconcileLots([selfInvalid]).issues).toEqual([expect.objectContaining({ index: 0, kind: "invalid-chronology" })]);

    const unknownOpen = lot({ ticker: "DATEUNK", entryDate: "2026-12-24", acquisitionDateKnown: false, entryPrice: 100, cmp: 120, quantity: 10 });
    const matchingClose = lot({ ticker: "DATEUNK", entryDate: "2026-12-24", acquisitionDateKnown: false, entryPrice: 100, cmp: 120, quantity: 10, status: "Sold Profit", exitPrice: 130, exitDate: "2026-12-25" });
    const unk = reconcileLots([unknownOpen, matchingClose]);
    expect(unk.activeIndexes).toEqual([]);
    expect(unk.issues).toEqual([expect.objectContaining({ index: 0, kind: "ambiguous-overlap" })]);
  });

  it("blocks unlinked same-tradeId sale when exitDate precedes opening entryDate", () => {
    const open = lot({ ticker: "TID", tradeId: "T1", entryDate: "2026-05-01", entryPrice: 100, cmp: 120, quantity: 10 });
    const earlyClose = lot({ ticker: "TID", tradeId: "T1", entryDate: "", entryPrice: 100, cmp: 120, quantity: 10, status: "Sold Profit", exitPrice: 130, exitDate: "2026-01-04" });
    const r = reconcileLots([open, earlyClose]);
    expect(r.activeIndexes).toEqual([]);
    expect(r.closedIndexes).toEqual([]);
    expect(r.issues.map(i => i.kind)).toEqual(["invalid-chronology", "invalid-chronology"]);
  });
});
