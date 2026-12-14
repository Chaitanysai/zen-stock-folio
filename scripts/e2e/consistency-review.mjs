// Run after consistency.mjs captures all four sets.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve("ledger-qa.local");
const notes={
  "journal": "Journal | P2-01 and P2-03 · Compare issuer suffixes and the complete filter hint at 320px.",
  "overview": "Overview | P2-02 · Daily closes appears near the top at 320px. Wider views may place it below the fold.",
  "insights": "AI Insights | P2-04 · Read the Stock AI Chat subtitle at 320px.",
  "home": "Homepage | Hero and sample statement.",
  "login": "Sign in | Mode selector, fields and focus.",
  "signup": "Create account | Validation controls and password confirmation.",
  "loading": "Session restoration | Loading indicator.",
  "missing": "Page not found | Long path and return action.",
  "portfolio": "Portfolio | Mixed markets and unavailable FX.",
  "trades": "Trades | Equity and derivatives navigation.",
  "history": "History | Closed positions and signed results.",
  "editor": "Journal editor | Overlay containment and save action.",
  "charts": "Markets | Offline quotes and candle error.",
  "sectors": "Sectors | Long sector names and allocation.",
  "performance": "Performance | Gains, losses and counts.",
  "watchlist": "Watchlist | Empty account actions.",
  "news": "News | Scrollable symbols and offline retry.",
  "alerts": "Alerts | Empty state and creation action.",
  "export": "Export | Output formats and controls.",
  "brokers": "Brokers | Disconnected service state.",
  "assistant": "AssistZF | Illustrative answer and financial card.",
  "search": "Search | Keyboard focus in symbol lookup."
};
const dimensions={1440:960,1280:900,1024:900,769:1024,390:844,320:740};
const rows=[];
for(const mode of ["","-motion"])for(const theme of ["light","dark"]){
  const sets=await Promise.all(["before","after"].map(async side=>{
    const path=resolve(root,"p8-"+side+mode);
    const data=JSON.parse(await readFile(resolve(path,theme+".json"),"utf8"));
    assert.equal(data.length,132);
    for(const row of data){
      const [state,,width]=row.key.split("-");
      assert.ok(notes[state]&&dimensions[width]);
      const file=row.key+".jpg";
      assert.ok((await readFile(resolve(path,file))).length>1000);
      if(side==="after"){
        rows.push({state,theme,width,mode,file});
        assert.deepEqual(row.issues,[],row.key);
      }
    }
    return data.map(({key,values})=>({key,values}));
  }));
  assert.deepEqual(sets[1],sets[0]);
}
const out = resolve(root,"phase8-review.html");
await writeFile(out,`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ZenFolio · Phase 8 review</title>
<style>
body{background:#f8f6f0;color:#162137;font:16px/1.5 system-ui;margin:3vw}
h1{font:normal clamp(26px,4vw,46px) Georgia;margin:0 0 16px}
form,main{display:flex;flex-wrap:wrap;gap:16px}label{font-weight:600}
select{display:block;font:inherit;color:inherit;background:white;padding:9px;border:1px solid #82765e;border-radius:6px}
figure{margin:0;flex:1 1 360px;min-width:0}img{display:block;width:100%;max-width:var(--w);margin:8px auto;outline:1px solid #bbb}
a{color:#694810}small{display:block;margin-top:16px}p{margin:12px 0}
</style><h1>ZenFolio / Phase 8</h1>
<form><label>Feature and state<select id="state"></select></label>
<label>Theme<select id="theme"><option>light</option><option>dark</option></select></label>
<label>Width in pixels<select id="width"></select></label><label>Motion<select id="mode"><option value="">Reduced</option><option value="-motion">Standard</option></select></label></form>
<p aria-live="polite"></p><main></main>
<small>528 pairs · Select an image for full size. Stills show settled frames. Synthetic data only. Missing quotes, candle history and disconnected services are expected. No live service validation.</small>
<script>
const rows=${JSON.stringify(rows)}, notes=${JSON.stringify(notes)};
const [state,theme,size,mode]=document.querySelectorAll('select');
for(const [key,value] of Object.entries(notes)) state.add(new Option(value.split(' | ')[0],key));
state.value='journal';
function render(){
  const matches=rows.filter(r=>r.state===state.value && r.theme===theme.value && r.mode===mode.value);
  const prev=size.value;
  size.replaceChildren();
  for(const w of ['320','390','769','1024','1280','1440']) if(matches.some(r=>r.width===w)) size.add(new Option(w,w));
  if(matches.some(r=>r.width===prev)) size.value=prev;
  const row=matches.find(r=>r.width===size.value);
  const p=document.querySelector('p');
  p.textContent=notes[row.state].split(' | ')[1]+' ';
  const main=document.querySelector('main');main.replaceChildren();
  main.style.setProperty('--w',row.width+'px');
  for(const [dir,label] of [['before','Before'],['after','Phase 8']]){
    const fig=document.createElement('figure'),a=document.createElement('a'),img=new Image();
    a.href=img.src='p8-'+dir+row.mode+'/'+row.file;
    img.alt=label+' '+state.selectedOptions[0].text+' '+row.theme+' '+row.width;
    a.append(img);fig.append(label,a);main.append(fig);
  }
}
document.querySelector('form').onchange=render;render();
</script></html>`);
const browser = await chromium.launch({channel:"chrome"});
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(out).href);
  for (const [state,width] of [["journal","320"],["overview","390"],["insights","769"],["home","1280"],["editor","1024"],["history","1440"]]) {
    await page.setViewportSize({width:Number(width),height:dimensions[width]});
    await page.selectOption("#state",state);
    await page.selectOption("#mode",state==="overview"?"-motion":"");
    await page.selectOption("#theme","dark");
    await page.selectOption("#width",width);
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    assert.equal(await page.locator("a").count(),2);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  }
} finally { await browser.close(); }
console.log("528 sets verified and gallery smoke checks passed");
