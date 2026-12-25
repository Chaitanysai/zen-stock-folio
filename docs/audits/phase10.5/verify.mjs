// Run after probe.mjs and both browser.ps1 themes. Real downloads only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import XLSX from 'xlsx';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const read=name=>JSON.parse(fs.readFileSync(root+name+'.json','utf8'));
const write=(name,data)=>fs.writeFileSync(root+name+'.json',JSON.stringify(data,null,2));
const fixture=read('browser-ledger');
const records=(folder,mode,ext)=>{
 const bytes=fs.readFileSync(root+folder+'/'+mode+'.'+ext);
 const workbook=ext==='csv'?XLSX.read(bytes.toString('utf8').replace(/^\uFEFF/,''),{type:'string',raw:true}):XLSX.read(bytes,{type:'buffer'});
 const grid=XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]],{header:1,defval:''});
 const [headers,...rows]=grid;
 return rows.filter(r=>r[0]).map(r=>Object.fromEntries(headers.map((k,i)=>[k,String(r[i]??'')])));
};
const sum=(rows,key)=>rows.reduce((acc,row)=>acc+Number(row[key]),0);
const original=records('before','raw','csv');
const before=sum(original.filter(r=>r.Counted==='Yes'),'Open Value INR');
assert.equal(before,7250);
assert.equal(sum(records('before','reconciled','xlsx'),'Open Value INR'),6770);
const browser={},exports={},matrix={},charts={};
const included=[0,1,3,5,7,8,10,11,12,13,15,18];
const unresolved=[4,6,14,16,17,19,20,21,22,23];
const money=s=>Number(s.split('\n')[0].replaceAll(/[^0-9.-]/g,''));
for(const theme of ['light','dark']){
 const folder='final-'+theme;
 const v=read(folder+'/views'), result=read(folder+'/results');
 assert.deepEqual(result.errors,[]);
 assert.deepEqual(result.blocked,[]);
 assert.ok(result.hosts.every(h=>h.startsWith('http://127.0.0.1:')));
 for(const [k,view] of Object.entries(v)){
   assert.equal(view.dark,theme==='dark',k+' theme');
   assert.equal(view.overflow,0,k+' overflow');
   assert.ok(fs.statSync(root+folder+'/'+k+'.png').size>1000);
 }
 const all=[...v.all.rows.slice(1),...v.all2.rows.slice(1)];
 assert.equal(all.length,13);
 const holdings=v.holdings.rows.slice(1);
 assert.equal(holdings.length,24);
 assert.deepEqual(v.reloaded.rows,v.holdings.rows);
 for(const key of ['dashboard','holdings','all']){
   assert.match(v[key].text,/5,570/);
   assert.match(v[key].text,/770/);
   for(const ticker of ['TWIN','RELIANCE','DANGLING','REVISION'])assert.ok(v[key].text.includes(ticker));
 }
 assert.match(v.analytics.text,/6 priced equity exits/);
 assert.match(v.analytics.text,/Total Trades\s+12\s+6 closed/);
 const chart=v.charts.text;
 for(const label of ['+₹770','+₹1,320','+₹2,090','+₹1,200','1 sold lot without an exit date','1 open lot without a market price','1 open lot without a known acquisition cost','linked sales exceed','uncertain lot match','referenced opening not found','conflicting sale execution'])assert.ok(chart.includes(label),label);
 assert.ok(!chart.includes('market price or rate'));
 charts[theme]={rendered:chart,periodRealised:1200,undatedRealised:120,allRealised:1320,unrealised:770,combined:2090};
 browser[theme]={folder,hosts:result.hosts,errors:result.errors,blocked:result.blocked,reloadSameRows:true,views:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,{dark:x.dark,overflow:x.overflow,screenshot:folder+'/'+k+'.png'}]))};
 const sheets={};
 for(const mode of ['raw','reconciled']){
   const csv=records(folder,mode,'csv'),xlsx=records(folder,mode,'xlsx');
   assert.deepEqual(csv,xlsx);
   assert.equal(csv.length,mode==='raw'?24:12);
   const open=csv.filter(r=>['Yes','Partial'].includes(r.Counted));
   const historical=csv.filter(r=>r.Counted==='Historical');
   assert.equal(sum(open,'Open Value INR'),5570);
   assert.equal(sum(csv,'Open Value INR'),5570);
   assert.equal(sum(open,'Effective Open P&L (Native)'),770);
   assert.equal(sum(open.filter(r=>r['Open Value INR']!==''),'Effective Open Cost (Native)'),3600);
   assert.equal(sum(historical,'P&L'),1320);
   assert.equal(csv[0].Quantity,mode==='raw'?'10':'6');
   assert.equal(csv[0].Counted,'Partial');
   assert.equal(csv[0]['Closed Quantity'],'4');
   assert.equal(csv[0]['Open Value INR'],'720');
   assert.equal(csv[0]['Effective Counted Quantity'],'6');
   assert.equal(csv[0]['Original Quantity'],'10');
   assert.equal(csv[0]['Effective Open P&L (Native)'],'120');
   if(exports[mode])assert.deepEqual(exports[mode].rows,csv);
   exports[mode]={method:'SheetJS, read both formats as strings by header in original row order. Both themes checked.',csvEqualsXlsx:true,rows:csv,confirmedValue:5570,pricedKnownCost:3600,realised:1320,unrealised:770,priorRawYesSubtotal:before};
   sheets[mode]=csv;
 }
 matrix[theme]=fixture.map((record,i)=>{
   const raw=sheets.raw[i],reconciled=sheets.reconciled[included.indexOf(i)]??null;
   const h=holdings[i],group=all.find(r=>r[1].endsWith('\n'+record.ticker));
   assert.ok(group,record.ticker);
   assert.equal(raw.Ticker,record.ticker);
   assert.equal(h[3],record.ticker);
   assert.equal(+raw.Quantity,record.quantity);
   assert.equal(+raw['Original Quantity'],record.quantity);
   assert.equal(raw.Counted==='No',!reconciled);
   if(reconciled){
     for(const key of ['Ticker','Original Quantity','Effective Counted Quantity','Closed Quantity','Unresolved Quantity','Counted','Open Value INR','Reconciliation Status','Price Status','Cost Status'])assert.equal(reconciled[key],raw[key]);
     assert.equal(+h[8],+reconciled.Quantity);
     if(record.status==='Active'){
       assert.equal(money(h[14]),+raw['Open Value INR']);
       assert.equal(money(group[9]),+raw['Open Value INR']);
       assert.equal(money(h[13]),+raw['Effective Open P&L (Native)']);
       assert.equal(money(group[4]),+raw['Effective Counted Quantity']);
     }else{
       assert.equal(money(h[13]),+raw['P&L']);
       assert.equal(money(group[10]),+raw['P&L']);
     }
   }else{
     assert.equal(h[14],'—');assert.equal(h[13],'—');
     assert.equal(raw['Open Value INR'],'');
     assert.ok(raw['Exclusion Reason']);
   }
   if(unresolved.includes(i)){
     assert.equal(raw['Effective Counted Quantity'],'0');
     assert.equal(+raw['Unresolved Quantity'],record.quantity);
     assert.equal(h[12],'Needs reconciliation');
     assert.equal(group[3],'Needs reconciliation');
     assert.equal(group[9],'—');
   }
   return {index:i,record,raw,reconciled,holding:h,allPositions:group};
 });
}
assert.deepEqual(matrix.light,matrix.dark);
write('browser-verification',browser);
write('chart-classification',charts);
for(const mode in exports)write(mode+'-export-verification',exports[mode]);
write('cross-surface-reconciliation',{fixture:'browser-ledger.json',themesEqual:true,rows:matrix.light,headers:{holdings:read('final-light/views').holdings.rows[0],all:read('final-light/views').all.rows[0]},dashboard:read('final-light/views').dashboard.text,analytics:read('final-light/views').analytics.text,chart:'chart-classification.json',scope:'24 records, 13 grouped positions, 6 active including one unpriced, 6 historical sales. Aggregate views only checked for figures they actually present.'});
console.log('Verified both themes, both pages, all 24 rows, charts, Analytics and 8 downloads.');

