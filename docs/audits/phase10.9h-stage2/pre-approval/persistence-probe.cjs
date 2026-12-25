// Only synthetic inputs. Exercise actual readers, with a Map replacing browser storage.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const esbuild = require('esbuild')
async function main() {
  const result = await esbuild.build({
    stdin: {
      contents: `export {parseSnapshot} from './src/lib/data/parseSnapshot'
        export {loadFromLocal, saveToLocal} from './src/hooks/usePortfolioSync'`,
      resolveDir: process.cwd(),
    },
    plugins: [{
      name: 'offline',
      setup(build) {
        build.onResolve({filter: /^@\/lib\/data$/}, () => ({path:'block',namespace:'offline'}))
        build.onLoad({filter: /.*/,namespace:'offline'}, () => ({
          contents: "export function getPortfolioDataStore(){throw Error('No provider access')}"
        }))
      }
    }],
    bundle: true, platform:'node', format:'cjs', write:false, alias:{'@':path.resolve('src')}
  })
  const cache = new Map()
  const localStorage = {getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)}
  const mod = {exports:{}}
  new Function('module','require','window',result.outputFiles[0].text)(mod,require,{localStorage})
  const {parseSnapshot,saveToLocal,loadFromLocal} = mod.exports
  const empty = {stocks:[],alerts:[],trades:[],watchlist:[],executions:[],fnoTrades:[]}
  const evidence = {sheet:'Scrip Level',row:2,quantity:144,cost:21951.36,unitCost:152.44,value:14561.28,mark:101.12,buyDate:null,asOf:null,unrealized:-7390.08}
  const stock = {ticker:'HEROMOTORS',stockName:'Synthetic',status:'Active',quantity:144,source:'groww',statementEvidence:[evidence],statementBasis:'summary-open-unresolved'}
  const observation = {fileFingerprint:'synthetic-file-A',broker:'zerodha',sheet:'Equity',row:2,header:'UnknownSaleProceeds',value:'291.00',reason:'unsupported sale field',context:'statement'}
  const inputs = {
    empty,
    existingEvidence:{...empty,stocks:[stock]},
    quarantineOnly:{...empty,observations:[observation]},
    differentSource:{...empty,observations:[{...observation,fileFingerprint:'synthetic-file-B',value:'309.00'}]},
    stockPlusIndependentObservation:{...empty,stocks:[stock],observations:[observation]},
    untypedAdditionToStock:{...empty,stocks:[{...stock,observations:[observation]}]},
  }
  const tests = {}
  for (const [key,input] of Object.entries(inputs)) {
    saveToLocal(input,key)
    const stored = JSON.parse(cache.get(key))
    assert.deepEqual(stored,input)
    const readers = {parseSnapshot:parseSnapshot(stored), loadFromLocal:loadFromLocal(key)}
    tests[key] = {}
    for (const [name,value] of Object.entries(readers)) {
      tests[key][name] = {
        stocks:value.stocks.length,
        legacyEvidence:value.stocks[0]?.statementEvidence?.length ?? 0,
        independentObservations:value.observations?.length ?? 0,
        undeclaredStockObservations:value.stocks[0]?.observations?.length ?? 0,
      }
      if (key==='quarantineOnly'||key==='differentSource') assert.deepEqual(value,empty)
      if (input.stocks.length) assert.deepEqual(value.stocks[0].statementEvidence,[evidence])
    }
  }
  const report={command:'node docs/audits/phase10.9h-stage2/persistence-probe.cjs',storage:'Map and JSON only. No Firestore, browser profile or real user data.',tests,
    result:'Two different hypothetical standalone observations reload identically to the empty portfolio in both readers. Existing balance evidence survives. Extra fields on a stock at runtime require a changed storage contract and cannot represent a quarantine-only import without a stock.'}
  const output = path.join(__dirname,'persistence-verification.json')
  if (fs.existsSync(output)) assert.deepEqual(report,JSON.parse(fs.readFileSync(output,'utf8')))
  else fs.writeFileSync(output,JSON.stringify(report,null,2),{flag:'wx'})
}
main().catch(error=>{ console.error(error.message);process.exitCode=1 })
