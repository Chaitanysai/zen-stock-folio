import * as XLSX from 'xlsx'
import fs from 'node:fs'
import {parseRows} from '@/lib/portfolio/csvImport'
import {reconcileLots} from '@/lib/portfolio/positions'
const dir='docs/audits/phase10.6/'
const [header,sale,opening]=fs.readFileSync(dir+'template.csv','utf8').trim().split(/\r?\n/)
const cases=[]
for(const q of [4,10]){
 for(const saleFirst of [false,true]){
 const sold=sale.replace(',10,130',','+q+',130')
 const text=[header,...(saleFirst?[sold,opening]:[opening,sold])].join('\r\n')
 const book=XLSX.read(Buffer.from(text),{type:'buffer',raw:true,sheetRows:5002,cellFormula:false,cellHTML:false,cellStyles:false,WTF:false})
 const rows=XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{raw:false})
 const {parsed,errors}=parseRows(rows)
 const r=reconcileLots(parsed)
 cases.push({text,saleFirst,q,rows,parsed,errors,issues:r.issues,active:r.activeIndexes,closed:r.closedIndexes,allocations:[...r.allocations]})
 }}
fs.writeFileSync(dir+'template-order.json',JSON.stringify(cases,null,1))
console.log(cases.map(c=>[c.q,c.saleFirst,c.active,c.closed,c.errors,c.allocations]))

