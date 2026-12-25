// Audit-only launcher. Reuse local sign-in, endpoint isolation and real Chrome zoom without persisting synthetic sign-in details.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'


const probe=async()=>{
 const counts={},log=(key)=>counts[key]=(counts[key]||0)+1
 p.on('console',m=>{
 if(!['warning','error'].includes(m.type()))return
 const t=m.text()
 const label=['Failed to load resource','React Router','DialogDescription','aria-describedby','Firebase','Recharts','width','ResizeObserver','key prop','validated','DialogTitle','Minified React','Warning:','Blocked aria-hidden','WebSocket','Failed to fetch','Content Security Policy','WebGL','503','font','preloaded','deprecated','autocomplete'].find(k=>t.includes(k))||'unclassified'
 log(m.type()+' '+label+' '+new URL(m.location().url||origin,origin).pathname.split('/').slice(-1)[0].replace(/[^a-zA-Z.]/g,'').slice(0,30))
 })
 await p.emulateMedia({reducedMotion:'reduce'})
 await go('overview')
 await zoom(2)
 await p.keyboard.press('Control+k')
 await p.locator('.symbol-field input:focus').waitFor()
 await p.keyboard.press('Tab')
 assert.ok(await p.locator('.symbol-field button:focus').count())
 await p.keyboard.press('Shift+Tab')
 await p.keyboard.press('Escape')
 await p.locator('.c2-search:focus').waitFor()
 await p.locator('.symbol-field').waitFor({state:'detached'})
 await zoom(1)
 for(const id of sections)await go(id)
 const animation=await p.locator('.c2-refresh svg').first().evaluate(e=>getComputedStyle(e).animationName)
 writeFileSync(out+'/diagnostic.json',JSON.stringify({counts,animation,tabEscape:true,errors,blocked:[...blocked]},null,1))
}
registerHooks({load(url,context,next){
 if(!url.endsWith('/local/services.mjs')&&!url.endsWith('/local/phase9.mjs'))return next(url,context)
 let source=readFileSync(new URL(url),'utf8')
 if(url.endsWith('/local/services.mjs')){
  source=source.replace("createServer({mode:'v2'})","createServer({mode:'v2',server:{watch:null}})")
  source=source.replace("['local/'+cmd+'.mjs']","['--import',"+JSON.stringify(import.meta.url)+",'local/'+cmd+'.mjs']").replace("const dir=resolve('.zf')","const dir=resolve(process.env.ZF_PHASE9_TEMP,'phase10-review-'+process.pid)")
 }else{
  source=source.replace(/const out=.*\n/,"const out='docs/audits/phase10/'+process.env.ZF_PHASE9_TAG\\n".replace('\\n','\n')).replace("resolve('.zf', 'zoom-control')","resolve(process.env.HOME,'zoom-control')")
  source=source.slice(0,source.indexOf(' if(process.env.ZF_PHASE9_IMPORT_ONLY'))+' await ('+probe.toString()+')()\n'+source.slice(source.lastIndexOf('}finally{'))
 }
 return {format:'module',shortCircuit:true,source}
}})
