const f=require("./fixtures.cjs"),assert=require("assert/strict"),fs=require("fs"),path=require("path");
const write=(name,value)=>fs.writeFileSync(path.join(__dirname,name+".json"),JSON.stringify(value,null,2));
const header=["Ticker","Stock Name","Entry Price","CMP","Quantity","ISIN"];
const collisions=[];
for(const fields of [["Ticker","Symbol"],["quantity","Qty"],["Trade ID","Trade-ID"],["Sell price","Exit price"],["Order ID","order_id"],["ENTRY PRICE","Buy Price"],["ISIN","isin!"],["Quantity","Quantity"]]){
 const matrix=[[...header,...fields],["TCS","TCS",110,90,20,"",10,12]];
 const template=f.parseMatrix(matrix);
 const statement=f.parseStatementSheets([{name:"generic",matrix}]);
 const result={fields,template:template.errors[0],statement:statement.errors[0]};
 assert.match(result.template,/duplicate/i);assert.match(result.statement,/duplicate/i);
 assert.equal(template.parsed.length,0);
 assert.equal(f.statementPreview(statement,"groww").rows.length,0);
 collisions.push(result);
}
write("header-validation",{method:"routing.cjs with synthetic labels on both matrix paths",collisions,exception:"A paired Buy Quantity and Sell Quantity is checked for equality as separate legs. Notes are not financial identifiers."});
const routes=[];
for(const [name,sheets,fileName,expected] of [
 ["renamed",f.zerodha,"neutral.xlsx","zerodha"],["single",f.zerodha.slice(0,1),"zerodha.xlsx","unknown"],
 ["groww",f.groww,"neutral.xlsx","groww"],["generic",[{name:"Data",matrix:[["Ticker","Quantity","Price"],["A",1,2]]}],"groww.xlsx","unknown"],
 ["lookalike",[{name:"Equity",matrix:[["Symbol","Quantity","Buy Price"],["A",1,2]]},f.zerodha[1]],"zerodha.xlsx","unknown"],
 ["mixed",f.groww.concat(f.zerodha),"neutral.xlsx","unknown"]]){
 const report=f.parseStatementSheets(sheets,{fileName});
 assert.equal(report.broker,expected);
 routes.push({name,broker:report.broker,errors:report.errors});
}
assert.equal(f.classifyLayout(header,1),"template");
assert.equal(f.classifyLayout([...header,"Sell Value"],1),"ambiguous");
write("template-routing",{routes,templateWithIsin:"template",mixedTemplate:"ambiguous",corrupt:"See statement109d and workbookGuard tests",method:"routing.cjs"});
console.log("Validated",collisions.length,"collision cases and",routes.length,"broker cases");
