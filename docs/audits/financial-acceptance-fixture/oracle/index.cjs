// Independent arithmetic only. No app code or expected values from app output.
const fs=require('node:fs'),dir=process.env.ZF_FIXTURES
const inv=require('../../phase10.9c/sanitized-fixture-inventory.json').fixtures
const crypto=require('node:crypto'),xlsx=require('xlsx')
const checks=require('../../phase10.9h-stage1/financial-oracle-contract.json').protectedInputs
const paths=require('../../phase10.9h-stage1/repository-checkpoint.json').protectedInputs
const bytes=checks.map((item,i)=>{
 const file=i<4?dir+'/'+inv[i].file:paths.find(p=>p.id===item.id).path
 if(!fs.existsSync(file))throw Error('PROTECTED INPUT ABSENT '+item.id)
 const content=fs.readFileSync(file)
 if(crypto.createHash('sha256').update(content).digest('hex')!==item.sha256)throw Error('Protected fixture changed '+item.id)
 return content
})
const [g,s,z]=bytes.slice(0,3).map(v=>JSON.parse(v.toString(),(k,v,c)=>typeof v==='number'?c.source:v))
const scale=10n**18n
const fixed=value=>{
 const [base,power='0']=String(value).split(/e/i),[whole,fraction='']=base.split('.')
 return BigInt(whole+fraction)*10n**BigInt(18+Number(power)-fraction.length)
}
const paise=v=>Number((v+(v<0n?-1n:1n)*scale/200n)/(scale/100n))/100
const sum=(rs,k)=>rs.reduce((a,r)=>a+fixed(r[k]),0n)
const gross=rs=>sum(rs,'sellValue')-sum(rs,'buyValue')
const sales=rs=>paise(gross(rs))
const stocks=z.equityAggregates.filter(r=>+r.openQuantity)
const opening=g.unrealisedRows[0],closed=g.realisedRows
const matches=s.realisedAggregates.filter(r=>{
 const detail=closed.filter(t=>t.isin===r.isin)
 return detail.length&&['quantity','buyValue','sellValue','realisedPnl'].every(k=>paise(sum(detail,k)-fixed(r[k]))===0)
}).length
const holdings=Object.fromEntries(stocks.map(r=>[r.symbol,{units:+r.openQuantity,cost:+r.openValue,market:paise(BigInt(r.openQuantity)*fixed(r.previousClosingPrice))}]))
holdings.HEROMOTORS={units:+opening.quantity,cost:+opening.buyValue,market:paise(BigInt(opening.quantity)*fixed(opening.closingPrice))}
const scenario=complete=>{
 const units=Number(sum(stocks,'openQuantity')/scale)+(complete?+opening.quantity:0)
 const cost=sum(stocks,'openValue')+(complete?fixed(opening.buyValue):0n)
 const market=stocks.reduce((a,r)=>a+fixed(r.previousClosingPrice)*BigInt(r.openQuantity),0n)+(complete?fixed(opening.closingPrice)*BigInt(opening.quantity):0n)
 return {units,cost:paise(cost),market:paise(market),unrealised:paise(market-cost),unresolved:complete?0:+s.unrealisedAggregates[0].quantity,gross:paise(gross(closed)+gross(z.equityAggregates))}
}
const xml=xlsx.read(bytes[5],{type:'buffer',bookFiles:true}).files['xl/worksheets/sheet1.xml'].content.toString()
const cell=i=>fixed(xml.split('r="C'+i+'"')[1].split('<v>')[1].split('</v>')[0])
let residual=cell(15)
for(let i=24;i<=33;i++)residual-=cell(i)
const records=[...closed.filter(t=>+t.sellValue||+t.buyValue).map(t=>['Groww',t]),...z.equityAggregates.filter(t=>+t.quantity).map(t=>['Zerodha',t])]
const sold=records.reduce((n,[,r])=>n+Number(r.quantity),0)
const proceeds=paise(sum(closed,'sellValue')+sum(z.equityAggregates,'sellValue'))
const sale=(q,unit,v)=>({quantity:q,cost:q*unit,exit:v/q,proceeds:v,profit:v-q*unit})
const oracle={method:'18 decimal places, BigInt, nearest paise ties away from zero. Open values use units times mark. Closed gross uses proceeds less cost. Charges separate.',holdings,sold,proceeds,feeResidual:Number(residual)/1e18,groww:sales(closed),zerodha:sales(z.equityAggregates),matches,complete:scenario(true),incomplete:scenario(false),sale:sale(3,83,291),partial:sale(7,100,770),full:sale(10,100,1100)}
Object.defineProperty(oracle,'records',{value:records})
module.exports=oracle
