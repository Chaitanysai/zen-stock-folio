// Local presentation QA only. The browser cannot reach application services.
import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import react from "@vitejs/plugin-react-swc";

const before = process.argv.includes("--before");
const motion = process.argv.includes("--motion");
const output = resolve("ledger-qa.local",before?"p6-before":motion?"p6-motion":"p6-after");
await mkdir(output,{recursive:true});
const probe=process.argv.includes("--probe");
const host=probe?"http://127.0.0.1:5247":"http://127.0.0.1:5246";
const stock={ticker:"AURORA",stockName:"Aurora Infrastructure and Engineering Limited",quantity:12500,entryPrice:1480,cmp:1530,market:"NSE",currency:"INR",status:"Active",entryDate:"01-Oct-2026",sector:"Renewable energy and infrastructure services"};
const rows=Array.from({length:12},(_,i)=>({...stock,ticker:i<2?"AURORAINFRA0"+i:"ZEN"+i,stockName:stock.stockName+" Series "+i,cmp:[1530,1300,1480][i%3],quantity:12500-i*500}));
rows.push({...rows[0],quantity:23,entryPrice:1320,entryDate:"04-Oct-2026"},{...stock,ticker:"WEST",market:"US",currency:"USD",quantity:2});
const auth=`
  export const AuthProvider=({children})=>children;
  const user={id:"review",email:"review@example.invalid"};
  export function useAuth(){
    const active=location.pathname.startsWith("/dashboard");
    return {user:active?user:null,isAuthenticated:active,isConfigured:true,isLoading:location.search.includes("loading"),resetPassword:async()=>{}};
  }`;
const server=await createServer({configFile:false,cacheDir:probe?"node_modules/.vite-p6-probe":"node_modules/.vite-p6",plugins:[{
  name:"isolated-fixtures",enforce:"pre",load(id){
    if(id.endsWith("/contexts/AuthContext.tsx"))return auth;

    if(id.endsWith("/hooks/usePortfolioSync.ts"))return `
      const sync={load:async()=>({status:"ready",snapshot:{stocks:location.search.includes("empty")?[]:location.search.includes("seven")?${JSON.stringify(rows.slice(0,7))}:${JSON.stringify(rows)},trades:[],watchlist:[],alerts:[],executions:[],fnoTrades:[]}}),save:async()=>null};
      export const usePortfolioSync=()=>sync, displayNameKeyFor=()=>"review",loadDisplayNameFromServer=async()=>null,saveDisplayNameToServer=async()=>null;`;
  }
},react()],resolve:{alias:{"@":resolve("src")}},server:{host:"127.0.0.1",port:probe?5247:5246,strictPort:true,hmr:false}});
await server.listen();
const browser=await chromium.launch({channel:"chrome"});

try{
 for(const theme of process.argv.includes("--dark-only") ? ["dark"] : ["light","dark"]){
  const page=await browser.newPage({hasTouch:probe,colorScheme:theme,reducedMotion:motion?"no-preference":"reduce",serviceWorkers:"block"});
  page.setDefaultTimeout(4500);
  await page.clock.setFixedTime(new Date("2026-12-10T06:00:00Z"));
  await page.route("**/*",r=>{
    const u=new URL(r.request().url());
    return u.origin===host&&!u.pathname.startsWith("/api/")&&r.request().method()==="GET"?r.continue():r.abort();
  });
  page.on("pageerror",e=>{console.log("ERROR",e.message.slice(0,110));process.exitCode=1});
  const pause=()=>page.waitForTimeout(motion?600:165);
  const goto=async(path,selector)=>{
    if(page.url()==="about:blank")await page.goto(host+path,{waitUntil:"domcontentloaded",timeout:90000});
    else await page.evaluate(path=>{history.pushState({},"",path);dispatchEvent(new PopStateEvent("popstate"));window.scrollTo(0,0)},path);
    await page.locator(selector).first().waitFor({timeout:30000});
    await pause();
  };
  if (probe) {
    await page.setViewportSize({width:390,height:844});
    for (const size of ["empty","seven","dense"]) {
      await page.goto(host+"/dashboard/charts?"+size,{waitUntil:"domcontentloaded",timeout:90000});
      if (size==="empty") await page.getByText(/Add stocks to your portfolio/).first().waitFor({timeout:25000});
      else await page.locator(".zf-allocation li").first().waitFor({timeout:25000});
      const more=page.locator("[data-allocation-toggle]");
      assert.equal(await more.count(),size==="dense"?1:0);
      if(size==="seven")assert.equal(await page.locator(".zf-allocation li").count(),7);
    }
    for (const [path,selector] of [["charts","[data-allocation-toggle]"],["",".zf-results summary"],["portfolio",".zf-position-details-toggle:visible"]]) {
      await goto("/dashboard"+(path?"/"+path:""),selector);
      const trigger=page.locator(selector).first();
      await trigger.tap();
      await pause();
      if(path==="charts"){
        const items=await page.locator(".zf-allocation li").allTextContents();
        assert.equal(items.length,rows.length);
        const total=rows.reduce((s,r)=>s+r.quantity*r.entryPrice,0);
        rows.forEach((r,i)=>{
          assert.ok(items[i].startsWith(r.ticker));
          assert.ok(items[i].endsWith((r.quantity*r.entryPrice*100/total).toFixed(1)+"%"));
        });
      }
      const measured=await page.evaluate(()=>{
        const rgb=s=>s.match(/[\d.]+/g).map(Number);
        function lumen(s){
          return .05+rgb(s).slice(0,3).reduce((v,c,i)=>v+[.2126,.7152,.0722][i]*(c<=10?c/3294.6:((c/255+.055)/1.055)**2.4),0);
        }
        return [...document.querySelectorAll(".zf-allocation li div,.zf-allocation li b,.zf-allocation small,.zf-results small,.zf-results td,.zf-position-mobile-name,.zf-position-mobile-actions button,.zf-position-details-toggle,.zf-results summary,[data-allocation-toggle]")].filter(e=>e.offsetWidth).map(e=>{
          let bg=e;
          while(bg.parentElement&&rgb(getComputedStyle(bg).backgroundColor)[3]===0)bg=bg.parentElement;
          const a=lumen(getComputedStyle(e).color),b=lumen(getComputedStyle(bg).backgroundColor);
          return [Math.max(a/b,b/a),e.matches("button,summary")?Math.min(e.offsetWidth,e.offsetHeight):100,e.className];
        });
      });
      assert.ok(measured.length);
      console.log(theme,path,Math.min(...measured.map(m=>m[0])),Math.min(...measured.map(m=>m[1])));
      assert.deepEqual(measured.filter(([contrast,target])=>contrast<4.5||target<44).slice(0,2),[]);
      await trigger.tap();
    }
    await page.close();
    continue;
  }
  for(const [slug,name,selector] of [["charts","markets","h3"],["","overview",".zf-pnl-chart"],["portfolio","lots","#zf-positions-title"]]){
    await page.setViewportSize({width:1440,height:960});
    await goto("/dashboard"+(slug?"/"+slug:""),selector);
    const anchor=name==="markets"?page.getByRole("heading",{name:"Allocation",exact:true}):page.locator(selector).first();
    await anchor.waitFor({timeout:20000});
    for(const width of [1440,768,390,769,720]){
      await page.setViewportSize({width,height:width===1440?960:width===390?844:width===720?480:1024});
      await pause();
      const key=name+"-"+theme+"-"+width;
      const toggle=page.locator(name==="lots"?'.zf-position-details-toggle:visible,button[aria-label*="transaction details for"]:visible':name==="markets"?"[data-allocation-toggle]":".zf-results summary").first();
      if(name==="lots"||!before){
        await toggle.focus();
        if(!await toggle.evaluate(e=>e.getAttribute("aria-expanded")==="true"||e.parentElement.open))await page.keyboard.press("Enter");
        await pause();
      }
      const target=name==="lots"?toggle:name==="overview"?page.locator("#zf-pnl-title"):anchor;
      await target.evaluate(e=>{e.style.scrollMarginTop="86px";e.scrollIntoView({block:"start",behavior:"instant"})});
      await page.waitForTimeout(160);
      const issues=await page.evaluate(()=>[...(document.documentElement.scrollWidth>innerWidth?["page"]:[]),...Array.from(document.querySelectorAll(".zf-position-mobile-name,.zf-position-mobile-card strong,.zf-allocation li,.zf-results td,.zf-results th")).filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.tagName).slice(0,3)]);
      console.log(key,issues.join(","));
      if(!before&&issues.length)process.exitCode=1;
      const financial=await page.locator(name==="overview"?"table:has(caption:text('Unrealised profit')) tbody td":name==="lots"?".zf-position-mobile-card:visible dd,tbody:visible td:not(:has(table))":"h3:text-is('Allocation')").allTextContents();
      const file=key+".json";
      if(before)await writeFile(resolve(output,file),JSON.stringify(financial));
      else assert.deepEqual(financial,JSON.parse(await readFile(resolve(output,"../p6-before",file))));
      await page.screenshot({path:resolve(output,key+".png"),animations:"disabled"});
      if(!before&&name==="markets")assert.ok(await page.locator(".zf-allocation li").count()>=12);
      if(!before||name==="lots"){
        if(name!=="lots"){
          await toggle.focus();
          await page.keyboard.press("Tab");
          const panel = page.locator(name==="markets"?".zf-allocation ol":".zf-results > div");
          assert.ok(await panel.evaluate(e=>document.activeElement===e));
          await page.keyboard.press("End");
          await page.waitForTimeout(320);
          assert.ok(await panel.evaluate(e=>e.scrollHeight<=e.clientHeight||e.scrollTop>0));
          await panel.evaluate(e=>e.scrollTop=0);
        }
        await toggle.focus();await page.keyboard.press("Enter");await pause();
        assert.ok(await toggle.evaluate(e=>e===document.activeElement));
      }
    }
  }
  await page.close();
 }
}finally{await browser.close();await server.close()}
