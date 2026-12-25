// Phase 10.5 independent browser verification launcher.
// Read-only against application code; loopback emulators only; writes to docs/audits/phase10.5/rendered/.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

const probe=async()=>{
if(process.env.ZF_THEME==='accents'){
 const evidence=[]
 await p.setViewportSize({width:1440,height:960})
 for(const theme of ['light','dark']){
  if(await p.evaluate(()=>document.documentElement.classList.contains('dark'))!==(theme==='dark'))await btn('Switch to '+theme+' theme').click()
  for(const section of ['overview','holdings']){
   await go(section)
   await p.getByRole('button',{name:/Accent colour/}).click()
   const choices=p.locator('.c2-accent-option')
   assert.equal(await choices.count(),6)
   const results=[]
   for(let i=0;i<6;i++){
    const choice=choices.nth(i)
    await choice.click()
    await p.waitForTimeout(350)
    assert.equal(await choice.getAttribute('aria-checked'),'true')
    const state=await p.evaluate(()=>{
     const style=getComputedStyle(document.documentElement),main=document.querySelector('main')
     return {dark:document.documentElement.classList.contains('dark'),value:main.innerText.includes('5,570'),primary:style.getPropertyValue('--primary'),
      pnl:['--profit','--loss'].map(x=>style.getPropertyValue(x)),overflow:document.documentElement.scrollWidth-innerWidth,
      width:main.clientWidth,rows:[...main.querySelectorAll('tr')].filter(x=>x.offsetWidth).map(x=>x.offsetHeight)}
    })
    const id=await choice.getAttribute('data-id')
    results.push({id,...state})
    evidence.push({section,theme,id,...state})
    writeFileSync(out+'/accents.json',JSON.stringify(evidence,null,2))
    assert.equal(state.value,true)
    assert.equal(state.dark,theme==='dark')
    assert.equal(state.overflow,0)
    assert.deepEqual(state.pnl,results[0].pnl)
    assert.deepEqual(state.rows,results[0].rows)
    assert.equal(state.width,results[0].width)
   }
   assert.equal(new Set(results.map(r=>r.primary)).size,6)
   await p.screenshot({path:out+'/'+theme+'-'+section+'.png'})
   await p.keyboard.press('Escape')
  }
 }
 return
}
const views={}
const captureView=async(name)=>{
 await p.waitForTimeout(750)
 const panel=p.locator("main")
 await panel.waitFor()
 views[name]=await panel.evaluate(el=>({dark:document.documentElement.classList.contains("dark"),overflow:document.documentElement.scrollWidth-innerWidth,text:el.innerText,rows:[...el.querySelectorAll("tr")].filter(r=>r.offsetWidth).map(r=>[...r.cells].map(c=>c.innerText)),notices:[...el.querySelectorAll("[role=status]")].map(s=>s.innerText)}))
 await p.screenshot({path:out+'/'+name+'.png'})
 writeFileSync(out+'/views.json',JSON.stringify(views,null,2))
}
await p.setViewportSize({width:1920,height:1100})
const theme=process.env.ZF_THEME
if(await p.evaluate(()=>document.documentElement.classList.contains('dark'))!==(theme==='dark'))await btn('Switch to '+theme+' theme').click()
await go('overview')
await captureView('dashboard')
await go('holdings')
await captureView('holdings')
await btn('All positions').click()
await captureView('all')
const toggle=p.locator('.zf-history-toggle:visible')
for(let i=0;i<await toggle.count();i++){
 const row=toggle.nth(i)
 if(/JPL|OVER|REVIEW|RELIANCE|TWIN|DANGLING|REVISION/.test(await row.locator('xpath=ancestor::tr').innerText()))await row.click()
}
await captureView('expanded')
const next=p.getByRole('button',{name:'Next',exact:true})
if(await next.count() && await next.isEnabled()){
 await next.click()
 await captureView('all2')
 for(let i=0;i<await toggle.count();i++)await toggle.nth(i).click()
 await captureView('expanded2')
}
for(const id of ['analytics','charts','history','export']){await go(id);await captureView(id)}
for(const mode of ['reconciled','raw']){
 if(mode==='raw')await btn('Raw stored records').click()
 for(const ext of ['CSV','XLSX']){
 const download=p.waitForEvent('download',{timeout:18000})
 await btn('Export '+ext).click()
 await (await download).saveAs(out+'/'+mode+'.'+ext.toLowerCase())
 }
}
await p.reload()
await p.locator('.shell').waitFor()
await go('holdings')
await captureView('reloaded')
await p.setViewportSize({width:390,height:844})
await captureView('mobile')
}
registerHooks({
  load(url, context, next) {
    if(url.endsWith('/local/seed.mjs')) return {format:'module',shortCircuit:true,source:readFileSync(new URL(url),'utf8').replace('function value(v){','function value(v){if(v===null)return {nullValue:null};')};
 if(url.endsWith('/local/fixtures.mjs')){
 const rows=JSON.parse(readFileSync(process.env.ZF_OUT.endsWith('/before')?'docs/audits/phase10.5/before-ledger.json':'docs/audits/phase10.5/browser-ledger.json','utf8'))
 return {format:'module',shortCircuit:true,source:readFileSync(new URL(url),'utf8')+'\nsample.stocks='+JSON.stringify(rows)+';sample.executions=[];'}
 }
 if (!url.endsWith('/local/services.mjs') && !url.endsWith('/local/phase9.mjs')) return next(url, context);
    let source = readFileSync(new URL(url), 'utf8');
    if (url.endsWith('/local/services.mjs')) {
      source = source
        .replace("createServer({mode:'v2'})", "createServer({mode:'v2',server:{watch:null,hmr:false}})")
        .replace("['local/'+cmd+'.mjs']", "['--import'," + JSON.stringify(import.meta.url) + ",'local/'+cmd+'.mjs']")
        .replace("const dir=resolve('.zf')", "const dir=resolve('.zf','p105-rt-'+process.pid)");
    } else {
      source = source.replace(/const out=.*\n/, "const out=process.env.ZF_OUT\n");
      source = source.replace("resolve('.zf', 'zoom-control')", "resolve(process.env.HOME,'zoom-control')");
      source=source.replace("getByText('ZFALPHA',{exact:true}).first()","getByText('JPL',{exact:true}).first()"); source = source.slice(0, source.indexOf(' if(process.env.ZF_PHASE9_IMPORT_ONLY')) + ' await (' + probe.toString() + ')()\n' + source.slice(source.lastIndexOf('}finally{'));
    }
    return { format: 'module', shortCircuit: true, source };
  },
});
