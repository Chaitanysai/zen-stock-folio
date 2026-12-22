// Run under the existing loopback-only C2 harness. No remote provider calls.
import assert from "node:assert/strict"
import {writeFileSync} from "node:fs"
import {review as source} from "./review.mjs"

export const review=structuredClone(source)
const {stocks,trades,watchlist}=review
stocks[0].ticker=trades[0].ticker=watchlist[0].stockName="INFY"
watchlist[0].rsi=52
stocks[1].market="BSE"
stocks[1].ticker=stocks[2].ticker
stocks[3].market="OTHER"
stocks.push({...stocks[7],ticker:"BRK.B",market:"NYSE"},{...stocks[7],ticker:"MSFT",market:"NASDAQ"})

export async function verify({p,click,btn,nav,resize,press}){
  const d=p.getByRole("dialog"), main=p.locator("main")
  const close=()=>d.waitFor({state:"hidden"})
  const reload=async id=>{
    await p.reload({waitUntil:"domcontentloaded"})
    await main.waitFor()
    await nav(id)
  }
  const shot=name=>p.screenshot({path:".zf/7a-"+name+".png"})
  const labels=async (name,n)=>{
    const list=await d.locator("input,[role=combobox]").evaluateAll(nodes=>nodes.map(e=>({
      label:e.labels?.[0]?.textContent.trim(), id:e.id, required:e.required||e.getAttribute("aria-required")==="true"
    })))
    assert.equal(list.length,n)
    assert.equal(new Set(list.map(a=>a.id)).size,n)
    for(const {label,id,required} of list){
      assert(label && id)
      if (/\*|Status|Market|Exit Price/.test(label)) assert(required,label)
    }
    const tree=await d.ariaSnapshot()
    assert(!/combobox:|spinbutton:|🟢|✅|❌/.test(tree),tree)
    console.log(name,tree)
  }
  const menu=async (section,item)=>{
    await nav(section)
    await click("Actions for INFY")
    await p.getByRole("menuitem",{name:item,exact:true}).click()
    await d.waitFor()
  }
  await p.emulateMedia({reducedMotion:"reduce"})
  const payloads=[]
  await p.route("**/api/ai",route=>{
    payloads.push(route.request().postDataJSON())
    return route.fulfill({json:{response:"Synthetic analysis"}})
  })
  await nav("ai")
  await main.getByText("Synthetic analysis").first().waitFor()
  const ctx=await main.locator("pre").textContent()
  for(const part of ["7 of 8","₹167922","₹158562","₹9360","₹168393","₹9831","6.20%","1 loss)","F&O excluded","USD records excluded: 3"])assert(ctx.includes(part),part)
  assert.equal(payloads[0].portfolioSummary,ctx)
  assert.equal(payloads[0].portfolioContext,ctx)
  await p.getByLabel("Message Stock AI").fill("Explain coverage")
  await click("Send message")
  await main.getByText("Synthetic analysis").nth(1).waitFor()
  assert.equal(payloads.at(-1).type,"chat")
  assert.equal(payloads.at(-1).portfolioContext,ctx)
  writeFileSync(".zf/7a-prompts.json",JSON.stringify(payloads,null,2))
  console.log("01 analysis and chat match visible context",ctx.split("\n").slice(0,13))
  await nav("watchlist")
  await click("Add Stock")
  const field=id=>p.locator("#watchlist-"+id)
  for(const [id,v] of Object.entries({ticker:"LT",cmp:"3500","entry-low":"3500","entry-high":"3499","stop-loss":"3300","target-1":"3700",rsi:"52"})) await field(id).fill(v)
  await click("Add to Watchlist")
  await d.getByRole("alert").waitFor()
  await field("entry-high").fill("3500")
  await click("Add to Watchlist")
  await close()
  const lt=main.locator("tr").filter({hasText:"LT"})
  const editLT=()=>lt.getByText("Edit levels").click()
  assert(await lt.locator(".c2-track i").evaluate(e=>e.getBoundingClientRect().width>0 && e.style.left==="50%"))
  await editLT()
  for(const v of ["-1","101"]){
    await field("edit-rsi").fill(v)
    await click("Save Changes")
    assert.match(await d.innerText(),/0 to 100/)
  }
  for(const v of ["100","","0"]){
    await field("edit-rsi").fill(v)
    await click("Save Changes")
    await close()
    await editLT()
    assert.equal(await field("edit-rsi").inputValue(),v)
  }
  await press("Escape")
  await reload("watchlist")
  await editLT()
  assert.equal(await field("edit-rsi").inputValue(),"0")
  await press("Escape")
  await close()
  console.log("02 equal add/edit, inverted rejection, RSI bounds, clear, zero reload")
  await btn("Add Trade").focus()
  await press("Enter")
  await d.waitFor()
  await labels("03 add",7)
  await click("Add Trade to Portfolio")
  await d.getByText("Missing fields").waitFor()
  const invalid=async()=>assert(await d.locator("input[aria-invalid=true]").evaluateAll(es=>es.length>0 && es.every(e=>!!document.getElementById(e.getAttribute("aria-describedby"))?.textContent)))
  await invalid()
  await d.getByRole("combobox").last().click()
  await p.getByRole("option",{name:/Closed.*Profit/}).click()
  await labels("03 add closed",9)
  await press("Escape")
  await close()
  await p.getByRole("button",{name:"Add Trade",exact:true}).and(p.locator(":focus")).waitFor({timeout:2000})
  await menu("holdings","Edit")
  await labels("03 edit",8)
  await d.getByRole("combobox").click()
  await p.getByRole("option",{name:/Closed.*Profit/}).click()
  await labels("03 edit closed",10)
  await click("Save Changes")
  await invalid()
  await press("Escape")
  await close()
  await p.locator('button[aria-label="Actions for INFY"]:focus').waitFor({timeout:2000})
  console.log("03 names, required semantics, invalid links, keyboard and return focus")

  // setDoc uses WebChannel, so routing REST PATCH alone cannot fail this SDK.
  // Instrument the already-loaded adapter in this isolated page only. Exercise
  // a real rules denial too, then let the normal SDK perform every retry.
  await p.route("**/__synthetic_write/*",async r=>{
    assert.equal(r.request().method(),"PATCH")
    if(r.request().url().endsWith("network"))return r.abort("failed")
    return r.fulfill({status:403,json:{error:{message:"Synthetic denial"}}})
  })
  const install=()=>p.evaluate(async()=>{
    if (window.testWrites) return
    const {firestorePortfolioStore:store}=await import("/src/lib/data/firestorePortfolioStore.ts")
    const save=store.saveSnapshot.bind(store)
    const state=window.testWrites={calls:0,mode:"",denied:false}
    store.saveSnapshot=async(uid,snapshot)=>{
      state.calls++
      const mode=state.mode
      if (!mode) return save(uid,snapshot)
      await new Promise(resolve=>setTimeout(resolve,450))
      if (mode==="rules"){
        const error=await save(uid,{...snapshot,stocks:Array(1001).fill(null)})
        state.denied=!!error
        return error
      }
      const res=await fetch("/__synthetic_write/"+mode,{method:"PATCH"})
      return res.ok?null:"HTTP "+res.status
    }
  })
  const calls=()=>p.evaluate(()=>window.testWrites.calls)
  const mode=value=>p.evaluate(value=>{window.testWrites.mode=value},value)
  async function deny(button,input,value){
    await input.fill(value)
    await install()
    for (const failure of ["403","network","rules"]){
      await mode(failure)
      const start=await calls()
      await click(button)
      await d.getByRole("button",{name:"Saving…",disabled:true}).waitFor()
      await d.evaluate(e=>e.querySelector("form")?.requestSubmit())
      await d.getByText(/Save not confirmed/).waitFor()
      assert.equal(await calls()-start,1)
      assert.equal(await input.inputValue(),value)
      assert.equal(await p.getByText("Transaction updated",{exact:true}).count(),0)
      console.log("failure held draft",button,failure)
    }
    assert(await p.evaluate(()=>window.testWrites.denied))
    await mode("")
    const start=await calls()
    await click(button)
    await close()
    assert.equal(await calls()-start,1)
  }
  await nav("journal")
  await install()
  await click("Add Notes")
  await d.locator("textarea").first().fill("Discarded note")
  await click("Cancel")
  await close()
  assert.equal(await calls(),0)
  await click("Add Notes")
  await deny("Save Journal Entry",d.locator("textarea").first(),"Acknowledged journal")
  await reload("journal")
  await main.getByText("Acknowledged journal").waitFor()
  console.log("04 cancel, journal retry and reload")
  await menu("holdings","Edit")
  await deny("Save Changes",d.getByLabel("Stock Name",{exact:false}),"Confirmed Infosys")
  await reload("holdings")
  await menu("holdings","Edit")
  assert.equal(await d.getByLabel("Stock Name",{exact:false}).inputValue(),"Confirmed Infosys")
  await press("Escape")
  await close()
  await menu("trades","Edit Trade")
  const target=d.getByLabel("Target 1 (₹)")
  await target.fill("0")
  await click("Save Changes")
  await d.getByText(/positive price/).waitFor()
  await deny("Save Changes",target,"982")
  await reload("trades")
  await menu("trades","Edit Trade")
  assert.equal(await target.inputValue(),"982")
  await press("Escape")
  await close()
  console.log("05 equity and setup retry/reload")
  const requests=[]
  const candles=[{time:1704067200,open:100,close:105,high:110,low:95}]
  let outcome="fail"
  await p.route("**/api/candles?*",async r=>{
    const u=new URL(r.request().url())
    requests.push(u.search)
    if(outcome==="fail")return r.fulfill({status:503,json:{code:"LOCAL_DISABLED"}})
    if(outcome==="slow")await new Promise(resolve=>setTimeout(resolve,650))
    await r.fulfill({json:{candles}})
  })
  await nav("charts")
  await btn("Retry").waitFor()
  await click("5 Days")
  await btn("Retry").waitFor()
  const start=requests.length
  await click("Retry")
  await btn("Retry").waitFor()
  assert.equal(requests.length,start+1)
  outcome="slow"
  await click("Retry")
  await main.getByText("Loading candles…").waitFor()
  await main.getByText("Loading candles…").waitFor({state:"hidden"})
  assert.equal(await btn("Retry").count(),0)
  assert.match(requests.at(-1),/symbol=INFY&range=5d&market=NSE&refresh=1/)
  const ticker=p.getByLabel("Chart ticker")
  await ticker.selectOption("NSE:ZFLEAF")
  await main.getByText("Loading candles…").waitFor()
  await ticker.selectOption("BSE:ZFLEAF")
  await p.waitForTimeout(750)
  await main.getByText("Chart unavailable for this listing.").waitFor()
  await ticker.selectOption("OTHER:ZFARC")
  await main.getByText("Chart unavailable for this listing.").waitFor()
  outcome="ok"
  await p.getByLabel("Chart currency").selectOption("USD")
  for(const key of ["US:ZFORBIT","NYSE:BRK.B","NASDAQ:MSFT"]){
    await ticker.selectOption(key)
    await main.getByText("Loading candles…").waitFor({state:"hidden"})
    assert.equal(await ticker.inputValue(),key)
    assert(requests.at(-1).includes("market=US") && requests.at(-1).includes("symbol="+key.split(":")[1]),requests.at(-1))
  }
  const symbols=await p.evaluate(async()=>{
    const {providerSymbol}=await import("/src/lib/artwork.ts")
    return ["BRK.A","BRK.B","BRK..B","BRK.NS"].map(ticker=>providerSymbol({ticker,market:"NYSE"})??null)
  })
  assert.deepEqual(symbols,["BRK.A","BRK.B",null,null])
  console.log("06 chart requests",requests,"artwork",symbols)
  const logo='img[src="/artwork/Infosys_logo.svg"]'
  async function checkLogo(parent){
    const img=parent.locator(logo).first()
    await img.waitFor()
    await img.evaluate(e=>e.decode())
    console.log("logo",await img.evaluate(e=>[e.naturalWidth,e.naturalHeight,e.width,e.height,getComputedStyle(e).objectFit]))
    assert(await img.evaluate(e=>e.naturalWidth===400 && e.naturalHeight===160 &&
      e.width>0 && e.height>0 && getComputedStyle(e).objectFit==="contain"))
  }
  await nav("holdings")
  for(const theme of ["light","dark"]){
    await resize(1440,960)
    if(await p.evaluate(()=>document.documentElement.classList.contains("dark"))!==(theme==="dark"))await click("Switch to "+theme+" theme")
    for(const width of [1920,1440,1024,768,390,320]){
      await resize(width,width>1024?960:844)
      const edges=await p.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect()
        const h=rect(".shell-header"),b=rect(".c2-page"),m=document.querySelector("main")
        return [h.left-b.left,h.right-b.right,m.scrollWidth-m.clientWidth,document.documentElement.scrollWidth-innerWidth]
      })
      console.log("07/10",theme,width,edges)
      assert(edges.every(v=>Math.abs(v)<=1))
      if(width===1440||width===390){
        if(width>=1024){
          await checkLogo(main)
          await main.locator(logo).first().screenshot({path:".zf/7a-"+theme+"-logo.png"})
        }
        await shot(theme+width+"-row")
        await click("Inspect INFY")
        await checkLogo(d)
        await shot(theme+width+"-inspector")
        await press("Escape")
        await close()
        await click("Search portfolio")
        await p.getByLabel("Symbol or section").fill("INFY")
        await checkLogo(p.locator('[role=dialog]'))
        await shot(theme+width+"-search")
        await press("Escape")
        await p.getByLabel("Symbol or section").waitFor({state:"hidden"})
      }
    }
  }
  console.log("Phase 7A browser checks passed")
}
