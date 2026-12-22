import assert from 'node:assert/strict'

export async function verify({p,context,zoom,setZoom,click,resize,nav}) {
  await p.emulateMedia({reducedMotion:'reduce'})
  const unknown=await p.evaluate(async()=>{
   const {parseSnapshot}=await import('/src/lib/data/parseSnapshot.ts')
   const {currencyOf,portfolioTotals,candleMarket}=await import('/src/lib/portfolio/valuation.ts')
   const {normalizeSymbol}=await import('/src/lib/market-data/symbols.ts')
   const {providerSymbol}=await import('/src/lib/artwork.ts')
   const source={ticker:'BRK..B',market:'OTHER',entryPrice:10,cmp:12,quantity:1,status:'Active'}
   const {stocks}=parseSnapshot({stocks:[source],watchlist:[],alerts:[],trades:[]})
   const totals=portfolioTotals(stocks.map(stock=>({stock,cmp:stock.cmp})),85)
   return [currencyOf(stocks[0]),totals.incomplete,totals.pricedCount,normalizeSymbol(source.ticker,'US'),
     candleMarket({...source,market:'NYSE'},[]),providerSymbol({...source,market:'NYSE'})??null]
  })
  assert.deepEqual(unknown,['Unknown',true,0,null,null,null])
  const session=await context.newCDPSession(p)
  const {windowId}=await session.send('Browser.getWindowForTarget')
  for (const theme of ['light','dark']){
   if(zoom)await setZoom(1)
   else await resize(1440,900)
   if(await p.evaluate(()=>document.documentElement.classList.contains('dark'))!==(theme==='dark'))await click('Switch to '+theme+' theme')
   if(zoom)await setZoom(2)
   for(const width of zoom?[780]:[320,390,1440]){
   if(zoom)await session.send('Browser.setWindowBounds',{windowId,bounds:{width,height:900}})
   else await resize(width,900)
   await p.waitForTimeout(380)
   for(const id of ['ai','holdings']){
   await nav(id)
   await p.evaluate(()=>document.querySelector('main').scrollTop=0)
   await p.waitForTimeout(300)
   const result=await p.evaluate(()=>{
   const m=document.querySelector('main'),b=document.querySelector('.c2-observations button'),box=b?.getBoundingClientRect(),main=m.getBoundingClientRect(),head=document.querySelector('.shell-header').getBoundingClientRect(),body=document.querySelector('.c2-page').getBoundingClientRect()
   const badges=Array.from(document.querySelectorAll('.c2-ticker')).map(e=>e.nextElementSibling).filter(Boolean)
   return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,gap:box?main.bottom-box.bottom:null,hit:box?document.elementFromPoint(box.left+15,box.bottom-4)?.closest('button')===b:null,overflow:[m.scrollWidth-m.clientWidth,document.documentElement.scrollWidth-innerWidth,head.left-body.left,head.right-body.right],count:badges.length,bad:badges.filter(e=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1).length}
   })
   console.log('8A',id,theme,JSON.stringify(result))
   await p.screenshot({path:'.zf/8a-'+process.env.ZF_FLOWS+theme+width+id+'.png'})
   {
   assert(result.overflow.every(x=>Math.abs(x)<=1))
   if(id==='holdings')assert(result.count>0&&!result.bad)
   if(id==='ai'&&zoom){
     assert(result.dpr===2&&result.hit&&result.gap>=0)
     await click('View exposure')
     await p.locator('[data-section=sector]').waitFor()
    }
   }
   }
   }
   if(zoom)await session.send('Browser.setWindowBounds',{windowId,bounds:{width:1440,height:960}})
  }
  await session.detach()
}
