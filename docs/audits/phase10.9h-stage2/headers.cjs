const f=require('../phase10.9d/fixtures.cjs'),fs=require('fs')
const names=require('../phase10.9h-stage1/financial-oracle-contract.json').scenarios[7].expected
const output=[]
function attempt(name,extra,values,expected,q=3){
 const matrix=[['Symbol','Quantity','Buy Price','Exchange',...extra],['RELIANCE',q,83,'NSE',...values]]
 const report=f.parseStatementSheets([{name:'Equity',matrix}])
 const rows=f.statementPreview(report,'zerodha','NSE').rows
 const actual=rows.length===0?'blocked':rows.length!==1?'multiple':rows[0].status==='Active'?'purchase':rows[0].exitPrice===97?'sale':'other'
 output.push({name,extra,expected,actual,pass:actual===expected})
}
for(const h of [...names.templateRejected,...names.unknownCompactReview]){
 const spaced=h.replace(/([a-z])([A-Z])/g,'$1 $2')
 for(const v of [h,h.toUpperCase(),h.toLowerCase(),'  '+spaced+'  ',spaced.replaceAll(' ','_')]){
  const quantity=h.includes('Quantity')
  attempt(h,quantity?[v,'SaleValue']:[v],quantity?[3,291]:[h.endsWith('Price')?97:291],['SaleProceeds','NetSaleValue','TotalSaleValue'].includes(h)?'blocked':'sale')
  const layout=f.classifyLayout(['Ticker','Stock Name','Entry Price','CMP','Quantity','ISIN',v],1)
  output.at(-1).template=layout
  output.at(-1).pass&&=layout==='ambiguous'
 }
}
for(const [name,columns,cells,expected='blocked',q] of [
 ['duplicate',['SaleValue','SellAmount'],[291,291]],
 ['price mismatch',['SalePrice','SaleValue'],[90,291]],
 ['missing direction',['Direction','SaleValue'],['',291]],
 ['invalid side',['Direction','SaleValue'],['Transfer',291]],
 ['contradictory side',['Direction','SaleValue'],['Buy',291]],
 ['explicit purchase',['Direction','SaleValue'],['Buy',''],'purchase'],
 ['explicit purchase with blank sale quantity',['Direction','QuantitySold','SaleValue'],['Buy','',''],'purchase'],
 ['missing proceeds',['Direction','SaleValue'],['Sell','']],
 ['missing quantity',['SaleValue'],[291],'blocked',''],
 ['mismatched quantities',['QuantitySold','SaleValue'],[2,291]],
 ['zero proceeds',['SaleValue'],[0]],['negative proceeds',['SaleValue'],[-291]],
 ['negative quantity',['SaleValue'],[291],'blocked',-3],['zero quantity',['SaleValue'],[291],'blocked',0]
])attempt(name,columns,cells,expected,q)
fs.writeFileSync(__dirname+'/'+process.argv[2]+'.json',JSON.stringify(output,null,2))
console.log(output.length,output.filter(r=>!r.pass).map(v=>[v.name,v.actual,v.template]))
if(output.some(t=>!t.pass))process.exitCode=1
