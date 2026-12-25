const fs=require('fs'),src=fs.readFileSync(__dirname+'/chrome.cjs','utf8')
const code=src.slice(0,src.indexOf(' if(prefix.startsWith'))+`
 for(const [seq,h,v] of [['compact','SaleProceeds','291'],['conflict','SaleValue,Realised P&L','291,999'],['loss','SaleValue,Realised P&L','291,-999']]){
 page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});await prepare(page)
 const dialog=await csv('Symbol,Exchange,Quantity,Buy Price,'+h,'RELIANCE,NSE,3,83,'+v)
 await dialog.getByRole('combobox').first().selectOption('zerodha')
 await dialog.getByRole('combobox').last().selectOption('NSE')
 await page.waitForTimeout(500)
 const submit=dialog.getByRole('button',{name:/^Import 1 Trade/})
 observations.push({seq,preview:await dialog.innerText(),enabled:await submit.count()&&await submit.isEnabled()});record()
 if(!observations.at(-1).enabled){await page.close();continue}
 await submit.click();await dialog.waitFor({state:'hidden'});await cycle(seq,'probe')
`+src.slice(src.indexOf(" for(const section of ['holdings','overview','history'"))
new Function('require','__dirname',code)(require,__dirname)
