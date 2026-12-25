const fs=require('fs'),xlsx=require('xlsx'),crypto=require('crypto'),dir=__dirname+'/',read=n=>JSON.parse(fs.readFileSync(dir+n)),base=read('broker-financial-reconciliation.json'),run=read('browser-verification.json'),out=[],checks=[];
for(const {file,seq,format,mode} of [...run.exports,...read("browser-sale.json").exports]){
 const data=fs.readFileSync(dir+file),w=xlsx.read(data,{type:'buffer',raw:true}),rs=xlsx.utils.sheet_to_json(w.Sheets[w.SheetNames[0]],{defval:''});
 const sum=(field,list=rs)=>list.reduce((a,r)=>a+Math.round(Number(r[field])*100),0)/100;
 const sale=seq==='sale',inc=seq==='ZI',raw=mode.startsWith('Raw'),b=inc?base.incomplete:base.complete;
 const sold=rs.filter(r=>r.Counted==='Historical'),summary=rs.filter(r=>r['Statement basis']==='summary-open-unresolved');
 const actual={rows:rs.length,units:sum('Effective Counted Quantity'),unresolved:sum('Unresolved Quantity'),soldUnits:sum('Closed Quantity',sold),sales:sold.length,proceeds:sum('Reported value',sold),cost:sum('Effective Open Cost (Native)'),market:sum('Open Value INR'),gross:sum('Calculated realised P&L'),unrealised:sum('Calculated unrealised P&L')};
 const expected=sale?{rows:1,units:0,unresolved:0,soldUnits:2,sales:1,proceeds:230,cost:0,market:0,gross:30,unrealised:0}:{rows:raw&&!inc?410:409,units:+b.units,unresolved:inc?144:0,soldUnits:19323,sales:406,proceeds:(Math.round(base.groww.sale*100)+Math.round(base.zerodha.sale*100))/100,cost:+b.cost,market:+b.market,gross:+b.gross,unrealised:+b.unrealised};
 const flags=summary.map(r=>[r['Exclusion Reason'],r['Unresolved Quantity'],r['Entry Date'],r['Entry Price'],r['Reported cost'],r['Reported value']]);
 const evidence=sale?sold.length===1&&+sold[0]['Exit Price']===115&&+sold[0]['Entry Price']===100&&+sold[0]['Quantity']===2:
  summary.length===Number(raw||inc)&&summary.every(r=>r['Unresolved source evidence']&&r['Exclusion Reason'].includes(inc?'Needs reconciliation':'Supporting summary')&&!r['Entry Date']&&!r['Entry Price']&&+r['Reported cost']===21951.36&&+r['Reported value']===14561.28)&&
  sold.some(r=>r.Ticker==='HEROMOTORS'&&+r.Quantity===9)&&Object.entries(base.holdings).every(([ticker,h])=>{const open=rs.filter(r=>r.Ticker===ticker&&+r['Effective Counted Quantity']>0);return inc&&ticker==='HEROMOTORS'?!open.length:open.length===1&&sum('Open Value INR',open)===+h.market&&sum('Effective Open Cost (Native)',open)===+h.cost&&sum('Effective Counted Quantity',open)===+h.units});
 const pass=evidence&&Object.keys(expected).every(k=>actual[k]===expected[k]);
 out.push({file,seq,format,mode,sha256:crypto.createHash('sha256').update(data).digest('hex'),expected,actual,evidence,flags,pass});
 if(!pass)console.log(file,actual,evidence,flags)
}
fs.writeFileSync(dir+'export-verification.json',JSON.stringify({method:'Read browser download bytes with SheetJS, sum integer paise and compare against independent fixture oracle. Synthetic sale basis 2 x 100, proceeds 230. Broker closed units 9530 + 9793.',out},null,2));
console.log(out.length,out.filter(v=>v.pass).length);
if(out.length!==16||out.some(v=>!v.pass))process.exitCode=1;
