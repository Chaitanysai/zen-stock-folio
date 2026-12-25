// Synthetic build only. Never serve this artifact.
import {spawnSync} from 'node:child_process'
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^VITE_|^LOGO_DEV_/.test(k)))
Object.assign(env,{VITE_FIREBASE_PROJECT_ID:'example-phase105',VITE_FIREBASE_API_KEY:'AIza'+'x'.repeat(35),VITE_FIREBASE_APP_ID:'1:123456789:web:abcdef0123456789'})
const out='.zf/p105-build-'+process.pid
console.log('Synthetic build',out)
const result=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir',out,'--emptyOutDir=false'],{env,stdio:'inherit',windowsHide:true})
process.exitCode=result.status??1
