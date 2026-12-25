// Phase 10.4 independent browser verification launcher.
// Read-only against application code; loopback emulators only; writes to docs/audits/phase10.4/rendered/.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

const probe=async()=>{
const views={}
const captureView=async(name)=>{
 await p.waitForTimeout(750)
 const panel=p.locator("main")
 await panel.waitFor()
 views[name]=await panel.evaluate(el=>({text:el.innerText,rows:[...el.querySelectorAll("tr")].filter(r=>r.offsetWidth).map(r=>[...r.cells].map(c=>c.innerText)),notices:[...el.querySelectorAll("[role=status]")].map(s=>s.innerText)}))
 await p.screenshot({path:out+'/'+name+'.png'})
 writeFileSync(out+'/views.json',JSON.stringify(views,null,2))
}
await p.setViewportSize({width:1920,height:1100})
await go('overview')
await captureView('dashboard')
await go('holdings')
await captureView('holdings')
await btn('All positions').click()
await captureView('all')
const toggle=p.locator('.zf-history-toggle:visible')
for(let i=0;i<await toggle.count();i++){
 const row=toggle.nth(i)
 if(/JPL|OVER|REVIEW|RELIANCE|TWIN/.test(await row.locator('xpath=ancestor::tr').innerText()))await row.click()
}
await captureView('expanded')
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
 const rows=JSON.parse(readFileSync('docs/audits/phase10.4/ledger.json','utf8'))
 return {format:'module',shortCircuit:true,source:readFileSync(new URL(url),'utf8')+'\nsample.stocks='+JSON.stringify(rows)+';sample.executions=[];'}
 }
 if (!url.endsWith('/local/services.mjs') && !url.endsWith('/local/phase9.mjs')) return next(url, context);
    let source = readFileSync(new URL(url), 'utf8');
    if (url.endsWith('/local/services.mjs')) {
      source = source
        .replace("createServer({mode:'v2'})", "createServer({mode:'v2',server:{watch:null,hmr:false}})")
        .replace("['local/'+cmd+'.mjs']", "['--import'," + JSON.stringify(import.meta.url) + ",'local/'+cmd+'.mjs']")
        .replace("const dir=resolve('.zf')", "const dir=resolve(process.env.ZF_PHASE9_TEMP,'p104-rt-'+process.pid)");
    } else {
      source = source.replace(/const out=.*\n/, "const out='docs/audits/phase10.4/rendered'\n");
      source = source.replace("resolve('.zf', 'zoom-control')", "resolve(process.env.HOME,'zoom-control')");
      source=source.replace("getByText('ZFALPHA',{exact:true}).first()","getByText('JPL',{exact:true}).first()"); source = source.slice(0, source.indexOf(' if(process.env.ZF_PHASE9_IMPORT_ONLY')) + ' await (' + probe.toString() + ')()\n' + source.slice(source.lastIndexOf('}finally{'));
    }
    return { format: 'module', shortCircuit: true, source };
  },
});
