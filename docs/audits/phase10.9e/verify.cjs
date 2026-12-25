const path=require("path"),fs=require("fs"),assert=require("assert/strict");
const read=name=>JSON.parse(fs.readFileSync(path.join(__dirname,name+".json"),"utf8"));
const {groww:g,zerodha:z}=read("oracle"),p=read("probes"),d=read("downloads"),n=read("negative-dialog");
for(const [r,o] of [[p.genuine.groww,g],[p.genuine.zerodha,z]]){
 for(const k of ["gross","cost","value","unrealized"])assert.equal(r[k],Number(o[k]));
 assert.equal(r.reportedCost,r.cost);assert.equal(r.reportedGross,r.gross);assert.equal(r.reportedOpen,r.unrealized);
 assert.equal(r.errors,0);
}
assert.equal(p.genuine.groww.net,+g.net);assert.equal(p.genuine.groww.matched,140);
assert.equal(p.genuine.zerodha.adjustments,+z.other);assert.equal(p.genuine.zerodha.charges,+z.reported);
assert.deepEqual(d.batches.map(b=>b.count),[367,409,409,409]);
assert.equal(d.downloads.length,4);
for(const a of d.downloads){
 assert.deepEqual([a.rows,a.growwMatches,a.zerodhaMatches,a.historical],[409,366,40,18]);
 assert.equal(+a.units,+a.closed + +a.effective + +a.unresolved);
 assert.equal(+a.effective,346);assert.equal(+a.unresolved,0);
 assert.equal(+a.realized,-1621.16);assert.equal(+a.reported,+a.realized);assert.equal(+a.unrealized,-22533.12);
 assert.equal(+a.openRealized,0);assert.equal(a.fabricatedZDates,0);
 for(const [k,v] of Object.entries({HEROMOTORS:[144,21951.36,14561.28,-7390.08],TEMPSENS:[80,45721.80,48320,2598.2],SILVERBEES:[122,34497.94,16756.70,-17741.24]}))assert.deepEqual(a.holds[k].map(Number),v);
}
for(const [a,b] of Object.values(p.identity)){assert.deepEqual(a,b);assert.equal(a.replayed,0)}
assert.deepEqual(p.status,["Sold","Sold Profit","Sold Loss","Sold"]);
assert.equal(p.permutations.failures,0);
const lookup=k=>n.find(o=>o.test===k);
assert.equal(lookup("alterPrice").active[0].cost-lookup("alterPrice").active[0].reportedCost,144);
assert.equal(lookup("omitTrade").stored,366);assert.deepEqual(lookup("omitTrade").active,[]);
assert.ok(lookup("sale").accepted && lookup("sell").ambiguous && lookup("identity").accepted);
assert.equal(p.headerOrder.period[0].errors,0);
assert.equal(p.negative.missingOpenTrade.errors,0);
console.log("Reference results and four adverse outcomes reproduced. Decision HOLD.");
