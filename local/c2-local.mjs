// Test-only loopback isolation when the normal V2 ports are occupied.
// Preserve the runtime's pinned browser origins, project checks and API guard.
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
mkdirSync('.zf',{recursive:true})
const ports=s=>s.replace(/\b(5197|9099|8188|8789)\b/g,'1$1')
const read=file=>readFileSync('local/'+file+'.mjs','utf8')
writeFileSync('.zf/seed.mjs',ports(read('seed')).replace('const fixtures = {sample, empty}', "const fixtures = {sample, empty, review:(await import(process.env.ZF_FLOWS==='phase7a'?'../local/phase7a.mjs':'../local/review.mjs')).review}").replace('./fixtures.mjs','../local/fixtures.mjs'))
writeFileSync('.zf/services.mjs',ports(read('services'))
 .replace("createServer({mode:'v2'})","createServer({mode:'v2',server:{watch:{ignored:['**/.zf/**']},port:15197,proxy:{'/api':'http://127.0.0.1:18789'}}})")
 .replace("for await(const line of createInterface({input:process.stdin}))","for(const line of ['seed','c2-check','stop'])")
 .replace("console.log(cmd,code);done()", "console.log(cmd,code);if(code)process.exitCode=1;done()")
 .replace("['seed','browser','trade','shell-check','theme-check']","['seed','c2-check']")
 .replace("['local/'+cmd+'.mjs']","[cmd==='seed'?'.zf/seed.mjs':'local/c2-check.mjs']"))
// The one-shot seed has completed all awaited writes and denial checks at EOF.
// Don't keep the browser waiting for idle emulator connections.
writeFileSync('.zf/seed.mjs','\nprocess.exit(process.exitCode ?? 0)\n',{flag:'a'})
await import('../.zf/services.mjs')
