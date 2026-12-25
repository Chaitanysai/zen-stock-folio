import { inspectHeaders, fieldFor } from "./headerSchema";
import { describe, expect, it } from "vitest";
import { parseMatrix, parseRows, classifyLayout, SAMPLE_CSV } from "./csvImport.ts";
import { reconcileLots } from "./positions.ts";

describe("shared schema",()=>{
  it.each(["Trade.ID"," TRADE_ID ","trade-id","Trade/ID","Trade:ID"," trade   ID "])("resolves %s consistently",label=>{
    expect(fieldFor(label)).toBe("tradeId");
    for(const labels of [[label,"Trade No"],["Trade No",label]]) {
      const result=inspectHeaders(labels);
      expect(result.collisions).toHaveLength(1);
      expect(result.collisions[0]).toContain(label);
    }
  });
  it("separates references and only ignores repeated notes",()=>{
    const schema=inspectHeaders(["Trade ID","Execution ID","Order ID","Transaction ID","Broker Reference","Note","Notes"]);
    expect(schema.collisions).toEqual([]);
    expect(schema.groups.size).toBe(6);
    for(const pair of [["Execution ID","Fill ID"],["Buy.Value","Buy Value"],["Quantity","Qty"],["ISIN","ISIN Code"]])
      expect(inspectHeaders(pair).collisions).toHaveLength(1);
  });
});

describe("Stage 2 template routing",()=>{
  const h=["Ticker","Stock Name","Entry Price","CMP","Quantity","ISIN"];
  const r=["RELIANCE","Reliance",100,105,2,"INE002A01018"];
  it.each(["Sell Quantity","Sold Quantity","Sale Quantity","Quantity Sold","Sell Value","Sold Value","Sale Value","Sales Value",
    "Exit Value","Sell Amount","Realised Value","Redemption Value","Buy Quantity","Purchase Quantity","Purchase Value","Open Value",
    "Previous Closing Price","Direction","Trade Type","Transaction Type","Sale proceeds","Exit balance"])("blocks ambiguous %s",label=>{
      for(const [labels,values] of [[[...h,label],[...r,230]],[[label,...h],[230,...r]]]){
        expect(classifyLayout(labels,1)).toBe("ambiguous");
        const p=parseMatrix([labels,values]);
        expect(p.parsed).toEqual([]);
        expect(p.errors.join(" ")).toContain(label);
      }
  });
  it("preserves independent identities and rejects true collisions",()=>{
    const ids=["Trade ID","Execution ID","Order ID","Transaction ID","Broker Reference"];
    const values=["T","E","O","X","R"];
    for(const reverse of [true,false]){
      const labels=[...h,...ids],data=[...r,...values];
      const p=parseMatrix(reverse?[labels.reverse(),data.reverse()]:[labels,data]);
      expect(p.parsed[0]).toMatchObject({tradeId:"T",executionId:"E",orderId:"O",transactionId:"X",brokerRef:"R"});
    }
    for(const pair of [["Trade ID","Trade.ID"],["Fill ID","Execution ID"],["Buy.Value","Buy Value"],["Sell Value","Sale Value"],["Buy Quantity","Sell Quantity"]])
      expect(parseMatrix([[...h,...pair],[...r,10,4]]).parsed).toEqual([]);
  });
  it("preserves sample and fails closed on exits without status",()=>{
    const sample=SAMPLE_CSV.trim().split(/\r?\n/).map(l=>l.split(","));
    expect(classifyLayout(sample[0],1)).toBe("template");
    expect(parseMatrix(sample).errors).toEqual([]);
    expect(parseMatrix([[...h,"Sale Price","Sale Date"],[...r,110,"2026-01-01"]]).parsed).toEqual([]);
    expect(classifyLayout(["Color","Size"],1)).toBe("statement");
    expect(parseMatrix([["Color","Size"],["Red",3]]).parsed).toEqual([]);
  });

  it("blocks all 17 Stage 2.1 adversarial headers and unknown monetary columns under closed-world rules", () => {
    const adversarial = [
      "CashOut", "RealisedAmt", "RealizedAmt", "Payout", "AmountReceived",
      "GrossReceived", "NetReceived", "SettlementValue", "Outflow", "Consideration",
      "TxType", "SideOfTrade", "ClosedValue", "TerminationValue", "UnwindValue",
      "SquareOffValue", "SqrOffValue",
      "FooAmount", "MysteryValue", "ExitCash", "ProceedsX", "BonusPayout",
    ];
    for (const label of adversarial) {
      expect(classifyLayout([...h, label], 1)).toBe("ambiguous");
      const p = parseMatrix([[...h, label], [...r, 291]]);
      expect(p.parsed).toEqual([]);
      expect(p.errors.join(" ")).toContain(label);
    }
  });

  it("keeps explicitly allowlisted harmless metadata and blank trailing columns compatible", () => {
    for (const label of ["Sector", "Category", "Open Quantity Type", "Realised P&L %", "Realized P&L Pct.", "Unrealised P&L %", "Unrealized P&L Pct.", "Wholesale", "Reseller", "   "]) {
      expect(classifyLayout([...h, label], 1)).toBe("template");
      expect(inspectHeaders([label]).columns[0].meaning).toBe("metadata");
    }
  });
});

const usRow = {
  Ticker: "AAPL",
  "Stock Name": "Apple",
  Market: "US",
  Currency: "USD",
  "FX at cost": "80",
  "Entry Price": "100",
  CMP: "120",
  "52W High": "130",
  Quantity: "10",
  Status: "Active",
};

describe("parseRows market handling", () => {
  it("imports a U.S. row with its currency and rate at cost", () => {
    const { parsed, errors } = parseRows([usRow]);
    expect(errors).toEqual([]);
    expect(parsed[0]).toMatchObject({
      ticker: "AAPL", market: "US", currency: "USD", fxAtCost: 80, source: "manual",
      entryPrice: 100, cmp: 120,
    });
  });

  it("defaults legacy rows to NSE / INR with no FX cost", () => {
    const { parsed } = parseRows([{
      Ticker: "RELIANCE", "Stock Name": "Reliance", "Entry Price": "100", CMP: "110", Quantity: "5",
    }]);
    expect(parsed[0]).toMatchObject({ market: "NSE", currency: "INR", source: "manual" });
    expect(parsed[0].fxAtCost).toBeUndefined();
  });

  it("does not guess a U.S. currency when the market says US", () => {
    const { parsed } = parseRows([{ ...usRow, Currency: "" }]);
    expect(parsed[0].currency).toBe("USD");
  });

  it("still rejects rows without ticker, price, or quantity", () => {
    const { parsed, errors } = parseRows([{ ...usRow, Quantity: "0" }]);
    expect(parsed).toEqual([]);
    expect(errors[0]).toMatch(/Invalid price or quantity/);
  });
});

describe("parseRows market coercion", () => {
  it("recognises NYSE Arca as the U.S. market despite the space", () => {
    const { parsed, errors } = parseRows([{ ...usRow, Market: "NYSE Arca", Currency: "" }]);
    expect(errors).toEqual([]);
    expect(parsed[0]).toMatchObject({ market: "US", currency: "USD" });
  });

  it("errors on an unrecognized non-empty market instead of quietly importing INR", () => {
    const { parsed, errors } = parseRows([{ ...usRow, Market: "LSE", Currency: "USD" }]);
    expect(parsed).toEqual([]);
    expect(errors[0]).toMatch(/^Row 2: /);
    expect(errors[0]).toMatch(/LSE/);
  });

  it("errors when a Currency column contradicts the market", () => {
    const { parsed, errors } = parseRows([{ ...usRow, Currency: "INR" }]);
    expect(parsed).toEqual([]);
    expect(errors[0]).toMatch(/^Row 2: /);
    expect(errors[0]).toMatch(/Currency/);
  });
});

describe("parseRows shares the manual-entry invariants", () => {
  it("rejects a junk ticker", () => {
    const { parsed, errors } = parseRows([{ ...usRow, Ticker: "$$$" }]);
    expect(parsed).toEqual([]);
    expect(errors[0]).toMatch(/^Row 2: /);
  });

  it("rejects a fractional quantity instead of truncating it", () => {
    const { parsed, errors } = parseRows([{ ...usRow, Quantity: "1.5" }]);
    expect(parsed).toEqual([]);
    expect(errors[0]).toMatch(/^Row 2: /);
  });

  it("rejects a quantity with trailing junk instead of parsing its prefix", () => {
    const { parsed, errors } = parseRows([{ ...usRow, Quantity: "10abc" }]);
    expect(parsed).toEqual([]);
    expect(errors[0]).toMatch(/^Row 2: /);
  });

  it("rejects a closed trade without an exit price", () => {
    const { parsed, errors } = parseRows([{ ...usRow, Status: "Sold Profit" }]);
    expect(parsed).toEqual([]);
    expect(errors[0]).toMatch(/^Row 2: /);
    expect(errors[0]).toMatch(/exit price/i);
  });
});

describe("Phase 10.7 CSV ingestion invariants (F106-01, F106-02, F106-03)", () => {
  const header = ["Ticker", "Stock Name", "Market", "Currency", "Entry Date", "Entry Price", "CMP", "Quantity", "Exit Price", "Exit Date", "Status"];
  const openingRow = ["NODATE", "Test", "NSE", "INR", "", "100", "120", "10", "", "", "Active"];
  const saleRow = ["NODATE", "Test", "NSE", "INR", "", "100", "120", "4", "130", "2026-01-04", "Sold Profit"];

  it("parses opening-first and sale-first matrices identically with blank dates preserved (F106-01, F106-02)", () => {
    const openingFirst = parseMatrix([header, openingRow, saleRow], { importedAt: "2026-12-24T10:00:00.000Z" });
    const saleFirst = parseMatrix([header, saleRow, openingRow], { importedAt: "2026-12-25T10:00:00.000Z" });

    expect(openingFirst.errors).toEqual([]);
    expect(saleFirst.errors).toEqual([]);
    expect(openingFirst.parsed).toHaveLength(2);
    expect(saleFirst.parsed).toHaveLength(2);

    const stripMeta = (rows: typeof openingFirst.parsed) =>
      rows.map(({ importedAt: _importedAt, ...rest }) => rest)
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

    expect(stripMeta(openingFirst.parsed)).toEqual(stripMeta(saleFirst.parsed));
    for (const row of [...openingFirst.parsed, ...saleFirst.parsed]) {
      expect(row.entryDate).toBeUndefined();
      expect(row.acquisitionDateKnown).toBe(false);
    }

    const r1 = reconcileLots(openingFirst.parsed);
    const r2 = reconcileLots(saleFirst.parsed);
    expect(r1.activeIndexes).toEqual([]);
    expect(r2.activeIndexes).toEqual([]);
    expect(r1.closedIndexes.map(i => openingFirst.parsed[i].quantity)).toEqual([4]);
    expect(r2.closedIndexes.map(i => saleFirst.parsed[i].quantity)).toEqual([4]);
    expect(r1.issues.map(i => i.kind)).toEqual(["ambiguous-overlap"]);
    expect(r2.issues.map(i => i.kind)).toEqual(["ambiguous-overlap"]);
  });

  it("handles union headers across sparse object rows and shuffled matrix permutations", () => {
    const sparse = parseRows([
      { Ticker: "NODATE", "Stock Name": "Test", Market: "NSE", Currency: "INR", "Entry Price": "100", CMP: "120", Quantity: "10", Status: "Active" },
      { Ticker: "NODATE", "Stock Name": "Test", Market: "NSE", Currency: "INR", "Entry Price": "100", CMP: "120", Quantity: "4", "Exit Price": "130", "Exit Date": "2026-01-04", Status: "Sold Profit" },
    ]);
    expect(sparse.errors).toEqual([]);
    expect(sparse.parsed).toHaveLength(2);

    const rows = [
      ["AAA", "Alpha", "NSE", "INR", "2026-01-01", "100", "110", "5", "", "", "Active"],
      ["AAA", "Alpha", "NSE", "INR", "2026-01-01", "100", "110", "2", "120", "2026-02-01", "Sold Profit"],
      ["BBB", "Beta", "NSE", "INR", "", "200", "220", "3", "", "", "Active"],
    ];
    const perms = [
      [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
    ];
    const canonical = (p: number[]) =>
      parseMatrix([header, ...p.map(i => rows[i])]).parsed
        .map(r => JSON.stringify(r))
        .sort();
    const baseline = canonical(perms[0]);
    for (const perm of perms.slice(1)) {
      expect(canonical(perm)).toEqual(baseline);
    }
  });

  it("blocks invalid statuses and substring traps while isolating unrelated tickers (F106-03)", () => {
    const badStatuses = ["VOID", "Cancelled", "Canceled", "Rejected", "Reversed", "Pending", "Failed", "", "not sold", "profitless", "UNKNOWN"];
    for (const bad of badStatuses) {
      const result = parseMatrix([
        header,
        ["BAD", "Bad", "NSE", "INR", "", "100", "120", "10", "", "", bad],
        ["BAD", "Bad", "NSE", "INR", "2026-01-01", "100", "120", "2", "", "", "Active"],
        ["GOOD", "Good", "NSE", "INR", "2026-01-01", "50", "60", "5", "", "", "Active"],
      ]);
      expect(result.errors).toHaveLength(1);
      expect(result.blockedTickers).toEqual(["BAD"]);
      expect(result.eligibleIsolated.map(r => r.ticker)).toEqual(["GOOD"]);
      expect(result.rowIssues[0]).toMatchObject({ rowNumber: 2, ticker: "BAD", rawStatus: bad.trim() });
    }
  });

  it("rejects duplicate headers, inverted chronology, and Active rows with exit details", () => {
    const dupHeaders = parseMatrix([
      ["Ticker", "Symbol", "Stock Name", "Entry Price", "CMP", "Quantity"],
      ["TCS", "INFY", "TCS", "100", "110", "1"],
    ]);
    expect(dupHeaders.errors[0]).toMatch(/Conflicting values in duplicate columns/i);

    const inverted = parseMatrix([
      header,
      ["INV", "Inv", "NSE", "INR", "2026-05-01", "100", "120", "5", "130", "2026-01-04", "Sold Profit"],
    ]);
    expect(inverted.parsed).toEqual([]);
    expect(inverted.errors[0]).toMatch(/precedes entry date/i);

    const contradiction = parseMatrix([
      header,
      ["CON", "Con", "NSE", "INR", "2026-01-01", "100", "120", "5", "130", "2026-01-04", "Active"],
    ]);
    expect(contradiction.parsed).toEqual([]);
    expect(contradiction.errors[0]).toMatch(/contradicts exit details/i);
  });

  it("accepts generic Sold/Closed as Sold when break-even and refines profit/loss when prices differ", () => {
    const result = parseMatrix([
      header,
      ["FLAT", "Flat", "NSE", "INR", "2026-01-01", "100", "100", "5", "100", "2026-01-04", "Sold"],
      ["WIN", "Win", "NSE", "INR", "2026-01-01", "100", "100", "5", "120", "2026-01-04", "Closed"],
      ["LOSS", "Loss", "NSE", "INR", "2026-01-01", "100", "100", "5", "80", "2026-01-04", "Exited"],
    ]);
    expect(result.errors).toEqual([]);
    expect(result.parsed.map(r => r.status)).toEqual(["Sold", "Sold Profit", "Sold Loss"]);
  });
});
