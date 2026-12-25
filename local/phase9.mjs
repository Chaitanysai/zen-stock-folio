// Phase 9 browser verification. Synthetic accounts and local services only
// (see docs/LOCAL_DEVELOPMENT.md). Run from `node local/services.mjs` with the
// `phase9` command after `seed`. Writes captures to docs/screenshots/phase9/.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
const require=createRequire(import.meta.url)
if(process.env.ZF_PHASE9_TEMP) process.env.TEMP=process.env.TMP=process.env.ZF_PHASE9_TEMP
const {chromium}=require(process.env.ZF_PLAYWRIGHT)
const out='docs/screenshots/phase9/'+(process.env.ZF_PHASE9_TAG||'after')
mkdirSync(out,{recursive:true})
import {resolve} from 'node:path'
// Minimal extension in the isolated Playwright profile for real tab zoom.
const ext=resolve('.zf', 'zoom-control')
mkdirSync(ext,{recursive:true})
writeFileSync(resolve(ext,'manifest.json'),JSON.stringify({manifest_version:3,version:'1.0',name:'Local zoom check',background:{service_worker:'worker.js'}}))
writeFileSync(resolve(ext,'worker.js'),'chrome.runtime.onInstalled.addListener(()=>{})')
writeFileSync(resolve(ext,'control.html'),'<!doctype html><title>Zoom</title>')
const context=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,
 executablePath:process.env.ZF_CHROME.replaceAll('\\','/').replace(/chromium_headless_shell-(\d+)\/.*$/, 'chromium-$1/chrome-win64/chrome.exe'),
 args:['--disable-extensions-except='+ext,'--load-extension='+ext,'--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
 viewport:{width:1440,height:960}})
const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:10000})
const ctrl=await context.newPage()
await ctrl.goto(new URL('control.html',worker.url()).href)
const zoom=async factor=>{
 await p.bringToFront()
 const actual=await ctrl.evaluate(async factor=>{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
  await chrome.tabs.setZoom(tab.id,factor)
  return chrome.tabs.getZoom(tab.id)
 },factor)
 assert.equal(actual,factor)
 await p.waitForTimeout(400)
}
const labels={"overview":"Dashboard","holdings":"Holdings","trades":"Trades","history":"History","journal":"Journal","charts":"Charts","sector":"Sectors","analytics":"Performance","calendar":"Market Calendar","watchlist":"Watchlist","alerts":"Alerts","news":"News Feed","ai":"AI Insights","brokers":"Brokers","export":"Export"}
const origin='http://127.0.0.1:5197'
const hosts=new Set(),errors=[],blocked=new Set(),results=[]
await context.route('**/*',route=>{
 const u=new URL(route.request().url())
 if(![origin,'http://127.0.0.1:9099','http://127.0.0.1:8188'].includes(u.origin)){blocked.add(u.origin);return route.abort()}
 hosts.add(u.origin);return route.continue()
})
const p=await context.newPage()
p.setDefaultTimeout(30000)
p.on('pageerror',e=>errors.push(e.name+': '+e.message))
const btn=name=>p.getByRole('button',{name,exact:true}).first()
const sections=JSON.parse(process.env.ZF_PHASE9_SECTIONS||'null')||
 ['overview','holdings','trades','history','journal','charts','sector','analytics','calendar','watchlist','alerts','news','ai','brokers','export']
const measure=()=>p.evaluate(()=>{
 const main=document.querySelector('main')
 const tiles=[...document.querySelectorAll('.c2-tile,.c2-pchart,.c2-closecard,.zf-kpi,.zf-card,.c2-balances article,.c2-metric,.glass-card,.zf-broker-tile')]
 const clipped=tiles.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className.split(' ').slice(0,2).join('.'))
 const excess=main&&main.scrollWidth>main.clientWidth?[...main.querySelectorAll('*')].filter(el=>el.getBoundingClientRect().right>main.getBoundingClientRect().right+1&&!el.closest('.sr-only,.c2-column-scroll')).map(e=>[e.nodeName,String(e.className).slice(0,60)]).slice(0,10):[]
 const small=[...document.querySelectorAll('main button,main a[href],main select,main input')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&(r.height<24||r.width<24)}).map(e=>[e.tagName,e.className,e.getBoundingClientRect().height])
 const surfaces=tiles.filter(el=>el.offsetWidth).map(el=>{
  const s=getComputedStyle(el)
  return {type:el.classList[0],radius:s.borderTopLeftRadius,padding:s.paddingInlineStart,
   shadow:s.boxShadow!=='none',border:s.borderTopWidth,height:el.offsetHeight,top:el.offsetTop}
 })
 const financial=[...document.querySelectorAll('.c2-balances strong,.zf-kpi-val,.c2-pchart h2')].map(e=>e.innerText)
 const styles=getComputedStyle(document.querySelector('.shell'))
 const tokens=['--type-hero','--type-page','--type-heading','--type-body','--type-label','--card-inset','--radius-card','--radius-control']
 const missingTokens=tokens.filter(k=>!styles.getPropertyValue(k).trim())
 return {excess,surfaces,financial,missingTokens,dark:document.documentElement.classList.contains('dark'),width:innerWidth,dpr:devicePixelRatio,page:document.documentElement.scrollWidth-innerWidth,main:main?main.scrollWidth-main.clientWidth:null,clipped,small:small.length,targets:small,
  section:new URL(location.href).searchParams.get('section')||'overview',title:document.querySelector('h1')?.innerText}
})
const go=async id=>{
 await p.locator(".zf-assistant-trigger:visible").waitFor()
 const item=p.locator('.zf-nav-item[data-destination="'+id+'"]:visible').first()
 if(!await item.isVisible()) await p.getByRole('button',{name:/^(Open navigation|More sections)$/}).first().click()
 await item.click()
 await p.locator('.shell[data-section="'+id+'"]').waitFor()
 await p.waitForTimeout(500)
}
const capture=async(name,meta)=>{
 const r=await measure()
 results.push({name,...meta,...r})
 await p.screenshot({path:`${out}/${name}.png`,fullPage:false})
 return r
}
try{
 await p.goto(origin+'/login')
 await p.locator('input[type=email]').fill('sample@example.invalid')
 await p.locator('input[type=password]').fill(process.env.ZF_LOCAL_PASSWORD)
 await p.locator('button[type=submit]').click()
 await p.waitForURL(origin+'/')
 await p.getByText('ZFALPHA',{exact:true}).first().waitFor()
 await p.goto(origin+'/dashboard/portfolio')
 await p.waitForURL(origin+'/?section=holdings')
 if(process.env.ZF_PHASE9_IMPORT_ONLY==='1'){
  const xlsx=require('xlsx')
  const workbook=xlsx.utils.book_new()
  const sheet=[['Stock Name','ISIN','Quantity','Buy Date','Buy Value','Exchange'],
   ['Reliance','INE002A01018',2,'03/02/2026',2000,'NSE']]
  for(const title of ['Trade Level','Scrip Level']) xlsx.utils.book_append_sheet(workbook,xlsx.utils.aoa_to_sheet(sheet),title)
  const fixtures=[
   ['groww',{name:'report.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
     buffer:xlsx.write(workbook,{type:'buffer',bookType:'xlsx'})}],
   ['zerodha',{name:'holdings.csv',mimeType:'text/csv',
     buffer:Buffer.from('Zerodha Console,,,,,\nSymbol,ISIN,Qty,Buy Date,Buy average,Exchange\n500325,INE002A01018,3,04/03/2026,1100,BSE')}]
  ]
  let expected=0
  const holdings=p.getByRole('button',{name:'Actions for RELIANCE',exact:true})
  for(const [broker,file] of fixtures){
   expected++
   for(let attempt=1;attempt<=2;attempt++){
    await btn('Import CSV/XLSX').click()
    const dialog=p.getByRole('dialog')
    await dialog.locator('input[type=file]').setInputFiles(file)
    await btn('Import 1 Trade').waitFor()
    assert.equal(await dialog.locator('[data-broker]').getAttribute('data-broker'),broker)
    assert.ok((await dialog.locator('tbody').innerText()).includes(broker==='groww'?'NSE':'BSE'))
    if(attempt===1) await capture('preview-'+broker,{broker})
    await btn('Import 1 Trade').click()
    await dialog.waitFor({state:'hidden'})
    await p.reload()
    await holdings.first().waitFor()
    assert.equal(await holdings.count(),expected)
    console.log('phase9 import',broker,attempt,'count after reload',expected)
   }
  }
  await btn('All positions').click()
  await p.waitForTimeout(400)
  const summary=await p.locator('.c2-balances').innerText()
  assert.match(await p.locator('.c2-scope').innerText(),/Portfolio-wide.*Broker filters/s)
  for(const [broker] of fixtures){
   await p.locator('#zf-history-source').selectOption(broker)
   const rows=p.locator('main tbody tr:visible').filter({hasText:'RELIANCE'})
   await rows.first().waitFor()
   assert.equal(await rows.count(),1)
   assert.ok((await rows.innerText()).toLowerCase().includes(broker))
   assert.match(await rows.innerText(),broker==='groww'?/NSE/:/BSE/)
   assert.equal(await p.locator('.c2-balances').innerText(),summary)
   await capture('stored-'+broker,{broker,summary})
  }
  const session=await context.newCDPSession(p)
  await session.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1})
  const checkColumns=async (scope,name)=>{
   const el=p.locator(scope+' .c2-column-scroll:visible')
   await el.scrollIntoViewIfNeeded()
   const edges=()=>el.evaluate(e=>{
    const cols=[...e.querySelectorAll('thead:first-of-type tr:first-child th')].filter(c=>c.offsetWidth)
    const box=e.getBoundingClientRect()
    return {x:e.scrollLeft,max:e.scrollWidth-e.clientWidth,
     first:cols[0].getBoundingClientRect().left>=box.left-1,
     last:cols.at(-1).getBoundingClientRect().right<=box.right+1}
   })
   await el.focus()
   await p.keyboard.press('Home')
   const start=await edges()
   await capture(name+'-first',{start})
   assert.ok(start.first,name+' first column')
   const methods=[]
   if(start.max>1){
    await p.keyboard.press('ArrowRight')
    assert.ok((await edges()).x>0)
    await p.keyboard.press('End')
    assert.ok((await edges()).last,name+' End')
    await p.keyboard.press('Home')
    methods.push('keyboard')
    await p.locator(scope+' button[aria-label="Next columns"]').click()
    assert.ok((await edges()).x>0)
    await el.focus()
    await p.keyboard.press('Home')
    await el.evaluate(e=>e.scrollIntoView({block:'center'}))
    await p.waitForTimeout(150)
    const box=await el.boundingBox()
    const y=Math.max(12,box.y+Math.min(box.height/2,80))
    const x=box.x+box.width*.8
    await p.mouse.move(x,y)
    await p.mouse.wheel(start.max+200,0)
    await p.waitForTimeout(250)
    assert.ok((await edges()).last,name+' horizontal wheel')
    methods.push('mouse')
    await p.keyboard.press('Home')
    const touch=(type,x)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]})
    await touch('touchStart',x)
    for(let i=1;i<=8;i++){
     await touch('touchMove',x-i*box.width*.07)
     await p.waitForTimeout(24)
    }
    await touch('touchEnd')
    await p.waitForTimeout(300)
    assert.ok((await edges()).x>0,name+' touch swipe')
    methods.push('touch')
    await el.focus()
    await p.keyboard.press('End')
   }
   const end=await edges()
   assert.ok(end.last,name+' last column')
   await capture(name,{methods,start,end})
   await p.keyboard.press('Home')
  }
  for(const width of [1440,1024,768,390,320,1920,720]){
   await p.setViewportSize({width:width===720?1440:width,height:width<500?844:960})
   if(width===720) await zoom(2)
   await p.waitForTimeout(300)
   await p.locator('.c2-holdings-view button').first().click()
   await btn('All columns').click()
   await checkColumns('.c2-positions','columns-'+width)
   await btn('All positions').click()
   await p.locator('#zf-history-source').selectOption('groww')
   await p.waitForTimeout(120)
   const cards=await p.locator('.zf-history-cards').isVisible()
   if(!cards) await checkColumns('.zf-history-scroll','history-'+width)
   const toggle=p.locator(cards?'.zf-history-card-toggle:visible':'.zf-history-toggle:visible').first()
   await toggle.focus()
   await p.keyboard.press('Enter')
   await p.locator(cards?'.zf-history-card-lots:visible':'.zf-history-lots:visible').first().waitFor()
   await toggle.evaluate(e=>e.scrollIntoView({block:'center'}))
   await p.waitForTimeout(450)
   const r=await capture('lots-'+width,{cards,zoom:width===720?2:1})
   assert.equal(r.width,width)
   if(r.main>1) console.log('phase9 overflow',width,await p.evaluate(()=>[...document.querySelectorAll('main *')].filter(e=>e.scrollWidth>e.clientWidth+2&&e.clientWidth>60).slice(0,9).map(e=>[e.tagName,e.className,e.clientWidth,e.scrollWidth])))
   if(!cards){
    const scroll=p.locator('.zf-history-scroll .c2-column-scroll')
    await scroll.focus()
    await p.keyboard.press('End')
    assert.ok(await scroll.evaluate(el=>el.querySelector('.zf-history-lots thead th:last-child').getBoundingClientRect().right<=el.getBoundingClientRect().right+1))
    await capture('lot-actions-'+width,{width})
   }
   await toggle.focus()
   await p.keyboard.press('Enter')
   console.log('phase9 columns, lots and mobile',width,'ok',cards)
   if(width===720)await zoom(1)
  }
  await session.detach()
  assert.deepEqual(results.filter(r=>Math.abs(r.page)>1||Math.abs(r.main)>1).map(r=>r.name),[])
 }else{
 await p.setViewportSize({width:390,height:844})
 await p.getByRole('button',{name:'AssistZF',exact:true}).click()
 await p.getByLabel('Ask AssistZF').waitFor()
 await p.locator('#zf-assistant-panel').evaluate(async e=>{await Promise.all(e.getAnimations().map(a=>a.finished))})
 await capture('assistant-open',{theme:'initial'})
 await p.keyboard.press('Escape')
 await p.getByLabel('Ask AssistZF').waitFor({state:'hidden'})
 for(const theme of ['light','dark']){
  await p.setViewportSize({width:1440,height:960})
  const dark=await p.evaluate(()=>document.documentElement.classList.contains('dark'))
  if(dark!==(theme==='dark')){await btn('Switch to '+theme+' theme').click();await p.waitForTimeout(600)}
  const widths=JSON.parse((theme==='light'&&process.env.ZF_PHASE9_LIGHT_WIDTHS)||process.env.ZF_PHASE9_WIDTHS||"[1920,1440,1024,768,390,320]")
  for(const width of widths){
   await p.setViewportSize({width,height:width<500?844:1000})
   await p.waitForTimeout(250)
   for(const id of sections){
    if(theme==='light' && width!==320 && process.env.ZF_PHASE9_RESUME_CHARTS==='1' && id!=='charts') continue
    await go(id)
    const r=await capture(`${theme}-${width}-${id}`,{theme,zoom:1})
    assert.ok(Math.abs(r.page)<=1,`page overflow ${theme} ${width} ${id}: ${r.page}`)
    assert.ok(r.main===null||Math.abs(r.main)<=1,`main overflow ${theme} ${width} ${id}: ${r.main}`)
   }
   console.log('phase9',theme,width,'ok')
  }
  await p.setViewportSize({width:1440,height:960})
  await zoom(2)
  await p.keyboard.press('Control+k')
  await p.locator('.symbol-field input:focus').waitFor()
  await p.keyboard.press('Tab')
  assert.ok(await p.locator('.symbol-field button:focus').count())
  await p.keyboard.press('Shift+Tab')
  await p.keyboard.press('Escape')
  await p.locator('.c2-search:focus').waitFor()
  await p.locator('.symbol-field').waitFor({state:'detached'})
  for(const id of sections){
   await p.keyboard.press('Control+k')
   await p.locator('.symbol-field input:focus').waitFor()
   await p.keyboard.type(labels[id])
   await p.keyboard.press('ArrowUp')
   await p.keyboard.press('Enter')
   await p.locator('.shell[data-section="'+id+'"] #section-title:focus').waitFor()
   await p.waitForTimeout(500)
   const r=await capture(theme+'-zoom200-'+id,{theme,zoom:2,keyboard:true})
   assert.equal(r.width,720)
   assert.equal(r.dpr,2)
   assert.ok(Math.abs(r.page)<=1&&Math.abs(r.main)<=1)
  }
  await zoom(1)
  console.log('phase9',theme,'zoom and keyboard ok')
 }
 // Refresh control: spins only in flight, then settles.
 await p.setViewportSize({width:1440,height:960})
 await go('overview')
 const refresh=btn('Refresh prices')
 await refresh.click()
 await p.locator('.c2-refresh:not([data-phase=loading])').waitFor()
 console.log('refresh phase',await p.locator('.c2-refresh').getAttribute('data-phase'))
 // Accent: persists across reload and leaves profit/loss untouched.
 const before=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--profit'))
 await p.getByRole('button',{name:/Accent colour/}).click()
 await p.getByRole('radio',{name:'Teal'}).click()
 await p.reload();await p.locator('.shell[data-section="overview"] .zf-hero').waitFor()
 const accent=await p.evaluate(()=>[document.documentElement.dataset.accent,getComputedStyle(document.documentElement).getPropertyValue('--profit')])
 assert.equal(accent[0],'teal');assert.equal(accent[1],before)
 await capture('accent-teal-overview',{theme:'current',zoom:1})
 await p.getByRole('button',{name:/Accent colour/}).click()
 await p.getByRole('radio',{name:'Steel blue'}).click()
 console.log('accent persisted, profit token unchanged')
 // Reduced motion: no running spin animation on refresh.
 await p.emulateMedia({reducedMotion:'reduce'})
 await go('overview')
 assert.equal(await p.locator('.c2-refresh svg').evaluate(e=>getComputedStyle(e).animationName),'none')
 }
 assert.equal(blocked.size,0,'blocked origins: '+[...blocked])
 assert.deepEqual(errors,[])
 console.log('phase9 complete',results.length,'captures')
}finally{
 writeFileSync(`${out}/results.json`,JSON.stringify({hosts:[...hosts],blocked:[...blocked],errors,results},null,1))
 console.log('origins',[...hosts],'blocked',blocked.size,'exceptions',errors.length)
 await context.close()
}
