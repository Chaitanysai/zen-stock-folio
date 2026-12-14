// Run after both feature passes with "node scripts/e2e/feature-review.mjs".
import fs from "node:fs";
const labels = {
  "equity-add": [
    "Add equity trade",
    "Market and instrument sit above a separate entry section. Price and quantity share a row and the mobile date field gets the full width."
  ],
  "equity-edit": [
    "Edit transaction",
    "Associated labels and a position heading separate the identity from the amounts, dates and status."
  ],
  "calendar": [
    "Entry date",
    "A bounded calendar uses larger navigation and day targets on narrow screens."
  ],
  "strategy": [
    "Edit strategy",
    "Target and risk fields are grouped below the ticker and entry price."
  ],
  "fno-add": [
    "Add F&O trade",
    "A scrollable field area keeps the primary action and Cancel in reach."
  ],
  "fno-edit": [
    "Edit F&O trade",
    "Selected instrument, labels and numeric preview use the same hierarchy as equity. The fixture’s ISO entry date renders blank in both versions."
  ],
  "confirm": [
    "Delete F&O trade",
    "The confirmation separates the consequence from its actions and returns focus after dismissal."
  ],
  "import": [
    "Upload trades",
    "A keyboard-operable file button replaces the generic upload area. File guidance and the template remain together."
  ],
  "preview": [
    "Review statement",
    "File recognition and source choices are separated. The application interpreted the example CSV as a statement."
  ],
  "mapping": [
    "Confirm broker source",
    "Selected source, warnings and preview values are emphasized before import. No rows were saved."
  ],
  "export": [
    "Export portfolio",
    "CSV and XLSX share a divided surface with clearer descriptions and aligned download actions."
  ],
  "watch-add": [
    "Add watchlist stock",
    "Paired mobile inputs make room for the entry zone, targets and technical indicators."
  ],
  "watch-edit": [
    "Edit watchlist entry",
    "The stock name anchors a compact grid of existing thresholds and indicators."
  ],
  "note-add": [
    "First journal note",
    "Taller writing areas give each of the four existing prompts a distinct space."
  ],
  "note-edit": [
    "Edit journal note",
    "The populated entry demonstrates line wrapping, stronger labels and visible focus."
  ],
  "brokers": [
    "Broker connections",
    "Provider tiles use consistent status spacing and larger actions. The example includes an unavailable broker."
  ],
  "connect": [
    "Connect broker",
    "Setup instructions and inline validation are separated from the form fields. No credentials were supplied."
  ],
  "sync": [
    "Sync preview",
    "The local example highlights the pending position and resulting change before applying it."
  ],
  "unlink": [
    "Unlink broker",
    "The confirmation explains what stays in the portfolio and separates Cancel from Unlink."
  ],
  "alerts": [
    "Price alerts",
    "Triggered and active alerts retain their status text with tabular thresholds and larger dismissal targets."
  ],
  "alert-create": [
    "New price alert",
    "Ticker, condition and threshold have consistent labels and control sizes."
  ],
  "alert-select": [
    "Alert type",
    "A larger option row and selection marker support keyboard and touch input."
  ],
  "notifications": [
    "Triggered notifications",
    "The popover separates alert rows from management actions and has a bounded scroll area."
  ],
  "news": [
    "Holdings news",
    "An opaque reading surface, larger headline and clearer ticker filters replace the translucent panel."
  ],
  "news-error": [
    "News unavailable",
    "Failure feedback and retry controls remain inside the feed with readable text."
  ],
  "market": [
    "Market panel",
    "Unavailable indices use a readable status surface alongside existing chart controls. Live prices are blocked."
  ],
  "insights": [
    "AI Insights",
    "Quick questions use consistent actions and the composer has a distinct focus treatment."
  ],
  "thinking": [
    "Waiting for AI",
    "Visible response status accompanies typing dots, which stop moving under reduced motion."
  ],
  "reply": [
    "AI response",
    "The example response shows paragraph spacing, lists and a long message in the chat panel."
  ],
  "ai-error": [
    "AI unavailable",
    "The error is grouped near the input and wraps within the composer."
  ],
  "search": [
    "Symbol match",
    "The keyboard-selected result separates ticker, exchange and the wrapping company name."
  ],
  "no-results": [
    "No match",
    "The query feedback uses muted body text and a status announcement."
  ]
};
const dir='ledger-qa.local/';
let count=0;
const links=[];
const widths={1440:960,768:1024,390:844};
const options=Object.entries(labels).map(([id,[title]])=>'<option value="'+id+'">'+title+'</option>').join('');
let html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>ZenFolio · Feature review</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#182337;background:#f7f6f1;font:15px/1.55 system-ui}
header{padding:28px 4vw;background:#152137;color:#fff}header p{max-width:80ch;color:#dde2ec}small{font-weight:650;color:#e9bd65;letter-spacing:.1em}
h1{font-size:clamp(24px,3vw,38px);margin:4px 0 8px;letter-spacing:-.04em}nav{position:sticky;top:0;background:#fff;padding:12px 4vw;display:flex;flex-wrap:wrap;gap:12px;border-bottom:1px solid #d5d1c8;align-items:end}label{font-size:13px;font-weight:600}select{display:block;font:inherit;color:inherit;border:1px solid #858891;background:white;border-radius:6px;height:42px;padding:0 10px;max-width:90vw}main{padding:0 4vw 40px}article{margin:28px 0 52px;scroll-margin-top:130px}h2{font-size:23px;letter-spacing:-.03em;margin:0}article p{margin:6px 0 14px;max-width:90ch}a{color:#835712}article>div{display:grid;grid-template-columns:1fr 1fr;gap:16px}article>div a{display:block;font-weight:600;color:inherit}img{display:block;margin:8px auto 0;width:100%;height:auto;max-height:76vh;object-fit:contain;background:#eae8e3;border-radius:8px}footer{font-size:14px;margin-top:10px}output{padding-bottom:9px}a:focus-visible,select:focus-visible{outline:3px solid #955818;outline-offset:3px}
@media(max-width:680px){article>div{grid-template-columns:1fr}nav{position:static}select{height:44px}}
</style></head><body>
<header><small>ZENFOLIO &nbsp; / &nbsp; PHASE 4</small><h1>Feature review</h1>
<p>32 states · 192 matched pairs. Isolated browser examples with illustrative positions and local service responses. No live quotes, account changes or connected services. Open any image at full resolution.</p></header>
<nav><label>Feature<select id="feature"><option value="">All states</option>${options}</select></label><label>Theme<select id="theme"><option value="">Both themes</option><option value="light">Light</option><option value="dark">Dark</option></select></label><label>Viewport<select id="size"><option value="">All sizes</option><option value="1440">Desktop · 1440</option><option value="768">Tablet · 768</option><option value="390">Mobile · 390</option></select></label><output id="count"></output></nav><main>`;
for(const [id,[title,desc]] of Object.entries(labels))for(const w of [1440,768,390])for(const t of ["light","dark"]){
 const file=id+'-'+t+'-'+w+'.png';
 const paths=['phase4-before','features','features-motion'].map(folder=>folder+'/'+file);
 links.push(...paths);
 const dims=w+' × '+widths[w];
 html+='<article data-feature="'+id+'" data-theme="'+t+'" data-size="'+w+'"><h2>'+title+' · '+t+' · '+dims+'</h2><p>'+desc+'</p><div>';
 for(const [i,caption] of ['Before','Phase 4'].entries()){
   html+='<a href="'+paths[i]+'">'+caption+'<img loading="lazy" width="'+w+'" height="'+widths[w]+'" src="'+paths[i]+'" alt="'+title+' '+caption+' '+t+' '+dims+'"></a>';
 }
 html+='</div><footer>Matched with reduced motion · <a href="'+paths[2]+'">Standard motion, settled frame</a></footer></article>';
 count++;
}
html+=`</main><script>
const filters=[...document.querySelectorAll("select")],rows=[...document.querySelectorAll("article")];
function filter(){let count=0;for(const row of rows){row.hidden=filters.some(f=>f.value&&f.value!==row.dataset[f.id]);if(!row.hidden)count++}document.querySelector("output").textContent=count+" comparisons"}
filters.forEach(f=>f.addEventListener("change",()=>{filter();window.scrollTo(0,0)}));filter();
</script></body></html>`;
if(new Set(links).size!==576)throw Error("Incomplete matrix");
const missing=[];
for(const link of links){
 if(!fs.existsSync(dir+link)){missing.push(link);continue;}
 const png=fs.readFileSync(dir+link);
 const w=Number(link.match(/-(\d+).png/)[1]);
 if(png.readUInt32BE(16)!==w||png.readUInt32BE(20)!==widths[w])throw Error(link);
}
if(missing.length)throw Error(missing.length+' missing, including '+missing.slice(0,4));
fs.writeFileSync(dir+'phase4-review.html',html);
console.log(count, "matched pairs and", links.length, "verified PNGs");
