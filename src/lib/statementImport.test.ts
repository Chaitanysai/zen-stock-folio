import { describe, expect, it } from "vitest";
import { parseStatementSheets, statementPreview, resolveListing } from "./statementImport";
import { findDuplicateImports, reconcileLots } from "./portfolio/positions";
import { parseSnapshot } from "./data/parseSnapshot";
import { realisedPnlInr } from "./portfolio/valuation";
import listings from "./market-data/equityListings.json";
import { appendStatement, captureStatement, EvidenceConflictError, tryAppendStatement } from "./portfolio/headerClassification";
import { project } from "./portfolio/canonicalProjection";
import { classifyLayout } from "./portfolio/csvImport";
import type { EvidenceLedger } from "./data/snapshotTypes";

describe("10.9H statement admission",()=>{
  it("keeps uncertain proceeds out of both routes and preserves physical evidence",()=>{
    for(const h of ["SaleProceeds","NET_SALE_VALUE","Total Sale Value","NewSellCash","ExitCredits"]){
      const matrix=[["Symbol","Quantity","Buy Price",h],["RELIANCE",3,83,291]];
      const sheets=[{name:"Equity",matrix}];
      const report=parseStatementSheets(sheets);
      expect(statementPreview(report,"zerodha","NSE").rows).toEqual([]);
      expect(classifyLayout(["Ticker","Stock Name","Entry Price","CMP","Quantity",h],1)).toBe("ambiguous");
      const item=captureStatement("A",sheets,report,"zerodha","NSE","quarantine",report.errors);
      const ledger=appendStatement(undefined,item);
      expect(appendStatement(ledger,item)).toBe(ledger);
      const stored=parseSnapshot(JSON.parse(JSON.stringify({stocks:[],trades:[],alerts:[],watchlist:[],ledger})))!;
      const model=project(stored.stocks,1,stored.ledger);
      expect(model.counted).toHaveLength(0);
      expect(model.quarantine[0]).toMatchObject({broker:"zerodha",row:2,reason:expect.stringContaining(h)});
      expect(JSON.parse(model.quarantine[0].fields)).toContainEqual([h,291]);
    }
  });

  it("keeps contradictory source claims separate from one sale, regardless of order",()=>{
    for(const claims of [[999,-999],[-999,999]]){
      let ledger:EvidenceLedger|undefined;
      const stocks=claims.map(value=>{
        const sheets=[{name:"Equity",matrix:[["Symbol","Quantity","Buy Price","GrossSaleValue","Realised P&L"],["RELIANCE",3,83,291,value]]}];
        const report=parseStatementSheets(sheets);
        const preview=statementPreview(report,"zerodha","NSE");
        expect(preview.messages.join(" ")).toContain("needs review");
        ledger=appendStatement(ledger,captureStatement(String(value),sheets,report,"zerodha","NSE","statement",[],preview.admitted));
        return preview.rows[0];
      });
      const model=project(findDuplicateImports([],stocks).accepted,1,ledger);
      expect(model.closed).toHaveLength(1);
      expect(model.rows[0].reportedValues).toEqual([-999,999]);
      expect(model.rows[0].evidenceRefs).toHaveLength(2);
      expect(model.rows[0].validation.pnlValidation).toBe("MATERIAL_DIFFERENCE");
      expect(model.realised).toBe(42);
    }
  });
  it.each([999,-999,42,42.01,42.02,41.99])("compares reported %s without changing gross",value=>{
    const sheets=[{name:"Equity",matrix:[["Symbol","Quantity","Buy Price","SaleValue","Realised P&L"],["RELIANCE",3,83,291,value]]}];
    const rows=statementPreview(parseStatementSheets(sheets),"zerodha","NSE").rows;
    const model=project(rows,1);
    expect(model.rows[0].validation).toMatchObject({calculatedPnl:42,reported:value,
      pnlValidation:Math.abs(42-value)>.011?"MATERIAL_DIFFERENCE":"EQUAL"});
    expect(model.realised).toBe(42);
  });

  it("admits explicit Buy rows only when every sale cell is blank",()=>{
    const buySheets=(extra:string[],cells:(string|number)[])=>[
      {name:"Equity",matrix:[["Symbol","Quantity","Buy Price","Exchange",...extra],["RELIANCE",3,83,"NSE",...cells]]},
    ];
    for(const [extra,cells] of [
      [["Direction","SaleValue"],["Buy",""]],
      [["Direction","QuantitySold","SaleValue"],["Buy","",""]],
    ] as const){
      const rows=statementPreview(parseStatementSheets(buySheets([...extra],[...cells])),"zerodha","NSE").rows;
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({status:"Active",quantity:3,entryPrice:83,acquisitionDateKnown:false});
      expect(rows[0].entryDate).toBe("");
    }
    for(const [extra,cells] of [
      [["Direction","QuantitySold","SaleValue"],["Buy",3,""]],
      [["Direction","QuantitySold","SaleValue"],["Buy",0,""]],
      [["Direction","QuantitySold","SaleValue"],["Buy","",0]],
      [["Direction","QuantitySold","SaleValue"],["Buy","",291]],
      [["Direction","QuantitySold","SaleValue","Realised P&L"],["Buy","","",42]],
      [["Direction","QuantitySold","SaleValue","Status"],["Buy","","","Sold"]],
      [["Direction","SaleValue"],["",""]],
      [["Direction","SaleValue"],["Transfer",""]],
      [["Direction","SaleValue"],["Sell",""]],
    ] as const){
      expect(statementPreview(parseStatementSheets(buySheets([...extra],[...cells])),"zerodha","NSE").rows).toEqual([]);
    }
  });
});

const isin = "INE002A01018";
const detail = {name:"Trade Level",matrix:[
  ["Stock Name","ISIN","Quantity","Buy date","Buy value","Sell date","Sell value","Exchange"],
  ["Reliance",isin,2,"03/02/2026","2,000","05/03/2026",2400,"NSE"],
  ["Reliance",isin,3,"04/03/2026",3600,"","","BSE"],
]};
describe("broker statements",()=>{
  it("uses trade detail once, persists attribution and reconciles independent sale proceeds",()=>{
    const report = parseStatementSheets([detail,{...detail,name:"Scrip Level"}]);
    expect(report.broker).toBe("groww");
    const {rows}=statementPreview(report,report.broker);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ticker:"RELIANCE",market:"NSE",source:"groww",entryPrice:1000,entryDate:"2026-02-03",exitPrice:1200});
    expect(realisedPnlInr(rows[0],null)).toBe(400);
    expect(rows[1]).toMatchObject({market:"BSE",status:"Active",cmp:0});
    const stored=parseSnapshot({stocks:rows,trades:[],alerts:[],watchlist:[],executions:[],fnoTrades:[]})!.stocks;
    expect(stored[0].source).toBe("groww");
    expect(findDuplicateImports(stored,rows).accepted).toHaveLength(0);
    expect(reconcileLots([...stored,...rows]).activeIndexes).toEqual([1]);
  });
  it("keeps distinct broker sources, rejects contradictory files and skips missing cost",()=>{
    const sheet={name:"P&L",matrix:[["Zerodha Console"],["Symbol","ISIN","Qty","Buy average","LTP"],["RELIANCE",isin,2,100,111],["RELIANCE",isin,1,"",113]]};
    const report=parseStatementSheets([sheet]);
    expect(report.broker).toBe("zerodha");
    expect(statementPreview(report,report.broker).rows).toHaveLength(0);
    const {rows}=statementPreview(report,report.broker,"NSE");
    expect(rows).toHaveLength(1);
    expect(rows[0].source).toBe("zerodha");
    expect(findDuplicateImports([{...rows[0],source:"groww"}],rows).accepted).toHaveLength(1);
    expect(parseStatementSheets([sheet],{fileName:"Groww.xlsx"}).errors.length).toBeGreaterThan(0);
    expect(parseStatementSheets([{...sheet,matrix:sheet.matrix.slice(1)}]).broker).toBe("unknown");
  });
  it("rejects wrong symbols, invalid ISINs, unsupported exchanges and contradictory suffixes",()=>{
    expect(resolveListing(isin,"TCS","NSE")).toBeNull();
    expect(resolveListing("INE002A01019","RELIANCE","NSE")).toBeNull();
    expect(resolveListing(isin,null,"US")).toBeNull();
    expect(resolveListing(isin,"RELIANCE.NS","BSE")).toBeNull();
    expect(resolveListing(isin,"500325","BSE")?.ticker).toBe("RELIANCE");
  });
  it("does not manufacture a full sale or treat foreign prices as INR",()=>{
    const report=parseStatementSheets([{name:"Zerodha",matrix:[
      ["Symbol","Buy Quantity","Sell Quantity","Buy Price","Sell Price","Exchange"],
      ["RELIANCE",10,4,100,120,"NSE"],["RELIANCE",2,2,"USD 20",25,"NSE"],
      ["RELIANCE",2,2,120,110,"NSE"]
    ]}]);
    expect(statementPreview(report,"groww").rows).toEqual([]);
    const {rows,messages}=statementPreview(report,"zerodha");
    expect(messages.length).toBeGreaterThanOrEqual(2);
    expect(rows).toHaveLength(1);
    expect(realisedPnlInr(rows[0],null)).toBe(-20);
  });
  it("preserves identical fills with distinct Trade IDs, skips replay, and blocks conflicting revisions (F04)",()=>{
    const report=parseStatementSheets([{name:"Zerodha",matrix:[
      ["Symbol","ISIN","Qty","Buy average","Exchange","Trade ID"],
      ["RELIANCE",isin,10,100,"NSE","A"],
      ["RELIANCE",isin,10,100,"NSE","B"],
    ]}]);
    const {rows}=statementPreview(report,"zerodha");
    expect(rows).toHaveLength(2);
    expect(rows.map(r=>r.tradeId)).toEqual(["A","B"]);
    const first=findDuplicateImports([],rows);
    expect(first.accepted).toHaveLength(2);
    expect(reconcileLots(first.accepted).activeIndexes).toEqual([0,1]);
    expect(findDuplicateImports(first.accepted,rows)).toMatchObject({accepted:[],skipped:2,conflicts:[]});
    const revised=[{...rows[0],entryPrice:105}];
    const conflict=findDuplicateImports(first.accepted,revised);
    expect(conflict.accepted).toEqual(revised);
    expect(reconcileLots([...first.accepted,...revised]).activeIndexes).toEqual([1]);
    expect(conflict.conflicts).toHaveLength(1);
  });
  it("round trips every listed ISIN on its own exchange",()=>{
    for(const market of ["NSE","BSE"] as const){
      expect(listings[market].length).toBeGreaterThan(2000);
      expect(listings[market].filter(([id,symbol])=>resolveListing(id,null,market)?.ticker!==symbol)).toEqual([]);
    }
  });

  it("enforces status validation, rejects contradictory Active+sale rows, and preserves flat Sold status (F106-03)", () => {
    const sheet = {
      name: "Trade Level",
      matrix: [
        ["Stock Name", "ISIN", "Quantity", "Buy date", "Buy value", "Sell date", "Sell value", "Exchange", "Status", "Realized P&L"],
        ["Reliance", isin, 2, "03/02/2026", 2000, "05/03/2026", 2000, "NSE", "Sold", 0],
        ["Reliance", isin, 2, "03/02/2026", 2000, "05/03/2026", 2400, "NSE", "VOID", 400],
        ["Reliance", isin, 2, "03/02/2026", 2000, "05/03/2026", 2400, "NSE", "Cancelled", 400],
        ["Reliance", isin, 2, "03/02/2026", 2000, "05/03/2026", 2400, "NSE", "Active", 400],
        ["Reliance", isin, 2, "03/02/2026", 2000, "05/03/2026", 2400, "NSE", "Sold Profit", 400],
      ],
    };
    const report = parseStatementSheets([sheet], { fileName: "Groww.xlsx" });
    const preview = statementPreview(report, report.broker, "", "2026-12-24T00:00:00.000Z");
    expect(preview.rows).toHaveLength(2);
    expect(preview.rows[0]).toMatchObject({ status: "Sold", statementPnl: 0, acquisitionDateKnown: true, importedAt: "2026-12-24T00:00:00.000Z" });
    expect(preview.rows[1]).toMatchObject({ status: "Sold Profit", statementPnl: 400 });
    expect(preview.messages.some(m => /VOID/i.test(m))).toBe(true);
    expect(preview.messages.some(m => /Cancelled/i.test(m))).toBe(true);
    expect(preview.messages.some(m => /contradicts sale/i.test(m))).toBe(true);
  });

  it("preserves missing buy dates in broker statements without fabricating today (F106-02)", () => {
    const sheet = {
      name: "P&L",
      matrix: [
        ["Zerodha Console"],
        ["Symbol", "ISIN", "Qty", "Buy average", "LTP", "Exchange"],
        ["RELIANCE", isin, 5, 100, 120, "NSE"],
      ],
    };
    const report = parseStatementSheets([sheet]);
    const { rows } = statementPreview(report, report.broker, "", "2026-12-24T00:00:00.000Z");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ entryDate: "", acquisitionDateKnown: false, importedAt: "2026-12-24T00:00:00.000Z" });
  });
});

describe("Stage 2.2 adversarial header quarantine, zero-proceeds write-off, and evidence conflicts", () => {
  const stage21Bypassed = [
    "CashOut", "RealisedAmt", "RealizedAmt", "Payout", "AmountReceived",
    "GrossReceived", "NetReceived", "SettlementValue", "Outflow", "Consideration",
    "TxType", "SideOfTrade", "ClosedValue", "TerminationValue", "UnwindValue",
    "SquareOffValue", "SqrOffValue",
  ];

  it.each(stage21Bypassed)("quarantines previously bypassed header %s and preserves raw name/value", (header) => {
    const sheets = [{ name: "Equity", matrix: [["Symbol", "Quantity", "Buy Price", "Exchange", header], ["RELIANCE", 3, 83, "NSE", 291]] }];
    const report = parseStatementSheets(sheets);
    expect(statementPreview(report, "zerodha", "NSE").rows).toEqual([]);
    expect(report.errors.join(" ")).toContain(header);
    const ev = captureStatement("H-" + header, sheets, report, "zerodha", "NSE", "quarantine", report.errors);
    const model = project([], 1, { version: 1, statements: [ev] });
    expect(model.counted).toHaveLength(0);
    expect(model.quarantine).toHaveLength(1);
    expect(JSON.parse(model.quarantine[0].fields)).toContainEqual([header, 291]);
  });

  it("quarantines zero sale proceeds with non-zero realised loss instead of silently dropping it", () => {
    const sheets = [{
      name: "Equity",
      matrix: [
        ["Symbol", "Quantity", "Buy Price", "Buy Value", "SaleValue", "Realised P&L", "Exchange"],
        ["RELIANCE", 3, 83, 249, 0, -249, "NSE"],
      ],
    }];
    const report = parseStatementSheets(sheets);
    expect(report.lots).toEqual([]);
    expect(report.errors.join(" ")).toMatch(/write-off review/i);
    expect(report.exclusions.length).toBeGreaterThanOrEqual(1);
    expect(statementPreview(report, "zerodha", "NSE").rows).toEqual([]);
    const ev = captureStatement("WO-1", sheets, report, "zerodha", "NSE", "quarantine", report.errors);
    const model = project([], 1, { version: 1, statements: [ev] });
    expect(model.quarantine).toHaveLength(1);
    expect(JSON.parse(model.quarantine[0].fields)).toContainEqual(["Realised P&L", -249]);
  });

  it("returns typed evidence_conflict for conflicting charges, adjustments, broker, venue, route, or payload", () => {
    const baseItem = {
      id: "same-id",
      broker: "zerodha",
      venue: "NSE",
      route: "statement" as const,
      payload: JSON.stringify([{
        sheet: "Equity",
        header: 1,
        columns: [{ raw: "Symbol", key: "symbol", field: "symbol", meaning: "symbol" }],
        rows: [{ number: 2, values: ["RELIANCE"], kind: "BUY", errors: [] }],
      }]),
      charges: 10,
      adjustments: 0,
    };
    const ledger = appendStatement(undefined, baseItem);
    expect(tryAppendStatement(ledger, baseItem)).toEqual({ ok: true, ledger });
    for (const variant of [
      { ...baseItem, charges: 25 },
      { ...baseItem, adjustments: -5 },
      { ...baseItem, broker: "groww" },
      { ...baseItem, venue: "BSE" },
      { ...baseItem, route: "quarantine" as const },
      { ...baseItem, payload: "[]" },
    ]) {
      const res = tryAppendStatement(ledger, variant);
      expect(res.ok).toBe(false);
      if ("error" in res) expect(res.code).toBe("evidence_conflict");
      expect(() => appendStatement(ledger, variant)).toThrow(EvidenceConflictError);
    }
  });
});
