// Local presentation QA only. The browser cannot reach application services.
import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import react from "@vitejs/plugin-react-swc";

function visualChecks(){
  const problems = [];
  const rgb = str => str.match(/[\d.]+/g).map(Number);
  const luminance = color => .05 + color.slice(0,3).reduce((sum,v,i)=>{
    const c=v/255;
    return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },0);
  for(const el of document.querySelectorAll(".ledger-stat-label,.ledger-stat-value,.ledger-leader>div,.ledger-report .zf-sector-name,.ledger-access-card label,.ledger-utility h2,.ledger-starters h2,.ledger-compose p,.ledger-period [aria-pressed=true],.ledger-mode [aria-pressed=true]")){
    if(!el.getClientRects().length)continue;
    let layer=el.matches(".ledger-mode button")?el.parentElement.firstElementChild:el;
    let bg=[255,255,255],alpha=1;
    while(layer&&alpha>0){
      const [r,g,b,a=1]=rgb(getComputedStyle(layer).backgroundColor);
      bg=bg.map((v,i)=>v+alpha*a*([r,g,b][i]-255));
      alpha*=1-a;
      layer=layer.parentElement;
    }
    const x=luminance(bg),y=luminance(rgb(getComputedStyle(el).color));
    if(Math.max(x,y)/Math.min(x,y)<4.5)problems.push("contrast "+el.className);
  }
  if(innerWidth<=768)for(const el of document.querySelectorAll(".ledger-period button,.ledger-access-card button,.ledger-utility button,.zf-sheet button,#zf-assistant-panel button")){
    const b=el.getBoundingClientRect();
    if(b.width&&(b.width<43.9||b.height<43.9))problems.push("target "+el.className.slice(0,32));
  }
  return problems;
}

const before = process.argv.includes("--before");
const motion = process.argv.includes("--motion");
const output = resolve("ledger-qa.local",before?"p5-before":motion?"p5-motion":"p5-after");
await mkdir(output,{recursive:true});
const host="http://127.0.0.1:5245";
const stock={ticker:"AURORA",stockName:"Aurora Infrastructure and Engineering Limited",quantity:12500,entryPrice:1480,cmp:1530,market:"NSE",currency:"INR",status:"Active",entryDate:"01-Oct-2026",sector:"Renewable energy and infrastructure services"};
const rows=[stock,
  {...stock,ticker:"MERIDIAN",sector:"Financial services",quantity:4800,stockName:"Meridian Finance"},
  {...stock,ticker:"NORTH",sector:"Healthcare",quantity:1120,stockName:"North Labs"},
  {...stock,ticker:"WEST",market:"US",currency:"USD",quantity:2,stockName:"West Systems"},
  {...stock,ticker:"RIVER",exitPrice:2520,exitDate:"25-Nov-2026",status:"Sold Profit"},
  {...stock,ticker:"VALE",stockName:"Vale Industries",exitPrice:1100,exitDate:"21-Nov-2026",status:"Sold Loss"},
  {...stock,ticker:"ARCH",stockName:"Arch Systems",exitPrice:1600,exitDate:"14-Oct-2026",status:"Sold Profit",quantity:42}];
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
const server=await createServer({configFile:false,cacheDir:"node_modules/.vite-p5",plugins:[{
  name:"isolated-fixtures",enforce:"pre",load(id){
    if(id.endsWith("/contexts/AuthContext.tsx"))return auth;
    if(id.endsWith("/assistant/useAssistant.ts"))return assistant;
    if(id.endsWith("/hooks/usePortfolioSync.ts"))return `
      const sync={load:async()=>({status:"ready",snapshot:{stocks:location.search.includes("empty")?[]:${JSON.stringify(rows)},trades:[],watchlist:[],alerts:[],executions:[],fnoTrades:[]}}),save:async()=>null};
      export const usePortfolioSync=()=>sync, displayNameKeyFor=()=>"review",loadDisplayNameFromServer=async()=>null,saveDisplayNameToServer=async()=>null;`;
  }
},react()],resolve:{alias:{"@":resolve("src")}},server:{host:"127.0.0.1",port:5245,strictPort:true,hmr:false}});
await server.listen();
const browser=await chromium.launch({channel:"chrome"});
const only=process.argv.find(a=>a.startsWith("--only="))?.slice(7).split(",");
try{
 for(const theme of ["light","dark"]){
  const page=await browser.newPage({colorScheme:theme,reducedMotion:motion?"no-preference":"reduce",serviceWorkers:"block"});
  page.setDefaultTimeout(4500);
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
  for(const [width,height] of [[1440,960],[768,1024],[390,844],[769,1024]]){
    await page.setViewportSize({width,height});
    const shot=async(name,report=false)=>{
      await pause();
      const key=[name,theme,width].join("-");
      const checks=await page.evaluate(()=>{
        const issues=[];
        if(document.documentElement.scrollWidth>innerWidth)issues.push("page");
        for(const el of document.querySelectorAll(".zf-stage,.zf-tab-panel,[role=dialog],[role=menu],.zf-metric-grid p,.zf-sector-name,.zf-history-mobile-card dd,#zf-assistant-panel section .font-mono")){
          const b=el.getBoundingClientRect();
          if(!b.width)continue;
          if(el.scrollWidth>el.clientWidth+1||b.right>innerWidth+1||b.x< -1||(el.matches("[role=dialog]")&&(b.y< -1||b.bottom>innerHeight+1)))issues.push(el.className.slice(0,34));
        }
        return {issues,text:document.querySelector(".zf-tab-panel")?.textContent.replace(/\s+/g," "),theme:document.documentElement.classList.contains("dark")?"dark":"light"};
      });
      assert.equal(checks.theme,theme);
      if(!before){
        const visual=await page.evaluate(visualChecks);
        if(visual.length){console.log("CHECK",key,visual);process.exitCode=1}
      }
      if(checks.issues.length){console.log("overflow",key,checks.issues);if(!before)process.exitCode=1}
      if(report){
        if(before)await writeFile(resolve(output,key+".txt"),checks.text);
        else assert.equal(checks.text,await readFile(resolve(output,"../p5-before",key+".txt"),"utf8"),key);
      }
      await page.screenshot({path:resolve(output,key+".png"),animations:"disabled"});
      console.log(key);
    };
    async function run(group,fn){
      if(only&&!only.includes(group))return;
      try{await fn()}catch(e){process.exitCode=1;console.log("FAILED",group,theme,width,e.message.slice(0,180));await page.keyboard.press("Escape")}
    }
    if(width!==769)await run("access",async()=>{
      await goto("/login","form #email");await shot("signin");
      await page.locator("form button[type=submit]").click();await page.getByRole("alert").first().waitFor();await shot("validation");
      await button("Forgot password?").click();await shot("reset");if(!before)assert.ok(await page.locator("h1").evaluate(el=>document.activeElement===el),"reset focus");
      await page.locator("#email").fill("review@example.invalid");await button("Send reset link").click();
      await page.getByText(/If an account exists/).waitFor();await shot("notice");
      await button("Back to sign in").click();await pause();if(!before)assert.ok(await page.locator("h1").evaluate(el=>document.activeElement===el),"back focus");
      await goto("/not-a-page/very-long-example-path-for-review-of-public-recovery-and-keyboard-navigation","main h1");await shot("missing");
      await goto("/signup","form #email");await shot("signup");
      await goto("/login?loading","[role=status]");await shot("loading");
    });
    if(width!==769)await run("empty",async()=>{
      await goto("/dashboard/history?empty",".zf[data-screen=history] .zf-empty-state");await shot("history-empty",true);
      await goto("/dashboard/sectors?empty",".zf[data-screen=sector] .zf-empty-state");await shot("sectors-empty",true);
      await goto("/not-found","main h1");
    });
    await run("reports",async()=>{
      await goto("/dashboard/history",".zf[data-screen=history] .zf-tab-panel");await button("All Time").click();await shot("history",true);
      await button("30 Days").click();await shot("month",true);
      await button("7 Days").click();await shot("week",true);
      await goto("/dashboard/performance",".zf[data-screen=analytics] .zf-metric-grid");await shot("performance",true);
      await goto("/dashboard/sectors",".zf[data-screen=sector] .zf-sector-legend");await shot("sectors",true);
    });
    await run("utilities",async()=>{
      await goto("/dashboard/history",".zf[data-screen=history] .zf-tab-panel");
      const menu=button("Open menu"),compact=await menu.isVisible();
      if(compact){
        await menu.click();await page.locator(".zf-sheet").waitFor();assert.equal(await page.locator(".zf-sheet nav button").count(),14);
        await shot("navigation");await close();
      }
      for(const [label,name] of [["Display name","name"],["Help and guide","help"],["Data and integrations","data"]]){
        if(compact){
          await menu.click();await page.locator(".zf-sheet").getByRole("button",{name:label,exact:true}).click();
        }else if(name==="name"){
          await page.locator(".zf-user").click();await shot("account");await page.getByRole("menuitem",{name:label}).click();
        }else await button(label).click();
        await page.locator(".zf-sheet").waitFor({state:"hidden"});await page.locator('[role=dialog] h2').first().waitFor();await shot(name);await close();
        if(!before) assert.ok(await page.evaluate(()=>document.activeElement.matches(".zf-menu-btn,.zf-user,.zf-rail-footer button,.zf-top button")),name+" focus");
      }
    });
    if(width!==769)await run("assistant",async()=>{
      if (only && !only.includes("utilities")) await goto("/dashboard/history",".zf[data-screen=history] .zf-tab-panel");
      await button("Open AssistZF").focus();await page.keyboard.press(theme==="light"?"Control+j":"Meta+j");
      await page.locator("#zf-assistant-panel").waitFor();
      for(const mode of ["empty","pending","answer","failure"]){
        await page.evaluate(m=>window.demo(m),mode);await shot("assistant-"+mode);
      }
      await close();if(!before)assert.ok(await button("Open AssistZF").evaluate(el=>document.activeElement===el),"assistant focus");await button("Search symbols").focus();await page.keyboard.press("Control+k");await page.locator(".ledger-search-dialog input:focus").waitFor();
      await pause();
      await close();
      assert.ok(await button("Search symbols").evaluate(el=>document.activeElement===el),"search focus");
    });
  }
  await page.close();
 }
}finally{await browser.close();await server.close()}
