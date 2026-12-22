import assert from 'node:assert/strict'
import {sample,empty} from './fixtures.mjs'
import {portfolioTotals,returnPercent} from '../src/lib/portfolio/calculations.ts'
import {deriveClosedLots} from '../src/lib/portfolio/fifo.ts'
import {parseSnapshot} from '../src/lib/data/parseSnapshot.ts'
import {resolveConfig} from 'vite'
import {readFileSync} from 'node:fs'
assert.equal(parseSnapshot(sample).stocks.length,3)
assert.equal(portfolioTotals(empty.stocks).returnPercent,0)
assert.equal(returnPercent({...sample.stocks[0],entryPrice:0}),0)
const open=portfolioTotals(sample.stocks.filter(x=>x.status==='Active'))
assert.deepEqual(open,{invested:2000,currentValue:2100,profitLoss:100,returnPercent:5})
const [lot]=deriveClosedLots(sample.executions)
assert.equal((lot.sellPrice-lot.averageBuyPrice)*lot.quantity,40)
const config=await resolveConfig({mode:'v2'},'serve')
assert.equal(config.server.host,'127.0.0.1')
assert.equal(config.server.port,5197)
assert.equal(config.server.proxy['/api'],'http://127.0.0.1:8789')
assert.equal(config.define['import.meta.env.VITE_FIREBASE_PROJECT_ID'],'"demo-zenfolio-v2"')
assert.ok(config.server.headers['Content-Security-Policy'].includes('http://127.0.0.1:8188'))
await assert.rejects(resolveConfig({mode:'v2'},'build'),/Missing Firebase/)
process.env.VITE_API_PROXY_TARGET='https://rejected.invalid'
await assert.rejects(resolveConfig({mode:'v2'},'serve'),/external configuration rejected/)
for(const f of ['auth','firestore']){
 const src=readFileSync('src/lib/firebase/'+f+'.ts','utf8')
 assert.match(src,/connect(Auth|Firestore)Emulator\(service,/)
 assert.match(src,/location.origin !== "http:\/\/127.0.0.1:5197"/)
}
console.log('Passed fixture, FIFO, valuation, zero basis, Vite isolation and SDK wiring checks')
