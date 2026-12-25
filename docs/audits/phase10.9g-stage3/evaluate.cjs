const fs=require('fs'),{PNG}=require('playwright-core/lib/utilsBundle'),f=require('../phase10.9d/fixtures.cjs'),read=n=>JSON.parse(fs.readFileSync(__dirname+'/'+n+'.json')),save=(n,v)=>fs.writeFileSync(__dirname+'/'+n+'.json',JSON.stringify(v,null,2))
const source=fs.readFileSync(__dirname+'/downloads.cjs','utf8').replace("a=require('./fresh.json')","a=require('./retry.json')").replace('[...a.exports,...b.exports]','a.exports').split("save('independent-export-verification'")[0]
const extra=new Function('require','__dirname',source+';return files')(require,__dirname)
const exportData=read('independent-export-verification')
save('all-downloads',{...exportData,files:[...exportData.files,...extra]})
console.log(extra.map(v=>[v.seq,v.actual.units,v.actual.unresolved,v.transactions,v.sensitivePattern]))
const original=read('e04-independent-verification'),corrected=read('admission')
save('e04-independent-verification',{original,corrected,paired:original.paired,requiredAliasCases:'228/228 at application routing. Includes all 25 specified aliases and variants. Browser confirms four compact names in mixed and sale-only files.'})
const controls=read('protected-regression-independent-verification'),z=[...f.zerodha].reverse()
const report=f.parseStatementSheets(z,{fileName:'neutral.xlsx'}),rows=f.statementPreview(report,'zerodha','NSE').rows
save('protected-regression-independent-verification',{...controls,explanation:'The first reversed-sheet probe deliberately used a contradictory Groww filename. Empty preview is correct.',mismatch:f.parseStatementSheets(z,{fileName:'groww.xlsx'}).errors,neutralName:f.reconcileLots(rows).activeIndexes.map(i=>[rows[i].ticker,rows[i].quantity])})
const data=read('visual'),prior=require('../phase10.9f-stage3/visual-baseline-comparison.json'),views=data.visual.filter(v=>v.section!=='dialog'),dialog=data.visual.filter(v=>v.section==='dialog')
const comparisons=[]
for(const theme of ['light','dark'])for(const section of ['overview','holdings'])for(const width of [1440,320]){
 const ref='docs/screenshots/phase92/final/'+theme+'-'+width+'-'+section+'.png',live='visual-'+theme+width+section+'.png'
 if(!fs.existsSync(ref))continue
 const info=file=>{const im=PNG.sync.read(fs.readFileSync(file));let hero=null
 if(width===1440&&section==='overview'&&theme==='light')for(let y=105;y<im.height;y++){
 let dark=0;for(let x=300;x<600;x++){let i=(y*im.width+x)*4;if(im.data[i]<65&&im.data[i+1]<85&&im.data[i+2]<150)dark++}
 if(dark>215){hero=y;break}}
 return {width:im.width,height:im.height,firstDarkBand:hero}}
 comparisons.push({ref,live,historical:info(ref),current:info(__dirname+'/'+live)})
}
const retry=read('retry')
save('visual-accessibility-independent-verification',{comparisons,geometry:retry.observations.filter(v=>v.geometry),views,dialog,baseline:prior.comparison,dialogScrollComparison:'Prior 10.9F keyboard-and-geometry.json reported 217 px at 1440 and 593 px at 320. Same here. Local scroll required. Focus checked on Tab and return on Escape. No full screen-reader or contrast audit.',finding:'At >=1320px the rail occupies grid row 2. The extra full-width lotNotice falls below it, ahead of the KPI section. Index.tsx 668-690,955-958 and c2.css 87-95. Dashboard gap and dangling Review them in Holdings for corroborated-only observations. Attribution to this phase not established.',zoom:'Disposable headless Chrome profile set to native 2x zoom. 720 CSS px and DPR 2 observed. No user profile or application settings changed.'})
console.log(comparisons[0],views.length,dialog.length,views.every(v=>Object.keys(v.colors).length===6&&new Set(Object.values(v.colors)).size===6))
const p=read('persistence-independent-verification')
save('persistence-independent-verification',{...p,duplicateTrace:retry.trace,duplicateViews:retry.observations,duplicateEqual:retry.trace[3].after===retry.trace[7].after})
const ad=read('e01-adversarial-results')
save('e01-adversarial-results',{...ad,combinations:read('additional-overlap'),browser:'retry.json and all-downloads.json. ZICD and ZDCI show the same money but zero versus 144 unresolved. N and D depend on order. D = exact duplicate summary row, N = blank detail acquisition date.'})
const all=read('all-downloads').files
console.log('all',all.length,all.filter(v=>v.pass).length,all.filter(v=>v.sensitivePattern).length,retry.trace.every(t=>t.before===t.after))
