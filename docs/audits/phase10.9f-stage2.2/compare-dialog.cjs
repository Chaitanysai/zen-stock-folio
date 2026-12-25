const fs=require('fs'),path=require('path');
const root=path.resolve('docs/audits/phase10.9f-stage2'),out=root+'.2';
const source=fs.readFileSync(path.join(root,'browser.cjs'),'utf8').replaceAll('\r','');
const setup=source.slice(0,source.indexOf(' const profile='));
const pageSetup=source.slice(source.indexOf(' const prepare='),source.indexOf(' await prepare(page);'));
const upload=source.slice(source.indexOf(' const importFile='),source.indexOf('  if(missing)assert.ok'));
const script=setup+ `
const browser=await chromium.launch({channel:"chrome",headless:true});
const issues=[],results=[];
try{
`+pageSetup+`
for(const theme of ['dark','light']){
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 await prepare(page);
 await page.evaluate(theme=>{window.theme=theme;window.render()},theme);
 const click=name=>page.getByRole("button",{name,exact:true}).click();
`+upload+`
 };
 await importFile("groww",true);
 const dialog=page.getByRole("dialog",{name:"Import statement file"});
 await dialog.waitFor();
 const message=dialog.getByText('We import confirmed trades. We may also save unverified opening balances for review, outside confirmed totals. Missing trade details, purchase dates and costs remain unknown.',{exact:false});
 await message.waitFor();
 const warning=dialog.getByRole('alert').filter({hasText:'HEROMOTORS'});
 await warning.waitFor();
 const submit=dialog.getByRole('button',{name:/^Import [0-9]+ Trade/});
 for(const [width,height] of [[1440,960],[768,1024],[390,844],[320,720]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(320);
  await message.scrollIntoViewIfNeeded();
  const state=await message.evaluate(el=>{
    const d=el.closest('[role=dialog]'),r=el.getBoundingClientRect(),b=d.getBoundingClientRect();
    const original=el.textContent;
    const measure=()=>{
      const range=document.createRange();range.selectNodeContents(el);
      const rect=d.getBoundingClientRect();
      const parent=el.getBoundingClientRect();
      const lines=[...range.getClientRects()];
      return {dialogWidth:rect.width,dialogHeight:rect.height,scroll:d.scrollWidth,client:d.clientWidth,paragraph:parent.width,lines:lines.map(l=>Math.round(l.width)),maxText:Math.max(...lines.map(l=>l.width)),scrollX:getComputedStyle(d).overflowX,font:getComputedStyle(el).font,wide:lines.some(l=>l.width>d.clientWidth),inset:parent.left-rect.left+d.scrollLeft};
    };
    const current=measure();
    el.textContent=original.replace('We import confirmed trades. We may also save unverified opening balances for review, outside confirmed totals. Missing trade details, purchase dates and costs remain unknown.','Only confirmed listings with cost and quantity are imported.');
    const prior=measure();
    el.textContent=original;
    return {current,prior,theme:document.documentElement.className,copy:el.innerText,dialogWidth:b.width,viewport:innerWidth,withinViewport:b.left>=-1&&b.right<=innerWidth+1,wrapsInside:r.left>=b.left-1&&r.right<=b.right+1&&el.scrollWidth<=el.clientWidth+1,description:!!document.getElementById(d.getAttribute('aria-describedby'))?.textContent,fieldset:el.closest('fieldset')?.querySelector('legend')?.innerText,visible:r.top>=b.top-1&&r.bottom<=b.bottom+1};
  });
  state.warning=await warning.innerText();
  state.enabled=await submit.isEnabled();
  state.height=height;
  results.push(state);
  console.log(theme,width,state.wrapsInside,state.withinViewport,state.visible,state.description,state.enabled);
 }
 await submit.click();
 await dialog.waitFor({state:'hidden'});
 const row=await page.evaluate(()=>{
  const rows=window.localSnapshot.stocks.filter(s=>s.statementBasis==='summary-open-unresolved');
  const r=rows[0];
  return {count:rows.length,quantity:r.quantity,costKnown:r.costKnown,entryDate:r.entryDate??null,tradeId:r.tradeId??null,executionId:r.executionId??null,entryPrice:r.entryPrice,reason:!!r.reconciliationReason}
 });
 results.at(-1).saved=row;
 assert.ok(row.count===1&&row.quantity===144&&!row.costKnown&&!row.entryDate&&!row.tradeId&&!row.executionId&&!row.entryPrice&&row.reason);
 await page.close();
}
fs.writeFileSync(path.join(out,'dialog-comparison.json'),JSON.stringify({results,issues},null,2));
assert.equal(issues.length,0);
assert.equal(results.length,8);
assert.ok(results.every(r=>r.current.scroll===r.prior.scroll&&r.current.dialogWidth===r.prior.dialogWidth&&r.current.dialogHeight===r.prior.dialogHeight&&r.current.font===r.prior.font&&r.withinViewport&&r.visible&&r.description&&r.enabled&&r.fieldset==='Statement details'&&r.warning.includes('144 reported units')&&r.warning.includes('Excluded from confirmed totals')&&r.copy.includes('Missing trade details')));
}finally{await browser.close()}
}
return run();
`;
new Function('require','__dirname','out',script)(require('module').createRequire(path.join(root,'browser.cjs')),out,out).catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1});
