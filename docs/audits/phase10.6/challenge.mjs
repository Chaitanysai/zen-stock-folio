import {reconcileLots as rec,findDuplicateImports as imp,positionView} from '@/lib/portfolio/positions'
import {parseRows} from '@/lib/portfolio/csvImport'
import {parseStatementSheets,statementPreview} from '@/lib/statementImport'
import {portfolioTotals,realisedPnlInr} from '@/lib/portfolio/valuation'
import {mergeBrokerHoldings} from '@/lib/brokers/merge'
import {fnoResult} from '@/data/sampleData'
import {parseSnapshot} from '@/lib/data/parseSnapshot'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const dir='docs/audits/phase10.6/'
const save=(name,x)=>fs.writeFileSync(dir+name+'.json',JSON.stringify(x,null,1))
const read=name=>JSON.parse(fs.readFileSync(dir+name+'.json','utf8'))
const hash=a=>createHash('sha256').update(JSON.stringify(a)).digest('hex')
const seed=1062412
let n=seed
function pick(max){n=(Math.imul(n,1664525)+1013904223)>>>0;return n%max}
const buy=(ticker,q=10,more={})=>({ticker,stockName:ticker,market:'NSE',source:'manual',currency:'INR',entryDate:'2025-03-09',quantity:q,entryPrice:100,cmp:120,status:'Active',...more})
const sell=(b,quantity,tradeId,fields={})=>{
 const row={...b,status:'Sold Profit',exitDate:'2026-01-04',exitPrice:130,quantity}
 delete row.lotId;delete row.tradeId
 if(b.lotId)row.parentLotId=b.lotId
 if(tradeId)row.tradeId=tradeId
 return {...row,...fields}
}
const pair=(s,q)=>{const b=buy(s,10,{lotId:'P-'+s,tradeId:'E-'+s});return [b,sell(b,q,b.tradeId)]}
function result(rows){
 const r=rec(rows),active=r.activeIndexes.map(i=>positionView(rows[i],r.effectiveQuantities.get(i))),sales=r.closedIndexes.map(i=>rows[i])
 const totals=portfolioTotals(active.map(stock=>({stock,cmp:stock.cmp})),null)
 const realised=sales.reduce((s,row)=>s+(realisedPnlInr(row,null)??0),0)
 return {active:active.map(x=>[x.ticker,x.quantity]),sales:sales.map(x=>[x.ticker,x.quantity]),issues:r.issues,allocations:[...r.allocations],totals,realised,combined:realised+totals.pricePnlInr}
}
function statement(sym='RELIANCE',isin='INE002A01018'){
 const matrix=[['Zerodha Console'],['Symbol','ISIN','Qty','Buy average','Sell average','Exchange','CMP'],['RELIANCE','INE002A01018',10,100,'','NSE',120],[sym,isin,4,100,130,'NSE',120]]
 const parsed=parseStatementSheets([{name:'Tradebook',matrix}],{fileName:'Zerodha.xlsx'})
 const preview=statementPreview(parsed,'zerodha')
 return {matrix,preview,observed:result(preview.rows)}
}
const exact=statement(),twin=[buy('TWIN',10,{lotId:'L-A'}),buy('TWIN',10,{lotId:'L-B'}),sell(buy('TWIN'),10)]
const [j,js]=pair('JPL',4),[m,ms]=pair('DANGLING',4),[v,vs]=pair('REVISION',7)
const orphan=[m,{...ms,parentLotId:'gone'}], revisions=[v,vs,{...vs,quantity:5}]
const history=read('../phase10.5/browser-ledger')
const manual=[0,8,10,11,12,13].map(i=>{
 const row=history[i],q=i===0?row.quantity-history[1].quantity:row.quantity
 const mark=row.broker?.priceKnown===false?null:row.cmp
 const cost=row.broker?.costKnown===false||row.costKnown===false||!mark?null:q*row.entryPrice
 return {i,ticker:row.ticker,q,mark,cost,value:mark?q*mark:null,pnl:cost===null?null:q*mark-cost}
})
const exits=[1,3,5,7,15,18].map(i=>({i,ticker:history[i].ticker,pnl:history[i].quantity*(history[i].exitPrice-history[i].entryPrice)}))
const sum=(arr,k)=>arr.reduce((s,x)=>s+(x[k]??0),0)
const independent={manual,exits,value:sum(manual,'value'),pricedCapital:sum(manual,'cost'),unrealised:sum(manual,'pnl'),realised:sum(exits,'pnl'),combined:sum(manual,'pnl')+sum(exits,'pnl'),removed:history[14].quantity*history[14].cmp}
const sync=(prior,cost)=>mergeBrokerHoldings(prior,'zerodha','acct-z106',[{instrumentId:'basis-106',ticker:'KEPT',exchange:'NSE',currency:'INR',quantity:9,averagePrice:cost,costKnown:cost!==null,lastPrice:100,acquiredOn:'2025-02-03',asOf:'2026-01-01T07:00:00Z'}],'2026-01-01T07:00:00Z').stocks
const kept=sync(sync([],72),null)
const invalid={'Exit Price':'','Exit Date':'','Stock Name':'Test',Ticker:'BADSTATE','Entry Price':'100',Quantity:'10',CMP:'120',Status:'VOID'}
const manualRows=[{...invalid,Ticker:'NODATE',Status:'Active'},{...invalid,Ticker:'NODATE',Status:'Sold Profit','Exit Price':'130','Exit Date':'2026-01-04'},invalid]
const generic=parseRows(manualRows)
if(generic.parsed.length!==3)throw Error(JSON.stringify(generic.errors))
const custom=[j,js,...exact.preview.rows,...twin,...orphan,...revisions,...pair('OVER',13),buy('BASIS',3,{costKnown:false,entryPrice:0}),buy('UNPRICED',2,{cmp:0}),buy('USDONE',2,{market:'US',currency:'USD'}),sell(buy('LOSS'),2,'loss',{status:'Sold Loss',exitPrice:80}),buy('HERO',5),buy('HERO',5),...pair('FULL',10),...kept]
save('custom',custom)
save('template',manualRows)
const cases=[],fixtures={},failures=[],conservation=[]
function exercise(name,rows,expected){
 fixtures[hash(rows)]=rows
 const variants=[rows,[...rows].reverse(),[...rows]]
 for(let i=rows.length-1;i>0;i--){const j=pick(i+1);[variants[2][i],variants[2][j]]=[variants[2][j],variants[2][i]]}
 let first
 for(const [order,x] of variants.entries()){
 const id=cases.length,errors=[],limits=[],original=hash(x)
 try{
 const r=rec(x),alloc=x.map(()=>0),used=x.map(()=>0)
 for(const [i,k] of r.allocations){used[i]+=x[i].quantity;alloc[k]+=x[i].quantity
 if(!r.closedIndexes.includes(i)||x[k].status!=='Active')limits.push('invalid edge')}
 for(let i=0;i<x.length;i++){
 if(used[i]>x[i].quantity||alloc[i]>x[i].quantity)limits.push('capacity '+i)
 if(r.issues.some(y=>y.kind==='superseded'&&y.index===i)&&alloc[i]!==x[i].quantity)limits.push('closure without allocation')
 if(r.activeIndexes.includes(i)&&alloc[i]+(r.effectiveQuantities.get(i)??x[i].quantity)!==x[i].quantity)limits.push('balance '+i)
 }
 const observed={open:r.activeIndexes.map(i=>r.effectiveQuantities.get(i)??x[i].quantity).sort((a,b)=>a-b),sales:r.closedIndexes.length,allocated:used.reduce((a,b)=>a+b,0),issues:r.issues.map(y=>y.kind).sort(),realised:result(x).realised}
 const fingerprint=JSON.stringify(observed)
 if(first&&first!==fingerprint)errors.push('order dependence')
 first??=fingerprint
 if(hash(x)!==original||hash(result(x))!==hash(result(x)))errors.push('mutation or repeat drift')
 if(imp(x,x).accepted.length)errors.push('replay added rows')
 const initial=imp([],x.slice(0,1)).accepted,added=imp(initial,x).accepted
 if(hash(result([...initial,...added]))!==hash(result(x))&&!r.issues.some(i=>i.kind==='duplicate'))errors.push('incremental import differs')
 for(const [key,value] of Object.entries(expected))if(JSON.stringify(observed[key])!==JSON.stringify(value))errors.push(key+' expected '+JSON.stringify(value))
 cases.push({id,name,order,sha256:original,fixture:hash(rows),indices:x.map(r=>rows.indexOf(r)),observed,errors,limits})
 if(limits.length)conservation.push({id,limits})
 if(errors.length||limits.length)failures.push({id,name,errors,limits,observed})
 }catch(e){cases.push({id,name,order,fixture:hash(rows),error:e.message});failures.push({id,name,error:e.message})}
 }
}
for(let t=0;t<14;t++){
 const q=12+pick(78),z=1+pick(4),symbol='AUD'+t
 const provider=t%2?'zerodha':'groww'
 const broker={connectionId:'C'+pick(700),instrumentId:'I'+t,provider,key:'key'+t}
 const a=buy(symbol,q,{source:provider,broker,lotId:'A'+t,entryDate:t%3?'2025-02-'+String(1+pick(26)).padStart(2,'0'):'',entryPrice:50+pick(40)})
 const b={...a,lotId:'B'+t},s=sell(a,z,'fill'+t),second=sell(a,z,'next'+t),free=sell({...a,lotId:undefined},q,'free'+t)
 exercise('partial',[a,s],{open:[q-z],allocated:z})
 exercise('multiple distinct fills',[a,s,second],{open:[q-z*2],sales:2,allocated:z*2})
 exercise('complete',[a,{...s,quantity:q}],{open:[],allocated:q,issues:['superseded']})
 exercise('excess',[a,{...s,quantity:q+1}],{open:[],allocated:0,issues:['over-closed']})
 exercise('two candidates',[a,b,free],{open:[],allocated:0,issues:['ambiguous-overlap','ambiguous-overlap']})
 exercise('competing sales',[a,b,free,{...free,tradeId:'other-free-'+t}],{open:[],allocated:0,sales:2})
 exercise('different reliable parents',[a,b,s,sell(b,z+1,'b')],{open:[q-z-1,q-z],allocated:2*z+1})
 exercise('undated opens',[a,b].map(r=>({...r,entryDate:''})),{open:[q,q]})
 exercise('multiple undated sales',[a,b,free,{...free,quantity:z,tradeId:'q'}].map(r=>({...r,entryDate:''})),{open:[],allocated:0})
 exercise('execution replay',[a,s,{...s}],{open:[q-z],sales:1,allocated:z})
 exercise('revision',[a,s,{...s,quantity:z+1}],{open:[],sales:0,allocated:0})
 exercise('conflicting correction',[a,s,{...s,exitPrice:180}],{open:[],sales:0})
 exercise('distinct buys',[{...a,tradeId:'e1'},{...a,tradeId:'e2'}],{open:[q,q]})
 for(const [field,value,kind] of [['connectionId','other','cross-account-parent'],['provider',provider==='groww'?'zerodha':'groww','cross-broker-parent'],['instrumentId','other','invalid-parent']]){
 exercise(field,[a,{...s,broker:{...broker,[field]:value}}],{open:[q],allocated:0,issues:[kind]})
 exercise(field+' unlinked',[a,{...free,broker:{...broker,[field]:value}}],{open:[q],allocated:0})
 }
 exercise('dangling',[a,{...s,parentLotId:'missing'}],{open:[],sales:0})
 exercise('invalid parent',[a,{...s,parentLotId:' '}],{open:[],sales:0})
 exercise('conflicting parent',[a,{...a,quantity:q+1},s],{open:[],sales:0})
 exercise('different order IDs undated',[a,b].map((r,i)=>({...r,entryDate:'',orderId:'o'+i,lotId:undefined})),{open:[q,q]})
}
exercise('original undated',exact.preview.rows,{open:[],sales:1,allocated:0})
exercise('original twins',twin,{open:[],sales:1,allocated:0})
exercise('original revisions',revisions,{open:[],sales:0})
exercise('original missing parent',orphan,{open:[],sales:0})
exercise('invalid direction from template',generic.parsed.slice(2),{open:[],sales:0})
exercise('undated template pair',generic.parsed.slice(0,2),{open:[],allocated:0})
const malformed=parseSnapshot({stocks:[j,{...js,status:'VOID'}],trades:[],alerts:[],watchlist:[]})
exercise('invalid stored direction',malformed.stocks,{allocated:0,sales:0,realised:0})
const fno=[]
for(const side of ['short','long',undefined]){
 const trade={symbol:'FUT106',side,status:'Closed',settlementKind:'trade',instrumentType:'FUT',lots:3,lotSize:9,entryPrice:95,exitPrice:83,chargesInr:17}
 const got=fnoResult(trade),expect=side==='short'?324:side==='long'?-324:null
 fno.push({trade,sha256:hash(trade),got,expect})
 if(expect===null?(Number.isFinite(got.gross)||Number.isFinite(got.net)):(got.gross!==expect||got.net!==expect-17))failures.push({name:'derivative '+side})
}
save('fixtures',fixtures)
save('independent-property-tests',{seed,generator:'LCG 1664525 1013904223 mod 2^32',runs:cases.length,scenarios:cases.length/3,derivatives:fno,failures,cases})
save('quantity-conservation',{runs:cases.length,capacityAndSupersessionFailures:conservation,invalidEvidence:failures.filter(x=>x.errors?.some(y=>y.includes('allocated'))),note:'Numeric edge capacities are necessary but cannot establish whether an edge represents a genuine sale.'})
save('financial-verification',{independent,supplied:result(history),exact,missingIsin:statement('RELIANCE',''),conflictingSymbol:statement('INFY'),twin:result(twin),orphan:result(orphan),revisions:result(revisions),generic,malformed,kept,fno,custom:result(custom),original:result(history.slice(0,19))})
console.log(cases.length,failures.length,conservation.length,independent.value,result(custom).totals)

