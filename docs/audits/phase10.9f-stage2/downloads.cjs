const {chromium}=require("playwright"),fs=require("fs"),path=require("path"),X=require("xlsx"),{spawnSync}=require("child_process"),assert=require("assert/strict");
const source=`
import React from "react";
import {createRoot} from "react-dom/client";
import ImportDialog from "@/components/ImportTradesDialog";
import Export from "@/components/ExportPortfolio";
import {findDuplicateImports} from "@/lib/portfolio/positions";
import {parseSnapshot} from "@/lib/data/parseSnapshot";
function App(){
 const [list,set]=React.useState([]);
 const accept=async batch=>{
   const stocks=list.concat(findDuplicateImports(list,batch).accepted);
   const restored=parseSnapshot(JSON.parse(JSON.stringify({stocks,trades:[],alerts:[],watchlist:[]})));
   window.metrics=restored.stocks.filter(r=>r.status==="Active").map(r=>({units:r.quantity,cost:Math.round(r.entryPrice*r.quantity*100)/100,reportedCost:r.statementCost,tradeId:r.tradeId,status:r.status,market:r.market,basis:r.statementBasis,execution:r.executionId,confirmedCost:r.costKnown}));
   set(restored.stocks);
   return true;
 };
 return <><ImportDialog onImport={accept}/><output id="stored">{list.length}</output><Export stocks={list}/></>
}
createRoot(document.querySelector("main")).render(<App/>);`;
function sanitized(key){
 const book=X.read(fs.readFileSync(process.env[key+"_BOOK"]),{type:"buffer"});
 const out=X.utils.book_new();
 for (const [i,name] of book.SheetNames.entries()){
  const page=book.Sheets[name],copy={};
  for(const addr of Object.keys(page)){
   if(!/^[A-Z]+\d+$/.test(addr))continue;
   const num=X.utils.decode_cell(addr).r+1;
   const include=key==="GROWW"?(i===0?((num>=27&&num<=394)||num===398||num===399||num===12||num===23):((num>=3&&num<=144)||num>=148&&num<=150)):
     i===0&&(num===15||num===16||num>=38);
   if(!include)continue;
   const {t,v}=page[addr];
   if(v!=null)copy[addr]={t,v};
  }
  copy["!ref"]=page["!ref"];
  X.utils.book_append_sheet(out,copy,name);
 }
 return X.write(out,{bookType:"xlsx",type:"buffer"});
}
async function run(){
 const bundle=require("esbuild").buildSync({stdin:{contents:source,loader:"tsx",resolveDir:process.cwd()},bundle:true,format:"iife",write:false,platform:"browser",jsx:"automatic",alias:{"@":path.resolve("src")},define:{"process.env.NODE_ENV":'"production"',"import.meta.env":"{}"}});
 const browser=await chromium.launch({channel:"chrome",headless:true,args:["--disable-background-networking"]});
 try{
  const page=await browser.newPage({acceptDownloads:true,serviceWorkers:"block"});
  await page.route("**/*",r=>r.abort());
  page.setDefaultTimeout(45000);
  await page.setContent("<main></main>");
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  if(process.argv.includes("--negative")){
   const results=[];
   for(const test of ["alterPrice","omitTrade","identity","punctuation","sell","sale","validTemplate"]){
    let buffer;
    const csv=["identity","punctuation","sell","sale","validTemplate"].includes(test);
    if(!csv){
     const book=X.read(sanitized("GROWW"),{type:"buffer"});
     const trade=book.Sheets["Trade Level"];
     if(test==="alterPrice")trade.E399.v+=1;
     else for(const col of "ABCDEFGHIJK")delete trade[col+"399"];
     buffer=X.write(book,{type:"buffer",bookType:"xlsx"});
    } else {
     const extra={identity:[",Trade ID,Execution ID",",10,11"],punctuation:[",Trade ID,Trade.ID",",10,11"],sell:[",Sell Value",",230"],sale:[",Sale Value",",230"],validTemplate:["",""]}[test];
     buffer=Buffer.from("Ticker,Stock Name,Entry Price,CMP,Quantity,ISIN"+extra[0]+"\r\nRELIANCE,Reliance,100,105,2,INE002A01018"+extra[1]);
    }
    await page.setContent("<main></main>");
    await page.evaluate(()=>{window.metrics=null});
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    await click("Import CSV/XLSX");
    await page.locator("input[type=file]").setInputFiles({name:csv?"test.csv":"report.xlsx",mimeType:csv?"text/csv":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer});
    if(csv)await page.waitForFunction(()=>/ready to import|ambiguous template|duplicate|Failed to read|No valid|expected|Choose broker|Fix the errors|unsupported|missing required/i.test(document.body.innerText),null,{timeout:6000}).catch(()=>{});
    else if(test==="alterPrice"){
      await page.getByRole("alert").waitFor();
    }else await page.locator("[data-broker=groww]").waitFor();
    if(!csv && test!=="alterPrice")await page.getByRole("combobox").selectOption("NSE");
    const dialog=await page.getByRole("dialog").innerText();
    if(csv && buffer.toString().split("\n").length!==2)throw Error("CSV audit layout invalid");
    const submit=page.getByRole("button",{name:/^Import [0-9]+ Trade/});
    const accepted=await submit.count()>0 && await submit.isEnabled();
    if(accepted)await submit.click();
    const output={test,grossMismatch:dialog.includes("gross buy"),accepted,ambiguous:/ambiguous template/i.test(dialog),duplicate:/duplicate/i.test(dialog),stored:Number(await page.locator("#stored").textContent()),active:await page.evaluate(()=>window.metrics)};
    results.push(output);console.log(test,accepted,output.stored);
   }
   fs.writeFileSync(path.join(__dirname,"negative-dialog.json"),JSON.stringify(results,null,2));
   return;
  }
  const audit={batches:[],downloads:[]};
  for (const key of ["GROWW","ZERODHA","GROWW","ZERODHA"]){
   await click("Import CSV/XLSX");
   await page.locator('input[type=file]').setInputFiles({name:"data.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:sanitized(key)});
   await page.locator("[data-broker="+key.toLowerCase()+"]").waitFor();
   await page.getByRole("combobox").selectOption("NSE");
   const typedError=await page.getByRole("dialog").innerText().then(t=>t.includes("I49")&&t.includes("#NUM!"));
   await page.getByRole("button",{name:/^Import [0-9]+ Trade/}).click();
   await page.getByRole("dialog").waitFor({state:"hidden"});
   const count=Number(await page.locator("#stored").textContent());
   audit.batches.push({key,count,typedError});console.log(key,count,typedError);
  }
  for(const mode of ["raw","reconciled"]){
   await click(mode==="raw"?"Raw stored records":"Reconciled ledger");
   for(const format of ["csv","xlsx"]){
    const [dl]=await Promise.all([page.waitForEvent("download"),click("Export "+format.toUpperCase())]);
    const content=fs.readFileSync(await dl.path()).toString("base64");
    const p=spawnSync(process.env.PYTHON,[path.join(__dirname,"oracle.py"),"read"],{input:JSON.stringify({content,mode,format}),encoding:"utf8",windowsHide:true});
    if(p.status) throw Error(p.stderr.split("\n").slice(-4).join("\n"));
    const result=JSON.parse(p.stdout);audit.downloads.push(result);console.log(mode,format,result.rows,result.growwMatches,result.zerodhaMatches);
   }
  }
  fs.writeFileSync(path.join(__dirname,"downloads.json"),JSON.stringify(audit,null,2));
  assert.equal(audit.downloads.length,4);
 } finally{await browser.close()}
}
run().catch(e=>{console.log(e.message.slice(0,280));process.exitCode=1});
