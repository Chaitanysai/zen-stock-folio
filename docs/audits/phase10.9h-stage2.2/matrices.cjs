const fs=require('fs'),source=k=>fs.readFileSync(__dirname+'/../phase10.9g-stage3/'+k+'.cjs','utf8')
const output=__dirname+'/'+process.argv[2]
fs.mkdirSync(output,{recursive:true})
const oracle=require('../financial-acceptance-fixture/oracle/index.cjs')
const orders=source('orders').replace("{fileName:'audit.xlsx'}","{fileName:'audit.xlsx',consolidateSnapshots:true}")
const files={...fs,readFileSync:(path,...args)=>String(path).endsWith('/orders.cjs')?orders:fs.readFileSync(path,...args)}
const loader=n=>n==='fs'?files:n==='./e01-financial-oracle.json'?{...oracle,holdings:{HEROMOTORS:{units:144,cost:21951.36,market:14561.28}}}:require(n)
for(const code of [orders,source('historical'),source('overlap'),source('headers')]){
 new Function('require','__dirname',code)(loader,output)
}
const read=k=>JSON.parse(fs.readFileSync(output+'/'+k+'.json'))
const old=read('historical-recheck'),economic=read('e02-e03-independent-verification'),header=read('e04-header-adversarial-results'),more=read('additional-overlap')
const count=rows=>[rows.filter(t=>t.pass).length,rows.length]
const report={original:count(old.orders),fresh:read('e01-independent-verification').passed,overlaps:more.map(v=>[v.key,v.uniqueStates]),headers:count(old.headers),compact:count(old.headers.filter(v=>['SaleValue','SalesValue','SoldValue','SellValue'].includes(v.name))),paired:count(header.paired),e02:count(economic.e2.slice(0,20)),priceExtra:count(economic.e2.slice(20)),e03:count(economic.permutations)}
console.log(report)
fs.writeFileSync(output+'/summary.json',JSON.stringify(report,null,2))
