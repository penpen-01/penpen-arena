// 1人用のマップの「見えない壁・見えない床」を探す（2026-12-20 Claude）。
// 当たり（箱）の横の面と上の面に点を並べ、外から面に向けて光線を出す。
// 面の外 OUT m 〜 内 IN m の間に見た目の形（見えている Mesh）がなければ「見えない所」。
// 1つの当たりで見えない所が RATIO より多く、広さが AREA m² より広いと NG。
// わざと見えない当たりを1つ置いて、見つけられるかも確かめる。
const { chromium } = require('playwright');
const OUT = .6, IN = .45, STEP = .5, RATIO = .25, AREA = .5;

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 844, height: 390 } });
    const errors = [], ng = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' || m.text().includes('[solo.js]')) errors.push(m.text().slice(0, 300)); });
    const ok = (pass, msg, value = '') => {
      console.log(pass ? 'OK' : 'NG', msg, JSON.stringify(value));
      if (!pass) ng.push(msg);
    };
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
    await require('./font.js')(p);
    await p.goto('http://localhost:8765/index.html?mock');
    await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
    await p.click('#t-tap');
    await p.click('#h-solo');
    await p.evaluate(() => { __dbg.freeze(true); window.__soloSeed = 1028; });
    await p.click('#solo-go');
    const res = await p.evaluate(([OUT, IN, STEP, RATIO, AREA]) => {
      const G = PenGame, T = G.THREE, root = G.solo.root;
      __dbg.step(3, { move: { x: 0, z: 0 } });
      // わざと見えない箱（見つけられるかの確かめ）。机の上の何もない所。
      const fake = G.col.box({ x: -15, z: -6, w: 2, d: 2, h: 13.5, y0: 12 });
      // 塔の中の小さい部品は、近くにいるときだけ描く。ここでは全部出して調べる
      for (const n of ['crane-game','cog-works']) for (const g of root.getObjectByName(n)?.children || []) if (g.type === 'Group') g.visible = true;
      const drums = root.getObjectByName('drum-room'); if (drums) drums.visible = true;   // 城のひみつの部屋も、近くにいるときだけ描く
      // ドールハウスは、近くにいるときだけ くわしい形を描く。遠い形は当たりより粗いので、くわしい形で調べる
      for (const g of root.getObjectByName('dollhouse')?.children || []) { if (g.name === 'storey' || g.name === 'doll-shell') g.visible = true; if (g.name === 'doll-far') g.visible = false; }
      root.updateMatrixWorld(true);
      const shown = o => { for (let a = o; a; a = a.parent) if (!a.visible) return false; return true; };
      const foe = new Set();
      for (const e of G.enemy.list) if (e.mesh) e.mesh.traverse(m => foe.add(m));
      const meshes = [];
      root.traverse(o => {
        if (!o.isMesh || o.userData.ol || foe.has(o) || !shown(o)) return;
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        if (m.transparent && m.opacity < .15) return;   // 透明な板は 0.15 以上なら見えている
        // 数の多い形（InstancedMesh）は1つずつに分けて、当たりの近くの物だけに光線を当てる（全部に当てると何分もかかる）
        const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
        for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
          const q = o.isInstancedMesh ? new T.Mesh(g, o.material) : o;
          if (q !== o) { o.getMatrixAt(i, q.matrixWorld); q.matrixWorld.premultiply(o.matrixWorld); }
          const b = g.boundingSphere.clone().applyMatrix4(q.matrixWorld); meshes.push({ q, c: b.center, r: b.radius });
        }
      });
      const cols = G.col.list.filter(c => c.k !== 2);
      const inside = (x, y, z) => cols.some(c => {
        const dx = x - c.cx, dz = z - c.cz, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        if (Math.abs(lx) > c.hw || Math.abs(lz) > c.hd) return false;
        const k = Math.min(1, Math.max(0, (lz + c.hd) / (2 * c.hd)));
        return y > c.ba + (c.bb - c.ba) * k && y < c.ta + (c.tb - c.ta) * k;
      });
      // 部屋の中だけ（部屋の壁は高さ 52 の当たり）。
      const walls = cols.filter(c => c.h >= 50);
      const room = { x0: -Infinity, x1: Infinity, z0: -Infinity, z1: Infinity };
      for (const c of walls) {
        if (c.hw < c.hd) { if (c.cx < 0) room.x0 = Math.max(room.x0, c.x1); else room.x1 = Math.min(room.x1, c.x0); }
        else if (c.cz < 40) room.z0 = Math.max(room.z0, c.z1); else room.z1 = Math.min(room.z1, c.z0);
      }
      const inRoom = (x, z) => x > room.x0 && x < room.x1 && z > room.z0 && z < room.z1;
      const world = (c, lx, lz) => [c.cx + lx * c.c + lz * c.s, c.cz - lx * c.s + lz * c.c];
      let near; const rc = new T.Raycaster(), o = new T.Vector3(), d = new T.Vector3();
      const seen = (x, y, z, dx, dy, dz) => {
        o.set(x - dx * OUT, y - dy * OUT, z - dz * OUT); d.set(dx, dy, dz);
        rc.set(o, d); rc.far = OUT + IN;
        return near.some(q => rc.intersectObject(q, false).length > 0);
      };
      const list = [];
      for (const c of cols) {
        if (c.k !== 0 || walls.includes(c)) continue;
        let n = 0, miss = 0; const far = Math.hypot(c.hw, c.hd, (c.h - c.lo) / 2) + OUT + IN;
        near = meshes.filter(m => Math.hypot(m.c.x - c.cx, m.c.y - (c.h + c.lo) / 2, m.c.z - c.cz) < m.r + far).map(m => m.q);
        const pts = [];
        const test = (x, y, z, dx, dy, dz) => {
          if (!inRoom(x, z) || inside(x - dx * .3, y - dy * .3, z - dz * .3)) return;
          n++;
          if (!seen(x, y, z, dx, dy, dz)) { miss++; pts.push([x, y, z].map(v => +v.toFixed(1))); }
        };
        // 横の4つの面
        for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const half = fx ? c.hd : c.hw, ext = fx ? c.hw : c.hd;
          const nu = Math.max(1, Math.round(2 * half / STEP));
          const y0 = Math.max(c.lo, 0) + .15, y1 = c.h - .1;
          if (y1 <= y0) continue;
          const ny = Math.max(1, Math.round((y1 - y0) / STEP));
          const [nx, nz] = world({ c: c.c, s: c.s, cx: 0, cz: 0 }, -fx, -fz);
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= ny; j++) {
            const u = -half * .96 + 1.92 * half * i / nu, y = y0 + (y1 - y0) * j / ny;
            const [x, z] = world(c, fx ? fx * ext : u, fz ? fz * ext : u);
            test(x, y, z, nx, 0, nz);
          }
        }
        // 上の面（平らな箱だけ）
        if (c.flat) {
          const nu = Math.max(1, Math.round(2 * c.hw / STEP)), nv = Math.max(1, Math.round(2 * c.hd / STEP));
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const [x, z] = world(c, -c.hw * .96 + 1.92 * c.hw * i / nu, -c.hd * .96 + 1.92 * c.hd * j / nv);
            test(x, c.ta, z, 0, -1, 0);
          }
        }
        // 塔の区間3の、玉が入る管の口（北へ口があいた透明な管。人は入れない）
        if (Math.hypot(c.cx + 25, c.cz - 48.05) < .1 && c.lo > 24) continue;
        const area = miss * STEP * STEP;
        // すき間のある低い柵（see）は、横木の間が空いていてよい
        if (n && miss / n > (c.see && c.h - c.lo < 1.6 ? .75 : RATIO) && area > AREA) {
          list.push({ fake: c === fake, at: [c.cx, c.cz].map(v => +v.toFixed(2)), size: [2 * c.hw, 2 * c.hd].map(v => +v.toFixed(2)),
            y: [+c.lo.toFixed(2), +c.h.toFixed(2)], yaw: +c.yaw.toFixed(2), miss: +(miss / n).toFixed(2), area,
            ex: pts.filter((_, i) => i % Math.ceil(pts.length / 3) === 0) });
        }
      }
      G.col.remove(fake);
      return { cols: cols.length, meshes: meshes.length, list };
    }, [OUT, IN, STEP, RATIO, AREA]);
    const fake = res.list.filter(c => c.fake), bad = res.list.filter(c => !c.fake);
    ok(fake.length === 1, 'わざと置いた見えない箱を見つける', { cols: res.cols, meshes: res.meshes });
    for (const c of bad) console.log('  見えない所', JSON.stringify(c));
    ok(bad.length === 0, '見えない壁・見えない床がない（当たりの面の近くに見た目がある）', bad.length);
    ok(errors.length === 0, '最後までエラーなし', errors);
    console.log(ng.length ? 'NG ' + ng.length + '件' : 'ぜんぶOK');
    if (ng.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
