// Phase 10.1 browser, accessibility, focus-contrast, CVD, import and visual verification.
// Reuses local/services.mjs and local/phase9.mjs on loopback emulators only; writes to docs/audits/phase10.1/browser/.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const probe = async () => {
  const failures = {};
  const consoleTypes = {};
  const focusChecks = [];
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
  });

  // 1. Visual preservation captures: Dashboard light & dark at 1440x960.
  await p.setViewportSize({ width: 1440, height: 960 });
  for (const theme of ['light', 'dark']) {
    if ((await p.evaluate(() => document.documentElement.classList.contains('dark'))) !== (theme === 'dark')) {
      await btn('Switch to ' + theme + ' theme').click();
      await sleep(650);
    }
    await go('overview');
    await p.screenshot({ path: out + '/' + theme + '-1440-overview.png', fullPage: false });
    await go('export');
    await p.screenshot({ path: out + '/' + theme + '-1440-export.png', fullPage: false });
    await go('holdings');
    await p.screenshot({ path: out + '/' + theme + '-1440-holdings.png', fullPage: false });
  }

  // 2. A01 Focus ring measurements & captures across light & dark, Holdings & All positions.
  const inspectFocus = async (label, locator, captureName) => {
    await locator.focus();
    // Force :focus-visible via keyboard navigation check; measure element + ::after overlay.
    const info = await locator.evaluate((el) => {
      const s = getComputedStyle(el);
      const frame = el.closest('.c2-table-frame');
      const after = frame ? getComputedStyle(frame, '::after') : null;
      const row = el.closest('tr') || el.querySelector('tbody tr');
      const bg = row ? getComputedStyle(row.querySelector('td,th') || row).backgroundColor : getComputedStyle(document.body).backgroundColor;
      return {
        tag: el.tagName,
        className: String(el.className).slice(0, 80),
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

  for (const theme of ['light', 'dark']) {
    if ((await p.evaluate(() => document.documentElement.classList.contains('dark'))) !== (theme === 'dark')) {
      await btn('Switch to ' + theme + ' theme').click();
      await sleep(650);
    }
    await go('holdings');
    // Holdings view
    await p.locator('.c2-holdings-view').getByRole('button', { name: 'Holdings', exact: true }).click();
    await sleep(250);
    // Trigger keyboard modality with Tab so :focus-visible applies.
    const holdScroll = p.locator('.c2-positions .c2-column-scroll').first();
    await p.locator('.c2-positions .c2-tools button').first().focus();
    await p.keyboard.press('Tab');
    await sleep(120);
    const activeHoldBtn = p.locator(':focus');
    await inspectFocus(`${theme}-holdings-control`, activeHoldBtn, `${theme}-focus-holdings-control.png`);
    await holdScroll.focus();
    await p.keyboard.press('Shift+Tab');
    await p.keyboard.press('Tab');
    await sleep(120);
    await inspectFocus(`${theme}-holdings-scroller`, p.locator('.c2-positions .c2-column-scroll').first(), `${theme}-focus-holdings-scroller.png`);

    // Highlighted selected row check
    const firstCheckbox = p.locator('.c2-positions tbody [role="checkbox"]').first();
    if (await firstCheckbox.count()) {
      await firstCheckbox.click();
      await sleep(120);
      await p.keyboard.press('Tab');
      await p.keyboard.press('Shift+Tab');
      await sleep(120);
      await inspectFocus(`${theme}-holdings-selected-row`, firstCheckbox, null);
      await firstCheckbox.click();
    }

    // All positions view
    await p.locator('.c2-holdings-view').getByRole('button', { name: 'All positions', exact: true }).click();
    await sleep(300);
    const sortBtn = p.locator('.zf-history .zf-history-sort').first();
    await sortBtn.focus();
    await p.keyboard.press('Shift+Tab');
    await p.keyboard.press('Tab');
    await sleep(120);
    await inspectFocus(`${theme}-history-sort`, sortBtn, `${theme}-focus-history-sort.png`);
    const histScroll = p.locator('.zf-history .c2-column-scroll').first();
    await histScroll.focus();
    await p.keyboard.press('Shift+Tab');
    await p.keyboard.press('Tab');
    await sleep(120);
    await inspectFocus(`${theme}-history-scroller`, histScroll, `${theme}-focus-history-scroller.png`);
  }

  // 3. Colour-vision deficiency simulation captures (Machado 2009 sRGB approximations).
  const cvdMatrices = {
    protan: '0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0',
    deutan: '0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0',
    tritan: '0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0',
  };
  await go('holdings');
  await p.locator('.c2-holdings-view').getByRole('button', { name: 'Holdings', exact: true }).click();
  await sleep(250);
  await p.evaluate((matrices) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'zf-p101-cvd-svg';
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
    await p.screenshot({ path: `${out}/cvd-${kind}-dark-holdings.png`, fullPage: false });
    cvdChecks.push({ kind, surface: 'dark-holdings', captured: true });
  }
  await p.evaluate(() => {
    document.documentElement.style.filter = '';
    document.getElementById('zf-p101-cvd-svg')?.remove();
  });

  // 4. Upgraded xlsx@0.20.3 + workbookGuard live import preview check (Groww XLSX + Zerodha CSV + bad spoofed XLSX).
  await p.locator('.c2-positions').waitFor({ timeout: 5000 });
  const xlsx = require('xlsx');
  const wb = xlsx.utils.book_new();
  const sheet = [
    ['Stock Name', 'ISIN', 'Quantity', 'Buy Date', 'Buy Value', 'Exchange'],
    ['Reliance', 'INE002A01018', 2, '03/02/2026', 2000, 'NSE'],
  ];
  xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet(sheet), 'Trade Level');
  xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet(sheet), 'Scrip Level');

  await btn('Import CSV/XLSX').click();
  let dialog = p.getByRole('dialog');
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'spoofed.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('not a real zip archive'),
  });
  await sleep(300);
  const spoofRejected = (await dialog.innerText()).includes('not a valid XLSX archive');
  importChecks.push({ case: 'spoofed-xlsx-rejected', pass: spoofRejected });

  await dialog.locator('input[type=file]').setInputFiles({
    name: 'groww-report.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }),
  });
  await dialog.getByRole('button', { name: 'Import 1 Trade' }).waitFor({ timeout: 5000 });
  const growwOk = (await dialog.locator('[data-broker]').getAttribute('data-broker')) === 'groww';
  importChecks.push({ case: 'groww-xlsx-0.20.3-preview', pass: growwOk });

  await dialog.locator('input[type=file]').setInputFiles({
    name: 'zerodha-fills.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Zerodha Console,,,,,,\nSymbol,ISIN,Qty,Buy Date,Buy average,Exchange,Trade ID\n500325,INE002A01018,10,04/03/2026,1100,BSE,A\n500325,INE002A01018,10,04/03/2026,1100,BSE,B'),
  });
  await dialog.getByRole('button', { name: 'Import 2 Trades' }).waitFor({ timeout: 5000 });
  const zerodhaOk = (await dialog.locator('[data-broker]').getAttribute('data-broker')) === 'zerodha';
  importChecks.push({ case: 'zerodha-csv-distinct-trade-ids-preview', pass: zerodhaOk });
  await p.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  // 5. Reduced motion + 200% zoom Tab/Shift+Tab/Escape focus return.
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

  // 6. Full 210-visit matrix: 15 destinations x 2 themes x (6 widths + 200% zoom).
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
        await p.locator('.symbol-field input:focus').waitFor({ timeout: 5000 });
        await p.keyboard.type(labels[id]);
        await p.keyboard.press('ArrowUp');
        await p.keyboard.press('Enter');
        await p.locator('.shell[data-section="' + id + '"] #section-title:focus').waitFor({ timeout: 5000 });
        await sleep(300);
        const r = await measure();
        results.push({ theme, id, zoom: width === 720 ? 2 : 1, ...r });
      }
      if (width === 720) await zoom(1);
      console.log('p101 measured', theme, width, results.length);
    }
  }

  writeFileSync(
    out + '/runtime.json',
    JSON.stringify({ failures, consoleTypes, blocked: [...blocked], errors, focusChecks, cvdChecks, importChecks, tabMoved, refreshAnim, results }, null, 1),
  );
};

registerHooks({
  load(url, context, next) {
    if (!url.endsWith('/local/services.mjs') && !url.endsWith('/local/phase9.mjs')) return next(url, context);
    let source = readFileSync(new URL(url), 'utf8');
    if (url.endsWith('/local/services.mjs')) {
      source = source
        .replace("createServer({mode:'v2'})", "createServer({mode:'v2',server:{watch:{ignored:['**/.zf/**']}}})")
        .replace("['local/'+cmd+'.mjs']", "['--import'," + JSON.stringify(import.meta.url) + ",'local/'+cmd+'.mjs']")
        .replace("const dir=resolve('.zf')", "const dir=resolve('.zf','p101-rt-'+process.pid)");
    } else {
      source = source.replace(/const out=.*\n/, "const out='docs/audits/phase10.1/browser'\n");
      source = source.slice(0, source.indexOf(' if(process.env.ZF_PHASE9_IMPORT_ONLY')) + ' await (' + probe.toString() + ')()\n' + source.slice(source.lastIndexOf('}finally{'));
    }
    return { format: 'module', shortCircuit: true, source };
  },
});
