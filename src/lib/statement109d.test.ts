import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { financialCell } from "./portfolio/workbookCells";
import { validateWorkbookBuffer } from "./portfolio/workbookGuard";
import { tmpdir } from "node:os";
import { expect, it } from "vitest";
import { parseStatementSheets, statementPreview, aliasDictionary } from "./statementImport";
import { parseMatrix, classifyLayout } from "./portfolio/csvImport";
import { resolveClosedStatus } from "./portfolio/transactionContract";
import { findDuplicateImports, reconcileLots } from "./portfolio/positions";
import { parseSnapshot } from "./data/parseSnapshot";
import { realisedPnlInr } from "./portfolio/valuation";

const directory = process.env.ZF_FIXTURES || join(tmpdir(),"zenfolio-phase-10.9c","sanitized-fixtures");
const inventory = JSON.parse(readFileSync("docs/audits/phase10.9c/sanitized-fixture-inventory.json","utf8"));
const loaded = inventory.fixtures.slice(0,3).map(({file,sha256}:{file:string,sha256:string})=>{
  const path = join(directory,file);
  if(!existsSync(path)) return null;
  const data = readFileSync(path);
  if(createHash("sha256").update(data).digest("hex")!==sha256) throw Error("Protected fixture mismatch");
  return JSON.parse(data.toString());
});
const fixturesAvailable = loaded.every(Boolean);
const [trade,scrip,equity] = fixturesAvailable ? loaded : [
  {summary:{totalCharges:0},realisedRows:[],unrealisedRows:[]},
  {realisedAggregates:[],unrealisedAggregates:[]},
  {summary:{charges:0},equityAggregates:[]},
];
type Row = Record<string,string|number>;
const table=(headers:string,keys:string,rows:Row[])=>[headers.split("|"),...rows.map(r=>keys.split(" ").map(k=>r[k]))];
const z = {name:"Equity",matrix:[["Charges",equity.summary.charges],["Other Credit & Debit",equity.summary.otherCreditDebit],
  ...table("Symbol|ISIN|Quantity|Buy Value|Sell Value|Realized P&L|Realized P&L Pct.|Previous Closing Price|Open Quantity|Open Quantity Type|Open Value|Unrealized P&L|Unrealized P&L Pct.",
  "symbol isin quantity buyValue sellValue realizedPnl realizedPnlPct previousClosingPrice openQuantity openQuantityType openValue unrealizedPnl unrealizedPnlPct",equity.equityAggregates)]};
const zerodha=[z,{name:"Other Debits and Credits",matrix:[]}];
const groww=[{name:"Trade Level",matrix:[["Charges"],["Total",trade.summary.totalCharges],
 ...table("Stock name|ISIN|Quantity|Buy date|Buy price|Buy value|Sell date|Sell price|Sell value|Realised P&L|Remark","stockName isin quantity buyDate buyPrice buyValue sellDate sellPrice sellValue realisedPnl remark",trade.realisedRows),
 ...table("Stock name|ISIN|Quantity|Buy date|Buy price|Buy value|Closing date|Closing price|Closing value|Unrealised P&L|Remark","stockName isin quantity buyDate buyPrice buyValue closingDate closingPrice closingValue unrealisedPnl remark",trade.unrealisedRows)]},
 {name:"Scrip Level",matrix:[
 ...table("Stock name|ISIN|Quantity|Avg Buy price|Buy value|Avg Sell price|Sell value|Realised P&L|Realised P&L %","stockName isin quantity avgBuyPrice buyValue avgSellPrice sellValue realisedPnl realisedPnlPctRaw",scrip.realisedAggregates),
 ...table("Stock name|ISIN|Quantity|Avg Buy price|Buy value|Closing price|Closing value|Unrealised P&L|Unrealised P&L %","stockName isin quantity avgBuyPrice buyValue closingPrice closingValue unrealisedPnl unrealisedPnlPctRaw",scrip.unrealisedAggregates)]}];
it("typed cells never conflate blanks, errors and cached numbers",()=>{
 expect(financialCell().kind).toBe("blank");
 expect(financialCell({t:"s",v:"#NUM!"}).kind).toBe("text");
 expect(financialCell({t:"e",v:36,w:"#NUM!"})).toEqual({kind:"error",value:"#NUM!"});
 expect(financialCell({t:"n",v:0}).kind).toBe("number");
 expect(financialCell({t:"n",v:3,f:"1+2"}).kind).toBe("cached-number");
 expect(financialCell({t:"n",f:"1+2"}).kind).toBe("invalid-cache");
 expect(financialCell({t:"e",v:36,f:"bad"}).kind).toBe("formula-error");
 expect(validateWorkbookBuffer("bad.xlsx",new ArrayBuffer(30)).ok).toBe(false);
});
it.skipIf(!fixturesAvailable)("R01 identifies structural evidence only",()=>{
 for(const fileName of ["neutral.xlsx","pnl.xlsx"]) expect(parseStatementSheets(zerodha,{fileName}).broker).toBe("zerodha");
 expect(parseStatementSheets([z],{fileName:"zerodha.xlsx"}).broker).toBe("unknown");
 expect(parseStatementSheets([...groww,...zerodha]).errors.length).toBeGreaterThan(0);
});
it("R05 separates reported amounts",()=>expect(aliasDictionary()["unrealised p&l"]).toBe("unrealizedPnl"));
it.skipIf(!fixturesAvailable)("R06 exposes the rights exception even on a suppressed summary",()=>{
 expect(parseStatementSheets(groww).warnings.join(" ")).toContain("#NUM!");
});
for(const [name,sheets,expected,cost,value,gross,charges] of [
 ["zerodha",zerodha,["SILVERBEES:122","TEMPSENS:80"],80219.74,65076.70,-19168.13,2384.1786],
 ["groww",groww,["HEROMOTORS:144"],21951.36,14561.28,17546.97,12104.17]
] as const) it.skipIf(!fixturesAvailable)("R02/03/04 "+name+" reconciles after storage",()=>{
 const report=parseStatementSheets(sheets);
 const {rows}=statementPreview(report,name,"NSE");
 const stored=parseSnapshot(JSON.parse(JSON.stringify({stocks:rows,trades:[],alerts:[],watchlist:[]})))!.stocks;
 const ledger=findDuplicateImports([],stored).accepted;
 let seed=109;
 const shuffled=[...ledger];
 for(let i=shuffled.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const j=seed%(i+1);
   [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
 }
 for(const seq of [ledger.slice().reverse(),shuffled]){
   const next=findDuplicateImports(seq.slice(0,10),seq.slice(10)).accepted;
   const all=seq.slice(0,10).concat(next);
   const state=reconcileLots(all);
   expect(state.activeIndexes.map(i=>all[i].ticker+":"+all[i].quantity).sort()).toEqual(expected);
   expect(state.closedIndexes.reduce((a,i)=>a+(realisedPnlInr(all[i],null)??0),0)).toBeCloseTo(gross,2);
 }
 const result=reconcileLots(ledger);
 const open=result.activeIndexes.map(i=>ledger[i]);
 expect(open.map(r=>r.ticker+":"+r.quantity).sort()).toEqual(expected);
 expect(open.reduce((a,r)=>a+r.quantity*r.entryPrice,0)).toBeCloseTo(cost,2);
 expect(open.reduce((a,r)=>a+r.quantity*r.cmp,0)).toBeCloseTo(value,2);
 expect(open.reduce((a,r)=>a+(r.statementUnrealizedPnl??0),0)).toBeCloseTo(value-cost,2);
 expect(result.closedIndexes.reduce((a,i)=>a+(realisedPnlInr(ledger[i],null)??0),0)).toBeCloseTo(gross,2);
 expect(report.charges).toBe(charges);
 if(name==="groww"){
  expect(report.lots.length).toBe(368);
  expect(report.matchedIsins).toBe(140);
  expect(rows.filter(r=>r.statementBasis==="historical-unmapped").length).toBe(18);
  expect(rows.some(r=>r.isin==="INE549A20018")).toBe(false);
  expect(scrip.realisedAggregates.length).toBe(140);
  expect(gross-charges).toBeCloseTo(5442.80,2);
 }else{
  expect(result.closedIndexes.length).toBe(40);
  expect(report.adjustments).toBe(-1113.8782);
  expect(Math.abs(charges-2384.1785)).toBeLessThanOrEqual(.000100001);
 }
 expect(findDuplicateImports(ledger,stored).accepted.length).toBe(0);
});
const header=["Ticker","Stock Name","Entry Price","CMP","Quantity","ISIN"];
it("F01 rejects collisions on both paths",()=>{
 for(const key of ["quantity"," Qty ","QUANTITY!","Entry Price","Buy price","ISIN"]){
 const m=[[...header,key],["A","A",10,11,1,"",4]];
 expect(parseMatrix(m).errors.join(" ")).toMatch(/duplicate/i);
 expect(parseStatementSheets([{name:"Data",matrix:m}]).errors.join(" ")).toMatch(/duplicate/i);
 }
});
it("F02 accepts a template with ISIN",()=>expect(classifyLayout(header,1)).toBe("template"));
it("F03 derives labels numerically",()=>{
 expect(resolveClosedStatus("Sold Profit",10,10)).toBe("Sold");
 expect(resolveClosedStatus("Sold",.3,.1+.2)).toBe("Sold");
 expect(resolveClosedStatus("Sold Loss",10,11)).toBe("Sold Profit");
 expect(resolveClosedStatus("Sold Profit",10,9)).toBe("Sold Loss");
});
it.skipIf(!fixturesAvailable)("blocks mismatched balances, incomplete summaries and cross-statement overlaps",()=>{
 const bad=structuredClone(groww);
 bad[1].matrix.at(-1)![2]=145;
 expect(parseStatementSheets(bad).errors.length).toBeGreaterThan(0);
 const report=parseStatementSheets(groww);
 expect(report.grossRealizedPnl).toBeCloseTo(17546.97,2);
 expect(report.netRealizedPnl).toBeCloseTo(5442.8,2);
 const rows=statementPreview(report,"groww","NSE").rows;
 const open=rows.find(r=>r.status==="Active")!;
 const sale=rows.find(r=>r.isin===open.isin && r.entryPrice===open.entryPrice && r.entryDate===open.entryDate)!;
 expect(reconcileLots([open,sale]).activeIndexes).toEqual([0]);
 expect(reconcileLots([open,{...sale,statementControl:"other"}]).activeIndexes).toEqual([]);
 expect(reconcileLots([open,{...open,quantity:143}]).activeIndexes).toEqual([]);
 expect(reconcileLots([open,{...open,statementAsOf:"2025-01-01",cmp:2}]).activeIndexes).toEqual([]);
});
it("rejects trade ID aliases and ignores duplicate notes",()=>{
 for (const extra of [["Trade ID","Trade-ID"],["Sell price","Exit price"],["Qty","quantity"]]) {
  const m=[[...header,...extra],["TCS","TCS",10,11,1,"",1,1]];
  expect(parseMatrix(m).parsed).toHaveLength(0);
  expect(parseStatementSheets([{name:"Data",matrix:m}]).errors.join(" ")).toMatch(/duplicate/i);
 }
 expect(parseMatrix([[...header,"Note","Note"],["TCS","TCS",10,11,1,"","a","b"]]).parsed.length).toBe(1);
 expect(classifyLayout([...header,"Open Quantity"],1)).toBe("ambiguous");
});
it("F05 preserves every incompatible revision without a winner",()=>{
 const a={ticker:"A",stockName:"A",entryPrice:100,cmp:90,quantity:10,status:"Active" as const,tradeId:"x",orderId:"o"};
 for(const b of [{...a,quantity:4},{...a,entryPrice:150}]){
  for(const pair of [[a,b],[b,a]]){
   expect(reconcileLots(pair).activeIndexes.length).toBe(0);
   expect(reconcileLots(pair).issues.length).toBe(2);
   expect(findDuplicateImports([pair[0]],[pair[1]]).accepted.length).toBe(1);
   expect(findDuplicateImports(pair,pair).accepted.length).toBe(0);
  }
 }
 expect(reconcileLots([a,{...a,tradeId:"y"}]).activeIndexes.length).toBe(2);
});

// Stage 2 applies mutations only to in-memory copies of the protected matrices.
function inspectGroww(edit:(s:typeof groww)=>void) {
  const sheets=structuredClone(groww);
  edit(sheets);
  const report=parseStatementSheets(sheets);
  const {rows,messages}=statementPreview(report,"groww","NSE");
  const stored=parseSnapshot(JSON.parse(JSON.stringify({stocks:rows,trades:[],alerts:[],watchlist:[]})))!.stocks;
  const state=reconcileLots(stored);
  return {report,stored,state,messages,review:stored.filter(r=>r.statementBasis==="summary-open-unresolved")};
}

it.skipIf(!fixturesAvailable).each(["missing","zero","error","duplicate control","duplicate detail","quantity","cost","date","unknown","missing cost","reversed"])("E01 keeps %s evidence outside valuation",kind=>{
  const {stored,state,review,messages}=inspectGroww(([d,s])=>{
    const trade=d.matrix.at(-1)!, control=s.matrix.at(-1)!;
    if(kind==="missing" || kind==="unknown" || kind==="missing cost" || kind==="reversed")d.matrix.pop();
    if(kind==="unknown")control[1]="IN0000000000";
    if(kind==="missing cost"){control[3]=""; control[4]="";}
    if(kind==="zero")trade[2]=0;
    if(kind==="error")trade[7]="#NUM!";
    if(kind==="date")trade[3]="";
    if(kind==="duplicate control")s.matrix.push([...control]);
    if(kind==="duplicate detail")d.matrix.push([...trade]);
    if(kind==="quantity")control[2]=145;
    if(kind==="cost")control[4]=22000;
    if(kind==="reversed"){
      d.matrix.splice(3,367,...d.matrix.slice(3,370).reverse());
      s.matrix.splice(1,140,...s.matrix.slice(1,141).reverse());
    }
  });
  expect(review.length).toBe(1);
  const balance=review[0];
  expect(balance.quantity).toBe(kind==="quantity"?145:144);
  expect(balance.statementCost).toBe(kind==="missing cost"?undefined:kind==="cost"?22000:21951.36);
  expect(balance.statementValue).toBe(14561.28);
  expect(balance.entryDate).toBeUndefined();
  expect(balance.tradeId).toBeUndefined();
  expect(balance.costKnown).toBe(false);
  expect(balance.statementSection).toBe("Scrip Level");
  expect(balance.statementEvidence?.length).toBeGreaterThan(0);
  expect(messages.join(" ")).toContain("Needs reconciliation");
  expect(state.activeIndexes.length).toBe(0);
  expect(state.closedIndexes.length).toBe(366);
  expect(state.issues.some(i=>i.kind==="summary-unresolved")).toBe(true);
  expect(findDuplicateImports(stored,[balance]).accepted.length).toBe(0);
  expect(reconcileLots(stored.slice().reverse()).activeIndexes.length).toBe(0);
});

it.skipIf(!fixturesAvailable)("E02 verifies both gross legs, the corroborating average and the separate charges",()=>{
  const result=inspectGroww(([d])=>{d.matrix.at(-1)![4]=153.44;});
  expect(result.stored.length).toBe(0);
  expect(result.report.errors.join(" ")).toMatch(/gross buy.*144/);
  for(const [index,delta] of [[7,10],[9,5]]){
    const bad=inspectGroww(([d])=>{const row=d.matrix[3];row[index]=Number(row[index])+delta;});
    expect(bad.stored.length).toBe(0);
    expect(bad.report.errors.join(" ")).toMatch(/gross/);
  }
  for(const delta of [.011,.01101]){
    const parsed=inspectGroww(([d])=>{d.matrix.at(-1)![4]=(21951.36+delta)/144;});
    expect(parsed.state.activeIndexes.length).toBe(delta===.011?1:0);
  }
  for(const delta of [.005,.00501]){
    const parsed=inspectGroww(([,s])=>{s.matrix.at(-1)![3]=152.44+delta;});
    expect(parsed.state.activeIndexes.length).toBe(delta===.005?1:0);
  }
  const noCharges=inspectGroww(([d])=>{d.matrix.splice(0,2);});
  expect(noCharges.report.grossRealizedPnl).toBeCloseTo(17546.97,2);
  expect(noCharges.report.netRealizedPnl).toBeUndefined();
});

it("E02 distinguishes omitted gross components from invalid prices and non-INR",()=>{
  const parse=(price:string|number,value:string|number,currency="INR")=>{
    const report=parseStatementSheets([{name:"Zerodha",matrix:[
      ["Symbol","Exchange","Quantity","Buy Price","Buy Value","Currency"],
      ["RELIANCE","NSE",2,price,value,currency],
    ]}]);
    return statementPreview(report,"zerodha").rows;
  };
  expect(parse("",200)[0].entryPrice).toBe(100);
  expect(parse(100,"")[0].entryPrice).toBe(100);
  for(const p of [0,-1,"unavailable"])expect(parse(p,200)).toHaveLength(0);
  expect(parse(100,200,"USD")).toHaveLength(0);
});

it("E03 preserves execution scope and rejects true duplicates on both paths",()=>{
  const keys=["Ticker","Stock Name","Quantity","Entry Price","CMP","Market","Trade.ID","Order ID","Execution ID","Transaction ID","Broker Ref"];
  const data=["RELIANCE","Reliance",2,100,110,"NSE","T","O","X","A","B"];
  for(const rev of [false,true]){
    const matrix=[keys,data,data.map(v=>v==="X"?"Y":v)].map(r=>rev?r.slice().reverse():r);
    const report=parseStatementSheets([{name:"Zerodha",matrix}]);
    for(const rows of [parseMatrix(matrix).parsed,statementPreview(report,"zerodha").rows]){
      expect(rows[0]).toMatchObject({tradeId:"T",orderId:"O",executionId:"X",transactionId:"A",brokerRef:"B"});
      expect(findDuplicateImports([],rows).accepted.length).toBe(2);
      expect(reconcileLots(rows).activeIndexes.length).toBe(2);
      expect(findDuplicateImports(rows,rows.slice().reverse()).accepted).toEqual([]);
      expect(reconcileLots([rows[0],{...rows[0],entryPrice:101}]).activeIndexes).toEqual([]);
    }
    for(const key of ["Trade ID","Execution.ID","Fill ID","Transaction:ID","Order/ID"]){
      const duplicate=matrix.map((r,i)=>[...r,i===0?key:"Other"]);
      expect(parseStatementSheets([{name:"Data",matrix:duplicate}]).errors.join(" ")).toMatch(/duplicate/i);
      expect(parseMatrix(duplicate).parsed).toEqual([]);
    }
  }
});

it("E04 handles full sale aliases without treating partial, excess or ambiguous legs as purchases",()=>{
  for(const quantity of ["Sell Quantity","Sold Quantity","Sale Quantity","Quantity Sold"])
    for(const value of ["Sell Value","Sold Value","Sale Value","Sales Value"]){
      const m=[["Symbol","Buy Quantity",quantity,"Buy Price",value,"Exchange"],
        ...[1,2,3].map(q=>["RELIANCE",2,q,100,115*q,"NSE"])];
      for(const matrix of [m,m.map(r=>r.slice().reverse())]){
        const report=parseStatementSheets([{name:"Zerodha",matrix}]);
        const {rows}=statementPreview(report,"zerodha");
        expect(rows.length).toBe(1);
        expect(rows[0].status).toBe("Sold Profit");
        expect(realisedPnlInr(rows[0],null)).toBe(30);
      }
    }
});

it.skipIf(!fixturesAvailable)("G-E01 keeps corroboration through replay, reload and both arrival orders", () => {
  const complete = inspectGroww(() => {}).stored;
  const incomplete = inspectGroww(([detail]) => detail.matrix.pop()).stored;
  for (const pair of [[incomplete, complete], [complete, incomplete]]) {
    let stocks: typeof complete = [];
    for (const batch of [...pair, ...pair]) {
      const result = findDuplicateImports(stocks, batch);
      stocks = parseSnapshot(JSON.parse(JSON.stringify({
        stocks: [...(result.updatedStored ?? stocks), ...result.accepted],
        trades: [], alerts: [], watchlist: [],
      })))!.stocks;
    }
    const state = reconcileLots(stocks);
    expect(stocks).toHaveLength(368);
    expect(state.closedIndexes).toHaveLength(366);
    expect(state.activeIndexes.map(i => stocks[i].quantity)).toEqual([144]);
    expect(state.issues.map(issue => issue.kind)).toEqual(["summary-corroborated"]);
    const opening = stocks[state.activeIndexes[0]];
    const sale = stocks.find(r => r.isin === opening.isin && r.quantity === 9)!;
    expect(sale.statementControl).toBeTruthy();
    expect(sale.statementControl).toBe(opening.statementControl);
    expect(findDuplicateImports(stocks, complete).updatedStored).toBeUndefined();
    expect(reconcileLots(stocks.map(r => r === sale ? {...r, statementControl: "other"} : r)).activeIndexes).toEqual([]);
  }
});

it("G-E04 preserves gross proceeds and blocks ambiguous templates and empty sales", () => {
  for (const header of ["SaleValue","SalesValue","SoldValue","SellValue","SALEVALUE","sale_value",
    "Sale Amount","Sales Amount","Sold Amount","Amount Sold","Sale(Value)"," sale / value "]) {
    const template = ["Ticker","Stock Name","Entry Price","CMP","Quantity","ISIN",header];
    expect(classifyLayout(template, 1)).toBe("ambiguous");
    const matrix = [["Symbol","Quantity","Buy Price","Exchange",header],
      ["RELIANCE",2,100,"NSE",230],["RELIANCE",2,100,"NSE",""]];
    for (const input of [matrix, matrix.map(row => [...row].reverse())]) {
      const report = parseStatementSheets([{name:"Zerodha",matrix:input}]);
      const {rows} = statementPreview(report,"zerodha");
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({quantity:2,exitPrice:115,statementValue:230,status:"Sold Profit"});
      expect(reconcileLots(rows).activeIndexes).toEqual([]);
    }
  }
});

it.skipIf(!fixturesAvailable)("protected Groww JPL disposal survives full import, replay and reload", async () => {
  const { project } = await import("./portfolio/canonicalProjection");
  const { rows } = statementPreview(parseStatementSheets(groww), "groww", "NSE");
  const stocks = findDuplicateImports([], rows).accepted;
  const saved = parseSnapshot(JSON.parse(JSON.stringify({ stocks, trades: [], alerts: [], watchlist: [] })))!;
  expect(findDuplicateImports(saved.stocks, rows).accepted).toHaveLength(0);
  const result = project(saved.stocks, null);
  expect(result.active.filter(s => s.ticker === "JPL")).toHaveLength(0);
  expect(result.closed.filter(s => s.ticker === "JPL")).toMatchObject([{
    entryDate: "2026-10-28", entryPrice: 1391, quantity: 8, exitDate: "2026-11-09", exitPrice: 1410.5
  }]);
  expect(result.rows.filter(r => r.stock.ticker === "JPL")).toMatchObject([
    { calculatedRealisedPnl: 156, effectiveQuantity: 0, closedQuantity: 8 }
  ]);
});
