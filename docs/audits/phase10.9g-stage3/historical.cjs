const fs=require('fs'),body=fs.readFileSync(__dirname+'/orders.cjs','utf8').split('const sequences=')[0]
new Function('require','__dirname',body+`
const headers=require('../phase10.9g-stage2/e04-header-classification-results.json').tests.map(({name,keys,vals,order,isTemplate,override,expect})=>{
 const head=isTemplate?['Ticker','Stock Name','Entry Price','CMP','Quantity','ISIN']:['Symbol','Quantity','Buy Price','Exchange']
 const row=isTemplate?['RELIANCE','Reliance',100,105,2,'INE002A01018']:['RELIANCE',2,100,'NSE']
 const matrix=[head,row.map((v,i)=>override[head[i]]??v)].map((r,i)=>{const extra=i?vals:keys;return order==='first'?extra.concat(r):order==='reverse'?r.concat(extra).reverse():r.concat(extra)})
 const route=f.classifyLayout(matrix[0],1),rows=route==='ambiguous'?[]:route==='template'?f.parseMatrix(matrix).parsed:parse([{name:'Zerodha',matrix}]).rows
 const active=f.reconcileLots(reload(rows)).activeIndexes.length
 const pass=expect==='reject'?!rows.length:expect==='buy'?active===1:!active&&rows.length===1&&rows[0].quantity===2&&rows[0].statementValue===190&&rows[0].exitPrice===95
 return {name,isTemplate,order,expect,route,active,pass}
})
const orders=require('../phase10.9g-stage1/e01-import-order-matrix.json').cases.map(({seq})=>{
 const r=run(seq),z=Number(seq.includes('Z')),c=Number(seq.includes('C')),g=Number(/[IC]/.test(seq)),h=oracle.holdings.HEROMOTORS
 const expected={units:oracle.incomplete.units*z+h.units*c,cost:+(oracle.incomplete.cost*z+h.cost*c).toFixed(2),market:+(oracle.incomplete.market*z+h.market*c).toFixed(2),gross:+(oracle.groww*g+oracle.zerodha*z).toFixed(2),unresolved:144*(g-c)}
 return {seq,expected,actual:r.actual,pass:r.stable&&r.replay&&Object.keys(expected).every(k=>expected[k]===r.actual[k])}
})
save('historical-recheck',{headers,orders})
console.log(headers.filter(r=>r.pass).length,orders.filter(r=>r.pass).length,headers.filter(r=>!r.pass).map(v=>v.name))
`)(require,__dirname)
