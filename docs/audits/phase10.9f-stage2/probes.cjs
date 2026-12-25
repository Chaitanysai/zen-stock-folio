const fs=require('fs'),path=require('path'),X=require('xlsx'),build=require('esbuild').buildSync;
const app={};
const modules=['statementImport','portfolio/positions','portfolio/transactionContract','data/parseSnapshot','portfolio/csvImport','portfolio/valuation','portfolio/workbookCells','portfolio/workbookGuard','portfolio/pnlCharts'];
const code=build({stdin:{contents:modules.map(n=>"export * from './"+n+"';").join("\n"),loader:"ts",resolveDir:path.resolve('src/lib')},bundle:true,write:false,format:"cjs",platform:"node",alias:{"@":path.resolve("src")}}).outputFiles[0].text;
new Function("module","require",code)(app,require);
const f=app.exports;
function read(key){
 const book=X.read(fs.readFileSync(process.env[key+"_BOOK"]),{type:"buffer",sheetRows:5002,cellFormula:true,sheetStubs:true,cellHTML:false,cellStyles:false,raw:true});
 return book.SheetNames.map(name=>{
  const page=book.Sheets[name];
  const matrix=X.utils.sheet_to_json(page,{header:1,raw:true,blankrows:true,defval:""});
  f.preserveWorkbookCells(page,matrix,X.utils.decode_range(page["!ref"]).s,X.utils.decode_cell);
  return {name,matrix};
 });
}
const g=read("GROWW"),z=read("ZERODHA");
const round=v=>Math.round(v*100)/100;
function summary(sheets,fileName="generic.xlsx"){
 const report=f.parseStatementSheets(sheets,{fileName});
 const rows=f.statementPreview(report,report.broker,"NSE").rows;
 const state=f.reconcileLots(rows),active=state.activeIndexes.map(i=>rows[i]),sold=state.closedIndexes.map(i=>rows[i]);
 const sum=(arr,fn)=>round(arr.reduce((n,r)=>n+fn(r),0));
 return {pending:rows.filter(r=>r.statementBasis==="summary-open-unresolved").map(r=>({qty:r.quantity,source:r.statementSection,row:r.statementRow,reportedCost:r.statementCost,reportedValue:r.statementValue,confirmedCost:r.costKnown,warning:!!r.reconciliationReason})),detected:report.broker,errors:report.errors.length,exclusions:report.exclusions.length,matched:report.matchedIsins,rows:rows.length,open:active.length,qty:sum(active,r=>r.quantity),cost:sum(active,r=>r.quantity*r.entryPrice),reportedCost:sum(active,r=>r.statementCost),value:sum(active,r=>r.quantity*r.cmp),unrealized:sum(active,r=>r.quantity*(r.cmp-r.entryPrice)),reportedOpen:sum(active,r=>r.statementUnrealizedPnl),gross:sum(sold,r=>f.realisedPnlInr(r,null)),reportedGross:sum(sold,r=>r.statementPnl),charges:report.charges,net:report.netRealizedPnl,adjustments:report.adjustments,undated:f.realisedByPeriod(sold,null).undated,rightsIncluded:rows.some(r=>r.isin==="INE549A20018")};
}
const result={genuine:{groww:summary(g),zerodha:summary(z)},negative:{}};
for(const [key,change] of Object.entries({
 pricePlusOne:t=>t[0].matrix[398][4]+=1,
 missingOpenTrade:t=>t[0].matrix[398]=[],
 zeroOpenTrade:t=>t[0].matrix[398][2]=0,
 mismatchedScrip:t=>t[1].matrix[148][2]+=1,
 reversed:t=>t[0].matrix.splice(27,367,...t[0].matrix.slice(27,394).reverse()),
 badClosingPrice:t=>t[0].matrix[398][7]="#NUM!",
 missingOpenControl:t=>t[1].matrix[148]=[],
})){
 const copy=structuredClone(g);change(copy);result.negative[key]=summary(copy);
}
const swapped=structuredClone(z);
swapped[0].matrix.splice(38,41,...swapped[0].matrix.slice(38).reverse());
const generic=[{name:"Equity",matrix:[["Symbol","Quantity","Buy Price","Exchange"],["TCS",1,20,"NSE"]]}];
result.routing={reversedZ:summary(swapped),unknown:summary(generic,"zerodha.xlsx"),lookalike:summary([...generic,z[1]]),single:summary([z[0]]),mixed:summary([...z,...g]),corrupt:f.validateWorkbookBuffer('x.xlsx',new ArrayBuffer(40)).ok};
const template=["Ticker","Stock Name","Entry Price","CMP","Quantity","ISIN"],row=["RELIANCE","Reliance",100,105,2,"INE002A01018"];
result.headers=[];
for(const add of [["Quantity"],[" qty "],["Buy Price"],["Trade ID","Trade-ID"],["Trade ID","Execution ID"],["Buy.Value","Buy Value"],["Sell Price","Exit Price"],["Trade ID","Trade.ID"],["Notes","Notes"]]){
 const m=[[...template,...add],[...row,...add.map((_,i)=>10+i)]];
 const rep=f.parseStatementSheets([{name:"Zerodha",matrix:m}]);
 const p=f.parseMatrix(m),q=f.statementPreview(rep,"zerodha","NSE");
 result.headers.push({add,route:f.classifyLayout(m[0],1),templateRows:p.parsed.length,templateErrors:p.errors.length,statementRows:q.rows.length,statementErrors:rep.errors.length,templateTrade:p.parsed[0]?.tradeId,statementTrade:q.rows[0]?.tradeId});
}
const missing=[template.filter(h=>h!=="CMP"),row.filter((_,i)=>i!==3)];
const m=f.parseStatementSheets([{name:"Sheet1",matrix:missing}]);
result.layout={template:f.classifyLayout(template,1),mixed:f.classifyLayout([...template,"Sell Value"],1),missingCMP:f.classifyLayout(missing[0],1),missingTemplateErrors:f.parseMatrix(missing).errors.length,afterBrokerSelection:f.statementPreview(m,"groww","NSE").rows.length};
result.status=[["Sold Profit",100,100],["Sold Loss",100,110],["Sold Profit",100,90],["Sold",.3,.1+.2]].map(t=>f.resolveClosedStatus(...t));
const base={status:"Active",source:"groww",ticker:"TEST",market:"NSE",quantity:10,entryPrice:100,entryDate:"2026-01-01",cmp:120,orderId:"O",tradeId:"A",lotId:"L"};
function state(records){
 const rows=records.reduce((a,r)=>a.concat(f.findDuplicateImports(a,[r]).accepted),[]);
 const check=f.reconcileLots(rows);
 return {stored:rows.length,open:check.activeIndexes.length,units:check.activeIndexes.reduce((v,i)=>v+f.effectiveQuantity(check,i,rows[i]),0),sales:check.closedIndexes.length,issues:check.issues.map(v=>v.kind).sort(),replayed:f.findDuplicateImports(rows,records).accepted.length};
}
const sale={...base,tradeId:"S",lotId:undefined,parentLotId:"L",status:"Sold Profit",quantity:4,exitPrice:114,exitDate:"2026-01-03"};
result.identity={};
for(const [key,items] of Object.entries({price:[base,{...base,entryPrice:120}],quantity:[base,{...base,quantity:5}],fills:[base,{...base,tradeId:"B",lotId:"T"}],duplicate:[base,base],partial:[base,sale],full:[base,{...sale,quantity:10}],excess:[base,{...sale,quantity:12}],parentConflict:[base,{...base,quantity:5},sale],unlinked:[base,{...base,tradeId:"B",lotId:"T"},{...sale,tradeId:undefined,parentLotId:undefined}]})){
 result.identity[key]=[state(items),state(items.slice().reverse())];
}
const perm={seed:10905,permutations:0,failures:0};
let seed=perm.seed;
for (const sheet of [g,z]){
 const report=f.parseStatementSheets(sheet);
 const list=f.statementPreview(report,report.broker,"NSE").rows;
 for(let rep=0;rep<25;rep++){
  const input=[...list,...list];
  for(let i=input.length-1;i>0;i--){
   seed=(Math.imul(seed,48271)+31)>>>0;
   const j=seed%(i+1);[input[i],input[j]]=[input[j],input[i]];
  }
  const first=f.findDuplicateImports([],input.slice(0,rep+1)).accepted;
  const stored=first.concat(f.findDuplicateImports(first,input.slice(rep+1)).accepted);
  const rec=f.reconcileLots(stored);
  const gross=round(rec.closedIndexes.reduce((v,i)=>v+f.realisedPnlInr(stored[i],null),0));
  const units=rec.activeIndexes.reduce((v,i)=>v+stored[i].quantity,0);
  if(stored.length!==list.length || gross!==(sheet===g?17546.97:-19168.13) || units!==(sheet===g?144:202))perm.failures++;
  perm.permutations++;
 }
}
result.permutations=perm;
const cases={};
for(const [name,headers] of [["alias",["Trade ID","Execution ID"]],["period",["Trade ID","Trade.ID"]],["normal",["Trade ID","Trade-ID"]]]){
 cases[name]=[];
 for(const labels of [headers,[...headers].reverse()]){
  const mat=[["Symbol","Exchange","Quantity","Buy Price",...labels],["RELIANCE","NSE",3,120,10,11]];
  const rep=f.parseStatementSheets([{name:"Zerodha",matrix:mat}]);
  cases[name].push({errors:rep.errors.length,chosen:f.statementPreview(rep,"zerodha").rows[0]?.tradeId});
 }
}
result.headerOrder=cases;
fs.writeFileSync(path.join(__dirname,"probes.json"),JSON.stringify(result,null,2));
console.log("Original workbooks, in-memory variations and synthetic cases complete.");
