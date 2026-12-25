const {chromium}=require('playwright'),esbuild=require('esbuild'),fs=require('fs'),path=require('path'),xlsx=require('xlsx'),assert=require("assert/strict");
const fixtures=require("../phase10.9d/fixtures.cjs");
const write=(name,data)=>fs.writeFileSync(path.join(__dirname,name+".json"),JSON.stringify(data,null,2));
const mocks={
 AuthContext:'export const useAuth=()=>({user:{id:"local"},loading:false})',
 usePortfolioSync:'import {parseSnapshot} from "@/lib/data/parseSnapshot";export const load=async()=>({status:"ok",snapshot:window.localSnapshot=parseSnapshot(JSON.parse(sessionStorage.getItem("ledger")||"null"))||window.localSnapshot}),save=async s=>{sessionStorage.setItem("ledger",JSON.stringify(s));window.localSnapshot=s;return null},usePortfolioSync=()=>({load,save}),displayNameKeyFor=()=>"local",loadDisplayNameFromServer=async()=>null,saveDisplayNameToServer=async()=>true',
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
function render(section){if(section)history.replaceState({},"","/?section="+section);
root.render(<ThemeProvider attribute="class" forcedTheme={window.theme}><TooltipProvider><BrowserRouter key={section}><Index/></BrowserRouter></TooltipProvider></ThemeProvider>)}
import {applyAccent} from '@/lib/theme/accent'; window.accent=applyAccent;window.render=render;render("holdings");`;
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
 await page.route('**/*',route=>route.request().url().split('?')[0]==='http://localhost/'?route.fulfill({contentType:"text/html",body:'<!doctype html><html lang="en"><title>Local</title><div id="root"></div></html>'}):route.abort());
 await page.goto("http://localhost/");
 await inject(page)
 };
 const inject=async page=>{
 await page.addStyleTag({content:css.css});
 await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.js')).text});
 };
const surfaces=[],views=[],checks=[],stored=[],shots={},snapshot={};
const result={stored,surfaces,exports,issues,checks};const persist=()=>write('browser-verification',result);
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
for(const seq of ['ZIC','ZCI','ZI','sale']){
 page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});
 await prepare(page);
 const reload=async()=>{await page.reload();await inject(page);await btn('Import CSV/XLSX').waitFor()};
 if(seq==='sale'){
 for(const field of ['SaleValue','SalesValue','SoldValue','SellValue']){
 await btn('Import CSV/XLSX').click();
 await page.locator('input[type=file]').setInputFiles({name:'ledger.csv',mimeType:'text/csv',buffer:Buffer.from('Ticker,Stock Name,Entry Price,CMP,Quantity,ISIN,'+field+'\\r\\nRELIANCE,Reliance,100,105,2,INE002A01018,230'.replaceAll('\\r','\r').replaceAll('\\n','\n'))});
 await page.getByText(/Ambiguous template and statement fields/).first().waitFor();
 checks.push({field,blocked:true,count:await page.evaluate(()=>window.localSnapshot.stocks.length)});persist();
 await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
 }
 await page.close();continue; // Valid standalone statement exercised in sale-browser.cjs
 }else{
 for(const k of seq+seq.slice(-1)){await load(k==='Z'?'zerodha':'groww',k==='I',true);await reload()}
 }
 checks.push({seq,reloaded:await page.evaluate(()=>{const r=window.localSnapshot.stocks;return {rows:r.length,controls:r.filter(v=>v.statementControl).length,sale:r.length===1?[r[0].status,r[0].statementValue,r[0].exitPrice]:null}})});persist();
 for(const section of ['export','holdings','overview','analytics','history']){
 await page.evaluate(s=>window.render(s),section);await page.waitForSelector('.c2-page');await page.waitForTimeout(800);
 if(section==='export'){
 for(const mode of ['Raw stored records','Reconciled ledger']){
 await btn(mode).click();
 for(const format of ['CSV','XLSX']){
 const [dl]=await Promise.all([page.waitForEvent('download'),btn('Export '+format).click()]);
 const file='verified-'+seq+'-'+mode.split(' ')[0]+'.'+format.toLowerCase();
 await dl.saveAs(path.join(__dirname,file));exports.push({seq,mode,format,file});persist()
 }}
 }
 const view={seq,section,text:(await page.locator('main').innerText()).slice(0,2400),inspectors:[]};
 surfaces.push(view);persist();
 if(section==='holdings'){
 const buttons=page.getByRole('button',{name:'Inspect '+(seq==='sale'?'RELIANCE':'HEROMOTORS'),exact:true});
 for(let i=0;i<await buttons.count();i++){
 const b=buttons.nth(i);if(!await b.isVisible())continue;
 await b.click();const panel=page.locator('.c2-inspector');await panel.waitFor();
 view.inspectors.push(await panel.innerText());await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});persist()
 }
 await btn('All positions').click();view.history=(await page.locator('main').innerText()).slice(0,1200);persist()
 }
 }
 console.log(seq,exports.length,issues.length);await page.close()
}
}finally{await browser.close()}
}
run().catch(e=>{console.log(e.message.slice(0,440),e.stack?.split('\n').filter(l=>l.includes('browser.cjs')).slice(-3));process.exitCode=1})
