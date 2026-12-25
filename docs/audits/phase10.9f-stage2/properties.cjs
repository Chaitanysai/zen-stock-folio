const f=require('../phase10.9d/fixtures.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const write=(name,value)=>fs.writeFileSync(path.join(__dirname,name+'.json'),JSON.stringify(value,null,2));
const seed=1092026;
let state=seed;
const rand=max=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%max};
const shuffle=a=>{const rows=a.slice();for(let i=rows.length-1;i>0;i--){const j=rand(i+1);[rows[i],rows[j]]=[rows[j],rows[i]]}return rows};
const scenarios={partial:0,full:0,over:0,conflicting:0};
let permutations=0;
const row={source:"groww",status:"Active",ticker:"SYNTH",entryPrice:120,quantity:30,entryDate:"2026-01-01",cmp:132,market:"NSE",orderId:"o",tradeId:"a",lotId:"lot"};
for(let trial=0;trial<400;trial++){
 const q=rand(90)+5;
 const opening={...row,quantity:q};
 const other={...row,tradeId:"b",lotId:"separate"};
 const kind=Object.keys(scenarios)[trial%4];
 const sold=kind==="partial"?2+rand(q-2):kind==="over"?q+1:q;
 const sale={...row,lotId:undefined,status:"Sold Profit",exitPrice:140,exitDate:"2026-01-02",parentLotId:"lot",tradeId:"c",quantity:1};
 const records=kind==="conflicting"?[opening,other,{...opening,entryPrice:121}]:[opening,other,sale,{...sale,tradeId:"d",quantity:sold-1}];
 for(const seq of [records,records.slice().reverse(),shuffle(records),shuffle(records.concat(records))]){
  const split=rand(seq.length+1);
  const first=f.findDuplicateImports([],seq.slice(0,split)).accepted;
  const all=first.concat(f.findDuplicateImports(first,seq.slice(split)).accepted);
  assert.equal(all.length,records.length);
  assert.equal(f.findDuplicateImports(all,seq).accepted.length,0);
  const result=f.reconcileLots(all);
  const left=result.activeIndexes.reduce((a,i)=>a+f.effectiveQuantity(result,i,all[i]),0);
  assert.equal(left,other.quantity+(kind==="partial"?q-sold:0));
  assert.equal(new Set(result.allocations.keys()).size,result.allocations.size);
  for(const i of new Set(result.allocations.values())){
   const used=[...result.allocations].filter(([,target])=>target===i).reduce((a,[j])=>a+all[j].quantity,0);
   assert.ok(used<=all[i].quantity);
   assert.equal(used+(result.activeIndexes.includes(i)?f.effectiveQuantity(result,i,all[i]):0),all[i].quantity);
  }
  if(kind==="conflicting")assert.equal(result.issues.filter(r=>r.kind==="conflicting-revision").length,2);
  if(kind==="over")assert.equal(result.issues.filter(r=>r.kind==="over-closed").length,1);
  permutations++;
 }
 scenarios[kind]++;
}
const fixtureRuns={};
for(const broker of ["groww","zerodha"]){
 const report=f.parseStatementSheets(f[broker]);
 const rows=f.statementPreview(report,broker,"NSE").rows;
 let runs=0;
 for(let i=0;i<30;i++){
  const source=shuffle(rows);
  const all=f.findDuplicateImports([],source.concat(shuffle(source))).accepted;
  const state=f.reconcileLots(all);
  assert.equal(all.length,rows.length);
  assert.equal(state.activeIndexes.reduce((a,j)=>a+all[j].quantity,0),broker==="groww"?144:202);
  assert.equal(+state.closedIndexes.reduce((a,j)=>a+f.realisedPnlInr(all[j],null),0).toFixed(2),broker==="groww"?17546.97:-19168.13);
  runs++;
 }
 fixtureRuns[broker]=runs;
}
const result={method:"Engineering assertions via properties.cjs, seeded Fisher-Yates permutations and staged imports in memory",seed,scenarios,permutations,fixtureRuns,failures:0};
write("property-test-results",result);
write("quantity-conservation",{...result,checks:["Allocation per sale by map key","Assigned units never exceed opening","Linked sold + effective equals opening","Unrelated fill stays active","Excess closure excludes the long balance. It does not create a short."]});
write("transaction-identity-verification",{...result,checks:["Same order with distinct executions","Conflicting prices, quantities and exact replay","Retain both versions, count neither","Stored and incoming union, reverse, split and duplicate batches"],additional:"statement109d.test.ts and positions.test.ts"});
console.log(result);
