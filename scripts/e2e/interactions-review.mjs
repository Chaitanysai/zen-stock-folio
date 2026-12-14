// Run after interactions.mjs has captured each mode on both revisions.
import {chromium} from "playwright";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {stat,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";

const root=resolve("ledger-qa.local");
const labels={
  overview:"Overview · grouped entry and sector labels",
  portfolio:"Portfolio · holdings and summary",
  history:"History · period selection",
  markets:"Markets · allocation and chart states",
  watchlist:"Watchlist · empty state",
  journal:"Journal · entries and actions",
  performance:"Performance · signed metrics",
  access:"Sign in · mode selection",
  assistant:"AssistZF · latest reply",
  dialog:"Navigation · symbol search",
};
const movies={account:"Account modes",period:"History filters",search:"Search and dismissal",answer:"AssistZF pending to reply"};
const widths=[1440,1024,769,390,320];
for(const side of ["before","after"]) for(const theme of ["light","dark"]) for(const mode of ["","-motion"]){
  const dir=resolve(root,"p7-"+side+mode);
  for(const id of Object.keys(labels))for(const w of widths)
    assert.ok((await stat(resolve(dir,id+"-"+theme+"-"+w+".jpg"))).size>1000);
  for(const id of Object.keys(movies))assert.ok((await stat(resolve(dir,id+"-"+theme+".js"))).size>1000);
}
const file=resolve(root,"phase7-review.html");
await writeFile(file,`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Phase 7 · ZenFolio</title>
<style>
*{box-sizing:border-box}body{background:#f8f6f2;color:#172741;margin:0;font:15px/1.55 system-ui}
header{background:#101a2b;color:#fff;padding:26px 4vw}header b{color:#ddbd7a;letter-spacing:.12em;font-size:12px}
h1{font:normal clamp(25px,4vw,42px) Georgia;margin:7px 0}main{margin:20px 4vw}
nav,section{display:flex;gap:14px;flex-wrap:wrap}nav{align-items:end}
select,button{display:block;max-width:100%;font:inherit;min-height:44px;padding:8px 14px;background:white;border:1px solid #8e8b80;border-radius:7px;color:inherit}
label{max-width:100%;font-weight:600}button{background:#192c47;color:white;cursor:pointer}
figure{flex:1 1 340px;min-width:0;margin:18px 0}img{display:block;width:100%;max-width:var(--w);margin:auto}
figcaption{margin-bottom:9px;font-weight:bold}a{display:block;background:#e8e5df;border:1px solid #d5d2cb}
small{display:block;margin-top:18px;color:#455164}button:disabled{opacity:.6}
</style>
<header><b>ZENFOLIO / PHASE 07</b><h1>Interaction review</h1>200 paired views · 16 paired recordings</header>
<main><nav>
<label>Theme<select id="theme"><option>light</option><option>dark</option></select></label>
<label>Motion<select id="mode"><option value="-motion">Standard</option><option value="">Reduced</option></select></label>
<label>Screen<select id="view"></select></label><label>Width<select id="size"></select></label>
</nav>
<section><figure><figcaption>Before</figcaption><a><img alt="Original screen"></a></figure>
<figure><figcaption>Phase 7</figcaption><a><img alt="Revised screen"></a></figure></section>
<nav><label>Recorded interaction<select id="film"></select></label><button>Play comparison</button><button>Show stills</button></nav>
<p role="status"></p>
<small>Stills show settled states. Select either image for full size. Recordings use the selected theme and motion preference at fixed widths. Frames come from independent Chrome runs and may skip frames under load. Playback starts on request. All data is synthetic. Live prices, candles, login and assistant services are disconnected.</small>
</main><script>
const [theme,mode,view,size,film]=document.querySelectorAll("select");
const [start,stop]=document.querySelectorAll("button"), statusLine=document.querySelector("p");
const images=[...document.images];
for(const [key,text] of Object.entries(${JSON.stringify(labels)})) view.add(new Option(text,key));
for(const w of ${JSON.stringify(widths)}) size.add(new Option(w,w));
for(const [key,text] of Object.entries(${JSON.stringify(movies)})) film.add(new Option(text,key));
const folder=i=>"p7-"+(i?"after":"before")+mode.value+"/";
let run=0;
function still(){
  run++;start.disabled=false;
  statusLine.textContent="Showing "+size.value+"px stills";
  images.forEach((img,i)=>{
    img.style.setProperty("--w",size.value+"px");
    img.parentNode.href=img.src=folder(i)+view.value+"-"+theme.value+"-"+size.value+".jpg";
  });
}
function load(i){
  return new Promise((resolve,reject)=>{
    const s=document.createElement("script");
    window.play=frames=>{s.remove();resolve(frames)};
    s.onerror=reject;s.src=folder(i)+film.value+"-"+theme.value+".js";document.body.appendChild(s);
  });
}
start.onclick=async()=>{
  const id=++run;start.disabled=true;
  statusLine.textContent="Loading frames…";
  try{
    const left=await load(0);
    if(id!==run)return;
    const right=await load(1);
    if(id!==run)return;
    const w=["answer","search"].includes(film.value)?390:1440;
    statusLine.textContent=film.selectedOptions[0].text+" · "+w+"px";
    const begin=performance.now(), indexes=[-1,-1];
    function frame(t){
      if(id!==run)return;
      let more=false;
      [left,right].forEach((list,i)=>{
        const img=images[i];let n=indexes[i];
        while(n+1<list.length && (list[n+1][0]-list[0][0])*1000<=t-begin)n++;
        if(n!==indexes[i]){
          img.style.setProperty("--w",w+"px");img.parentNode.removeAttribute("href");
          img.src="data:image/jpeg;base64,"+list[n][1];indexes[i]=n;
        }
        more ||= n+1<list.length;
      });
      if(more)requestAnimationFrame(frame);else start.disabled=false;
    }
    requestAnimationFrame(frame);
  }catch{statusLine.textContent="Recording unavailable";start.disabled=false}
};
stop.onclick=still;document.onchange=still;still();
</script></html>`);
const browser=await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage();
  await page.goto(pathToFileURL(file).href);
  for(const [width,film] of [[1440,"period"],[1024,"account"],[390,"answer"],[320,"search"]]){
    await page.setViewportSize({width,height:900});
    await page.selectOption("#size",String(width));
    await page.selectOption("#theme",width>1000?"light":"dark");
    await page.selectOption("#mode",width===320?"":"-motion");
    await page.selectOption("#film",film);
    await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
    await page.getByText("Play comparison").click();
    await page.waitForFunction(()=>[...document.images].every(img=>img.src.startsWith("data:")&&img.naturalWidth>0));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByText("Show stills").click();
  }
}finally{await browser.close()}
console.log("400 stills, 32 recordings, 4 playback smoke checks passed");
