// Audit-only launcher. Reuse local sign-in, endpoint isolation and real Chrome zoom without persisting synthetic sign-in details.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'


const probe=async()=>{
 const failures={},consoleTypes={},accents=[]
 p.on('response',r=>{if(r.status()>=400){const k=new URL(r.url()).pathname+' '+r.status();failures[k]=(failures[k]||0)+1}})
 p.on('console',m=>{const t=m.type();consoleTypes[t]=(consoleTypes[t]||0)+1})
 for(const theme of ['light','dark']){
  await p.setViewportSize({width:1440,height:960})
  if(await p.evaluate(()=>document.documentElement.classList.contains('dark'))!==(theme==='dark')){
   await btn('Switch to '+theme+' theme').click();await p.waitForTimeout(650)
  }
  await go('holdings')
  for(const name of ['Ember','Teal','Emerald','Violet','Rose','Steel blue']){
   const radio=p.getByRole('radio',{name,exact:true})
   if(!await radio.isVisible())await p.getByRole('button',{name:/Accent colour/}).click()
   await radio.click()
   await p.waitForTimeout(360)
   const sample=await p.evaluate(()=>{
    const root=getComputedStyle(document.documentElement)
    const row=document.querySelector('.c2-positions [data-status="open"]')
    return {primary:root.getPropertyValue('--primary'),semantic:['--profit','--loss','--warning','--info'].map(key=>root.getPropertyValue(key)),
     labels:['open','profit','loss','partial'].map(status=>{const el=row.cloneNode(false);el.dataset.status=status;row.after(el);const s=getComputedStyle(el);const colors=[s.borderTopColor,s.backgroundColor,s.color];el.remove();return colors})}
   })
   accents.push({theme,name,...sample})
  }
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  writeFileSync(out+'/accents.json',JSON.stringify(accents,null,1))
  for(const width of [1920,1440,1024,768,390,320,720]){
   await p.setViewportSize({width:width===720?1440:width,height:width<500?844:960})
   if(width===720)await zoom(2)
   for(const id of sections){
    await p.keyboard.press('Control+k')
    await p.locator('.symbol-field input:focus').waitFor({timeout:5000})
    await p.keyboard.type(labels[id])
    await p.keyboard.press('ArrowUp')
    await p.keyboard.press('Enter')
    await p.locator('.shell[data-section="'+id+'"] #section-title:focus').waitFor({timeout:5000})
    await p.waitForTimeout(375)
    const r=await measure()
    results.push({theme,id,zoom:width===720?2:1,...r})
    if((width===1024&&theme==='light'||width===720&&theme==='dark')&&['overview','holdings','calendar','charts'].includes(id))await p.screenshot({path:out+'/'+theme+width+id+'.png'})
   }
   if(width===720)await zoom(1)
   console.log('measured',theme,width,results.length)
   writeFileSync(out+'/runtime.json',JSON.stringify({failures,consoleTypes,blocked:[...blocked],errors,results},null,1))
  }
 }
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
