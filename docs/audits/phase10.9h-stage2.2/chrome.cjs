// Stage 2.2 browser verification and download regeneration.
// Reuses the offline app bootstrap from phase10.9g-stage2/browser.cjs and
// writes all outputs exclusively under docs/audits/phase10.9h-stage2.2/.
const fs=require('fs'),prefix=process.argv[2],base=__dirname+'/../phase10.9g-stage3/'
let src=fs.readFileSync(base+'chrome.cjs','utf8')
 .replace("const boot=src.slice(0,src.indexOf('for(const seq of'))","const boot=src.slice(0,src.indexOf('for(const seq of')).replace('if(missing&&sheet.name',\"if(missing==='D'&&sheet.name==='Scrip Level')rows.push([...rows.at(-1)]);if(missing===true&&sheet.name\")")
 .replace("['ZICI','ZCIC','ZII',...aliases]","['ZICI','ZCIC','ZII','ZICD','ZDCI',...aliases]")
 .replace("k==='I',true","k==='D'?'D':k==='I',true")
 .replace("const a=await snapshot();","const ledgerHash=async()=>require('crypto').createHash('sha256').update(await page.evaluate(()=>JSON.stringify(window.localSnapshot.ledger??null))).digest('hex');const ledgerBefore=await ledgerHash();const a=await snapshot();")
 .replace("const b=await snapshot()", "await page.waitForFunction(()=>window.localSnapshot!==undefined);const b=await snapshot()")
 .replace("trace.push({seq,k,count","trace.push({ledgerBefore,ledgerAfter:await ledgerHash(),files:await page.evaluate(()=>window.localSnapshot.ledger?.statements?.length??0),seq,k,count")

if(prefix.startsWith('probe')){
 const challenge=fs.readFileSync(base+'challenge.cjs','utf8')
 src=src.slice(0,src.indexOf(' if(prefix.startsWith'))+challenge.split('+`')[1].split('`+src.slice')[0]
   .replace("['compact','SaleProceeds','291']","['compact','SaleProceeds','291'],['unknown','OtherSaleCash','291'],['gross','GrossSaleValue','291']")
   .replace("await dialog.getByRole('combobox').last()", "if(await dialog.getByRole('combobox').count()>1)await dialog.getByRole('combobox').last()")
   .replace("name:/^Import 1 Trade/","name:/^(Import 1 Trade|Save evidence for review)/")
   +src.slice(src.indexOf(" for(const section of ['holdings','overview','history'"))
}else if(prefix.startsWith('stage22')){
 const stage22Body=`
 for(const seq of ['dual','writeoff','mixed22']){
  page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});await prepare(page)
  if(seq==='dual'){
   for(const pnl of [999,-999]){
    const dialog=await csv('Symbol,Exchange,Quantity,Buy Price,SaleValue,Realised P&L','RELIANCE,NSE,3,83,291,'+pnl)
    await dialog.getByRole('combobox').first().selectOption('zerodha')
    if(await dialog.getByRole('combobox').count()>1)await dialog.getByRole('combobox').last().selectOption('NSE')
    const submit=dialog.getByRole('button',{name:/^Import 1 Trade/});await submit.waitFor()
    await submit.click();await dialog.waitFor({state:'hidden'});await cycle(seq,String(pnl))
   }
  }else if(seq==='writeoff'){
   const dialog=await csv('Symbol,Exchange,Quantity,Buy Price,Buy Value,SaleValue,Realised P&L','RELIANCE,NSE,3,83,249,0,-249')
   await dialog.getByRole('combobox').first().selectOption('zerodha')
   const submit=dialog.getByRole('button',{name:/^Save evidence for review/});await submit.waitFor()
   observations.push({seq,preview:await dialog.innerText(),enabled:await submit.isEnabled()});record()
   await submit.click();await dialog.waitFor({state:'hidden'});await cycle(seq,'writeoff')
  }else if(seq==='mixed22'){
   const tmpl=await csv(
    'Ticker,Stock Name,Market,Currency,Entry Date,Entry Price,CMP,Quantity,Exit Price,Exit Date,Status,Lot ID,Parent Lot ID,Trade ID',
    'PART,Partial Co,NSE,INR,2026-01-01,100,120,10,,,Active,P1,,\\r\\nPART,Partial Co,NSE,INR,2026-01-01,100,120,4,130,2026-02-01,Sold Profit,,P1,T1'
   )
   const tSubmit=tmpl.getByRole('button',{name:/^Import 2 Trades/});await tSubmit.waitFor()
   await tSubmit.click();await tmpl.waitFor({state:'hidden'});await cycle(seq,'partial')
   const quar=await csv('Symbol,Exchange,Quantity,Buy Price,CashOut','RELIANCE,NSE,3,83,291')
   await quar.getByRole('combobox').first().selectOption('zerodha')
   const qSubmit=quar.getByRole('button',{name:/^Save evidence for review/});await qSubmit.waitFor()
   await qSubmit.click();await quar.waitFor({state:'hidden'});await cycle(seq,'quarantine')
   await page.evaluate(()=>{
    const cur=JSON.parse(sessionStorage.getItem('ledger')||'null')||window.localSnapshot
    cur.stocks.push({ticker:'VOIDCO',stockName:'Void Co',market:'NSE',currency:'INR',entryDate:'2026-01-01',entryPrice:100,cmp:120,exitPrice:200,quantity:7,status:'VOID',source:'manual'})
    sessionStorage.setItem('ledger',JSON.stringify(cur));window.localSnapshot=cur
   })
   await cycle(seq,'voidstored')
  }
`
 src=src.slice(0,src.indexOf(' if(prefix.startsWith'))+stage22Body+src.slice(src.indexOf(" for(const section of ['holdings','overview','history'"))
}
new Function('require','__dirname',src)(require,__dirname)
