import {logEvent} from "@/../functions/api/_lib/log";
import {validateWorkbookBuffer as guard,MAX_ZIP_UNCOMPRESSED_BYTES as lim} from "@/lib/portfolio/workbookGuard";
import {MAX_IMPORT_BYTES as cap} from "@/lib/portfolio/csvImport";
import {writeFileSync} from "node:fs";
import * as XLSX from "xlsx";
import {parseStatementSheets,statementPreview} from "@/lib/statementImport";
const keyCases=["client_secret","clientSecret","client-secret","CLIENT_SECRET","api_secret","apiSecret","API-Secret","accessToken","access_token","ACCESS-TOKEN","RefreshToken","refresh-token","refresh_token","authorization","ApiKey","api_key","cookie","password","idToken"];
const c="AuditSentinel"+"NonSecret123",leaks=[],dropped=[];
let count=0;
function check(kind,field,payload){
 let line;
 const orig=console.warn;
 try{console.warn=s=>{line=s};logEvent('warn',{event:'audit',status:408,...payload})}finally{console.warn=orig}
 count++;
 if(!line||!line.includes('408'))dropped.push({kind,field});
 else if(line.includes(c))leaks.push({kind,field})
}
for(const k of keyCases){
 check('object',k,{nested:[{[k]:c}]});
 check('array',k,{a:[k+"="+c]});
 check('quoted',k,{message:JSON.stringify({[k]:c+" with spaces"})});
 check('message',k,{error:new Error("failure "+k+": "+c)});
 check('url',k,{detail:"https://example.invalid/?"+k+"="+c+"&attempt=2"})
}
for(const prefix of ['Bearer ','Authorization: Bearer ','Authorization: Basic ','Cookie: sid=','authorization: '])check('header',prefix,{message:prefix+c});
const zip=(parts,corrupt=false)=>{const bytes=new Uint8Array(8+46*parts.length+22),v=new DataView(bytes.buffer),end=bytes.length-22;
v.setUint32(0,0x04034b50,true);
parts.forEach(([compressed,plain],i)=>{const at=8+i*46;v.setUint32(at,corrupt?0:0x02014b50,true);v.setUint32(at+20,compressed,true);v.setUint32(at+24,plain,true)});
v.setUint32(end,0x06054b50,true);v.setUint16(end+10,parts.length,true);v.setUint32(end+12,46*parts.length,true);v.setUint32(end+16,8,true);return bytes.buffer};
const workbook={};for(const [name,parts] of Object.entries({impossible:[[0,24]],mix:[[0,20],[22,45]],emptyPlusData:[[0,0],[2,4]],onlyEmpty:[[0,0]],ratio100:[[1,100]],ratio101:[[1,101]],atCap:[[lim/10,lim]],above:[[lim/10,lim+1]],badSignature:[[1,2]],zip64:[[5,0xffffffff]],tooMany:Array(129).fill([1,2])}))workbook[name]=guard('audit.xlsx',zip(parts,name==='badSignature'));
for(const [name,at] of Object.entries({early:7,at4096:4096,last:cap-1,clean:-1})){const data=new Uint8Array(cap).fill(65);if(at>=0)data[at]=0;workbook[name]=guard('audit.csv',data.buffer)}
const brokers=[];
for(const broker of ["zerodha","groww"]){
 const wb=XLSX.utils.book_new(),sheet=broker==='zerodha'?[['Zerodha Console'],['Symbol','ISIN','Qty','Buy Date','Buy average','Exchange','Trade ID'],...['A','B'].map(id=>['500325','INE002A01018',10,'04/03/2026',1100,'BSE',id])]:[['Stock Name','ISIN','Quantity','Buy Date','Buy Value','Exchange'],['Reliance','INE002A01018',2,'03/02/2026',2000,'NSE']];
 for(const name of broker==='zerodha'?['Tradebook']:['Trade Level','Scrip Level'])XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(sheet),name);
 const bin=XLSX.write(wb,{bookType:'xlsx',type:'array'}),fileName=broker+'.xlsx',result=guard(fileName,bin),w=XLSX.read(bin,{type:'array'}),r=parseStatementSheets(w.SheetNames.map(name=>({name,matrix:XLSX.utils.sheet_to_json(w.Sheets[name],{header:1,defval:""})})),{fileName});
 brokers.push({broker,guard:result,parsed:statementPreview(r,broker)})
}
writeFileSync('docs/audits/phase10.8/security-probe.json',JSON.stringify({keyCases,count,leaks,dropped,cap,lim,workbook,brokers},null,2))