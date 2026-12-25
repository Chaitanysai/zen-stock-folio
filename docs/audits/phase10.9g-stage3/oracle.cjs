const fs=require('fs'),x=require('xlsx'),root=process.env.ZF_FIXTURES+'/',write=(k,v)=>fs.writeFileSync(__dirname+'/'+k+'.json',JSON.stringify(v,null,2))
const [g,s,z]=require('../phase10.9c/sanitized-fixture-inventory.json').fixtures.slice(0,3).map(i=>JSON.parse(fs.readFileSync(root+i.file,'utf8'),(k,v,c)=>typeof v==='number'?c.source:v))
const scale=10n**18n
function fixed(v){const [m,e=0]=String(v).split(/e/i),[int,frac='']=m.split('.');return BigInt(int+frac)*10n**BigInt(18+Number(e)-frac.length)}
const total=(a,k)=>a.reduce((t,r)=>t+fixed(r[k]),0n),amount=n=>Number((n+(n<0?-1n:1n)*scale/200n)/(scale/100n))/100
const tr=g.realisedRows,eq=z.equityAggregates,summary=s.unrealisedAggregates[0],hero=g.unrealisedRows[0]
const groups=s.realisedAggregates.map(r=>{
 const rows=tr.filter(v=>r.isin===v.isin)
 const residuals=['quantity','buyValue','sellValue','realisedPnl'].map(k=>Number(total(rows,k)-fixed(r[k]))/1e18)
 return {rows:rows.length,residuals,match:rows.length>0&&residuals.every(v=>Math.abs(v)<1e-7)}
})
const gross=a=>total(a,'sellValue')-total(a,'buyValue')
const lot=(q,c,m)=>({units:+q,cost:amount(fixed(c)),market:amount(fixed(q)*fixed(m)/scale)})
const holdings=Object.fromEntries(eq.filter(r=>+r.openQuantity).map(r=>[r.symbol,lot(r.openQuantity,r.openValue,r.previousClosingPrice)]))
function totals(h,unresolved){
 const rows=Object.values(h),cost=total(rows,'cost'),value=total(rows,'market')
 return {units:amount(total(rows,'units')),cost:amount(cost),market:amount(value),unrealised:amount(value-cost),unresolved,gross:amount(gross(tr)+gross(eq)),proceeds:amount(total(tr,'sellValue')+total(eq,'sellValue')),sold:amount(total(tr.filter(r=>+r.buyValue||+r.sellValue),'quantity')+total(eq,'quantity'))}
}
const incomplete=totals(holdings,+summary.quantity)
holdings.HEROMOTORS=lot(hero.quantity,hero.buyValue,hero.closingPrice)
const complete=totals(holdings,0)
const path=fs.readFileSync(root+'../inspect_xml.mjs','utf8').match(/const zPath = "([^"]+)"/)[1]
const xml=x.read(fs.readFileSync(path),{bookFiles:true,type:'buffer'}).files['xl/worksheets/sheet1.xml'].content.toString()
const cell=i=>fixed(xml.split('r="C'+i+'"')[1].split('<v>')[1].split('</v>')[0])
let fee=cell(15);for(let i=24;i<=33;i++)fee-=cell(i)
const reference={complete,incomplete,holdings,groww:amount(gross(tr)),zerodha:amount(gross(eq)),feeResidual:Number(fee)/1e18,unique:new Set(tr.map(t=>t.isin)).size,matches:groups.filter(v=>v.match).length,quarantined:tr.filter(t=>!+t.buyValue&&!+t.sellValue).map(t=>t.remark)}
if(require.main===module){
 write('independent-broker-reconciliation',{...reference,groups,method:'10.9C sanitized trade, scrip and equity records, exact 18-place fixed point, nearest paisa ties away from zero. Closed proceeds less acquisition. Quantity times statement mark for holdings. Summary alone excluded. Original Zerodha worksheet C15 less C24:C33, unadjusted. ISIN residuals in quantity, cost, proceeds, realised order.'})
 write('e01-financial-oracle',{...reference,partial:'No complete detail means only Zerodha opens. Historical nine-unit trade is already reflected in reported open balance.',nine:tr.filter(r=>r.isin===hero.isin&&+r.quantity===9).map(r=>[r.quantity,r.buyValue,r.sellValue]),sale:{units:0,cost:0,market:0,unrealised:0,unresolved:0,gross:42,proceeds:291,sold:3}})
 console.log(reference)
}
module.exports={tr,eq,hero,summary,reference}
