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
window.render=render;render();`;
async function run(){
 const bundle=await esbuild.build({stdin:{contents:entry,resolveDir:process.cwd(),loader:"tsx"},format:"iife",platform:"browser",jsx:"automatic",bundle:true,write:false,outdir:"out",alias:{"@":path.resolve("src")},define:{"import.meta.env":"{}","process.env.NODE_ENV":'"production"',"__ZEN_LOGO_PUBLIC__":"false"},loader:{".svg":"dataurl",".png":"dataurl",".woff2":"dataurl"},plugins:[{name:"offline",setup(b){
 b.onResolve({filter:/\/(usePortfolioSync|AuthContext|useBrokerConnections|useLivePrices|useFxRate)$/},a=>({path:a.path.split('/').pop(),namespace:"offline"}));
 b.onLoad({filter:/.*/,namespace:"offline"},a=>({contents:mocks[a.path]}));
 }}]});
 const css=await require('postcss')([require('tailwindcss')]).process(bundle.outputFiles.find(f=>f.path.endsWith(".css")).text,{from:"src/index.css"});
 const profile=fs.mkdtempSync(path.join(require('os').tmpdir(),'zf109f-'));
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
 await prepare(page);
 const click=name=>page.getByRole("button",{name,exact:true}).click();
 const importFile=async (key,missing=false)=>{
  const wb=xlsx.utils.book_new();
  for(const s of fixtures[key]){
    const ws=xlsx.utils.aoa_to_sheet(missing && s.name==="Trade Level"?s.matrix.slice(0,-1):s.matrix);
    for(const k in ws) if(ws[k].v==="#NUM!")ws[k]={t:"e",v:36,w:"#NUM!"};
    xlsx.utils.book_append_sheet(wb,ws,s.name);
  }
  await click("Import CSV/XLSX");
  await page.locator('input[type=file]').setInputFiles({name:"neutral.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:xlsx.write(wb,{type:"buffer",bookType:"xlsx"})});
  await page.locator('[data-broker='+key+']').waitFor();
  await page.getByRole("combobox").selectOption("NSE");
  if(missing)assert.ok((await page.getByRole("dialog").innerText()).includes("Reported market value"));
  await page.getByRole("button",{name:/^Import \d+ Trade/}).click();
  await page.getByRole("dialog").waitFor({state:"hidden"});
  console.log(key,await page.evaluate(()=>window.localSnapshot.stocks.length));
 }
 await importFile("zerodha");
 await importFile("groww");
 for(const mode of ["reconciled","raw"]){
  if(mode==="raw")await click("Raw stored records");
  for(const format of ["CSV","XLSX"]){
   const [download]=await Promise.all([page.waitForEvent("download"),click("Export "+format)]);
   const book=xlsx.read(fs.readFileSync(await download.path()),{type:"buffer"});
   const rows=xlsx.utils.sheet_to_json(book.Sheets[book.SheetNames[0]]);
   const sum=k=>+rows.reduce((a,r)=>a+Number(r[k]||0),0).toFixed(2);
   const out={mode,format,count:rows.length,units:sum("Effective Counted Quantity"),cost:sum("Effective Open Cost (Native)"),value:sum("Open Value INR"),unrealized:sum("Calculated unrealised P&L"),realized:sum("Calculated realised P&L"),reported:sum("Reported realised P&L"),unresolved:sum("Unresolved Quantity"),closed:sum("Closed Quantity"),original:sum("Original Quantity")};
   assert.equal(out.realized,-1621.16);assert.equal(out.reported,-1621.16);
   assert.equal(out.count,409);
   exports.push(out);console.log(out);
   assert.equal(out.units,346);assert.equal(out.cost,102171.1);assert.equal(out.value,79637.98);assert.equal(out.unrealized,-22533.12);
   assert.equal(out.original,out.units+out.closed+out.unresolved);
  }
 }

 const snapshot=await page.evaluate(()=>structuredClone(window.localSnapshot));
 await page.evaluate(()=>{
   const base={ticker:"CHECK",stockName:"Check",entryPrice:100,quantity:10,cmp:110,market:"NSE",currency:"INR",source:"manual",status:"Active",tradeId:"test"};
   window.localSnapshot={...window.localSnapshot,stocks:[...window.localSnapshot.stocks,base,{...base,quantity:11}]};
   window.render();
 });
 const conflictChecks=[];
 for(const mode of ["raw","reconciled"]){
   await click(mode==="raw"?"Raw stored records":"Reconciled ledger");
   for(const format of ["CSV","XLSX"]){
     const [download]=await Promise.all([page.waitForEvent("download"),click("Export "+format)]);
     const book=xlsx.read(fs.readFileSync(await download.path()),{type:"buffer"});
     const records=xlsx.utils.sheet_to_json(book.Sheets[book.SheetNames[0]]);
     const affected=records.filter(r=>r.Ticker==="CHECK");
     assert.equal(affected.length,mode==="raw"?2:0);
     for(const r of affected){
       assert.equal(r["Reconciliation Status"],"Needs reconciliation");
       assert.equal(+r["Effective Counted Quantity"],0);
       assert.equal(+r["Unresolved Quantity"],+r.Quantity);
       assert.ok(r["Exclusion Reason"]);
     }
     conflictChecks.push({mode,format,rows:records.length,unresolvedRows:affected.length,confirmedConflictUnits:0});
   }
 }
 write("export-verification",{scope:"Actual component CSV and XLSX downloads from verified fixture matrices and separate synthetic conflicting openings.",exports,conflictChecks});
 await page.evaluate(snapshot=>{window.localSnapshot=snapshot},snapshot);
 await page.evaluate(()=>{window.localSnapshot.stocks=[];window.render()});
 await importFile("zerodha");
 await importFile("groww",true);
 await importFile("groww",true);
 const pendingSnapshot=await page.evaluate(()=>structuredClone(window.localSnapshot));
 assert.equal(pendingSnapshot.stocks.length,409);
 const reviewDownloads=[];
 for(const mode of ["raw","reconciled"]){
   await click(mode==="raw"?"Raw stored records":"Reconciled ledger");
   for(const format of ["CSV","XLSX"]){
     const [dl]=await Promise.all([page.waitForEvent("download"),click("Export "+format)]);
     const wb=xlsx.read(fs.readFileSync(await dl.path()),{type:"buffer"});
     const rows=xlsx.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
     const review=rows.filter(r=>r["Statement basis"]==="summary-open-unresolved");
     assert.equal(review.length,1);
     const r=review[0];
     const sum=k=>+rows.reduce((n,row)=>n+Number(row[k]||0),0).toFixed(2);
     const item={mode,format,rows:rows.length,qty:sum("Effective Counted Quantity"),reviewQty:sum("Unresolved Quantity"),cost:sum("Effective Open Cost (Native)"),value:sum("Open Value INR"),pnl:sum("Calculated unrealised P&L"),gross:sum("Calculated realised P&L"),reportedCost:r["Reported cost"],reportedValue:r["Reported value"],state:r["Reconciliation Status"],source:r["Source section"],row:r["Source row"]};
     console.log(item);
     assert.equal(item.qty,202);assert.equal(item.reviewQty,144);assert.equal(item.state,"Needs reconciliation");
     assert.equal(item.cost,80219.74);assert.equal(item.value,65076.7);assert.equal(item.pnl,-15143.04);
     assert.equal(item.gross,-1621.16);assert.equal(+item.reportedCost,21951.36);assert.equal(+item.reportedValue,14561.28);
     assert.equal(r.Counted,"No");assert.equal(+r["Original Quantity"],144);
     for(const k of ["Entry Price","Entry Date","Trade ID","Open Value INR","Calculated unrealised P&L","Effective Open Cost (Native)"])assert.ok(!r[k]);
     reviewDownloads.push(item);
   }
 }
 write("export-verification",{scope:"Actual UI downloads read with SheetJS. All source data assembled in memory from verified sanitized fixture fields.",exports,conflictChecks,reviewDownloads});
 await page.evaluate(snapshot=>{window.localSnapshot=snapshot},snapshot);
 const reviewViews=[];
 for(const zoom of [1,2]){
  if(zoom===2){
    page=native.pages()[0];
    await prepare(page);
    await page.evaluate(snapshot=>{window.localSnapshot=snapshot},snapshot);
    assert.equal(await page.evaluate(()=>devicePixelRatio),2);
  }
  for(const theme of ["light","dark"])for(const section of ["overview","holdings","analytics","charts","export"]){
  await page.evaluate(({theme,section})=>{window.theme=theme;window.render(section)},{theme,section});
  await page.waitForSelector(".c2-page");
  await page.waitForTimeout(1100);
  const data=await page.evaluate(()=>({datedRealized:/17,547|17,546/.test(document.body.innerText),undatedDisclosed:/40 sold lots without an exit date/.test(document.body.innerText),unrealized:/22,533/.test(document.body.innerText),width:innerWidth,dpr:devicePixelRatio,mainOverflow:document.querySelector("main").scrollWidth-document.querySelector("main").clientWidth,gutterDelta:Math.abs(document.querySelector(".shell-header").getBoundingClientRect().left-document.querySelector(".c2-page").getBoundingClientRect().left),overflow:document.documentElement.scrollWidth-innerWidth,theme:document.documentElement.className,headings:document.querySelectorAll("h1,h2").length,holdings:["HEROMOTORS","SILVERBEES","TEMPSENS"].filter(s=>document.body.innerText.includes(s)).length,hasValue:/79,637|79637/.test(document.body.innerText),hasCost:/1,02,171|102,171/.test(document.body.innerText),unnamedButtons:[...document.querySelectorAll("button")].filter(b=>b.offsetWidth&&!b.innerText.trim()&&!b.getAttribute("aria-label")&&!b.title&&!b.getAttribute("aria-labelledby")).length}));
  console.log(section,theme,zoom,data.headings,data.overflow,data.holdings,data.hasValue);
  results.push({section,theme,zoom,...data});
 }
  for(const theme of ["dark","light"]){
    await page.evaluate(({pendingSnapshot,theme})=>{window.localSnapshot=pendingSnapshot;window.theme=theme;window.render("holdings")},{pendingSnapshot,theme});
    await page.waitForSelector("[data-excluded=true]",{state:"attached",timeout:15000});
    const review=await page.evaluate(()=>{
     const node=[...document.querySelectorAll("[data-excluded=true]")].find(n=>n.innerText.includes("HEROMOTORS"));
     return {visible:!!node?.offsetWidth,warning:!!node?.innerText.includes("Needs reconciliation"),quantity:!!node?.innerText.includes("144"),overflow:document.documentElement.scrollWidth-innerWidth,dpr:devicePixelRatio};
    });
    await page.locator("[data-excluded=true]:visible").getByRole("button",{name:"Inspect HEROMOTORS",exact:true}).click({timeout:6000});
    const inspector=page.locator(".c2-inspector");
    await inspector.waitFor({state:"visible",timeout:6000});
    review.details=await inspector.locator("dl div").evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.querySelector("dt").innerText,n.querySelector("dd").innerText])));
    console.log(theme,zoom,review);reviewViews.push({theme,zoom,...review});
    assert.ok(review.visible&&review.warning&&review.overflow<=0&&review.dpr===zoom);
    assert.equal(review.details.Quantity,"144");
    assert.equal(review.details["Entry price"],"Unknown");
    assert.equal(review.details["Entry date"],"Unknown");
    await page.keyboard.press("Escape");
    await inspector.waitFor({state:"hidden"});
    await page.evaluate(()=>window.render("export"));
    await page.waitForTimeout(500);
  }
 }
 write("browser-verification",{scope:"Production React components, isolated in-memory load and save, network requests blocked. Native Chrome default zoom in a separate temporary profile, verified at devicePixelRatio 2. No application writes.",results,issues,reviewViews});
 assert.equal(issues.length,0);
 assert.ok(results.filter(r=>r.section==="charts").every(r=>r.datedRealized && r.undatedDisclosed && r.unrealized));
 assert.ok(results.filter(r=>["overview","holdings"].includes(r.section)).every(r=>r.hasValue && r.holdings===3 && r.unrealized));
 assert.ok(results.every(r=>r.headings && r.overflow<=0 && r.mainOverflow<=0 && r.gutterDelta<=1 && r.dpr===r.zoom && r.unnamedButtons===0));
 }finally{await browser.close();await native.close()}
}
run().catch(e=>{console.log(e.message.slice(0,450));process.exitCode=1});
