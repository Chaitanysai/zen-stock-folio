const fs=require('fs'),x=require('xlsx'),{tr,eq,hero}=require('./oracle.cjs'),oracle=require('./e01-financial-oracle.json'),a=require('./fresh.json'),b=require('./challenge.json')
const save=(n,v)=>fs.writeFileSync(__dirname+'/'+n+'.json',JSON.stringify(v,null,2))
const paise=x=>Math.round(Number(x)*100),key=(source,isin,q,c,v,p,d='',end='')=>JSON.stringify([source,isin,+q,paise(c),paise(v),paise(p),d,end])
const records=[...tr.filter(t=>+t.buyValue||+t.sellValue).map(t=>key('Groww',t.isin,t.quantity,t.buyValue,t.sellValue,t.realisedPnl,t.buyDate,t.sellDate)),...eq.filter(t=>+t.quantity).map(t=>key('Zerodha',t.isin,t.quantity,t.buyValue,t.sellValue,t.realizedPnl))].sort()
const files=[...a.exports,...b.exports].map(({file,seq,mode,format})=>{
 const bytes=fs.readFileSync(__dirname+'/'+file),wb=x.read(bytes,{type:'buffer',raw:true}),rows=x.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''})
 const sum=(k,list=rows)=>list.reduce((a,r)=>a+paise(r[k]),0)/100,sold=rows.filter(r=>r.Counted==='Historical'),active=rows.filter(r=>r.Counted==='Yes'),review=rows.filter(r=>r.Counted==='No'),inc=seq==='ZII',broker=seq.startsWith('Z'),raw=mode.startsWith('Raw')
 const expected=broker?inc?oracle.incomplete:oracle.complete:oracle.sale
 const actual={units:sum('Effective Counted Quantity'),cost:sum('Effective Open Cost (Native)'),market:sum('Open Value INR'),unrealised:sum('Calculated unrealised P&L'),unresolved:sum('Unresolved Quantity'),gross:sum('Calculated realised P&L'),proceeds:sum('Reported value',sold),sold:sum('Closed Quantity')}
 const saleKeys=sold.map(r=>key(r.Source,r.ISIN,r.Quantity,r['Reported cost'],r['Reported value'],r['Calculated realised P&L'],r['Entry Date'],r['Exit Date'])).sort()
 const transactions=JSON.stringify(saleKeys)===JSON.stringify(broker?records:[key('Zerodha','INE002A01018',3,249,291,42)])
 const openings=active.length===(broker?inc?2:3:0)&&active.every(r=>{const h=oracle.holdings[r.Ticker];return h&&h.units===+r.Quantity&&h.market===+r['Open Value INR']&&h.cost===+r['Effective Open Cost (Native)']&&r.Source===(r.Ticker==='HEROMOTORS'?'Groww':'Zerodha')&&r.ISIN})
 const reasons=review.length===Number(broker&&(raw||inc))&&review.every(r=>r.ISIN===hero.isin&&r['Unresolved source evidence']&&!r['Entry Price']&&!r['Entry Date']&&r['Exclusion Reason'].includes(inc?'Needs reconciliation':'Supporting summary')&&+r['Reported cost']===+hero.buyValue&&+r['Reported value']===+hero.closingValue)
 const status=rows.every(r=>+r.Quantity===+r['Original Quantity']&&r['Reconciliation Status']===(r.Counted==='Historical'?'Historical sale':r.Counted==='Yes'?'Active':inc?'Needs reconciliation':'Excluded'))
 const discrepancies=sold.filter(r=>r['Reported realised P&L']!==''&&paise(r['Reported realised P&L'])!==paise(r['Calculated realised P&L'])).length
 const sensitivePattern=/client.?code|account.?number|client.?name|api.?key|Bearer |private.key|password|@[^ ]+\.(com|in)|[A-Z]{5}\d{4}[A-Z]/i.test(JSON.stringify(rows))
 const pass=Object.keys(expected).every(k=>actual[k]===expected[k])&&transactions&&openings&&reasons&&status
 return {file,seq,format,mode,sha256:require('crypto').createHash('sha256').update(bytes).digest('hex'),expected,actual,rows:rows.length,transactions,openings,reasons,status,discrepancies,sensitivePattern,pass}
})
save('independent-export-verification',{method:'SheetJS read-back of Chrome downloads. Integer paise. Compare original dated trades and aggregate sale multisets, active lots, evidence and financial fields against oracle.cjs. Pass evaluates calculated economics. Reported P&L conflicts assessed separately.',files})
save('e04-browser-verification',{mixed:a.observations.filter(v=>v.mixedRejected),valid:a.observations.filter(v=>!v.seq.startsWith('Z')&&!v.mixedRejected),adversarial:b.observations,after:[...a.trace,...b.trace].filter(v=>v.sale),issues:[...a.issues,...b.issues]})
save('persistence-independent-verification',{method:'Offline Chrome sessionStorage via mocked sync with application parseSnapshot. Sorted ticker, quantity, lifecycle, basis, value, cost, reported P&L, control, date and exit price. No production or emulator persistence.',trace:[...a.trace,...b.trace],surfaces:a.observations.filter(r=>r.seq.startsWith('Z')),sameComplete:new Set(a.trace.filter(v=>v.count===410).map(v=>v.after)).size===1})
console.log(files.length,files.filter(v=>v.pass).length,files.filter(v=>v.sensitivePattern).length,files.filter(v=>v.discrepancies).length,files.filter(v=>!v.pass).map(v=>v.file))
