const body=require('fs').readFileSync(__dirname+'/orders.cjs','utf8').split('const sequences=')[0]
new Function('require','__dirname',body+`
const tests=[]
for(const key of ['N','D','U','M','Q','P','R']){
 const result=['ICx','IxC','CIx','CxI','xCI','xIC'].map(v=>run('Z'+v.replace('x',key)))
 tests.push({key,result,uniqueStates:new Set(result.map(v=>JSON.stringify(v.actual))).size})
}
save('additional-overlap',tests)
console.log(tests.map(v=>[v.key,v.uniqueStates,v.result.map(r=>r.actual.unresolved)]))
`)(require,__dirname)
