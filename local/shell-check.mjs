import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.ZF_PLAYWRIGHT)
const browser=await chromium.launch({executablePath:process.env.ZF_CHROME,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
const context=await browser.newContext({viewport:{width:1440,height:960},serviceWorkers:'block'})
const origin='http://127.0.0.1:5197'
const hosts=new Set(),errors=[],blocked=new Set()
await context.route('**/*',route=>{
 const u=new URL(route.request().url())
 if(![origin,'http://127.0.0.1:9099','http://127.0.0.1:8188'].includes(u.origin)){
  blocked.add(u.origin);return route.abort()
 }
 hosts.add(u.origin);return route.continue()
})
const p=await context.newPage()
p.setDefaultTimeout(30000)
p.on('pageerror',e=>errors.push(e.name))
const login=async name=>{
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
  await p.screenshot({path:'docs/screenshots/zf007b/'+name+'.png'})
}
const press=key=>p.keyboard.press(key)
const focused=()=>p.evaluate(()=>document.activeElement.getAttribute('aria-label')||document.activeElement.innerText)
const resize=async(width,height)=>{
  await p.setViewportSize({width,height})
  await p.waitForTimeout(220)
}
const title=name=>p.getByRole('heading',{level:1,name,exact:true}).waitFor()
const openMenu=async()=>{
  await btn('Account menu').focus()
  await press('Enter')
  await p.getByRole('menu').waitFor()
}
const dismiss=async label=>{
  await press('Escape')
  await p.waitForTimeout(200)
  assert.equal(await focused(),label)
}
const geometry=async()=>{
  const result=await p.evaluate(()=>{
    const rect=e=>e.getBoundingClientRect()
    const controls=[...document.querySelectorAll('.shell-header button,.shell-sidebar button,.shell-trade-slot button')].filter(e=>rect(e).width)
    return [document.documentElement.scrollWidth-innerWidth,
      controls.filter(e=>rect(e).width<44||rect(e).height<44||rect(e).right>innerWidth).map(e=>e.innerText||e.ariaLabel),
      document.querySelector('main').scrollWidth-document.querySelector('main').clientWidth]
  })
  if(result[0]||result[1].length||result[2]) console.log('geometry',p.viewportSize().width,await p.locator('h1').innerText(),result)
  assert.equal(result[0],0)
  assert.equal(result[2],0)
  assert.deepEqual(result[1],[])
}
const nav=async name=>{
  const visible=p.locator('.zf-nav-item:visible').getByText(name,{exact:true})
  if(!(await visible.count())){
    const quick=p.getByRole('button',{name:({Dashboard:'Home',Watchlist:'Watch'})[name]||name,exact:true})
    if(await p.locator('.shell-rail').isVisible() && await quick.count()) await quick.first().click()
    else {await click('Open navigation');await p.getByRole('dialog').getByRole('button',{name,exact:true}).click()}
  }else await visible.first().click()
  await title(name)
  await geometry()
  assert.equal(await p.getByRole('button',{name:'Add Trade',exact:true}).count(),1)
  const width=p.viewportSize().width
  if(width>=1200)assert.equal(await p.locator('.zf-nav-item[aria-current]').innerText(),name)
  else if(width>=768){
    const shortcut=p.locator('.shell-shortcut[aria-current],.shell-shortcut[data-selected=true]')
    const expected={Dashboard:'Home',Holdings:'Holdings',Trades:'Trades',Charts:'Charts',Watchlist:'Watch',Alerts:'Alerts'}
    assert.equal(await shortcut.innerText(),expected[name]||'Menu')
  }else{
    await click('Open navigation')
    assert.equal(await p.locator('.shell-drawer [aria-current]').innerText(),name)
    await click('Close navigation')
  }
}
try{
  await p.goto(origin+'/?section=holdings')
  await p.locator('a[href="/login"]').first().waitFor()
  assert.equal(await btn('Account menu').count(),0)
  await p.goto(origin+'/signup')
  await p.locator('input[type=email]').waitFor()
  await p.goto(origin+'/login')
  await login('sample')
  await p.getByText('ZFALPHA',{exact:true}).first().waitFor()
  console.log('Auth OK')
  for(const theme of ['light','dark']){
    if(theme==='dark'){
      await resize(1440,960)
      await click('Switch to dark theme')
      await p.reload()
      await title('Dashboard')
    }
    assert.equal(await p.locator('html').evaluate(el=>el.classList.contains('dark')),theme==='dark')
    for(const [width,height,device] of [[1440,960,'desktop'],[1024,900,'tablet'],[768,900],[390,844,'mobile'],[320,640],[320,420]]){
      await resize(width,height)
      await geometry()
      if(device)await p.evaluate(()=>document.activeElement.blur())
      if(device)await shot(device+'-'+theme)
      if(theme==='light'&&width===320&&height===640)await shot('narrow')
      await openMenu()
      if(width===1440&&theme==='light')await shot('account-menu')
      await press('ArrowDown')
      assert.ok(await p.locator('[role=menuitem]:focus').count())
      const box=await p.getByRole('menu').boundingBox()
      assert.ok(box.x>=0&&box.x+box.width<=width&&box.y+box.height<=height)
      await dismiss('Account menu')
      if(width<1200){
        await click('Open navigation')
        await btn('Close navigation').waitFor()
        if(theme==='light'&&[390,1024].includes(width))await shot(width===390?'mobile-drawer':'tablet-menu')
        assert.equal(await focused(),'Close navigation')
        await press('Shift+Tab')
        assert.equal(await focused(),'Export')
        await dismiss('Open navigation')
      }
      console.log('layout',theme,width,height)
    }
  }
  // The last drawer item and the submit control must be reachable on a short screen.
  await nav('Export')
  await click('Add Trade')
  const submit=btn('Add Trade to Portfolio')
  await submit.scrollIntoViewIfNeeded()
  await submit.click({trial:true})
  await dismiss('Add Trade')
  await nav('Dashboard')
  await click('Open navigation')
  await p.mouse.click(310,120)
  await p.getByRole('dialog').waitFor({state:'hidden'})
  assert.equal(await focused(),'Open navigation')
  await resize(1024,900)
  await click('Open navigation')
  await btn('Close navigation').waitFor()
  await resize(1440,960)
  await p.locator('.shell-drawer').waitFor({state:'hidden',timeout:3000})
  await p.locator('.shell-sidebar [aria-current]:focus').waitFor({timeout:3000})
  await p.evaluate(()=>window.scrollTo(0,320))
  assert.equal((await p.locator('.shell-header').boundingBox()).y,0)
  await p.evaluate(()=>window.scrollTo(0,0))
  await click('Collapse sidebar')
  await click('Expand sidebar')
  await btn('Refresh prices').focus()
  await press('Tab')
  assert.equal(await focused(),'Switch to light theme')
  await press('Tab')
  assert.equal(await focused(),'Account menu')
  await press('Tab')
  assert.equal(await focused(),'Add Trade')
  const refresh=p.waitForRequest(request=>request.url().startsWith(origin+'/api/quotes'))
  await click('Refresh prices')
  await refresh
  await click('Add Trade')
  await shot('add-trade')
  await click('Add Trade to Portfolio')
  await p.getByText('Missing fields',{exact:true}).waitFor()
  const ticker=p.getByPlaceholder('e.g. RELIANCE',{exact:true})
  await ticker.fill('ZFTEST')
  await resize(390,844)
  assert.equal(await ticker.inputValue(),'ZFTEST')
  await dismiss('Add Trade')
  for(const width of [1440,1024,768,390,320]){
    await resize(width,900)
    for(const name of ['Holdings','Trades','History','Journal','Charts','Sectors','Performance','Market Calendar','Watchlist','Alerts','News Feed','AI Insights','Brokers','Export','Dashboard'])await nav(name)
    console.log('15 sections',width)
  }
  await p.goto(origin+'/?section=trades&subtab=fno')
  await title('Trades')
  const selected=()=>p.locator('[role=tab][aria-selected=true]').getAttribute('id')
  assert.equal(await selected(),'zf-subtab-fno')
  await p.reload()
  await title('Trades')
  assert.equal(await selected(),'zf-subtab-fno')
  await p.locator('#zf-subtab-equity').click()
  await p.goBack()
  await p.waitForSelector('#zf-subtab-fno[aria-selected=true]')
  await p.goForward()
  await p.waitForSelector('#zf-subtab-equity[aria-selected=true]')
  await nav('History')
  await p.goBack()
  await title('Trades')
  await p.goForward()
  await title('History')
  console.log('Section and subtab history OK')
  await p.goto(origin+'/?section=invalid&subtab=fno')
  await title('Dashboard')
  await p.emulateMedia({reducedMotion:'reduce'})
  await click('Open navigation')
  assert.equal(await p.locator('.shell-drawer .zf-nav-item').first().evaluate(e=>getComputedStyle(e).transitionProperty),'none')
  await click('Close navigation')
  await openMenu()
  await p.getByRole('menuitem',{name:'Switch to light theme'}).click()
  await p.reload()
  await title('Dashboard')
  assert.ok(await p.locator('html.light').count())
  await openMenu()
  await p.getByRole('menuitem',{name:'Sign out'}).click()
  await btn('Account menu').waitFor({state:'hidden'})
  assert.equal(await p.getByText('ZFALPHA',{exact:true}).count(),0)
  assert.equal(blocked.size,0)
  assert.deepEqual(errors,[])
  console.log('History, motion and sign out OK')
}finally{
  console.log('origins',[...hosts],'blocked',blocked.size,'exceptions',errors)
  await browser.close()
}
