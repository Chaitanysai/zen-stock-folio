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
const persist=()=>{};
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

const sequence=[],csv=[],inspectors=[];
const record=()=>write('challenge-browser',{sequence,csv,inspectors});
for(const field of ['Sale Value','SaleValue','Sale_Value','SalesValue','SoldValue','SellValue','Sale-Value']){
 page=await browser.newPage();await fresh('light');
 await btn('Import CSV/XLSX').click();
 await page.locator('input[type=file]').setInputFiles({name:'ledger.csv',mimeType:'text/csv',buffer:Buffer.from('Ticker,Stock Name,Entry Price,CMP,Quantity,ISIN,'+field+'\r\nRELIANCE,Reliance,100,105,2,INE002A01018,230')});
 await page.waitForFunction(()=>document.querySelector('[role=alert]')||[...document.querySelectorAll('button')].some(b=>/^Import [0-9]/.test(b.innerText)));
 const go=page.getByRole('button',{name:/^Import [0-9]+ Trade/});
 const permitted=!!await go.count()&&await go.isEnabled();
 if(permitted){await go.click();await page.getByRole('dialog').waitFor({state:'hidden'})}
 csv.push({field,permitted,stored:await page.evaluate(()=>window.localSnapshot.stocks.map(s=>[s.status,s.quantity,s.entryPrice,s.cmp,s.exitPrice??null]))});record();await page.close()
}
for(const order of [[false],[true,false],[false,true]]){
 page=await browser.newPage({viewport:{width:1440,height:960},acceptDownloads:true});await fresh('light');
 await load('zerodha',false,true);for(const m of order)await load('groww',m,true);
 for(const mode of ['Raw stored records','Reconciled ledger']){
  await btn(mode).click();
  const [dl]=await Promise.all([page.waitForEvent('download'),btn('Export CSV').click()]);
  const w=xlsx.read(fs.readFileSync(await dl.path()),{type:'buffer'});
  const rows=xlsx.utils.sheet_to_json(w.Sheets[w.SheetNames[0]]);
  const sum=k=>Number(rows.reduce((n,r)=>n+Number(r[k]||0),0).toFixed(2));
  sequence.push({missingFlags:order,mode,rows:rows.length,units:sum('Effective Counted Quantity'),review:sum('Unresolved Quantity'),market:sum('Open Value INR'),cost:sum('Effective Open Cost (Native)'),gross:sum('Calculated realised P&L'),hero:rows.filter(r=>r.Ticker==='HEROMOTORS'&&r.Status==='Active').map(r=>[r['Statement basis'],r['Original Quantity'],r['Reconciliation Status'],r.Counted])});record()
 }
 await page.evaluate(()=>window.render('holdings'));await page.waitForSelector('button[aria-label="Inspect HEROMOTORS"]');
 const buttons=page.getByRole('button',{name:'Inspect HEROMOTORS',exact:true});
 for(let i=0;i<await buttons.count();i++){
  const b=buttons.nth(i),line=await b.evaluate(el=>el.closest('tr').innerText);
  if(!line.includes('144')&&!line.includes('reconciliation'))continue;
  await b.click();const panel=page.locator('.c2-inspector');await panel.waitFor();
  inspectors.push({order,info:await panel.locator('dl div').evaluateAll(ns=>Object.fromEntries(ns.map(n=>[n.querySelector('dt').innerText,n.querySelector('dd').innerText])))});
  await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});record()
 }
 await page.close()
}
console.log(csv.length,sequence.length,inspectors.length)
}finally{await browser.close()}
}
run().catch(e=>{console.log(e.message.slice(0,400),e.stack?.split('\n').filter(l=>l.includes('challenge.cjs')).slice(-3));process.exitCode=1})
