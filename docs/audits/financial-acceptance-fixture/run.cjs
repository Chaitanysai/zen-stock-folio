const fs=require('node:fs'),path=require('node:path'),f=require('../phase10.9d/fixtures.cjs'),o=require('./oracle/index.cjs')
const dir=process.argv[2],prefix=process.argv[3]||'permanent-fixture-results',suffix=process.argv[4]??''
fs.mkdirSync(dir,{recursive:true})
const hasProjection=fs.existsSync('src/lib/portfolio/canonicalProjection.ts')
const m={exports:{}}
new Function('module','require',require('esbuild').buildSync({stdin:{contents:"export {parseSnapshot} from './src/lib/data/parseSnapshot';"+(hasProjection?"export * from './src/lib/data/snapshotTypes';export * from './src/lib/portfolio/headerClassification';export * from './src/lib/portfolio/headerSchema';export * from './src/lib/portfolio/canonicalProjection'":""),resolveDir:process.cwd()},platform:'node',bundle:true,write:false,format:'cjs',alias:{'@':path.resolve('src')}}).outputFiles[0].text)(m,require)
const reload=stocks=>m.exports.parseSnapshot(JSON.parse(JSON.stringify({stocks,alerts:[],trades:[],watchlist:[]}))).stocks
const preview=(s,b)=>f.statementPreview(f.parseStatementSheets(s,{consolidateSnapshots:true}),b,'NSE').rows
const make=k=>{const sheets=structuredClone(f.groww);if(k==='I')sheets[0].matrix.pop();if(k==='D')sheets[1].matrix.push([...sheets[1].matrix.at(-1)]);return preview(sheets,'groww')}
const input={Z:preview(f.zerodha,'zerodha'),C:make('C'),I:make('I'),D:make('D')}
const run=seq=>{
 let rows=[]
 for(const k of seq){const step=f.findDuplicateImports(rows,input[k]);rows=reload([...(step.updatedStored||rows),...step.accepted])}
 return rows
}
const state=rows=>{
 const r=f.reconcileLots(rows),active=r.activeIndexes.map(i=>({...rows[i],quantity:f.effectiveQuantity(r,i,rows[i])})),sold=r.closedIndexes.map(i=>rows[i]),sum=(a,fn)=>+a.reduce((n,s)=>n+fn(s),0).toFixed(2)
 return {units:sum(active,s=>s.quantity),cost:sum(active,s=>s.quantity*s.entryPrice),market:sum(active,s=>s.quantity*s.cmp),unresolved:sum(r.issues.filter(i=>i.kind==='summary-unresolved'),i=>rows[i.index].quantity),gross:sum(sold,s=>(s.exitPrice-s.entryPrice)*s.quantity),closed:sold.length}
}
const results=[],test=(id,pass,actual)=>results.push({id:'F-'+String(id).padStart(3,'0'),pass,actual})
const g=state(input.C),z=state(input.Z),i=state(input.I),d=state(run('D'))
test(1,g.gross===o.groww&&o.matches===140&&f.parseStatementSheets(f.groww).matchedIsins===140&&input.C.filter(v=>v.statementBasis==='historical-unmapped').length===18&&!input.C.some(v=>v.isin==='INE549A20018'),g)
test(2,z.gross===o.zerodha&&z.closed===40&&z.units===o.incomplete.units&&z.cost===o.incomplete.cost&&z.market===o.incomplete.market&&input.Z.every(v=>!v.entryDate)&&['SILVERBEES','TEMPSENS'].every((k,n)=>input.Z.some(v=>v.ticker===k&&v.status==='Active'&&v.quantity===[122,80][n])),z)
test(3,g.units===144&&g.cost===21951.36&&g.market===14561.28&&!g.unresolved,g)
test(4,i.units===0&&i.unresolved===144,i)
test(5,state(run('CCC')).units===144)
test(6,run('ICIC').filter(v=>v.ticker==='HEROMOTORS'&&v.quantity===9&&v.status==='Sold Profit').length===1)
function sale(h,pnl){
 const headers=['Symbol','Exchange','Quantity','Buy Price',h],values=['RELIANCE','NSE',3,83,291]
 if(pnl){headers.push('Realised P&L');values.push(pnl)}
 const report=f.parseStatementSheets([{name:'Zerodha',matrix:[headers,values]}])
 return {rows:f.statementPreview(report,'zerodha','NSE').rows,blocked:f.hasBlockingErrors(report)}
}
const safe=h=>{const r=sale(h);return r.blocked&&!r.rows.length||r.rows[0]?.exitPrice===o.sale.exit}
test(7,safe('SaleProceeds'),sale('SaleProceeds'))
const aliases=['SaleValue','SalesValue','SoldValue','SellValue','SaleAmount','SalesAmount','AmountSold','SellAmount','QuantitySold','SoldQuantity','SaleQuantity','SellQuantity']
test(8,aliases.every(h=>f.classifyLayout(['Ticker','Stock Name','Entry Price','CMP','Quantity','ISIN',h],1)==='ambiguous')&&aliases.slice(0,4).every(h=>sale(h).rows[0]?.exitPrice===97))
test(9,d.units===144&&!d.unresolved,d)
const open={ticker:'ABC',stockName:'ABC',market:'NSE',entryDate:'2025-01-01',entryPrice:100,cmp:100,status:'Active',quantity:10,lotId:'P'}
const conflict=f.reconcileLots([open,{...open,quantity:9}].map(v=>({...v,executionId:'a'})))
test(10,!conflict.activeIndexes.length&&conflict.issues.length===2)
test(11,[999,-999].every(v=>{const rows=reload(sale('SaleValue',v).rows),r=m.exports.project(rows,1).rows[0];return r.reportedRealisedPnl===v&&r.validation.pnlValidation==='MATERIAL_DIFFERENCE'&&r.calculatedRealisedPnl===o.sale.profit&&r.validation.difference===v-o.sale.profit}))
test(12,!reload(sale('SaleValue').rows)[0]?.entryDate&&sale('SaleValue').rows.length===1)
test(13,hasProjection&&m.exports.project([{...open,costKnown:false}],1).rows[0].acquisitionCost===null)
const linked=qs=>[open,...qs.map((quantity,n)=>({...open,quantity,status:'Sold Profit',exitPrice:110,lotId:undefined,parentLotId:'P',tradeId:String(n)}))]
const partial=state(linked([4,3])),full=state(linked([10]))
test(14,partial.units===3&&partial.gross===o.partial.profit&&partial.cost===1000-o.partial.cost,partial)
test(15,!full.units&&full.gross===o.full.profit,full)
test(16,f.reconcileLots(linked([7,5])).issues.some(v=>v.kind==='over-closed')&&!state(linked([7,5])).units)
test(17,run('CC').length===input.C.length)
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
test(18,equal(state(run('IC')),state(run('CI')))&&!state(run('IC')).unresolved)
test(19,equal(state(reload(input.C)),g))
const exp=dir+'/export-verification.json'
const downloads=['main','probe'].every(n=>fs.existsSync(dir+'/'+n+suffix+'.json'))?require('./downloads.cjs')(dir,suffix):null
if(downloads)fs.writeFileSync(exp,JSON.stringify(downloads,null,2))
for(const [n,mode,format] of [[20,'Raw','CSV'],[21,'Reconciled','CSV'],[22,'Raw','XLSX'],[23,'Reconciled','XLSX']]){
 const selected=downloads?.files.filter(v=>v.mode.startsWith(mode)&&v.format===format)??[]
 const expectedCount=downloads?.expectedCount??14
 test(n,downloads?downloads.complete&&selected.length===expectedCount&&selected.every(v=>v.pass):null,selected.length)
}
function perms(str){return str?[...str].flatMap(c=>perms(str.replace(c,'')).map(s=>c+s)):['']}
const orders=perms('ZCID').map(seq=>({seq,...state(run(seq))}))
test(24,orders.every(v=>['units','gross','market','cost','unresolved'].every(k=>v[k]===o.complete[k])),orders)
test(25,(()=>{
 const adv=['UnknownSellCash','NetSaleValue','TotalSaleValue','ExitConsideration','UnregisteredSaleAmount',
  'CashOut','RealisedAmt','RealizedAmt','Payout','AmountReceived','GrossReceived','NetReceived',
  'SettlementValue','Outflow','Consideration','TxType','SideOfTrade','ClosedValue',
  'TerminationValue','UnwindValue','SquareOffValue','SqrOffValue'];
 return adv.every(h=>{
  const sheets=[{name:'Zerodha',matrix:[['Symbol','Exchange','Quantity','Buy Price',h],['RELIANCE','NSE',3,83,291]]}];
  const report=f.parseStatementSheets(sheets);
  const rows=f.statementPreview(report,'zerodha','NSE').rows;
  const ev=m.exports.captureStatement('F25-'+h,sheets,report,'zerodha','NSE','quarantine',report.errors);
  const proj=m.exports.project([],1,{version:1,statements:[ev]});
  return f.hasBlockingErrors(report)&&!rows.length&&
   f.classifyLayout(['Ticker','Stock Name','Entry Price','CMP','Quantity','ISIN',h],1)==='ambiguous'&&
   proj.counted.length===0&&proj.quarantine.length===1&&
   JSON.parse(proj.quarantine[0].fields).some(([k,v])=>k===h&&v===291);
 });
})())
test(26,(()=>{
 const unknown=['FooAmount','MysteryValue','ExitCash','ProceedsX','BonusPayout'];
 return unknown.every(h=>{
  const sheets=[{name:'Zerodha',matrix:[['Symbol','Exchange','Quantity','Buy Price',h],['RELIANCE','NSE',3,83,291]]}];
  const report=f.parseStatementSheets(sheets);
  const rows=f.statementPreview(report,'zerodha','NSE').rows;
  const ev=m.exports.captureStatement('F26-'+h,sheets,report,'zerodha','NSE','quarantine',report.errors);
  const proj=m.exports.project([],1,{version:1,statements:[ev]});
  return f.hasBlockingErrors(report)&&!rows.length&&
   f.classifyLayout(['Ticker','Stock Name','Entry Price','CMP','Quantity','ISIN',h],1)==='ambiguous'&&
   proj.counted.length===0&&proj.quarantine.length===1&&
   JSON.parse(proj.quarantine[0].fields).some(([k,v])=>k===h&&v===291);
 });
})())
test(27,(()=>{
 const meta=['Sector','Category','Open Quantity Type','Realised P&L %','Realized P&L Pct.','Unrealised P&L %','Unrealized P&L Pct.','Wholesale','Reseller','   '];
 return meta.every(h=>{
  const sheets=[{name:'Zerodha',matrix:[['Symbol','Exchange','Quantity','Buy Price',h],['RELIANCE','NSE',3,83,'ok']]}];
  const report=f.parseStatementSheets(sheets);
  const rows=f.statementPreview(report,'zerodha','NSE').rows;
  return !f.hasBlockingErrors(report)&&rows.length===1&&rows[0].status==='Active'&&
   f.classifyLayout(['Ticker','Stock Name','Entry Price','CMP','Quantity','ISIN',h],1)==='template'&&
   m.exports.inspectHeaders([h]).columns[0].meaning==='metadata';
 });
})())
test(28,(()=>{
 const sheets=[{name:'Zerodha',matrix:[['Symbol','Exchange','Quantity','Buy Price','Buy Value','SaleValue','Realised P&L'],['RELIANCE','NSE',3,83,249,0,-249]]}];
 const report=f.parseStatementSheets(sheets);
 const rows=f.statementPreview(report,'zerodha','NSE').rows;
 const ev=m.exports.captureStatement('F28',sheets,report,'zerodha','NSE','quarantine',report.errors);
 const proj=m.exports.project([],1,{version:1,statements:[ev]});
 return f.hasBlockingErrors(report)&&!rows.length&&report.lots.length===0&&report.exclusions.length>=1&&
  proj.counted.length===0&&proj.quarantine.length===1&&
  JSON.parse(proj.quarantine[0].fields).some(([k,v])=>k==='SaleValue'&&v===0)&&
  JSON.parse(proj.quarantine[0].fields).some(([k,v])=>k==='Realised P&L'&&v===-249);
})())
test(29,(()=>{
 const base={id:'F29',broker:'zerodha',venue:'NSE',route:'statement',charges:10,adjustments:0,
  payload:JSON.stringify([{sheet:'Equity',header:1,columns:[{raw:'Symbol',key:'symbol',field:'symbol',meaning:'symbol'}],rows:[{number:2,values:['RELIANCE'],kind:'BUY',errors:[]}]}])};
 const ledger=m.exports.appendStatement(undefined,base);
 return [{...base,charges:25},{...base,adjustments:-5},{...base,broker:'groww'},{...base,venue:'BSE'},{...base,route:'quarantine'},{...base,payload:'[]'}]
  .every(v=>{const r=m.exports.tryAppendStatement(ledger,v);return r.ok===false&&r.code==='evidence_conflict';});
})())
test(30,(()=>{
 return [[999,-999],[-999,999]].every(pair=>{
  let ledger;
  const stocks=pair.map(pnl=>{
   const sheets=[{name:'Equity',matrix:[['Symbol','Exchange','Quantity','Buy Price','SaleValue','Realised P&L'],['RELIANCE','NSE',3,83,291,pnl]]}];
   const report=f.parseStatementSheets(sheets);
   const pv=f.statementPreview(report,'zerodha','NSE');
   ledger=m.exports.appendStatement(ledger,m.exports.captureStatement('F30-'+pnl,sheets,report,'zerodha','NSE','statement',[],pv.admitted));
   return pv.rows[0];
  });
  const model=m.exports.project(f.findDuplicateImports([],stocks).accepted,1,ledger);
  return model.closed.length===1&&model.realised===o.sale.profit&&
   JSON.stringify(model.rows[0].reportedValues)==='[-999,999]'&&
   model.rows[0].reportedRealisedPnl===null&&
   model.rows[0].validation.pnlValidation==='MATERIAL_DIFFERENCE'&&
   model.rows[0].evidenceRefs.length===2;
 });
})())
test(31,(()=>{
 const bad=['VOID','Cancelled','Rejected','Pending'].map((status,idx)=>({...open,ticker:'BAD'+idx,status,exitPrice:120,quantity:5}));
 const model=m.exports.project(bad,1);
 return model.active.length===0&&model.closed.length===0&&model.counted.length===0&&
  model.rows.every(r=>!r.counted&&r.unresolvedQuantity===5);
})())
test(32,(()=>{
 const partParent={ticker:'PART',stockName:'PART',market:'NSE',currency:'INR',entryDate:'2025-01-01',entryPrice:100,cmp:120,status:'Active',quantity:10,lotId:'P1',source:'manual'};
 const partSale={...partParent,lotId:undefined,parentLotId:'P1',tradeId:'T1',status:'Sold Profit',quantity:4,exitPrice:130,exitDate:'2025-02-01'};
 const voidRow={...partParent,ticker:'VOIDCO',lotId:'V1',status:'VOID',exitPrice:200,quantity:7};
 const c999=sale('SaleValue',999).rows[0];
 const cNeg=sale('SaleValue',-999).rows[0];
 const s999=[{name:'Equity',matrix:[['Symbol','Exchange','Quantity','Buy Price','SaleValue','Realised P&L'],['RELIANCE','NSE',3,83,291,999]]}];
 const sNeg=[{name:'Equity',matrix:[['Symbol','Exchange','Quantity','Buy Price','SaleValue','Realised P&L'],['RELIANCE','NSE',3,83,291,-999]]}];
 const r1=f.parseStatementSheets(s999),p1=f.statementPreview(r1,'zerodha','NSE');
 const r2=f.parseStatementSheets(sNeg),p2=f.statementPreview(r2,'zerodha','NSE');
 let ledger=m.exports.appendStatement(undefined,m.exports.captureStatement('F32-1',s999,r1,'zerodha','NSE','statement',[],p1.admitted));
 ledger=m.exports.appendStatement(ledger,m.exports.captureStatement('F32-2',sNeg,r2,'zerodha','NSE','statement',[],p2.admitted));
 const qSheets=[{name:'Equity',matrix:[['Symbol','Exchange','Quantity','Buy Price','CashOut'],['RELIANCE','NSE',3,83,291]]}];
 const qr=f.parseStatementSheets(qSheets);
 ledger=m.exports.appendStatement(ledger,m.exports.captureStatement('F32-Q',qSheets,qr,'zerodha','NSE','quarantine',qr.errors));
 const stocks=f.findDuplicateImports([partParent,partSale,voidRow],[c999,cNeg]);
 const model=m.exports.project([...(stocks.updatedStored||[partParent,partSale,voidRow]),...stocks.accepted],1,ledger);
 return model.totals.valueInr===720&&model.totals.investedInr===600&&model.active.length===1&&
  model.active[0].quantity===6&&model.closed.length===2&&model.realised===162&&
  model.quarantine.length===1&&model.rows.find(r=>r.stock.ticker==='VOIDCO').counted===false;
})())
test(33,(()=>{
 const valid={version:1,statements:[{id:'S1',broker:'zerodha',venue:'NSE',route:'quarantine',
  payload:JSON.stringify([{sheet:'Equity',header:1,columns:[{raw:'CashOut',key:'cashout',field:null,meaning:'unsupported'}],rows:[{number:2,values:[291],kind:'UNKNOWN',errors:['Unsupported']}]}])}]};
 const badHeader={version:1,statements:[{...valid.statements[0],payload:JSON.stringify([{sheet:'Equity',header:0,columns:[{raw:'CashOut',key:'cashout',field:null,meaning:'unsupported'}],rows:[{number:2,values:[291],kind:'UNKNOWN',errors:[]}]}])}]};
 const badRows={version:1,statements:[{...valid.statements[0],payload:JSON.stringify([{sheet:'Equity',header:1,columns:[{raw:'CashOut',key:'cashout',field:null,meaning:'unsupported'}],rows:[]}])}]};
 const dupRow={version:1,statements:[{...valid.statements[0],payload:JSON.stringify([{sheet:'Equity',header:1,columns:[{raw:'CashOut',key:'cashout',field:null,meaning:'unsupported'}],rows:[{number:2,values:[291],kind:'UNKNOWN',errors:[]},{number:2,values:[292],kind:'UNKNOWN',errors:[]}]}])}]};
 const noMeaning={version:1,statements:[{...valid.statements[0],payload:JSON.stringify([{sheet:'Equity',header:1,columns:[{raw:'CashOut',key:'cashout',field:null}],rows:[{number:2,values:[291],kind:'UNKNOWN',errors:[]}]}])}]};
 const mutated={version:1,statements:[{...valid.statements[0],charges:15}]};
 return m.exports.validLedger(valid)&&!m.exports.validLedger(badHeader)&&!m.exports.validLedger(badRows)&&
  !m.exports.validLedger(dupRow)&&!m.exports.validLedger(noMeaning)&&!m.exports.preservesLedger(valid,mutated);
})())
fs.writeFileSync(dir+'/'+prefix+'.json',JSON.stringify({oracle:o,results},null,2))
console.log('passed',results.filter(v=>v.pass).length,'failed',results.filter(v=>v.pass===false).map(v=>v.id),'pending',results.filter(v=>v.pass===null).length)
if(results.some(v=>v.pass===false))process.exitCode=1
else if(results.some(v=>v.pass===null))process.exitCode=2
