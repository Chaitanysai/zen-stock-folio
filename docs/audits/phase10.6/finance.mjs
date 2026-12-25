// Loopback demo-only financial audit. Reuse the verified browser transport.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
const probe=async()=>{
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
const challenge=out.includes('challenge')
if(challenge){
 await go('holdings')
 await captureView('stored')
 await btn('Import CSV/XLSX').click()
 const dialog=p.getByRole('dialog')
 const file=require('node:fs').readFileSync(process.env.AUDIT_DIR+'/template.csv')
 await dialog.locator('input[type=file]').setInputFiles({name:'positions.csv',mimeType:'text/csv',buffer:file})
 await p.waitForTimeout(900)
 views.preview={text:await dialog.innerText()}
 await p.screenshot({path:out+'/preview.png'})
 writeFileSync(out+'/views.json',JSON.stringify(views,null,2))
 await btn('Import 3 Trades').click()
 await dialog.waitFor({state:'hidden'})
 await p.reload()
 await p.locator('.shell').waitFor()
}
await go('overview')
await captureView('dashboard')
await go('holdings')
await captureView('holdings')
await btn('All positions').click()
await captureView('all')
const toggle=p.locator('.zf-history-toggle:visible')
for(let i=0;i<await toggle.count();i++){
 const row=toggle.nth(i)
 if(/JPL|OVER|REVIEW|RELIANCE|TWIN|DANGLING|REVISION|NODATE|BADSTATE|BROKEN/.test(await row.locator('xpath=ancestor::tr').innerText()))await row.click()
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
if(challenge){
 await go('trades')
 await p.getByText('F&O positions',{exact:false}).first().click()
 await captureView('derivatives')
}
await p.setViewportSize({width:390,height:844})
await captureView('mobile')
}
registerHooks({
  load(url, context, next) {
    if(url.endsWith('/local/seed.mjs')) return {format:'module',shortCircuit:true,source:readFileSync(new URL(url),'utf8').replace('function value(v){','function value(v){if(v===null)return {nullValue:null};')};
 if(url.endsWith('/local/fixtures.mjs')){
 const name=process.env.ZF_OUT.split(/[\\/]/).pop()
 const read=file=>JSON.parse(readFileSync(process.env.AUDIT_DIR+'/'+file+'.json','utf8'))
 const bad=name.startsWith('challenge')
 const rows=read(name==='supplied'?'../phase10.5/browser-ledger':bad?'stored':'custom')
 const fno=bad?read('derivatives'):[]
 return {format:'module',shortCircuit:true,source:readFileSync(new URL(url),'utf8')+'\nsample.stocks='+JSON.stringify(rows)+';sample.executions=[];sample.fnoTrades='+JSON.stringify(fno)+';'}
 }
 if (!url.endsWith('/local/services.mjs') && !url.endsWith('/local/phase9.mjs')) return next(url, context);
    let source = readFileSync(new URL(url), 'utf8');
    if (url.endsWith('/local/services.mjs')) {
      source = source
        .replace("createServer({mode:'v2'})", "createServer({mode:'v2',server:{watch:null,hmr:false}})")
        .replace("['local/'+cmd+'.mjs']", "['--import'," + JSON.stringify(import.meta.url) + ",'local/'+cmd+'.mjs']")
        .replace("const dir=resolve('.zf')", "const dir=resolve(process.env.ZF_PHASE9_TEMP,'p106-fin-'+process.pid)");
    } else {
      source = source.replace(/const out=.*\n/, "const out=process.env.ZF_OUT\n");
      source = source.replace("resolve('.zf', 'zoom-control')", "resolve(process.env.HOME,'zoom-control')");
      source=source.replace("getByText('ZFALPHA',{exact:true}).first()","getByText('JPL',{exact:true}).first()"); source = source.slice(0, source.indexOf(' if(process.env.ZF_PHASE9_IMPORT_ONLY')) + ' await (' + probe.toString() + ')()\n' + source.slice(source.lastIndexOf('}finally{'));
    }
    return { format: 'module', shortCircuit: true, source };
  },
});
