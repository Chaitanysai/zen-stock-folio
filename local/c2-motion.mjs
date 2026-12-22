import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'


// Capture only the signed-in synthetic scenario, at the timestamps Chromium paints.
async function record(p,name="phase5c"){
 const session=await p.context().newCDPSession(p)
 const frames=[]
 session.on('Page.screencastFrame',({data,metadata,sessionId})=>{
   frames.push([metadata.timestamp,Buffer.from(data,'base64')])
   void session.send('Page.screencastFrameAck',{sessionId})
 })
 await session.send('Page.startScreencast',{format:'jpeg',quality:86,maxWidth:1152,maxHeight:768})
 return async()=>{
   await session.send('Page.stopScreencast')
   await session.detach()
   console.log('recorded frames',frames.length)
   const ff=spawn(resolve(process.env.ZF_CHROME,'../../../ffmpeg-1013/ffmpeg-win64.exe'),
     ['-y','-loglevel','error','-f','image2pipe','-framerate','25','-vcodec','mjpeg','-i','pipe:0',
      '-an','-c:v','libvpx-vp9','-deadline','realtime','-cpu-used','6','-b:v','2400k','docs/screenshots/c2-integration/'+name+'.webm'],
     {windowsHide:true,stdio:['pipe','ignore','inherit']})
   const done=once(ff,'close')
   ff.stdin.on('error',()=>{})
   for(let i=0;i<frames.length;i++){
     const [time,data]=frames[i]
     const count=Math.round(25*((frames[i+1]?.[0]??time+.4)-frames[0][0]))-Math.round(25*(time-frames[0][0]))
     for(let n=0;n<count;n++)ff.stdin.write(data)
   }
   ff.stdin.end()
   const [code]=await done; console.log('encoder',code);assert.equal(code,0)
 }
}

export async function verify({p,resize,shot,btn,click,press,zoom,setZoom}){
 const wait=ms=>p.waitForTimeout(ms)
 const main=p.locator('main')
 const panel=p.locator('.symbol-panel')
 const input=p.getByLabel('Symbol or section')
 const closed=()=>panel.waitFor({state:'detached'})
 const go=async name=>{await click(name);await wait(510)}
 const check=async()=>{
   const [gap,overflow,offset,documentOverflow,headerShift,remaining]=await main.evaluate(async e=>{
     const header=()=>document.querySelector('.shell-header').getBoundingClientRect()
     const before=header()
     const y=e.scrollTop
     e.scrollTop=e.scrollHeight
     await new Promise(requestAnimationFrame)
     const rect=e.getBoundingClientRect()
     const result=[rect.top-header().bottom,e.scrollWidth-e.clientWidth,e.scrollLeft,document.documentElement.scrollWidth-innerWidth,header().top-before.top,document.querySelector('.c2-page').getBoundingClientRect().bottom-rect.bottom]
     e.scrollTop=y
     return result
   })
   console.log('geometry',await p.locator('h1').first().textContent(),gap,overflow,offset,documentOverflow,headerShift,remaining)
   assert(gap>=12&&gap<=24&&overflow===0&&offset===0&&documentOverflow<=0&&!headerShift&&remaining<=1)
 }
 const open=async(key=false)=>{
   if(key)await press('Control+k');else await click('Search portfolio')
   await input.waitFor()
   await wait(400)
   assert(await input.evaluate(e=>e===document.activeElement))
   assert.equal(await input.inputValue(),'')
   const a=await btn('Search portfolio').boundingBox(),b=await panel.boundingBox()
   console.log('anchor',a,b)
   assert(b.y>=a.y+a.height-1&&b.y<a.y+a.height+20&&b.x>=0)
   assert(await panel.evaluate(e=>e.getBoundingClientRect().right<=innerWidth&&e.getBoundingClientRect().bottom<=innerHeight))
 }
 if(zoom){
   await setZoom(2)
   await check()
   await open(true)
   await shot('phase5c-zoom')
   await press('Escape');await closed()
   return
 }
 await check()
 const finish=await record(p)
 await wait(400)
 console.log('capsules',await p.evaluate(()=>['.zf-nav-item','.c2-search','.shell-header .control-feedback:last-child','.zf-seg button'].map(s=>[s,document.querySelector(s)&&getComputedStyle(document.querySelector(s)).borderRadius])))
 await main.evaluate(e=>e.scrollTo({top:510,behavior:'smooth'}))
 await wait(750)
 const y=await main.evaluate(e=>e.scrollTop)
 assert(y>0)
 await click('Switch to dark theme')
 await wait(310)
 console.log('theme motion',await p.evaluate(()=>document.getAnimations().map(a=>a.animationName).filter(Boolean)))
 await wait(580)
 assert.equal(await main.evaluate(e=>e.scrollTop),y)
 await main.evaluate(e=>e.scrollTo({top:0,behavior:'smooth'}))
 await wait(850)
 await click('Switch to light theme');await wait(950)
 await open()
 await input.pressSequentially('ZF',{delay:140})
 await press('ArrowDown');await wait(350)
 assert.equal(await input.getAttribute('aria-activedescendant'),'symbol-1')
 await press('Enter');await closed()
 await p.locator('[data-section=holdings]').waitFor()
 await btn('Inspect ZFGRID').waitFor()
 assert(await p.locator('#section-title').evaluate(e=>e===document.activeElement))
 await wait(500)
 await click('Inspect ZFGRID')
 await wait(530)
 await press('Escape')
 await p.locator('.c2-inspector').waitFor({state:'detached'})
 await click('Watchlist')
 await wait(125)
 console.log('active motion',await p.evaluate(()=>document.getAnimations().map(a=>[a.animationName||a.transitionProperty,a.effect.getTiming().duration]).filter(([name])=>['transform','c2-enter'].includes(name))))
 await wait(460)
 await go('Sectors');await go('Dashboard')
 await go('Invested');await go('Compare')
 await go('Collapse sidebar')
 await go('Holdings')
 await go('Expand sidebar')
 await go('Dashboard')
 await click('Add Trade')
 await p.locator('#trade-quantity').waitFor()
 console.log('dialog duration',await p.locator('[role=dialog]').last().evaluate(e=>getComputedStyle(e).animationDuration))
 await wait(600)
 await press('Escape')
 await p.locator('#trade-quantity').waitFor({state:'detached'})
 await wait(360)
 await finish()
 await shot('phase5c-light')
 await open(true);await shot('phase5c-search')
 await press('Escape');await closed()
 assert(await btn('Search portfolio').evaluate(e=>document.activeElement===e))
 await open()
 await p.locator('#section-title').click()
 await closed()
 await click('Invested')
 await click('Switch to dark theme');await wait(900)
 assert.equal(await btn('Invested').getAttribute('aria-pressed'),'true')
 await click('Compare')
 await shot('phase5c-dark')
 await main.evaluate(e=>e.scrollTop=580)
 await shot('phase5c-scroll')
 await p.evaluate(()=>{
   const t=document.querySelector('button:has(.lucide-sun)')
   t.click();t.click();t.click()
 })
 await wait(900)
 assert(await p.evaluate(()=>document.documentElement.classList.contains('light')))
 await click('Switch to dark theme');await wait(900);await p.reload()
 await p.locator('.zf-hero').waitFor()
 assert(await p.evaluate(()=>document.documentElement.classList.contains('dark')))
 console.log('themes and search passed')
 for(const name of ['Holdings','Trades','History','Journal','Charts','Sectors','Performance','Watchlist','Alerts','News Feed','AI Insights','Export','Dashboard']){
   await go(name)
   await p.getByRole('heading',{name,level:1,exact:true}).waitFor()
   await check()
 }
 await p.goBack();await p.locator('[data-section=export]').waitFor()
 await p.goForward();await p.locator('[data-section=overview]').waitFor()
 for(const name of ['Holdings','Trades','Dashboard'])await click(name)
 await wait(220)
 await click('Collapse sidebar')
 await wait(460)
 await go('Holdings')
 await check()
 await p.getByLabel('Find holding').fill('LEAF')
 await click('Switch to light theme');await wait(900)
 assert.equal(await p.getByLabel('Find holding').inputValue(),'LEAF')
 await click('Switch to dark theme');await wait(900)
 await click('Expand sidebar');await go('Dashboard')
 await resize(390,780)
 const finishMobile=await record(p,'phase5c-mobile')
 await wait(350)
 await go('Holdings')
 await p.locator('.c2-ticker').first().click()
 await wait(550)
 await press('Escape')
 await p.locator('.c2-inspector').waitFor({state:'detached'})
 await go('Watch')
 await go('Home')
 await open()
 await wait(350)
 await press('Escape');await closed()
 await wait(400)
 await finishMobile()
 await shot('phase5c-mobile')
 await resize(1440,960)
 await wait(500)
 await p.emulateMedia({reducedMotion:'reduce'})
 await click('Switch to light theme')
 await go('Journal')
 assert.equal(await p.locator('.c2-page').evaluate(e=>getComputedStyle(e).animationName),'none')
 await go('Dashboard')
 for(const width of [1024,390,320]){
   await resize(width,width===320?610:800)
   await check()
   await open(true);await shot('phase5c-search-'+width)
   await input.fill('Crest Bank')
   await panel.getByRole('option').first().click();await closed()
   await p.locator('[data-section=holdings]').waitFor()
   await check()
   await go('Home')
 }
 console.log('routes, reduced motion and responsive passed')
}
