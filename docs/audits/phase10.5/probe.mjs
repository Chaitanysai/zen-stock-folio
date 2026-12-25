import {createServer} from 'vite'
import {resolve} from 'node:path'
const server=await createServer({configFile:false,envFile:false,resolve:{alias:{'@':resolve('src')}},server:{middlewareMode:true,watch:null,hmr:false},optimizeDeps:{noDiscovery:true}})
try{await server.ssrLoadModule('/docs/audits/phase10.5/ledger.mjs')}finally{await server.close()}
