/* Minecraften - renderer 3D (Three.js). CC0 1.0.
   Il gioco resta una simulazione 2D (x,y): qui ogni cosa viene solo disegnata come blocchi 3D.
   Mondo di gioco (x,y) -> Three (x, altezza, z=y). Lo schermo "su" è y negativo. */
(function () {
  'use strict';
  if (typeof THREE === 'undefined') return;

  const TAU = Math.PI * 2;
  const rnd = (() => { let s = 12345; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();

  /* ---------- texture a pixel (stile voxel) ---------- */
  function pix(size, base, vary, extra) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d');
    const b = new THREE.Color(base);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const k = 1 + (rnd() - .5) * vary;
      g.fillStyle = 'rgb(' + Math.min(255, b.r * 255 * k | 0) + ',' + Math.min(255, b.g * 255 * k | 0) + ',' + Math.min(255, b.b * 255 * k | 0) + ')';
      g.fillRect(x, y, 1, 1);
    }
    if (extra) extra(g, size);
    return c;
  }
  function tex(canvas, rx, ry) {
    const t = new THREE.CanvasTexture(canvas);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    if (rx) t.repeat.set(rx, ry || rx);
    return t;
  }
  const CV = {
    grass: pix(16, '#5db03e', .28, g => { g.fillStyle = 'rgba(30,90,20,.35)'; for (let i = 0; i < 14; i++) g.fillRect(rnd() * 16 | 0, rnd() * 16 | 0, 1, 1); }),
    dirt: pix(16, '#7a5230', .3, g => { g.fillStyle = '#5ab03c'; g.fillRect(0, 0, 16, 3); g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 10; i++) g.fillRect(rnd() * 16 | 0, 3 + rnd() * 13 | 0, 1, 1); }),
    stone: pix(16, '#8a8a8a', .32, g => { g.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 12; i++) g.fillRect(rnd() * 16 | 0, rnd() * 16 | 0, 2, 1); }),
    rock: pix(16, '#7a6a62', .4),
    planks: pix(16, '#c99a5c', .16, g => { g.fillStyle = 'rgba(60,35,10,.55)'; for (let y = 3; y < 16; y += 4) g.fillRect(0, y, 16, 1); g.fillRect(5, 0, 1, 4); g.fillRect(11, 4, 1, 4); g.fillRect(3, 8, 1, 4); g.fillRect(9, 12, 1, 4); }),
    wool: pix(16, '#ffffff', .1, g => { g.fillStyle = 'rgba(0,0,0,.08)'; for (let y = 0; y < 16; y += 2) g.fillRect(0, y, 16, 1); }),
    lava: pix(16, '#ff7a14', .5, g => { g.fillStyle = '#ffd24d'; for (let i = 0; i < 18; i++) g.fillRect(rnd() * 16 | 0, rnd() * 16 | 0, 2, 1); g.fillStyle = '#c23c06'; for (let i = 0; i < 14; i++) g.fillRect(rnd() * 16 | 0, rnd() * 16 | 0, 1, 2); }),
    obs: pix(16, '#2a1347', .45, g => { g.fillStyle = '#7a4fd0'; for (let i = 0; i < 8; i++) g.fillRect(rnd() * 16 | 0, rnd() * 16 | 0, 1, 1); }),
    skin: pix(8, '#f0c08a', .08),
    zomb: pix(8, '#4f8f3d', .22),
    wood: pix(16, '#6b4a26', .25, g => { g.fillStyle = 'rgba(0,0,0,.3)'; for (let x = 2; x < 16; x += 4) g.fillRect(x, 0, 1, 16); }),
    leaf: pix(16, '#56b043', .35),
    lucky: pix(16, '#f2c230', .12, g => { g.fillStyle = '#8a6a00'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16); g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5a4200'; g.fillText('?', 8, 9); }),
    cloud: pix(8, '#ffffff', .05)
  };
  const T = {};
  for (const k in CV) T[k] = tex(CV[k]);

  const matCache = new Map();
  function lam(key, opts) { let m = matCache.get(key); if (!m) { m = new THREE.MeshLambertMaterial(opts); matCache.set(key, m); } return m; }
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
    const dark = lam('wd', { color: 0x2c2c30 }), steel = lam('ws', { color: 0xdfe4ea }), brown = lam('wb', { color: 0x8a5a2b });
    if (k === 'knife') { g.add(box(5, 2, 3, brown, 0, 0, 0)); g.add(box(15, 2, 4, steel, 10, 0, 0)); }
    else if (k === 'sword_i') { g.add(box(5, 2, 3, brown, 0, 0, 0)); g.add(box(3, 3, 11, dark, 5, 0, 0)); g.add(box(26, 2, 5, lam('wi', { color: 0xc9ccd1 }), 18, 0, 0)); }
    else if (k === 'sword_d') { g.add(box(5, 2, 3, brown, 0, 0, 0)); g.add(box(3, 3, 12, dark, 5, 0, 0)); g.add(box(30, 2.5, 6, lam('wdi', { color: 0x4de8e0, emissive: 0x0a5a58 }), 20, 0, 0)); }
    else if (k === 'stecco') { g.add(box(34, 3, 3, brown, 14, 0, 0)); g.add(box(6, 6, 6, lam('wst', { color: 0xffd24d, emissive: 0x8a6a00 }), 33, 0, 0)); }
    else if (k === 'pistol') { g.add(box(14, 6, 5, dark, 6, 0, 0)); g.add(box(5, 9, 5, dark, 1, -5, 0)); }
    else if (k === 'mg') { g.add(box(26, 7, 6, dark, 10, 0, 0)); g.add(box(6, 12, 5, dark, 6, -7, 0)); g.add(box(4, 3, 4, lam('wmg', { color: 0xd9a21a }), 20, 3, 0)); }
    else { g.add(box(38, 10, 10, lam('wbz', { color: 0x3f6b2a }), 14, 2, 0)); g.add(box(6, 13, 13, lam('wbz2', { color: 0xff8a1a, emissive: 0x602800 }), 34, 2, 0)); g.add(box(8, 6, 4, dark, 8, 10, 0)); }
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

  /* ---------- modelli ---------- */
  function makePlayer(teamCol) {
    const g = new THREE.Group();
    const mats = {
      body: new THREE.MeshLambertMaterial({ color: teamCol, map: T.wool }),
      skin: new THREE.MeshLambertMaterial({ color: 0xffffff, map: T.skin }),
      legs: new THREE.MeshLambertMaterial({ color: col(teamCol).clone().multiplyScalar(.55), map: T.wool })
    };
    const legL = box(8, 13, 8, mats.legs, 0, 6.5, -5), legR = box(8, 13, 8, mats.legs, 0, 6.5, 5);
    const torso = box(10, 22, 20, mats.body, 0, 24, 0);
    const head = box(15, 15, 15, mats.skin, 1, 43, 0);
    const eyes = new THREE.Group();
    eyes.add(box(1, 3, 3, lam('eye', { color: 0x222222 }), 8.6, 44, -3.6), box(1, 3, 3, lam('eye', { color: 0x222222 }), 8.6, 44, 3.6));
    const armL = box(7, 7, 7, mats.skin, 0, 27, -13.5);
    const arm = new THREE.Group(); arm.position.set(4, 27, 13);
    arm.add(box(15, 7, 7, mats.skin, 6, 0, 0));
    const hold = new THREE.Group(); hold.position.set(13, 0, 0); arm.add(hold);
    const helmet = box(17, 6, 17, lam('arm1', { color: 0xc9ccd1 }), 1, 49, 0), chest = box(11.5, 12, 21.5, lam('arm1', { color: 0xc9ccd1 }), 0, 28, 0);
    helmet.visible = chest.visible = false;
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(15, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .32, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = .6;
    const shield = new THREE.Mesh(new THREE.SphereGeometry(26, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .22, depthWrite: false }));
    shield.position.y = 26; shield.visible = false;
    const body = new THREE.Group(); body.add(legL, legR, torso, head, eyes, armL, arm, helmet, chest);
    g.add(shadow, body, shield);
    return { g, body, mats, legL, legR, arm, hold, helmet, chest, shield, wep: '', armor: -1, lx: null, ly: null, ph: 0 };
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
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 1, 9000);
    const vm = new THREE.Group(); camera.add(vm); const vmHold = new THREE.Group(); vm.add(vmHold); let vmWep = '';
    { const sk = new THREE.MeshLambertMaterial({ color: 0xffffff, map: T.skin, depthTest: false }); const arm = box(6, 6, 26, sk, 9, -14, -6); arm.renderOrder = 999; arm.rotation.x = .25; vm.add(arm); }

    // cielo
    const sky = document.createElement('canvas'); sky.width = 2; sky.height = 256;
    { const g = sky.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#06102a'); gr.addColorStop(.55, '#1c4a80'); gr.addColorStop(1, '#4f86b8'); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); }
    const skyT = new THREE.CanvasTexture(sky); skyT.colorSpace = THREE.SRGBColorSpace; scene.background = skyT;

    scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x8a7a68, 1.9));
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.1); sun.position.set(-420, 800, 360); scene.add(sun);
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
      ents: new Map(), mobs: [], pk: [], bul: [], tnt: [], bridges: [], blocks: new Map(), rings: [], cores: [], lucky: [], bombs: []
    };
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
    function buildStatic(S) {
      built.static = true;
      const N = S.NODES, C = S.C;
      N.forEach((n, i) => {
        const g = new THREE.Group(); g.position.set(n.x, 0, n.y);
        const tile = 24, circ = TAU * n.r;
        const side = T.dirt.clone(); side.needsUpdate = true; side.repeat.set(circ / tile, 1);
        const top = T.grass.clone(); top.needsUpdate = true; top.repeat.set(n.r * 2 / tile, n.r * 2 / tile);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(n.r, n.r, 16, 56), [
          new THREE.MeshLambertMaterial({ map: side }), new THREE.MeshLambertMaterial({ map: top }), new THREE.MeshLambertMaterial({ color: 0x4a3a2a })]);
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
        world.add(g); return { g, gem, rub };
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
      if (!built.static) buildStatic(S);
      const t = S.time, volc = S.volc, C = S.C, CELL = S.CELL;
      for (const c of clouds) { c.position.x += c.userData.s * dt; if (c.position.x > 3300) c.position.x = -1000; }

      // camera
      const me = S.human, first = S.fps && me && me.alive;
      if (camera.fov !== (first ? 76 : 42)) { camera.fov = first ? 76 : 42; camera.updateProjectionMatrix(); }
      vm.visible = !!first;
      const asp = size.w / size.h, tilt = 58 * Math.PI / 180;
      const vfov = camera.fov * Math.PI / 180;
      const visH = 640 / zoom * (asp < 1 ? Math.min(1.9, Math.pow(1 / asp, .72)) : 1);
      const dist = visH / (2 * Math.tan(vfov / 2));
      shakeT = volc.state === 'calm' ? 0 : volc.state === 'warn' ? 1.6 : 4;
      const sx = (Math.random() - .5) * shakeT, sz = (Math.random() - .5) * shakeT;
      if (first) {
        const a = me.ang, p = S.pitch || 0, cp = Math.cos(p);
        const px = me.x + sx * .3, py = 46 + (S.jy || 0) - (me.fall || 0) * 240, pz = me.y + sz * .3;
        camera.position.set(px, py, pz);
        camera.lookAt(px + Math.cos(a) * cp * 100, py + Math.sin(p) * 100, pz + Math.sin(a) * cp * 100);
        const hk = S.held || ('w:' + me.wep);
        if (vmWep !== hk) { while (vmHold.children.length) vmHold.remove(vmHold.children[0]); const w = heldMesh(hk, S); w.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.depthTest = false; o.renderOrder = 999; } }); vmHold.add(w); vmWep = hk; }
        const wd = (hk.indexOf('w:') === 0) ? S.WEP[hk.slice(2)] : null, sw = me.cd > 0 ? Math.min(1, me.cd * 4) : 0;
        vmHold.scale.setScalar(.55); vmHold.position.set(7, -8, -14 + sw * (wd && wd.melee ? 4 : 2));
        vmHold.rotation.set(wd && wd.melee ? -sw * .9 : 0, Math.PI / 2 + .1, wd && wd.melee ? 0 : 0);
      } else {
        camera.position.set(S.cam.x + sx, 10 + Math.sin(tilt) * dist, S.cam.y + Math.cos(tilt) * dist + sz);
        camera.lookAt(S.cam.x + sx, 10, S.cam.y + sz);
      }
      camera.updateMatrixWorld();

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

      // blocchi piazzati
      const seen = new Set();
      for (const b of S.blocks.values()) {
        const k = b.gx + ',' + b.gy; seen.add(k);
        let m = dyn.blocks.get(k);
        if (!m || m.type !== b.type || m.floor !== b.floor) {
          if (m) world.remove(m.mesh);
          const h = b.floor ? 5 : CELL;
          const mesh = box(CELL - .4, h, CELL - .4, blockMesh(b, S), b.gx * CELL + CELL / 2, b.floor ? -.5 + 1.5 : h / 2, b.gy * CELL + CELL / 2);
          world.add(mesh); m = { mesh, type: b.type, floor: b.floor }; dyn.blocks.set(k, m);
        }
      }
      for (const [k, m] of Array.from(dyn.blocks)) if (k[0] !== 'm' && !seen.has(k)) { world.remove(m.mesh); dyn.blocks.delete(k); }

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
        used.add(e.id);
        let o = dyn.ents.get(e.id);
        if (!o) { o = makePlayer(S.TEAMS[e.team].col); world.add(o.g); dyn.ents.set(e.id, o); }
        const mv = o.lx == null ? 0 : Math.hypot(e.x - o.lx, e.y - o.ly); o.lx = e.x; o.ly = e.y;
        if (mv > .3) o.ph += Math.min(mv, 8) * .22;
        const sw = mv > .3 ? Math.sin(o.ph) * .8 : 0;
        o.legL.rotation.z = sw; o.legR.rotation.z = -sw;
        o.body.position.y = mv > .3 ? Math.abs(Math.sin(o.ph)) * 1.6 : 0;
        o.g.visible = true;
        o.g.position.set(e.x, -(e.fall || 0) * 240 + (e === me ? (S.jy || 0) : 0), e.y);
        o.g.rotation.y = -e.ang; o.g.rotation.z = (e.fall || 0) * 2.5;
        if (o.wep !== e.wep) { while (o.hold.children.length) o.hold.remove(o.hold.children[0]); o.hold.add(weaponMesh(e.wep)); o.wep = e.wep; }
        const swing = e.cd > 0 ? Math.min(1, e.cd * 5) : 0;
        o.arm.rotation.z = (WEPMELEE(S, e.wep) ? -swing * 1.1 : swing * .15) + 0; o.arm.rotation.y = 0;
        if ((e.armor || 0) !== o.armor) {
          o.armor = e.armor || 0; o.helmet.visible = o.chest.visible = o.armor > 0;
          if (o.armor > 0) { const c = o.armor === 1 ? 0xc9ccd1 : o.armor === 2 ? 0xffd24d : 0x4de8e0; o.helmet.material = o.chest.material = lam('ar' + o.armor, { color: c, emissive: o.armor === 3 ? 0x0a5a58 : 0 }); }
        }
        const flash = e.hitT > 0 ? 0xffffff : (e.slowT > 0 ? 0x3a5a90 : (e.speedT > 0 ? 0x2a6a8a : 0));
        o.mats.body.emissive.setHex(flash); o.mats.skin.emissive.setHex(flash ? 0x555555 : 0); o.mats.legs.emissive.setHex(flash);
        o.shield.visible = e.inv > 0;
        if (first && e === me) o.g.visible = false;
      }
      for (const [id, o] of Array.from(dyn.ents)) if (!used.has(id)) { world.remove(o.g); dyn.ents.delete(id); }

      // proiettili
      n = 0;
      for (const b of S.bul) {
        const bz = b.k === 'bazooka' ? 1 : b.k === 'egg' ? 2 : 0;
        const o = pooled(dyn.bul, n++, () => ({ g: new THREE.Group() }));
        if (o.bz !== bz) { while (o.g.children.length) o.g.remove(o.g.children[0]); o.bz = bz; o.g.add(bz === 2 ? box(9, 12, 9, lam('egg3', { color: 0xf4efe3, emissive: 0x555555 }), 0, 0, 0) : bz ? box(22, 8, 8, lam('rk', { color: 0xff8a1a, emissive: 0xaa4400 }), 0, 0, 0) : box(9, 3, 3, new THREE.MeshBasicMaterial({ color: 0xfff2a0 }), 0, 0, 0)); }
        o.g.visible = true; o.g.position.set(b.x, 22, b.y); o.g.rotation.y = -Math.atan2(b.vy || 0, b.vx || 1); if (bz === 2) o.g.rotation.x = t * 9;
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
    }
    function WEPMELEE(S, k) { const w = S.WEP[k]; return !!(w && w.melee); }

    const v3 = new THREE.Vector3();
    return {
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
  window.MK3D = { create };
})();
