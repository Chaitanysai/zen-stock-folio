// Local presentation QA only. The browser cannot reach application services.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import react from "@vitejs/plugin-react-swc";

const before = process.argv.includes("--before");
const motion = process.argv.includes("--motion");
const output = resolve("ledger-qa.local","p7-"+(before?"before":"after")+(motion?"-motion":""));
await mkdir(output,{recursive:true});
const port=motion?5257:5258;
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
const auth=`
  export const AuthProvider=({children})=>children;
  const user={id:"review",email:"review@example.invalid"};
  export function useAuth(){
    const active=location.pathname.startsWith("/dashboard");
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
const server=await createServer({configFile:false,cacheDir:"node_modules/.vite-p7-"+port,plugins:[{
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
  const page=await browser.newPage({hasTouch:!before,colorScheme:theme,reducedMotion:motion?"no-preference":"reduce",serviceWorkers:"block"});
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
    const widths=[[1440,960],[1024,900],[769,1024],[390,844],[320,740]];
    await page.addInitScript(()=>{
      window.shifts=0;
      new PerformanceObserver(list=>{for(const e of list.getEntries()) if(!e.hadRecentInput) window.shifts+=e.value}).observe({type:"layout-shift",buffered:true});
      window.starts=0;
      document.addEventListener("animationstart",()=>window.starts++);
    });
    const film=async(name,act)=>{
      const session=await page.context().newCDPSession(page);
      const frames=[];
      session.on("Page.screencastFrame",f=>{
        frames.push([f.metadata.timestamp,f.data]);
        session.send("Page.screencastFrameAck",{sessionId:f.sessionId}).catch(()=>{});
      });
      await session.send("Page.startScreencast",{format:"jpeg",quality:76,maxWidth:960});
      await page.waitForTimeout(150);
      await act();
      await page.waitForTimeout(400);
      await session.send("Page.stopScreencast");
      await session.detach();
      assert.ok(frames.length>1);
      await writeFile(resolve(output,name+"-"+theme+".js"),"play("+JSON.stringify(frames)+")");
    };
    const shots=async name=>{
      for(const [width,height] of widths){
        await page.setViewportSize({width,height});
        await page.waitForTimeout(210);
        const key=name+"-"+theme+"-"+width;
        const check=await page.evaluate(()=>{
          const issues=[];
          if(document.documentElement.scrollWidth>innerWidth+1)issues.push("page");
          for(const e of document.querySelectorAll(".zf-stage,.zf-count,.ledger-stat-value,.zf-sector-name,[role=dialog],.zf-results td,.zf-position-mobile-value strong,.zf-allocation li")){
            if(e.clientWidth&&e.scrollWidth>e.clientWidth+1)issues.push(e.className);
          }
          return {issues,theme:document.documentElement.classList.contains("dark")?"dark":"light"};
        });
        assert.equal(check.theme,theme);
        if(check.issues.length)console.log("OVERFLOW",key,check.issues.slice(0,2));
        await page.screenshot({path:resolve(output,key+".jpg"),quality:86,animations:"disabled"});
      }
      console.log(name,theme,await page.evaluate(()=>[window.starts,window.shifts]));
      await page.setViewportSize({width:1440,height:960});
    };
    await goto("/login","form #email");
    await shots("access");
    await film("account",async()=>{
      await button("Create account").first().click();
      await pause();
      await button("Sign in").first().click();
      await pause();
    });
    for(const [name,slug,id] of [["overview","","overview"],["portfolio","portfolio","holdings"],["markets","charts","charts"],["watchlist","watchlist","watchlist"],["journal","journal","journal"],["performance","performance","analytics"],["history","history","history"]]){
      await goto("/dashboard"+(slug?"/"+slug:""),".zf[data-screen="+id+"]");
      if(name==="history")await film("period",async()=>{
        await button("30 Days").click();await pause();await button("7 Days").click();await pause();await button("All Time").click();
      });
      if(name==="markets"){
        const more=page.locator("[data-allocation-toggle]");
        await more.scrollIntoViewIfNeeded();
        await more.click();
        await pause();
      }
      await shots(name);
    }
    await page.setViewportSize({width:390,height:844});
    await film("search",async()=>{
      await button("Search symbols").focus();await page.keyboard.press("Control+k");
      await page.locator(".ledger-search-dialog input:focus").waitFor();await pause();await close();
    });
    await button("Open AssistZF").focus();await page.keyboard.press("Control+j");
    await page.locator("#zf-assistant-panel").waitFor();
    await film("answer",async()=>{
      await page.evaluate(()=>window.demo("pending"));await pause();await page.evaluate(()=>window.demo("answer"));await pause();
    });
    await shots("assistant");await close();
    await page.keyboard.press("Control+k");await page.locator(".ledger-search-dialog input:focus").waitFor();await pause();
    await shots("dialog");await close();
    await page.setViewportSize({width:390,height:844});
    await button("Open menu").click();await page.locator(".zf-sheet").waitFor();await pause();
    assert.equal(await page.locator(".zf-sheet nav button").count(),14);
    await page.emulateMedia({reducedMotion:"reduce"});
    await close();
    if(!before){
      await page.emulateMedia({reducedMotion:motion?"no-preference":"reduce"});
      await page.evaluate(()=>{
        for(const slug of ["portfolio","history","performance","history"]){
          history.pushState({},"","/dashboard/"+slug);
          dispatchEvent(new PopStateEvent("popstate"));
        }
      });
      await pause();
      assert.equal(await page.locator(".zf").getAttribute("data-screen"),"history");
      const baseline=await page.evaluate(()=>window.shifts);
      await button("7 Days").tap();
      await button("30 Days").tap();
      await button("All Time").tap();
      await pause();
      assert.equal(await button("All Time").getAttribute("aria-pressed"),"true");
      console.log("period shift",await page.evaluate(()=>window.shifts)-baseline);
      const dimensions=await page.locator(".ledger-period button").evaluateAll(es=>es.map(e=>Math.min(e.offsetWidth,e.offsetHeight)));
      assert.ok(dimensions.every(d=>d>=44));
      await button("Open menu").tap();
      await page.emulateMedia({reducedMotion:"reduce"});
      await page.locator(".zf-sheet").waitFor();
      await close();
      await button("Search symbols").focus();
      await page.keyboard.press("Control+k");
      await page.locator(".ledger-search-dialog input:focus").waitFor();
      await close();
      assert.ok(await button("Search symbols").evaluate(e=>e===document.activeElement));
    }
    await page.close();
  }
}finally{await browser.close();await server.close()}
