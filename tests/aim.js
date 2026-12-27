// Test mira (ADS), laser e mirino. Uso: NODE_PATH=$(npm root -g) node tests/aim.js
const { chromium } = require('playwright'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail = 1; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 900, height: 500 } })).newPage();
  await p.addInitScript('window.__MK_TEST=true');
  p.on('pageerror', e => { console.log('ERR', e.message); fail = 1; });
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('#goBtn').click()); await p.waitForTimeout(1500);
  const st = () => p.evaluate(() => ({ aim: __MK.state().human.aimOn, fov: __MK.r3dbg().fov, lasers: __MK.r3dbg().lasers, cls: document.getElementById('xhair').className, wep: __MK.state().human.wep }));
  await p.evaluate(() => __MK.setPitch(-.1));
  let s = await st(); ok(!s.aim && s.lasers === 0, 'senza mira: niente laser (' + s.cls + ')'); const fov0 = s.fov;
  await p.evaluate(() => { const h = __MK.state().human; h.guns.pistol = true; }); await p.waitForTimeout(400); ok((await st()).wep === 'pistol', 'pistola in mano');
  await p.keyboard.down('KeyZ'); await p.waitForTimeout(700); s = await st();
  ok(s.aim === true, 'tenendo Z il giocatore mira con la pistola');
  ok(s.fov < fov0 * .8, 'zoom: fov ' + fov0 + ' -> ' + s.fov.toFixed(1));
  ok(s.lasers >= 1, 'il laser è visibile mentre mira');
  ok(/ads/.test(s.cls), 'il mirino si stringe (' + s.cls + ')');
  const sp = await p.evaluate(() => { const h = __MK.state().human; return h.aimOn; }); ok(sp, 'aimOn attivo (rallenta e riduce la dispersione)');
  await p.screenshot({ path: process.env.SHOT || 'aim.png' });
  await p.keyboard.up('KeyZ'); await p.waitForTimeout(700); s = await st();
  ok(!s.aim && s.lasers === 0 && Math.abs(s.fov - fov0) < 2, 'rilasciando Z torna tutto normale');
  await p.keyboard.up('KeyZ'); await p.evaluate(() => { const h = __MK.state().human; delete h.guns.pistol; h.wep = 'knife'; }); await p.waitForTimeout(400); await p.keyboard.down('KeyZ'); await p.waitForTimeout(400); s = await st();
  ok(!s.aim, 'col coltello non si mira'); await p.keyboard.up('KeyZ');
  await b.close(); process.exitCode = fail;
})();
