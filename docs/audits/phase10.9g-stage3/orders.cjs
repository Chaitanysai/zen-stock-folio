const f=require('../phase10.9d/fixtures.cjs'),fs=require('fs'),oracle=require('./e01-financial-oracle.json'),save=(k,v)=>fs.writeFileSync(__dirname+'/'+k+'.json',JSON.stringify(v,null,2))
const mod={exports:{}}
new Function('module','require',require('esbuild').buildSync({entryPoints:['src/lib/data/parseSnapshot.ts'],platform:'node',bundle:true,write:false,format:'cjs',alias:{'@':require('path').resolve('src')}}).outputFiles[0].text)(mod,require)
const reload=stocks=>mod.exports.parseSnapshot(JSON.parse(JSON.stringify({stocks,trades:[],alerts:[],watchlist:[]}))).stocks
function parse(sheets){const report=f.parseStatementSheets(sheets,{fileName:'audit.xlsx'});return {blocked:f.hasBlockingErrors(report),rows:f.statementPreview(report,report.broker,'NSE').rows}}
function grow(edit=()=>{}){const ss=structuredClone(f.groww),[t,s]=ss.map(v=>v.matrix);edit(t.at(-1),s.at(-1),t,s,ss);return parse(ss)}
const inputs={C:grow(),I:grow((a,b,t)=>t.pop()),Z:parse(f.zerodha),R:grow((a,b,t,s,h)=>{t.splice(3,367,...t.slice(3,370).reverse());s.splice(1,140,...s.slice(1,141).reverse());h.reverse()}),D:grow((a,b,t,s)=>s.push([...b])),Q:grow((a,b)=>b[2]=139),N:grow(a=>a[3]=''),U:grow((a,b)=>a[4]=a[5]=b[3]=b[4]=''),X:grow((a,b)=>b[1]='INE002A01018'),M:grow((a,b,t,s)=>{t.pop();s.at(-1)[4]=''}),T:grow((a,b,t)=>t.splice(4,0,[...t[3]])),P:grow((a,b)=>{a[7]=b[5]=100;a[8]=b[6]=14400;a[9]=b[7]=-7551.36})}
function state(rows){
 const l=f.reconcileLots(rows),active=l.activeIndexes.map(i=>rows[i]),closed=l.closedIndexes.map(i=>rows[i]),sum=(arr,fn)=>Number(arr.reduce((n,r)=>n+fn(r),0).toFixed(2))
 const cost=sum(active,r=>r.entryPrice*r.quantity),market=sum(active,r=>r.cmp*r.quantity)
 return {units:sum(active,r=>r.quantity),cost,market,unrealised:+(market-cost).toFixed(2),gross:sum(closed,r=>r.statementValue-r.statementCost),proceeds:sum(closed,r=>r.statementValue),sold:sum(closed,r=>r.quantity),unresolved:sum(l.issues.filter(v=>v.kind==='summary-unresolved'),v=>rows[v.index].quantity),issues:l.issues.map(v=>v.kind).sort(),records:rows.length,nine:closed.filter(r=>r.ticker==='HEROMOTORS'&&r.quantity===9).map(r=>[r.statementValue,r.statementCost,!!r.statementControl]),invented:rows.filter(r=>r.statementBasis==='summary-open-unresolved'&&(r.entryDate||r.entryPrice||r.costKnown)).length}
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function run(seq,legacy=false){
 let rows=[],stable=true,added=[],blocked=[]
 for(const k of seq+seq){
 const v=inputs[k];if(v.blocked){blocked.push(k);continue}
 const result=f.findDuplicateImports(rows,v.rows);added.push(result.accepted.length)
 rows=(legacy?rows:result.updatedStored||rows).concat(result.accepted)
 const before=state(rows);rows=reload(rows);stable&&=same(before,state(rows))
 }
 const actual=state(rows),expected=/[CR]/.test(seq)?oracle.complete:oracle.incomplete
 return {seq,actual,added,blocked,stable,replay:added.slice(seq.length).every(n=>!n),match:Object.entries(expected).every(([k,v])=>actual[k]===v)&&!actual.invented&&actual.nine.length===1}
}
const sequences=new Set(['ZIC','ZCI','ZICI','ZCIC','ZCC','ZII','ZIR','ZRI'])
for(let i=0;i<32;i++){let s=i.toString(2).padStart(5,'0').replaceAll('0','I').replaceAll('1','C');sequences.add(s.slice(0,i%6)+'Z'+s.slice(i%6))}
const base=[...sequences].map(s=>run(s)),challenges=[]
for(const [k,name] of Object.entries({D:'Duplicate summary',Q:'Conflicting summary quantity',N:'No acquisition date',U:'Unknown cost',X:'Different ISIN',M:'Incomplete summary',T:'Repeated detail transaction',P:'Different closing mark and value',R:'Reversed sheets and rows'})){
 const single=run('Z'+k),a=run('Z'+k+'C'),b=run('ZC'+k)
 challenges.push({k,name,single,a,b,invariant:same(a.actual,b.actual)})
}
save('e01-independent-verification',{historical:require('../phase10.9g-stage1/e01-import-order-matrix.json').cases.filter(v=>['ZIC','ZCI'].includes(v.seq)),counterfactual:'Only in this control discard updatedStored, simulating prior duplicate handling. No historical source restoration.',control:['ZIC','ZCI'].map(s=>run(s,true)),base,passed:base.filter(r=>r.stable&&r.replay&&r.match).length})
save('e01-adversarial-results',{challenges,identityChecks:'e02-e03-independent-verification.json'})
console.log(base.filter(r=>r.match&&r.replay&&r.stable).length,base.length,challenges.map(v=>[v.k,v.invariant,v.single.actual.units,v.a.actual.units,v.b.actual.units,v.a.actual.issues.slice(0,3)]))
