// Reuse the offline bootstrap, never the previous output directory.
const fs=require('fs'),prefix=process.argv[2],base=__dirname+'/../phase10.9g-stage3/'
let src=fs.readFileSync(base+'chrome.cjs','utf8')
 .replace("const boot=src.slice(0,src.indexOf('for(const seq of'))","const boot=src.slice(0,src.indexOf('for(const seq of')).replace('if(missing&&sheet.name',\"if(missing==='D'&&sheet.name==='Scrip Level')rows.push([...rows.at(-1)]);if(missing===true&&sheet.name\")")
 .replace("['ZICI','ZCIC','ZII',...aliases]","['ZICI','ZCIC','ZII','ZICD','ZDCI',...aliases]")
 .replace("k==='I',true","k==='D'?'D':k==='I',true")
 .replace("const a=await snapshot();","const ledgerHash=async()=>require('crypto').createHash('sha256').update(await page.evaluate(()=>JSON.stringify(window.localSnapshot.ledger))).digest('hex');const ledgerBefore=await ledgerHash();const a=await snapshot();")
 .replace("const b=await snapshot()", "await page.waitForFunction(()=>!!window.localSnapshot.ledger);const b=await snapshot()")
 .replace("trace.push({seq,k,count","trace.push({ledgerBefore,ledgerAfter:await ledgerHash(),files:await page.evaluate(()=>window.localSnapshot.ledger.statements.length),seq,k,count")
if(prefix.startsWith('probe')){
 const challenge=fs.readFileSync(base+'challenge.cjs','utf8')
 src=src.slice(0,src.indexOf(' if(prefix.startsWith'))+challenge.split('+`')[1].split('`+src.slice')[0]
   .replace("['compact','SaleProceeds','291']","['compact','SaleProceeds','291'],['unknown','OtherSaleCash','291'],['gross','GrossSaleValue','291']")
   .replace("await dialog.getByRole('combobox').last()", "if(await dialog.getByRole('combobox').count()>1)await dialog.getByRole('combobox').last()")
   .replace("name:/^Import 1 Trade/","name:/^(Import 1 Trade|Save evidence for review)/")
   +src.slice(src.indexOf(" for(const section of ['holdings','overview','history'"))
}
new Function('require','__dirname',src)(require,__dirname)
