const f=require('../phase10.9d/fixtures.cjs'),fs=require('fs'),path=require('path');
const observations=[];
for(const firstMissing of [true,false]){
 const ledger=[];
 for(const omit of [firstMissing,!firstMissing]){
  const sheets=structuredClone(f.groww);
  if(omit)sheets[0].matrix.pop();
  const rows=f.statementPreview(f.parseStatementSheets(sheets),'groww','NSE').rows;
  const result=f.findDuplicateImports(ledger,rows);
  ledger.push(...result.accepted);
  const state=f.reconcileLots(ledger);
  const summary=ledger.flatMap((s,i)=>s.ticker==='HEROMOTORS'?[{basis:s.statementBasis,controlled:!!s.statementControl,active:state.activeIndexes.includes(i),issue:state.issues.find(v=>v.index===i)?.kind}]:[]);
  observations.push({firstMissing,omit,accepted:result.accepted.length,skipped:result.skipped,summary})
 }
}
fs.writeFileSync(path.join(__dirname,'control-lineage.json'),JSON.stringify(observations,null,2));
console.log(observations.map(v=>[v.skipped,v.summary.filter(r=>r.controlled).length,v.summary.filter(r=>r.active).length]));
