const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + __dirname + '/jogo/ti-quest.html');
  await p.waitForTimeout(2500);
  await p.getByRole('button', { name: 'Jogar' }).first().click();
  await p.waitForTimeout(4000);
  await p.keyboard.press('f');
  await p.waitForTimeout(1000);
  await p.screenshot({ path: 'smoke_ferreiro.png' });
  console.log('erros:', errs.length ? errs : 'nenhum');
  await b.close();
})();
