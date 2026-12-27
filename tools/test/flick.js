// 武器のちらつき（同じ高さに色のちがう面が2枚重なった所）を15本まとめて探す。argv：武器の名前（なし＝全部）・all（重なりが小さい物も出す）
// 向きがほぼ同じで、すき間が GAP より小さく、色がちがい、上に別の面がかぶさっていない重なりを数える。見える広さの合計が AREA（百万分の1）をこえたら NG
const { chromium } = require('playwright'), fs = require('fs'), GAP = .0006, AREA = 60, args = process.argv.slice(2), all = args.includes('all'), ids = args.filter(a => a !== 'all');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 844, height: 390 } });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  const r = await p.evaluate(({ GAP, ids }) => {
    const D = __dbg, f = D.fighters[1], T = THREE, out = {}; D.freeze(true);
    const clip = (S, A, B) => { const o = [], s = P => (B[0] - A[0]) * (P[1] - A[1]) - (B[1] - A[1]) * (P[0] - A[0]); S.forEach((p, i) => { const q = S[(i + 1) % S.length], a = s(p), c = s(q); if (a >= 0) o.push(p); if (a * c < 0) { const t = a / (a - c); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); return o; };
    const area = S => S.reduce((a, p, i) => { const q = S[(i + 1) % S.length]; return a + (p[0] * q[1] - p[1] * q[0]) / 2; }, 0);
    const scan = root => {
      root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), tris = [], by = {}; let sum = 0;
      root.traverse(m => { if (!m.isMesh || !m.visible || m.userData.ol || m.userData.sh || !m.geometry.attributes.position) return;
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position, C = g.attributes.tcol, M = inv.clone().multiply(m.matrixWorld);
        for (let i = 0; i < P.count; i += 3) { const v = [0, 1, 2].map(k => new T.Vector3().fromBufferAttribute(P, i + k).applyMatrix4(M)), n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])); if (n.length() < 2e-6) continue; n.normalize(); tris.push({ v, n, d: n.dot(v[0]), c: C ? [C.getX(i), C.getY(i), C.getZ(i)] : [m.id, 0, 0] }); } });
      for (let i = 0; i < tris.length; i++) for (let j = i + 1; j < tris.length; j++) {
        const A = tris[i], B = tris[j]; if (A.n.dot(B.n) < .9995 || Math.hypot(...A.c.map((x, k) => x - B.c[k])) < .03) continue;
        if (Math.max(...B.v.map(q => Math.abs(A.n.dot(q) - A.d)), ...A.v.map(q => Math.abs(B.n.dot(q) - B.d))) > GAP) continue;
        const u = new T.Vector3(...(Math.abs(A.n.x) < .9 ? [1, 0, 0] : [0, 1, 0])).cross(A.n).normalize(), w = A.n.clone().cross(u), flat = t => { const q = t.v.map(p => [p.dot(u), p.dot(w)]); return area(q) < 0 ? q.reverse() : q; };
        let S = flat(A); const K = flat(B); for (let k = 0; k < 3 && S.length; k++) S = clip(S, K[k], K[(k + 1) % 3]);
        const o = S.length > 2 ? area(S) * 1e6 : 0; if (o < 2) continue;
        const m = u.clone().multiplyScalar(S.reduce((s, p) => s + p[0], 0) / S.length).addScaledVector(w, S.reduce((s, p) => s + p[1], 0) / S.length).addScaledVector(A.n, A.d + .0008), ray = new T.Ray(m, A.n), hit = new T.Vector3();
        if (tris.some(t => t !== A && t !== B && ray.intersectTriangle(...t.v, false, hit) && hit.distanceTo(m) < .25)) continue;
        sum += o; const k = m.toArray().map(x => x.toFixed(2)).join(' '); by[k] = (by[k] || 0) + o; }
      return [Math.round(sum), Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => e[0])];
    };
    for (const id of ids.length ? ids : window.PP.WLIST) { if (id === 'none') continue; f.setWeapon(id, true); for (const [k, q] of [['', f.p.wpn], ['（左手）', f.p.off]]) if (q) out[id + k] = scan(q); }
    return out;
  }, { GAP, ids });
  let ng = 0; for (const [k, [n, at]] of Object.entries(r)) { if (n > AREA) ng++; if (n > AREA || all) console.log(n > AREA ? 'NG' : 'OK', k, '重なり', n, n ? '場所（x y z）' + at.join('／') : ''); }
  console.log(ng ? `NG ${ng}件` : 'OK 色のちがう面の重なりはない'); if (ng) process.exitCode = 1; await b.close();
})();
