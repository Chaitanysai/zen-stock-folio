import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import {homedir} from 'node:os'
const require=createRequire(import.meta.url)
import {randomBytes} from 'node:crypto'
const password=randomBytes(22).toString('hex')
const modules=resolve(process.env.APPDATA,'npm/node_modules')
const jar=resolve(homedir(),'.cache/firebase/emulators/cloud-firestore-emulator-v1.19.8.jar')
const cache=resolve(homedir(),'AppData/Local')
process.env.ZF_PLAYWRIGHT ||= resolve(cache,'npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright')
process.env.ZF_CHROME ||= resolve(cache,'ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-win64/chrome-headless-shell.exe')
const host='127.0.0.1', projectId='demo-zenfolio-v2'
const dir=resolve('.zf')
mkdirSync(dir,{recursive:true})
for(const key of Object.keys(process.env)) if(/^(GOOGLE|GCLOUD|FIREBASE|CLOUDFLARE|CF_|AWS_|WRANGLER|.*PROXY)/i.test(key)) delete process.env[key]
Object.assign(process.env,{HOME:dir,USERPROFILE:dir,APPDATA:dir,LOCALAPPDATA:dir,TEMP:dir,TMP:dir,CI:'true',FIREBASE_CLI_DISABLE_USAGE:'true',XDG_CONFIG_HOME:dir})
const {AuthEmulator}=require(modules+'/firebase-tools/lib/emulator/auth/index.js')
const {Miniflare,convertV4MiniflareOptions}=require(modules+'/wrangler/node_modules/miniflare')
const auth=new AuthEmulator({host,port:9099,projectId,singleProjectMode:2})
await auth.start()
console.log('Auth 9099')
const mf=new Miniflare(convertV4MiniflareOptions({host,port:0,workers:[{modules:true,compatibilityDate:'2025-01-01',
 kvNamespaces:['PRICE_CACHE'],outboundService:()=>new Response('disabled',{status:403}),
 script:require('esbuild').buildSync({entryPoints:['local/worker.ts'],bundle:true,format:'esm',write:false}).outputFiles[0].text}] }))
console.log('Local API',String(await mf.ready))
import {createServer as httpServer} from 'node:http'
const api=httpServer(async(req,res)=>{
 res.setHeader('Content-Type','application/json')
 try{
  // Never forward credentials, query strings or request bodies to the worker.
  const path=req.url.split('?')[0]
  const route=path==='/api/health'&&req.headers.authorization?'/api/disabled':path
  const response=await mf.dispatchFetch('http://127.0.0.1'+route,{method:req.method})
  return res.writeHead(response.status).end(await response.text())
 }catch{console.log('Worker unavailable')}
 res.writeHead(503).end(JSON.stringify({error:'External services disabled in V2 local mode',code:'LOCAL_DISABLED'}))
})
api.listen(8789,host)
const db=spawn('java',['-XX:-UsePerfData','-Djava.io.tmpdir='+dir,'-jar',jar,'--host',host,'--port','8188','--project_id',projectId,'--rules',resolve('firestore.rules'),'--single_project_mode','true'],{stdio:'inherit',windowsHide:true,cwd:dir})
async function stop(){api.close();db.kill();await auth.stop();await mf.dispose();process.exit()}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)
db.once('exit',stop)

import {createServer} from 'vite'
import {createInterface} from 'node:readline'
const vite=await createServer({mode:'v2'})
await vite.listen()
for (const path of ['9099/emulator/v1/projects/demo-zenfolio-v2/oobCodes','8188/','5197/api/local-health','5197/api/health','5197/api/quotes']) {
  for(let i=0;i<40;i++){
    try {
      const res=await fetch('http://127.0.0.1:'+path,{redirect:'error'})
      const json=path.startsWith('5197')?await res.json():{}
      console.log(path,res.status,json.kv||json.code||'')
      if(path.endsWith('local-health')&&json.kv!=='ok')throw Error('KV check failed')
      if(path.endsWith('quotes')&&json.code!=='LOCAL_DISABLED')throw Error('External integration guard failed')
      const expected=path.endsWith('/health')?401:path.endsWith('quotes')?503:200
      if(res.status!==expected)throw Error('Service readiness failure')
      break
    } catch(e){if(i===39)throw e;await new Promise(r=>setTimeout(r,500))}
  }
}
console.log('Local V2 on http://127.0.0.1:5197. Commands: seed, browser, trade, shell-check, theme-check, phase9, stop')
for await(const line of createInterface({input:process.stdin})){
 const cmd=line.trim()
 if(cmd==='stop'){await vite.close();await stop()}
 if(['seed','browser','trade','shell-check','theme-check','phase9'].includes(cmd)){
 const child=spawn(process.execPath,cmd==='trade'?['local/browser.mjs','--trade']:['local/'+cmd+'.mjs'],{env:{...process.env,ZF_LOCAL_PASSWORD:password},stdio:['ignore','inherit','inherit'],windowsHide:true})
 await new Promise(done=>child.once('exit',code=>{console.log(cmd,code);done()}))
 }
}
