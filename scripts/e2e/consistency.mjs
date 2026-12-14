// Local presentation QA only. The browser cannot reach application services.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import react from "@vitejs/plugin-react-swc";

const before = process.argv.includes("--before");
const motion = process.argv.includes("--motion");
const output = resolve("ledger-qa.local","p8-"+(before?"before":"after")+(motion?"-motion":""));
await mkdir(output,{recursive:true});
const port=motion?5277:5278;
const host="http://127.0.0.1:"+port;
const stock={ticker:"AURORA",stockName:"Aurora Infrastructure and Engineering Limited",quantity:12500,entryPrice:1480,cmp:1530,market:"NSE",currency:"INR",status:"Active",entryDate:"01-Oct-2026",sector:"Renewable energy and infrastructure services"};
const rows=[stock,
  {...stock,ticker:"MERIDIAN",sector:"Financial services",quantity:4800,stockName:"Meridian Finance"},
  {...stock,ticker:"NORTH",sector:"Healthcare",quantity:1120,stockName:"North Labs"},
  {...stock,ticker:"WEST",market:"US",currency:"USD",quantity:2,stockName:"West Systems"},
  {...stock,ticker:"RIVER",exitPrice:2520,exitDate:"25-Nov-2026",status:"Sold Profit"},
  {...stock,ticker:"VALE",stockName:"Vale Industries",exitPrice:1100,exitDate:"21-Nov-2026",status:"Sold Loss"},
  {...stock,ticker:"ARCH",stockName:"Arch Systems",exitPrice:1600,exitDate:"14-Oct-2026",status:"Sold Profit",quantity:42}];
rows.push(...Array.from({length:8},(_,i)=>({...stock,ticker:"ZEN"+i,cmp:1400+i*25,quantity:1000+i})));
rows[1].stockName=stock.stockName+" International";
const auth=`
  export const AuthProvider=({children})=>children;
  const user={id:"review",email:"review@example.invalid"};
  export function useAuth(){
    const active=location.pathname.startsWith("/dashboard")||location.search.includes("audit");
    return {user:active?user:null,isAuthenticated:active,isConfigured:true,isLoading:location.search.includes("loading"),resetPassword:async()=>{}};
  }`;
const assistant=`
  import {useState} from "react";
  export function useAssistant(){
    const [mode,set]=useState("empty");
    window.demo=set;
    const error=mode==="failure"?"The assistant is unavailable. Try again later.":null;
    const messages=mode==="empty"?[]:[{id:"q",role:"user",content:"How is my portfolio allocated?"}];
    if(mode==="answer"||error) messages.push({id:"a",role:"assistant",error,
      content:error||"**Allocation review**\\n\\nThe largest allocation in this illustrative portfolio is renewable energy and infrastructure services. The figures below refer to the local review example only.\\n\\n- Check sector exposure alongside position size.\\n- Compare the reporting period before interpreting changes.",
      cards:error?[]:[{kind:"metrics",title:"Illustrative holdings",metrics:[{label:"Portfolio value",value:123456789.45,currency:"INR"},{label:"Change",value:-1234567.89,currency:"INR"}]}]});
    return {messages,status:mode==="pending"?"sending":"idle",error,hydration:{degraded:false},canSend:mode!=="pending",send:()=>set("pending"),retry:()=>set("pending"),clear:()=>set("empty")};
  }`;
const server=await createServer({configFile:false,cacheDir:"node_modules/.vite-p8-"+port,plugins:[{
  name:"isolated-fixtures",enforce:"pre",load(id){
    if(id.endsWith("/contexts/AuthContext.tsx"))return auth;
    if(id.endsWith("/assistant/useAssistant.ts"))return assistant;
    if(id.endsWith("/hooks/usePortfolioSync.ts"))return `
      const sync={load:async()=>({status:"ready",snapshot:{stocks:location.search.includes("empty")?[]:${JSON.stringify(rows)},trades:[],watchlist:[],alerts:[],executions:[],fnoTrades:[]}}),save:async()=>null};
      export const usePortfolioSync=()=>sync, displayNameKeyFor=()=>"review",loadDisplayNameFromServer=async()=>null,saveDisplayNameToServer=async()=>null;`;
  }
},react()],resolve:{alias:{"@":resolve("src")}},server:{host:"127.0.0.1",port,strictPort:true,hmr:false}});
await server.listen();
const browser=await chromium.launch({channel:"chrome"});
const only=process.argv.find(a=>a.startsWith("--only="))?.slice(7).split(",");
try{
 for(const theme of only??["light","dark"]){
  const page=await browser.newPage({hasTouch:true,colorScheme:theme,reducedMotion:motion?"no-preference":"reduce",serviceWorkers:"block"});
  page.setDefaultTimeout(12000);
  await page.clock.setFixedTime(new Date("2026-12-10T06:00:00Z"));
  await page.route("**/*",r=>{
    const u=new URL(r.request().url());
    return u.origin===host&&!u.pathname.startsWith("/api/")&&r.request().method()==="GET"?r.continue():r.abort();
  });
  page.on("pageerror",e=>{console.log("ERROR",e.message.slice(0,110));process.exitCode=1});
  const pause=()=>page.waitForTimeout(motion?600:165);
  const button=name=>page.getByRole("button",{name,exact:true}).first();
  const goto=async(path,selector)=>{
    if(page.url()==="about:blank")await page.goto(host+path,{waitUntil:"domcontentloaded",timeout:90000});
    else await page.evaluate(path=>{history.pushState({},"",path);dispatchEvent(new PopStateEvent("popstate"));window.scrollTo(0,0)},path);
    await page.locator(selector).first().waitFor({timeout:30000});
    await pause();
  };
  const close=async()=>{await page.keyboard.press("Escape");await page.locator('[role=dialog]:visible,[role=menu]:visible').first().waitFor({state:"hidden"});await pause()};
  const widths=[[1440,960],[1280,900],[1024,900],[769,1024],[390,844],[320,740]];
  const report=[];
  const capture=async name=>{
    await page.waitForTimeout(280);
    for(const [width,height] of widths){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(150);
      const key=name+"-"+theme+"-"+width;
      const state=await page.evaluate(()=>{
        const issues=[];
        const values=[];
        if(document.documentElement.scrollWidth>innerWidth+1)issues.push("page");
        const selectors=[".zf-closecard-name",".ledger-note .text-muted-foreground",".zf-count",".ledger-stat-value",".zf-sector-name",".zf-position-mobile-value strong",".zf-stage","[role=dialog]",".zf-allocation li",".ledger-note button"];
        for(const selector of selectors) for(const e of document.querySelectorAll(selector)){
          if(!e.getClientRects().length)continue;
          if(e.clientWidth&&e.scrollWidth>e.clientWidth+1)issues.push(selector);
          if(selector===".ledger-note button"&&innerWidth<=768&&e.offsetHeight<44)issues.push("note-target");
          if([".zf-count",".ledger-stat-value",".zf-position-mobile-value strong",".zf-allocation li"].includes(selector)) values.push(e.textContent);
        }
        return {theme:document.documentElement.classList.contains("dark")?"dark":"light",issues:[...new Set(issues)],values};
      });
      assert.equal(state.theme,theme);
      if(state.issues.length)console.log("ISSUE",key,state.issues.join(","));
      report.push({key,...state});
      await page.screenshot({path:resolve(output,key+".jpg"),quality:84,animations:"disabled"});
    }
    console.log("done",name,theme);
    await page.setViewportSize({width:1440,height:960});
  };
  for(const [name,path,selector] of [["home","/",".zl-hero"],["login","/login","#email"],["signup","/signup","#email"],["loading","/login?loading","[role=status]"],["missing","/missing-long-public-route-for-recovery","main h1"]]){
    if(name==="login"){
      await page.locator('a[href="/login"]:visible').first().click();
      await page.locator(selector).waitFor({timeout:30000});
      await pause();
    } else await goto(path,selector);
    await capture(name);
  }
  const routes={overview:"overview",portfolio:"holdings",trades:"trades",history:"history",journal:"journal",charts:"charts",sectors:"sector",performance:"analytics",watchlist:"watchlist",news:"news",insights:"ai",alerts:"alerts",export:"export",brokers:"brokers"};
  for(const [slug,id] of Object.entries(routes)){
    await goto("/dashboard"+(slug==="overview"?"":"/"+slug),".zf[data-screen="+id+"]");
    if(slug==="overview")await page.locator(".zf-closecard-name").first().waitFor();
    await capture(slug);
    if(slug==="journal"){
      await button("Add Notes").click();
      await page.locator(".ledger-journal").waitFor();
      await capture("editor");await close();
    }
  }
  await goto("/dashboard/history",".ledger-period");
  await button("Open AssistZF").focus();await page.keyboard.press("Control+j");
  await page.locator("#zf-assistant-panel").waitFor();
  await page.evaluate(()=>window.demo("answer"));await capture("assistant");await close();
  await button("Search symbols").focus();await page.keyboard.press("Control+k");
  await page.locator(".ledger-search-dialog input:focus").waitFor();await capture("search");await close();
  assert.ok(await button("Search symbols").evaluate(e=>document.activeElement===e));
  await writeFile(resolve(output,theme+".json"),JSON.stringify(report));
  for(const [alias,slug] of Object.entries({portfolio:"portfolio",trades:"trades",watchlist:"watchlist",journal:"journal",markets:"charts",ai:"insights"})){
    await goto("/"+alias+"?audit=1#section",".zf[data-screen="+routes[slug]+"]");
    assert.equal(page.url(),host+"/dashboard/"+slug+"?audit=1#section");
    assert.equal(await page.locator(".zf-rail [aria-current=page]").count(),1);
  }
  await page.close();
 }
}finally{await browser.close();await server.close()}
