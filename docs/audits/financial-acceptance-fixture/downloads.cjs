const fs=require('fs'),x=require('xlsx'),crypto=require('crypto'),o=require('./oracle/index.cjs')
const round=n=>Math.round(Number(n)*100)
function key(source,isin,units,cost,value,pnl,start='',end=''){
 return JSON.stringify([source,isin,Number(units),round(cost),round(value),round(pnl),start,end])
}
const targets=o.records.map(([source,r])=>key(source,r.isin,r.quantity,r.buyValue,r.sellValue,r.realisedPnl??r.realizedPnl,r.buyDate,r.sellDate)).sort()
module.exports=function downloads(dir,prefix=''){
 const read=n=>JSON.parse(fs.readFileSync(dir+'/'+n+prefix+'.json'))
 const stage22Path=fs.existsSync(dir+'/stage22'+prefix+'.json')?dir+'/stage22'+prefix+'.json':prefix==='22'&&fs.existsSync(dir+'/stage22.json')?dir+'/stage22.json':null
 const entries=[...read('main').exports,...read('probe').exports,...(stage22Path?JSON.parse(fs.readFileSync(stage22Path)).exports:[])]
 const parseFile=file=>{
  const bytes=fs.readFileSync(dir+'/'+file)
  const book=x.read(bytes,{type:'buffer',raw:true})
  const rows=x.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{defval:''})
  return {bytes,rows,sha256:crypto.createHash('sha256').update(bytes).digest('hex')}
 }
 const normCell=v=>{
  if(v===null||v===undefined)return ''
  const s=String(v).trim()
  if(s==='')return ''
  if(/^-?\d+(\.\d+)?$/.test(s))return String(Number(s))
  return s
 }
 const files=entries.map(item=>{
  const {seq,mode,file}=item,{rows,sha256}=parseFile(file)
  if(seq==='compact'||seq==='unknown'||seq==='writeoff'){
   const r=rows[0]
   const expectedField=seq==='compact'?'SaleProceeds':seq==='unknown'?'OtherSaleCash':'SaleValue'
   const expectedVal=seq==='writeoff'?0:291
   const extra=seq!=='writeoff'||JSON.parse(r['Quarantine evidence']).some(([h,v])=>h==='Realised P&L'&&+v===-249)
   const pass=rows.length===1&&r['Reconciliation Status']==='Quarantined'&&r.Counted==='No'&&Number(r['Effective Counted Quantity'])===0&&
    r.Source==='zerodha'&&+r['Source row']===2&&r['Source observations'].length>0&&
    (seq==='writeoff'?r['Exclusion Reason'].includes('write-off'):r['Exclusion Reason'].includes(expectedField))&&
    JSON.parse(r['Quarantine evidence']).some(([h,v])=>h===expectedField&&+v===expectedVal)&&extra
   return {...item,sha256,pass,field:expectedField,reason:r['Exclusion Reason']}
  }
  if(seq==='dual'){
   const historical=rows.filter(r=>r.Counted==='Historical')
   const r=historical[0]
   const pass=rows.length===1&&historical.length===1&&r.ISIN==='INE002A01018'&&
    +r['Calculated realised P&L']===42&&r['Realised validation']==='MATERIAL_DIFFERENCE'&&
    String(r['Reported realised P&L'])===''&&r['Conflicting reported amounts']==='[-999,999]'&&
    JSON.parse(r['Source observations']).length===2
   return {...item,sha256,pass,reason:r?.['Realised validation']}
  }
  if(seq==='mixed22'){
   const active=rows.filter(r=>r.Counted==='Partial'||r.Counted==='Yes')
   const hist=rows.filter(r=>r.Counted==='Historical')
   const quar=rows.filter(r=>r['Reconciliation Status']==='Quarantined')
   const voidRow=rows.filter(r=>r.Ticker==='VOIDCO')
   const raw=mode.startsWith('Raw')
   const pass=active.length===1&&active[0].Ticker==='PART'&&+active[0]['Effective Counted Quantity']===6&&
    hist.length===1&&hist[0].Ticker==='PART'&&+hist[0]['Calculated realised P&L']===120&&
    quar.length===1&&JSON.parse(quar[0]['Quarantine evidence']).some(([h,v])=>h==='CashOut'&&+v===291)&&
    (raw?voidRow.length===1&&voidRow[0].Counted==='No'&&+voidRow[0]['Unresolved Quantity']===7:voidRow.length===0)
   return {...item,sha256,pass,active:active.length,hist:hist.length,quar:quar.length,voidCount:voidRow.length}
  }
  const historical=rows.filter(r=>r.Counted==='Historical'),active=rows.filter(r=>r.Counted==='Yes'),review=rows.filter(r=>r.Counted==='No')
  const sum=(k,rs=rows)=>rs.reduce((n,r)=>n+round(r[k]),0)/100
  const actual={units:sum('Effective Counted Quantity'),cost:sum('Effective Open Cost (Native)'),market:sum('Open Value INR'),unrealised:sum('Calculated unrealised P&L'),unresolved:sum('Unresolved Quantity'),gross:sum('Calculated realised P&L'),proceeds:sum('Reported value',historical),sold:sum('Closed Quantity')}
  const inc=seq==='ZII',broker=seq.startsWith('Z'),raw=mode.startsWith('Raw')
  const expected=broker?{...(inc?o.incomplete:o.complete),sold:o.sold,proceeds:o.proceeds}:{units:0,cost:0,market:0,unrealised:0,unresolved:0,gross:o.sale.profit,proceeds:o.sale.proceeds,sold:o.sale.quantity}
  const saleKeys=historical.map(r=>key(r.Source,r.ISIN,r.Quantity,r['Reported cost'],r['Reported value'],r['Calculated realised P&L'],r['Entry Date'],r['Exit Date'])).sort()
  const transactions=JSON.stringify(saleKeys)===JSON.stringify(broker?targets:[key('Zerodha','INE002A01018',3,249,291,42)])
  const openings=active.length===(broker?inc?2:3:0)&&active.every(r=>{const h=o.holdings[r.Ticker];return h&&h.units===+r.Quantity&&round(h.market)===round(r['Open Value INR'])&&round(h.cost)===round(r['Effective Open Cost (Native)'])})
  const reasons=review.length===Number(broker&&(raw||inc))&&review.every(r=>r.Ticker==='HEROMOTORS'&&r['Unresolved source evidence']&&!r['Entry Date']&&!r['Entry Price']&&r['Exclusion Reason'].includes(inc?'Needs reconciliation':'Supporting summary'))
  const reported=seq==='loss'?-999:seq==='conflict'?999:null
  const validation=reported===null||historical.length===1&&+historical[0]['Reported realised P&L']===reported&&historical[0]['Realised validation']==='MATERIAL_DIFFERENCE'&&+historical[0]['Reported less calculated']===reported-42
  const status=rows.every(r=>r.Source&&r.ISIN&&+r.Quantity===+r['Original Quantity']&&r['Reconciliation Status']===(r.Counted==='Historical'?'Historical sale':r.Counted==='Yes'?'Active':inc?'Needs reconciliation':'Excluded'))
  const pass=transactions&&openings&&reasons&&validation&&status&&Object.keys(expected).every(k=>actual[k]===expected[k])
  return {...item,sha256,actual,expected,transactions,openings,reasons,validation,status,pass}
 })
 const hasStage22=Boolean(stage22Path)
 const required=['ZICI','ZCIC','ZII','ZICD','ZDCI','SaleValue','SellValue','SalesValue','SoldValue','compact','unknown','gross','conflict','loss',...(hasStage22?['dual','writeoff','mixed22']:[])]
 const pairs=[]
 for(const seq of required){
  for(const mode of ['Raw','Reconciled']){
   const csvItem=files.find(r=>r.seq===seq&&r.format==='CSV'&&r.mode.startsWith(mode))
   const xlsxItem=files.find(r=>r.seq===seq&&r.format==='XLSX'&&r.mode.startsWith(mode))
   if(csvItem&&xlsxItem){
    const cRows=parseFile(csvItem.file).rows,xRows=parseFile(xlsxItem.file).rows
    const normRows=rs=>rs.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,normCell(v)])))
    const equal=JSON.stringify(normRows(cRows))===JSON.stringify(normRows(xRows))
    pairs.push({seq,mode,equal,csvRows:cRows.length,xlsxRows:xRows.length})
   }
  }
 }
 const complete=required.every(seq=>['CSV','XLSX'].every(format=>['Raw','Reconciled'].every(mode=>files.filter(r=>r.seq===seq&&r.format===format&&r.mode.startsWith(mode)).length===1)))&&
  pairs.length===required.length*2&&pairs.every(p=>p.equal)
 return {complete,expectedCount:required.length,files,csvVsXlsx:pairs}
}
