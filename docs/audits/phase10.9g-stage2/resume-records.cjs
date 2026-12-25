const fs=require('fs'),x=require('xlsx'),dir=__dirname+'/',read=n=>JSON.parse(fs.readFileSync(dir+n+'.json'))
const [g,,z]=require('../phase10.9c/sanitized-fixture-inventory.json').fixtures.slice(0,3).map(i=>require(process.env.ZF_FIXTURES+'/'+i.file))
const cents=n=>Math.round(n*100)
const key=(source,isin,q,b,s,p,start='',end='')=>JSON.stringify([source,isin,+q,cents(b),cents(s),cents(p),start,end])
const expected=[...g.realisedRows.map(r=>key('Groww',r.isin,r.quantity,r.buyValue,r.sellValue,r.realisedPnl,r.buyDate,r.sellDate)),...z.equityAggregates.filter(r=>+r.quantity).map(r=>key('Zerodha',r.isin,r.quantity,r.buyValue,r.sellValue,r.realizedPnl))].sort()
const checks=read('export-verification').out.map(({file,pass,seq})=>{
 const w=x.read(fs.readFileSync(dir+file),{type:'buffer',raw:true}),rows=x.utils.sheet_to_json(w.Sheets[w.SheetNames[0]],{defval:''})
 const sales=rows.filter(r=>r.Counted==='Historical')
 const actual=sales.map(r=>key(r.Source,r.ISIN,r.Quantity,r['Reported cost'],r['Reported value'],r['Calculated realised P&L'],r['Entry Date'],r['Exit Date'])).sort()
 // Only the known zero-leg rights credit is quarantined. Require exactly one occurrence.
 const credit=key('Groww','INE549A20018',1,0,0,0,'2024-03-15','2024-04-16')
 require('node:assert').strictEqual(expected.filter(v=>v===credit).length,1)
 const oracle=seq==='sale'?[key('Zerodha',sales[0].ISIN,2,200,230,30)]:expected.filter(v=>v!==credit)
 const statuses=rows.every(r=>+r.Quantity===+r['Original Quantity']&&r['Reconciliation Status']===(r.Counted==='Historical'?'Historical sale':r.Counted==='Yes'?'Active':seq==='ZI'?'Needs reconciliation':'Excluded'))
 const differences=actual.filter((v,i)=>v!==oracle[i]).length+Math.abs(actual.length-oracle.length)
 return {file,statuses,differences,pass:pass&&statuses&&!differences}
})
const surfaces=read('browser-verification').surfaces
const views=['ZIC','ZCI','ZI'].map(seq=>{
 const get=s=>surfaces.find(v=>v.seq===seq&&v.section===s).text
 const b=read('broker-financial-reconciliation')[seq==='ZI'?'incomplete':'complete']
 const money=k=>(Number(b[k])<0?'−':'')+'₹'+Math.abs(Number(b[k])).toLocaleString('en-IN',{minimumFractionDigits:2})
 return {seq,holdings:['market','cost','unrealised'].every(k=>get('holdings').includes(money(k))),overview:get('overview').includes(money('market')),history:get('history').includes('406 completed trades'),analytics:get('analytics').includes('406 priced equity exits'),review:get('export').includes('1 unresolved')===(seq==='ZI')}
})
console.log(views,checks.filter(c=>!c.pass).slice(0,3))
if(checks.every(c=>c.pass)&&views.every(v=>Object.values(v).every(Boolean)))fs.writeFileSync(dir+'cross-surface-reconciliation.json',JSON.stringify({checks,views,method:'Per-file multiset of broker, ISIN, quantity, cost, proceeds, realised P&L at paise precision and entry/exit dates. Synthetic sale checked separately. See reader.cjs for open lots, summary and totals. Dashboard check covers exact value, Holdings covers exact cost and unrealised too.'},null,2),{flag:'wx'})
else process.exitCode=1
