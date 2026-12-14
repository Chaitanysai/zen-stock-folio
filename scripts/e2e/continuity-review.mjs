// Run after continuity.mjs captures all three sets.
import assert from "node:assert/strict";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve("ledger-qa.local");
const notes = {
  history: "History · All time | Wide tables switch to cards when the report panel narrows.",
  month: "History · 30 days | Compare the filtered total and signed results.",
  week: "History · 7 days | The selected period stays visible above the results.",
  "history-empty": "History · Empty | Check the guidance before a trade closes.",
  performance: "Performance | Compare signed amounts at 769px with the side rail open.",
  sectors: "Sectors | Long names wrap while the amounts and shares stay aligned.",
  "sectors-empty": "Sectors · Empty | Check the empty portfolio message.",
  signin: "Access · Sign in | Check the active mode, labels and recovery link.",
  signup: "Access · Register | Check the mode and confirmation field.",
  validation: "Access · Validation | Check feedback beside the form.",
  reset: "Access · Reset | Check recovery and the return path.",
  notice: "Access · Notice | Check existing account feedback.",
  loading: "Access · Loading | Check the waiting state against both backgrounds.",
  missing: "Recovery · Long URL | Existing 404 retained after reviewing wrapping and recovery.",
  navigation: "Workspace · Mobile navigation | Check the drawer and active section.",
  account: "Workspace · Account | Check menu alignment and account actions.",
  name: "Workspace · Display name | Check the field focus and save control.",
  help: "Workspace · Help | Instructions cover the side rail and mobile menu.",
  data: "Workspace · Integrations | Check the unavailable service state.",
  "assistant-empty": "AssistZF · Empty | Check suggested questions and the composer.",
  "assistant-pending": "AssistZF · Pending | Text conveys progress with reduced motion.",
  "assistant-answer": "AssistZF · Reply | Check long answers and signed values in cards.",
  "assistant-failure": "AssistZF · Failure | Check recovery and retry visibility.",
};
const dimensions = {1440:960, 768:1024, 390:844, 769:1024};
const files = (await readdir(resolve(root,"p5-before"))).filter(f=>f.endsWith(".png"));
assert.equal(files.length,150);
const rows = [];
for (const file of files) {
  const [,state,theme,width] = /^([a-z-]+)-(light|dark)-(\d+)\.png$/.exec(file);
  assert.ok(notes[state] && dimensions[width]);
  for (const dir of ["before","after","motion"]) {
    const buffer = await readFile(resolve(root,"p5-"+dir,file));
    assert.equal(buffer.readUInt32BE(16),Number(width));
    assert.equal(buffer.readUInt32BE(20),dimensions[width]);
  }
  rows.push({state,theme,width,file});
}
const out = resolve(root,"phase5-review.html");
await writeFile(out,`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ZenFolio · Phase 5 review</title>
<style>
body{background:#f8f6f0;color:#162137;font:16px/1.5 system-ui;margin:3vw}
h1{font:normal clamp(26px,4vw,46px) Georgia;margin:0 0 16px}
form,main{display:flex;flex-wrap:wrap;gap:16px}label{font-weight:600}
select{display:block;font:inherit;color:inherit;background:white;padding:9px;border:1px solid #82765e;border-radius:6px}
figure{margin:0;flex:1 1 360px;min-width:0}img{display:block;width:100%;max-width:var(--w);margin:8px auto;outline:1px solid #bbb}
a{color:#694810}small{display:block;margin-top:16px}p{margin:12px 0}
</style><h1>ZenFolio / Phase 5</h1>
<form><label>Feature and state<select id="state"></select></label>
<label>Theme<select id="theme"><option>light</option><option>dark</option></select></label>
<label>Width in pixels<select id="width"></select></label></form>
<p aria-live="polite"></p><main></main>
<small>150 comparisons · Select an image for full size. Both panels use reduced motion.
The standard-motion link shows a settled frame. The 769px probe covers populated reports and utilities only.
Synthetic accounts, positions and replies. No live authentication, quotes, FX, integrations or assistant calls.</small>
<script>
const rows=${JSON.stringify(rows)}, notes=${JSON.stringify(notes)};
const [state,theme,size]=document.querySelectorAll('select');
for(const [key,value] of Object.entries(notes)) state.add(new Option(value.split(' | ')[0],key));
state.value='performance';
function render(){
  const matches=rows.filter(r=>r.state===state.value && r.theme===theme.value);
  const prev=size.value;
  size.replaceChildren();
  for(const w of ['1440','768','390','769']) if(matches.some(r=>r.width===w)) size.add(new Option(w,w));
  if(matches.some(r=>r.width===prev)) size.value=prev;
  const row=matches.find(r=>r.width===size.value);
  const p=document.querySelector('p');
  p.textContent=notes[row.state].split(' | ')[1]+' ';
  const link=document.createElement('a');
  link.href='p5-motion/'+row.file;link.textContent='Standard motion frame';p.append(link);
  const main=document.querySelector('main');main.replaceChildren();
  main.style.setProperty('--w',row.width+'px');
  for(const [dir,label] of [['before','Before'],['after','Phase 5']]){
    const fig=document.createElement('figure'),a=document.createElement('a'),img=new Image();
    a.href=img.src='p5-'+dir+'/'+row.file;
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
  for (const [state,width] of [["performance","769"],["navigation","390"],["signin","768"],["assistant-answer","1440"]]) {
    await page.setViewportSize({width:Number(width),height:dimensions[width]});
    await page.selectOption("#state",state);
    await page.selectOption("#theme","dark");
    await page.selectOption("#width",width);
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    assert.equal(await page.locator("a").count(),3);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await page.locator("p a").getAttribute("href"),"p5-motion/"+state+"-dark-"+width+".png");
  }
} finally { await browser.close(); }
console.log("150 sets verified and gallery smoke checks passed");
