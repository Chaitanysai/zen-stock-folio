// Phase 10.6 independent browser verification launcher.
// Read-only against application code; loopback emulators only; writes to docs/audits/phase10.6/browser-final/.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

const probe = async () => {
  const failures = {};
  const consoleTypes = {};
  const consoleSamples = { warning: [], error: [] };
  const warningGroups = {};
  const focusChecks = [];
  const accents = [];
  const cvdChecks = [];
  const importChecks = [];
  const sleep = (ms) => p.waitForTimeout(ms);

  p.on('response', (r) => {
    if (r.status() >= 400) {
      const k = new URL(r.url()).pathname + ' ' + r.status();
      failures[k] = (failures[k] || 0) + 1;
    }
  });
  p.on('console', (m) => {
    const t = m.type();
    consoleTypes[t] = (consoleTypes[t] || 0) + 1;
    const text = ["Recharts", "width", "aria-describedby", "503", "Failed to load resource"].find(t => m.text().includes(t)) ?? "other";
    if (t === 'warning') {
      const key = text.slice(0, 90);
      warningGroups[key] = (warningGroups[key] || 0) + 1;
      if (consoleSamples.warning.length < 15) consoleSamples.warning.push(text);
    }
    if (t === 'error' && consoleSamples.error.length < 10) consoleSamples.error.push(text);
  });

  // 1. Visual baseline captures + A01 focus checks (including selected row capture).
  const inspectFocus = async (label, locator, captureName) => {
    await locator.focus();
    const info = await locator.evaluate((el) => {
      const s = getComputedStyle(el);
      const frame = el.closest('.c2-table-frame');
      const after = frame ? getComputedStyle(frame, '::after') : null;
      const row = el.closest('tr') || el.querySelector('tbody tr');
      const bg = row ? getComputedStyle(row.querySelector('td,th') || row).backgroundColor : getComputedStyle(document.body).backgroundColor;
      return {
        tag: el.tagName,
        matchesFocusVisible: el.matches(':focus-visible'),
        outline: s.outline,
        outlineOffset: s.outlineOffset,
        boxShadow: s.boxShadow,
        afterContent: after ? after.content : null,
        afterOutline: after ? after.outline : null,
        afterOutlineOffset: after ? after.outlineOffset : null,
        afterBoxShadow: after ? after.boxShadow : null,
        afterZIndex: after ? after.zIndex : null,
        surfaceBg: bg,
      };
    });
    focusChecks.push({ label, ...info });
    if (captureName) await p.screenshot({ path: out + '/' + captureName, fullPage: false });
  };

  await p.setViewportSize({ width: 1440, height: 960 });
  for (const theme of ['light', 'dark']) {
    if ((await p.evaluate(() => document.documentElement.classList.contains('dark'))) !== (theme === 'dark')) {
      await btn('Switch to ' + theme + ' theme').click();
      await sleep(650);
    }
    await go('overview');
    await p.screenshot({ path: out + '/' + theme + '-1440-overview.png', fullPage: false });
    await go('holdings');
    await p.locator('.c2-holdings-view').getByRole('button', { name: 'Holdings', exact: true }).click();
    await sleep(250);
    await p.screenshot({ path: out + '/' + theme + '-1440-holdings.png', fullPage: false });

    // Accent invariance across all 6 presets.
    for (const name of ['Ember', 'Teal', 'Emerald', 'Violet', 'Rose', 'Steel blue']) {
      const radio = p.getByRole('radio', { name, exact: true });
      if (!(await radio.isVisible())) await p.getByRole('button', { name: /Accent colour/ }).click();
      await radio.click();
      await sleep(200);
      const sample = await p.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const row = document.querySelector('.c2-positions [data-status="open"]');
        return {
          primary: root.getPropertyValue('--primary').trim(),
          profit: root.getPropertyValue('--profit').trim(),
          loss: root.getPropertyValue('--loss').trim(),
          warning: root.getPropertyValue('--warning').trim(),
          openBorder: row ? getComputedStyle(row).borderTopColor : null,
        };
      });
      accents.push({ theme, name, ...sample });
    }
    await p.keyboard.press('Escape');
    await sleep(200);

    // Focus checks on Holdings and All positions.
    const holdScroll = p.locator('.c2-positions .c2-column-scroll').first();
    await holdScroll.focus();
    await p.keyboard.press('Shift+Tab');
    await p.keyboard.press('Tab');
    await sleep(120);
    await inspectFocus(`${theme}-holdings-scroller`, holdScroll, `${theme}-focus-holdings-scroller.png`);

    const firstCheckbox = p.locator('.c2-positions tbody [role="checkbox"]').first();
    if (await firstCheckbox.count()) {
      await firstCheckbox.click();
      await sleep(120);
      await p.keyboard.press('Tab');
      await p.keyboard.press('Shift+Tab');
      await sleep(120);
      await inspectFocus(`${theme}-holdings-selected-row`, firstCheckbox, `${theme}-focus-selected-row.png`);
      await firstCheckbox.click();
    }

    await p.locator('.c2-holdings-view').getByRole('button', { name: 'All positions', exact: true }).click();
    await sleep(300);
    const sortBtn = p.locator('.zf-history .zf-history-sort').first();
    await sortBtn.focus();
    await p.keyboard.press('Shift+Tab');
    await p.keyboard.press('Tab');
    await sleep(120);
    await inspectFocus(`${theme}-history-sort`, sortBtn, `${theme}-focus-history-sort.png`);
  }

  // 2. CVD captures on dark Holdings & Market Calendar heatmap.
  const cvdMatrices = {
    protan: '0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0',
    deutan: '0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0',
    tritan: '0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0',
  };
  await go('calendar');
  await p.evaluate((matrices) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'zf-p106-cvd-svg';
    svg.style.position = 'absolute';
    svg.style.width = '0';
    svg.style.height = '0';
    svg.innerHTML = Object.entries(matrices)
      .map(([k, m]) => `<filter id="cvd-${k}"><feColorMatrix type="matrix" values="${m}"/></filter>`)
      .join('');
    document.body.appendChild(svg);
  }, cvdMatrices);
  for (const kind of ['protan', 'deutan', 'tritan']) {
    await p.evaluate((k) => { document.documentElement.style.filter = `url(#cvd-${k})`; }, kind);
    await sleep(150);
    await p.screenshot({ path: `${out}/cvd-${kind}-dark-calendar.png`, fullPage: false });
    cvdChecks.push({ kind, surface: 'dark-calendar', captured: true });
  }
  await p.evaluate(() => {
    document.documentElement.style.filter = '';
    document.getElementById('zf-p106-cvd-svg')?.remove();
  });

  // 3. Live xlsx@0.20.3 + workbookGuard preview check.
  await go('holdings');
  await p.locator('.c2-holdings-view').getByRole('button', { name: 'Holdings', exact: true }).click();
  await p.locator('.c2-positions').waitFor({ timeout: 18000 });
  const xlsx = require('xlsx');
  const wb = xlsx.utils.book_new();
  const sheet = [
    ['Stock Name', 'ISIN', 'Quantity', 'Buy Date', 'Buy Value', 'Exchange'],
    ['Reliance', 'INE002A01018', 2, '03/02/2026', 2000, 'NSE'],
  ];
  xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet(sheet), 'Trade Level');
  xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet(sheet), 'Scrip Level');

  await btn('Import CSV/XLSX').click();
  const dialog = p.getByRole('dialog');
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'spoofed.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('not a real zip archive'),
  });
  await sleep(250);
  importChecks.push({ case: 'spoofed-xlsx-rejected', pass: (await dialog.innerText()).includes('not a valid XLSX archive') });

  await dialog.locator('input[type=file]').setInputFiles({
    name: 'groww-report.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }),
  });
  await dialog.getByRole('button', { name: 'Import 1 Trade' }).waitFor({ timeout: 18000 });
  importChecks.push({ case: 'groww-xlsx-0.20.3-preview', pass: (await dialog.locator('[data-broker]').getAttribute('data-broker')) === 'groww' });

  const zerodha = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(zerodha, xlsx.utils.aoa_to_sheet([
    ['Zerodha Console'], ['Symbol','ISIN','Qty','Buy Date','Buy average','Exchange','Trade ID'],
    ['500325','INE002A01018',10,'04/03/2026',1100,'BSE','A'],
    ['500325','INE002A01018',10,'04/03/2026',1100,'BSE','B'],
  ]), 'Tradebook');
  await dialog.locator('input[type=file]').setInputFiles({
    name:'zerodha.xlsx', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer:xlsx.write(zerodha,{type:'buffer',bookType:'xlsx'}),
  });
  await dialog.getByRole('button', { name: 'Import 2 Trades' }).waitFor();
  importChecks.push({case:'zerodha-xlsx-bse',pass:(await dialog.locator('[data-broker]').getAttribute('data-broker'))==='zerodha' && (await dialog.locator('tbody').innerText()).includes('BSE')});
  await dialog.locator('input[type=file]').setInputFiles({name:'invalid.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from('bad')});
  await dialog.getByRole('button', {name:'Import 2 Trades'}).waitFor({state:'hidden'});
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'zerodha-fills.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Zerodha Console,,,,,,\nSymbol,ISIN,Qty,Buy Date,Buy average,Exchange,Trade ID\n500325,INE002A01018,10,04/03/2026,1100,BSE,A\n500325,INE002A01018,10,04/03/2026,1100,BSE,B'),
  });
  await dialog.getByRole('button', { name: 'Import 2 Trades' }).waitFor({ timeout: 18000 });
  importChecks.push({ case: 'zerodha-csv-distinct-trade-ids-preview', pass: (await dialog.locator('[data-broker]').getAttribute('data-broker')) === 'zerodha' });
  await p.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  // 4. Reduced motion + 200% zoom keyboard nav.
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await go('overview');
  await zoom(2);
  await p.keyboard.press('Control+k');
  await p.locator('.symbol-field input:focus').waitFor();
  await p.keyboard.press('Tab');
  const tabMoved = (await p.locator('.symbol-field button:focus').count()) > 0;
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.press('Escape');
  await p.locator('.c2-search:focus').waitFor();
  const refreshAnim = await p.locator('.c2-refresh svg').first().evaluate((e) => getComputedStyle(e).animationName);
  await zoom(1);
  await p.emulateMedia({ reducedMotion: 'no-preference' });

  // 5. Full 210-visit matrix.
  for (const theme of ['light', 'dark']) {
    await p.setViewportSize({ width: 1440, height: 960 });
    if ((await p.evaluate(() => document.documentElement.classList.contains('dark'))) !== (theme === 'dark')) {
      await btn('Switch to ' + theme + ' theme').click();
      await sleep(650);
    }
    for (const width of [1920, 1440, 1024, 768, 390, 320, 720]) {
      await p.setViewportSize({ width: width === 720 ? 1440 : width, height: width < 500 ? 844 : 960 });
      if (width === 720) await zoom(2);
      for (const id of sections) {
        await p.keyboard.press('Control+k');
        await p.locator('.symbol-field input:focus').waitFor({ timeout: 18000 });
        await p.keyboard.type(labels[id]);
        await p.keyboard.press('ArrowUp');
        await p.keyboard.press('Enter');
        await p.locator('.shell[data-section="' + id + '"] #section-title:focus').waitFor({ timeout: 18000 });
        await sleep(300);
        const r = await measure(); assert.equal(r.section,id); if(width===720) assert.equal(r.width,720);
        if(width===720 && ['overview','holdings'].includes(id))await p.screenshot({path:out+'/'+theme+'-zoom-'+id+'.png'})
        results.push({ theme, id, zoom: width === 720 ? 2 : 1, ...r });
      }
      writeFileSync(out+'/progress.json',JSON.stringify(results)); if (width === 720) await zoom(1);
      console.log('p106 measured', theme, width, results.length);
    }
  }

  writeFileSync(
    out + '/runtime.json',
    JSON.stringify({ failures, consoleTypes, warningGroups, consoleSamples, blocked: [...blocked], errors, focusChecks, accents, cvdChecks, importChecks, tabMoved, refreshAnim, results }, null, 1),
  );
};

registerHooks({
  load(url, context, next) {
    if (!url.endsWith('/local/services.mjs') && !url.endsWith('/local/phase9.mjs')) return next(url, context);
    let source = readFileSync(new URL(url), 'utf8');
    if (url.endsWith('/local/services.mjs')) {
      source = source
        .replace("createServer({mode:'v2'})", "createServer({mode:'v2',server:{watch:null,hmr:false}})")
        .replace("['local/'+cmd+'.mjs']", "['--import'," + JSON.stringify(import.meta.url) + ",'local/'+cmd+'.mjs']")
        .replace("const dir=resolve('.zf')", "const dir=resolve(process.env.ZF_PHASE9_TEMP,'p106-rt-'+process.pid)");
    } else {
      source = source.replace(/const out=.*\n/, "const out=process.env.ZF_OUT\n");
      source = source.replace("resolve('.zf', 'zoom-control')", "resolve(process.env.HOME,'zoom-control')");
      source = source.slice(0, source.indexOf(' if(process.env.ZF_PHASE9_IMPORT_ONLY')) + ' await (' + probe.toString() + ')()\n' + source.slice(source.lastIndexOf('}finally{'));
    }
    return { format: 'module', shortCircuit: true, source };
  },
});
