import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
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
p.setDefaultTimeout(20000)
p.on('pageerror',e=>errors.push(e.name))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().includes('Content Security Policy')?'CSP':m.text().slice(0,45))})
const dir=resolve('docs/baseline-screenshots')
const shot=async name=>{await p.waitForTimeout(600);await p.screenshot({path:dir+'/'+name+'-'+p.viewportSize().width+'.png'})}
const body=()=>p.locator('body').innerText()
const login=async name=>{
 await p.locator('input[type=email]').fill(name+'@example.invalid')
 await p.locator('input[type=password]').fill(process.env.ZF_LOCAL_PASSWORD)
 await p.locator('button[type=submit]').click()
 await p.waitForURL(origin+'/',{timeout:12000})
 await p.waitForTimeout(1800)
}
const btn=name=>p.getByRole('button',{name,exact:true}).first()
const click=async name=>btn(name).click({timeout:3000})
const nav=async name=>{
  const label=name==='Portfolio'?'Holdings':name
  if(await btn('Open navigation').isVisible())await btn('Open navigation').click()
  await p.locator('.zf-nav-item:visible').filter({hasText:label}).first().click()
  await p.getByRole('heading',{level:1,name:label,exact:true}).waitFor()
  await p.waitForTimeout(350)
}
const results=[]
const log=(label,x)=>{results.push([label,x]);console.log('CHECK',label,JSON.stringify(x))}
const storage=()=>p.evaluate(async()=>({local:localStorage.length,session:sessionStorage.length,db:(await indexedDB.databases()).length,sw:(await navigator.serviceWorker.getRegistrations()).length,caches:(await caches.keys()).length}))
try{
 await p.goto(origin+'/login',{waitUntil:'domcontentloaded'})
 await p.waitForSelector('input[type=email]')
 if(process.argv.includes('--trade')){
 const nums=p.locator('[role=dialog] input[type=number]')
 await login('empty')
 await nav('History')
 await nav('Portfolio')
 if(!await btn('Actions for ZFNEW').isVisible()){
 await click('Add Trade')
 await p.getByPlaceholder('e.g. RELIANCE',{exact:true}).fill('ZFNEW')
 await p.getByPlaceholder('e.g. Reliance Industries',{exact:true}).fill('ZFNEW')

 await nums.nth(0).fill('120')
 await nums.nth(1).fill('3')
 await click('Add Trade to Portfolio')
 await btn('Actions for ZFNEW').waitFor({timeout:6000})
 log('created',true)
 }
 await click('Actions for ZFNEW')
 await p.getByRole('menuitem',{name:'Edit',exact:true}).click()
 await nums.nth(2).waitFor(); await p.waitForTimeout(750); log('dialog', (await p.locator('[role=dialog]').innerText()).slice(0,75)); log('numbers',await nums.evaluateAll(ns=>ns.map(n=>n.value)))
 log('original quantity',await nums.nth(2).inputValue())
 await nums.nth(2).fill('4')
 await click('Save Changes')
 await p.waitForTimeout(2400)
 await p.reload()
 await btn('Account menu').waitFor()
 await nav('Portfolio')
 await btn('Actions for ZFNEW').waitFor({timeout:7000})
 await click('Actions for ZFNEW')
 await p.getByRole('menuitem',{name:'Edit',exact:true}).click()
 await nums.nth(2).waitFor(); await p.waitForTimeout(750); log('dialog', (await p.locator('[role=dialog]').innerText()).slice(0,75)); log('numbers',await nums.evaluateAll(ns=>ns.map(n=>n.value)))
 log('edited-after-refresh',await nums.nth(2).inputValue())
 if(await nums.nth(2).inputValue()!=='4')throw Error('Edit did not persist')
 await p.keyboard.press('Escape')
 }else{
 log('before',await storage())
 const sizes=[[1440,960],[1024,900],[390,844]]
 for(const [width,height] of sizes){await p.setViewportSize({width,height});await shot('login')}
 await p.setViewportSize({width:1440,height:960})
 await login('sample')
 await p.getByText('ZFALPHA',{exact:true}).first().waitFor()
 log('after',await storage())
 log('cookies',(await context.cookies()).length)
 await p.reload()
 await p.getByText('ZFALPHA',{exact:true}).first().waitFor()
 log('refresh',true)
 for(const [width,height] of sizes){
  await p.setViewportSize({width,height})
  for(const name of ['Dashboard','Portfolio','Trades','History','Journal','Charts','Sectors','Performance','Watchlist','Alerts','News Feed','AI Insights','Export']){
   try{
    await nav(name)
    const text=await body()
    log(width+name,text.includes('ZFALPHA')?'alpha':text.includes('ZFDELTA')?'delta':text.includes('ZFGAMMA')?'gamma':'screen')
    await shot(name.toLowerCase().replace(' ','-'))
    if(name==='History'&&width===1440){
     await click('7 Days')
     log('filter', (await body()).includes('No completed trades in this period'))
     await click('All Time')
     log('all-time',(await body()).includes('ZFGAMMA'))
    }
    if(name==='Portfolio'){
     if(width===1440)log('portfolio',text.slice(160,430))
     if(await btn('Add Trade').isVisible()){await click('Add Trade');await shot('add-trade');await p.keyboard.press('Escape');await p.waitForTimeout(300)}
    }
   }catch(e){log('FAIL '+width+name,e.message.slice(0,65));await p.keyboard.press('Escape')}
  }
  await nav('Dashboard')
  await click('Account menu')
  await shot('account')
  await p.keyboard.press('Escape')
  if(await p.getByRole('menuitem').first().isVisible())await click('Account menu')
 }
 await p.setViewportSize({width:1440,height:960})
 await nav('Portfolio')
 log('buttons',await p.locator('button:visible').evaluateAll(bs=>bs.map(b=>b.innerText||b.getAttribute('aria-label')).slice(-28)))
 await click('Account menu')
 await p.getByRole('menuitem',{name:'Sign out'}).click()
 await p.waitForTimeout(1300)
 log('logout',!(await body()).includes('ZFALPHA'))
 await p.goto(origin+'/login')
 await login('empty')
 log('empty',!(await body()).includes('ZFALPHA') && !(await body()).includes('ZFNEW'))
 await shot('empty')
 if(blocked.size || results.some(([k,v])=>k.startsWith('FAIL') || v===false))throw Error('Baseline checks failed')
 }
}finally{
 log('network',[...hosts]);log('blocked',[...blocked]);log('errors',[...new Set(errors)].slice(0,8))
 writeFileSync(process.argv.includes('--trade')?'.zf/trade.json':'.zf/results.json',JSON.stringify(results))
 await browser.close()
}
