import {reconcileLots as rec,findDuplicateImports as replay,positionView,exclusionReasons} from "@/lib/portfolio/positions";
import {mergeBrokerHoldings} from "@/lib/brokers/merge";
import {portfolioTotals} from "@/lib/portfolio/valuation";
import {buildHistory} from "@/components/history/positionHistory";
import {rowRef} from "@/lib/portfolio/rowRef";
import {unrealisedByHolding,realisedByPeriod} from "@/lib/portfolio/pnlCharts";
import {fnoResult} from "@/data/sampleData";
import {writeFileSync} from "node:fs";
import {parseStatementSheets,statementPreview} from "@/lib/statementImport";
const write=(name,x)=>writeFileSync("docs/audits/phase10.5/"+(process.env.ZF_BEFORE?"before-":"")+name+".json",JSON.stringify(x,null,2));
const buy=(ticker,extra={})=>({ticker,stockName:ticker,entryDate:"2026-01-06",entryPrice:100,quantity:10,status:"Active",market:"NSE",currency:"INR",source:"manual",cmp:120,...extra});
const sale=(b,q,id=b.tradeId)=>{const {lotId,tradeId,...rest}=b;return {...rest,...(lotId?{parentLotId:lotId}:{}),...(id?{tradeId:id}:{}),quantity:q,status:"Sold Profit",exitDate:"2026-02-15",exitPrice:130}};
const pair=(t,q)=>{const b=buy(t,{lotId:t,tradeId:t});return [b,sale(b,q)]};
const sync=(s=[],change={},id='one')=>mergeBrokerHoldings(s,"zerodha",id,[{instrumentId:"ICOST",ticker:"COST",exchange:"NSE",currency:"INR",quantity:10,averagePrice:100,lastPrice:120,acquiredOn:"2026-01-06",asOf:"2026-02-20T05:00:00Z",...change}],"2026-02-20T05:00:00Z").stocks;
const unknown={averagePrice:null,costKnown:false},known=sync(),retained=sync(sync(known,unknown),unknown),stale=sync([],{lastPrice:undefined}),withMark=sync(stale,{lastPrice:125});
const brief=s=>s.map(x=>[x.ticker,x.entryPrice,x.costKnown,x.cmp,x.broker.priceKnown,x.broker.connectionId]);
const costs={known:brief(known),twiceUnknown:brief(retained),corrected:brief(sync(retained,{averagePrice:91})),unknownThenVerified:brief(sync(sync([],unknown))),zeroRetained:brief(sync(sync([],{averagePrice:0,costKnown:true}),unknown)),changedQty:brief(sync(known,{...unknown,quantity:12})),changedDate:brief(sync(known,{...unknown,acquiredOn:"2026-02-01"})),otherAccount:brief(sync(known,unknown,"two")),refreshed:brief(withMark)};
const review=buy("REVIEW"),hero=buy("HEROMOTORS"),open=pair("JPL",4)[0];
const brokerRow=(s,t)=>({...s,ticker:t,stockName:t,broker:{...s.broker,instrumentId:t,key:"zerodha:one:"+t}});
const rows=[...pair("JPL",4),...pair("FULL",10),...pair("OVER",12),review,sale(review,4),hero,{...hero},brokerRow({...stale[0],cmp:155},"STALE"),brokerRow(sync([],unknown)[0],"BASIS"),retained[0],brokerRow(withMark[0],"UPDATED")];
const evaluate=rows=>{
 const before=JSON.stringify(rows),r=rec(rows),active=r.activeIndexes.map(i=>positionView(rows[i],r.effectiveQuantities.get(i))),closed=r.closedIndexes.map(i=>rows[i]),ex=new Map(r.issues.filter(i=>exclusionReasons[i.kind]).map(i=>[rowRef(rows,i.index),exclusionReasons[i.kind]]));
 const imp=replay(rows,rows);
 return {active:active.map(x=>[x.ticker,x.quantity]),closed:closed.map(x=>[x.ticker,x.quantity]),issues:r.issues,unchanged:before===JSON.stringify(rows),repeat:[imp.accepted.length,imp.skipped,imp.conflicts.length],totals:portfolioTotals(active.map(stock=>({stock,cmp:stock.cmp})),null),unrealised:unrealisedByHolding(active,null),realised:realisedByPeriod(closed,null)};
};
const fill=buy("FILL",{tradeId:"A"}),a=buy("BROKER",{broker:known[0].broker,lotId:"B"}),other={...a,broker:{...a.broker,connectionId:"two"}};
const undated=buy("UNDATED",{entryDate:""}),distinct={...fill,tradeId:"B"};
const cases={};
for(const q of [4,10,12])for(const reversed of [false,true]){let r=pair("JPL",q);cases[q+(reversed?"saleFirst":"openFirst")]=evaluate(reversed?r.reverse():r)}
for(const [k,s] of Object.entries({twoFills:[fill,distinct],duplicate:[fill,fill],conflict:[fill,{...fill,entryPrice:104}],differentAccount:[a,sale(other,10)],differentBroker:[a,sale({...a,broker:{...a.broker,provider:"groww"}},10)],cumulative:[open,sale(open,7,"s1"),sale(open,5,"s2")],replaySlice:[open,sale(open,4),sale(open,4)],unlinked:[review,sale(review,4)],undated:[undated,sale(undated,4)],alias:[hero,{...hero,ticker:" heromotors.NS "}],sameBuyIdMultipleSales:[open,sale(open,7),sale(open,5)],twoLotIds:[buy("LOT",{lotId:"a"}),buy("LOT",{lotId:"b"}),sale(buy("LOT"),10)],missingParent:[open,{...sale(open,4),parentLotId:"other"}]}))cases[k]=evaluate(s);
const report=parseStatementSheets([{name:'Tradebook',matrix:[['Zerodha Console'],['Symbol','ISIN','Qty','Buy average','Sell average','Exchange','CMP'],['RELIANCE','INE002A01018',10,100,'','NSE',120],['RELIANCE','INE002A01018',4,100,130,'NSE',120]]}],{fileName:'Zerodha.xlsx'});
const preview=statementPreview(report,'zerodha');
const fno=['short','long',undefined].map(side=>fnoResult({side,status:"Closed",settlementKind:"trade",instrumentType:"FUT",lots:1,lotSize:50,entryPrice:100,exitPrice:110,chargesInr:15}));
rows.push(...preview.rows,buy("TWIN",{lotId:"a"}),buy("TWIN",{lotId:"b"}),sale(buy("TWIN"),10));
const ledger=rec(rows),history=buildHistory(rows,null,new Map(ledger.issues.map(i=>[rowRef(rows,i.index),exclusionReasons[i.kind]])),ledger.effectiveQuantities);
write('ledger',rows);write("financial-verification",{synthetic:true,cases,costs,fno,preview,previewResult:evaluate(preview.rows),main:evaluate(rows),history});

if(!process.env.ZF_BEFORE){
 const missing=buy("DANGLING",{lotId:"L1",tradeId:"D"});
 const conflicting=buy("REVISION",{lotId:"L2",tradeId:"R"});
 const extended=[...rows,missing,{...sale(missing,4),parentLotId:"other"},conflicting,sale(conflicting,7),sale(conflicting,5)];
 write("browser-ledger",extended);
 write("financial-regression",{cases,main:evaluate(rows),extended:evaluate(extended),costs,fno,previewResult:evaluate(preview.rows)});
 const A=buy("LOT",{lotId:"a"}),B=buy("LOT",{lotId:"b"}),unlinked=buy("LOT");
 const fixtures={
   twin:[A,B,sale(unlinked,10)],twoSales:[A,B,sale(unlinked,10,"s1"),sale(unlinked,10,"s2")],
   separate:[A,B,sale(A,10,"s1"),sale(B,4,"s2")],multiple:[A,B,sale(A,4,"s1"),sale(A,3,"s2")],
   cumulative:[A,sale(A,7,"s1"),sale(A,5,"s2")],duplicate:[A,sale(A,4,"s1"),sale(A,4,"s1")],
   conflict:[A,sale(A,7,"s1"),sale(A,5,"s1")],unlinkedPartial:[A,sale(unlinked,4)],
   reliance:preview.rows,missing:extended.slice(19,21),full:pair("FULL",10),partial:pair("JPL",4),
   mixed:[A,sale(A,4,"s1"),sale(unlinked,6)],undatedLinked:[A,sale(A,4)].map(x=>({...x,entryDate:""})),
   twoLinkedFull:[A,B,sale(A,10,"s1"),sale(B,10,"s2")],
 };
 const permutations=xs=>xs.length?xs.flatMap((x,i)=>permutations(xs.filter((_,j)=>j!==i)).map(p=>[x,...p])):[[]];
 const proofs={};
 for(const [name,fixture] of Object.entries(fixtures)){
   const outcomes=new Set(),perms=permutations(fixture);
   for(const order of perms){
     const before=JSON.stringify(order),r=rec(order),closed=order.map(()=>0),used=order.map(()=>0);
     for(const [i,j] of r.allocations){
       if(!r.closedIndexes.includes(i)||order[j].status!=="Active")throw Error(name+" invalid assignment");
       used[i]+=order[i].quantity;closed[j]+=order[i].quantity;
     }
     for(let i=0;i<order.length;i++){
       if(used[i]>order[i].quantity||closed[i]>order[i].quantity)throw Error(name+" exceeds capacity");
       if(r.activeIndexes.includes(i)&&(r.effectiveQuantities.get(i)??order[i].quantity)+closed[i]!==order[i].quantity)throw Error(name+" remainder");
       if(r.issues.some(x=>x.index===i&&x.kind==="superseded")&&closed[i]!==order[i].quantity)throw Error(name+" unproved closure");
     }
     const project=result=>JSON.stringify({active:result.activeIndexes.map(i=>[order[i].lotId,result.effectiveQuantities.get(i)??order[i].quantity]).sort(),issues:result.issues.map(x=>x.kind).sort(),closed:result.closedIndexes.map(i=>order[i].quantity).sort(),allocations:[...result.allocations].map(([i,j])=>[order[i].tradeId,order[j].lotId,order[i].quantity]).sort()});
     outcomes.add(project(r));
     if(project(r)!==project(rec(order))||JSON.stringify(order)!==before||replay(order,order).skipped!==order.length)throw Error(name+" replay or mutation");
   }
   if(outcomes.size!==1)throw Error(name+" order");
   proofs[name]={fixture,permutations:perms.length,outcome:JSON.parse([...outcomes][0])};
 }
 write("quantity-conservation",{checks:"Every permutation: per-sale and per-lot capacity, active remainder, proof for supersession, stable allocation, replay and immutability",permutations:Object.values(proofs).reduce((n,x)=>n+x.permutations,0),proofs});
}
