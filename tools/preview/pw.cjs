const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text()); });
  for (const m of process.argv.slice(2)) {
    await p.goto(`http://localhost:3000/tools/preview/preview-poderes.html?${m}`);
    await p.waitForFunction(() => document.title === 'ready', null, { timeout: 120000 });
    const name = 'pw_' + m.replace(/[^a-z0-9]/gi, '_').slice(0, 50) + '.png';
    await p.screenshot({ path: name, fullPage: true });
    console.log('ok', name);
  }
  await b.close();
})();
