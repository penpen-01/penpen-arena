// 銃・スナイパー・杖の小さい弾の形（2027-01-01 作者「飛ばしている弾がただの丸でこだわりがない。少しだけこだわってもいい」）
// 形は「種類 × 属性」で1回だけ作って使い回す（1発＝形1つ＋ふちどり＝2回で描く。前は4回）。床が明るいクリーム色なので、濃い色と紺のふちどり。強さ・速さ・当たりの大きさは変えない（BUL）
//  n ふつう・h 強い（連射の最後など）・c ため・p 散弾・s スナイパー（スコープなし）・m 杖の小さい魔法
//  なし＝青い光の弾に金の輪と3枚の羽根／光＝いなずまの形／風＝回る3枚の風の刃／ほかの属性＝その色の光の弾
window.BulletKit = K => {
  const { THREE, TF, V3, rnd, outlineM, fxBill, IMP, ELEM, sparks } = K, { sin, cos, PI, max, min } = Math;
  const COL = { none: [0xffffff, 0x8fdcff, 0x1f7bff, 0x0f3d9e, 0xffc22e], light: [0xffffff, 0xffec6a, 0xffb200, 0xe06c00, 0xfff6c8], wind: [0xffffff, 0xa6fbd8, 0x12bf78, 0x04735a, 0xe8fff4] };
  const cols = el => { if (!COL[el]) { const c = new THREE.Color(ELEM[el] ? ELEM[el].col : 0x1f7bff), w = new THREE.Color(0xffffff), k = new THREE.Color(0x14213d); COL[el] = [0xffffff, c.clone().lerp(w, .55).getHex(), c.getHex(), c.clone().lerp(k, .45).getHex(), 0xffffff]; } return COL[el].map(h => new THREE.Color(h)); };
  // ---- 形の道具（前が +z）
  function kit() {
    const pos = [], col = [], tri = (a, b, c, p, q, r) => { for (const [v, k] of [[a, p], [b, q || p], [c, r || p]]) { pos.push(v[0], v[1], v[2]); col.push(k.r, k.g, k.b); } };
    const T = {
      // 回した形：[半径, z, 色] を前から順に
      lath(P, n = 9) { for (let i = 0; i < P.length - 1; i++) { const [r0, z0, c0] = P[i], [r1, z1, c1] = P[i + 1]; for (let j = 0; j < n; j++) { const a = j / n * PI * 2, b = (j + 1) / n * PI * 2, A = [cos(a) * r0, sin(a) * r0, z0], B = [cos(b) * r0, sin(b) * r0, z0], C = [cos(a) * r1, sin(a) * r1, z1], D = [cos(b) * r1, sin(b) * r1, z1]; if (r0 > 1e-4) tri(A, C, B, c0, c1, c0); if (r1 > 1e-4) tri(B, C, D, c0, c1, c1); } } return T; },
      // 輪：半径 R・太さ r・場所 z・かたむき tx, ty
      ring(R, r, z, c, tx = 0, ty = 0, n = 14, m = 5) { const P = (i, j) => { const a = i / n * PI * 2, b = j / m * PI * 2, q = R + cos(b) * r, v = V3(cos(a) * q, sin(a) * q, sin(b) * r).applyEuler(new THREE.Euler(tx, ty, 0)); return [v.x, v.y, v.z + z]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { tri(P(i, j), P(i + 1, j), P(i, j + 1), c); tri(P(i, j + 1), P(i + 1, j), P(i + 1, j + 1), c); } return T; },
      // 板：(z, 高さ) の点をつないだ形を、厚さ d で、進む軸のまわり a に立てる。まん中の色 c・ふちの色 e
      plate(L, d, a, c, e) { const ca = cos(a), sa = sin(a), q = ([z, h], s) => [ca * h - sa * d * s, sa * h + ca * d * s, z]; let mz = 0, mh = 0; for (const p of L) { mz += p[0] / L.length; mh += p[1] / L.length; } const m = [mz, mh]; for (let i = 0; i < L.length; i++) { const u = L[i], v = L[(i + 1) % L.length]; tri(q(m, 1.5), q(u, .6), q(v, .6), c, e, e); tri(q(m, -1.5), q(v, -.6), q(u, -.6), c, e, e); tri(q(u, .6), q(u, -.6), q(v, .6), e); tri(q(v, .6), q(u, -.6), q(v, -.6), e); } return T; },
      end() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; } };
    return T;
  }
  const star = (n, r0, r1, z = 0, p = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * PI + p, r = i % 2 ? r1 : r0; return [z + cos(a) * r, sin(a) * r]; });
  // 1発の形。big：ためきりの弾
  function shape(k, el, big) {
    const [w, c1, c2, c3, c4] = cols(el), T = kit(), fire = el !== 'light' && el !== 'wind';
    if (k === 's') return T.lath([[0, 3.4, w], [.45, 2.3, w], [.8, 1.1, c1], [.95, 0, c4], [.95, -.35, c4], [.8, -.4, c3], [.8, -1, c2], [.55, -2.6, c2], [0, -11, c1]], 8).ring(1.15, .2, -.7, c2).end();
    if (k === 'p') return T.lath([[0, 2, w], [.95, .3, c1], [.55, -1, c2], [0, -3.6, c3]], 5).end();
    if (k === 'm') return T.plate(star(4, 1.75, .55, .2), .3, 0, w, c2).plate(star(4, 1.75, .55, .2), .3, PI / 2, w, c2).lath([[.5, -.6, c1], [.3, -2, c2], [0, -4.2, c3]], 6).end();
    if (k === 'c') {
      T.lath([[0, 1.5, w], [.7, 1.15, w], [1, .3, c1], [.95, -.4, c2], [.6, -1.3, c2], [0, -3.4, c3]], 10).ring(1.5, .15, 0, c4, .5, .25, 18).ring(1.5, .15, 0, c2, -.55, -.2, 18);
      for (let i = 0; i < (big ? 6 : 4); i++) { const a = i / (big ? 6 : 4) * PI * 2; T.plate([[.5, .9], [-.2, big ? 2.5 : 2], [-.7, .8]], .16, a, c1, c2); } if (big) T.ring(2.05, .12, -.5, c3, 0, 0, 20); return T.end();
    }
    const H = k === 'h';
    if (el === 'light') { const z = [[-3.8, -.3], [-.35, 1.35], [-.1, .36], [3.4, .3], [.35, -1.35], [.1, -.36]].reverse(); T.plate(z, .24, 0, w, c2).plate(z.map(p => [p[0] * .86, p[1] * .86]), .24, PI / 2, c1, c3); if (H) T.ring(1.5, .15, .3, c2).ring(1.15, .12, -1.2, c1); return T.end(); }
    if (el === 'wind') { T.lath([[0, 2.2, w], [.5, 1.2, w], [.62, 0, c1], [.4, -1.4, c2], [0, -3.2, c3]], 8); const n = H ? 4 : 3; for (let i = 0; i < n; i++) { const a = i / n * PI * 2; T.plate([[.9, .35], [.35, 1.35], [-.9, 1.9], [-.55, 1.1], [-.5, .35]], .17, a, w, c2); } if (H) T.ring(1.95, .1, -.8, c3, 0, 0, 18); return T.end(); }
    T.lath([[0, 2.1, w], [.55, 1.5, w], [.95, .5, c1], [1, -.1, c2], [.72, -1.2, c2], [.3, -2.6, c3], [0, -3.8, c3]], 9).ring(1.22, .17, .15, c4); for (let i = 0; i < 3; i++) T.plate([[-.2, .8], [-1.1, 1.75], [-2, 1.8], [-1.5, .6]], .14, i / 3 * PI * 2, fire && el === 'none' ? c4 : c1, c2); if (H) T.ring(1.05, .14, -1.1, c4).ring(1.6, .11, -.5, c1); return T.end();
  }
  let mat = null; const SP = { n: 11, h: 9, c: 7, p: 16, s: 22, m: 12 };
  // 弾の見た目：組 g の中に、回る組 sp（形＋ふちどり）
  function mesh(k, el, big) {
    const q = TF.geo(`bul_${k}${big ? 2 : ''}_${el}`, () => K.outlineNormals(shape(k, el, big))); if (!mat) { mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); K.SHARED.add(mat); }
    const g = new THREE.Group(), s = new THREE.Group(), o = new THREE.Mesh(q, outlineM); o.userData.ol = true; s.add(new THREE.Mesh(q, mat), o); s.rotation.z = rnd(0, 6); g.add(s); g.sp = s; return g;
  }
  // 毎コマ：回る・うしろに残る粒（属性ごと）
  function tick(pr, dt) {
    const g = pr.g, k = pr.bk, C = COL[pr.el] || (cols(pr.el), COL[pr.el]); if (g.sp) g.sp.rotation.z += SP[k] * dt * (pr.el === 'wind' ? 2 : 1); const p = g.position, v = pr.vel; pr.pt = (pr.pt || 0) + dt; const ev = k === 'p' ? .07 : k === 's' ? .012 : .028; while (pr.pt > ev) { pr.pt -= ev; const b = p.clone().addScaledVector(v, -rnd(.01, .05) - .03), s = pr.r * .12;
      if (pr.el === 'light') TF.dot(b.add(V3(rnd(-.12, .12), rnd(-.12, .12), rnd(-.12, .12))), C[1 + (Math.random() * 2 | 0)], V3(rnd(-2.4, 2.4), rnd(-1.8, 2.4), rnd(-2.4, 2.4)), .16, s + .02, 0);
      else if (pr.el === 'wind') { const a = (pr.ta = (pr.ta || 0) + 1.1), u = V3(-v.z, 0, v.x).normalize(), r = .2 + s; TF.dot(b.addScaledVector(u, cos(a) * r).add(V3(0, sin(a) * r, 0)), C[a % 2 > 1 ? 2 : 1], u.multiplyScalar(-sin(a) * 1.6).add(V3(0, cos(a) * 1.6, 0)), .26, s + .015, 0); }
      else TF.dot(b, C[1 + (Math.random() * 2 | 0)], V3(rnd(-.4, .4), rnd(-.2, .5), rnd(-.4, .4)), k === 'c' ? .34 : .2, s + (k === 'c' ? .05 : .02), 0); }
  }
  // 銃口：前へ広がる光（強い弾ほど大きい）
  function muzzle(k, el, o, d, f) { const C = COL[el] || (cols(el), COL[el]), big = k === 'c' || k === 's' ? 1 : k === 'h' ? .8 : .5; fxBill(IMP.star, o, C[2], .08, .45 + .45 * big, false); fxBill(IMP.star, o.clone().addScaledVector(d, .12), 0xffffff, .05, .25 + .3 * big, false); if (k === 'p') return; for (let i = 0; i < 2 + 4 * big; i++) TF.dot(o, C[1 + i % 2], d.clone().multiplyScalar(rnd(3, 8)).add(V3(rnd(-1.6, 1.6), rnd(-1, 1.6), rnd(-1.6, 1.6))), rnd(.1, .2), .05 + .03 * big, 3); if (big >= .8) TF.burst(o.clone(), .34 * big + .1, el, 4, { dir: d, k: .8, v: 6 }); }
  // 当たった所：はじける星と輪・来た向きへ はね返る かけら
  function hit(pr, p) { const k = pr.bk, C = COL[pr.el] || (cols(pr.el), COL[pr.el]), b = k === 'c' || k === 's' ? 1 : k === 'h' ? .8 : k === 'p' ? .35 : .55, d = pr.vel.clone().normalize(); fxBill(IMP.star, p, 0xffffff, .09, .5 * b + .2, false); fxBill(IMP.ring, p, C[2], .2, .9 * b + .3, true); const n = k === 'p' ? 3 : Math.round(5 + 5 * b); for (let i = 0; i < n; i++) TF.dot(p, C[1 + i % 3], V3(rnd(-3, 3), rnd(-.5, 4), rnd(-3, 3)).addScaledVector(d, -rnd(1, 4)), rnd(.18, .36), rnd(.04, .08), 12); if (b >= .8) TF.shards(p, 5, [C[1], C[2], C[3]], { v: 5, up: 3, s: .09, grav: 14 }); }
  return { mesh, tick, muzzle, hit, shape, COL };
};
