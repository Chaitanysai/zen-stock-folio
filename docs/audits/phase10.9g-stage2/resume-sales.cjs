const fs=require('fs'),source=fs.readFileSync(__dirname+'/sale-browser.cjs','utf8')
const code=source.slice(0,source.indexOf(" for(const section of"))
 .replace('let page=await browser.newPage','for(const field of ["SaleValue","SalesValue","SoldValue","SellValue"]){let page=await browser.newPage')
 .replace("Exchange,SaleValue","Exchange,'+field+'")
 .replace("write('browser-sale',result)","void 0")
 +`await page.waitForFunction(()=>window.localSnapshot.stocks.length===1)
 const row=await page.evaluate(()=>window.localSnapshot.stocks[0])
 assert.deepEqual([row.status,row.quantity,row.entryPrice,row.exitPrice,row.statementValue],['Sold Profit',2,100,115,230])
 results.push({field,checks,issues:[...issues]})
 await page.close()}
 fs.writeFileSync(path.join(__dirname,'resume-sales.json'),JSON.stringify(results,null,2),{flag:'wx'})
 }finally{await browser.close()}}
 run().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1})`
new Function('require','__dirname',code)(require,__dirname)
