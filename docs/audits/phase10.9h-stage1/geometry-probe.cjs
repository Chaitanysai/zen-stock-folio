const {chromium}=require('playwright'),esbuild=require('esbuild'),fs=require('fs'),path=require('path');
const write=(name,data)=>fs.writeFileSync(path.join(__dirname,name),JSON.stringify(data,null,2));
const mocks={
 AuthContext:'export const useAuth=()=>({user:{id:"local"},loading:false})',
 usePortfolioSync:'import {parseSnapshot} from "@/lib/data/parseSnapshot";export const load=async()=>({status:"ok",snapshot:window.localSnapshot=parseSnapshot(JSON.parse(sessionStorage.getItem("ledger")||"null"))||window.localSnapshot}),save=async s=>{sessionStorage.setItem("ledger",JSON.stringify(s));window.localSnapshot=s;return null},usePortfolioSync=()=>({load,save}),displayNameKeyFor=()=>"local",loadDisplayNameFromServer=async()=>null,saveDisplayNameToServer=async()=>true',
 useBrokerConnections:'export const useBrokerConnections=()=>({connections:[]})',
 useLivePrices:'export const useLivePrices=()=>({prices:{},envelopes:{},dataMode:"unknown",refresh:()=>{}})',
 useFxRate:'export const useFxRate=()=>({rate:null})'
};
const entry=`import React from 'react';import {createRoot} from 'react-dom/client';import {BrowserRouter} from 'react-router-dom';
import {ThemeProvider} from 'next-themes';import {TooltipProvider} from '@/components/ui/tooltip';
import Index from '@/pages/Index';import '@/index.css';
const root=createRoot(document.getElementById("root"));
window.localSnapshot={stocks:[],alerts:[],watchlist:[],trades:[],executions:[],fnoTrades:[]};
function render(section){if(section)history.replaceState({},"","/?section="+section);
root.render(<ThemeProvider attribute="class" forcedTheme={window.theme}><TooltipProvider><BrowserRouter key={section}><Index/></BrowserRouter></TooltipProvider></ThemeProvider>)}
import {applyAccent} from '@/lib/theme/accent'; window.accent=applyAccent;window.render=render;render("overview");`;
(async()=>{
 const bundle=await esbuild.build({stdin:{contents:entry,resolveDir:process.cwd(),loader:"tsx"},format:"iife",platform:"browser",jsx:"automatic",bundle:true,write:false,outdir:"out",alias:{"@":path.resolve("src")},define:{"import.meta.env":"{}","process.env.NODE_ENV":'"production"',"__ZEN_LOGO_PUBLIC__":"false"},loader:{".svg":"dataurl",".png":"dataurl",".woff2":"dataurl"},plugins:[{name:"offline",setup(b){
 b.onResolve({filter:/\/(usePortfolioSync|AuthContext|useBrokerConnections|useLivePrices|useFxRate)$/},a=>({path:a.path.split('/').pop(),namespace:"offline"}));
 b.onLoad({filter:/.*/,namespace:"offline"},a=>({contents:mocks[a.path]}));
 }}]});
 const css=await require('postcss')([require('tailwindcss')]).process(bundle.outputFiles.find(f=>f.path.endsWith(".css")).text,{from:"src/index.css"});
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
   const page=await browser.newPage({viewport:{width:1440,height:960}});
   page.setDefaultTimeout(30000);
   await page.route('**/*',route=>route.request().url().split('?')[0]==='http://localhost/'?route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><title>Local</title><div id="root"></div></html>'}):route.abort());
   await page.goto('http://localhost/');
   await page.addStyleTag({content:css.css});
   await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.js')).text});
   await page.waitForFunction(()=>typeof window.render==='function');
   const measure=async(label,stocks)=>{
     await page.evaluate((st)=>{sessionStorage.setItem('ledger',JSON.stringify({stocks:st,alerts:[],watchlist:[],trades:[],executions:[],fnoTrades:[]}));window.localSnapshot=null;},stocks);
     await page.reload();
     await page.addStyleTag({content:css.css});
     await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.js')).text});
     await page.waitForFunction(()=>typeof window.render==='function');
     await page.evaluate(()=>{window.theme='light';window.render('overview');});
     await page.waitForTimeout(700);
     const res=await page.evaluate(()=>{const q=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {top:Math.round(r.top),height:Math.round(r.height),bottom:Math.round(r.bottom)}};return {head:q('.c2-overview > :first-child'),coverage:[...document.querySelectorAll('.c2-overview .c2-coverage')].map(e=>{const r=e.getBoundingClientRect();return {top:Math.round(r.top),height:Math.round(r.height),text:e.innerText.slice(0,80)}}),kpi:q('.zf-kpi-row'),tiles:q('.c2-tiles'),scrollY:window.scrollY,inner:window.innerHeight,body:document.querySelector('main')?.innerText.slice(0,300)};});
     return {label,res};
   };
   const base={ticker:'X',stockName:'X',entryDate:'2025-01-01',entryPrice:10,cmp:12,quantity:1,status:'Active',market:'NSE',currency:'INR'};
   const out=[];
   // corroborated-only: the notice exists but the row carries no omission and no repair
   const corroborated=[{...base,ticker:'Y',entryDate:'',statementBasis:'summary-open-unresolved',statementCost:10,statementValue:12,statementEvidence:[{sheet:'Scrip Level',row:1,quantity:1,cost:10,unitCost:10,value:12,mark:12,buyDate:null,asOf:null,unrealized:2}]},{...base,ticker:'Y',statementBasis:'open-balance',statementControl:'C1',statementAsOf:'2025-01-01',statementCost:10,statementValue:12,statementUnrealizedPnl:2}];
   await measure('corroborated-only',corroborated).then(x=>out.push(x));
   await measure('corroborated-with-missing-date',[{...base,entryDate:'',acquisitionDateKnown:false,ticker:'Z'},...corroborated]).then(x=>out.push(x));
   await measure('empty',[]).then(x=>out.push(x));
   await measure('one-clean',[base]).then(x=>out.push(x));
   await measure('two-clean',[base,{...base,ticker:'Z'}]).then(x=>out.push(x));
   // duplicate + superseded + missing-from-snapshot, all excluded rows that feed lotNotice
   await measure('excluded-only',[base,{...base},{...base,ticker:'Y',status:'Sold Profit',exitPrice:11}]).then(x=>out.push(x));
   // possible-duplicate only (two sources, same buy key)
   await measure('possible-dup',[{...base,source:'groww'},{...base,source:'zerodha'}]).then(x=>out.push(x));
   // review: conflicting-revision (two rows share executionId with different economics)
   await measure('conflicting-revision',[{...base,executionId:'E1',entryPrice:10},{...base,executionId:'E1',entryPrice:11}]).then(x=>out.push(x));
   // review: orphan summary evidence only
   await measure('summary-only',[{...base,ticker:'Y',status:'Active',statementBasis:'summary-open-unresolved',statementCost:10,statementValue:12,statementEvidence:[{sheet:'Scrip Level',row:1,quantity:1,cost:10,unitCost:10,value:12,mark:12,buyDate:null,asOf:null,unrealized:2}]}]).then(x=>out.push(x));
   // review: ambiguous-overlap (open and closed with same economics, missing date)
   await measure('overlap',[{...base,entryDate:''},{...base,entryDate:'',status:'Sold Profit',exitPrice:11}]).then(x=>out.push(x));
   // stale evidence: confirmed opening plus a corroborated-looking summary row with different control
   await measure('open-plus-summary',[{...base,ticker:'Y',statementBasis:'open-balance',statementControl:'C1',statementAsOf:'2025-01-01',statementCost:10,statementValue:12,statementUnrealizedPnl:2},{...base,ticker:'Y',statementBasis:'summary-open-unresolved',statementCost:10,statementValue:12,statementEvidence:[{sheet:'Scrip Level',row:1,quantity:1,cost:10,unitCost:10,value:12,mark:12,buyDate:null,asOf:'2025-01-01',unrealized:2}]}]).then(x=>out.push(x));
   await measure('missing-from-snapshot',[{...base,broker:{provider:'indmoney',connectionId:'c1',instrumentId:'i1',key:'k',snapshotState:'missing_from_snapshot'}}]).then(x=>out.push(x));
   await measure('summary-review',[{...base,ticker:'Y',statementBasis:'summary-open-unresolved',statementCost:10,statementValue:12,statementEvidence:[{sheet:'Scrip Level',row:1,quantity:1,cost:10,unitCost:10,value:12,mark:12,buyDate:null,asOf:null,unrealized:2}]}]).then(x=>out.push(x));
   await measure('duplicate',[base,{...base}]).then(x=>out.push(x));
   await measure('open-and-summary-independent',[{...base,ticker:'Y',statementBasis:'open-balance',statementControl:'C1',statementAsOf:'2025-01-01',statementCost:10,statementValue:12,statementUnrealizedPnl:2},{...base,ticker:'Y',statementBasis:'summary-open-unresolved',statementCost:10,statementValue:12,statementEvidence:[{sheet:'Scrip Level',row:1,quantity:1,cost:10,unitCost:10,value:12,mark:12,buyDate:null,asOf:'2025-01-01',unrealized:2}]}]).then(x=>out.push(x));   write('geometry-probe.json', out);
 } finally { await browser.close(); }
})();






