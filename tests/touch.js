// Test di regressione controlli touch. Uso: NODE_PATH=$(npm root -g) node tests/touch.js
const { chromium } = require('playwright');
const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail = 1; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 800, height: 380 }, hasTouch: true })).newPage();
  await p.addInitScript('window.__MK_TEST=true');
  p.on('pageerror', e => { console.log('ERR', e.message); fail = 1; });
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('#goBtn').click());
  await p.waitForTimeout(1500);
  const ev = (type, id, x, y) => p.evaluate(([type, id, x, y]) => document.getElementById('c').dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId: id, clientX: x, clientY: y, bubbles: true, isPrimary: true })), [type, id, x, y]);
  const pos = () => p.evaluate(() => { const h = __MK.state().human; return [h.x, h.y]; });
  // spinge lo stick in una direzione e misura lo spostamento (l'isola può bloccare una direzione: si prova anche l'opposta)
  async function push(id, dy) { const a = await pos(); await ev('pointerdown', id, 150, 300); for (let k = 1; k <= 5; k++) { await ev('pointermove', id, 150, 300 + dy * 12 * k); await p.waitForTimeout(20); } let c = await pos(); for (let t = 0; t < 30 && Math.hypot(c[0] - a[0], c[1] - a[1]) <= 20; t++) { await p.waitForTimeout(100); c = await pos(); } await ev('pointerup', id, 150, 240); return Math.hypot(c[0] - a[0], c[1] - a[1]); }
  async function move(id) { const d = await push(id, -1); return d > 20 ? d : Math.max(d, await push(id + 100, 1)); }
  ok(await move(1) > 20, 'lo stick sinistro muove il giocatore al primo tocco');
  // tocchi "persi": due stick attivi senza pointerup
  await ev('pointerdown', 11, 100, 300); await ev('pointerdown', 12, 700, 300);
  ok(!(await p.evaluate(() => { const s = document.getElementById('stickL'); return s.style.display === 'none'; })), 'stick sinistro attivo (simulato)');
  await p.evaluate(() => document.querySelector('#zView').click()); // cambio visuale: deve ripulire gli stick
  await p.waitForTimeout(200);
  ok(await move(2) > 20, 'dopo tocchi persi + cambio visuale si muove subito');
  // pointercancel a livello finestra
  await ev('pointerdown', 21, 100, 300);
  await p.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel', { pointerType: 'touch', pointerId: 21 })));
  ok(await p.evaluate(() => document.getElementById('stickL').style.display === 'none'), 'pointercancel libera lo stick');
  ok(await move(3) > 20, 'si muove dopo pointercancel');
  await b.close(); process.exitCode = fail;
})();
