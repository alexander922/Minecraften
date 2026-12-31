/* Minecraften - renderer 3D (Three.js). CC0 1.0.
   Il gioco resta una simulazione 2D (x,y): qui ogni cosa viene solo disegnata come blocchi 3D.
   Mondo di gioco (x,y) -> Three (x, altezza, z=y). Lo schermo "su" è y negativo. */
(function () {
  'use strict';
  if (typeof THREE === 'undefined') return;

  const TAU = Math.PI * 2;
  const rnd = (() => { let s = 12345; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();

  /* ---------- texture a pixel (32x32, dettagliate) ---------- */
  const NG = 16, NV = Array.from({ length: NG * NG }, () => rnd());
  function vnoise(x, y, sc) { // rumore di valore periodico (le texture si ripetono senza cuciture)
    const fx = x / sc, fy = y / sc, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const g = (a, b) => NV[((b % NG + NG) % NG) * NG + ((a % NG + NG) % NG)];
    const s = t => t * t * (3 - 2 * t);
    const a = g(x0, y0), b = g(x0 + 1, y0), c = g(x0, y0 + 1), d = g(x0 + 1, y0 + 1);
    return (a + (b - a) * s(tx)) * (1 - s(ty)) + (c + (d - c) * s(tx)) * s(ty);
  }
  const fbm = (x, y, sc) => (vnoise(x, y, sc) * .6 + vnoise(x * 2 + 7, y * 2 + 3, sc) * .3 + vnoise(x * 4 + 1, y * 4 + 9, sc) * .1);
  const hex = h => { const c = new THREE.Color(h); return [c.r * 255, c.g * 255, c.b * 255]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  function pix(size, fn, bevel) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), im = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let col = fn(x, y, size);
      if (bevel) { const e = Math.min(x, y, size - 1 - x, size - 1 - y); const k = e === 0 ? (x === 0 || y === 0 ? 1.12 : .78) : e === 1 ? 1.03 : 1; col = mul(col, k); }
      const i = (y * size + x) * 4; im.data[i] = Math.max(0, Math.min(255, col[0])); im.data[i + 1] = Math.max(0, Math.min(255, col[1])); im.data[i + 2] = Math.max(0, Math.min(255, col[2])); im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0); return c;
  }
  function tex(canvas, rx, ry) {
    const t = new THREE.CanvasTexture(canvas);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    if (rx) t.repeat.set(rx, ry || rx);
    return t;
  }
  const GR = [hex('#3f8f2a'), hex('#5fb83e'), hex('#86d352')], DI = [hex('#6b4526'), hex('#8a5e36'), hex('#a47446')];
  const R32 = Array.from({ length: 64 }, () => [rnd() * 32 | 0, rnd() * 32 | 0, rnd()]);
  const CV = {
    grass: pix(32, (x, y) => { let t = fbm(x, y, 5); let c = mix(GR[0], GR[1], t * 1.2); const bl = vnoise(x * 3, y * .6, 2); if (bl > .72) c = mix(c, GR[2], .6); if (bl < .22) c = mix(c, GR[0], .6); if (R32.some(r => r[0] === x && r[1] === y && r[2] > .93)) c = hex('#f5e66a'); return c; }),
    dirt: pix(32, (x, y) => {
      let t = fbm(x, y, 4), c = mix(DI[0], DI[2], t);
      if (vnoise(x * 1.5, y * 1.5, 1.2) > .8) c = mix(c, hex('#4a3320'), .5); if (vnoise(x + 9, y * 2, 1.5) > .86) c = mix(c, hex('#b89468'), .5);
      const fr = 5 + Math.floor(vnoise(x * 2, 3, 1.5) * 5); if (y < fr) c = mix(GR[0], GR[1], fbm(x, y, 3)); else if (y === fr) c = mul(c, .8);
      return c; }),
    stone: pix(32, (x, y) => { let t = fbm(x, y, 4), c = mix(hex('#6f7276'), hex('#a4a7ab'), t); if (vnoise(x * 2.5, y * .7, 1.2) > .83) c = mul(c, .8); if (vnoise(x * .8 + 4, y * 2.5, 1.2) > .86) c = mul(c, .85); return c; }, true),
    rock: pix(32, (x, y) => { let t = fbm(x, y, 5), c = mix(hex('#5b4a42'), hex('#8c7a70'), t); if (Math.sin(y * .7 + vnoise(x, y, 4) * 5) > .75) c = mul(c, .82); return c; }),
    planks: pix(32, (x, y) => {
      const row = Math.floor(y / 8), ly = y % 8, off = (row % 2) * 16, lx = (x + off) % 32;
      let c = mix(hex('#b98a50'), hex('#d9aa6c'), fbm(lx * .4, row * 9 + ly * 3, 4) + (vnoise(lx * 4, row * 5, 1.5) - .5) * .5);
      if (Math.sin(lx * .9 + row * 3 + vnoise(lx, y, 3) * 4) > .88) c = mul(c, .88);
      if (ly === 0) c = mul(c, .62); if (ly === 7) c = mul(c, 1.08);
      if (lx === 0 || lx === 16 && false) c = mul(c, .6); if ((lx === 31 || lx === 15) && ly > 0) c = mul(c, .75);
      return c; }, true),
    wool: pix(32, (x, y) => { const w = ((x >> 1) + (y >> 1)) % 2, n = vnoise(x * 2, y * 2, 1.3); return mul([255, 255, 255], .86 + w * .1 + n * .08); }, true),
    lava: pix(32, (x, y) => { const t = fbm(x * 1.1, y * 1.1, 4); let c = t > .62 ? hex('#ffe27a') : t > .5 ? hex('#ffa42a') : t > .36 ? hex('#ff6a10') : hex('#b52a06'); if (vnoise(x * 2.4, y * 2.4, 1.5) > .78) c = mix(c, hex('#ffe27a'), .5); return c; }),
    obs: pix(32, (x, y) => { let t = fbm(x, y, 4), c = mix(hex('#1b0c33'), hex('#3a1c66'), t); if (vnoise(x * 2, y * 2, 1.4) > .8) c = mix(c, hex('#9a6aff'), .55); if (vnoise(x * 3 + 5, y * 3, 1.2) > .9) c = mix(c, hex('#d6b8ff'), .5); return c; }, true),
    skin: pix(16, (x, y) => mul([255, 255, 255], .93 + vnoise(x * 2, y * 2, 2) * .1)),
    zomb: pix(16, (x, y) => { let c = mix(hex('#3f7a30'), hex('#6aa84e'), fbm(x, y, 3)); if (vnoise(x + 3, y * 2, 1.4) > .8) c = mul(c, .8); return c; }),
    wood: pix(32, (x, y) => { let c = mix(hex('#4e3519'), hex('#7a5628'), fbm(x * 1.2, y * .25, 3)); if (x % 8 === 0) c = mul(c, .7); if (vnoise(x, y * 3, 1.2) > .84) c = mul(c, .8); return c; }),
    leaf: pix(32, (x, y) => { const t = fbm(x, y, 3); let c = mix(hex('#2f7d22'), hex('#79c94b'), t); if (vnoise(x * 2.5, y * 2.5, 1.2) > .83) c = mul(c, .6); return c; }),
    lucky: pix(32, (x, y) => {
      let c = mix(hex('#f2b820'), hex('#ffe066'), fbm(x, y, 5));
      const q = [[11, 5, 10, 4], [18, 5, 4, 8], [14, 13, 8, 4], [14, 17, 4, 5], [14, 25, 4, 3]];
      for (const r of q) if (x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3]) c = hex('#6a4a00');
      return c; }, true),
    cloud: pix(16, (x, y) => mul([255, 255, 255], .93 + vnoise(x, y, 3) * .07))
  };
  const T = {};
  for (const k in CV) T[k] = tex(CV[k]);

  const matCache = new Map();
  function lam(key, opts) { let m = matCache.get(key); if (!m) { m = new THREE.MeshLambertMaterial(opts); matCache.set(key, m); } return m; }
  /* ---- materiali PBR (albedo = color, roughness, metalness, normal map procedurale) ---- */
  let envTex = null; const pbrMats = [];
  const normalCache = {};
  function normalMap(kind) { // altezza -> normali; 'brushed' = metallo spazzolato, 'wood' = venature
    if (normalCache[kind]) return normalCache[kind];
    const N = 64, h = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = kind === 'wood' ? vnoise(x * .35, y * 2.2, 4) : vnoise(x * 3.2, y * .5, 4) * .6 + vnoise(x * 6, y * 6, 4) * .4;
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), k = 2.2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      let nx = -dx * k, ny = -dy * k, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const i = (y * N + x) * 4; im.data[i] = (nx * .5 + .5) * 255; im.data[i + 1] = (ny * .5 + .5) * 255; im.data[i + 2] = (nz * .5 + .5) * 255; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return (normalCache[kind] = t);
  }
  function pbr(key, o) {
    let m = matCache.get(key); if (m) return m;
    o = Object.assign({ metalness: .6, roughness: .45, nmap: 'brushed', envMapIntensity: .7 }, o);
    const nm = o.nmap; delete o.nmap;
    m = new THREE.MeshStandardMaterial(o); if (nm) { m.normalMap = normalMap(nm); m.normalScale.set(.5, .5); }
    if (envTex) m.envMap = envTex; pbrMats.push(m); matCache.set(key, m); return m;
  }
  function makeEnv(renderer) { // cielo + terra + sole -> riflessi plausibili (PMREM)
    const sc = new THREE.Scene(), geo = new THREE.SphereGeometry(50, 32, 16), pos = geo.attributes.position, cs = new Float32Array(pos.count * 3);
    const top = new THREE.Color(0x5f9dff), hor = new THREE.Color(0xeaf3ff), gnd = new THREE.Color(0x6a5a48), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 50; if (y > 0) c.copy(hor).lerp(top, Math.pow(y, .55)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 2.2)); cs[i * 3] = c.r; cs[i * 3 + 1] = c.g; cs[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(cs, 3));
    sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sunM = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8, 6.5) })); sunM.position.set(-22, 38, 17); sc.add(sunM);
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, .02); pm.dispose();
    envTex = rt.texture; for (const m of pbrMats) { m.envMap = envTex; m.needsUpdate = true; }
  }
  const colCache = new Map();
  function col(c) { let v = colCache.get(c); if (!v) { v = new THREE.Color(c); colCache.set(c, v); } return v; }

  const BOXG = new THREE.BoxGeometry(1, 1, 1);
  function box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(BOXG, mat); m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0); return m; }

  const emojiTex = new Map();
  function emojiSprite(ch, size) {
    let t = emojiTex.get(ch);
    if (!t) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'); g.font = '44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 32, 36);
      t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; emojiTex.set(ch, t);
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    s.scale.set(size, size, 1); return s;
  }

  /* ---------- armi in mano (avanti = +x) ---------- */
  function weaponMesh(k) {
    const g = new THREE.Group();
    const dark = pbr('wd', { color: 0x2c2c30, metalness: .85, roughness: .38 }), steel = pbr('ws', { color: 0xdfe4ea, metalness: 1, roughness: .2 }), brown = pbr('wb', { color: 0x8a5a2b, metalness: 0, roughness: .82, nmap: 'wood' });
    if (k === 'knife') { g.add(box(5, 2, 3, brown, 0, 0, 0)); g.add(box(15, 2, 4, steel, 10, 0, 0)); }
    else if (k === 'sword_i') { g.add(box(5, 2, 3, brown, 0, 0, 0)); g.add(box(3, 3, 11, dark, 5, 0, 0)); g.add(box(26, 2, 5, pbr('wi', { color: 0xc9ccd1, metalness: 1, roughness: .26 }), 18, 0, 0)); }
    else if (k === 'sword_d') { g.add(box(5, 2, 3, brown, 0, 0, 0)); g.add(box(3, 3, 12, dark, 5, 0, 0)); g.add(box(30, 2.5, 6, pbr('wdi', { metalness: .3, roughness: .15, color: 0x4de8e0, emissive: 0x0a5a58 }), 20, 0, 0)); }
    else if (k === 'stecco') { g.add(box(34, 3, 3, brown, 14, 0, 0)); g.add(box(6, 6, 6, pbr('wst', { metalness: .9, roughness: .3, color: 0xffd24d, emissive: 0x8a6a00 }), 33, 0, 0)); }
    else if (k === 'pistol') { g.add(box(14, 6, 5, dark, 6, 0, 0)); g.add(box(5, 9, 5, dark, 1, -5, 0)); }
    else if (k === 'mg') { g.add(box(26, 7, 6, dark, 10, 0, 0)); g.add(box(6, 12, 5, dark, 6, -7, 0)); g.add(box(4, 3, 4, pbr('wmg', { metalness: .9, roughness: .3, color: 0xd9a21a }), 20, 3, 0)); }
    else { g.add(box(38, 10, 10, pbr('wbz', { metalness: .5, roughness: .55, color: 0x3f6b2a }), 14, 2, 0)); g.add(box(6, 13, 13, pbr('wbz2', { metalness: .4, roughness: .5, color: 0xff8a1a, emissive: 0x602800 }), 34, 2, 0)); g.add(box(8, 6, 4, dark, 8, 10, 0)); }
    return g;
  }

  /* armatura: il materiale della placca dipende dalla skin, ma i "segni" (bordi, gemma, borchie) hanno sempre il colore del minerale e il numero di borchie = livello */
  const TIERC = [0, 0xc9ccd1, 0xffd24d, 0x4de8e0];
  function applyArmor(o, tier, skin, S) {
    o.armor = tier; o.ask = skin; o.helmet.visible = o.chest.visible = tier > 0;
    for (const grp of [o.helmet, o.chest]) { while (grp.children.length) grp.remove(grp.children[0]); }
    if (tier < 1) return;
    const tc = TIERC[tier], plateCol = (S.ARM_COLS && S.ARM_COLS[skin]) || 0, classic = !plateCol;
    // valori fisici per minerale: ferro = acciaio spazzolato, oro = metallo lucido, diamante = cristallo liscio quasi dielettrico
    const MAT = [0, { m: .9, r: .36, n: 'brushed' }, { m: 1, r: .18, n: 'brushed' }, { m: .25, r: .05, n: null }][tier];
    const plate = classic ? pbr('arp' + tier + '_0', { color: tc, metalness: MAT.m, roughness: MAT.r, nmap: MAT.n, emissive: tier === 3 ? 0x0a5a58 : 0 })
      : pbr('arp' + tier + '_' + skin, { color: plateCol, metalness: .55, roughness: .42, nmap: 'brushed' }); // lamiera verniciata
    const trim = pbr('art' + tier, { color: tc, metalness: MAT.m, roughness: Math.max(.04, MAT.r - .06), nmap: MAT.n, emissive: tier === 3 ? 0x108a86 : tier === 2 ? 0x4a3a00 : 0x1a1a1a, emissiveIntensity: tier === 3 ? .7 : .35 });
    const dark = pbr('ard' + tier + '_' + skin, { color: classic ? new THREE.Color(tc).multiplyScalar(.5).getHex() : new THREE.Color(plateCol).multiplyScalar(.55).getHex(), metalness: .7, roughness: .5, nmap: 'brushed' });
    o.helmet.add(box(17, 6, 17, plate, 1, 49, 0), box(17.6, 1.6, 17.6, trim, 1, 47.6, 0), box(2, 5, 8, trim, 9.6, 49.5, 0), box(2.2, 3, 3, dark, 10.2, 49.5, 5.4), box(2.2, 3, 3, dark, 10.2, 49.5, -5.4));
    o.chest.add(box(11.5, 12, 21.5, plate, 0, 28, 0), box(11.9, 1.8, 22, trim, 0, 33, 0), box(11.9, 1.8, 22, trim, 0, 23.2, 0), box(12.4, 4, 4, trim, 0, 28.5, 0), box(5, 2, 24, dark, 0, 34.4, 0));
    for (let i = 0; i < tier; i++) o.chest.add(box(1.4, 1.8, 1.8, trim, 6.3, 25.3, (i - (tier - 1) / 2) * 3.4)); // borchie = livello del minerale
    o.chest.add(box(1.2, 3.4, 3.4, trim, 6.4, 29.8, 0)); // gemma del minerale sul petto
    for (const grp of [o.helmet, o.chest]) grp.traverse(m => { if (m.isMesh) m.castShadow = true; });
  }
  const WSK = { oro: [0xffd24d, 0x6a4a00], ghiaccio: [0x9fe6ff, 0x1a5a7a], lava: [0xff5a1a, 0x7a1a00], neon: [0x00f0ff, 0x006a70], galassia: [0x7a4cff, 0x2a0a7a] };
  const WFIN = { oro: [1, .14], ghiaccio: [.15, .04], lava: [.2, .8], neon: [.5, .25], galassia: [.9, .2] }; // metallicità, ruvidità per skin
  function skinWeapon(g, name) {
    const t = WSK[name]; if (!t) return g; const tc = new THREE.Color(t[0]);
    g.traverse(o => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.lerp(tc, .7); if (o.material.isMeshStandardMaterial) { const f = WFIN[name]; if (f) { o.material.metalness = f[0]; o.material.roughness = f[1]; } } if (o.material.emissive) { o.material.emissive.setHex(t[1]); o.material.emissiveIntensity = .9; } } });
    return g;
  }
  function heldMesh(key, S) {
    if (!key || key.indexOf('w:') === 0) return weaponMesh(key ? key.slice(2) : 'knife');
    const g = new THREE.Group();
    if (key === 'egg') g.add(box(9, 12, 9, lam('hegg', { color: 0xf4efe3 }), 8, 0, 0));
    else if (key === 'apple') { g.add(box(10, 10, 10, lam('happ', { color: 0xffd24d, emissive: 0x6a5000 }), 8, 0, 0)); g.add(box(2, 4, 2, lam('hst', { color: 0x5a3a12 }), 8, 7, 0)); }
    else if (key === 'tnt') { g.add(box(11, 14, 11, lam('htnt', { color: 0xd33a2c }), 8, 0, 0)); g.add(box(12, 4, 12, lam('htnt2', { color: 0xffffff }), 8, 0, 0)); }
    else if (key === 'pot') { g.add(box(8, 11, 8, lam('hpot', { color: 0x58c8ff, emissive: 0x0a4a7a, transparent: true, opacity: .85 }), 8, 0, 0)); g.add(box(4, 4, 4, lam('hpot2', { color: 0x8a5a2b }), 8, 7, 0)); }
    else if (key.indexOf('b:') === 0) {
      const t = key.slice(2), team = S.human ? S.human.team : 0;
      const m = t === 'lana' ? new THREE.MeshLambertMaterial({ color: S.TEAMS[team].col, map: T.wool }) : t === 'legno' ? new THREE.MeshLambertMaterial({ map: T.planks }) : new THREE.MeshLambertMaterial({ map: T.obs });
      g.add(box(13, 13, 13, m, 8, 0, 0));
    }
    return g;
  }

  /* ---------- skin dei personaggi (template) ---------- */
  const F = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  function eyes(g, white, pup) { F(g, 3, 7, 3, 2, white); F(g, 10, 7, 3, 2, white); F(g, 4, 7, 2, 2, pup); F(g, 10, 7, 2, 2, pup); }
  function base(g, tone) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = mul(hex(tone), .94 + vnoise(x * 2, y * 2, 2) * .1); F(g, x, y, 1, 1, 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'); } }
  const SKINS = [
    { name: 'Esploratore', tone: '#e2b183', side: '#5a3a1c', legs: null,
      face(g) { base(g, '#e2b183'); F(g, 0, 0, 16, 3, '#5a3a1c'); F(g, 0, 3, 2, 3, '#5a3a1c'); F(g, 14, 3, 2, 3, '#5a3a1c'); eyes(g, '#fff', '#2f62c8'); F(g, 6, 11, 4, 1, '#8a4a3a'); F(g, 5, 12, 6, 1, '#c98a6a'); },
      prev(g) { F(g, 8, 14, 48, 4, '#b8925a'); F(g, 18, 7, 28, 8, '#b8925a'); F(g, 18, 12, 28, 2, '#6a4a22'); },
      acc(b, L) { b.add(box(25, 2, 25, L('sa0', 0xb8925a), 1, 50.8, 0), box(15.4, 6, 15.4, L('sa0', 0xb8925a), 1, 54, 0), box(15.8, 1.6, 15.8, L('sa0b', 0x6a4a22), 1, 51.8, 0)); } },
    { name: 'Ninja', tone: '#1d1d28', side: '#1d1d28', legs: '#25252f',
      face(g) { base(g, '#1d1d28'); F(g, 2, 6, 12, 4, '#e2b183'); F(g, 3, 7, 3, 2, '#fff'); F(g, 10, 7, 3, 2, '#fff'); F(g, 4, 7, 2, 2, '#111'); F(g, 10, 7, 2, 2, '#111'); F(g, 2, 5, 12, 1, '#2b2b3a'); },
      prev(g) { F(g, 16, 20, 32, 6, '#c0392b'); F(g, 46, 22, 8, 3, '#c0392b'); F(g, 48, 27, 8, 3, '#c0392b'); },
      acc(b, L) { b.add(box(15.8, 3.2, 15.8, L('sa1', 0xc0392b), 1, 46.5, 0), box(3, 3, 5, L('sa1', 0xc0392b), -8, 46, 3), box(3, 3, 5, L('sa1', 0xc0392b), -9.5, 43.5, -3)); } },
    { name: 'Cavaliere', tone: '#aab0b8', side: '#aab0b8', legs: '#8b9099',
      face(g) { base(g, '#aab0b8'); F(g, 2, 6, 12, 3, '#1f2630'); F(g, 3, 7, 3, 1, '#8fc4ff'); F(g, 10, 7, 3, 1, '#8fc4ff'); F(g, 7, 0, 2, 16, '#8b9099'); F(g, 3, 11, 10, 1, '#8b9099'); F(g, 5, 13, 6, 1, '#8b9099'); },
      prev(g) { F(g, 16, 14, 32, 12, '#aab0b8'); F(g, 28, 3, 8, 12, '#c0392b'); },
      acc(b, L) { b.add(box(15.8, 8, 15.8, L('sa2', 0xaab0b8), 1, 47, 0), box(4, 9, 10, L('sa2r', 0xc0392b), 1, 55, 0), box(7, 5, 8, L('sa2', 0xaab0b8), 0, 35, -13.5), box(7, 5, 8, L('sa2', 0xaab0b8), 0, 35, 13.5)); } },
    { name: 'Robot', tone: '#8fa4b8', side: '#8fa4b8', legs: '#6f7f90',
      face(g) { base(g, '#8fa4b8'); F(g, 3, 6, 4, 3, '#2ee6ff'); F(g, 9, 6, 4, 3, '#2ee6ff'); for (let i = 0; i < 4; i++) F(g, 4 + i * 2, 11, 1, 3, '#33414f'); F(g, 0, 0, 16, 1, '#667788'); F(g, 0, 15, 16, 1, '#667788'); },
      prev(g) { F(g, 31, 4, 2, 11, '#667788'); F(g, 29, 1, 6, 5, '#e24'); },
      acc(b, L) { b.add(box(1.6, 6, 1.6, L('sa3', 0x667788), 1, 54, 0), box(3.4, 3.4, 3.4, new THREE.MeshLambertMaterial({ color: 0xff3344, emissive: 0xaa1122 }), 1, 57.5, 0)); } },
    { name: 'Pirata', tone: '#d9a577', side: '#1b1b1b', legs: null,
      face(g) { base(g, '#d9a577'); F(g, 0, 0, 16, 4, '#c0392b'); F(g, 0, 3, 16, 1, '#8a2a20'); F(g, 3, 7, 3, 2, '#fff'); F(g, 4, 7, 2, 2, '#222'); F(g, 9, 6, 4, 3, '#111'); F(g, 0, 5, 16, 1, '#111'); F(g, 4, 11, 8, 1, '#3a2a1a'); F(g, 6, 12, 4, 1, '#8a4a3a'); },
      prev(g) { F(g, 8, 14, 48, 5, '#1b1b1b'); F(g, 18, 6, 28, 9, '#1b1b1b'); F(g, 29, 9, 6, 4, '#eee'); },
      acc(b, L) { b.add(box(23, 3, 14, L('sa4', 0x1b1b1b), 1, 52, 0), box(14, 5, 22, L('sa4', 0x1b1b1b), 1, 53, 0), box(.8, 3.5, 3.5, L('sa4w', 0xeeeeee), 12.2, 52.5, 0)); } },
    { name: 'Mago', tone: '#f0d0b0', side: '#eeeeee', legs: '#4a2a7a',
      face(g) { base(g, '#f0d0b0'); F(g, 0, 0, 16, 3, '#eee'); F(g, 3, 6, 3, 1, '#eee'); F(g, 10, 6, 3, 1, '#eee'); F(g, 3, 7, 3, 2, '#fff'); F(g, 4, 7, 2, 2, '#3a6ad0'); F(g, 10, 7, 3, 2, '#fff'); F(g, 10, 7, 2, 2, '#3a6ad0'); F(g, 2, 10, 12, 6, '#f2f2f2'); F(g, 5, 10, 6, 1, '#e0e0e0'); F(g, 6, 11, 4, 1, '#c98a6a'); },
      prev(g) { g.fillStyle = '#5b2fa0'; g.beginPath(); g.moveTo(14, 18); g.lineTo(50, 18); g.lineTo(34, -6); g.closePath(); g.fill(); F(g, 10, 16, 44, 4, '#4a2a80'); F(g, 30, 6, 4, 4, '#ffd84d'); },
      acc(b, L) { const cone = new THREE.Mesh(new THREE.ConeGeometry(8, 22, 6), L('sa5', 0x5b2fa0)); cone.position.set(1, 62, 0); b.add(cone, box(23, 1.8, 23, L('sa5b', 0x4a2a80), 1, 51.2, 0), box(3, 3, 1, L('sa5y', 0xffd84d), 7, 58, 0)); } },
    { name: 'Astronauta', tone: '#ffffff', side: '#e8e8ee', legs: '#e8e8ee',
      face(g) { base(g, '#e8bf93'); eyes(g, '#fff', '#222'); F(g, 6, 11, 4, 1, '#8a4a3a'); g.fillStyle = 'rgba(30,60,140,.72)'; g.fillRect(1, 3, 14, 11); g.fillStyle = 'rgba(160,200,255,.55)'; g.fillRect(2, 4, 3, 1); g.fillRect(2, 5, 1, 2); },
      prev(g) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 20, 0, 6.3); g.stroke(); F(g, 8, 48, 6, 14, '#e8e8ee'); },
      acc(b, L) { const dome = new THREE.Mesh(new THREE.SphereGeometry(11.5, 14, 10), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .22, depthWrite: false })); dome.position.set(1, 43, 0); b.add(dome, box(6, 16, 12, L('sa6', 0xe8e8ee), -8, 26, 0), box(3, 9, 3, L('sa6g', 0xc9ccd1), -9, 29, 4)); } },
    { name: 'Gattino', tone: '#e8923a', side: '#e8923a', legs: null,
      face(g) { base(g, '#e8923a'); F(g, 2, 2, 2, 3, '#b8641a'); F(g, 12, 2, 2, 3, '#b8641a'); F(g, 7, 1, 2, 3, '#b8641a'); F(g, 3, 7, 3, 2, '#c9f26b'); F(g, 10, 7, 3, 2, '#c9f26b'); F(g, 4, 7, 1, 2, '#111'); F(g, 11, 7, 1, 2, '#111'); F(g, 7, 10, 2, 1, '#f58fb0'); F(g, 6, 11, 1, 1, '#733'); F(g, 9, 11, 1, 1, '#733'); F(g, 0, 10, 4, 1, '#fffd'); F(g, 12, 10, 4, 1, '#fffd'); F(g, 5, 12, 6, 3, '#f6e0c0'); },
      prev(g) { g.fillStyle = '#e8923a'; g.beginPath(); g.moveTo(16, 18); g.lineTo(26, 18); g.lineTo(18, 6); g.fill(); g.beginPath(); g.moveTo(38, 18); g.lineTo(48, 18); g.lineTo(46, 6); g.fill(); },
      acc(b, L) { b.add(box(3.4, 4.4, 3.4, L('sa7', 0xe8923a), 0, 53, -5), box(3.4, 4.4, 3.4, L('sa7', 0xe8923a), 0, 53, 5), box(14, 3, 3, L('sa7', 0xe8923a), -12, 16, 0), box(3, 3, 3, L('sa7w', 0xf6e0c0), -19, 16, 0)); } }
  ];
  const faceCache = [];
  function faceCanvas(id) { if (!faceCache[id]) { const c = document.createElement('canvas'); c.width = c.height = 16; SKINS[id].face(c.getContext('2d')); faceCache[id] = c; } return faceCache[id]; }
  function drawSkinPreview(canvas, id, teamCol) {
    const sk = SKINS[id] || SKINS[0], g = canvas.getContext('2d'); canvas.width = 64; canvas.height = 80; g.imageSmoothingEnabled = false; g.clearRect(0, 0, 64, 80);
    F(g, 22, 64, 8, 16, sk.legs || '#22305a'); F(g, 34, 64, 8, 16, sk.legs || '#22305a');
    F(g, 18, 46, 28, 20, teamCol || '#2f6bd6'); F(g, 10, 48, 8, 14, sk.tone); F(g, 46, 48, 8, 14, sk.tone);
    g.drawImage(faceCanvas(SKINS.indexOf(sk)), 16, 14, 32, 32); sk.prev(g);
  }

  /* ---------- modelli ---------- */
  const SKCOL = id => new THREE.Color(SKINS[id].tone);
  const faceTexCache = [];
  function faceTex(id) { if (!faceTexCache[id]) { const t = new THREE.CanvasTexture(faceCanvas(id)); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; faceTexCache[id] = t; } return faceTexCache[id]; }
  function makePlayer(teamCol, skinId) {
    skinId = (skinId | 0) >= 0 && (skinId | 0) < SKINS.length ? (skinId | 0) : 0;
    const sk = SKINS[skinId], g = new THREE.Group();
    const L = (k, c) => lam(k, { color: c });
    const mats = {
      body: new THREE.MeshLambertMaterial({ color: teamCol, map: T.wool }),
      skin: new THREE.MeshLambertMaterial({ color: sk.tone, map: T.skin }),
      legs: new THREE.MeshLambertMaterial({ color: sk.legs || col(teamCol).clone().multiplyScalar(.55), map: sk.legs ? T.skin : T.wool })
    };
    const side = new THREE.MeshLambertMaterial({ color: sk.side, map: T.skin });
    const headMats = [new THREE.MeshLambertMaterial({ map: faceTex(skinId) }), side, side, mats.skin, side, side];
    const bootM = L('boot', 0x23232b);
    const mkLeg = z => { const lg = new THREE.Group(); lg.position.set(0, 13, z); lg.add(box(8, 11, 8, mats.legs, 0, -5.5, 0), box(10, 3, 9, bootM, 1, -11.5, 0)); return lg; };
    const legL = mkLeg(-5), legR = mkLeg(5);
    const torso = box(10, 22, 20, mats.body, 0, 24, 0);
    const belt = box(10.4, 2, 20.4, L('belt', 0x3b2a1a), 0, 14.5, 0);
    const head = new THREE.Mesh(BOXG, headMats); head.scale.set(15, 15, 15); head.position.set(1, 43, 0);
    const armL = new THREE.Group(); armL.position.set(1, 31, -13.5);
    armL.add(box(7, 14, 7, mats.skin, 0, -6, 0), box(7.6, 6, 7.6, mats.body, 0, -1.5, 0));
    const arm = new THREE.Group(); arm.position.set(4, 27, 13);
    arm.add(box(15, 7, 7, mats.skin, 6, 0, 0), box(7.6, 7.6, 7.6, mats.body, 1, 0, 0));
    const hold = new THREE.Group(); hold.position.set(13, 0, 0); arm.add(hold);
    const helmet = new THREE.Group(), chest = new THREE.Group(); // riempiti da applyArmor (livello + skin)
    helmet.visible = chest.visible = false;
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(15, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .32, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = .6;
    const shield = new THREE.Mesh(new THREE.SphereGeometry(26, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .22, depthWrite: false }));
    shield.position.y = 26; shield.visible = false;
    const body = new THREE.Group(); body.add(legL, legR, torso, belt, head, armL, arm, helmet, chest);
    sk.acc(body, L);
    g.add(shadow, body, shield);
    return { g, body, head, torso, armL, mats, headMats, side, legL, legR, arm, hold, helmet, chest, shield, wep: '', armor: -1, ask: -1, lx: null, ly: null, ph: 0, skin: skinId };
  }
  function makeZombie() {
    const g = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color: 0xffffff, map: T.zomb }), shirt = new THREE.MeshLambertMaterial({ color: 0x2f6aa8, map: T.wool }), pants = new THREE.MeshLambertMaterial({ color: 0x3a3a8a, map: T.wool });
    const body = new THREE.Group();
    body.add(box(8, 13, 8, pants, 0, 6.5, -5), box(8, 13, 8, pants, 0, 6.5, 5), box(10, 20, 20, shirt, 0, 23, 0), box(15, 15, 15, skin, 1, 41, 0),
      box(18, 6, 6, skin, 9, 28, -11), box(18, 6, 6, skin, 9, 28, 11), box(1, 3, 3, lam('zeye', { color: 0x111111 }), 8.6, 42, -3.6), box(1, 3, 3, lam('zeye', { color: 0x111111 }), 8.6, 42, 3.6));
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(13, 14), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = .6;
    g.add(shadow, body);
    return { g, body, skin, shirt };
  }

  /* ---------- creazione ---------- */
  function create(canvas) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); }
    catch (e) { return null; }
    if (!renderer.getContext()) return null;
    renderer.setClearColor(0x0a1630, 1);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    try { makeEnv(renderer); } catch (e) { envTex = null; }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 1, 9000);
    const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(42, 1, .5, 400); vmScene.add(new THREE.HemisphereLight(0xeaf3ff, 0x8a7a68, 2.1)); { const dl = new THREE.DirectionalLight(0xfff2d8, 1.4); dl.position.set(-30, 60, 40); vmScene.add(dl); }
    const vm = new THREE.Group(); vmScene.add(vm); const vmHold = new THREE.Group(); vm.add(vmHold); let vmWep = '';
    const vmSk = new THREE.MeshLambertMaterial({ color: 0xffffff, map: T.skin }); let vmSkin = -1;
    { const arm = box(6, 6, 26, vmSk, 9, -14, -6); arm.renderOrder = 999; arm.rotation.x = .25; vm.add(arm); }

    // cielo
    const sky = document.createElement('canvas'); sky.width = 2; sky.height = 256;
    { const g = sky.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#06102a'); gr.addColorStop(.55, '#1c4a80'); gr.addColorStop(1, '#4f86b8'); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); }
    const skyT = new THREE.CanvasTexture(sky); skyT.colorSpace = THREE.SRGBColorSpace; scene.background = skyT;

    scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x8a7a68, 1.9));
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.1); sun.position.set(-420, 800, 360); scene.add(sun, sun.target);
    { const sc = sun.shadow.camera; sc.left = sc.bottom = -300; sc.right = sc.top = 300; sc.near = 200; sc.far = 1600; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = 1.2; sun.shadow.radius = 3; }
    const SUNOFF = new THREE.Vector3(-420, 800, 360);
    const lavaLight = new THREE.PointLight(0xff6a1a, 0, 700, 1.5); lavaLight.position.set(1200, 70, 1200); scene.add(lavaLight);

    // stelle e nuvole sotto le isole
    { const n = 700, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = -1500 + rnd() * 5400; pos[i * 3 + 1] = -900 - rnd() * 300; pos[i * 3 + 2] = -1500 + rnd() * 5400; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 5, sizeAttenuation: false, transparent: true, opacity: .8, depthWrite: false }))); }
    const clouds = [];
    for (let i = 0; i < 26; i++) {
      const c = new THREE.Group(), n = 3 + (rnd() * 4 | 0), cm = new THREE.MeshLambertMaterial({ color: 0xffffff, map: T.cloud, transparent: true, opacity: .9 });
      for (let j = 0; j < n; j++) c.add(box(70 + rnd() * 90, 26, 50 + rnd() * 50, cm, j * 60 - n * 30, rnd() * 14, rnd() * 50 - 25));
      c.position.set(-800 + rnd() * 4000, -260 - rnd() * 360, -800 + rnd() * 4000); c.userData.s = 6 + rnd() * 12; scene.add(c); clouds.push(c);
    }

    scene.add(camera);
    const world = new THREE.Group(); scene.add(world);
    const built = { static: false };
    const dyn = {
      ents: new Map(), mobs: [], pk: [], bul: [], tnt: [], bridges: [], blocks: new Map(), rings: [], cores: [], lucky: [], bombs: [], cars: new Map(), dying: []
    };
    function makeCar(name) {
      const g = new THREE.Group(), L = c => new THREE.MeshLambertMaterial(c), P = c => { const m = new THREE.MeshStandardMaterial(Object.assign({ metalness: .65, roughness: .3, envMapIntensity: .9 }, c)); if (envTex) m.envMap = envTex; pbrMats.push(m); return m; }, B = (w, h, d, m, x, y, z) => box(w, h, d, m, x, y, z);
      const base = { base: 0xd8dde3, strisce: 0xc0342a, fiamme: 0x1c1c22, neon: 0x10141c, oro: 0xffc83a, arcobaleno: 0xff4d4d }[name] || 0xd8dde3;
      const bm = P({ color: base }); if (name === 'oro') { bm.emissive = new THREE.Color(0x5a4200); bm.emissiveIntensity = .6; }
      g.add(B(50, 9, 27, bm, 0, 9, 0), B(40, 3, 23, bm, 0, 15, 0)); g.add(B(22, 9, 22, L({ color: 0x1a3550 }), -4, 19, 0), B(20, 2, 20, bm, -4, 24.5, 0));
      g.add(B(2, 4, 6, new THREE.MeshBasicMaterial({ color: 0xfff3b0 }), 25.2, 11, -8), B(2, 4, 6, new THREE.MeshBasicMaterial({ color: 0xfff3b0 }), 25.2, 11, 8), B(2, 4, 6, new THREE.MeshBasicMaterial({ color: 0xff2030 }), -25.2, 11, -8), B(2, 4, 6, new THREE.MeshBasicMaterial({ color: 0xff2030 }), -25.2, 11, 8));
      const wm = P({ color: 0x151515, metalness: .1, roughness: .9 }); const wheels = [];
      for (const [x, z] of [[15, 14], [15, -14], [-15, 14], [-15, -14]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 5, 12), wm); w.rotation.x = Math.PI / 2; w.position.set(x, 6.5, z); g.add(w); wheels.push(w); }
      if (name === 'strisce') { const wm2 = new THREE.MeshBasicMaterial({ color: 0xffffff }); g.add(B(50, .6, 4, wm2, 0, 14.1, -5), B(50, .6, 4, wm2, 0, 14.1, 5)); }
      if (name === 'fiamme') { const fm = new THREE.MeshBasicMaterial({ color: 0xff7a1a }), fm2 = new THREE.MeshBasicMaterial({ color: 0xffd23a }); for (const sd of [-1, 1]) { g.add(B(18, 4, .6, fm, 14, 9, 13.8 * sd), B(10, 2.4, .6, fm2, 17, 9, 14 * sd), B(5, 1.4, .6, fm2, 20, 9, 14.2 * sd)); } }
      if (name === 'neon') { const nm = new THREE.MeshBasicMaterial({ color: 0x00f0ff }); g.add(B(52, 1, 29, nm, 0, 2.6, 0)); g.add(B(.8, 1, 27, nm, 25.4, 13.5, 0)); }
      return { g, bm, wheels };
    }
    /* puntatore laser: raggio + punto, per te (in mira) e per gli altri giocatori */
    const lasers = [];
    function laserAt(i) {
      let l = lasers[i]; if (l) return l;
      const beam = new THREE.Mesh(BOXG, new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending }));
      const dot = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a, depthWrite: false }));
      beam.frustumCulled = dot.frustumCulled = false; scene.add(beam, dot); return (lasers[i] = { beam, dot });
    }
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color();
    function updateLasers(S, first, me, t) {
      let n = 0; const L = S.LASERS || [];
      for (const e of S.ents || []) {
        if (!e.aimOn || !e.alive) continue;
        const lk = L[e.lsk | 0]; if (lk === null || lk === undefined) continue;
        const a = e.ang, ca = Math.cos(a), sa = Math.sin(a), mine = e === me && first, p = mine ? (S.pitch || 0) : (e.pitch || 0), cp = Math.cos(p), sp = Math.sin(p);
        if (mine) { const c = camera.position; _a.set(c.x - sa * 7 + ca * 10, c.y - 7, c.z + ca * 7 + sa * 10); }
        else _a.set(e.x + ca * 16, (e.z || 0) + 34, e.y + sa * 16);
        const dist = p < -.02 ? Math.min(650, 40 / -sp) : 650;
        _b.set(_a.x + ca * cp * dist, _a.y + sp * dist, _a.z + sa * cp * dist);
        const l = laserAt(n++); l.beam.visible = l.dot.visible = true;
        l.beam.position.copy(_a).lerp(_b, .5); l.beam.scale.set(.7, .7, _a.distanceTo(_b)); l.beam.lookAt(_b); l.dot.position.copy(_b);
        if (lk < 0) _c.setHSL((t * .6) % 1, 1, .55); else _c.setHex(lk);
        l.beam.material.color.copy(_c); l.dot.material.color.copy(_c);
      }
      for (let i = n; i < lasers.length; i++) lasers[i].beam.visible = lasers[i].dot.visible = false;
    }
    let size = { w: 300, h: 300 };
    const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -14);
    let zoom = 1, shakeT = 0;

    /* partiche istanziate */
    const PMAX = 360;
    const pm = new THREE.InstancedMesh(BOXG, new THREE.MeshBasicMaterial({ color: 0xffffff }), PMAX);
    pm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pm.count = 0; pm.frustumCulled = false; scene.add(pm);
    pm.setColorAt(0, new THREE.Color(1, 1, 1));
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

    /* ----- parte statica: isole, vulcano, edifici ----- */
    const THEMES = { lava: { top: 0xffffff, side: 0xffffff }, ice: { top: 0xcfe9ff, side: 0xb8d4ea }, desert: { top: 0xf0d9a0, side: 0xd9b36b }, forest: { top: 0x7fbf6a, side: 0xa38a6a } };
    let staticObjs = [];
    function resetStatic() { staticObjs.forEach(o => world.remove(o)); staticObjs = []; built.static = false; }
    function buildStatic(S) {
      built.static = true; built.sig = (S.theme || 'lava') + S.NODES.map(n => n.r).join();
      const th = THEMES[S.theme] || THEMES.lava, _add = world.add.bind(world); world.add = function (o) { staticObjs.push(o); return _add(o); };
      try { buildStatic2(S, th); } finally { world.add = _add; }
      for (const o of staticObjs) o.traverse(m => { if (m.isMesh && !m.material.transparent) m.receiveShadow = true; });
    }
    function buildStatic2(S, th) {
      const N = S.NODES, C = S.C;
      N.forEach((n, i) => {
        const g = new THREE.Group(); g.position.set(n.x, 0, n.y);
        const tile = 24, circ = TAU * n.r;
        const side = T.dirt.clone(); side.needsUpdate = true; side.repeat.set(circ / tile, 1);
        const top = T.grass.clone(); top.needsUpdate = true; top.repeat.set(n.r * 2 / tile, n.r * 2 / tile);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(n.r, n.r, 16, 56), [
          new THREE.MeshLambertMaterial({ map: side, color: th.side }), new THREE.MeshLambertMaterial({ map: top, color: th.top }), new THREE.MeshLambertMaterial({ color: 0x4a3a2a })]);
        cyl.position.y = -8; g.add(cyl);
        // roccia sotto
        const rg = new THREE.CylinderGeometry(n.r * .97, n.r * .16, n.r * 1.0, 20, 4, true), pa = rg.attributes.position;
        for (let k = 0; k < pa.count; k++) { const y = pa.getY(k); if (y > n.r * .49) continue; pa.setX(k, pa.getX(k) * (1 + (rnd() - .5) * .22)); pa.setZ(k, pa.getZ(k) * (1 + (rnd() - .5) * .22)); pa.setY(k, y + (rnd() - .5) * 14); }
        rg.computeVertexNormals();
        const rock = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ color: 0x6d5846, flatShading: true, map: T.rock }));
        rock.position.y = -16 - n.r * .5; g.add(rock);
        if (i > 0) { // anello nel colore della squadra
          const ring = new THREE.Mesh(new THREE.RingGeometry(n.r - 16, n.r - 5, 56), new THREE.MeshBasicMaterial({ color: S.TEAMS[i - 1].col, transparent: true, opacity: .8 }));
          ring.rotation.x = -Math.PI / 2; ring.position.y = .5; g.add(ring);
        }
        // alberi sul lato lontano dal centro
        const away = Math.atan2(n.y - C, n.x - C);
        const ntr = i === 0 ? 9 : 5;
        for (let k = 0; k < ntr; k++) {
          const a = i === 0 ? rnd() * TAU : away + (rnd() - .5) * 1.0, r = n.r * (i === 0 ? .72 + rnd() * .2 : .78 + rnd() * .1);
          if (i === 0 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0) continue;
          const tr = new THREE.Group(), h = 26 + rnd() * 18;
          tr.add(box(8, h, 8, new THREE.MeshLambertMaterial({ map: T.wood }), 0, h / 2, 0), box(30, 20, 30, new THREE.MeshLambertMaterial({ map: T.leaf }), 0, h + 8, 0), box(18, 14, 18, new THREE.MeshLambertMaterial({ map: T.leaf }), 0, h + 22, 0));
          tr.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.add(tr);
        }
        world.add(g);
      });
      // vulcano
      const v = new THREE.Group(); v.position.set(C, 0, C);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(40, 74, 44, 14), new THREE.MeshLambertMaterial({ map: T.rock, flatShading: true, color: 0xcdb8ae }));
      cone.position.y = 22; v.add(cone);
      const crater = new THREE.Mesh(new THREE.CircleGeometry(36, 20), new THREE.MeshBasicMaterial({ map: T.lava }));
      crater.rotation.x = -Math.PI / 2; crater.position.y = 44.4; v.add(crater);
      world.add(v); dyn.crater = crater;
      const lt = T.lava.clone(); lt.needsUpdate = true;
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ map: lt, transparent: true, opacity: .95 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(C, 1.8, C); pool.visible = false; world.add(pool); dyn.pool = pool;
      // spawner minerali
      dyn.spawners = S.spawners.map(s => {
        const g = new THREE.Group(); g.position.set(s.x, 0, s.y);
        g.add(box(40, 16, 40, new THREE.MeshLambertMaterial({ map: T.stone }), 0, 8, 0));
        const gem = box(16, 16, 16, new THREE.MeshLambertMaterial({ color: S.PKCOL[s.type], emissive: S.PKCOL[s.type], emissiveIntensity: .45 }), 0, 30, 0);
        g.add(gem); world.add(g); return { g, gem };
      });
      dyn.mobsp = S.mobsp.map(s => {
        const g = new THREE.Group(); g.position.set(s.x, 0, s.y);
        g.add(box(40, 12, 40, new THREE.MeshLambertMaterial({ map: T.rock }), 0, 6, 0));
        const cage = new THREE.Mesh(BOXG, new THREE.MeshBasicMaterial({ color: 0x7bd35b, wireframe: true })); cage.scale.set(40, 34, 40); cage.position.y = 29; g.add(cage);
        const head = box(14, 14, 14, new THREE.MeshLambertMaterial({ map: T.zomb }), 0, 30, 0); g.add(head);
        world.add(g); return { g, head };
      });
      // negozi (edifici sulle isole delle squadre)
      S.shops.forEach(sh => {
        const g = new THREE.Group(); g.position.set(sh.x, 0, sh.y); g.rotation.y = -sh.face;
        const tcol = S.TEAMS[sh.team].col, items = sh.kind === 'items';
        if (sh.kind === 'furn') {
          g.add(box(52, 5, 52, new THREE.MeshLambertMaterial({ map: T.stone }), 0, 2.5, 0));
          g.add(box(44, 34, 40, new THREE.MeshLambertMaterial({ map: T.stone, color: 0x9a9a9a }), 0, 22, 0));
          g.add(box(14, 30, 14, new THREE.MeshLambertMaterial({ map: T.stone, color: 0x6e6e6e }), -10, 55, 0));
          const mouth = box(2, 16, 22, new THREE.MeshBasicMaterial({ color: 0xff7a1a }), 22.2, 16, 0); g.add(mouth);
          g.add(box(2, 6, 26, lam('fdark', { color: 0x1a1a1a }), 22.4, 30, 0));
          const fl = new THREE.PointLight(0xff7a2a, 1.4, 160, 1.6); fl.position.set(30, 16, 0); g.add(fl);
          const smoke = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 260, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide })); smoke.position.y = 180; g.add(smoke);
          world.add(g); return;
        }
        g.add(box(52, 5, 52, new THREE.MeshLambertMaterial({ map: T.stone }), 0, 2.5, 0));
        g.add(box(46, 28, 46, new THREE.MeshLambertMaterial({ map: items ? T.planks : T.stone, color: items ? 0xffffff : 0xb9a8e8 }), 0, 19, 0));
        const roof = new THREE.Mesh(new THREE.ConeGeometry(40, 24, 4), new THREE.MeshLambertMaterial({ color: items ? tcol : 0x7a3fd0, map: T.wool }));
        roof.rotation.y = Math.PI / 4; roof.position.y = 45; g.add(roof);
        g.add(box(2, 20, 12, lam('door', { color: 0x2a1a0c }), 23.5, 15, 0));
        g.add(box(6, 4, 30, new THREE.MeshLambertMaterial({ color: tcol, map: T.wool }), 27, 31, 0)); // tenda
        if (items) { g.add(box(10, 10, 12, new THREE.MeshLambertMaterial({ map: T.planks, color: 0xd9a21a }), 28, 5, -14)); g.add(box(10, 10, 12, new THREE.MeshLambertMaterial({ map: T.planks, color: 0xd9a21a }), 28, 5, 14)); }
        else { const o = box(9, 9, 9, new THREE.MeshLambertMaterial({ color: 0x6a3fb0, emissive: 0x4a1f90, emissiveIntensity: .8 }), 29, 14, 0); o.rotation.set(.6, .6, 0); g.add(o); }
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 300, 8, 1, true), new THREE.MeshBasicMaterial({ color: items ? 0xffc23a : 0xb07aff, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }));
        beam.position.y = 190; beam.rotation.y = 0; g.add(beam);
        world.add(g);
      });
      // nuclei
      dyn.cores = S.teams.map(t => {
        const g = new THREE.Group(); g.position.set(t.core.x, 0, t.core.y);
        g.add(box(36, 10, 36, new THREE.MeshLambertMaterial({ map: T.stone }), 0, 5, 0));
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(20), new THREE.MeshLambertMaterial({ color: t.col, emissive: t.col, emissiveIntensity: .55, flatShading: true }));
        gem.scale.y = 1.5; gem.position.y = 44; g.add(gem);
        const rub = new THREE.Group(); [[-8, 4], [9, -6], [2, 10]].forEach(r => rub.add(box(9, 6, 9, new THREE.MeshLambertMaterial({ map: T.stone, color: 0x777777 }), r[0], 10, r[1]))); rub.visible = false; g.add(rub);
        const stands = [0, 1, 2, 3].map(k => {
          const a = k * Math.PI / 2 + Math.PI / 4, sg = new THREE.Group(); sg.position.set(Math.cos(a) * 64, 0, Math.sin(a) * 64);
          sg.add(box(12, 22, 12, new THREE.MeshLambertMaterial({ map: T.stone, color: 0xb8b8c8 }), 0, 11, 0), box(18, 4, 18, new THREE.MeshLambertMaterial({ map: T.obs }), 0, 24, 0));
          const crys = new THREE.Mesh(new THREE.OctahedronGeometry(6), new THREE.MeshBasicMaterial({ color: 0xfff0a0 })); crys.position.y = 34; sg.add(crys);
          const ing = box(9, 4, 5, new THREE.MeshLambertMaterial({ color: 0xb06cff, emissive: 0x7a2cff, emissiveIntensity: 1 }), 0, 28, 0); ing.visible = false; sg.add(ing);
          const light = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 140, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide })); light.position.y = 90; sg.add(light);
          sg.visible = false; g.add(sg); return { sg, crys, ing, light };
        });
        world.add(g); return { g, gem, rub, stands };
      });
    }

    /* ----- pool helper ----- */
    function pooled(arr, i, make) { let o = arr[i]; if (!o) { o = make(); arr[i] = o; world.add(o.g || o); } return o; }
    function hideFrom(arr, n) { for (let i = n; i < arr.length; i++) { const o = arr[i]; (o.g || o).visible = false; } }

    const PKC = { iron: 0xd8dde3, gold: 0xffd24d, diamond: 0x4de8e0 };

    function blockMesh(b, S) {
      const key = b.type + (b.type === 'lana' ? b.team : '') + (b.floor ? 'f' : '');
      let m = dyn.blocks.get('m' + key);
      if (!m) {
        const mat = b.type === 'lana' ? new THREE.MeshLambertMaterial({ color: S.TEAMS[b.team].col, map: T.wool }) : b.type === 'legno' ? new THREE.MeshLambertMaterial({ map: T.planks }) : new THREE.MeshLambertMaterial({ map: T.obs });
        m = { mat }; dyn.blocks.set('m' + key, m);
      }
      return m.mat;
    }

    /* ----- disegno ----- */
    function render(S, dt) {
      if (!built.static || built.sig !== (S.theme || 'lava') + S.NODES.map(n => n.r).join()) { if (built.static) resetStatic(); buildStatic(S); }
      const t = S.time, volc = S.volc, C = S.C, CELL = S.CELL;
      for (const c of clouds) { c.position.x += c.userData.s * dt; if (c.position.x > 3300) c.position.x = -1000; }

      // camera
      const me = S.human, first = S.fps && me && me.alive;
      const tf = first ? (S.fov || 76) * (1 - .4 * (S.aim || 0)) : 42; if (camera.fov !== tf) { camera.fov = tf; camera.updateProjectionMatrix(); }
      vm.visible = !!first && !me.drv;
      const asp = size.w / size.h, tilt = 58 * Math.PI / 180;
      const vfov = camera.fov * Math.PI / 180;
      const visH = 640 / zoom * (asp < 1 ? Math.min(1.9, Math.pow(1 / asp, .72)) : 1);
      const dist = visH / (2 * Math.tan(vfov / 2));
      shakeT = volc.state === 'calm' ? 0 : volc.state === 'warn' ? 1.6 : 4;
      const sx = (Math.random() - .5) * shakeT, sz = (Math.random() - .5) * shakeT;
      if (first) {
        const a = me.ang, p = S.pitch || 0, cp = Math.cos(p);
        const px = me.x + sx * .3, py = 46 + (me.zv || 0) + (S.jy || 0) - (me.fall || 0) * 240, pz = me.y + sz * .3;
        camera.position.set(px, py, pz);
        camera.lookAt(px + Math.cos(a) * cp * 100, py + Math.sin(p) * 100, pz + Math.sin(a) * cp * 100);
        const hk = S.held || ('w:' + me.wep);
        if (vmSkin !== (me.skin | 0)) { vmSkin = me.skin | 0; vmSk.color.set(SKINS[vmSkin % SKINS.length].tone); }
        if (vmWep !== hk + '|' + (me.wskin | 0)) { while (vmHold.children.length) vmHold.remove(vmHold.children[0]); const w = skinWeapon(heldMesh(hk, S), (S.WEP_SKINS || [])[me.wskin | 0]); w.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); } }); vmHold.add(w); vmWep = hk + '|' + (me.wskin | 0); }
        const wd = (hk.indexOf('w:') === 0) ? S.WEP[hk.slice(2)] : null, sw = me.cd > 0 ? Math.min(1, me.cd * 4) : 0;
        const ad = wd && !wd.melee ? (S.aim || 0) : 0; // mira: l'arma si centra
        vmHold.scale.setScalar(.55); vmHold.position.set(7 - 6.4 * ad, -8 + 2.8 * ad, -14 - ad + sw * (wd && wd.melee ? 4 : 2));
        vmHold.rotation.set(wd && wd.melee ? -sw * .9 : 0, Math.PI / 2 + .1 * (1 - ad), 0);
      } else {
        const zc = (me && me.zv) || 0;
        camera.position.set(S.cam.x + sx, 10 + zc + Math.sin(tilt) * dist, S.cam.y + Math.cos(tilt) * dist + sz);
        camera.lookAt(S.cam.x + sx, 10 + zc, S.cam.y + sz);
      }
      camera.updateMatrixWorld();
      { const on = !!S.shadows; if (sun.castShadow !== on) sun.castShadow = on; if (on && me) { sun.target.position.set(me.x, (me.z || 0), me.y); sun.position.copy(sun.target.position).add(SUNOFF); sun.target.updateMatrixWorld(); } }
      updateLasers(S, first, me, t);

      // vulcano e lava
      const erupt = volc.state !== 'calm';
      dyn.crater.material.color.setScalar(erupt ? 1.4 : .75);
      lavaLight.intensity = erupt ? 6 : 1.2; lavaLight.position.set(C, 80, C);
      dyn.crater.material.map.offset.set((t * .05) % 1, (t * .03) % 1);
      if (volc.R > 2) { dyn.pool.visible = true; dyn.pool.scale.set(volc.R, volc.R, 1); dyn.pool.material.map.offset.set((t * .08) % 1, (t * .06) % 1); } else dyn.pool.visible = false;
      // bombe di lava
      if (volc.state === 'erupt' || volc.state === 'warn') {
        const n = volc.state === 'erupt' ? 2 : 1;
        for (let k = 0; k < n; k++) if (dyn.bombs.length < 40 && Math.random() < .6) {
          const a = Math.random() * TAU, sp = 40 + Math.random() * 160;
          const m = box(7, 7, 7, new THREE.MeshBasicMaterial({ color: Math.random() < .5 ? 0xff7a14 : 0xffd24d }), C, 46, C); m.userData = { vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 220 + Math.random() * 200, l: 2.2 }; world.add(m); dyn.bombs.push(m);
        }
      }
      for (let i = dyn.bombs.length - 1; i >= 0; i--) {
        const m = dyn.bombs[i], u = m.userData; u.l -= dt; u.vy -= 520 * dt; m.position.x += u.vx * dt; m.position.z += u.vz * dt; m.position.y += u.vy * dt; m.rotation.x += dt * 5;
        if (u.l <= 0 || m.position.y < 2) { world.remove(m); dyn.bombs.splice(i, 1); }
      }
      dyn.spawners.forEach(o => { o.gem.rotation.y = t * 1.5; o.gem.position.y = 30 + Math.sin(t * 2) * 2; });
      dyn.mobsp.forEach(o => { o.head.rotation.y = -t; });
      S.teams.forEach((tm, i) => {
        const o = dyn.cores[i], alive = tm.core.alive;
        o.gem.visible = alive; o.rub.visible = !alive;
        o.stands.forEach((st, k) => {
          st.sg.visible = !!tm.standsOn; if (!tm.standsOn) return;
          const full = !!((tm.fmask | 0) & (1 << k)); st.ing.visible = full; st.crys.visible = !full;
          st.crys.rotation.y = t * 2 + k; st.crys.position.y = 34 + Math.sin(t * 3 + k) * 2.5; st.light.material.opacity = full ? .12 : .3 + Math.sin(t * 4 + k) * .12;
        });
        if (alive) { o.gem.rotation.y = t * 1.2 + i; o.gem.position.y = 44 + Math.sin(t * 2.4 + i) * 3; }
      });

      // ponti
      let n = 0;
      for (const b of S.bridges) {
        const sig = [b.ax | 0, b.ay | 0, b.bx | 0, b.by | 0, b.w | 0].join();
        let o = dyn.bridges[n];
        if (!o || o.sig !== sig) {
          if (o) { world.remove(o.g); o.g.geometry.dispose(); }
          const L = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
          const geo = new THREE.BoxGeometry(L, 6, b.w), uv = geo.attributes.uv;
          for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * L / 28, uv.getY(k) * b.w / 28);
          const m = new THREE.Mesh(geo, lam(b.built ? 'brb' : 'bra', { map: T.planks, color: b.built ? 0xffffff : 0xe0b888 }));
          m.position.set((b.ax + b.bx) / 2, -1.8, (b.ay + b.by) / 2); m.rotation.y = -Math.atan2(b.by - b.ay, b.bx - b.ax);
          world.add(m); o = dyn.bridges[n] = { g: m, sig };
        }
        o.g.visible = true; n++;
      }
      for (let i = n; i < dyn.bridges.length; i++) dyn.bridges[i].g.visible = false;

      // blocchi piazzati (colonne impilabili)
      const seen = new Set();
      for (const b of S.blocks.values()) {
        const k = b.gx + ',' + b.gy; seen.add(k);
        const ups = b.up || [], sig = b.type + (b.floor ? 'f' : '') + b.team + (b.h || 0) + '|' + ups.map(u => u.type).join();
        let m = dyn.blocks.get(k);
        if (!m || m.sig !== sig) {
          if (m) m.meshes.forEach(x => world.remove(x));
          const meshes = [], cx = b.gx * CELL + CELL / 2, cz = b.gy * CELL + CELL / 2;
          const lvl = [b].concat(ups);
          lvl.forEach((lv, i) => {
            const h = b.floor ? 5 : CELL, y = b.floor ? 1 + (b.h || 0) : h / 2 + i * CELL;
            const mesh = box(CELL - .4, h, CELL - .4, blockMesh({ type: lv.type, floor: b.floor, team: lv.team != null ? lv.team : b.team }, S), cx, y, cz);
            world.add(mesh); meshes.push(mesh);
          });
          m = { meshes, sig }; dyn.blocks.set(k, m);
        }
      }
      for (const [k, m] of Array.from(dyn.blocks)) if (k[0] !== 'm' && !seen.has(k)) { m.meshes.forEach(x => world.remove(x)); dyn.blocks.delete(k); }

      // lucky block
      n = 0;
      for (const L of S.lucky) if (L.alive) {
        const o = pooled(dyn.lucky, n++, () => ({ g: box(30, 30, 30, new THREE.MeshLambertMaterial({ map: T.lucky, emissive: 0x6a5000, emissiveIntensity: .35 })) }));
        o.g.visible = true; o.g.position.set(L.x, 20 + Math.sin(t * 2 + L.x) * 3, L.y); o.g.rotation.y = t * .8;
      }
      hideFrom(dyn.lucky, n);

      // raccolta
      n = 0;
      for (const p of S.pk) {
        const isW = p.type === 'weapon', sig = isW ? 'w' + p.key : p.type;
        let o = dyn.pk[n];
        if (!o || o.sig !== sig) {
          if (o) world.remove(o.g);
          const g = isW ? emojiSprite(S.WEP[p.key].icon, 34) : box(11, 11, 11, new THREE.MeshLambertMaterial({ color: PKC[p.type] || 0xffffff, emissive: PKC[p.type] || 0xffffff, emissiveIntensity: .35 }));
          world.add(g); o = dyn.pk[n] = { g, sig };
        }
        o.g.visible = true; o.g.position.set(p.x, 14 + Math.sin(t * 4 + p.x) * 2.5, p.y); if (!isW) o.g.rotation.y = t * 2 + p.y;
        n++;
      }
      hideFrom(dyn.pk, n);

      // TNT
      n = 0;
      for (const q of S.tnts) {
        const o = pooled(dyn.tnt, n++, () => ({ g: box(20, 20, 20, new THREE.MeshLambertMaterial({ color: 0xd33a2c, emissive: 0x300000 })) }));
        const f = Math.floor(q.t * 4) % 2; o.g.visible = true; o.g.position.set(q.x, 10, q.y);
        o.g.material.emissive.setHex(f ? 0xffffff : 0x300000); o.g.scale.setScalar(20 * (1 + (f ? .12 : 0)));
        o.g.scale.set(20 * (1 + f * .12), 20 * (1 + f * .12), 20 * (1 + f * .12));
      }
      hideFrom(dyn.tnt, n);

      // zombie
      n = 0;
      for (const m of S.mobs) {
        const o = pooled(dyn.mobs, n++, makeZombie);
        o.g.visible = true; o.g.position.set(m.x, 0, m.y); o.g.rotation.y = -(m.a != null ? m.a : Math.atan2(m.vy || 0, m.vx || 1));
        o.skin.emissive.setHex(m.hitT > 0 ? 0xffffff : 0); o.body.position.y = Math.abs(Math.sin(t * 8 + m.x)) * 1.5;
      }
      hideFrom(dyn.mobs, n);

      // giocatori
      const used = new Set();
      for (const e of S.ents) {
        if (!e.alive) continue;
        if (e.invisT > 0 && e.team !== me.team) continue;
        if (e.drv) continue;
        used.add(e.id);
        let o = dyn.ents.get(e.id);
        if (o && o.skin !== ((e.skin | 0) % SKINS.length)) { world.remove(o.g); dyn.ents.delete(e.id); o = null; }
        if (!o) { o = makePlayer(S.TEAMS[e.team].col, (e.skin | 0) % SKINS.length); o.g.traverse(m => { if (m.isMesh && m.material.type !== 'MeshBasicMaterial') m.castShadow = true; }); world.add(o.g); dyn.ents.set(e.id, o); }
        const mv = o.lx == null ? 0 : Math.hypot(e.x - o.lx, e.y - o.ly); o.lx = e.x; o.ly = e.y;
        if (mv > .3) o.ph += Math.min(mv, 8) * .22;
        const sw = mv > .3 ? Math.sin(o.ph) * .8 : 0;
        const run = Math.min(1, mv / 3.2);
        o.legL.rotation.z = sw * (.6 + run * .4); o.legR.rotation.z = -sw * (.6 + run * .4);
        o.armL.rotation.z = -sw * .9 + .05;
        o.body.position.y = mv > .3 ? Math.abs(Math.sin(o.ph)) * 1.8 : Math.sin(t * 2 + e.id) * .35;
        o.body.rotation.z = (mv > .3 ? -.05 - run * .07 : 0) + (e.hitT > 0 ? .28 * Math.min(1, e.hitT / .15) : 0);
        o.head.rotation.z = Math.max(-.6, Math.min(.6, (e.pitch || 0) * .7)) - (e.hitT > 0 ? .2 : 0);
        o.torso.scale.y = 1 + Math.sin(t * 2.2 + e.id) * .012;
        o.g.visible = true;
        o.g.position.set(e.x, (e.zv || 0) - (e.fall || 0) * 240 + (e === me ? (S.jy || 0) : 0), e.y);
        o.g.rotation.y = -e.ang; o.g.rotation.z = (e.fall || 0) * 2.5;
        if (o.wep !== e.wep + '|' + (e.wskin | 0)) { while (o.hold.children.length) o.hold.remove(o.hold.children[0]); o.hold.add(skinWeapon(weaponMesh(e.wep), (S.WEP_SKINS || [])[e.wskin | 0])); o.wep = e.wep + '|' + (e.wskin | 0); }
        const swing = e.cd > 0 ? Math.min(1, e.cd * 5) : 0;
        o.arm.rotation.z = (WEPMELEE(S, e.wep) ? -swing * 1.5 + .1 : swing * .22 + sw * .08) + (e.pitch || 0) * (WEPMELEE(S, e.wep) ? 0 : .7); o.arm.rotation.y = WEPMELEE(S, e.wep) ? -swing * .5 : 0;
        if ((e.armor || 0) !== o.armor || (e.ask | 0) !== o.ask) applyArmor(o, e.armor || 0, e.ask | 0, S);
        const flash = e.hitT > 0 ? 0xffffff : (e.slowT > 0 ? 0x3a5a90 : (e.speedT > 0 ? 0x2a6a8a : 0));
        o.mats.body.emissive.setHex(flash); o.mats.skin.emissive.setHex(flash ? 0x555555 : 0); o.mats.legs.emissive.setHex(flash); for (const hm of o.headMats) hm.emissive.setHex(flash ? 0x555555 : 0);
        o.shield.visible = e.inv > 0;
        if (first && e === me) o.g.visible = false;
      }
      for (const [id, o] of Array.from(dyn.ents)) if (!used.has(id)) {
        const de = S.ents.find(x => x.id === id);
        if (de && !de.alive) { dyn.dying.push({ g: o.g, t: 0, o }); } else world.remove(o.g);
        dyn.ents.delete(id);
      }
      for (let i = dyn.dying.length - 1; i >= 0; i--) {
        const d = dyn.dying[i]; d.t += dt; const k = Math.min(1, d.t / .55);
        d.g.rotation.z = k * k * 1.45; d.o.body.rotation.z = 0; d.g.position.y -= dt * 4;
        d.o.shield.visible = false;
        if (d.t > 1.1) { world.remove(d.g); dyn.dying.splice(i, 1); }
      }

      // auto
      { const seen = new Set();
        (S.cars || []).forEach((c, i) => {
          const nm = (S.CAR_SKINS || [])[c.skin | 0] || 'base'; let o = dyn.cars.get(i);
          if (!o || o.nm !== nm) { if (o) world.remove(o.g); o = makeCar(nm); o.nm = nm; world.add(o.g); dyn.cars.set(i, o); }
          seen.add(i); const dr = c.driver && S.ents.find(e => e.id === c.driver.id), dz = dr ? (dr.zv || 0) : (o.z || 0);
          o.g.position.set(c.x, dz, c.y); o.g.rotation.y = -c.ang; o.z = dz;
          if (nm === 'arcobaleno') o.bm.color.setHSL((t * .25) % 1, .9, .55);
          o.wheels.forEach(w => { w.rotation.y += (dr ? 6 : 0) * dt; });
        });
        for (const [i, o] of dyn.cars) if (!seen.has(i)) { world.remove(o.g); dyn.cars.delete(i); } }
      // proiettili
      n = 0;
      for (const b of S.bul) {
        const bz = b.k === 'bazooka' ? 1 : b.k === 'egg' ? 2 : 0;
        const o = pooled(dyn.bul, n++, () => ({ g: new THREE.Group() }));
        if (o.bz !== bz) { while (o.g.children.length) o.g.remove(o.g.children[0]); o.bz = bz; o.g.add(bz === 2 ? box(9, 12, 9, lam('egg3', { color: 0xf4efe3, emissive: 0x555555 }), 0, 0, 0) : bz ? box(22, 8, 8, lam('rk', { color: 0xff8a1a, emissive: 0xaa4400 }), 0, 0, 0) : box(9, 3, 3, new THREE.MeshBasicMaterial({ color: 0xfff2a0 }), 0, 0, 0)); }
        o.g.visible = true; o.g.position.set(b.x, 22 + (b.z || 0), b.y); o.g.rotation.y = -Math.atan2(b.vy || 0, b.vx || 1); if (bz === 2) o.g.rotation.x = t * 9;
      }
      hideFrom(dyn.bul, n);

      // anelli di esplosione
      n = 0;
      for (const r of S.rings) {
        const o = pooled(dyn.rings, n++, () => ({ g: (() => { const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; })() }));
        o.g.visible = true; o.g.position.set(r.x, 6, r.y); const rr = Math.max(1, r.r); o.g.scale.set(rr, rr, 1); o.g.material.opacity = Math.max(0, r.life / r.t) * .85;
      }
      hideFrom(dyn.rings, n);

      // particelle
      const np = Math.min(PMAX, S.parts.length);
      for (let i = 0; i < np; i++) {
        const p = S.parts[i], f = Math.max(0, p.life / p.max), s = Math.max(1.5, p.s * (.5 + f * .6));
        _p.set(p.x, 10 + (1 - f) * 26, p.y); _s.set(s, s, s); _m.compose(_p, _q, _s); pm.setMatrixAt(i, _m); pm.setColorAt(i, col(p.col));
      }
      pm.count = np; pm.instanceMatrix.needsUpdate = true; if (pm.instanceColor) pm.instanceColor.needsUpdate = true;

      renderer.render(scene, camera);
      if (first) { vmCam.fov = camera.fov; vmCam.aspect = camera.aspect; vmCam.updateProjectionMatrix(); renderer.autoClear = false; renderer.clearDepth(); renderer.render(vmScene, vmCam); renderer.autoClear = true; }
    }
    function WEPMELEE(S, k) { const w = S.WEP[k]; return !!(w && w.melee); }

    const v3 = new THREE.Vector3();
    return {
      dbg: () => ({ armors: Array.from(dyn.ents.values()).map(o => ({ tier: o.armor, ask: o.ask, helm: o.helmet.children.length, chest: o.chest.children.length, vis: o.chest.visible })), lasers: lasers.filter(l => l.beam.visible).length, cam: camera.position.toArray(), dir: camera.getWorldDirection(new THREE.Vector3()).toArray(), far: camera.far, children: world.children.length, fov: camera.fov }),
      resize(w, h, dpr) { size.w = w; size.h = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, true); camera.aspect = w / h; camera.updateProjectionMatrix(); },
      render,
      zoomBy(f) { zoom = Math.max(.6, Math.min(1.9, zoom * f)); },
      getZoom() { return zoom; },
      screenToGround(px, py) {
        ray.setFromCamera({ x: px / size.w * 2 - 1, y: -(py / size.h * 2 - 1) }, camera);
        const hit = ray.ray.intersectPlane(plane, v3);
        return hit ? { x: hit.x, y: hit.z } : null;
      },
      project(x, y, h) {
        v3.set(x, h || 0, y).project(camera);
        return { x: (v3.x + 1) / 2 * size.w, y: (1 - v3.y) / 2 * size.h, vis: v3.z < 1 && Math.abs(v3.x) < 1.15 && Math.abs(v3.y) < 1.15 };
      },
      scaleAt(x, y) { // pixel per unità di gioco in quel punto (per dimensionare etichette)
        const a = this.project(x, y, 0), b = this.project(x + 100, y, 0); return Math.abs(b.x - a.x) / 100;
      },
      renderer
    };
  }
  window.MK3D = { create, SKINS: SKINS.map(s => s.name), drawSkinPreview };
})();
