// Use the reviewed services.mjs launcher with ZF_RECOVERY=1 and ZF_SOURCE_ID.
// Run seed, theme-check, stop. Never reuse the historical screenshot directories.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync, writeFileSync, mkdirSync, realpathSync} from 'node:fs'
import {resolve, join, dirname} from 'node:path'
import {createHash} from 'node:crypto'

const origin='http://127.0.0.1:5197'
const allowed=new Set([origin,'http://127.0.0.1:9099','http://127.0.0.1:8188'])
const sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex')
const id=process.env.ZF_SOURCE_ID
assert.match(id,/^[a-f0-9]{64}$/)
const manifest=resolve('.zf/recovery',id+'.json')
assert.equal(sha(manifest),id)
const verify=()=> {
  for(const [f,h] of Object.entries(JSON.parse(readFileSync(manifest)).entries)) assert.equal(sha(f),h,f)
}
verify()
for(const [path,status,field,value] of [['local-health',200,'kv','ok'],['health',401],['quotes',503,'code','LOCAL_DISABLED']]){
  const r=await fetch(origin+'/api/'+path,{redirect:'error'})
  assert.equal(r.status,status)
  if(field) assert.equal((await r.json())[field],value)
}
const pw=process.env.ZF_PLAYWRIGHT, chrome=process.env.ZF_CHROME
const local=resolve(process.env.APPDATA,'..') // launcher redirects profile to .zf
assert.equal(local,process.cwd())
const cache=resolve(process.env.ZF_CACHE_ROOT)
assert.equal(realpathSync(pw),resolve(cache,'npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright'))
assert.equal(realpathSync(chrome),resolve(cache,'ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-win64/chrome-headless-shell.exe'))
assert.equal(sha(join(pw,'package.json')),'79cbf6dc4bc827679a64a9c491dcd5b8237f7eca67c9e33221a26c1285ca79da')
assert.equal(sha(chrome),'673a4ca752515970be319edf7997b03cc7a6f48c160eea5eb8d6d9048be2f755')
const {chromium}=createRequire(import.meta.url)(pw)
const folder=resolve('docs/screenshots/zf007a4c',String(Date.now()))
mkdirSync(dirname(folder),{recursive:true})
mkdirSync(folder)
const result={id,folder,shots:[],checks:[],origins:[],blocked:[],errors:[]}
const save=()=>writeFileSync(join(folder,'results.json'),JSON.stringify(result,null,2))
const check=(label,value)=>{result.checks.push([label,value]);save()}
const browser=await chromium.launch({executablePath:chrome,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
const sizes=[[1440,960],[1200,900],[1024,900],[768,1024],[390,844],[320,740]]
let p,ctx,fixture='login'
const wait=ms=>p.waitForTimeout(ms)
const btn=name=>p.getByRole('button',{name,exact:true}).first()
const press=k=>p.keyboard.press(k)
const dialog=()=>p.getByRole('dialog').first()
const html=()=>p.locator('html').getAttribute('class')
const open=async (theme,legacy=null,os='dark',deny=false)=>{
  if(ctx) await ctx.close()
  ctx=await browser.newContext({colorScheme:os,serviceWorkers:'block',viewport:{width:1440,height:960}})
  await ctx.route('**/*',route=>{
    const host=new URL(route.request().url()).origin
    if(!allowed.has(host)){result.blocked.push(host);return route.abort()}
    if(!result.origins.includes(host))result.origins.push(host)
    return route.continue()
  })
  await ctx.addInitScript(({theme,legacy,deny})=>{
    if(!sessionStorage.getItem('initialized')){
      sessionStorage.setItem('initialized','1')
      if(theme!==null)localStorage.setItem('theme',theme)
      if(legacy!==null)localStorage.setItem('zf-dark',legacy)
    }
    if(deny) Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}})
    window.framesSeen=[]
    const sample=()=>{
      if(document.body?.innerText.trim() && window.framesSeen.length<5) window.framesSeen.push(document.documentElement.className)
      if(window.framesSeen.length<5) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  },{theme,legacy,deny})
  p=await ctx.newPage()
  p.setDefaultTimeout(20000)
  p.on('pageerror',e=>result.errors.push('page:'+e.name))
  p.on('console',m=>{
    if(m.type()==='error')result.errors.push(m.text().includes('Content Security Policy')?'CSP':m.text().includes('AI analysis')?'AI disabled':m.text().includes('Failed to load resource')?'resource':'other console')
  })
  await p.goto(origin+'/login',{waitUntil:'domcontentloaded'})
  await p.waitForSelector('input[type=email]')
  await wait(180)
}
async function validateDialog(theme,width){
  const box=dialog()
  const submit=btn('Add Trade to Portfolio')
  await submit.click()
  const error=box.getByRole('group',{name:'Missing fields'})
  await error.waitFor()
  await wait(300)
  assert.equal(await p.getByText('Missing fields',{exact:true}).count(),1)
  const layout=await box.evaluate(n=>{
    const parts=['h2','button:last-child','label','[aria-labelledby="trade-error-title"]','button[type=submit]']
    return parts.map((sel,i)=>{
      const el=i===1?n.querySelector(':scope > button'):n.querySelector(sel)
      const r=el.getBoundingClientRect()
      return [r.top,r.bottom,r.width,r.height,el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]
    })
  })
  check(theme+' validation '+width,layout)
  assert.ok(layout.slice(0,4).every(x=>x[4]))
  assert.ok(layout[1][2]>=44&&layout[1][3]>=44)
  assert.ok(layout[3][0]>=layout[0][1]&&layout[3][0]>=layout[1][1]&&layout[3][1]<=layout[2][0])
  assert.ok(await error.evaluate(n=>n===document.activeElement))
  await shot('validation')
  await press('Tab')
  assert.ok(await box.evaluate(n=>n.contains(document.activeElement)))
  for(const field of [...await box.locator('input').all(),submit]){
    await field.focus()
    await field.evaluate(n=>n.scrollIntoView({block:'center'}))
    await wait(60)
    assert.ok(await field.evaluate(n=>{
      const r=n.getBoundingClientRect()
      return n===document.activeElement&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }))
  }
  check(theme+' reachable '+width,true)
  await box.evaluate(n=>n.scrollTo(0,0))
}
async function holdingsCheck(theme){
  for(const [width,height] of [[320,740],[390,844],[768,1024],[1024,900],[1440,960],[320,568]]){
    await p.setViewportSize({width,height})
    await nav('Portfolio')
    const help=p.locator('#broker-token-help')
    await help.waitFor()
    const prefix=height===568?'short':'portfolio'
    const geometry=()=>help.evaluate(n=>{
      const c=n.closest('section'),stack=c.parentElement,t=stack.lastElementChild
      return {guide:n.getBoundingClientRect().bottom,bottom:c.getBoundingClientRect().bottom,content:c.scrollHeight,visible:c.clientHeight,cardScroll:c.scrollTop,stackScroll:stack.scrollTop,stackMax:stack.scrollHeight-stack.clientHeight,x:document.documentElement.scrollWidth-innerWidth,table:[t.clientHeight,t.scrollHeight],tableTop:t.getBoundingClientRect().top}
    })
    await wait(450)
    await shot(prefix)
    check(theme+' '+prefix+width,await geometry())
    if(width===320){
      await help.hover({position:{x:4,y:4}})
      await p.mouse.wheel(0,600);await wait(450)
      await shot(prefix+'-wheel')
      check(theme+' '+prefix+' wheel'+width,await geometry())
    }
    const g=await geometry()
    assert.ok(g.content<=g.visible+1 && g.guide<=g.bottom && g.x===0 && g.tableTop>=g.bottom)
    assert.ok(g.table[1]<=g.table[0]+1)
    const last=btn('Actions for ZFGAMMA')
    check(theme+' wheel row '+height,await last.evaluate(n=>{const b=n.getBoundingClientRect();return n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}))
    for(const action of ['Import CSV/XLSX','Add Trade','Actions for ZFALPHA','Actions for ZFBETA','Actions for ZFGAMMA']){
      const el=btn(action)
      await el.evaluate(n=>n.scrollIntoView({block:'center'}))
      await wait(120)
      const hit=await el.evaluate(n=>{const b=n.getBoundingClientRect();return n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))})
      check(theme+' '+height+' '+action,hit)
      assert.ok(hit)
      if(hit && !action.startsWith('Actions')){
        await el.click();await dialog().waitFor();await wait(350);await press('Escape');await dialog().waitFor({state:'hidden'})
      }
    }
    await nav('Dashboard')
  }
  await p.setViewportSize({width:1440,height:960})
}
async function shot(name){
  if(!/^(portfolio|short|failure)/.test(name)) return
  if(['dashboard','focus','account','select','tooltip','dense','empty','reflow'].includes(name)) return
  if((name==='holdings'&&p.viewportSize().width!==320)||(['signin','signup','trade'].includes(name)&&p.viewportSize().width===1440)) return
  await wait(280)
  const theme=await html(),{width,height}=p.viewportSize()
  const file=join(folder,[name,theme,width].join('-')+'.png')
  const bytes=await p.screenshot()
  writeFileSync(file,bytes,{flag:'wx'})
  assert.equal(bytes.readUInt32BE(16),width)
  assert.equal(bytes.readUInt32BE(20),height)
  result.shots.push({file,width,height,fixture,theme,sha256:sha(file),id})
  save()
}
async function measure(label,selector){
  const values=await p.locator(selector).evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length).map(n=>{
    const c=getComputedStyle(n),r=n.getBoundingClientRect()
    const rgb=s=>s.match(/[\d.]+/g)?.map(Number)
    const lum=a=>a.slice(0,3).map(v=>v/255).reduce((sum,v,i)=>sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4),0)
    const ratio=(a,b)=>+((Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05)).toFixed(2)
    let bg=[255,255,255],stack=[]
    for(let e=n;e;e=e.parentElement) stack.unshift(rgb(getComputedStyle(e).backgroundColor))
    for(const a of stack) bg=bg.map((v,i)=>v+(a[i]-v)*(a[3]??1))
    return {el:n.tagName,role:n.getAttribute('role'),pressed:n.getAttribute('aria-pressed'),width:r.width,height:r.height,
      overflow:n.scrollWidth-n.clientWidth,fg:c.color,bg:c.backgroundColor,edge:c.borderTopColor,contrast:ratio(rgb(c.color),bg),
      edgeRatio:ratio(rgb(c.borderTopColor),bg),font:c.fontSize,outline:c.outlineWidth,shadow:c.boxShadow,
      opacity:c.opacity,filter:c.filter,animation:c.animationDuration,transition:c.transitionDuration}
  }))
  check(label,values)
  return values
}
async function login(name){
  fixture=name
  await p.locator('input[type=email]').fill(name+'@example.invalid')
  await p.locator('input[type=password]').fill(process.env.ZF_LOCAL_PASSWORD)
  await p.locator('button[type=submit]').click()
  await p.waitForURL(origin+'/');await btn('Account menu').waitFor()
  await wait(1800)
  if(name!=='empty')await p.getByText(name==='dense'?'ZFSYNA':'ZFALPHA',{exact:true}).first().waitFor()
}
const nav=async name=>{
  const label=name==='Portfolio'?'Holdings':name
  if(await btn('Open navigation').isVisible())await btn('Open navigation').click()
  await p.locator('.zf-nav-item:visible').filter({hasText:label}).first().click()
  await p.getByRole('heading',{level:1,name:label,exact:true}).waitFor()
  await p.waitForTimeout(350)
}
const focus=()=>p.evaluate(()=>document.activeElement.getAttribute('aria-label')||document.activeElement.tagName)
async function sampleCheck(label){
  const text=await p.locator('body').innerText()
  const flags=['ZFALPHA','ZFBETA','2.1K','2.0K','+5.0%','+₹100','+₹40','2 open positions','1 closed'].map(s=>text.includes(s))
  check(label,{flags,noNew:!text.includes('ZFNEW')})
  assert.ok(flags.every(Boolean)&&!text.includes('ZFNEW'))
}
try {
  console.log('Recovery run',folder)
  if(process.env.ZF_FOLLOWUP==='1'){
    for(const theme of ['light','dark']){
      await open(theme)
      await login('sample')
      if(process.env.ZF_HIT_CHECK==='1'){
        for(const [width,height] of [[320,740],[390,844],[720,480],[1440,960]]){
          await p.setViewportSize({width,height})
          await nav('Portfolio')
          if(width===320){
            const help=p.locator('#broker-token-help')
            await help.hover({position:{x:5,y:4}})
            await p.mouse.wheel(0,450)
            await wait(500)
            check(theme+' wheel',await help.evaluate(n=>{
              const card=n.closest('section')
              return [n.getBoundingClientRect().bottom,card.getBoundingClientRect().bottom,getComputedStyle(card).overflowY,card.scrollHeight,card.clientHeight,card.scrollTop]
            }))
          }
          const trigger=btn('Add Trade')
          await trigger.focus();await press('Enter');await dialog().waitFor();await wait(600)
          const targets=await measure(theme+' settled '+width,'[role=dialog] button,[role=dialog] input')
          assert.ok(targets.every(t=>t.height>=44&&t.width>=44))
          await dialog().getByRole('combobox').first().click()
          await p.getByRole('listbox').waitFor();await wait(600)
          const options=await measure(theme+' settled options '+width,'[role=option]')
          assert.ok(options.length>=2&&options.every(t=>t.height>=44))
          await press('Escape');await wait(350)
          const submit=btn('Add Trade to Portfolio')
          await submit.click()
          await p.locator('#trade-error-title').waitFor();await wait(350)
          await submit.evaluate(n=>n.scrollIntoView({block:'center'}))
          await submit.click({trial:true,timeout:3000})
          await shot('submit')
          await dialog().evaluate(n=>n.scrollTo(0,0))
          await dialog().getByRole('button',{name:'Close',exact:true}).click()
          await dialog().waitFor({state:'hidden'});await wait(300)
          check(theme+' close '+width,await trigger.evaluate(n=>n===document.activeElement))
          await nav('Dashboard')
        }
        continue
      }
      await nav('Charts')
      await wait(700)
      const range=btn('1 Day')
      await range.evaluate(n=>n.dataset.qaRange='selected')
      await measure(theme+' range','[data-qa-range]')
      check(theme+' range layers',await range.evaluate(n=>{
        const layers=[]
        for(let e=n;e;e=e.parentElement){
          const s=getComputedStyle(e)
          layers.push([s.opacity,s.backgroundColor,s.backgroundImage,s.filter,getComputedStyle(e,'::before').content,getComputedStyle(e,'::after').content])
        }
        return layers
      }))
      if(process.env.ZF_RANGE_ONLY!=='1') assert.ok(result.checks.at(-2)[1][0].contrast>=4.5)
      await shot('range')
      if(process.env.ZF_RANGE_ONLY==='1') continue
      const bar=p.locator('.recharts-bar-rectangle path').first()
      try {
        await bar.waitFor({timeout:5000})
        await bar.scrollIntoViewIfNeeded()
        await wait(1400);await bar.hover()
        await p.locator('.recharts-tooltip-wrapper .bg-popover').first().waitFor({timeout:4000})
        await shot('tooltip')
        await measure(theme+' tooltip','.recharts-tooltip-wrapper .bg-popover p')
      } catch(e){check(theme+' tooltip unavailable',e.name)}
      await nav('Portfolio')
      await btn('Add Trade').click()
      await dialog().waitFor()
      await wait(500)
      const opposite=theme==='light'?'dark':'light'
      await p.evaluate(value=>window.dispatchEvent(new StorageEvent('storage',{key:'theme',newValue:value})),opposite)
      await p.waitForSelector('html.'+opposite)
      await wait(750)
      await shot('switched')
      const [surface]=await measure(theme+' settled portal','[role=dialog]')
      check(theme+' portal parity',surface.bg===(opposite==='dark'?'rgb(36, 32, 68)':'rgb(255, 255, 255)'))
      await press('Escape');await wait(500)
      await p.evaluate(value=>window.dispatchEvent(new StorageEvent('storage',{key:'theme',newValue:value})),theme)
      await p.waitForSelector('html.'+theme)
      await nav('Dashboard')
      // Equivalent CSS viewport of a 1440 x 960 display at 200% browser zoom.
      await p.setViewportSize({width:720,height:480})
      await shot('reflow')
      await nav('Portfolio')
      await btn('Add Trade').click()
      await dialog().waitFor()
      await dialog().locator('input[type=date]').first().focus()
      await shot('reflow-form')
      await validateDialog(theme,720)
      await dialog().getByRole('button',{name:'Close',exact:true}).click()
      await dialog().waitFor({state:'hidden'})
      check(theme+' reflow',await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,!document.querySelector('[role=dialog]')]))
    }
  } else {
  for(const [stored,legacy,os,expected] of [[null,null,'dark','light'],[null,null,'light','light'],['bad',null,'dark','light'],['',null,'dark','light'],[null,'0','dark','light'],[null,'1','light','dark'],['bad','1','light','dark'],['dark','0','light','dark'],['light','1','dark','light'],['system','0','dark','dark']]){
    await open(stored,legacy,os)
    const reading=await p.evaluate(()=>[localStorage.getItem('theme'),window.framesSeen,getComputedStyle(document.body).backgroundColor])
    check('preference',[stored,legacy,os,expected,await html(),reading])
    assert.equal(await html(),expected)
    assert.equal(reading[2],expected==='dark'?'rgb(16, 15, 33)':'rgb(243, 244, 248)')
    if(stored==='system'){
      await p.emulateMedia({colorScheme:'light'});await p.waitForSelector('html.light')
      assert.equal(await p.evaluate(()=>localStorage.getItem('theme')),'system')
    }
  }
  try{await open(null,null,'dark',true);check('denied',await html())}catch(e){check('denied',e.name)}
  for(const theme of ['light','dark']){
    console.log('Testing',theme)
    fixture='login'
    await open(theme)
    for(const width of [320,390,1440]){
      await p.setViewportSize({width,height:width===320?740:width===390?844:960})
      for(const mode of ['Sign in','Create account']){
        const control=btn(mode)
        await control.focus()
        if(await control.getAttribute('aria-pressed')!=='true'){
          await wait(500)
          await press('Enter')
          await p.waitForURL(origin+(mode==='Sign in'?'/login':'/signup'))
        }
        await wait(500)
        assert.equal(await control.getAttribute('aria-pressed'),'true')
        await shot(mode==='Sign in'?'signin':'signup')
        const state=await measure(theme+' '+width+' '+mode,'button[aria-pressed]')
        assert.ok(state.find(x=>x.pressed==='true'&&x.contrast>=4.5))
      }
      await btn('Sign in').click();await p.waitForURL(origin+'/login');await wait(550)
    }
    await login('sample')
    await sampleCheck(theme+' initial')
    await holdingsCheck(theme)
    await press('Tab');await shot('focus')
    await measure(theme+' focus',':focus-visible')
    await btn('Account menu').focus();await press('Enter');await shot('account')
    await press('Escape');await wait(200)
    check(theme+' account escape',[await focus(),await p.getByRole('menu').isVisible()])
    if(await p.getByRole('menu').isVisible()) await btn('Account menu').click()
    for(const name of ['Dashboard','Portfolio','Trades','History','Journal','Charts','Sectors','Performance','Watchlist','Alerts','News Feed','AI Insights','Export']){
      await nav(name);check(theme+' nav',name)
    }
    await nav('Dashboard')
    for(const [width,height] of sizes){
      await p.setViewportSize({width,height})
      await shot('dashboard')
      check(theme+' width '+width,await p.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('.zf-hero').getBoundingClientRect().right]))
      await measure(theme+' dashboard '+width,'.zf-hero,.zf-hero .zf-kpi-val,.zf-hbtn,.zf-nav-item.active')
      if(![1440,390,320].includes(width))continue
      await nav('Portfolio')
      await shot('holdings')
      if(width===320){
        check(theme+' guidance',await p.getByText(/Generate a 24-hour API token/).first().evaluate(n=>{
          const a=[]
          for(let e=n.parentElement;e;e=e.parentElement){
            if(e.scrollHeight>e.clientHeight&&/auto|scroll/.test(getComputedStyle(e).overflowY)){
              const start=e.scrollTop
              e.scrollTop=e.scrollHeight
              a.push([e.className,e.scrollTop,n.getBoundingClientRect().bottom,e.getBoundingClientRect().bottom])
              e.scrollTop=start
            }
          }
          return a
        }))
      }
      await measure(theme+' disabled '+width,'button:disabled')
      check(theme+' scroll '+width,await p.evaluate(()=>Array.from(document.querySelectorAll('*')).filter(n=>n.scrollWidth>n.clientWidth+1&&/scroll|auto/.test(getComputedStyle(n).overflowX)).map(n=>{
        n.scrollLeft=n.scrollWidth;const end=n.scrollLeft;n.scrollLeft=0;return [end,n.scrollLeft]
      })))
      const add=btn('Add Trade')
      await add.focus();await press('Enter');await dialog().waitFor()
      await shot('trade')
      await measure(theme+' form '+width,'[role=dialog], [role=dialog] input,[role=dialog] button,[role=dialog] label')
      const combo=dialog().getByRole('combobox').first()
      await combo.focus();await press('Space');await p.getByRole('listbox').waitFor()
      await shot('select')
      await measure(theme+' list '+width,'[role=listbox],[role=option]')
      await press('Escape');await wait(350)
      if(width===1440){
        const opposite=theme==='dark'?'light':'dark'
        await p.evaluate(value=>window.dispatchEvent(new StorageEvent('storage',{key:'theme',newValue:value})),opposite)
        await p.waitForSelector('html.'+opposite)
        await wait(750);await measure(theme+' switched dialog','[role=dialog]')
        await p.evaluate(value=>window.dispatchEvent(new StorageEvent('storage',{key:'theme',newValue:value})),theme)
        await p.waitForSelector('html.'+theme)
      }else{
        const date=dialog().locator('input[type=date]').first()
        await date.fill('2026-01-06');await date.focus();await shot('date')
        await validateDialog(theme,width)
      }
      await press('Escape');await wait(500)
      if(await dialog().isVisible()){
        check(theme+' toast took first Escape '+width,true)
        await dialog().getByRole('button',{name:'Close',exact:true}).focus()
        await press('Escape')
      }
      await dialog().waitFor({state:'hidden'});await wait(250)
      check(theme+' dialog return '+width,await add.evaluate(n=>n===document.activeElement))
      await nav('Dashboard')
    }
    await p.setViewportSize({width:1440,height:960})
    await p.locator('html').evaluate(n=>n.style.zoom='2')
    await wait(350)
    await shot('zoom')
    check(theme+' CSS zoom 200%',await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.querySelector('.zf-hero').getBoundingClientRect().right]))
    await p.locator('html').evaluate(n=>n.style.zoom='')
    await p.emulateMedia({reducedMotion:'reduce'})
    await nav('Portfolio');await btn('Add Trade').click();await dialog().waitFor()
    await measure(theme+' reduced','[role=dialog],[role=dialog] button,.zf-tab-panel')
    check(theme+' running after 100ms',await p.evaluate(async()=>{await new Promise(r=>setTimeout(r,100));return document.getAnimations().filter(a=>a.playState==='running').length}))
    await press('Escape');await wait(300)
    const opposite=theme==='dark'?'light':'dark'
    await btn('Switch to '+opposite+' theme').click();await p.waitForSelector('html.'+opposite)
    await p.reload();await btn('Account menu').waitFor();assert.equal(await html(),opposite)
    check(theme+' persisted',await html())
  }

  for(const name of ['dense','empty']){
    await open('dark');await login(name);await shot(name)
    if(name==='dense')continue
    await nav('History');await nav('Portfolio')
    assert.equal(await btn('Actions for ZFNEW').isVisible(),false)
    await btn('Add Trade').click()
    await btn('Add Trade to Portfolio').click()
    await p.getByText('Missing fields',{exact:true}).first().waitFor()
    const nums=dialog().locator('input[type=number]')
    await p.getByPlaceholder('e.g. Reliance Industries',{exact:true}).fill('ZFNEW')
    const ticker=p.getByPlaceholder('e.g. RELIANCE',{exact:true})
    await p.route('**/api/**',async r=>{await new Promise(done=>setTimeout(done,1600));await r.fallback()})
    await ticker.fill('ZFNEW')
    await p.getByText(/Fetching live price/).first().waitFor()
    await shot('loading')
    await p.getByText(/Could not fetch price/).first().waitFor()
    await shot('error')
    assert.equal(await p.getByText('Missing fields',{exact:true}).count(),0)
    await dialog().locator('input[type=date]').first().scrollIntoViewIfNeeded()
    await p.unroute('**/api/**')
    await nums.nth(0).fill('120');await nums.nth(1).fill('3')
    const submit=btn('Add Trade to Portfolio')
    await submit.hover();await wait(220);await measure('hover','[role=dialog] button[type=submit]')
    await p.mouse.down();await wait(160);await measure('active','[role=dialog] button[type=submit]');await p.mouse.up()
    const edit=async()=>{
      await btn('Actions for ZFNEW').click()
      await p.getByRole('menuitem',{name:'Edit',exact:true}).click()
      await nums.nth(2).waitFor();await wait(700)
      return nums.nth(2).inputValue()
    }
    assert.equal(await edit(),'3');check('created quantity',3)
    await nums.nth(2).fill('4');await btn('Save Changes').click()
    await wait(2400);await p.reload();await btn('Account menu').waitFor();await nav('Portfolio')
    assert.equal(await edit(),'4');check('persisted quantity',4)
  }
  await open('dark');await login('sample');await sampleCheck('sample after trade')
  await btn('Account menu').click()
  await p.getByRole('menuitem',{name:'Sign out'}).click()
  await wait(850);check('signed out',!await p.getByText('ZFALPHA',{exact:true}).first().isVisible())
  }
  verify()
  assert.equal(result.blocked.length,0)
  result.complete=true
  console.log('Completed',result.shots.length)
} catch(e){
  if(p && !p.isClosed() && !await p.locator('input[type=password]').count()) await shot('failure').catch(()=>{})
  result.failure=[e.name,e.stack.split('\n').filter(l=>l.includes('theme-check.mjs')).slice(0,2)]
  console.error(result.failure)
  process.exitCode=1
} finally {
  save()
  await browser.close()
}
