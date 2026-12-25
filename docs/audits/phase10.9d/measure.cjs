const f=require("./fixtures.cjs"),fs=require("fs"),path=require("path"),crypto=require("crypto"),x=require("xlsx"),assert=require("assert/strict");
const write=(name,value)=>fs.writeFileSync(path.join(__dirname,name+".json"),JSON.stringify(value,null,2));
const digest=b=>crypto.createHash("sha256").update(b).digest("hex");
const inventory=require("../phase10.9c/sanitized-fixture-inventory.json").fixtures;
const checked=inventory.map(({file,fixtureId,sha256})=>{
 const hash=digest(fs.readFileSync(path.join(process.env.ZF_FIXTURES,file)));
 assert.equal(hash,sha256);return {fixtureId,sha256};
});
write("regression-fixture-inventory",checked);
const result={},combined=[];
for(const [broker,hash] of Object.entries({groww:"e9369c82cbab3bea175495cb15256aa1d6b2e8fde161b6a92156e59158875fce",zerodha:"ea4734bf7733056b21fa67281faf345a79bad5d9d356d1cf411160271cbdbad8"})){
 const bytes=fs.readFileSync(process.env[broker.toUpperCase()+"_BOOK"]);
 assert.equal(digest(bytes),hash);
 const book=x.read(bytes,{type:"buffer",raw:true,sheetRows:5002,cellFormula:true,sheetStubs:true,cellHTML:false,cellStyles:false});
 const sheets=book.SheetNames.map(name=>{
  const sheet=book.Sheets[name],matrix=x.utils.sheet_to_json(sheet,{header:1,raw:true,defval:"",blankrows:true});
  const diagnostics=f.preserveWorkbookCells(sheet,matrix,x.utils.decode_range(sheet['!ref']).s,x.utils.decode_cell);
  return {name,matrix,diagnostics};
 });
 const measures=[];
 for(const input of [f[broker],sheets]){
  const r=f.parseStatementSheets(input,{fileName:"neutral.xlsx"});
  const p=f.statementPreview(r,r.broker,"NSE");
  const ledger=f.findDuplicateImports([],p.rows).accepted;
  if(input===f[broker])combined.push(...ledger);
  const state=f.reconcileLots(ledger),active=state.activeIndexes.map(i=>ledger[i]),closed=state.closedIndexes.map(i=>ledger[i]);
  const sum=(items,fn)=>+items.reduce((n,row)=>n+fn(row),0).toFixed(4);
  const gross=sum(closed,s=>f.realisedPnlInr(s,null));
  const a={detected:r.broker,errors:r.errors.length,exclusions:r.exclusions.length,lots:r.lots.length,matched:r.matchedIsins,stored:ledger.length,closed:closed.length,active:active.length,openQuantity:sum(active,r=>r.quantity),cost:sum(active,r=>r.entryPrice*r.quantity),value:sum(active,r=>r.cmp*r.quantity),unrealized:sum(active,r=>(r.cmp-r.entryPrice)*r.quantity),reportedOpen:sum(active,r=>r.statementUnrealizedPnl),gross,reportedRealized:sum(closed,r=>r.statementPnl),charges:r.charges,adjustments:r.adjustments,netAfterCharges:+(gross-r.charges).toFixed(4),issues:state.issues.length};
  console.log(broker,a);measures.push(a);
 }
 const audit={method:"Engineering measurement using real sanitized matrices first, then direct local original read without storing source data. Explicit NSE fallback for ambiguous current master matches.",sha256:hash,sanitized:measures[0],original:measures[1]};
 if(broker==="groww"){
  const cell=book.Sheets["Scrip Level"].I49;
  audit.rights={address:"I49",type:cell.t,display:cell.w,formula:!!cell.f,quantity:book.Sheets["Scrip Level"].C49.v,reason:"Zero amounts and error percentage. No economic position or invented transaction."};
  const preview=f.statementPreview(f.parseStatementSheets(f.groww),"groww","NSE");
  const missing=f.trade.realisedRows.filter(row=>!f.resolveListing(row.isin,null,"","NSE"));
  audit.history=missing.map(r=>{
   const match=preview.rows.find(v=>v.isin===r.isin && v.entryDate===r.buyDate && v.exitDate===r.sellDate && v.stockName===r.stockName && v.statementCost===r.buyValue && v.statementValue===r.sellValue && v.quantity===r.quantity && v.statementPnl===r.realisedPnl);
   return {fixtureRow:r.fixtureRowId,instrumentGroup:missing.findIndex(m=>m.isin===r.isin)+1,reason:match?"Matched historical trade and scrip amounts. No current master entry. Corporate history unproven.":"Rights row with zero economics and invalid summary percentage",outcome:match?.statementBasis||"quarantined",sourceFieldsMatched:!!match};
  });
  audit.historicalRealised=+missing.reduce((n,r)=>n+r.realisedPnl,0).toFixed(2);
  console.log("history",missing.length,audit.history.filter(h=>h.sourceFieldsMatched).length,audit.historicalRealised,audit.rights);
 }else{
  const charges=require("../phase10.9c/zerodha-financial-validation.json").chargesBreakdown;
  audit.breakdown=+Object.values(charges).slice(0,10).reduce((n,a)=>n+a,0).toFixed(4);
  audit.tolerance="INR 0.0001, one unit of the least significant reported digit. Preserve the reported charge independently.";
 }
 result[broker]=measures;
 write(broker+"-remediation",audit);
}
const ledger=f.reconcileLots(combined);
const active=ledger.activeIndexes.map(i=>combined[i]),closed=ledger.closedIndexes.map(i=>combined[i]);
const periods=f.realisedByPeriod(closed,null),open=f.unrealisedByHolding(active,null);
result.analytics={datedRealized:+periods.total.toFixed(2),undatedSales:periods.undated,unrealized:+open.total.toFixed(2),sources:f.sourceBreakdown(combined,null)};
console.log(result.analytics);
assert.equal(result.analytics.datedRealized,17546.97);
assert.equal(periods.undated,40);
assert.equal(result.analytics.unrealized,-22533.12);
write("financial-reconciliation",result);
