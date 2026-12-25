const f=require('../phase10.9d/fixtures.cjs'),fs=require('fs'),save=(n,v)=>fs.writeFileSync(__dirname+'/'+n+'.json',JSON.stringify(v,null,2))
function parse(matrix){
 const report=f.parseStatementSheets([{name:'Zerodha',matrix}]),route=f.classifyLayout(matrix[0],1),blocked=f.hasBlockingErrors(report),rows=f.statementPreview(report,'zerodha','NSE').rows
 return {route,blocked,rows,open:f.reconcileLots(rows).activeIndexes.length}
}
const roots=['Sale','Sales','Sold','Sell'],money=roots.flatMap(k=>[k+'Value',k+' Value',k.toUpperCase()+'VALUE',k.toLowerCase()+'_value',k+' Amount',k+' / value',' '+k+'   VaLuE ',k+'(Value)']).concat('Amount Sold'),qty=['Quantity Sold','Sell Quantity','Sold Quantity','Sale Quantity','Quantity Sell']
const template=['Ticker','Stock Name','Entry Price','CMP','Quantity','ISIN'],sample=['RELIANCE','Reliance',83,90,3,'INE002A01018'],cases=[]
function trial(name,h,v,want){
 for(const reverse of [false,true]){
 const m=[h,v].map(r=>reverse?[...r].reverse():r),{rows,route,blocked,open}=parse(m),r=rows[0]
 const pass=want==='ambiguous'?route==='ambiguous'&&!rows.length:want==='reject'?blocked||!rows.length:!blocked&&rows.length===1&&r.quantity===3&&(want==='buy'?open===1:!open&&r.exitPrice===97&&r.statementValue===291&&r.status==='Sold Profit')
 cases.push({name,reverse,headers:m[0],values:m[1],want,route,blocked,open,rows:rows.length,status:r?.status,proceeds:r?.statementValue,pass})
 }}
for(const h of [...money,...qty]){
 trial(h,[...template,h],[...sample,qty.includes(h)?3:291],'ambiguous')
 trial(h,['Symbol',qty.includes(h)?h:'Quantity','Buy Price','Exchange',qty.includes(h)?'SaleValue':h],['RELIANCE',3,83,'NSE',291],'sale')
 trial(h,['Symbol',qty.includes(h)?h:'Quantity','Buy Price','Exchange',qty.includes(h)?'SaleValue':h],['RELIANCE',3,83,'NSE',''],'reject')
}
const paired=[]
for(const q of qty.slice(0,4))for(const h of roots.map(v=>v+' Value'))for(const n of [5,7,9])for(const reverse of [true,false]){
 const {rows,open}=parse([['Symbol','Buy Quantity',q,'Buy Price',h,'Exchange'],['RELIANCE',7,n,83,n*89,'NSE']].map(r=>reverse?r.reverse():r))
 paired.push({q,h,n,reverse,pass:!open&&(n===7?rows.length===1&&rows[0].statementValue===623:!rows.length)})
}
for(const [name,h,v,w='reject'] of [
 ['buy',['Quantity','Buy Price','Direction'],[3,83,'BUY'],'buy'],
 ['dated purchase',['Quantity','Buy Date','Buy Value','Sell Date','SaleValue'],[3,'2025-01-02',249,'',''],'buy'],
 ['zero',['Quantity','Buy Price','SaleValue'],[0,83,291]],['negative',['Quantity','Buy Price','SaleValue'],[-3,83,291]],
 ['no quantity',['Quantity','Buy Price','SaleValue'],['',83,291]],['negative proceeds',['Quantity','Buy Price','SaleValue'],[3,83,-291]],
 ['partial',['Buy Quantity','Quantity Sell','Buy Price','SaleValue'],[4,3,83,291]],['over',['Buy Quantity','Quantity Sell','Buy Price','SaleValue'],[2,3,83,291]],
 ['conflicting gross',['Quantity','Buy Price','Sell Price','SaleValue'],[3,83,98,291]],
 ...['','BUY','HOLD','SELL'].map(d=>['type '+d,['Quantity','Buy Price','SaleValue','Transaction Type'],[3,83,291,d],d==='SELL'?'sale':'reject']),
 ...[291,298].map(v=>['duplicate '+v,['Quantity','Buy Price','SaleValue','SoldValue'],[3,83,291,v]]),
 ['proceeds conflict',['Quantity','Buy Price','SaleValue','Realised P&L'],[3,83,291,999]],
 ['empty quantity leg',['Quantity','Buy Price','Sell Quantity','SaleValue'],[3,83,'',291]],
 ['unsupported compact',['Quantity','Buy Price','SaleProceeds'],[3,83,291]]
])trial(name,['Symbol','Exchange',...h],['RELIANCE','NSE',...v],w)
save('e04-header-adversarial-results',{cases,paired})
const count=a=>[a.filter(r=>r.pass).length,a.length]
save('e04-independent-verification',{all:count(cases),required:count(cases.slice(0,228)),paired:count(paired),exceptions:cases.filter(v=>!v.pass)})
console.log(count(cases),count(paired),cases.filter(r=>!r.pass&&!r.reverse).map(v=>[v.name,v.status,v.proceeds,v.open]))
let seed=93017;const permutations=[]
for(let i=0;i<120;i++){
 const head=[...template,'Trade ID','Execution ID','Order ID','Transaction ID','Broker Ref'],order=head.map((_,i)=>i)
 for(let n=10;n>0;n--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(n+1);[order[j],order[n]]=[order[n],order[j]]}
 const m=[head,...['F1','F2'].map(id=>[...sample,'T1',id,'O1','X1','B1'])].map(row=>order.map(j=>row[j]))
 const {rows,open}=parse(m),csv=f.parseMatrix(m).parsed,ok=rs=>rs.length===2&&rs.every((r,i)=>r.tradeId==='T1'&&r.executionId==='F'+(i+1)&&r.brokerRef==='B1'&&r.transactionId==='X1'&&r.orderId==='O1')
 permutations.push({order,pass:ok(rows)&&ok(csv)&&open===2&&!f.findDuplicateImports(rows,rows).accepted.length})
}
const collisions=[]
for(const h of [['Trade ID','Trade.ID'],['Execution ID','Fill ID'],['Order ID','Order No'],['Transaction ID','Transaction:ID'],['Broker Reference','Broker Ref']]){
 const m=[[...template,...h],[...sample,'AAA','BBB']]
 collisions.push({h,rejected:!parse(m).rows.length&&!f.parseMatrix(m).parsed.length})
}
const row=parse([[...template,'Trade ID'],[...sample,'T7']]).rows[0],identity=[]
for(const [label,a,b] of [['same',row,row],['distinct',{...row,executionId:'a'},{...row,executionId:'b'}],['missing',{...row,tradeId:''},{...row,tradeId:''}],['collision',row,{...row,quantity:7}],['parent',row,{...row,status:'Sold Profit',quantity:1,exitPrice:95,tradeId:'S',parentLotId:'other'}]]){
 const rows=f.findDuplicateImports([],[a,b]).accepted,ledger=f.reconcileLots(rows)
 identity.push({label,stored:rows.length,active:ledger.activeIndexes.length,issues:ledger.issues.map(i=>i.kind),replay:f.findDuplicateImports(rows,[a,b]).accepted.length})
}
const e2=[]
function price(name,want,edit=()=>{}){
 const sheets=structuredClone(f.groww),[t,s]=sheets.map(v=>v.matrix)
 edit(t.at(-1),s.at(-1),t,s)
 const report=f.parseStatementSheets(sheets),rows=f.statementPreview(report,'groww','NSE').rows
 const result=f.hasBlockingErrors(report)?'reject':f.reconcileLots(rows).activeIndexes.length?'confirmed':rows.some(r=>r.statementBasis==='summary-open-unresolved')?'review':'none'
 e2.push({name,want,result,pass:want===result,errors:report.errors.slice(0,1)})
}
price('144 mismatch','reject',r=>r[4]=153.44);price('baseline','confirmed')
for(const n of [-.011,.011,.0111,-.0111,.0093,.015])price('cost '+n,Math.abs(n)<=.011?'confirmed':'reject',r=>r[4]=(21951.36+n)/144)
for(const n of [-.005,.005,-.0051,.0051,.007])price('avg '+n,Math.abs(n)<=.005?'confirmed':'review',(r,s)=>s[3]+=n)
price('fees','reject',r=>r[5]+=7.25);price('no charges','confirmed',(r,s,t)=>t[1].fill(''));price('no unit','confirmed',r=>r[4]='');price('no gross','confirmed',r=>r[5]='');price('zero','review',r=>r[2]=0);price('text','review',r=>r[4]='not money');price('reversed','reject',(r,b,t,s)=>{t.splice(3,367,...t.slice(3,370).reverse());s.splice(1,140,...s.slice(1,141).reverse());r[4]=153.44})
for(const n of [-.01101,.01099,.01101,-.01099,-144])price('additional '+n,Math.abs(n)<=.011?'confirmed':'reject',r=>r[4]=(21951.36+n)/144)
save('e02-e03-independent-verification',{e2,permutations,collisions,identity,seed:93017})
console.log(count(e2),count(permutations),collisions,identity)
