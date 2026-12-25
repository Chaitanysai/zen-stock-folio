const {chromium}=require('playwright'),esbuild=require('esbuild'),fs=require('fs'),path=require('path'),xlsx=require('xlsx'),assert=require("assert/strict");
const fixtures=require("../phase10.9d/fixtures.cjs");
const write=(name,data)=>fs.writeFileSync(path.join(__dirname,name+".json"),JSON.stringify(data,null,2));
const mocks={
 AuthContext:'export const useAuth=()=>({user:{id:"local"},loading:false})',
 usePortfolioSync:'export const load=async()=>({status:"ok",snapshot:window.localSnapshot}),save=async()=>true,usePortfolioSync=()=>({load,save}),displayNameKeyFor=()=>"local",loadDisplayNameFromServer=async()=>null,saveDisplayNameToServer=async()=>true',
 useBrokerConnections:'export const useBrokerConnections=()=>({connections:[]})',
 useLivePrices:'export const useLivePrices=()=>({prices:{},envelopes:{},dataMode:"unknown",refresh:()=>{}})',
 useFxRate:'export const useFxRate=()=>({rate:null})'
};
const entry=`import React from 'react';import {createRoot} from 'react-dom/client';import {BrowserRouter} from 'react-router-dom';
import {ThemeProvider} from 'next-themes';import {TooltipProvider} from '@/components/ui/tooltip';
import Dialog from '@/components/ImportTradesDialog';import Export from '@/components/ExportPortfolio';
import {parseSnapshot} from '@/lib/data/parseSnapshot';import {findDuplicateImports} from '@/lib/portfolio/positions';
import Index from '@/pages/Index';import '@/index.css';
const root=createRoot(document.getElementById("root"));
window.localSnapshot={stocks:[],alerts:[],watchlist:[],trades:[],executions:[],fnoTrades:[]};
const store=async rows=>{const stocks=window.localSnapshot.stocks;stocks.push(...findDuplicateImports(stocks,rows).accepted);
window.localSnapshot=parseSnapshot(JSON.parse(JSON.stringify(window.localSnapshot)));render();return true};
function render(section){if(section)history.replaceState({},"","/?section="+section);
root.render(<ThemeProvider attribute="class" forcedTheme={window.theme}><TooltipProvider><BrowserRouter key={section||"imports"}>{section?<Index/>:<><Dialog onImport={store}/><Export stocks={window.localSnapshot.stocks}/></>}</BrowserRouter></TooltipProvider></ThemeProvider>)}
import {applyAccent} from '@/lib/theme/accent'; window.accent=applyAccent;window.render=render;render();`;
async function run(){
 const bundle=await esbuild.build({stdin:{contents:entry,resolveDir:process.cwd(),loader:"tsx"},format:"iife",platform:"browser",jsx:"automatic",bundle:true,write:false,outdir:"out",alias:{"@":path.resolve("src")},define:{"import.meta.env":"{}","process.env.NODE_ENV":'"production"',"__ZEN_LOGO_PUBLIC__":"false"},loader:{".svg":"dataurl",".png":"dataurl",".woff2":"dataurl"},plugins:[{name:"offline",setup(b){
 b.onResolve({filter:/\/(usePortfolioSync|AuthContext|useBrokerConnections|useLivePrices|useFxRate)$/},a=>({path:a.path.split('/').pop(),namespace:"offline"}));
 b.onLoad({filter:/.*/,namespace:"offline"},a=>({contents:mocks[a.path]}));
 }}]});
 const css=await require('postcss')([require('tailwindcss')]).process(bundle.outputFiles.find(f=>f.path.endsWith(".css")).text,{from:"src/index.css"});
 const profile=fs.mkdtempSync(path.join(require('os').tmpdir(),'zf3-'));
 fs.mkdirSync(path.join(profile,'Default'));
 fs.writeFileSync(path.join(profile,'Default','Preferences'),JSON.stringify({partition:{default_zoom_level:{x:Math.log(2)/Math.log(1.2)}}}));
 const native=await chromium.launchPersistentContext(profile,{channel:"chrome",headless:true,viewport:null,args:["--window-size=1456,1048","--disable-background-networking"]});
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const results=[],exports=[],issues=[];
 try{
 let page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});
 const prepare=async page=>{
 page.setDefaultTimeout(40000);
 page.on('pageerror',e=>{console.log('error',e.message.slice(0,100));issues.push(e.name)});
 await page.route('**/*',route=>route.request().url()==='http://localhost/'?route.fulfill({contentType:"text/html",body:'<!doctype html><html lang="en"><title>Local</title><div id="root"></div></html>'}):route.abort());
 await page.goto("http://localhost/");
 await page.addStyleTag({content:css.css});
 await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.js')).text});
 };
const surfaces=[],views=[],checks=[],stored=[],shots={},snapshot={};
const persist=()=>{write('cross-surface-reconciliation',{stored,surfaces});write('browser-verification',{issues,views});write('accessibility-verification',{checks});write('export-verification',{exports})}
const btn=name=>page.getByRole('button',{name,exact:true});
const load=async(key,missing,accept)=>{
 const wb=xlsx.utils.book_new();
 for(const sheet of fixtures[key]){
  const rows=structuredClone(sheet.matrix);
  if(missing&&sheet.name==='Trade Level')rows.pop();
  const ws=xlsx.utils.aoa_to_sheet(rows);
  for(const k in ws)if(ws[k].v==='#NUM!')ws[k]={t:'e',v:36,w:'#NUM!'};
  xlsx.utils.book_append_sheet(wb,ws,sheet.name)
 }
 await btn('Import CSV/XLSX').focus();await page.keyboard.press('Enter');
 const dialog=page.getByRole('dialog',{name:'Import statement file'});
 await dialog.waitFor();
 await page.locator('input[type=file]').setInputFiles({name:'statement.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:xlsx.write(wb,{type:'buffer',bookType:'xlsx'})});
 await dialog.locator('[data-broker='+key+']').waitFor();
 await dialog.getByRole('combobox').selectOption('NSE');
 if(!accept)return dialog;
 const text=await dialog.innerText(),submit=dialog.getByRole('button',{name:/^Import [0-9]+ Trade/});
 const item={key,missing,button:await submit.innerText(),alert:text.includes("144 reported units"),charges:text.match(/Reported charges[^\n]*/)?.[0],warning:text.includes('Excluded from confirmed totals')};
 await submit.click();await dialog.waitFor({state:'hidden'});
 Object.assign(item,await page.evaluate(()=>{const all=window.localSnapshot.stocks;return {stored:all.length,summary:all.filter(r=>r.statementBasis==='summary-open-unresolved').length,open:all.filter(r=>r.status==='Active').map(r=>[r.ticker,r.quantity,r.statementBasis,r.costKnown])}}));
 stored.push(item);persist()
}
async function fresh(theme){
 await prepare(page);await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(t=>{window.theme=t;window.render()},theme)
}
for(const missing of [false,true]){
 if(missing)page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});
 await fresh(missing?'dark':'light');
 await load('groww',missing,true);await load('zerodha',false,true);await load('groww',missing,true);
 snapshot[missing]=await page.evaluate(()=>window.localSnapshot);
 for(const mode of ['raw','reconciled']){
  await btn(mode==='raw'?'Raw stored records':'Reconciled ledger').click();
  for(const format of ['XLSX','CSV']){
   const [dl]=await Promise.all([page.waitForEvent('download'),btn('Export '+format).click()]);
   const bytes=fs.readFileSync(await dl.path()).toString('base64');
   const r=require('child_process').spawnSync("C:/Users/chait/AppData/Local/Programs/Python/Python313/python.exe",['-I',path.join(__dirname,'decimal.py'),'read'],{input:JSON.stringify({bytes,format,mode,missing}),encoding:'utf8',windowsHide:true});
   if(r.status)throw Error(r.stderr.split('\n').slice(-4).join(' '));
   const result=JSON.parse(r.stdout);exports.push(result);console.log(mode,format,missing,result.pass);persist()
  }
 }
 for(const section of ['overview','history','analytics','charts','holdings']){
  await page.evaluate(s=>window.render(s),section);await page.waitForSelector('.c2-page');await page.waitForTimeout(850);
  const details=await page.evaluate(()=>{const m=document.querySelector('main');return {headings:[...m.querySelectorAll('h1,h2,h3')].slice(0,12).map(n=>n.innerText),summary:m.innerText.split('\n').filter(l=>/₹|reconcil|realised|realized|sold lots|confirmed|excluded|HEROMOTORS|SILVERBEES|TEMPSENS|closed trades|[0-9]+ positions/i.test(l)).slice(0,32),namedHoldings:['HEROMOTORS','SILVERBEES','TEMPSENS'].filter(t=>m.innerText.includes(t))}});
  if(section==='holdings'){
   const b=page.locator(missing?'[data-excluded=true]:visible':'tr:visible').getByRole('button',{name:'Inspect HEROMOTORS',exact:true}).first();
   if(await b.count()){
    await b.focus();await page.keyboard.press('Enter');const panel=page.locator('.c2-inspector');await panel.waitFor();
    details.inspector=await panel.locator('dl div').evaluateAll(ns=>Object.fromEntries(ns.map(n=>[n.querySelector('dt').innerText,n.querySelector('dd').innerText])));
    await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   }
  }
  surfaces.push({section,missing,...details});persist()
 }
}
const sizes=[1920,1440,1024,768,390,320,720];
for(const width of sizes){
 page=width===720?native.pages()[0]:await browser.newPage({viewport:{width,height:width<500?844:960}});
 await fresh('light');
 await load('groww',true,false);
 for(const theme of ['light','dark']){
  await page.evaluate(t=>{window.theme=t;window.render()},theme);await page.waitForTimeout(260);
  const d=page.getByRole('dialog'),p=d.getByText('We import confirmed trades.',{exact:false});
  await p.scrollIntoViewIfNeeded();
  const result=await p.evaluate(el=>{
   const d=el.closest('[role=dialog]'),range=document.createRange();range.selectNodeContents(el);
   const warning=d.querySelector('[role=alert]');
   const stats=node=>[node.tagName,node.clientWidth,node.scrollWidth,getComputedStyle(node).overflowX];
   d.scrollLeft=0;const start=d.getBoundingClientRect();const rects=[...range.getClientRects()];
   const offscreen=rects.some(r=>r.right>start.right);
   d.scrollLeft=d.scrollWidth;
   const reachable=[...range.getClientRects()].every(r=>r.right<=start.right+1);
   d.scrollLeft=0;
   return {theme:document.documentElement.className,width:innerWidth,dpr:devicePixelRatio,copy:el.innerText,warning:warning?.innerText,role:d.getAttribute('role'),description:!!document.getElementById(d.getAttribute('aria-describedby')),offscreen,reachable,boxes:[d,el.parentElement.parentElement,el.parentElement,el].map(stats),pageOverflow:document.documentElement.scrollWidth-innerWidth,tabIndex:d.tabIndex}
  });
  await d.getByRole('combobox').focus();await page.keyboard.press('Tab');await page.waitForTimeout(120);
  result.focus=await page.evaluate(()=>{const e=document.activeElement,c=getComputedStyle(e);return [e.tagName,e.getAttribute('aria-label')||e.innerText.slice(0,32),e.matches(':focus-visible'),c.outlineStyle,c.boxShadow,e.closest('[role=dialog]')?.scrollLeft]});
  await d.evaluate(el=>{el.focus();el.scrollLeft=0});await page.keyboard.press('ArrowRight');await page.waitForTimeout(330);
  result.arrowAfterProgrammaticFocus=await d.evaluate(el=>el.scrollLeft);
  checks.push(result);persist()
 }
 await page.keyboard.press('Escape');await page.waitForTimeout(240);
 checks.at(-1).escapeRestores=await btn('Import CSV/XLSX').evaluate(el=>document.activeElement===el);
 await page.evaluate(s=>{window.localSnapshot=s},snapshot[true]);
 for(const section of ['overview','holdings']){
  await page.evaluate(s=>window.render(s),section);await page.waitForSelector('.c2-page');await page.waitForTimeout(510);
  for(const theme of ['dark','light']){
   await page.evaluate(({theme,section})=>{window.theme=theme;window.render(section)},{theme,section});await page.waitForTimeout(260);
   const info=await page.evaluate(()=>{
    const root=document.documentElement,m=document.querySelector('main');
    const accent={};for(const id of ['blue','teal','ember','emerald','violet','rose']){window.accent(id);accent[id]=getComputedStyle(root).getPropertyValue('--primary')}
    window.accent('blue');
    return {width:innerWidth,dpr:devicePixelRatio,theme:root.className,overflow:root.scrollWidth-innerWidth,main:m.scrollWidth-m.clientWidth,heads:m.querySelectorAll('h1,h2').length,accent,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,warning:m.innerText.includes('Needs reconciliation'),gutter:Math.abs(document.querySelector('.shell-header').getBoundingClientRect().left-document.querySelector('.c2-page').getBoundingClientRect().left),clippedHeadings:[...m.querySelectorAll('h1,h2')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+1).length}
   });
   views.push({section,...info});
   if(width===1440||width===390)await page.screenshot({path:path.join(__dirname,section+'-'+theme+'-'+width+'.png')});
  }
 }
 persist(); console.log('width',width,views.length);if(width!==720)await page.close()
}
 }finally{await browser.close();await native.close()}
}
run().catch(e=>{console.log(e.message.slice(0,500),e.stack?.split('\n').filter(l=>l.includes('audit.cjs')).slice(-3));process.exitCode=1})

