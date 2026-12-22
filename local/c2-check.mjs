import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.ZF_PLAYWRIGHT)
import {createServer,request} from 'node:http'
import {connect} from 'node:net'
const sockets=new Set()
const proxy=createServer((req,res)=>{
 const u=new URL(req.url)
 if(u.hostname!=='127.0.0.1'||!['5197','9099','8188'].includes(u.port)){res.writeHead(403).end();return}
 u.port='1'+u.port
 const out=request(u,{method:req.method,headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)})
 out.on('error',()=>res.writeHead(502).end())
 req.pipe(out)
})
proxy.on('connect',(req,socket,head)=>{
 if(req.url!=='127.0.0.1:5197')return socket.destroy()
 const vite=connect(15197,'127.0.0.1',()=>{
   socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
   if(head.length)vite.write(head)
   socket.pipe(vite).pipe(socket)
 })
 vite.on('error',()=>socket.destroy())
 socket.on('close',()=>vite.destroy())
})
proxy.on('connection',s=>{sockets.add(s);s.on('close',()=>sockets.delete(s))})
await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve))
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const review=process.env.ZF_FLOWS==='review'
const dense=['motion','motionZoom','review','before','dense','denseZoom'].includes(process.env.ZF_FLOWS)
const phase8=['phase8a','phase8zoom'].includes(process.env.ZF_FLOWS)
const zoom=process.env.ZF_FLOWS==='phase8zoom'||process.env.ZF_FLOWS==='motionZoom'||process.env.ZF_FLOWS==='denseZoom'||process.env.ZF_FLOWS==='zoom'
const dir=resolve('.zf/zoom')
if(zoom){
 mkdirSync(dir,{recursive:true})
 writeFileSync(dir+'/manifest.json',JSON.stringify({manifest_version:3,name:'Local zoom check',version:'1.0',permissions:['tabs'],background:{service_worker:'worker.js'}}))
 writeFileSync(dir+'/worker.js','chrome.runtime.onInstalled.addListener(()=>{})')
}
const args=[...(review?['--start-maximized']:[]),'--proxy-server=http://127.0.0.1:'+proxy.address().port,'--proxy-bypass-list=<-loopback>','--disable-background-networking','--host-resolver-rules=MAP 127.0.0.1:5197 127.0.0.1:15197, MAP 127.0.0.1:9099 127.0.0.1:19099, MAP 127.0.0.1:8188 127.0.0.1:18188, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
const browser=zoom?await chromium.launchPersistentContext(resolve('.zf/node_modules/profile-'+Date.now()),{viewport:null,executablePath:resolve(process.env.ZF_CHROME,'../../../chromium-1254/chrome-win64/chrome.exe'),args:[...args,'--window-size=1440,960','--disable-extensions-except='+dir,'--load-extension='+dir]}):await chromium.launch({headless:!review,executablePath:review?resolve(process.env.ZF_CHROME,'../../../chromium-1254/chrome-win64/chrome.exe'):process.env.ZF_CHROME,args})
const context=zoom?browser:await browser.newContext({viewport:review?null:{width:1440,height:960},serviceWorkers:'block'})
const origin='http://127.0.0.1:5197'
const hosts=new Set(),errors=[],blocked=new Set()
await context.route('**/*',route=>{
 const u=new URL(route.request().url())
 if(![origin,'http://127.0.0.1:9099','http://127.0.0.1:8188'].includes(u.origin)){
  blocked.add(u.origin);return route.abort()
 }
 hosts.add(u.origin);return route.continue()
})
const p=context.pages()[0]||await context.newPage()
const setZoom=async factor=>{
 const w=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:8000})
 const actual=await w.evaluate(async factor=>{
   const [tab]=await chrome.tabs.query({active:true})
   await chrome.tabs.setZoom(tab.id,factor)
   return chrome.tabs.getZoom(tab.id)
 },factor)
 assert.equal(actual,factor)
 await p.waitForTimeout(420)
 console.log('zoom',actual,await p.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio,visualViewport.scale]))
}
const counts={}
p.on('console',m=>{if(m.type()==='error'){
 const key=m.location().url.includes('/@vite/client')?'vite client':m.text().includes('503')?'503':m.text().includes('WebSocket')?'ws':m.text().includes('401')?'401':m.text().includes('404')?'404':m.text().includes('vite')?'vite':m.text().includes('Warning')?'warning':'other'
 counts[key]=(counts[key]||0)+1
}})
p.setDefaultTimeout(15000)
p.on('pageerror',e=>errors.push(e.name))
const login=async name=>{
 await p.locator('input[type=email]').waitFor({timeout:45000})
 await p.locator('input[type=email]').fill(name+'@example.invalid')
 await p.locator('input[type=password]').fill(process.env.ZF_LOCAL_PASSWORD)
 await p.locator('button[type=submit]').click()
 await p.waitForURL(origin+'/')
 await p.waitForTimeout(1800)
}
const btn=name=>p.getByRole('button',{name,exact:true}).first()
const click=async name=>btn(name).click()
const shot=async name=>{
  await p.waitForTimeout(450)
  if(zoom){
    const c=await context.newCDPSession(p)
    const {data}=await c.send("Page.captureScreenshot",{fromSurface:true})
    writeFileSync('docs/screenshots/c2-integration/'+name+'.png',Buffer.from(data,'base64'))
    await c.detach()
    return
  }
  await p.screenshot({path:'docs/screenshots/c2-integration/'+name+'.png'})
}
const press=key=>p.keyboard.press(key)
const focused=()=>p.evaluate(()=>document.activeElement.getAttribute('aria-label')||document.activeElement.innerText)
const resize=async(width,height)=>{
  await p.setViewportSize({width,height})
  await p.waitForTimeout(220)
}
const title=name=>p.getByRole('heading',{level:1,name,exact:true}).waitFor()

try{
 await p.goto(origin+'/login',{waitUntil:'domcontentloaded',timeout:60000})
 await login(phase8||dense||process.env.ZF_FLOWS==='phase7a'?'review':'sample')
 if(dense)await p.getByText('ZFCREST',{exact:false}).first().waitFor().catch(async error=>{
   await p.screenshot({path:'.zf/review-start.png'})
   throw error
 })
 await title('Dashboard')
 console.log('authenticated',await p.locator('body').innerText().then(t=>t.includes(process.env.ZF_FLOWS==='phase7a'?'INFY':(dense||phase8)?'ZFCREST':'ZFALPHA')))
 const motion=process.env.ZF_FLOWS?.startsWith('motion')
 if(motion)await (await import('./c2-motion.mjs')).verify({p,resize,shot,btn,click,press,zoom,setZoom})
 if(!motion&&dense&&!review){
   await p.emulateMedia({reducedMotion:'reduce'})
   await p.locator('.c2-skip').focus()
   await press('Enter')
   assert(await p.locator('main').evaluate(e=>e===document.activeElement))
   const content=await p.locator('main').innerText()
   for(const term of ['28 Jan','Within zone','No quote','Closed F&O results unavailable','Cost vs current value'])assert(content.includes(term),term)
   assert(!content.includes('undefined'))
   await click('Manage')
   await p.locator('[data-section="watchlist"]').waitFor()
   await p.goBack()
   await title('Dashboard')
   await click('View all')
   await p.locator('[data-section="holdings"]').waitFor()
   await p.goBack()
   await title('Dashboard')
 }
 if(review){
   console.log('Synthetic emulator portfolio ready. Close the review tab to stop.')
   await p.waitForEvent('close',{timeout:0})
 }
 const nav=async id=>{
   await p.evaluate(id=>{history.pushState({},'', '/?section='+id);dispatchEvent(new PopStateEvent('popstate'))},id)
   await p.locator('[data-section="'+id+'"]').waitFor()
   await p.waitForTimeout(240)
 }
 if(process.env.ZF_FLOWS==='phase7a')await (await import('./phase7a.mjs')).verify({p,click,btn,nav,resize,press})
 if(process.env.ZF_FLOWS==='flows')await (await import('./c2-flows.mjs')).flows({p,click,btn,nav,shot,resize,press})
 if(phase8)await (await import('./phase8a.mjs')).verify({p,context,zoom,setZoom,click,resize,nav})
 const problems=[]
 const aiOnly=process.env.ZF_FLOWS==='ai'
 if(!phase8&&!motion&&!review&&(dense||zoom||aiOnly||!process.env.ZF_FLOWS))for(const mode of ['light','dark']){
  if(zoom)await setZoom(1);else await resize(1440,960)
  if(await p.evaluate(()=>document.documentElement.classList.contains('dark'))!==(mode==='dark'))await click('Switch to '+mode+' theme')
  for(const [width,height] of zoom?[[712,430]]:dense?[[1920,1080],[1440,960],[1024,800],[390,844],[320,700]]:[[1440,960],[1024,800],[390,844],[320,700]]){
   if(zoom)await setZoom(2);else await resize(width,height)
   for(const id of dense?['overview']:aiOnly?['ai']:['overview','holdings','trades','history','journal','charts','sector','analytics','watchlist','alerts','news','ai','export']){
    await nav(id)
    const check=await p.evaluate(async()=>{
      const main=document.querySelector('main')
      const box=s=>document.querySelector(s).getBoundingClientRect()
      const top=box('.shell-header'),view=box('.c2-page')
      const errors=[]
      if(main.scrollLeft||main.scrollWidth>main.clientWidth||document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight)errors.push(['overflow',main.scrollLeft,main.scrollWidth,main.clientWidth,innerHeight,document.documentElement.scrollHeight,document.documentElement.scrollWidth,...[...main.querySelectorAll('*')].filter(el=>el.getBoundingClientRect().right>main.getBoundingClientRect().right-1).slice(0,6).map(e=>[e.tagName,String(e.className).slice(0,48),e.getBoundingClientRect().right])])
      if(Math.abs(view.right-top.right)>1||Math.abs(view.left-top.left)>1)errors.push('gutter')
      if([...document.querySelectorAll('.shell-header button,.shell-header h1,.c2-mobile button')].some(e=>e.getBoundingClientRect().right>innerWidth))errors.push('header')
      if(/NaN|Infinity/.test(main.innerText))errors.push('nonfinite')
      main.scrollTop=main.scrollHeight
      await new Promise(r=>requestAnimationFrame(r))
      if(top.top!==box('.shell-header').top||box('.c2-page').bottom>main.getBoundingClientRect().bottom+1)errors.push('scroll')
      main.scrollTop=0
      return errors
    })
    if(dense){
      const label=(process.env.ZF_FLOWS==='before'?'before-':'review-')+width+'-'+mode
      console.log(label,await p.locator('.shell-header').boundingBox())
      await shot(label)
      if(width===1440||width===1920||width===390){
        await p.locator('#zf-sector-title').evaluate(e=>e.scrollIntoView({block:'center'}))
        await shot(label+'-allocation')
      }
      if(width===1440||width===390){
        await p.locator('main').evaluate(e=>e.scrollTop=e.scrollHeight)
        await shot(label+'-end')
      }
      if(check.length)problems.push([label,...check])
      continue
    }
    if(!zoom&&width===1440&&mode==='dark'&&id==='overview')await shot('dashboard')
    if(id==='ai'){
      const exposure=btn('View exposure')
      const box=await exposure.boundingBox()
      assert(box&&box.height>=44&&box.width>=44)
      const colors=await exposure.evaluate(e=>[getComputedStyle(e).color,getComputedStyle(e).backgroundColor,getComputedStyle(document.querySelector('.c2-observations h2')).color])
      console.log('exposure',mode,width,colors)
      assert.equal(colors[2],'rgb(255, 255, 255)')
    }
    if(zoom&&id==='overview')await shot('zoom-'+mode)
    if(check.length)console.log("diagnose",JSON.stringify(check));if(check.length)problems.push([id,width,mode,...check])
    if((width===1440&&mode==='light'||width===320&&mode==='dark'||width===390&&mode==='light'||width===1024&&mode==='dark')&&['overview','holdings','watchlist','journal','alerts','charts','ai','export','analytics'].includes(id)){
      await p.screenshot({path:'docs/screenshots/c2-integration/'+id+'-'+width+'.png'})
    }
   }
   console.log('matrix',mode,width,problems.slice())

  }
 }
 assert.deepEqual(problems,[])
 assert.equal(errors.length+blocked.size,0)
}finally{console.log('origins',hosts,blocked,errors,counts);proxy.close();for(const s of sockets)s.destroy();await browser.close()}
process.exit(0)
