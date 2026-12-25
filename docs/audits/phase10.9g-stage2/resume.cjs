const fs=require('fs'),assert=require('node:assert/strict'),read=n=>fs.readFileSync(__dirname+'/'+n,'utf8'), json=n=>JSON.parse(read(n)),save=(n,x)=>fs.writeFileSync(__dirname+'/'+n,JSON.stringify(x,null,2),{flag:'wx'})
if(process.argv[2]==='chrome'){
 const source=read('browser.cjs')
 const trace=[]
 const state=new Function('require',read('orders.cjs').split('const merge=')[0]+';return state')(require)
 const code=source.slice(0,source.indexOf(" for(const section of")).replace("write('browser-verification',result)","void 0")
 .replace("true);await reload()",`true);
 const capture=async()=>state(await page.evaluate(()=>window.localSnapshot.stocks))
 const raw=()=>page.evaluate(()=>window.localSnapshot.stocks)
 const rows=await raw(),before=await capture();await reload()
 await page.waitForFunction(n=>window.localSnapshot.stocks.length===n,before.records)
 const after=await capture(),next=await raw(),changed={}
 rows.forEach((r,i)=>{for(const key of new Set([...Object.keys(r),...Object.keys(next[i])])){
 if(!require('util').isDeepStrictEqual(r[key],next[i][key]))changed[key]=(changed[key]||0)+1
 }})
 trace.push({seq,k,before,after,changed});assert.deepEqual({...after,digest:null},{...before,digest:null})`)
 +`await page.close()}
 save('resume-browser.json',{trace,checks,issues})
 }finally{await browser.close()}}
 run().catch(e=>{console.error(e.message.slice(0,420));process.exitCode=1})`
 new Function('require','__dirname','trace','state','save',code)(require,__dirname,trace,state,save)
}else{
 const captured={}
 for(const script of ['order-check','headers','protected']){
 const mock={...fs,writeFileSync:(file,data)=>{captured[require('path').basename(file)]=JSON.parse(data)}}
 new Function('require','__dirname',read(script+'.cjs'))(k=>k==='fs'?mock:require(k),__dirname)
 }
 const result=Object.entries(captured).map(([file,v])=>({file,identical:require('util').isDeepStrictEqual(v,json(file))}))
 console.log(result)
 save('resume-matrices.json',result)
}
