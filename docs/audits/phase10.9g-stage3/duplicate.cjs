const fs=require('fs')
const source=fs.readFileSync(__dirname+'/chrome.cjs','utf8').replace("const boot=src.slice","const boot=src.replace('if(missing&&sheet.name',\"if(missing==='D'&&sheet.name==='Scrip Level')rows.push([...rows.at(-1)]);if(missing===true&&sheet.name\").slice").replace("['ZICI','ZCIC','ZII',...aliases]","['ZICD','ZDCI']").replace("k==='I',true","k==='D'?'D':k==='I',true")
new Function('require','__dirname',source)(require,__dirname)
