// 積み木の城の案（仕事6c3 の形の見本。2026-12-27 Claude）。ゲームは読まない。
// 見る・歩いて確かめる：bash tools/test/run.sh castle.js（js/solo.js の buildCastle と差しかえて動かす）
// 座標は城の中心 (23, 47) からの u（東が +）・v（南が +）。高さは床から。solid は見た目と当たりが対、deco は見た目だけ。
window.castleMock = function (G, group, plan, boxes) {
  const T = G.THREE, { M, canvasTex } = G.util, CX = 23, CZ = 47, PI = Math.PI;
  const C = { red: 0xd8402f, blue: 0x2f6bc4, yel: 0xf5c531, grn: 0x38a55f, w1: 0xf0cf9a, w2: 0xe5bb80, w3: 0xd6a365, dark: 0x5b3a22, gold: 0xffc93c, teal: 0x4edacb, ink: 0x3a2618 };
  const H1 = 6, H2 = 11.4, H3 = 19;                       // 城壁の上・見晴らし台・塔のてっぺん（鍵）
  const wood = M(0xffffff, { map: canvasTex(128, 128, c => {   // 木の積み木：うすい木目と、角のまるみに見えるふち
    c.fillStyle = '#fbf4ea'; c.fillRect(0, 0, 128, 128);
    c.strokeStyle = '#e9dccb'; c.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const y = 18 + i * 18; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(40, y - 7, 84, y + 8, 128, y - 2); c.stroke(); }
    c.strokeStyle = '#8d755f'; c.lineWidth = 5; c.strokeRect(0, 0, 128, 128);
    c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.strokeRect(6, 6, 116, 116);
  }) });
  const flat = g => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g; };
  const ext = (pts, holes) => { const s = new T.Shape(pts.map(p => new T.Vector2(...p))); const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -.5); return flat(g); };
  const arc = (n, r0, r1, f) => Array.from({ length: n + 1 }, (_, i) => f(r0 + (r1 - r0) * i / n));
  // 1×1×1 の形：とんがり屋根・三角の屋根・アーチ（下が半円に抜けた板）・丸窓つきの戸口・ペンペンマーク・棒・玉
  const shapes = {
    roof: flat(new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(PI / 4)),
    gable: ext([[-.5, -.5], [.5, -.5], [0, .5]]),
    arch: ext([[-.5, -.5], ...arc(12, PI, 0, a => [.46 * Math.cos(a), -.5 + .84 * Math.sin(a)]), [.5, -.5], [.5, .5], [-.5, .5]]),
    door: ext([[-.5, -.5], [.5, -.5], ...arc(10, 0, PI, a => [.5 * Math.cos(a), .1 + .4 * Math.sin(a)])]),
    mark: ext([[-.5, .42], [-.27, .12], [0, .5], [.27, .12], [.5, .42], ...arc(10, 0, -PI, a => [.5 * Math.cos(a), -.02 + .48 * Math.sin(a)])]),
    pen: ext([[-.5, -.5], [.5, 0], [-.5, .5]]), rod: flat(new T.CylinderGeometry(.5, .5, 1, 8)), ball: new T.SphereGeometry(.5, 10, 8),
  };
  const kit = boxes(G, group), sets = {}; for (const k in shapes) sets[k] = boxes(G, group, shapes[k]);
  const deco = (u, y, v, w, h, d, c, yaw = 0, o = {}) => (o.k ? sets[o.k] : kit).box(CX + u, y, CZ + v, w, h, d, c, yaw, o.k ? undefined : wood, o.sh !== false, o.tilt || 0);
  const col = (u0, u1, v0, v1, y0, y1) => plan.box(G, { x: CX + (u0 + u1) / 2, z: CZ + (v0 + v1) / 2, w: u1 - u0, d: v1 - v0, h: y1, y0 });
  const solid = (u0, u1, v0, v1, y0, y1, c) => { deco((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2, u1 - u0, y1 - y0, v1 - v0, c); col(u0, u1, v0, v1, y0, y1); };
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const MIX = [C.w1, C.w2, C.w1, C.red, C.w2, C.blue, C.w1, C.yel, C.w3, C.grn]; let last;
  const pick = () => { let c; do c = MIX[Math.floor(rnd() * MIX.length)]; while (c === last && c !== C.w1); return last = c; };
  // 積み木の壁：1段ごとに半分ずらして積む。長い向きに切る。見た目は積み木、当たりは壁1枚
  function wall(u0, u1, v0, v1, y0, y1, rows, len = 2.2, colr) {
    const alongU = u1 - u0 >= v1 - v0, a0 = alongU ? u0 : v0, a1 = alongU ? u1 : v1, L = a1 - a0, h = (y1 - y0) / rows;
    for (let r = 0; r < rows; r++) {
      const cuts = [a0]; for (let a = a0 + (r % 2 ? len / 2 : len); a < a1 - len * .4; a += len) cuts.push(a); cuts.push(a1);
      for (let i = 0; i < cuts.length - 1; i++) {
        const m = (cuts[i] + cuts[i + 1]) / 2, w = cuts[i + 1] - cuts[i], y = y0 + h * (r + .5), c = colr ? colr(r) : pick();
        alongU ? deco(m, y, (v0 + v1) / 2, w, h, v1 - v0, c) : deco((u0 + u1) / 2, y, m, u1 - u0, h, w, c);
      }
    }
    col(u0, u1, v0, v1, y0, y1);
  }
  // ぎざぎざ（胸壁）。from → to に、すき間は 0.7m（ペンペンは通れない）。skip の間はあける
  function teeth(axis, fix, from, to, y, th = .6, h = 1.05, c = C.w1, skip = []) {
    const n = Math.max(1, Math.round((to - from + .7) / 1.65)), w = (to - from - .7 * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const a = from + i * (w + .7), b = a + w; if (skip.some(([s, e]) => b > s && a < e)) continue;
      axis === 'u' ? solid(a, b, fix - th / 2, fix + th / 2, y, y + h, c) : solid(fix - th / 2, fix + th / 2, a, b, y, y + h, c);
    }
  }
  // とんがり屋根：見た目はピラミッド、当たりは中に入る箱4段
  function roof(u, v, w, y, h, c = C.red) {
    deco(u, y + .14, v, w + .3, .28, w + .3, c); deco(u, y + .28 + h / 2, v, w, h, w, c, 0, { k: 'roof' });
    for (let i = 0; i < 4; i++) { const r = w / 2 * (1 - (i + .5) / 4); col(u - r, u + r, v - r, v + r, y + h * i / 4, y + .28 + h * (i + .6) / 4); }
    deco(u, y + h + .35, v, .5, .5, .5, C.gold, 0, { k: 'ball' });
  }
  function flag(u, v, y, s, c = C.yel) {
    deco(u, y + s, v, .16, s * 2, .16, C.dark, 0, { k: 'rod' });
    const L = s * 1.7, t = -.35; deco(u + Math.cos(t) * L / 2, y + s * 1.5, v - Math.sin(t) * L / 2, L, s * .95, .12, c, t, { k: 'pen' });
  }
  // 階段：1つずつ積み木。外がわに手すりの積み木（1つおき）。先のふちに水色の印
  function stairs(u, v, du, dv, wid, n, y0, rise, rail, low) {
    for (let i = 0; i < n; i++) {
      const top = y0 + rise * (i + 1), a = u + du * i, b = v + dv * i, x0 = du ? Math.min(a, a + du) : u, x1 = du ? Math.max(a, a + du) : u + wid, z0 = dv ? Math.min(b, b + dv) : v, z1 = dv ? Math.max(b, b + dv) : v + wid;
      solid(x0, x1, z0, z1, low == null ? top - .75 : low, top, [C.w1, C.w2][i % 2]);
      const e = .12, f = du ? (du > 0 ? x0 : x1 - e) : (dv > 0 ? z0 : z1 - e);
      du ? deco(f + e / 2, top + .015, (z0 + z1) / 2, e, .03, wid - .5, C.teal, 0, { sh: false }) : deco((x0 + x1) / 2, top + .015, f + e / 2, wid - .5, .03, e, C.teal, 0, { sh: false });
      if (rail && i % 2 && i > 2) { const r = .3; du ? solid(x0, x1, rail > 0 ? z1 - r : z0, rail > 0 ? z1 : z0 + r, top, top + .8, C.red) : solid(rail > 0 ? x1 - r : x0, rail > 0 ? x1 : x0 + r, z0, z1, top, top + .8, C.red); }
    }
  }
  const win = (u, y, v, w, h, side) => {   // アーチの窓：木のわくと、くぼんで見える暗い中（side：n s e w）
    const yaw = side === 'e' || side === 'w' ? PI / 2 : 0, s = side === 'e' || side === 's' ? 1 : -1, p = yaw ? [s * .05, 0] : [0, s * .05];
    deco(u, y, v, w + .5, h + .4, .16, C.w3, yaw, { k: 'door', sh: false }); deco(u + p[0], y - .06, v + p[1], w, h, .16, C.ink, yaw, { k: 'door', sh: false });
  };

  // ---- 1. 城壁（高さ 6m・上は幅 2m の道）。西の門は踏切の正面（v -1）、南の門も踏切の正面（u 0）
  const O = 10.4, I = 7.8, A = 6.4;                       // 壁の外・内、角の塔の内
  const gates = [['w', -1, C.red], ['s', 0, C.blue]];
  wall(-A, A, -O, -I, 0, H1, 5);                          // 北
  wall(I, O, -A, A, 0, H1, 5);                            // 東
  wall(-O, -I, -A, -4.5, 0, H1, 5); wall(-O, -I, 2.5, A, 0, H1, 5);   // 西（門の両がわ）
  wall(-A, -3.5, I, O, 0, H1, 5); wall(3.5, A, I, O, 0, H1, 5);       // 南
  teeth('u', -O + .3, -A, A, H1); teeth('v', O - .3, -A, A, H1, .6, 1.05, C.w1, [[-2.6, .6]]);   // 東のすき間：ドミノの橋（6d2）
  teeth('v', -O + .3, -A, -4.6, H1); teeth('v', -O + .3, 5.6, A, H1); teeth('u', O - .3, -A, -3.6, H1); teeth('u', O - .3, 3.6, A, H1);   // 西の v 2.6〜5.4：高所リフトの着き場
  for (let i = -3; i <= 3; i++) deco(-O + .28, H1 + .02, 4 + i * .4, .5, .04, .2, C.gold, -.35, { sh: false });
  for (const [side, m, c] of gates) {                     // 門：太い柱2本・アーチ・三角の屋根・はね橋
    const W = side === 'w', put = (a0, a1, b0, b1, y0, y1, cc) => W ? solid(-b1, -b0, a0, a1, y0, y1, cc) : solid(a0, a1, b0, b1, y0, y1, cc);   // a：門のよこ、b：中心からの遠さ
    const at = (a, y, b, w, h, d, cc, o) => W ? deco(-b, y, a, w, h, d, cc, PI / 2, o) : deco(a, y, b, w, h, d, cc, 0, o);
    for (const s of [-1, 1]) {
      const a0 = m + (s < 0 ? -3.5 : 2), a1 = a0 + 1.5;
      put(a0, a1, I, 11.1, 0, 1.5, c); put(a0, a1, I, 11.1, 1.5, 3, C.w1); put(a0, a1, I, 11.1, 3, 4.5, c === C.red ? C.yel : C.grn);
    }
    put(m - 3.5, m + 3.5, I, 11.1, 4.5, H1, c);           // まぐさ（上は城壁の道）
    at(m, 3.42, 9.45, 4.3, 2.2, 3.26, C.w2, { k: 'arch' });
    put(m - 3.5, m + 3.5, 10.4, 11.1, H1, H1 + .9, C.w1);
    at(m, H1 + 2.25, 10.75, 7.6, 2.7, .75, c, { k: 'gable' }); at(m, H1 + 1.75, 11.2, 1.5, 1.5, .3, C.gold, { k: 'mark' });
    if (W) col(-11.1, -10.4, m - 1.9, m + 1.9, H1 + .9, H1 + 2.2); else col(m - 1.9, m + 1.9, 10.4, 11.1, H1 + .9, H1 + 2.2);
    put(m - 1.9, m + 1.9, 11.1, 14.6, 0, .2, C.w3); for (let i = 0; i < 6; i++) at(m, .215, 11.4 + i * .58, 3.8, .03, .06, C.dark, { sh: false });
    for (const s of [-1, 1]) { const L = Math.hypot(3.3, 4.6), t = Math.atan2(3.3, 4.6); W ? sets.rod.box(CX - 12.75, 2.5, CZ + m + s * 1.75, .12, L, .12, C.dark, PI / 2, undefined, true, -t) : sets.rod.box(CX + m + s * 1.75, 2.5, CZ + 12.75, .12, L, .12, C.dark, 0, undefined, true, -t); }
  }

  // ---- 2. 角の塔 4つ：下は積み木、上は柱4本とアーチ（城壁の道が通りぬける）、とんがり屋根
  for (const [su, sv, c] of [[-1, -1, C.blue], [1, -1, C.grn], [1, 1, C.red], [-1, 1, C.yel]]) {
    const u = 8.7 * su, v = 8.7 * sv, r = 2.3, k = r - .8;
    solid(u - r, u + r, v - r, v + r, 0, 1.5, c); for (let i = 1; i < 4; i++) solid(u - r, u + r, v - r, v + r, 1.5 * i, 1.5 * (i + 1), [0, C.w1, C.w2, C.w1][i]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) solid(u + (a < 0 ? -r : k), u + (a < 0 ? -k : r), v + (b < 0 ? -r : k), v + (b < 0 ? -k : r), H1, 9, a * b > 0 ? C.w1 : C.w2);
    for (const s of [-1, 1]) { deco(u, 8.5, v + s * (r - .4), 3.1, 1, .7, C.w3, 0, { k: 'arch' }); deco(u + s * (r - .4), 8.5, v, 3.1, 1, .7, C.w3, PI / 2, { k: 'arch' }); }
    solid(u - 2.6, u + 2.6, v - 2.6, v + 2.6, 9, 9.7, c);
    for (const s of [-1, 1]) { teeth('u', v + s * 2.35, u - 2.6, u + 2.6, 9.7, .5, .8, C.w1); for (const q of [-.01]) solid(u + s * 2.35 - .25, u + s * 2.35 + .25, v - .55, v + .55, 9.7, 10.5, C.w1); }
    roof(u, v, 3.9, 9.7, 4.3); if (!(su > 0 && sv < 0)) flag(u, v, 14, 1.4, [C.yel, C.blue, C.yel, C.blue][(su > 0) * 2 + (sv > 0)]);
    win(u, 3.7, v + sv * r, 1, 1.9, sv < 0 ? 'n' : 's'); win(u + su * r, 3.7, v, 1, 1.9, su < 0 ? 'w' : 'e');
  }

  // 中庭の床：明るい板の市松（厚さ 3cm。当たりなし）
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const u = -6.5 + i * 2.6, v = -6.5 + j * 2.6; if (u > -1.6 && v < -.5) continue; deco(u, .015, v, 2.56, .03, 2.56, (i + j) % 2 ? C.w2 : C.w3, 0, { sh: false }); }

  // ---- 3. 天守（u -1.6〜7.8・v -7.8〜0.6・高さ 11.4m）。下は ひみつの部屋（南の低い入口からほふく。中身は 6d2）
  const K = { u0: -1.6, u1: 7.8, v0: -7.8, v1: .6 }, kc = r => [C.blue, 0, 0, 0, C.yel, 0, 0, C.red][r] || pick2(), pick2 = () => [C.w1, C.w2, C.w1, C.w3][Math.floor(rnd() * 4)];
  wall(K.u0, K.u1, K.v0, K.v0 + 1, 0, H2, 8, 2.3, kc); wall(K.u1 - 1, K.u1, K.v0 + 1, K.v1 - 1, 0, H2, 8, 2.3, kc); wall(K.u0, K.u0 + 1, K.v0 + 1, K.v1 - 1, 0, H2, 8, 2.3, kc);
  wall(K.u0, 2.1, K.v1 - 1, K.v1, 0, 1.425, 1, 2.3, kc); wall(4.1, K.u1, K.v1 - 1, K.v1, 0, 1.425, 1, 2.3, kc); wall(2.1, 4.1, K.v1 - 1, K.v1, 1.2, 1.425, 1, 2.3, kc); wall(K.u0, K.u1, K.v1 - 1, K.v1, 1.425, H2, 7, 2.3, r => kc(r + 1));
  solid(K.u0 + 1, K.u1 - 1, K.v0 + 1, K.v1 - 1, 4, H2, C.w2);
  for (const v of [-5.6, -3]) win(K.u0, 8.6, v, 1.1, 2.1, 'w'); for (const u of [.4, 3.1, 5.8]) win(u, 8.8, K.v0, 1.1, 2.1, 'n');
  win(5.9, 3.4, K.v1, 1.1, 1.9, 's'); win(.3, 3.4, K.v1, 1.1, 1.9, 's'); deco(3.1, 2.35, K.v1 + .06, 1.4, 1.4, .16, C.gold, 0, { k: 'mark', sh: false });
  // ---- 4. 階段A：中庭 → 城壁（17段）。天守の西の壁にそって北へ
  stairs(-3.8, .52, 0, -.52, 2.2, 16, 0, H1 / 17, -1, 0);
  // ---- 5. 階段B：城壁の東 → 見晴らし台（15段）。天守の南の壁にそって西へ。下は柱とアーチで中庭とつながる
  stairs(I, .6, -.5, 0, 2.2, 14, H1, (H2 - H1) / 15, 1);
  solid(K.u0, .8, .6, 2.8, H2 - .9, H2, C.w1); teeth('u', 2.62, K.u0, .8, H2, .36, .8, C.red); solid(K.u0, K.u0 + .36, .6, 2.44, H2, H2 + .8, C.red);
  for (const [u, y] of [[-.4, H2 - .9], [1.3, 9.9], [5.2, 7]]) { solid(u - .5, u + .5, 1.6, 2.6, 0, 1.4, C.red); solid(u - .5, u + .5, 1.6, 2.6, 1.4, y, C.w1); }
  // ---- 6. 見晴らし台（11.4m。L の形。見はりの場所）
  teeth('v', K.u0 + .3, K.v0, K.v1, H2, .6, 1.05, C.blue); teeth('u', K.v0 + .3, K.u0 + .7, 1.4, H2, .6, 1.05, C.blue); teeth('u', K.v1 - .3, 1.2, K.u1, H2, .6, 1.05, C.blue); teeth('v', K.u1 - .3, -3.2, K.v1 - .7, H2, .6, 1.05, C.blue);
  // ---- 7. 塔（4.4m 四方）と階段C（22段）：西 → 北 → 東と塔をまわって、てっぺんへ
  const t0 = 3.4, t1 = 7.8, s0 = -7.8, s1 = -3.4, rise = (H3 - H2) / 22, B = 1.8;
  for (let i = 0; i < 5; i++) solid(t0, t1, s0, s1, H2 + 1.52 * i, H2 + 1.52 * (i + 1), [C.w1, C.w2, C.yel, C.w1, C.w2][i]);
  win(5.6, 14.2, s1, 1.2, 2.3, 's'); deco(5.6, 17, s1 + .08, 1.7, 1.7, .2, C.gold, 0, { k: 'mark', sh: false });
  stairs(t0 - B, -2.3, 0, -.55, B, 10, H2, rise, -1);
  const plat = (u0, u1, v0, v1, n, c = C.w1) => solid(u0, u1, v0, v1, H2 + rise * n - .75, H2 + rise * n, c);
  plat(t0 - B, t0, s0 - B, s0, 11); stairs(t0, s0 - B, .55, 0, B, 8, H2 + rise * 11, rise, -1); plat(t1, t1 + B, s0 - B, s0, 20); plat(t1, t1 + B, s0, -4.1, 21);
  const y1 = H2 + rise * 11, y2 = H2 + rise * 20, y3 = H2 + rise * 21;   // 角と、てっぺんの前の手すり
  solid(t0 - B, t0 - B + .3, s0 - B, s0, y1, y1 + .8, C.red); solid(t0 - B + .3, t0, s0 - B, s0 - B + .3, y1, y1 + .8, C.red);
  solid(t1, t1 + B, s0 - B, s0 - B + .3, y2, y2 + .8, C.red); solid(t1 + B - .3, t1 + B, s0 - B + .3, s0, y2, y2 + .8, C.red);
  solid(t1 + B - .3, t1 + B, s0, -4.1, y3, y3 + .8, C.red); solid(t1, t1 + B - .3, -4.4, -4.1, y3, y3 + .8, C.red);
  for (const [u, v, y] of [[2.9, -8.4, y1], [5.6, -8.4, y1 + rise * 4], [8.4, -8.4, y2], [8.4, -5.9, y3]]) solid(u - .5, u + .5, v - .5, v + .5, y - 1.9, y - .75, C.w3);   // 下から支える積み木
  // ---- 8. てっぺんの屋根：柱4本・青いぎざぎざ・大きなとんがり屋根と旗。まん中に鍵（19m）
  for (const a of [t0, t1 - .7]) for (const b of [s0, s1 - .7]) solid(a, a + .7, b, b + .7, H3, 22.4, C.w1);
  for (const s of [s0 + .35, s1 - .35]) deco(5.6, 21.8, s, 3.1, 1.2, .6, C.w3, 0, { k: 'arch' }); for (const s of [t0 + .35, t1 - .35]) deco(s, 21.8, -5.6, 3.1, 1.2, .6, C.w3, PI / 2, { k: 'arch' });
  solid(t0, t1, s1 - .3, s1, H3, H3 + .8, C.red); solid(t0, t0 + .3, s0, s1 - .3, H3, H3 + .8, C.red); solid(t0 + .3, t1, s0, s0 + .3, H3, H3 + .8, C.red);
  solid(5.6 - 2.6, 5.6 + 2.6, -5.6 - 2.6, -5.6 + 2.6, 22.4, 23.1, C.blue);
  for (const s of [-1, 1]) { teeth('u', -5.6 + s * 2.35, 3, 8.2, 23.1, .5, .8, C.blue); solid(5.6 + s * 2.35 - .25, 5.6 + s * 2.35 + .25, -6.15, -5.05, 23.1, 23.9, C.blue); }
  roof(5.6, -5.6, 4.2, 23.1, 5.2); flag(5.6, -5.6, 28.3, 2, C.yel);

  kit.finish(); for (const k in sets) sets[k].finish();
  // 道の点（テストが歩く・図に番号をふる）。部屋の座標
  const P = (u, v, y, t) => ({ x: CX + u, z: CZ + v, y, t });
  return { route: [P(-15.5, -1, 0), P(-6, -1, 0, '門'), P(-5.4, 2.2, 0), P(-2.7, 1.6, 0, '階段A'), P(-2.7, -9, H1, '城壁'), P(8.9, -9, H1), P(8.9, 1.6, H1, '階段B'), P(-.4, 1.6, H2), P(-.1, -1.4, H2, '見晴らし台'), P(2.5, -1.6, H2), P(2.5, -8.6, y1, '階段C'), P(8.6, -8.6, y2), P(8.6, -5.6, y3), P(5.6, -5.6, H3, '鍵')],
    lift: [10.8, 51], key: { x: CX + 5.6, z: CZ - 5.6, h: H3 } };
};
