// Playwright-only examples. No external requests, credentials or persisted data.
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const stock = { ticker:"RELIANCE", stockName:"Reliance Industries Limited", sector:"Energy", market:"NSE", currency:"INR", entryDate:"2026-01-10", entryPrice:2450, cmp:2612.35, quantity:1250, status:"Active" };
const strategy = { ticker:stock.ticker, entryPrice:2450, livePrice:2612, stopLoss:2300, trailingStopLoss:2400, target1:2650, target2:2700, target3:2850 };
const alert = {id:"one",ticker:"RELIANCE",type:"target_hit",targetPrice:2600,direction:"above",triggered:true,createdAt:"2026-01-10",triggeredAt:"2026-12-10"};
export const snapshot = {
  stocks:[{...stock,notes:{tradeReason:"Review the operating margin after the next quarterly earnings update.",strategyUsed:"Earnings review"}},{...stock,ticker:"INFY",stockName:"Infosys Limited",quantity:50,sector:"Technology"}],
  trades:[strategy], executions:[],
  watchlist:[{...strategy,stockName:"RELIANCE",cmp:2612,entryZoneLow:2350,entryZoneHigh:2460,rsi:49,sma50:2500,ema10:2510,ema21:2505}],
  alerts:[alert,{...alert,id:"two",ticker:"INFY",triggered:false,triggeredAt:undefined}],
  fnoTrades:[{id:"f1",symbol:"RELIANCE",instrumentType:"FUT",entryPrice:2500,entryDate:"2026-12-01",expiry:"31-12-2026",lotSize:250,lots:1,status:"Open"}]
};
export const syncModule = `export const useBrokerSync=()=>({
  connection:{expiresAt:"2026-12-11T00:00:00Z"},
  preview:{generatedAt:"2026-12-10T05:00:00Z",holdingsSeen:2,executionsSeen:1,executionsAdded:1,unchangedPositions:1,
    openPositions:[{ticker:"INFY",before:null,after:{quantity:50,averagePrice:2450}}],
    closedPositions:[],unmatched:[],warnings:[],conflicts:[]}
})`;
const provider = {id:"groww",name:"Groww",authProduct:"Trading API",methods:{apiKeys:true,oauth:false},enabled:true,setupIssues:[],callbackUrl:null,limitations:[],data:{},history:{}};
export function featureApi(route,url) {
  const api = {
    "/api/brokers/providers":{providers:[provider,{...provider,id:"zerodha",name:"Zerodha",enabled:false,unavailableReason:"Unavailable in preview"}],storeReady:true,setupIssues:[]},
    "/api/brokers/connections":{connections:[]},
    "/api/search":{query:url.searchParams.get("q"),notes:[],hits:url.searchParams.get("q")==="none"?[]:[{symbol:"RELIANCE",name:stock.stockName,exchange:"NSE",instrumentType:"Equity",provider:"fixture"}]},
    "/api/news":{items:[{id:"local",ticker:"RELIANCE",headline:"Quarterly results calendar and investor update",summary:"Illustrative news item for the isolated review. The company calendar includes its next results briefing and a transcript for shareholders.",source:"Local example",publishedAt:"2026-12-10T04:50:00Z",url:"https://example.invalid",sentiment:"neutral"}]},
    "/api/ai":{response:"**Portfolio review**\n\nThis isolated example shows how longer analysis wraps. Review the sector allocation alongside the original entry notes.\n\n- Check the recorded cost basis.\n- Compare exposure across holdings."}
  };
  return api[url.pathname] ? route.fulfill({json:api[url.pathname]}) : route.abort();
}

export async function review(page,theme,baseline,motion,contrast) {
  const out=resolve("ledger-qa.local",baseline?"phase4-before":motion?"features-motion":"features");
  await mkdir(out,{recursive:true});
  page.setDefaultTimeout(3500);
  const button=name=>page.getByRole("button",{name,exact:typeof name==="string"}).first();
  const click=name=>button(name).click();
  const dialog=page.locator('[role=dialog]:visible,[role=alertdialog]:visible').last();
  const close=async()=>{await page.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});};
  const only=process.argv.find(s=>s.startsWith("--only="))?.slice(7).split(",");
  for(const [width,height] of [[1440,960],[768,1024],[390,844]]){
    await page.setViewportSize({width,height});
    const shot=async(name,modal=false)=>{
      if(modal) await dialog.waitFor();
      if(["reply","thinking","ai-error"].includes(name)){
        await page.waitForTimeout(400);
        await page.locator(".ledger-chat").evaluate(n=>n.scrollIntoView({block:"center",behavior:"instant"}));
      }
      await page.waitForTimeout(motion?380:145);
      const id=[name,theme,width].join("-");
      const issues=await page.evaluate(()=>{
        const list=[];
        if(document.documentElement.scrollWidth>innerWidth) list.push("page");
        for(const n of document.querySelectorAll('[role=dialog],[role=alertdialog],[role=listbox],[role=menu],.zf-stage')){
          const b=n.getBoundingClientRect();
          if(!b.width)continue;
          if(b.left < -1 || b.right>innerWidth+1 || n.scrollWidth>n.clientWidth+1 || (n.matches('[role=dialog],[role=alertdialog]')&&(b.top < -1||b.bottom>innerHeight+1))) list.push(n.getAttribute("role")||"stage");
        }
        return list;
      });
      if(issues.length) console.log("overflow",id,issues);
      if(!baseline && issues.length) process.exitCode=1;
      await page.screenshot({path:resolve(out,id+".png"),animations:"disabled"});
      console.log(id);
    };
    async function run(section,steps){
      if(only&&!only.includes(section))return;
      try{
        if(page.url()==="about:blank" || page.url().endsWith("/"+section) || !await page.locator(".zf").count()) await page.goto("http://127.0.0.1:5239/dashboard/"+section,{timeout:90000,waitUntil:"domcontentloaded"});
        else {
          for(let i=0;i<3 && await dialog.count();i++) await close();
          await page.evaluate(s=>{
            history.pushState({}, "", "/dashboard/"+s);
            dispatchEvent(new PopStateEvent("popstate"));
          },section);
        }
        const screen=({portfolio:"holdings",insights:"ai"})[section]??section;
        await page.locator(".zf[data-screen="+screen+"]").waitFor({timeout:60000});
        await page.evaluate(()=>{document.querySelector(".zf-stage").scrollTop=0;window.scrollTo(0,0);});
        await page.locator(".zf-tab-panel").waitFor({timeout:15000});
        await page.waitForTimeout(motion?400:190);
        await steps();
      }catch(e){console.log("FAILED",section,theme,width,e.message.slice(0,220));process.exitCode=1;}
    }
    await run("portfolio",async()=>{
      if(width===1440){
        const ratios=await page.evaluate(contrast);
        console.log("contrast",theme,ratios);
        for(const [key,value] of Object.entries(ratios))assert.ok(value>=(["input","ring"].includes(key)?3:4.5),key);
      }
      await click("Add trade");await shot("equity-add",true);
      await button("Entry date").click();await shot("calendar");await page.keyboard.press("Escape");await page.waitForTimeout(280);await close();
      await click("Import");await shot("import",true);
      await page.locator('input[type=file]').first().setInputFiles({name:"example.csv",mimeType:"text/csv",buffer:Buffer.from("Ticker,Stock Name,Entry Date,Entry Price,CMP,52W High,Quantity,Exit Price,Exit Date,Status\nRELIANCE,Reliance Industries,10-Jan-2026,2450,2612.35,2856.15,15,,,Active")});
      await page.locator('[name="statement-broker"]').first().waitFor({timeout:15000});
      await shot("preview",true);
      await page.locator('[name="statement-broker"]').first().check();
      await shot("mapping",true);await close();
      await page.locator('.zf-position-details-toggle:visible,button[aria-label^="Show transaction details"]:visible').first().click();
      await click(/^Edit .* transaction/);await shot("equity-edit",true);await close();
      await page.locator("#broker-sync-title").scrollIntoViewIfNeeded();await shot("sync");await click("Unlink");await shot("unlink",true);await close();
      if(!baseline) await page.waitForFunction(()=>document.activeElement?.textContent.trim()==="Unlink",null,{timeout:2500});
    });
    await run("trades",async()=>{
      await page.getByRole("tab",{name:/F&O positions/}).click();
      await page.locator(".fno-add-btn").first().click();await shot("fno-add",true);await close();
      if(await button("Show trade details").isVisible()) await click("Show trade details");
      await click("Edit RELIANCE trade");await shot("fno-edit",true);await close();
      await click("Delete RELIANCE trade");await shot("confirm",true);await close();
      if(!baseline) await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Delete RELIANCE trade",null,{timeout:2500});
      await page.getByRole("tab",{name:/Equity trades/}).click();
      await click("Actions for RELIANCE");await page.getByRole("menuitem",{name:/Edit/}).click();await shot("strategy",true);
    });
    await run("watchlist",async()=>{
      await click("Add Stock");await shot("watch-add",true);await close();
      if(await button(/Edit .* watchlist entry/).isVisible()) await click(/Edit .* watchlist entry/);
      else {await click("Actions for RELIANCE");await page.getByRole("menuitem",{name:/Edit/}).click();}
      await shot("watch-edit",true);
    });
    await run("journal",async()=>{
      await click("Add Notes");await shot("note-add",true);await close();
      await click("Edit");await shot("note-edit",true);
    });
    await run("alerts",async()=>{
      await shot("alerts");await click("New Alert");await shot("alert-create",true);
      await page.locator("#alert-type").click();await shot("alert-select");await page.keyboard.press("Escape");await page.waitForTimeout(270);await close();
      await click(/^Notifications/);await shot("notifications",true);await close();
      await button("Search symbols").focus();await page.keyboard.press(theme==="dark"?"Meta+k":"Control+k");
      const input=page.getByRole("combobox",{name:"Search by name or ticker"});
      await input.fill("rel");await page.getByRole("option").first().waitFor();await input.press("ArrowDown");await shot("search",true);
      await input.fill("none");await page.waitForTimeout(520);await shot("no-results",true);await close();
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Search symbols");
    });
    await run("export",()=>shot("export"));
    await run("brokers",async()=>{
      await shot("brokers");await page.locator(".zf-broker-tile button:enabled").first().click();await shot("connect",true);
    });
    await run("news",async()=>{
      await shot("news");
      await page.route("**/api/news",r=>r.abort());
      await page.locator('[aria-label*="efresh"][aria-label*="news" i]').first().click();
      await page.getByText("News is unavailable").waitFor();await shot("news-error");
      await page.unroute("**/api/news");
    });
    await run("charts",()=>shot("market"));
    await run("insights",async()=>{
      await shot("insights");
      let release;
      const pending=new Promise(done=>{release=done;});
      await page.route("**/api/ai",async r=>{await pending;await r.fallback();});
      try {
        await click(/Portfolio health/i);await page.locator('.ledger-chat [role=status]').waitFor();await shot("thinking");
      } finally {release();}
      await page.locator(".ledger-chat time").nth(1).waitFor();await shot("reply");
      await page.route("**/api/ai",r=>r.abort());
      await click(/Risk analysis/i);await page.locator('.ledger-chat [role=alert]').waitFor();await shot("ai-error");
      await page.unroute("**/api/ai");
    });
  }
}
