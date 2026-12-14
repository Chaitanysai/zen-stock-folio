// Run after populated.mjs captures all three sets.
import assert from "node:assert/strict";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve("ledger-qa.local");
const notes = {
  markets: "Markets · Allocation | The original legend stops at seven. Phase 6 shows the expanded list in chart order.",
  overview: "Overview · Unrealised results | The expanded list pairs each plotted result with its full name and original signed amount.",
  lots: "Portfolio · Expanded lots | At 390px compare the second card’s company name. Wide tables retain local horizontal scrolling."
};
const dimensions = {1440:960,768:1024,769:1024,390:844,720:480};
const files = (await readdir(resolve(root,"p6-before"))).filter(f=>f.endsWith(".png"));
assert.equal(files.length,30);
const rows = [];
for (const file of files) {
  const [,state,theme,width] = /^([a-z-]+)-(light|dark)-(\d+)\.png$/.exec(file);
  assert.ok(notes[state] && dimensions[width]);
  for (const dir of ["before","after","motion"]) {
    const buffer = await readFile(resolve(root,"p6-"+dir,file));
    assert.equal(buffer.readUInt32BE(16),Number(width));
    assert.equal(buffer.readUInt32BE(20),dimensions[width]);
  }
  rows.push({state,theme,width,file});
}
const out = resolve(root,"phase6-review.html");
await writeFile(out,`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ZenFolio · Phase 6 review</title>
<style>
body{background:#f8f6f0;color:#162137;font:16px/1.5 system-ui;margin:3vw}
h1{font:normal clamp(26px,4vw,46px) Georgia;margin:0 0 16px}
form,main{display:flex;flex-wrap:wrap;gap:16px}label{font-weight:600}
select{display:block;font:inherit;color:inherit;background:white;padding:9px;border:1px solid #82765e;border-radius:6px}
figure{margin:0;flex:1 1 360px;min-width:0}img{display:block;width:100%;max-width:var(--w);margin:8px auto;outline:1px solid #bbb}
a{color:#694810}small{display:block;margin-top:16px}p{margin:12px 0}
</style><h1>ZenFolio / Phase 6</h1>
<form><label>Feature and state<select id="state"></select></label>
<label>Theme<select id="theme"><option>light</option><option>dark</option></select></label>
<label>Width in pixels<select id="width"></select></label></form>
<p aria-live="polite"></p><main></main>
<small>30 comparisons · Select an image for full size. Both panels use reduced motion.
The standard-motion link shows a settled frame. 720px simulates the CSS viewport of a 1440px desktop at 200% zoom.
Synthetic mixed portfolio with a duplicate lot and unavailable FX. Captures target individual panels, so surrounding content and scroll offsets differ. No live services.</small>
<script>
const rows=${JSON.stringify(rows)}, notes=${JSON.stringify(notes)};
const [state,theme,size]=document.querySelectorAll('select');
for(const [key,value] of Object.entries(notes)) state.add(new Option(value.split(' | ')[0],key));
state.value='markets';
function render(){
  const matches=rows.filter(r=>r.state===state.value && r.theme===theme.value);
  const prev=size.value;
  size.replaceChildren();
  for(const w of ['1440','768','390','769','720']) if(matches.some(r=>r.width===w)) size.add(new Option(w,w));
  if(matches.some(r=>r.width===prev)) size.value=prev;
  const row=matches.find(r=>r.width===size.value);
  const p=document.querySelector('p');
  p.textContent=notes[row.state].split(' | ')[1]+' ';
  const link=document.createElement('a');
  link.href='p6-motion/'+row.file;link.textContent='Standard motion frame';p.append(link);
  const main=document.querySelector('main');main.replaceChildren();
  main.style.setProperty('--w',row.width+'px');
  for(const [dir,label] of [['before','Before'],['after','Phase 6']]){
    const fig=document.createElement('figure'),a=document.createElement('a'),img=new Image();
    a.href=img.src='p6-'+dir+'/'+row.file;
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
  for (const [state,width] of [["markets","769"],["lots","390"],["overview","768"],["markets","1440"]]) {
    await page.setViewportSize({width:Number(width),height:dimensions[width]});
    await page.selectOption("#state",state);
    await page.selectOption("#theme","dark");
    await page.selectOption("#width",width);
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    assert.equal(await page.locator("a").count(),3);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await page.locator("p a").getAttribute("href"),"p6-motion/"+state+"-dark-"+width+".png");
  }
} finally { await browser.close(); }
console.log("30 sets verified and gallery smoke checks passed");
