// Reuse the offline app bundler and XLSX upload adapter only. New observations and flows below.
const fs=require('fs'),src=fs.readFileSync(__dirname+'/../phase10.9g-stage2/browser.cjs','utf8')
const boot=src.slice(0,src.indexOf('for(const seq of')).replace("write('browser-verification',result)","void 0")
const program=async function(){
 const prefix=process.argv[2]||'fresh',observations=[],visual=[],trace=[],aliases=['SellValue','SoldValue','SalesValue','SaleValue']
 const record=()=>write(prefix,{observations,visual,trace,exports,issues,stored})
 const snapshot=()=>page.evaluate(()=>window.localSnapshot.stocks.map(r=>[r.ticker,r.quantity,r.status,r.statementBasis,r.statementValue,r.statementCost,r.statementPnl,r.statementControl,r.entryDate||null,r.exitPrice]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))))
 async function cycle(seq,k){
 const a=await snapshot();await page.reload();await inject(page)
 await page.waitForFunction(n=>window.localSnapshot.stocks.length===n,a.length)
 const b=await snapshot(),hash=r=>require('crypto').createHash('sha256').update(JSON.stringify(r)).digest('hex')
 trace.push({seq,k,count:b.length,before:hash(a),after:hash(b),hero:b.filter(r=>r[0]==='HEROMOTORS'),sale:b.length===1?b[0]:null});record()
 }
 async function show(section,theme='light'){
 await page.evaluate(([s,t])=>{window.theme=t;window.render(s)},[section,theme]);await page.waitForTimeout(650)
 }
 const csv=async(header,data)=>{
 await btn('Import CSV/XLSX').click()
 await page.locator('input[type=file]').setInputFiles({name:'sample.csv',mimeType:'text/csv',buffer:Buffer.from(header+'\r\n'+data)})
 return page.getByRole('dialog')
 }
 if(prefix.startsWith('visual')){
 const sizes=[1440,320,390,768,1024,1920,720]
 for(const width of sizes){
 let native
 if(width===720){
 const profile=fs.mkdtempSync(path.join(require('os').tmpdir(),'zf-audit-zoom-'))
 fs.mkdirSync(path.join(profile,'Default'))
 fs.writeFileSync(path.join(profile,'Default','Preferences'),JSON.stringify({partition:{default_zoom_level:{x:Math.log(2)/Math.log(1.2)}}}))
 native=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:true,viewport:null,args:['--window-size=1456,1048','--disable-background-networking']})
 page=native.pages()[0]
 }else page=await browser.newPage({viewport:{width,height:width<500?844:960}})
 await prepare(page);await page.emulateMedia({reducedMotion:'reduce'})
 await load('zerodha',false,true);await cycle('visual','Z')
 await load('groww',true,true);await cycle('visual','I')
 for(const theme of ['light','dark']){
 for(const section of ['overview','holdings']){
 await show(section,theme)
 const metrics=await page.evaluate(()=>{
 const root=document.documentElement,m=document.querySelector('main'),rect=s=>document.querySelector(s).getBoundingClientRect().left
 const colors={}
 for(const id of ['teal','ember','emerald','violet','rose','blue']){window.accent(id);colors[id]=getComputedStyle(root).getPropertyValue('--primary')}
 return {width:innerWidth,dpr:devicePixelRatio,actualTheme:root.className,overflow:root.scrollWidth-innerWidth,main:m.scrollWidth-m.clientWidth,heads:m.querySelectorAll('h1,h2').length,clipped:[...m.querySelectorAll('h1,h2')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+1).length,gutter:Math.abs(rect('.shell-header')-rect('.c2-page')),colors,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,warning:m.innerText.includes('Needs reconciliation')}
 })
 visual.push({width,theme,section,...metrics});record()
 if(width===1440||width===320)await page.screenshot({path:path.join(__dirname,prefix+'-'+theme+width+section+'.png')})
 }
 const dialog=await load('groww',true,false)
 const copy=dialog.getByText('We import confirmed trades.',{exact:false}).first()
 await copy.scrollIntoViewIfNeeded();await page.keyboard.press('Tab')
 const info=await dialog.evaluate(d=>{const e=document.activeElement,s=getComputedStyle(e),r=e.getBoundingClientRect();return {warning:d.innerText.includes('144 reported units'),overflow:d.scrollWidth-d.clientWidth,inside:d.contains(e),visible:r.bottom>0&&r.top<innerHeight,focus:e.matches(':focus-visible'),outline:s.outline,shadow:s.boxShadow,description:!!document.getElementById(d.getAttribute('aria-describedby'))}})
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
 visual.push({section:'dialog',width,theme,...info,restored:await btn('Import CSV/XLSX').evaluate(e=>e===document.activeElement)});record()
 }
 await page.close();if(native)await native.close()
 }
 }else for(const seq of ['ZICI','ZCIC','ZII',...aliases]){
 page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}})
 await prepare(page)
 if(seq.startsWith('Z')){
 for(const k of seq){await load(k==='Z'?'zerodha':'groww',k==='I',true);await cycle(seq,k)}
 }else{
 const mixed=await csv('Ticker,Stock Name,Entry Price,CMP,Quantity,ISIN,'+seq,'RELIANCE,Reliance,83,90,3,INE002A01018,291')
 await mixed.getByText(/Ambiguous template and statement fields/).first().waitFor()
 observations.push({seq,mixedRejected:true,stored:(await snapshot()).length});record()
 await page.keyboard.press('Escape');await mixed.waitFor({state:'hidden'})
 const dialog=await csv('Symbol,Quantity,Buy Price,Exchange,'+seq,'RELIANCE,3,83,NSE,291')
 const broker=dialog.getByRole('combobox').first(),prior=await broker.inputValue()
 await broker.selectOption('zerodha');await dialog.getByRole('combobox').last().selectOption('NSE')
 const submit=dialog.getByRole('button',{name:/^Import 1 Trade/});await submit.waitFor()
 observations.push({seq,prior,preview:await dialog.innerText()});record()
 await submit.click();await dialog.waitFor({state:'hidden'});await cycle(seq,'sale')
 }
 for(const section of ['holdings','overview','history','export']){
 await show(section);observations.push({seq,section,text:(await page.locator('main').innerText()).slice(0,800)});record()
 if(section==='export')for(const mode of ['Raw stored records','Reconciled ledger']){
 await btn(mode).click()
 for(const format of ['XLSX','CSV']){
 const [dl]=await Promise.all([page.waitForEvent('download'),btn('Export '+format).click()])
 const file=prefix+'-'+seq+'-'+mode.split(' ')[0]+'.'+format.toLowerCase()
 await dl.saveAs(path.join(__dirname,file));exports.push({seq,mode,format,file});record()
 }}
 }
 await page.close()
 }
}
new Function('require','__dirname',boot+'await ('+program.toString()+')()}finally{await browser.close()}}run().catch(e=>{console.error(e.message.slice(0,450));process.exitCode=1})')(require,__dirname)
