// Test skin armatura: livello (borchie) e segni del minerale. Uso: NODE_PATH=$(npm root -g) node tests/armor.js
const { chromium } = require('playwright'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail = 1; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 900, height: 500 } })).newPage();
  await p.addInitScript('window.__MK_TEST=true');
  if (process.env.SKIN) await p.addInitScript(k => localStorage.setItem('mk_arm', k), process.env.SKIN);
  const want = process.env.SKIN ? 2 : 0;
  p.on('pageerror', e => { console.log('ERR', e.message); fail = 1; });
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('#goBtn').click()); await p.waitForTimeout(1200);
  await p.keyboard.press('KeyC'); await p.waitForTimeout(300); // terza persona: il giocatore è visibile
  const mine = () => p.evaluate(() => { const h = __MK.state().human; const a = __MK.r3dbg().armors; return { tier: h.armor, a }; });
  let r = await mine(); ok(r.a.every(x => !x.vis), 'senza armatura nessuno la indossa');
  for (const tier of [1, 2, 3]) {
    await p.evaluate(t => { __MK.state().human.armor = t; }, tier); await p.waitForTimeout(300);
    const a = (await mine()).a.find(x => x.tier === tier);
    ok(!!a && a.vis, 'livello ' + tier + ': armatura visibile');
    ok(a && a.chest === 5 + tier + 1, 'livello ' + tier + ': ' + tier + ' borchie + gemma (' + (a && a.chest) + ' pezzi)');
  }
  const ak = (await mine()).a.find(x => x.tier === 3);
  ok(ak && ak.ask === want, 'skin selezionata applicata (indice ' + (ak && ak.ask) + ')');
  await p.screenshot({ path: process.env.SHOT || 'armor.png' });
  await b.close(); process.exitCode = fail;
})();
