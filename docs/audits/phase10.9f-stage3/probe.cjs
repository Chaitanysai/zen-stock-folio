const f=require('../phase10.9d/fixtures.cjs'),x=require('xlsx'),fs=require('fs'),path=require('path');
const save=(n,v)=>fs.writeFileSync(path.join(__dirname,n+'.json'),JSON.stringify(v,null,2));
function source(){
 const wb=x.read(fs.readFileSync(process.env.GROWW_BOOK),{type:'buffer',sheetRows:5002,cellHTML:false});
 return wb.SheetNames.map(name=>({name,matrix:x.utils.sheet_to_json(wb.Sheets[name],{header:1,blankrows:true,defval:'',raw:true})}));
}
const book=source(),e1=[],e2=[],samples={};
function preview(s){
 const report=f.parseStatementSheets(s,{fileName:'independent.xlsx'});
 const rows=f.statementPreview(report,report.broker,'NSE').rows;
 return {report,rows}
}
function stats(rows){
 const state=f.reconcileLots(rows),active=state.activeIndexes.map(i=>rows[i]),review=rows.filter(r=>r.statementBasis==='summary-open-unresolved');
 return {rows:rows.length,active:active.length,closed:state.closedIndexes.length,confirmed:active.reduce((a,r)=>a+r.quantity,0),basis:active.reduce((a,r)=>a+r.quantity*r.entryPrice,0),review:review.map(r=>({qty:r.quantity,reportedCost:r.statementCost,value:r.statementValue,source:r.statementSection,row:r.statementRow,costKnown:r.costKnown,hasDate:!!r.entryDate,hasFill:!!(r.tradeId||r.executionId),price:r.entryPrice,warning:!!r.reconciliationReason}))}
}
const reverse=(g,s)=>{g.splice(27,367,...g.slice(27,394).reverse());s.splice(3,140,...s.slice(3,143).reverse())};
function probe(dest,name,expect,edit=()=>{}){
 const sheets=structuredClone(book),g=sheets.find(s=>/trade level/i.test(s.name)).matrix,s=sheets.find(s=>/scrip level/i.test(s.name)).matrix;
 if(g[398][2]!==144||s[148][2]!==144)throw Error('source address mismatch');
 edit(g[398],s[148],g,s,sheets);
 const {report,rows}=preview(sheets);samples[name]=rows;
 const a=stats(rows),blocked=f.hasBlockingErrors(report);
 const verdict=expect==='confirmed'?a.confirmed===144&&!a.review.length&&!blocked:expect==='review'?a.review.length===1&&a.confirmed===0&&!blocked:expect==='reject'?blocked&&!a.confirmed:!a.confirmed;
 dest.push({name,expect,verdict,blocked,errors:report.errors.length,grossMismatch:report.errors.some(e=>e.includes('gross buy')),fees:report.charges,gross:report.grossRealizedPnl,net:report.netRealizedPnl,replay:f.findDuplicateImports(rows,rows).accepted.length,...a})
}
probe(e1,'paired','confirmed');
probe(e1,'absent','review',r=>r.fill(''));
probe(e1,'quantity disagreement','review',(r,c)=>c[2]=157);
probe(e1,'same snapshot twice','review',(r,c,g,s)=>s.splice(149,0,c.slice()));
probe(e1,'no purchase date','review',r=>r[3]='');
probe(e1,'no acquisition amounts','review',(r,c)=>{r[4]=r[5]=c[3]=c[4]=''});
probe(e1,'invalid detail','review',r=>r[4]='invalid');
probe(e1,'reverse sales','confirmed',(r,c,g,s)=>reverse(g,s));
probe(e1,'unknown listing summary','review',(r,c)=>{r.fill('');c[0]='Unlisted Example';c[1]='INE000X00018'});
probe(e1,'different market totals','review',(r,c)=>c[6]+=82);
probe(e1,'two snapshots disagree','unconfirmed',(r,c,g,s)=>{const next=c.slice();next[2]=157;s.splice(149,0,next)});
const joins=[];
for(const sequence of [['absent','absent'],['absent','paired'],['paired','absent'],['absent','quantity disagreement']]){
 let held=[];for(const k of sequence)held.push(...f.findDuplicateImports(held,samples[k]).accepted);
 joins.push({sequence,...stats(held)})
}
save('e01-opening-position-verification',{source:'Original XLSX, in-memory changes at Trade Level 399 and Scrip Level 149. No account fields output.',e1,joins});
probe(e2,'original 153.44 x 144 minus 21951.36 = 144','reject',r=>r[4]=153.44);
probe(e2,'exact 152.44 x 144','confirmed');
for(const residual of [-.011,.011,.0111,-.0111,.0093,.015])probe(e2,'gross delta '+residual,Math.abs(residual)<=.011?'confirmed':'reject',r=>r[4]=(21951.36+residual)/144);
for(const delta of [-.005,.005,-.0051,.0051,.007])probe(e2,'average delta '+delta,Math.abs(delta)<=.005?'confirmed':'review',(r,c)=>c[3]+=delta);
probe(e2,'gross replaced by cost plus 7.25 fee','reject',r=>r[5]+=7.25);
probe(e2,'no charges metadata','confirmed',(r,c,g)=>g[22].fill(''));
probe(e2,'unit absent, gross and quantity known','confirmed',r=>r[4]='');
probe(e2,'total absent, unit and quantity known','confirmed',r=>r[5]='');
probe(e2,'zero units','review',r=>r[2]=0);
probe(e2,'nonnumeric unit','review',r=>r[4]='not money');
probe(e2,'order reversed and material price mismatch','reject',(r,c,g,s)=>{reverse(g,s);r[4]=153.44});
save('e02-price-consistency-verification',{e2});
const stem=['Ticker','Stock Name','Entry Price','CMP','Quantity','ISIN'],base=['RELIANCE','Reliance',100,105,2,'INE002A01018'];
const id=[],sales=[];
function parse(mat){
 const result=f.parseMatrix(mat),{report,rows}=preview([{name:'Zerodha',matrix:mat}]);
 return {route:f.classifyLayout(mat[0],1),csv:result.parsed.length,errors:result.errors.length,statementErrors:report.errors.length,status:rows.map(r=>r.status),ids:rows.map(r=>[r.tradeId,r.executionId,r.orderId,r.transactionId,r.brokerRef]),csvIds:result.parsed.map(r=>[r.tradeId,r.executionId,r.orderId,r.transactionId,r.brokerRef]),replay:f.findDuplicateImports(rows,rows).accepted.length,newRecords:f.findDuplicateImports([],rows).accepted.length,open:f.reconcileLots(rows).activeIndexes.length}
}
for(const pair of [['Trade ID','Trade.ID'],['Trade ID',' tRaDe / Id '],['Execution ID','Fill-ID'],['Order ID','ORDER_no'],['Transaction ID','transaction:id'],['Broker Reference','Broker.Ref'],['Note','NOTES'],['Trade ID','Execution ID']]){
 for(const rev of [false,true]){
 const mat=[[...stem,...pair],[...base,'10','11']].map(r=>rev?r.reverse():r);
 id.push({pair,rev,expect:['Note','Execution ID'].includes(pair[1])||pair[0]==='Note'?'accept':'reject',...parse(mat)})
 }}
const head=[...stem,'Trade ID','Execution ID','Order ID','Transaction ID','Broker Ref'];
for(const ex of [['F11','F12'],['F11','F11'],['','']]){
 const mat=[head,...ex.map(code=>[...base,'T17',code,'O3','X17','R22'])];
 id.push({ex,...parse(mat)})
}
let seed=93017,failures=0;
for(let i=0;i<120;i++){
 const idx=head.map((_,j)=>j);
 for(let k=idx.length-1;k;k--){seed=(1664525*seed+1013904223)>>>0;const j=seed%(k+1);[idx[j],idx[k]]=[idx[k],idx[j]]}
 const mat=[head,...['F1','F2'].map(code=>[...base,'T1',code,'O1','X1','B1'])].map(r=>idx.map(j=>r[j]));
 const p=parse(mat);
 if(p.open!==2||p.replay||p.newRecords!==2||JSON.stringify(p.ids)!==JSON.stringify(p.csvIds)||p.ids[0]?.[1]!=='F1')failures++
}
save('e03-identity-collision-verification',{id,shuffles:120,failures});
for(const q of ['Sell Quantity','Sold Quantity','Sale Quantity','Quantity Sold'])for(const v of ['Sell Value','Sold Value','Sale Value','Sales Value'])for(const rev of [false,true])for(const n of [5,7,9]){
 const mat=[['Symbol','Buy Quantity',q,'Buy Price',v,'Exchange'],['RELIANCE',7,n,83,n*89,'NSE']].map(r=>rev?r.reverse():r);
 const p=parse(mat);sales.push({q,v,rev,n,pass:n===7?p.status.length===1&&p.status[0]==='Sold Profit':!p.status.length,...p})
}
const extra=[];
for(const [k,v] of [[['Sell Value','Sale Value'],[190,200]],[['Side','Sold Value'],['Buy',184]],[['Direction','Sale Value'],['',190]],[['Sale Amount'],[190]],[['Sale Proceeds'],[190]],[['Sale Value'],[0]],[['Sale Value'],[190]],[['Sales Value'],[190]],[['Sell Value'],[190]],[['SaleValue'],[190]],[['Sell Quantity','Sale Quantity','Sell Value'],[2,3,190]]]){
 extra.push({k,v,statement:parse([['Symbol','Quantity','Buy Price','Exchange',...k],['RELIANCE',2,83,'NSE',...v]]),template:parse([[...stem,...k],[...base,...v]])})
}
const template=f.SAMPLE_CSV.trim().split(/\r?\n/).map(r=>r.split(','));
save('e04-sale-alias-verification',{sales,extra,template:parse(template),unrelated:parse([['Colour','Size'],['Blue',7]])});
save('adversarial-property-tests',{seed:93017,identityPermutations:120,failures,saleMatrix:sales.length,saleFailures:sales.filter(x=>!x.pass).length});
console.log('Probes complete',e1.filter(v=>!v.verdict).map(v=>v.name),e2.filter(v=>!v.verdict).map(v=>v.name),failures);

