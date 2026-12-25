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
await go('holdings')
await btn('All positions').click()
await btn('Next').click()
await p.locator('.zf-history-toggle:visible').first().click()
await captureView('page2')
await p.locator('.c2-holdings-view').getByRole('button',{name:'Holdings',exact:true}).click()
await btn('Import CSV/XLSX').click()
const dialog=p.getByRole('dialog'),field=dialog.locator('input[type=file]')
const cap=5242880
const checks=[]
for(let size of [cap+1,cap]){
 const data=Buffer.alloc(size)
 await field.setInputFiles({name:'size'+size+'.csv',mimeType:'text/csv',buffer:data})
 await p.waitForTimeout(550)
 checks.push({size,large:(await dialog.innerText()).includes('File is too large'),binary:(await dialog.innerText()).includes('binary data')})
}
writeFileSync(out+'/boundaries.json',JSON.stringify(checks))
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
      source = source.replace(/const out=.*\n/, "const out='docs/audits/phase10.4/boundary'\n");
      source = source.replace("resolve('.zf', 'zoom-control')", "resolve(process.env.HOME,'zoom-control')");
      source=source.replace("getByText('ZFALPHA',{exact:true}).first()","getByText('JPL',{exact:true}).first()"); source = source.slice(0, source.indexOf(' if(process.env.ZF_PHASE9_IMPORT_ONLY')) + ' await (' + probe.toString() + ')()\n' + source.slice(source.lastIndexOf('}finally{'));
    }
    return { format: 'module', shortCircuit: true, source };
  },
});
