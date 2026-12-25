// Phase 10.4 independent browser verification launcher.
// Read-only against application code; loopback emulators only; writes to docs/audits/phase10.4/browser-final/.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

const probe=async()=>{

{
  const xlsx=require('xlsx')
  const workbook=xlsx.utils.book_new()
  const sheet=[['Stock Name','ISIN','Quantity','Buy Date','Buy Value','Exchange'],
   ['Reliance','INE002A01018',2,'03/02/2026',2000,'NSE']]
  for(const title of ['Trade Level','Scrip Level']) xlsx.utils.book_append_sheet(workbook,xlsx.utils.aoa_to_sheet(sheet),title)
  const fixtures=[
   ['groww',{name:'report.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
     buffer:xlsx.write(workbook,{type:'buffer',bookType:'xlsx'})}],
   ['zerodha',{name:'holdings.csv',mimeType:'text/csv',
     buffer:Buffer.from('Zerodha Console,,,,,\nSymbol,ISIN,Qty,Buy Date,Buy average,Exchange\n500325,INE002A01018,3,04/03/2026,1100,BSE')}]
  ]
  let expected=0
  const holdings=p.getByRole('button',{name:'Actions for RELIANCE',exact:true})
  for(const [broker,file] of fixtures){
   expected++
   for(let attempt=1;attempt<=2;attempt++){
    await btn('Import CSV/XLSX').click()
    const dialog=p.getByRole('dialog')
    await dialog.locator('input[type=file]').setInputFiles(file)
    await btn('Import 1 Trade').waitFor()
    assert.equal(await dialog.locator('[data-broker]').getAttribute('data-broker'),broker)
    assert.ok((await dialog.locator('tbody').innerText()).includes(broker==='groww'?'NSE':'BSE'))
    
    await btn('Import 1 Trade').click()
    await dialog.waitFor({state:'hidden'})
    await p.reload()
    await holdings.first().waitFor()
    assert.equal(await holdings.count(),expected)
    console.log('phase9 import',broker,attempt,'count after reload',expected)
   }
  }
}
for(const theme of ['light','dark']){
 await p.setViewportSize({width:1440,height:960})
 if(await p.evaluate(()=>document.documentElement.classList.contains('dark'))!==(theme==='dark'))await btn('Switch to '+theme+' theme').click()
 await go('overview')
 await capture(theme+'-1440-overview',{theme})
 await go('holdings')
 await p.locator('.c2-holdings-view button').first().click()
 if(await btn('All columns').isVisible())await btn('All columns').click()
 await p.mouse.move(1,1)
 await p.waitForTimeout(450)
 await capture(theme+'-1440-holdings',{theme,rowHeight:await p.locator('.c2-holdings-table tbody tr').first().evaluate(e=>e.offsetHeight)})
 await btn('All positions').click()
 await p.waitForTimeout(500)
 await capture(theme+'-1440-position',{theme,rowHeight:await p.locator('.zf-history-table tbody tr').first().evaluate(e=>e.offsetHeight)})
 await p.locator('.c2-holdings-view button').first().click()
}
}
registerHooks({
  load(url, context, next) {
    if (!url.endsWith('/local/services.mjs') && !url.endsWith('/local/phase9.mjs')) return next(url, context);
    let source = readFileSync(new URL(url), 'utf8');
    if (url.endsWith('/local/services.mjs')) {
      source = source
        .replace("createServer({mode:'v2'})", "createServer({mode:'v2',server:{watch:null,hmr:false}})")
        .replace("['local/'+cmd+'.mjs']", "['--import'," + JSON.stringify(import.meta.url) + ",'local/'+cmd+'.mjs']")
        .replace("const dir=resolve('.zf')", "const dir=resolve(process.env.ZF_PHASE9_TEMP,'p104-rt-'+process.pid)");
    } else {
      source = source.replace(/const out=.*\n/, "const out='docs/audits/phase10.4/geometry'\n");
      source = source.replace("resolve('.zf', 'zoom-control')", "resolve(process.env.HOME,'zoom-control')");
      source = source.slice(0, source.indexOf(' if(process.env.ZF_PHASE9_IMPORT_ONLY')) + ' await (' + probe.toString() + ')()\n' + source.slice(source.lastIndexOf('}finally{'));
    }
    return { format: 'module', shortCircuit: true, source };
  },
});
