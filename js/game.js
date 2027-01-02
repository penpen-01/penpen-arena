// ペンペン ジオラマバトルアリーナ：ゲーム本体
{
const $ = s => document.querySelector(s);
const game = $('#game'), cv = $('#c'), labels = $('#labels');
const A = 22, G = 26;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pick = a => a[Math.random() * a.length | 0];
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const ease = k => k * k * (3 - 2 * k);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const SKY = 0xf1dfc2;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 48, 100);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 220);
scene.add(new THREE.HemisphereLight(0xfff3dd, 0x8c6a45, 0.8));
const sun = new THREE.DirectionalLight(0xffe4b8, 0.95);
sun.position.set(16, 30, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
sun.shadow.bias = -0.0006;
scene.add(sun);
// ---------- 横画面に固定 ----------
// スマホ・タブレットを縦に持っているとき（画面の向きを固定していても）は、ゲーム全体を90°回して横画面で表示する。
// 画面の配置（CSS）は、端末の向きではなく「ゲーム画面の縦横」で決めたクラスで切りかえる
let ROT = false, RW = innerWidth;
// 画面の広さは、画面いっぱいに置いた見えない箱（#vp）で測る。
// iPhone のホーム画面から開いたときは innerHeight がステータスバーの分だけ短くなることがあり、下にすき間ができていた
const vpEl = $('#vp');
function viewSize() { const r = vpEl.getBoundingClientRect(); return [Math.round(r.width) || innerWidth, Math.round(r.height) || innerHeight]; }
function applyOrient() {
  const [w, h] = viewSize(), gw = coarse && h > w ? h : w, gh = coarse && h > w ? w : h, root = document.documentElement;
  ROT = coarse && h > w; RW = w;
  root.classList.toggle('rot', ROT);
  root.classList.toggle('port', gh > gw);
  root.classList.toggle('pnarrow', gh > gw && gw <= 700);
  root.classList.toggle('lsm', gw >= gh && gh <= 500);
  for (const [k, v] of [['--rw', w], ['--rh', h], ['--vw', gw / 100], ['--vh', gh / 100]]) root.style.setProperty(k, v + 'px');
  // 画面（タイトル・ホームなど）は 844×390 を基準に作り、使える広さ（iPhone の内カメラ・下の線を引いた残り。#vp の padding で測る）に合わせて拡大・縮小する。中身は幅 800 あれば入る
  const cs = getComputedStyle(vpEl), px = a => parseFloat(cs[a]) || 0, uw = gw - px('paddingLeft') - px('paddingRight'), uh = gh - px('paddingTop') - px('paddingBottom');
  const k = clamp(Math.min(uw / 800, uh / 390), .6, 1.8), W = uw / k, H = uh / k, fit = (n, w, h) => root.style.setProperty(n, clamp(Math.min(w, h), .5, 1.35).toFixed(3));
  root.style.setProperty('--k', k.toFixed(3));
  fit('--hm', W * .84 / 683, (H - 74) * .84 / 272);      // ホームのカード：まわりに余白を残す（お手本と同じくらい）
  fit('--hv', (W - 70) / 766, (H - 60 - 66 - 46) / 232);   // たいせん のカード：選んだ光が上のタブと下の帯にかからない
  fit('--hs', (W - 34) / 804, (H - 60 - 26) / 290);        // せってい・あそびかた
}
applyOrient();
addEventListener('resize', applyOrient); addEventListener('orientationchange', () => setTimeout(applyOrient, 60));
new ResizeObserver(() => applyOrient()).observe(vpEl);
// キーボードを閉じたあとは、画面の広さが戻るのが遅れることがあるので測り直す
addEventListener('focusout', () => { setTimeout(applyOrient, 250); setTimeout(applyOrient, 800); });
// 指やマウスの画面上の位置 → ゲーム画面の中の位置（90°回しているときは軸を入れかえる）
const gpt = e => ROT ? { x: e.clientY, y: RW - e.clientX } : { x: e.clientX, y: e.clientY };
function grect(el) { const r = el.getBoundingClientRect(); return ROT ? { left: r.top, top: RW - r.right, right: r.bottom, bottom: RW - r.left, width: r.height, height: r.width } : r; }
let GW = 1, GH = 1;
function resize() { GW = game.clientWidth; GH = game.clientHeight; renderer.setSize(GW, GH, false); camera.aspect = GW / GH; camera.updateProjectionMatrix(); }
const ro = new ResizeObserver(resize); ro.observe(game); resize();

// ---------- helpers ----------
const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75, metalness: 0 }, o || {}));
const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function add(mesh, x, y, z, parent) { mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; (parent || scene).add(mesh); return mesh; }
function shadowAll(g) { g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return g; }
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  t.anisotropy = 4; return t;
}
// ---------- 当たり（地形） ----------
// 当たりは「回した四角の床の上に立つ形」。今の舞台の箱に加えて、1人用のために形を足した（2026-12-18。企画書「6. モード」）
//   k：0 箱（下の面 ba が 0 より上なら宙に浮いた床。下をくぐれる）・1 坂（上の面が奥行きにそって上がる。thick があれば板で、下をくぐれる）
//   cx,cz 中心・hw,hd 半分の幅（よこ）と奥行き・c,s 向き（yaw の cos・sin。奥行きの +側 が yaw の向き）
//   上の面：奥行きの -側 で ta、+側 で tb。下の面：ba → bb。x0..x1,z0..z1：まわりの四角（区画分けとミニマップ）。h：いちばん高い所
//   しるし：ledge（よじ登れる縁）・bounce（跳ね台。跳ねる速さ）・slide（お腹で滑る坂）
// はしご（ladders）は体がとおりぬけるので、ふつうの当たりとは別に持つ
// 区画分け：大きいマップでも重くならないように、COL_CELL ごとのマスに当たりを入れておき、近くのマスだけ調べる
const colliders = [], ladders = [];
const COL_CELL = 4, colGrid = new Map(), NB = [];
let colQ = 0;
const cellKey = (i, j) => (i + 32768) * 65536 + (j + 32768);
function colGridAdd(c) {
  for (let i = Math.floor(c.x0 / COL_CELL); i <= Math.floor(c.x1 / COL_CELL); i++) for (let j = Math.floor(c.z0 / COL_CELL); j <= Math.floor(c.z1 / COL_CELL); j++) {
    const k = cellKey(i, j); let a = colGrid.get(k); if (!a) colGrid.set(k, a = []); a.push(c);
  }
}
// カメラが寄らない細い物（see）：柱（1.6m より細い）と、低い手すり（厚さ 0.4m まで・高さ 1.2m まで）。ペンペンをかくす間は、描く方で透かす（SEE）。o.see で決めてもよい（光の壁は true）
const thinCol = o => { const a = Math.min(o.w, o.d), b = Math.max(o.w, o.d); return (a <= 1.3 && b <= 1.6) || (a <= .4 && o.h - (o.y0 || 0) <= 1.2); };
// 当たりを足す。o：{ x, z, w, d, yaw, h（上の面）, y0（下の面）, h1（坂の奥の高さ）, thick（坂の板の厚み）, ledge, bounce, slide, see }
function makeCol(o, k) {
  const y = o.yaw || 0, c = Math.cos(y), s = Math.sin(y), hw = o.w / 2, hd = o.d / 2;
  const ta = o.h, tb = k === 1 ? o.h1 : o.h, ba = k === 1 && o.thick ? ta - o.thick : o.y0 || 0, bb = k === 1 && o.thick ? tb - o.thick : o.y0 || 0;
  const ex = Math.abs(hw * c) + Math.abs(hd * s), ez = Math.abs(hw * s) + Math.abs(hd * c);
  return { k, cx: o.x, cz: o.z, hw, hd, c, s, yaw: y, ta, tb, ba, bb, flat: ta === tb && ba === bb, h: Math.max(ta, tb), lo: Math.min(ba, bb),
    x0: o.x - ex, x1: o.x + ex, z0: o.z - ez, z1: o.z + ez, ledge: !!o.ledge, bounce: o.bounce || 0, slide: !!o.slide, see: o.see != null ? !!o.see : k === 0 && thinCol(o), q: 0 };
}
// 多角形の柱（k 3。対戦の舞台「おもちゃの山」。2027-01-02）：{ pts [[x, z], …] 出っぱった（へこみのない）多角形, h 上の面の高さ, plane [a, b, c] ななめの上の面 y = a + b x + c z, y0 下の面, see }
// E 辺の外向きの向きと位置 [nx, nz, e]・gx, gz 上の面のかたむき。箱・坂と同じ記録の形にして（hw, hd はまわりの四角）、高さを見る所は共通で使う
function makePoly(o) {
  let P = o.pts.map(p => [p[0], p[1]]), a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } if (a < 0) P.reverse();
  const xs = P.map(p => p[0]), zs = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), L = o.plane || [o.h, 0, 0], ys = P.map(p => L[0] + L[1] * p[0] + L[2] * p[1]), y0 = o.y0 || 0, hi = Math.max(...ys), lw = Math.min(...ys);
  const E = P.map((p, i) => { const q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l; return [nx, nz, nx * p[0] + nz * p[1]]; });
  return { k: 3, P, E, L, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2, c: 1, s: 0, yaw: 0, ta: lw, tb: hi, ba: y0, bb: y0, flat: !L[1] && !L[2], h: hi, lo: y0, x0, x1, z0, z1, ledge: false, bounce: 0, slide: false, see: !!o.see, q: 0 };
}
const polyIn = (c, x, z, m) => { if (x < c.x0 - m || x > c.x1 + m || z < c.z0 - m || z > c.z1 + m) return false; for (const e of c.E) if (e[0] * x + e[1] * z - e[2] > m) return false; return true; };
const polyTop = (c, x, z) => c.flat ? c.h : clamp(c.L[0] + c.L[1] * x + c.L[2] * z, c.ta, c.h);
// 多角形の柱から体を押し出す。ななめの上の面は、y+0.4 より高い所だけを切り出して壁にする
const _pc = [];
function polyPush(c, p, r, y, hh) {
  if (c.h <= y + .4 || c.ba >= y + hh || p.x < c.x0 - r || p.x > c.x1 + r || p.z < c.z0 - r || p.z > c.z1 + r) return;
  let P = c.P;
  if (!c.flat && c.ta < y + .4) { _pc.length = 0; const f = q => c.L[0] + c.L[1] * q[0] + c.L[2] * q[1] - y - .4; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], u = f(a), v = f(b); if (u >= 0) _pc.push(a); if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); _pc.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } P = _pc; if (P.length < 3) return; }
  let inside = true, best = 1e9, bx = 0, bz = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz; if (l2 < 1e-9) continue; if ((p.x - a[0]) * dz - (p.z - a[1]) * dx > 0) inside = false; const t = clamp(((p.x - a[0]) * dx + (p.z - a[1]) * dz) / l2, 0, 1), qx = a[0] + dx * t, qz = a[1] + dz * t, d = Math.hypot(p.x - qx, p.z - qz); if (d < best) { best = d; bx = qx; bz = qz; } }
  let nx, nz;
  if (!inside) { if (best >= r || best < 1e-6) return; nx = (p.x - bx) / best; nz = (p.z - bz) / best; }
  else {   // 中に入ってしまった：近い辺から順に、出た先が ほかの柱の中でない所へ（となりの柱との つなぎ目へは押さない）
    const L = P.map((a, i) => { const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, ex = dz / l, ez = -dx / l; return [ex * (a[0] - p.x) + ez * (a[1] - p.z), ex, ez]; }).sort((a, b) => a[0] - b[0]), NB0 = NB.slice(), q0 = L.find(e => !insideSolid({ x: p.x + e[1] * (e[0] + .06), y: y + .45, z: p.z + e[2] * (e[0] + .06) })) || L[0]; NB.length = 0; NB.push(...NB0);
    nx = q0[1]; nz = q0[2]; bx = p.x + nx * q0[0]; bz = p.z + nz * q0[0];
  }
  p.x = bx + nx * r; p.z = bz + nz * r; pushC = c; pushNx = nx; pushNz = nz;
}
// 試合の舞台の柵の外へ出さない（m：柵までの余白）。出ていたら もどして true。四角でない舞台は STG.at.bound。1人用では何もしない
function fenceIn(p, m) {
  if (mode === 'solo') return false; if (STG.at.bound) return STG.at.bound(p, m);
  const e = A - m, x = clamp(p.x, -e, e), z = clamp(p.z, -e, e), hit = x !== p.x || z !== p.z; p.x = x; p.z = z; return hit;
}
function addShape(o, k) { const c = makeCol(o, k); colliders.push(c); colGridAdd(c); return c; }
function addCol(cx, cz, w, d, h) { return addShape({ x: cx, z: cz, w, d, h }, 0); }
function addLadder(o) { const c = makeCol(Object.assign({ d: .2 }, o), 2); ladders.push(c); return c; }
function removeCol(c) {
  if (c.k === 2) { const i = ladders.indexOf(c); if (i >= 0) ladders.splice(i, 1); return; }
  const i = colliders.indexOf(c); if (i < 0) return; colliders.splice(i, 1);
  for (let i = Math.floor(c.x0 / COL_CELL); i <= Math.floor(c.x1 / COL_CELL); i++) for (let j = Math.floor(c.z0 / COL_CELL); j <= Math.floor(c.z1 / COL_CELL); j++) {
    const a = colGrid.get(cellKey(i, j)), n = a ? a.indexOf(c) : -1; if (n >= 0) a.splice(n, 1);
  }
}
// 当たりを入れかえる（1人用の世界と試合の舞台）
function setCols(list, lads) { colliders.length = 0; ladders.length = 0; colGrid.clear(); for (const c of list) { colliders.push(c); colGridAdd(c); } if (lads) ladders.push(...lads); }
// 四角（x0..x1, z0..z1）にかかるマスの当たり。同じ当たりは1回だけ。返す配列は使い回すので、すぐに使う
function colNear(x0, z0, x1, z1) {
  NB.length = 0; const q = ++colQ;
  for (let i = Math.floor(x0 / COL_CELL); i <= Math.floor(x1 / COL_CELL); i++) for (let j = Math.floor(z0 / COL_CELL); j <= Math.floor(z1 / COL_CELL); j++) {
    const a = colGrid.get(cellKey(i, j)); if (a) for (const c of a) if (c.q !== q) { c.q = q; NB.push(c); }
  }
  return NB;
}
// 当たりの中の座標（lx よこ・lz 奥行き）と、その所の上の面・下の面
let LX = 0, LZ = 0;
function toLocal(c, x, z) { const dx = x - c.cx, dz = z - c.cz; LX = dx * c.c - dz * c.s; LZ = dx * c.s + dz * c.c; }
const colK = (c, lz) => clamp((lz + c.hd) / (2 * c.hd), 0, 1);
const topAt = (c, lz) => c.flat ? c.ta : c.ta + (c.tb - c.ta) * colK(c, lz);
const botAt = (c, lz) => c.flat ? c.ba : c.ba + (c.bb - c.ba) * colK(c, lz);
// 足もとの高さ：y から 0.4 までは登れる。gHit は立っている当たり（なければ null。跳ね台・滑る坂を見る）
let gHit = null;
function groundAt(x, z, y) {
  let g = 0; gHit = null;
  for (const c of colNear(x - .15, z - .15, x + .15, z + .15)) {
    if (c.k === 3) { if (!polyIn(c, x, z, .15)) continue; const t = polyTop(c, x, z); if (t <= y + .4 && t > g) { g = t; gHit = c; } continue; }
    toLocal(c, x, z); if (Math.abs(LX) > c.hw + .15 || Math.abs(LZ) > c.hd + .15) continue;
    const t = topAt(c, LZ); if (t <= y + .4 && t > g) { g = t; gHit = c; }
  }
  return g;
}
// ふちの先がどれだけ低いか（敵がふちで止まるため）：足もとが y の者から見て、(x, z) の床が何m下にあるか。壁や手すりの中・同じ高さより上は 0
function dropAt(x, z, y) { return insideSolid({ x, y: y + .7, z }) ? 0 : Math.max(0, y - groundAt(x, z, y + 1)); }
// 頭の上：足もと（y）より 0.4 上にある下の面のうち、いちばん低いもの。なければ Infinity
function ceilAt(x, z, y) {
  let m = Infinity;
  for (const c of colNear(x, z, x, z)) {
    if (c.lo <= y + .4 && c.flat) continue;
    if (c.k === 3) { if (c.ba > y + .4 && c.ba < m && polyIn(c, x, z, 0)) m = c.ba; continue; }
    toLocal(c, x, z); if (Math.abs(LX) > c.hw || Math.abs(LZ) > c.hd) continue;
    const b = botAt(c, LZ); if (b > y + .4 && b < m) m = b;
  }
  return m;
}
// 体（足もと y・高さ hh・半径 r）を当たりの外へ押し出す。押した当たりと外向きの向きを pushC・pushNx/pushNz に残す（よじ登り）
// 上の面が y+0.4 より高く、下の面が y+hh より低い所だけが壁（坂は、その条件の奥行きの範囲だけ）
// ガイドつきの滑り台の速さ（2026-12-31。Claude が決めた）：flat 平らな所の速さ・steep 坂の急さ1あたり・min/max・up/down 速さが変わる早さ・side よこの速さの上限・pull まん中（スティックの所）へ寄る強さ・over 切れ目の先に下りる距離・boost 金の輪の加速
const RIDE = { flat: 9.5, steep: 28, min: 8, max: 21, up: 1.5, down: .9, side: 8, pull: 6, over: 2.6, boost: 5 };
const CRAWL_H = .8, BODY_H = 1.6;   // ほふくの高さ・立っている高さ（角の先まで）
let pushC = null, pushNx = 0, pushNz = 0;
function pushOut(p, r, y, hh) {
  hh = hh || CRAWL_H; pushC = null;
  for (const c of colNear(p.x - r, p.z - r, p.x + r, p.z + r)) {
    if (c.k === 3) { polyPush(c, p, r, y, hh); continue; }
    let lo = -c.hd, hi = c.hd;
    if (c.flat) { if (c.ta <= y + .4 || c.ba >= y + hh) continue; }
    else {
      // 上の面・下の面は奥行きの1次式なので、壁になる所は奥行きの1つの範囲になる
      const cut = (a, b, v, above) => {   // a（-側）→ b（+側）の高さが v より上（above）／下の所だけ残す
        if (a === b) { if (above ? a <= v : a >= v) lo = hi; return; }
        const t = -c.hd + (v - a) / (b - a) * 2 * c.hd;
        if ((b > a) === above) lo = Math.max(lo, t); else hi = Math.min(hi, t);
      };
      cut(c.ta, c.tb, y + .4, true); cut(c.ba, c.bb, y + hh, false);
      if (lo >= hi) continue;
    }
    toLocal(c, p.x, p.z); let lx = LX, lz = LZ;
    const nx = clamp(lx, -c.hw, c.hw), nz = clamp(lz, lo, hi);
    let ex = lx - nx, ez = lz - nz; const d2 = ex * ex + ez * ez;
    if (d2 >= r * r) continue;
    if (d2 > 1e-6) { const d = Math.sqrt(d2); ex /= d; ez /= d; lx = nx + ex * r; lz = nz + ez * r; }
    else {
      const L = lx + c.hw, R = c.hw - lx, B = lz - lo, T = hi - lz, m = Math.min(L, R, B, T);
      if (m === L) { lx = -c.hw - r; ex = -1; ez = 0; } else if (m === R) { lx = c.hw + r; ex = 1; ez = 0; } else if (m === B) { lz = lo - r; ex = 0; ez = -1; } else { lz = hi + r; ex = 0; ez = 1; }
    }
    p.x = c.cx + lx * c.c + lz * c.s; p.z = c.cz - lx * c.s + lz * c.c;
    pushC = c; pushNx = ex * c.c + ez * c.s; pushNz = -ex * c.s + ez * c.c;
  }
}
function insideSolid(p) {
  for (const c of colNear(p.x, p.z, p.x, p.z)) {
    if (p.y >= c.h || p.y < c.lo) continue;
    if (c.k === 3) { if (polyIn(c, p.x, p.z, 0) && p.y < polyTop(c, p.x, p.z)) return true; continue; }
    toLocal(c, p.x, p.z); if (Math.abs(LX) < c.hw && Math.abs(LZ) < c.hd && p.y < topAt(c, LZ) && p.y >= botAt(c, LZ)) return true;
  }
  return false;
}
// 線（o から向き d へ max まで）が最初に当たりにぶつかる長さ（カメラ・光線）。高さ1より低い当たりは見ない
// 区画は線の通るマスを順にたどる。形は6つの面（よこ2・奥行き2・上・下）の内側として調べる
function rayCol(c, O, D, best) {
  if (c.k === 3) {
    let t0 = 0, t1 = best; const cut = (den, num) => { if (Math.abs(den) < 1e-9) return num >= 0; const t = num / den; if (den < 0) { if (t > t0) t0 = t; } else if (t < t1) t1 = t; return t0 <= t1; };
    for (const e of c.E) if (!cut(e[0] * D.x + e[1] * D.z, e[2] + .1 - e[0] * O.x - e[1] * O.z)) return best;
    if (!cut(D.y - c.L[1] * D.x - c.L[2] * D.z, c.L[0] + .1 - O.y + c.L[1] * O.x + c.L[2] * O.z) || !cut(-D.y, O.y - (c.ba === 0 ? -1 : c.ba - .1))) return best;
    return t0 > 0 && t0 < best ? t0 : best;
  }
  const dx = O.x - c.cx, dz = O.z - c.cz, ox = dx * c.c - dz * c.s, oz = dx * c.s + dz * c.c, vx = D.x * c.c - D.z * c.s, vz = D.x * c.s + D.z * c.c;
  const hw = c.hw + .1, hd = c.hd + .1, k = (c.tb - c.ta) / (2 * c.hd), kb = (c.bb - c.ba) / (2 * c.hd);
  const bot = c.ba === 0 && c.bb === 0 ? -1 : c.ba + kb * c.hd - .1;
  // 面：n・p <= e（p は よこ・高さ・奥行き）
  const P = [[1, 0, 0, hw], [-1, 0, 0, hw], [0, 0, 1, hd], [0, 0, -1, hd], [0, 1, -k, c.ta + k * c.hd + .1], [0, -1, kb, -bot]];
  let t0 = 0, t1 = best;
  for (const [a, b, e, f] of P) {
    const den = a * vx + b * D.y + e * vz, num = f - (a * ox + b * O.y + e * oz);
    if (Math.abs(den) < 1e-9) { if (num < 0) return best; continue; }
    const t = num / den;
    if (den < 0) { if (t > t0) t0 = t; } else if (t < t1) t1 = t;
    if (t0 > t1) return best;
  }
  return t0 > 0 && t0 < best ? t0 : best;
}
// skip：1 道にそった滑り台（sl）を見ない（カメラ。らせんの上の周や壁で、カメラが寄りすぎないように）・2 細い物（see）も見ない（カメラの距離）
function segHit(o, d, max, skip) {
  let best = max; const q = ++colQ;
  let i = Math.floor(o.x / COL_CELL), j = Math.floor(o.z / COL_CELL);
  const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1, ax = Math.abs(d.x), az = Math.abs(d.z);
  const tdx = ax > 1e-9 ? COL_CELL / ax : Infinity, tdz = az > 1e-9 ? COL_CELL / az : Infinity;
  let tx = ax > 1e-9 ? (d.x > 0 ? (i + 1) * COL_CELL - o.x : o.x - i * COL_CELL) / ax : Infinity;
  let tz = az > 1e-9 ? (d.z > 0 ? (j + 1) * COL_CELL - o.z : o.z - j * COL_CELL) / az : Infinity;
  for (let n = 0; n < 4096; n++) {
    const a = colGrid.get(cellKey(i, j));
    if (a) for (const c of a) if (c.q !== q) { c.q = q; if (c.h >= 1 && !(skip && (c.sl || (skip > 1 && c.see)))) best = rayCol(c, o, d, best); }
    const tn = Math.min(tx, tz); if (tn > best) break;
    if (tx < tz) { i += si; tx += tdx; } else { j += sj; tz += tdz; }
  }
  return best;
}

// ---------- world ----------
// 動かない舞台の物を、材質ごとに1つの形にまとめる（2026-12-27。箱や牌を1つずつ描くと約270回になっていた）。色は点の色にうつすので、色ちがいも1つになる
function bakeWorld(from) {
  const src = scene.children.filter(o => !from.has(o) && !o.isLight), G = new Map(), v = V3(0, 0, 0), nm = new THREE.Matrix3();
  for (const root of src) {
    root.updateMatrixWorld(true);
    root.traverse(m => {
      if (!m.isMesh) return; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; nm.getNormalMatrix(m.matrixWorld);
      const L = Array.isArray(m.material) ? m.geometry.groups.map(q => [m.material[q.materialIndex], q.start, q.count]) : [[m.material, 0, P.count]];
      for (const [t, a, n] of L) {
        const k = [t.map ? t.map.uuid : '', t.roughness, t.metalness, t.side, m.castShadow, m.receiveShadow, !!root.userData.base].join(); let q = G.get(k); if (!q) G.set(k, q = { t, m, base: !!root.userData.base, p: [], n: [], u: [], c: [] });
        for (let i = a; i < a + n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); q.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); q.n.push(v.x, v.y, v.z); q.u.push(U.getX(i), U.getY(i)); q.c.push(t.color.r, t.color.g, t.color.b); }
      }
    });
  }
  for (const root of src) { scene.remove(root); root.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); }
  for (const q of G.values()) {
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', q.p, 3], ['normal', q.n, 3], ['uv', q.u, 2], ['color', q.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    const t = q.t.clone(); t.map = q.t.map; t.color.set(0xffffff); t.vertexColors = true; const o = new THREE.Mesh(g, t); o.castShadow = q.m.castShadow; o.receiveShadow = q.m.receiveShadow; o.userData.base = q.base; scene.add(o);
  }
}
function buildWorld() {
  const kraft = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#c99f68'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '90,60,30' : '255,236,205'},${Math.random() * .13})`; x.fillRect(Math.random() * w, Math.random() * h, rnd(1, 7), rnd(1, 3)); }
    x.strokeStyle = 'rgba(110,75,40,.16)'; x.lineWidth = 2;
    for (let y = 0; y < h; y += 16) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
  }, [8, 8]);
  const floor = new THREE.Mesh(BX(2 * A + 2, 0.2, 2 * A + 2), M(0xffffff, { map: kraft }));
  floor.position.y = -0.1; floor.receiveShadow = true; scene.add(floor);
  const wood = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#a8784a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(${Math.random() < .5 ? '80,50,25' : '210,170,120'},${rnd(.08, .25)})`; x.lineWidth = rnd(1, 4); const y = Math.random() * h; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + rnd(-8, 8), w * .7, y + rnd(-8, 8), w, y); x.stroke(); }
  }, [6, 6]);
  const desk = new THREE.Mesh(BX(160, 2, 160), M(0xffffff, { map: wood, roughness: .6 }));
  desk.position.y = -1.21; desk.receiveShadow = true; scene.add(desk);
  // base：タイトルやホームでも残す、舞台の土台（床・机・外側の壁・ものさし・机の上の遠くの小物）
  floor.userData.base = desk.userData.base = true;

  // cardboard
  const cardTex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#b98a52'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(80,50,20,.14)'; for (let i = 0; i < w; i += 8) x.fillRect(i, 0, 3, h); x.fillStyle = 'rgba(255,230,190,.25)'; x.fillRect(0, 0, w, 6); }, [4, 1]);
  const card = M(0xffffff, { map: cardTex, roughness: .9 });
  const cardWall = (cx, cz, w, d, h) => { addCol(cx, cz, w, d, h); return add(new THREE.Mesh(BX(w, h, d), card), cx, h / 2, cz); };
  for (const m of [cardWall(0, -A - 0.4, 2 * A + 1.6, 0.8, 1.8), cardWall(0, A + 0.4, 2 * A + 1.6, 0.8, 1.8),
    cardWall(-A - 0.4, 0, 0.8, 2 * A, 1.8), cardWall(A + 0.4, 0, 0.8, 2 * A, 1.8)]) m.userData.base = true;
  cardWall(-3, -12.5, 6, 0.5, 2.6); cardWall(-6.25, -11, 0.5, 3.5, 2.6);
  cardWall(16, 4, 0.5, 6, 2.3);

  // mahjong tiles
  tileWall(-7, 6, 5, 2, 'x', 0);
  tileWall(8, -5, 5, 2, 'z', -Math.PI / 2);
  tileWall(-10, -6, 4, 1, 'x', Math.PI);
  tileWall(5, 12, 3, 1, 'z', Math.PI / 2);
  tileWall(-16, 14, 3, 2, 'z', Math.PI / 2);
  flatTile(-2, 9); flatTile(12, 6); flatTile(-17, -3); flatTile(4, -16);

  // pencils
  pencil(9, 8, 9, 'x', 0xf2c230);
  pencil(-15, -14, 8, 'z', 0x2e63b8);
  pencil(13, -15, 8, 'x', 0x2f9a57);

  // ruler
  const rulerTex = canvasTex(512, 64, (x, w, h) => { x.fillStyle = '#e9cf98'; x.fillRect(0, 0, w, h); x.strokeStyle = '#5a4224'; for (let i = 0; i <= 120; i++) { const X = 8 + i * 4; x.lineWidth = 1.2; x.beginPath(); x.moveTo(X, 0); x.lineTo(X, i % 10 ? (i % 5 ? 12 : 20) : 30); x.stroke(); } x.fillStyle = '#5a4224'; x.font = '700 14px sans-serif'; for (let i = 0; i <= 12; i++) x.fillText(i, 5 + i * 40, 46); });
  add(new THREE.Mesh(BX(13, 0.28, 1.6), [M(0xe0c48c), M(0xe0c48c), M(0xffffff, { map: rulerTex, roughness: .5 }), M(0xe0c48c), M(0xe0c48c), M(0xe0c48c)]), 0, 0.14, 1).userData.base = true;
  addCol(0, 1, 13, 1.6, 0.28);

  // toy blocks
  [[14, 13, 0xd33a2c], [15.5, 13, 0x2e63b8], [14.75, 14.5, 0xf2c230], [-14, 6, 0x2f9a57], [-12.6, 6, 0xd33a2c]].forEach(([x, z, c]) => { add(new THREE.Mesh(BX(1.4, 1.4, 1.4), M(c, { roughness: .55 })), x, 0.7, z); addCol(x, z, 1.4, 1.4, 1.4); });
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.4, 3), M(0x2f9a57, { roughness: .55 }));
  roof.rotation.set(0, 0, Math.PI / 2); roof.rotation.order = 'ZXY'; add(roof, 14.75, 1.85, 14.5);

  // eraser
  add(new THREE.Mesh(BX(2.4, 1, 1.3), M(0xf5f5f0, { roughness: .9 })), -4, 0.5, 15);
  add(new THREE.Mesh(BX(1.3, 1.06, 1.36), M(0x2e63b8, { roughness: .8 })), -3.7, 0.5, 15);
  addCol(-4, 15, 2.4, 1.3, 1);

  // trees
  [[-19, -19], [19, 19], [-19, 9], [19, -9], [3, -9]].forEach(([x, z]) => {
    const g = new THREE.Group();
    add(new THREE.Mesh(new THREE.CylinderGeometry(.15, .2, 1, 8), M(0x6b4423)), 0, .5, 0, g);
    add(new THREE.Mesh(new THREE.ConeGeometry(1, 1.6, 10), M(0x3f8f3a, { roughness: .9 })), 0, 1.5, 0, g);
    add(new THREE.Mesh(new THREE.ConeGeometry(.75, 1.3, 10), M(0x4fa847, { roughness: .9 })), 0, 2.3, 0, g);
    g.position.set(x, 0, z); scene.add(g); addCol(x, z, .8, .8, 2.6);
  });

  // background props on the desk
  const n0 = scene.children.length;
  const books = [[0x8a2a1e, 9], [0x1b2b55, 8], [0x2f6b3a, 9.5]];
  books.forEach(([c, w], i) => add(new THREE.Mesh(BX(w, 2.2, 13), M(c, { roughness: .7 })), -36 + i * .3, 1.1 + i * 2.2, -30 + i * .5));
  add(new THREE.Mesh(new THREE.CylinderGeometry(4, 3.6, 9, 24, 1, true), M(0x3a6fb0, { side: THREE.DoubleSide, roughness: .4 })), 36, 4.5, -28);
  for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, 13, 6), M(pick([0xf2c230, 0xd33a2c, 0x2e63b8, 0x2f9a57]))); p.rotation.z = rnd(-.25, .25); p.rotation.x = rnd(-.2, .2); add(p, 36 + rnd(-2, 2), 9, -28 + rnd(-2, 2)); }
  add(new THREE.Mesh(BX(14, 0.6, 10), M(0xf7f3ea, { roughness: .9 })), 34, 0.3, 30);
  for (const o of scene.children.slice(n0)) o.userData.base = true;
}

const ivory = M(0xf6f1e2, { roughness: .35 }), tileBack = M(0xf2b632, { roughness: .4 });
const faceCache = {};
const KINDS = ['東', '南', '西', '北', '中', '發', 'm1', 'm5', 'm9', 'p3', 'p5', 's2', 's4'];
function faceMat(k) {
  if (faceCache[k]) return faceCache[k];
  const tex = canvasTex(128, 176, (x, w, h) => {
    x.fillStyle = '#f8f4e8'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const F = s => `800 ${s}px "M PLUS Rounded 1c", sans-serif`;
    if (k.length === 1) { x.fillStyle = k === '中' ? '#c8281e' : k === '發' ? '#1e7b3c' : '#1d2d6e'; x.font = F(100); x.fillText(k, w / 2, h / 2 + 4); }
    else if (k[0] === 'm') { x.fillStyle = '#1d2d6e'; x.font = F(56); x.fillText('一二三四五六七八九'[+k[1] - 1], w / 2, 52); x.fillStyle = '#c8281e'; x.font = F(64); x.fillText('萬', w / 2, 124); }
    else if (k[0] === 'p') {
      const pts = k[1] === '3' ? [[.25, .2], [.5, .5], [.75, .8]] : [[.28, .22], [.72, .22], [.5, .5], [.28, .78], [.72, .78]];
      for (const [px, py] of pts) { const cx = px * w, cy = py * h * .9 + h * .05; [['#1d5fa8', 20], ['#f8f4e8', 13], ['#c8281e', 7]].forEach(([c, r]) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }); }
    } else {
      const n = +k[1];
      for (let i = 0; i < n; i++) { const cx = w / 2 + (i % 2 ? 22 : -22), cy = 52 + Math.floor(i / 2) * 70; x.fillStyle = '#1e7b3c'; x.fillRect(cx - 7, cy - 28, 14, 56); x.fillStyle = '#f8f4e8'; x.fillRect(cx - 7, cy - 2, 14, 4); }
    }
    x.strokeStyle = '#e0d6bb'; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8);
  });
  return faceCache[k] = M(0xffffff, { map: tex, roughness: .35 });
}
const TW = 1.15, TH = 1.55, TD = 0.85;
const gIv = BX(TW - .05, TH - .05, TD * .65), gBk = BX(TW - .05, TH - .05, TD * .35);
function tile(k) {
  const g = new THREE.Group(), f = faceMat(k);
  const iv = new THREE.Mesh(gIv, [ivory, ivory, ivory, ivory, f, ivory]); iv.position.z = TD * .175;
  const bk = new THREE.Mesh(gBk, tileBack); bk.position.z = -TD * .325;
  g.add(iv, bk); return shadowAll(g);
}
function tileWall(cx, cz, n, rows, along, face) {
  const len = n * TW;
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const t = tile(pick(KINDS)), o = -len / 2 + TW * (i + .5);
    t.position.set(along === 'x' ? cx + o : cx, TH * (j + .5), along === 'x' ? cz : cz + o);
    t.rotation.y = face; scene.add(t);
  }
  if (along === 'x') addCol(cx, cz, len, TD, rows * TH); else addCol(cx, cz, TD, len, rows * TH);
}
function flatTile(x, z) { const t = tile(pick(KINDS)); t.rotation.x = -Math.PI / 2; t.position.set(x, TD / 2, z); scene.add(t); addCol(x, z, TW, TH, TD); }
function pencil(cx, cz, len, along, color) {
  const g = new THREE.Group(), r = .45;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), M(color, { roughness: .45 })));
  const woodC = new THREE.Mesh(new THREE.ConeGeometry(r, 1.3, 6), M(0xe8c08a)); woodC.position.y = len / 2 + .65; g.add(woodC);
  const lead = new THREE.Mesh(new THREE.ConeGeometry(r * .34, .42, 6), M(0x2b2b2b, { roughness: .4 })); lead.position.y = len / 2 + 1.3 - .2; g.add(lead);
  const fer = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.03, r * 1.03, .5, 12), M(0xc9ced6, { metalness: .7, roughness: .3 })); fer.position.y = -len / 2 - .25; g.add(fer);
  const er = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .6, 12), M(0xf29ab0)); er.position.y = -len / 2 - .8; g.add(er);
  if (along === 'x') g.rotation.z = -Math.PI / 2; else g.rotation.x = Math.PI / 2;
  g.position.set(cx, r, cz); scene.add(shadowAll(g));
  const L = len + 2.4;
  if (along === 'x') addCol(cx, cz, L, .9, .9); else addCol(cx, cz, .9, L, .9);
}

// ---------- 武器（種類×属性）と装備 ----------
// 武器の種類：動き・リーチ・速さを決める（モーションはこの単位で作る）。数字はすべて仮
// bars：そうび画面の4本の棒（こうげき・はやさ・リーチ・まもり）。wip：まだ作っていない。box：宝箱でしか手に入らない
const WT = {
  none: { name: '素手', dmg: 4, range: 1.35, arc: 90, startup: .07, active: .08, recovery: .16, kb: 1.6, lunge: 2.2, bars: [1, 5, 1, 2], skill: 'tackle', sp: 'belly',
    role: '武器を持たずに羽でたたく。威力は弱い' },
  sword: { name: '片手剣＋盾', dmg: 8, range: 2.1, arc: 80, startup: .12, active: .1, recovery: .24, kb: 2.2, lunge: 2.4, bars: [3, 3, 3, 3], act: 'guard', grd: { take: 0, sta: 2.2, min: 8, kb: .35 }, skill: 'wave', sp: 'crown',
    role: '剣と盾で、なんでもできる基本の武器。3段の連続斬り、ためて突き、武器ボタンで盾ガード（ガード中に攻撃でカウンター）' },
  onehand: { name: '片手剣', wip: true, role: '盾を持たない片手剣（作るかどうかは保留中。双剣と役割が近いため）' },
  great: { name: '大剣', dmg: 21, range: 2.7, arc: 110, startup: .4, active: .14, recovery: .52, kb: 9, lunge: 3.4, bars: [5, 1, 4, 3], act: 'guard', grd: { take: .4, sta: 1.2, min: 5, kb: .5 }, skill: 'whirl', sp: 'gaia', two: true, heavy: true,
    role: '両手で持つ重い剣。出は遅いが威力とふっとばしが大きく、振りかぶりの後半はひるまない。けさ斬り→横なぎ→斬り上げの3段、ためて渾身の振り下ろし（ためきると地面に衝撃波）。武器ボタンで刃の腹を前に向けてガード（ダメージを減らす）。走りよる攻撃は、銃の弾では止まらない' },
  // 双剣：1回ずつは弱くて速い。spd：歩く速さの倍率、kbTake：受けたふっとばしの倍率（ふっとびに弱い）、gk：当てたときの技ゲージの倍率（当たる数が多いので）
  dual: { name: '双剣', dmg: 4, range: 1.9, arc: 120, startup: .06, active: .06, recovery: .14, kb: 1.2, lunge: 3, bars: [2, 5, 2, 2], act: 'step', skill: 'fang', sp: 'cross', spd: 1.08, kbTake: 1.3, gk: .5,
    role: '左右の手に1本ずつ持つ、反った片刃の短い剣。1回ずつは弱いが速く、動きが軽い（ふっとびには弱い）。右→左→交差→回って2回→八の字の斬り下げの5段、ためてその場で連続斬り。武器ボタンでステップ（攻撃の途中からも出せる）。相手の攻撃が当たる直前にステップすると「見切り」で、すぐ攻撃すると斬り抜けて反撃する' },
  // 槍（2026-12-31。docs/battle.md の 3）：両手（two）。穂先で当てると強く（tip：武器の先の近く）、近すぎると弱い（SPR）。act 'sweep'：武器ボタンで はらい（近い相手と弾をはじく）
  spear: { name: '槍', dmg: 9, range: 3.2, arc: 34, startup: .16, active: .08, recovery: .26, kb: 2.4, lunge: 2.2, bars: [3, 3, 4, 2], act: 'sweep', skill: 'lance', sp: 'rain', two: true,
    role: '両手で持つ長い槍。剣より遠くから突ける。穂先で当てると強く、近すぎると弱い。突き→突き→横なぎ→踏みこみ突きの4段、ためると一直線に突進して相手をつらぬく。とても近い相手は柄で押し返す。武器ボタンの「はらい」は、槍を回して近い相手と飛んでくる弾をはじく（スタミナを使う）' },
  // ハンマー（2026-12-31）：いちばん遅く重い。リーチは短い。最後の一撃で相手を ぺちゃんこにする（FLAT 秒、動きが遅い）。act 'bat'：武器ボタンで弾を打ち返す
  hammer: { name: 'ハンマー', dmg: 24, range: 2.3, arc: 120, startup: .46, active: .14, recovery: .6, kb: 9, lunge: 2.4, bars: [5, 1, 2, 3], act: 'bat', skill: 'blocks', sp: 'stamp', two: true, heavy: true, spd: .92,
    role: '両手で持つ大きなハンマー。いちばん遅くて重い。リーチは短い。横ふり→返し→振り下ろしの3段で、最後の一撃が当たると相手は1秒「ぺちゃんこ」になって動きが遅くなる。ためるほど頭が大きくなり、目の前を広くたたきつぶす。武器ボタンの「打ち返し」は、飛んでくる弾に合わせて振ると、撃った相手へ打ち返せる。走りよる攻撃は、銃の弾では止まらない' },
  staff: { name: '魔法の杖', dmg: 8, range: 12, arc: 30, startup: .1, active: .05, recovery: .25, kb: 2, lunge: 0, bars: [4, 2, 5, 1], act: 'warp', skill: 'circle', sp: 'star', two: true, ranged: true, knead: true, chargeT: 1.65, aim: 16, cone: .5, near: 2.1, kbTake: 1.05,
    role: '長押しで魔法を練って飛ばす杖。練るほど大きく強い玉になり、体くらいまで育てると、はじけて まわりも巻きこむ。練らない火花は弱い。練った玉は持ったまま歩けるが、ひるむと消える。スキルボタンの「ワープ」でスティックの向きへ瞬間移動（練った玉は消えない）、武器ボタンで「魔法陣」を出す（技ゲージを1つ使う）。近づかれると弱いので、はなれて戦う' },
  // グローブ（2026-12-18 作者と決めた。企画書「グローブの技」）：両手の大きな拳で殴る。リーチはいちばん短いが、当てると相手が長めにのけぞり（stg：ひるむ秒）、
  // ガードを早く崩す（gbk：ガードで受けたときに減るスタミナの倍率）。ためている間はひるまない（chArmor）。act 'grab'：武器ボタンでつかみ投げ（ガードしていても入る）。
  // rushFar：ロック中のダッシュ攻撃で走りよれる距離（ほかの武器は STA.rushFar。遠くの武器にやられっぱなしにならないように長い）
  glove: { name: 'グローブ', dmg: 4, range: 1.6, arc: 100, startup: .05, active: .05, recovery: .12, kb: 1.3, lunge: 3, bars: [3, 5, 1, 2], act: 'grab', skill: 'rpunch', sp: 'giga', spd: 1.03, gk: .55, stg: .26, gbk: 1.8, chArmor: true, rushFar: 11.5,
    role: '両手にはめる大きな拳。リーチはいちばん短いが、当てると相手が長めにのけぞり、ガードも早く崩せる。ジャブ→ストレート→フック→ボディ→連打→アッパーの6段、ためると相手のガードを崩す大ぶりのストレート（ためている間はひるまない）、ジャンプ攻撃は真下へのたたきつけ、ロック中は遠くからでも突っこんで殴る。武器ボタンでつかみ投げ（ガードしていても入る）' },
  // 銃（ブラスター）：片手で持つ光線銃。弾は本当に飛ぶ（よけられる）。act 'reload'：武器ボタンでリロード。mag 弾の数、rl リロードの秒数、
  // aim：撃つ相手をさがす距離、cone：ロックしていないとき相手のほうへ寄せる角度（ラジアン）、near：この距離より近い相手には銃でなぐる
  gun: { name: '銃', dmg: 3, range: 13, arc: 30, startup: .06, active: .05, recovery: .2, kb: 1, lunge: 0, bars: [2, 4, 5, 1], act: 'reload', skill: 'spread', sp: 'eight', mag: 15, rl: 1, aim: 15, cone: .5, near: 2.1, ranged: true,
    role: '片手で持つ光線銃（ブラスター）。弾は本当に飛ぶので、よければ当たらない。撃ちながら歩ける（遅くなる）。押すたびに1発、3発目は強い弾。ためるとつらぬく大きな弾（ためきると当たった所で爆発）。走りよってくる相手は、弾を当てると止まる（大剣とハンマーは止まらない）。近い相手には銃でなぐる。ダッシュ中か回避のすぐあとの攻撃でスライディング撃ち。弾は15発で、武器ボタンでリロード（空になると自動）' },
  sling: { name: 'パチンコ', dmg: 9, range: 12, arc: 30, startup: .1, active: .05, recovery: .3, kb: 2, lunge: 0, bars: [3, 3, 5, 2], act: 'fling', skill: 'marbles', sp: 'marble', two: true, ranged: true, chW: .45, aim: 16, cone: .5, near: 1.9, kbTake: 1.1,
    role: 'ビー玉を飛ばすパチンコ。玉は壁や床で1回はね返り、はね返った玉は威力 1.4倍で近くの相手へ向かう。続けて3発目は強い玉。長押しで引くほど速く強く、いっぱいまで引くと つらぬく。ジャンプ中は真下に撃って もう一度はね上がる。武器ボタンの「飛ぶ」で自分を玉にして飛び、壁では はね返る' },
  // ヨーヨー（2027-01-01。js/yoyo.js）：糸の先の円盤が当たる
  yoyo: { name: 'ヨーヨー', dmg: 9, range: 3.6, arc: 30, startup: .17, active: .05, recovery: .4, kb: 2, lunge: 0, bars: [3, 3, 4, 3], act: 'hook', skill: 'orbit', sp: 'mega', two: true, chW: .6, rushFar: 9,
    role: '糸の先の円盤で、少しはなれた所から戦う。まっすぐ投げて もどす → 横なぎ → たたきつけの3段。長押しで頭の上で回し、はなすと はなれた所で回りつづけて何度も当たる（ためきりは遠くて大きい）。ジャンプ中は体のまわりを たてに1周、ダッシュ攻撃は床をころがす。武器ボタンの「ひっかける」で、相手を引きよせる。壁や積み木に引っかけると、自分がそこへ飛んでいく' },
  // スナイパー：両手で持つ長い銃（two）。scope：ためるとスコープをのぞいて自分でねらう（ロックは効かない）。chargeT：ためきりまでの秒。spd：歩く速さの倍率
  // 1発ごとにボルトで弾を込める（MOVES の bolt）。弾は飛ばない「スコープ撃ち」と、ばらける「スコープなし」の弾（BUL の s）
  snipe: { name: 'スナイパー', dmg: 9, range: 22, arc: 20, startup: .05, active: .05, recovery: .3, kb: 3, lunge: 0, bars: [4, 1, 5, 1], act: 'reload', skill: 'trap', sp: 'sky', mag: 5, rl: 1.4, aim: 22, cone: .35, ranged: true, two: true, scope: true, chargeT: 1.5, spd: .92,
    role: '両手で持つ長い銃。押すたびに1発撃って、ボルトを引いて弾を込める（約0.8秒）。スコープなしの弾はばらけて威力も低い（近くの相手にも撃てる）。長押しでスコープをのぞき、攻撃の指をはなさずにすべらせて自分でねらい、はなすと撃つ（ロックは効かない。長くのぞくほど強く、ねらいもぶれにくい。のぞいている間は動けず、相手には赤い線が見える）。ダッシュ中の攻撃はうしろへ跳びながら1発。弾は5発で、武器ボタンでリロード' },
  // ロケットランチャー（宝箱武器。2026-12-17 作者と決めた）：両手で右の肩にかつぐ（two）。box：宝箱でしか手に入らない（そうびでは選べない）。
  // mag：弾の数（リロードなし。撃ちきったら元の武器へもどって消える）。noSk：ため・スキル・必殺技がない（ボタンを暗くする）。ロケットと爆風の数字は RKT
  rocket: { name: 'ロケットランチャー', dmg: 28, range: 19, arc: 20, startup: .14, active: .05, recovery: .8, kb: 12, lunge: 0, bars: [5, 1, 4, 1], box: true, mag: 3, aim: 19, cone: .45, ranged: true, two: true, noSk: true, spd: .8,
    role: '宝箱からまれに出る、右の肩にかつぐ太い筒。アイテム欄の4つ目のマスで持ち替えて、押すたびにロケットを1発（弾は3発・リロードなし。撃ちきると元の武器にもどって消える）。ロケットはおそめに飛び、当たるか地面・壁で爆発して、まわりをダウンさせる（近くで撃つと自分も巻きこまれる）。空中では ななめ下へ撃つ。持っている間は歩くのがおそく、ガード・ため・スキル・必殺技はない' },
};
// 属性：スキル攻撃で当てたとき、p の確率で効果が出る（必殺技は必ず出る。ふつうの攻撃では出ない）。
// 「なし」は効果がないかわりに少しだけ威力が高い（属性つきの上位互換にならないように）。雷・風・光・闇は、まだその属性の武器がない
const ELEM = {
  none: { name: 'なし', effect: null, p: 0, col: 0xffffff, note: '効果なし。そのかわり威力が少し高い' },
  fire: { name: '炎', effect: 'burn', p: .5, col: 0xffa040, note: 'スキルで当てると、ときどき燃やす（燃えている間、少しずつダメージ）' },
  ice: { name: '氷', effect: 'slow', p: .5, col: 0xbff3ff, note: 'スキルで当てると、ときどき相手の動きを遅くする' },
  thunder: { name: '雷', effect: 'shock', p: .35, col: 0xfff27a, note: 'スキルで当てると、ときどき少しのあいだしびれて動けなくする' },
  wind: { name: '風', effect: 'blast', p: 1, col: 0xc8ffd8, note: 'スキルで当てると、大きくふっとばす' },
  light: { name: '光', effect: 'blind', p: .3, col: 0xfffbe0, note: 'スキルで当てると、ときどき相手のロックオンを外す' },
  dark: { name: '闇', effect: 'drain', p: .4, col: 0xb48cff, note: 'スキルで当てると、ときどき与えたダメージの半分を回復する' },
};
// 効果ごとの見た目の色（当たったときの火花）
const EFX_COL = { burn: 0xff7a1a, slow: 0x9fe8ff, shock: 0xfff27a, blast: 0xc8ffd8, blind: 0xfffbe0, drain: 0xb48cff };
// 通信で受け取ってよい効果（drain は攻撃した側が自分で回復するので送らない）
const NET_EFX = ['burn', 'slow', 'shock', 'blast', 'blind'];
// スキルと必殺技は「武器についている技」。武器の種類ごとに基本の技を決め（WT の skill・sp）、名前のある1本ずつ（WEAPONS）で別の技に変えられる。数字は仮
// kind：動きのしくみ（Fighter.update・pose で分ける）、dur：技の長さ、t：当たる時刻、r：届く距離、arc：角度、snd：始めの音
// use：CPU が使う距離 [近い, 遠い, 1秒あたりの使いやすさ]（必殺技は [遠い]）
const SKILLS = {
  wave: { name: '飛ぶ斬撃', kind: 'shot', dur: .5, t: .22, snd: 'ready', use: [2.5, 10, .8], note: '剣から三日月の斬撃を飛ばす（炎はゆらめく炎の刃、氷は氷の結晶の刃）' },
  // はさみ牙（双剣）：目の前を2本ではさむように斬り、X の光がその場ではじける（飛ばない。近い相手だけ。2026-12-31 作者「斬撃を飛ばすのは片手剣だけ」）
  fang: { name: 'はさみ牙', kind: 'fang', dur: .56, t: .2, r: 2.5, arc: 120, dmg: 10, kb: 8, snd: 'swDual', use: [0, 2.6, 1.6], note: '左右の剣で目の前をはさみ斬る。X の光がはじけて、相手をふっとばす（近い相手だけ）' },
  whirl: { name: '回転斬り', kind: 'whirl', dur: .95, t: .25, r: 3.3, arc: 360, dmg: 14, kb: 10, snd: 'swGreatR', use: [0, 3, 2], note: '大剣ごと2回まわって、まわり全体を斬る' },
  // 散弾（銃）：扇形に n 発。近いほど多く当たる。属性の効果は1回だけ決めて、相手ごとに最初の1発で出す
  spread: { name: '散弾', kind: 'spread', dur: .55, t: .12, n: 5, ang: .36, dmg: 4, kb: 4, cw: .4, snd: 'ready', use: [0, 5.5, 1.4], note: '扇形に5発の弾を撃つ。近いほど多く当たり、相手をふっとばして距離を取る' },
  // しびれ罠（スナイパー）：足元に罠を置く（1羽に1つ。life 秒で消える）。arm 秒たつと動き出し、r より近づいた相手に電気が走ってしびれさせる（属性に関係なく）
  trap: { name: 'しびれ罠', kind: 'trap', dur: .6, t: .32, r: 1.7, dmg: 8, kb: 2, life: 12, arm: .6, snd: 'trap', use: [1.5, 6, .7], note: '足元に罠を置く。近づいた相手に電気が走り、少しのあいだしびれて動けなくなる（置けるのは1つ。12秒で消える）' },
  // ロケットパンチ（グローブ）：左（t）・右（t2）の順に両方のグローブを飛ばす（数字は RP。1つずつ）。当たると相手を引きよせて少しのけぞらせ、グローブはもどってくる
  rpunch: { name: 'ロケットパンチ', kind: 'rpunch', dur: .72, t: .14, t2: .25, snd: 'ready', use: [2.6, 9, 1], note: '左右のグローブを順に飛ばす。当たると相手を手前へ引きよせて少しのけぞらせ、グローブはもどってくる' },
  // 槍投げ（槍）：まっすぐ飛んで、当たった相手をつらぬく（out：行きの秒・spd 速さ）。刺さって stay 秒たつと手元へもどる（back の速さ。帰りも当たる＝dmg2）。飛んでいる間は攻撃できない
  lance: { name: '槍投げ', kind: 'lance', dur: 1.5, t: .24, spd: 24, out: .42, stay: .22, back: 27, r: .8, dmg: 7.5, kb: 3, dmg2: 4, kb2: 4, snd: 'swSpear', use: [2.4, 9.5, 1], note: '槍を投げて、当たった相手をつらぬく。刺さった所から手元へもどってきて、帰りも当たる' },
  blocks: { name: '積み木打ち', kind: 'blocks', dur: 1.0, t: .2, go: .52, spd: 17, ang: .24, r: .72, dmg: 9, kb: 7.5, life: 1.3, snd: 'swHam', use: [2.2, 8.5, 1], note: '床をたたいて積み木を3つ出し、前へ打ち飛ばす。近いほど たくさん当たる' },
  circle: { name: '魔法陣', kind: 'circle', dur: .5, t: .2, r: 3.3, arc: 360, dmg: 6, kb: 9, snd: 'magic', use: [0, 14, .4], note: '武器ボタンで出す（技ゲージ1つ）。足もとに8秒出る。出した時に まわりの相手を押しのけ、上にいる間は 魔法を練る速さが2倍になる' },
  marbles: { name: 'ビー玉ばらまき', kind: 'marbles', dur: .56, t: .2, r: 4.6, arc: 110, dmg: 5, kb: 3, snd: 'swStaff', use: [0, 5, .8], note: '前の床に ビー玉を12こ ばらまく（7秒）。踏んだ相手は すべって転ぶ。1回踏むと3つ なくなる' },
  orbit: { name: 'ぐるぐるヨーヨー', kind: 'orbit', dur: .56, t: .22, sec: 7, r: 1.9, arc: 360, dmg: 5, kb: 7, snd: 'swYo', use: [0, 6, .7], note: '小さいヨーヨー3つが、7秒 体のまわりを回る。さわった相手をはじき、飛んできた弾も受け止める。1回ごとに1つ割れる' },
  // ----- 属性の1本だけの形（2027-01-01。しくみは上の4つと同じで、起こることがちがう） -----
  // 火柱の槍（フレイムランス）：最初に当たった相手の所で止まり、刺さった所から火柱が上がる（つらぬかない。boom 火柱の半径）
  lanceF: { name: '火柱の槍', kind: 'lance', dur: 1.5, t: .24, spd: 24, out: .42, stay: .34, back: 27, r: .8, dmg: 6, kb: 2, dmg2: 2.5, kb2: 3, boom: 2.1, bdmg: 7.5, bkb: 7, snd: 'swSpear', use: [2.4, 9.5, 1], note: '槍を投げる。刺さった所から火柱が上がって、まわりの相手も燃やす。そのあと手元へもどる' },
  // 氷すべらし（フロストハンマー）：積み木のかわりに氷のかたまり3つ。床をすべって、壁で2回まではね返る
  blocksI: { name: '氷すべらし', kind: 'blocks', dur: 1.0, t: .2, go: .52, spd: 15.5, ang: .2, r: .8, dmg: 10, kb: 7, life: 1.5, ice: 2, snd: 'swHam', use: [2.2, 10, 1], note: '床をたたいて氷のかたまりを3つ出し、打ちすべらせる。床をすべって遠くまで行き、壁ではね返る' },
  // 月の魔法陣（クレセントロッド）：練る速さは同じ2倍。押しのける力は弱いが、上にいる間 体力が少しずつもどる（1秒に heal）
  circleM: { name: '月の魔法陣', kind: 'circle', dur: .5, t: .2, r: 3.3, arc: 360, dmg: 3, kb: 6, heal: 1.2, snd: 'magic', use: [0, 14, .4], note: '武器ボタンで出す（技ゲージ1つ）。足もとに8秒出る。上にいる間は 魔法を練る速さが2倍になり、体力も少しずつもどる' },
  // つむじ風のビー玉（ウイングスリング）：踏んだ相手は転ぶかわりに、つむじ風で上へ飛ばされる
  marblesW: { name: 'つむじ風のビー玉', kind: 'marbles', dur: .56, t: .2, r: 4.6, arc: 110, dmg: 5, kb: 12, wind: true, snd: 'swStaff', use: [0, 5, .8], note: '前の床に 風をとじこめたビー玉を12こ ばらまく（7秒）。踏んだ相手は つむじ風で吹き飛ぶ。1回踏むと3つ なくなる' },
  tackle: { name: '体当たり', kind: 'tackle', dur: .55, t: .16, r: 1.5, arc: 120, dmg: 7, kb: 7, snd: 'dash', use: [1.5, 4, 1.2], note: '前へ突進して頭からぶつかる' },
};
// 必殺技（2026-12-31 作り直し。しくみは js/specials.js）。ch：かまえの秒（1秒ごとに3段階）・fix：床の印が止まってから放つまでの秒・hit：発動から当たるまで・dur：ぜんぶの長さ
// len 届く距離・w 半分の幅か丸の半径・z と reach：跳んでいく技の、体からの遠さ（z 〜 z+reach）・back 当て終わってから動けるまで・use：CPU が使う距離 [遠い]。合計ダメージは どれも 45 前後（なしの属性は 1.1倍）
// 2027-01-01 作者「発動した後でも簡単に避けられる・範囲も長さも向きも放つ直前まで変えられたら」：fix .5 → .18・どれも広く・当たるまでを短く。よけやすさの表は tools/test/spdodge.js
const SPECIALS = {
  crown: { name: 'ビッグクラウン', kind: 'crown', ch: 3, fix: .18, hit: .2, dur: 4.2, len: 11, w: 1.9, dmg: 42, kb: 13, use: [10], note: '剣が11mの光の大剣になって、前へまっすぐ振り下ろす。長くて、放つ直前まで相手を追う' },
  gaia: { name: 'ガイアクラック', kind: 'gaia', ch: 3, fix: .18, hit: .12, dur: 4.3, len: 13, w: 2.1, n: 7, run: .4, dmg: 42, kb: 9, use: [11.5], note: '大剣を地面に突き刺すと、地割れが前へ走って大きな岩が次々に突き出る。いちばん遠くまで届く（足もとの床から出るので、高い所の相手には当たらない）' },
  // def：相手がいないときに出す遠さ・chase 竜巻が近い相手を追う速さ
  cross: { name: 'クロスストーム', kind: 'cross', ch: 3, fix: .18, hit: .26, dur: 4.8, len: 13, def: 6, w: 2.9, h: 5, chase: 2.2, n: 8, tick: .12, dmg: 3, fin: 17, kb: 12, use: [12], note: 'その場で2本を交差して斬ると、ねらった場所に斬撃の竜巻が出る。近い相手をゆっくり追いながら中へ吸いよせて8回斬り、最後にX の光がはじける' },
  giga: { name: 'ギガントナックル', kind: 'giga', ch: 3, fix: .18, hit: .2, dur: 4.1, len: 9, w: 2.1, size: 4.4, dmg: 42, kb: 15, use: [8], note: '巨大な光のこぶしで前を打ちぬく。幅が広く、ガードも崩す' },
  // ang：扇の半分の角度・r 光線の太さ・more：1羽に何本も当たったときの上のせ（近いほど強い）・steer 撃つ間も向きを直す速さ
  eight: { name: 'エイトレイ', kind: 'eight', ch: 3, fix: .18, hit: .1, dur: 4.3, len: 16, ang: .5, r: .4, steer: 1.6, n: 3, tick: .28, dmg: 12.5, more: .12, kb: 11, use: [12.5], note: '光の銃口が8つならんで、扇の形に3回いっせいに撃つ。撃っている間も向きを直せる。近いほど何本も当たる' },
  sky: { name: 'スカイピアス', kind: 'sky', ch: 3, fix: .18, hit: .3, dur: 4.1, len: 30, def: 10, w: 2.9, dmg: 42, kb: 11, use: [27], note: '空へ撃った光が、ねらった場所に太い柱になって落ちる。どこにいても届く' },
  // n：1列の本数・step 間の長さ・tick 1本ごとの間。1羽に2回まで当たる（dmg は1回分）
  rain: { name: 'ランスレイン', kind: 'rain', ch: 3, fix: .18, hit: .24, dur: 4.5, len: 14, w: 2.3, n: 8, tick: .065, dmg: 21, kb: 8, use: [12.5], note: '空に光の槍がならび、手前から奥へ順に降ってくる。上から降るので、高い所の相手にも当たる' },
  stamp: { name: 'ペンペンスタンプ', kind: 'stamp', ch: 3, fix: .18, hit: .42, dur: 4.9, z: 3.1, reach: 3.2, back: .8, len: 10, w: 4.1, dmg: 41, kb: 9, use: [8.6], note: 'ハンマーの頭が巨大になる。ねらった所へ跳んでいってたたきつけ、地面をペンペンマークの形にへこませる。当たると ぺちゃんこ' },
  star: { name: 'ビッグスター', kind: 'star', ch: 3, fix: .18, hit: .5, dur: 4.4, len: 17, def: 8, w: 4, dmg: 41, kb: 11, use: [16], note: '大きな星が、ねらった場所へ空から落ちて はじける。丸がいちばん大きい' },
  marble: { name: 'ギガマーブル', kind: 'marble', ch: 3, fix: .18, hit: .12, dur: 4.2, len: 15, w: 1.6, spd: 14.5, bend: 1, roll: 3, dmg: 41, dmg2: 12, kb: 11, use: [12.5], note: '巨大なビー玉を打ち出す。近い相手の方へ少し曲がりながら転がって、壁では はね返り、約3秒 転がりつづける。2回目に当たると威力は小さい' },
  // rev 回る数・spin 秒・R1 と R2：1周目と2周目の糸の長さ・band 円盤の当たる幅（半分）。1周目が近く、2周目が遠く＝丸の中は全部当たる
  mega: { name: 'メガスピナー', kind: 'mega', ch: 3, fix: .18, hit: .1, dur: 5, w: 7, R1: 2.3, R2: 5.3, band: 1.7, rev: 2, spin: 1.5, walk: 4.6, back: .36, dmg: 41, kb: 14, use: [6.6], note: '巨大になったヨーヨーを、糸でぶん回す。1周目は近く、2周目は遠くを回る。回しながら歩ける。低い所を回るので、ジャンプで跳びこせる。当たるのは1人1回' },
  // z：倒れこむ所のまん中（前へ）
  belly: { name: 'ビッグおなか', kind: 'belly', ch: 3, fix: .18, hit: .34, dur: 4.6, z: 2.2, reach: 2.6, back: .84, len: 8, w: 3.6, dmg: 40, kb: 12, use: [6.8], note: '体が3倍にふくらんで、ねらった所へ おなかから倒れこむ' },
};
// 武器：1本ずつ名前がある。type：種類（動き・性能）、elem：属性、start：最初から持っている、desc：説明。名前と説明は仮
// skill・sp：その1本だけ別のスキル・必殺技にするとき（書かなければ種類の基本の技）
const WEAPONS = {
  none: { name: '素手', type: 'none', elem: 'none', start: true, desc: '何も持たない。羽でぺちぺちたたく' },
  iron_sword: { name: 'アイアンソード', type: 'sword', elem: 'none', start: true, desc: 'くせのない鉄の片手剣と盾。最初から持っている' },
  burning_sword: { name: 'バーニングソード', type: 'sword', elem: 'fire', desc: '刃がいつも燃えている片手剣と盾。当てた相手を燃やす' },
  frost_sword: { name: 'フロストソード', type: 'sword', elem: 'ice', desc: '溶けない氷でできた片手剣と盾。当てた相手の動きがにぶる' },
  heavy_blade: { name: 'ヘビーブレード', type: 'great', elem: 'none', start: true, desc: '片刃の幅広い鋼の大剣。峰に金の鋲とペンペンの角。最初から持っている' },
  volcano_blade: { name: 'ボルケーノブレード', type: 'great', elem: 'fire', desc: '黒い溶岩でできた大剣。刃先とひびが溶岩の色に光る' },
  blizzard_blade: { name: 'ブリザードブレード', type: 'great', elem: 'ice', desc: '吹雪をまとう氷の大剣。峰から氷の結晶が生えている' },
  twin_fang: { name: 'ツインファング', type: 'dual', elem: 'none', start: true, desc: '牙のように反った片刃の双剣。王冠のペンペンマークと、とげのついた拳の守り。最初から持っている' },
  bolt_fang: { name: 'ボルトファング', type: 'dual', elem: 'thunder', desc: '黒い刃に稲妻が走る双剣。刃先が稲妻の形に折れて黄色く光る' },
  gale_fang: { name: 'ゲイルファング', type: 'dual', elem: 'wind', desc: '白い羽のように軽い双剣。刃に風のすじが光り、つばの両はしで風が渦を巻く' },
  blue_blaster: { name: 'ブルーブラスター', type: 'gun', elem: 'none', start: true, desc: '紺と金の光線銃。うしろに王冠の照門、横に青い宝石。水色の光の弾を撃つ。最初から持っている' },
  flash_blaster: { name: 'フラッシュブラスター', type: 'gun', elem: 'light', desc: '真珠色の光線銃。筒のまわりに光の輪、銃口は星の形。金色の光の弾を撃つ' },
  blue_sniper: { name: 'ブルースナイパー', type: 'snipe', elem: 'none', start: true, desc: '紺と金の長い銃。銀の長い筒に金の制退器、こい紺のスコープに水色に光るレンズ。台じりの横に金のペンペンマーク。最初から持っている（ためしに作った1本）' },
  cyclone_blaster: { name: 'サイクロンブラスター', type: 'gun', elem: 'wind', desc: '白と銀の光線銃。筒のまわりで羽根車が回り、横に風の渦が光る。緑の光の弾を撃つ' },
  iron_knuckle: { name: 'アイアンナックル', type: 'glove', elem: 'none', start: true, desc: '紺の手に銀の鎧の板をかぶせた、大きな拳のグローブ。手の甲に金のペンペンマークと青い宝石、こぶしに金のとげ。最初から持っている' },
  iron_spear: { name: 'アイアンスピア', type: 'spear', elem: 'none', start: true, desc: '穂先ぜんたいがペンペンマークの形をした長い槍。まん中は鋼の刃、左右は金のツノ。金の王冠が刃をつかむ。最初から持っている' },
  heavy_hammer: { name: 'ヘビーハンマー', type: 'hammer', elem: 'none', start: true, desc: '八角の大きな頭の、両手で持つ大づち。打つ面に金のペンペンマーク、上に金の王冠、横に青い石。最初から持っている' },
  blue_rod: { name: 'ブルーロッド', type: 'staff', elem: 'none', start: true, desc: '光る大きな青い結晶を、ペンペンのツノの形の金の腕が抱く魔法の杖。先ぜんたいがペンペンマークになっている。最初から持っている' },
  horn_sling: { name: 'ツノスリング', type: 'sling', elem: 'none', start: true, desc: 'ペンペンの2本のツノの形をした、金のパチンコ。赤いゴムでビー玉を飛ばす。玉は壁や床で1回はね返る。最初から持っている' },
  gear_yoyo: { name: 'ギアヨーヨー', type: 'yoyo', elem: 'none', start: true, desc: '紺のほうろうの円盤2枚に、はがねの歯先の金の歯車をつけたヨーヨー。面のまん中に大きな金のペンペンマーク。赤い糸の先の指輪を、ヒレにはめる。最初から持っている' },
  // 新しい4種の属性の1本（2027-01-01。形は js/weapons4.js）
  flame_spear: { name: 'フレイムランス', type: 'spear', elem: 'fire', skill: 'lanceF', desc: '黒鉄のかがり火から、波打つ炎の刃が立ちのぼる槍。赤い吹き流しがなびく。当てた相手を燃やす' },
  wing_sling: { name: 'ウイングスリング', type: 'sling', elem: 'wind', skill: 'marblesW', desc: '広げた白いつばさの形をしたパチンコ。緑のゴムで、風をまとったビー玉を飛ばす。当てた相手を大きくふっとばす' },
  moon_rod: { name: 'クレセントロッド', type: 'staff', elem: 'dark', skill: 'circleM', desc: '大きな三日月が、宙にうく闇の玉をだく魔法の杖。コウモリの翼の形の飾り。当てた相手から、体力を吸い取ることがある' },
  frost_hammer: { name: 'フロストハンマー', type: 'hammer', elem: 'ice', skill: 'blocksI', desc: '大きな氷のかたまりを、銀のわくが抱く大づち。上に結晶の山が生え、ふちに つららが下がる。当てた相手の動きがにぶる' },
  // 宝箱でしか手に入らない武器（box）：そうびでは選べない。試合中に宝箱から出て、アイテム欄の4つ目のマスで持ち替える
  crown_bazooka: { name: 'クラウンバズーカ', type: 'rocket', elem: 'none', box: true, desc: '紺と金の太い筒。筒の口は金の王冠、うしろの噴き出し口に金の羽根。横の箱にペンペンマーク、上の3つのランプが残りの弾。宝箱からまれに出る' },
};
// 通信で番号として送る順（あとから足すときは末尾に足す）
const WLIST = ['none', 'iron_sword', 'burning_sword', 'frost_sword', 'heavy_blade', 'volcano_blade', 'blizzard_blade', 'twin_fang', 'bolt_fang', 'gale_fang', 'blue_blaster', 'flash_blaster', 'cyclone_blaster', 'blue_sniper', 'crown_bazooka', 'iron_knuckle', 'iron_spear', 'heavy_hammer', 'blue_rod', 'horn_sling', 'flame_spear', 'frost_hammer', 'moon_rod', 'wing_sling', 'gear_yoyo'];
// 前の版で保存した武器の名前 → 新しい名前
const OLD_W = { sword: 'iron_sword', sword_fire: 'burning_sword', sword_ice: 'frost_sword', great: 'heavy_blade', great_fire: 'volcano_blade', great_ice: 'blizzard_blade' };
// まだ作っていない種類（ずかん用）は、種類の名前そのものを id にしている
const wType = id => WEAPONS[id] ? WEAPONS[id].type : WT[id] ? id : 'none';
const wElem = id => WEAPONS[id] ? WEAPONS[id].elem : 'none';
const wName = id => WEAPONS[id] ? WEAPONS[id].name : WT[id] ? WT[id].name : '素手';
const WS = {};
function wStats(id) {
  if (WS[id]) return WS[id];
  const t = wType(id), e = wElem(id), b = WT[t];
  const w = WEAPONS[id] || {}, sk = SKILLS[w.skill || b.skill] || SKILLS.tackle, sp = SPECIALS[w.sp || b.sp] || SPECIALS.belly;
  return (WS[id] = Object.assign({}, b, { id, type: t, elem: e, name: wName(id), effect: ELEM[e].effect, dmg: Math.round(b.dmg * (e === 'none' && t !== 'none' ? 1.1 : 1)), sk, sp }));
}
// ---------- 技（モーション）のデータ ----------
// 種類ごとに技を持つ。数字はすべて仮（さわって調整する）。
// dur：技の長さ（秒）／hits：当たる瞬間 { t：時刻, r：届く距離, arc：角度（360 は全方向）, dmg：威力, kb：ふっとばし }
// go：前へ進む [始め, 終わり, 速さ]／next：続けて攻撃を押すと出る次の技（open 秒から受け付ける）
// full：ためきったときの威力・ふっとばし・進む速さの倍率／armor：この時間の間はひるまない／anim：動き（Fighter.pose）
// hop：小さく跳ぶ高さ／quake：ためきりで地面に衝撃波を出す（r 半径・dmg・kb。剣が当たった相手には当たらない。跳んでいる相手にも当たらない）
// 1回ごとの当たりに：hand どちらの手の剣か（R 右・L 左・B 両方。edge.js が刃の向きを見る）、fx 軌跡の形（TRAIL。なければ anim）、
// cw 相手の「連続で受けた数」に足す量（3 でダウン。ふつうは 1。双剣は当たる数が多いので小さくする）
// 技の名前：a1〜a5 連続攻撃、cs ため攻撃、ctr ガードからの攻撃、ra ロックオン中のダッシュ攻撃、ja ジャンプ中の攻撃
const MOVES = {
  none: {
    a1: { dur: .31, hits: [{ t: .07, r: 1.35, arc: 90, dmg: 4, kb: 1.6 }], go: [[0, .15, 2.2]], next: 'a2', open: .28, anim: 'nR' },
    a2: { dur: .31, hits: [{ t: .07, r: 1.35, arc: 90, dmg: 4, kb: 1.6 }], go: [[0, .15, 2.2]], next: 'a1', open: .28, anim: 'nL' },
    cs: { dur: .5, hits: [{ t: .1, r: 1.6, arc: 110, dmg: 6, kb: 4 }], go: [[0, .22, 6]], full: 1.7, anim: 'nCs' },
    ra: { dur: .4, hits: [{ t: .07, r: 1.5, arc: 100, dmg: 5, kb: 4 }], go: [[0, .14, 6]], anim: 'nRa' },
  },
  sword: {
    a1: { dur: .4, hits: [{ t: .11, r: 2.1, arc: 120, dmg: 7, kb: 1.8 }], go: [[0, .16, 3]], next: 'a2', open: .17, anim: 'cutR' },
    a2: { dur: .4, hits: [{ t: .11, r: 2.1, arc: 120, dmg: 7, kb: 1.8 }], go: [[0, .16, 3]], next: 'a3', open: .17, anim: 'cutL' },
    a3: { dur: .62, hits: [{ t: .2, r: 2.4, arc: 90, dmg: 10, kb: 7.5 }], go: [[0, .24, 4.5]], anim: 'chop', hop: .35 },
    cs: { dur: .56, hits: [{ t: .12, r: 2.8, arc: 60, dmg: 11, kb: 4.5 }], go: [[0, .22, 9]], full: 1.75, anim: 'thrust' },
    ja: { dur: .52, fall: 10, hits: [{ t: .12, r: 2.1, arc: 130, dmg: 7, kb: 1.5, stg: .52 }], go: [[0, .2, 5]], next: 'a2', open: .26, gnd: 1, anim: 'chop' },
    ctr: { dur: .64, hits: [{ t: .1, r: 1.7, arc: 100, dmg: 4, kb: 3, shield: true }, { t: .34, r: 2.3, arc: 130, dmg: 7, kb: 6.5 }], go: [[0, .14, 5], [.26, .38, 3]], anim: 'bash' },
    ra: { dur: .5, hits: [{ t: .08, r: 2.3, arc: 100, dmg: 8.5, kb: 5 }], go: [[0, .14, 7]], anim: 'thrust' },
  },
  // 大剣（両手持ち）：けさ斬り → 横なぎ → 斬り上げ（浮かせる）。ためは渾身の振り下ろし（ためきりで地面に衝撃波 quake）
  great: {
    a1: { dur: 1.0, hits: [{ t: .4, r: 2.7, arc: 120, dmg: 20, kb: 6 }], go: [[0, .34, 1.2], [.34, .5, 3.2]], armor: [.12, .5], next: 'a2', open: .58, anim: 'gKesa' },
    a2: { dur: .95, hits: [{ t: .3, r: 2.8, arc: 170, dmg: 17, kb: 6 }], go: [[0, .3, 1.6], [.3, .42, 2.6]], armor: [.08, .4], next: 'a3', open: .5, anim: 'gSweep' },
    a3: { dur: 1.15, hits: [{ t: .42, r: 2.6, arc: 110, dmg: 22, kb: 11 }], go: [[0, .4, 1.4], [.4, .55, 3]], armor: [.1, .56], anim: 'gRise', hop: .5 },
    cs: { dur: 1.0, hits: [{ t: .22, r: 3, arc: 110, dmg: 24, kb: 10 }], go: [[0, .24, 4.5]], full: 1.5, armor: [0, .3], anim: 'gSlam', quake: { r: 2.6, dmg: 12, kb: 8 } },
    ja: { dur: .78, fall: 11, hits: [{ t: .16, r: 2.5, arc: 120, dmg: 11, kb: 1.5, stg: .7 }], go: [[0, .2, 4]], next: 'a2', open: .42, gnd: 1, anim: 'gSlam' },
    ra: { dur: .9, hits: [{ t: .2, r: 2.8, arc: 110, dmg: 18, kb: 9 }], go: [[0, .26, 5]], armor: [0, .34], anim: 'gRise' },
  },
  // 双剣：右で斬る → 左で斬る → 両手を交差させて斬る → くるっと回って2回 → 八の字の斬り下げ（跳んで振りかぶり、着地しながら両手を外の下へ。ふっとばす）。
  // ためはその場で左右6回の連続斬りと、最後に両手で外へ斬り払う。ジャンプ攻撃は空中で回って3回。ダッシュ攻撃は走りながら左右で2回
  dual: {
    a1: { dur: .3, hits: [{ t: .08, r: 1.9, arc: 120, dmg: 4.5, kb: 1.2, hand: 'R', fx: 'dR', cw: .4 }], go: [[0, .12, 3]], next: 'a2', open: .12, anim: 'dA1' },
    a2: { dur: .3, hits: [{ t: .08, r: 1.9, arc: 120, dmg: 4.5, kb: 1.2, hand: 'L', fx: 'dL', cw: .4 }], go: [[0, .12, 3]], next: 'a3', open: .12, anim: 'dA2' },
    a3: { dur: .4, hits: [{ t: .12, r: 2, arc: 110, dmg: 5, kb: 2, hand: 'B', fx: 'dX', cw: .5 }], go: [[0, .15, 3.5]], next: 'a4', open: .19, anim: 'dA3' },
    a4: { dur: .48, hits: [{ t: .12, r: 2, arc: 360, dmg: 3, kb: 1, hand: 'B', cw: .35 }, { t: .26, r: 2, arc: 360, dmg: 3, kb: 1, hand: 'B', cw: .35 }], go: [[0, .3, 2.5]], next: 'a5', open: .3, anim: 'dA4' },
    a5: { dur: .62, hits: [{ t: .16, r: 2.1, arc: 120, dmg: 10, kb: 8, hand: 'B', fx: 'd8' }], go: [[0, .2, 4]], anim: 'dA5', hop: .45 },
    cs: { dur: .95, hits: [.1, .18, .26, .34, .42, .5].map((t, i) => ({ t, r: 2, arc: 120, dmg: 2, kb: .5, cw: .3, hand: i % 2 ? 'L' : 'R', fx: i % 2 ? 'dL' : 'dR' }))
      .concat([{ t: .66, r: 2.3, arc: 160, dmg: 6, kb: 6, hand: 'B', fx: 'dOut' }]), go: [[0, .6, 1.2]], full: 1.4, anim: 'dCs' },
    ja: { dur: .44, fall: 7, hits: [.07, .16, .25].map((t, i) => ({ t, r: 1.9, arc: 360, dmg: 2.5, kb: .8, cw: .4, hand: 'B', stg: i > 1 ? .42 : 0 })), go: [[0, .28, 4]], next: 'a1', open: .32, gnd: 1, anim: 'dJa' },
    ra: { dur: .42, hits: [{ t: .07, r: 2, arc: 120, dmg: 3.5, kb: 1.5, hand: 'R', fx: 'dR', cw: .5 }, { t: .19, r: 2, arc: 120, dmg: 3.5, kb: 3, hand: 'L', fx: 'dL', cw: .5 }], go: [[0, .24, 8]], anim: 'dRa' },
  },
  // グローブ：左ジャブ → 右ストレート → 左フック → 右ボディ → 左右の連打（5発）→ 右アッパー（打ち上げてダウン）。hand：どちらの拳か（L・R・B 両方）。
  // stg：当たった相手がひるむ秒（なければ WT の stg）、gbk：ガードで受けたときに減るスタミナの倍率（なければ WT の gbk）、brk：ガードを一撃で崩す、up：相手を上へ打ち上げる速さ。
  // ため（cs）は踏みこんで大ぶりのストレート（ガードを崩す。ためきりは届く距離が fullR 倍）。ジャンプ攻撃（ja）は fall の速さで真下へ落ち、着地（land）で両手をたたきつける。
  // gr：つかみ投げ（武器ボタン）。grab でつかんで（ガードしていても入る）、thr で前へ投げる（つかめなかったら空ぶり）
  glove: {
    a1: { dur: .28, hits: [{ t: .07, r: 1.6, arc: 100, dmg: 3, kb: 1, hand: 'L', cw: .35 }], go: [[0, .1, 3]], next: 'a2', open: .12, anim: 'kA1' },
    a2: { dur: .32, hits: [{ t: .09, r: 1.7, arc: 90, dmg: 3, kb: 1.4, hand: 'R', cw: .35 }], go: [[.03, .12, 4]], next: 'a3', open: .15, anim: 'kA2' },
    a3: { dur: .36, hits: [{ t: .12, r: 1.6, arc: 140, dmg: 3, kb: 2, hand: 'L', cw: .4 }], go: [[.04, .15, 2.5]], next: 'a4', open: .18, anim: 'kA3' },
    a4: { dur: .38, hits: [{ t: .12, r: 1.6, arc: 100, dmg: 3, kb: 1.6, hand: 'R', cw: .4, gbk: 2.6 }], go: [[.04, .15, 3.5]], next: 'a5', open: .18, anim: 'kA4' },
    a5: { dur: .58, hits: [.06, .14, .22, .3, .38].map((t, i) => ({ t, r: 1.7, arc: 110, dmg: 0.9, kb: .6, hand: i % 2 ? 'R' : 'L', cw: .12 })), go: [[0, .44, 1.5]], next: 'a6', open: .4, anim: 'kA5' },
    a6: { dur: .72, hits: [{ t: .2, r: 1.8, arc: 110, dmg: 8.5, kb: 7.5, hand: 'R', up: 7 }], go: [[.1, .22, 4]], anim: 'kA6' },
    cs: { dur: .72, hits: [{ t: .16, r: 2.1, arc: 90, dmg: 11, kb: 8, hand: 'R', brk: 1 }], go: [[.04, .2, 11]], full: 1.5, fullR: 1.3, armor: [0, .3], anim: 'kCs' },
    ja: { dur: .6, fall: 16, hits: [{ t: .1, land: 1, r: 1.9, arc: 360, dmg: 6.5, kb: 1.5, hand: 'B', stg: .55 }], go: [[0, .1, 9]], next: 'a2', open: .28, gnd: 1, anim: 'kJa' },
    ra: { dur: .48, hits: [{ t: .1, r: 1.9, arc: 100, dmg: 5.5, kb: 5, hand: 'R', stg: .32 }], go: [[0, .2, 10]], anim: 'kRa' },
    gr: { dur: .92, hits: [{ t: .14, grab: 1, r: 1.5, arc: 80, dmg: 2.2 }, { t: .62, thr: 1, dmg: 11, kb: 13, up: 6 }], go: [[0, .12, 4]], anim: 'kGr' },
  },
  // 銃（ブラスター）：当たりに shot があると、その時刻に弾を撃つ（BUL の種類。r はねらう距離）。nf：受けた相手がひるまない（ふつうの弾）、down：下へ撃つ角度
  // walk：撃ちながら歩ける速さの倍率、am：使う弾の数（なければ1発ごとに1）、slide：[始め, 終わり, 速さ] 走っていた向きへすべる。mel は近い相手を銃でなぐる
  gun: {
    // 1発ずつの間は0.3秒あける（2026-12-16 作者「最速だと速すぎて、1発目が当たらなくても3発すぐ決まる」）
    a1: { dur: .42, hits: [{ t: .06, r: 13, shot: 'n', dmg: 6, kb: 1.2, cw: .34, nf: 1 }], next: 'a2', open: .3, walk: .55, anim: 'bShot' },
    a2: { dur: .42, hits: [{ t: .06, r: 13, shot: 'n', dmg: 6, kb: 1.2, cw: .34, nf: 1 }], next: 'a3', open: .3, walk: .55, anim: 'bShot' },
    a3: { dur: .5, hits: [{ t: .1, r: 13, shot: 'h', dmg: 11, kb: 4.5 }], go: [[.1, .22, -3.5]], walk: .3, anim: 'bShot3' },
    cs: { dur: .6, hits: [{ t: .08, r: 15, shot: 'c', dmg: 18, kb: 7.5 }], go: [[.08, .28, -6]], am: 3, anim: 'bCs' },
    ja: { dur: .44, hits: [{ t: .06, r: 12, shot: 'n', dmg: 4.5, kb: 1.5, cw: .5, down: .45 }, { t: .2, r: 12, shot: 'n', dmg: 4.5, kb: 1.5, cw: .5, down: .45 }], go: [[0, .3, 1.5]], anim: 'bJa' },
    ra: { dur: .6, hits: [{ t: .14, r: 13, shot: 'n', dmg: 5, kb: 2, cw: .5 }, { t: .3, r: 13, shot: 'n', dmg: 5, kb: 2, cw: .5 }], slide: [0, .5, 13], anim: 'bRa' },
    mel: { dur: .48, hits: [{ t: .14, r: 1.9, arc: 120, dmg: 5.5, kb: 7.5 }], go: [[0, .14, 3]], anim: 'bMel' },
  },
  // スナイパー：1発ごとにボルトを引いて弾を込める（bolt：[引く, 戻す] の時刻。この間は次を撃てない）。なぐる技はない（2026-12-17 作者と決めた）
  // spr：スコープなしの弾のばらけ（ラジアン）、kick：空中で撃つと上へはねる速さ、jump：技の始めに跳ぶ速さ
  // snipe：スコープ撃ち（ため）。弾は飛ばず、ねらった線の上の最初の相手に当たる（壁で止まる）。dmg〜dmgF・kb〜kbF を、のぞいた長さ（WT の chargeT でためきり）で決める
  snipe: {
    a1: { dur: .95, hits: [{ t: .05, r: 22, shot: 's', dmg: 10, kb: 3, cw: .6, spr: .16 }], go: [[.05, .16, -2.5]], walk: .5, bolt: [.34, .72], anim: 'sHip' },
    cs: { dur: .95, hits: [{ t: .02, r: 34, snipe: true, dmg: 17, dmgF: 36, kb: 4, kbF: 10 }], go: [[.02, .16, -3]], bolt: [.36, .74], anim: 'sScope' },
    ja: { dur: .62, hits: [{ t: .07, r: 18, shot: 's', dmg: 5, kb: 3, cw: .6, down: .55, spr: .14, kick: 4.5 }], go: [[.07, .3, -4.5]], anim: 'sJa' },
    ra: { dur: .8, hits: [{ t: .16, r: 22, shot: 's', dmg: 10, kb: 3, cw: .6, spr: .13 }], go: [[0, .34, -10]], jump: 5.5, bolt: [.46, .74], anim: 'sBack' },
  },
  // ロケットランチャー：押すたびに1発（rkt：ロケットを撃つ。威力と爆風は RKT）。撃つと反動でうしろへ下がる。次まで約1秒。
  // ダッシュ中の攻撃もふつうの1発（a1）。空中では ななめ下へ（down）撃って、反動で少し上へはねる（kick）
  rocket: {
    a1: { dur: 1, hits: [{ t: .14, rkt: 1 }], go: [[.14, .34, -5]], anim: 'rShot' },
    ja: { dur: .8, hits: [{ t: .1, rkt: 1, down: .55, kick: 3 }], go: [[.1, .3, -4]], anim: 'rJa' },
  },
};
Object.assign(MOVES, window.ARMS_MOVES, window.YOYO_MOVES);   // 新しい4種（槍など）の技は js/arms.js
const moveOf = (wt, mv) => (MOVES[wt] || MOVES.none)[mv] || (MOVES[wt] || MOVES.none).a1;
for (const M of Object.values(MOVES.glove)) for (const h of M.hits) if (!h.grab && !h.thr) h.fx = 'g' + (h.hand || 'R');   // グローブの当たりの見た目（どちらの拳か。ほかの端末でも同じ）
// 通信で番号として送る技の名前（足すときは末尾に）
// 連続攻撃のつながり（2027-01-01 作者「最後じゃない所でふっとばしが入って止まる」「ジャンプ攻撃が入ると最後まで つながらない」）。テストは combo.js
// 次の段がある当たりは、①ダウンさせない（たまった数が stop になったら安全のためダウン）②次の段が届くまで相手がひるむ（pad：よゆうの秒。大剣とハンマー〔heavy〕は逆に その秒だけ すきがある＝連打で よけられる）③ふっとばす速さは kb まで
// ジャンプ攻撃（近い武器）は「1段目のかわり」：next で2段目へ（双剣は1段目へ）。gnd：着地してから次へ。stg：相手がひるむ秒
const LINK = { stop: 5, pad: .08, heavy: -.12, kb: 6.5 };
function linkOf(wt, M, h) {
  const i = M.hits.indexOf(h), q = M.hits[i + 1], N = M.next && MOVES[wt][M.next]; if (i < 0 || h.shot || h.mb || h.grab || h.thr || (!q && !N)) return 0;
  return q ? q.t - h.t + LINK.pad : Math.max(h.stg || .22, M.open - h.t + N.hits[0].t + (WT[wt].heavy ? LINK.heavy : LINK.pad));
}
const MVLIST = ['a1', 'a2', 'a3', 'cs', 'ctr', 'ra', 'ja', 'a4', 'a5', 'mel', 'a6', 'gr', 'sw', 'bt', 'wp', 'fl', 'hk'];
// スタミナと技ゲージ（数字は仮）
// rush：ロック中のダッシュ攻撃。近いと rush[0]、10m（rushFar）で rush[1] 使う（距離で決める）
const STA = { max: 100, dodge: 22, rush: [8, 22], rushFar: 10, dash: 22, regen: 34, delay: .7 };
// ステップ（双剣の武器ボタン）：sta スタミナ、dur 長さ、v 速さ、win 無敵の時間（この間に攻撃を受けると「見切り」）、cd 次に出せるまで、
// mk 見切りのあとで反撃できる時間、far 反撃で斬り抜けに行ける距離
// ぺちゃんこ（ハンマー。2026-12-31）：sec 秒の間、体が平らになって動きが遅い（slow 倍）。stun は始めに動けない秒
const FLAT = { sec: 1, slow: .42, stun: .4 };
const STEP = { sta: 15, dur: .22, v: 15, win: .2, cd: .2, mk: 1, far: 7 };
// 技ゲージはストック制：gauge は「たまったストックの数」（0〜3。小数はたまりかけの1本）。スキル＝1つ、必殺技＝3つ（3つのときスキルを長押し）
// time：1秒でたまる量、hit：攻撃を当てた1体ごと、hurt：攻撃を受けた、block：ガードで止めた（1本＝1）
const GAUGE = { stock: 3, start: 1.15, skill: 1, special: 3, time: .07, crown: .2, hit: .14, hurt: .085, block: .11 };
// crown：「おもちゃの山」の頂上のかんむりの上に立っている間、1秒ごとに さらに たまる分（上へ行く理由。2027-01-02）
// ロック中のダッシュ攻撃に使うスタミナ（L：相手までの距離、near：ダッシュ攻撃になるいちばん近い距離）
// far：走りよれる距離（グローブは WT の rushFar で長い。スタミナは far の所でいちばん多い）
const rushCost = (L, near, far = STA.rushFar) => Math.round(STA.rush[0] + (STA.rush[1] - STA.rush[0]) * clamp((L - near) / Math.max(.1, far - near), 0, 1));
// ---------- 工房（admin.html）で変えた数字 ----------
// window.GAME_DATA：game-data.json（工房から公開したもの）か、工房の下書き（?draft）。index.html が game.js より先に読む。
// data：コードの数字との「違い」だけ（{ 表の名前: { … } }。配列も { 番号: 値 } で書く）。look：武器の色。news：工房で足したおしらせ
// GD.reg で表を登録すると、その時点の数字を「元」（base）として残してから自分の数字を重ねる。
// 通信対戦は部屋を作った人の data（match.gd）にそろえ、ほかの試合では自分の数字に戻す（GD.use）
const GD = (() => {
  const raw = window.GAME_DATA && typeof window.GAME_DATA === 'object' ? window.GAME_DATA : {};
  const isObj = v => !!v && typeof v === 'object';
  const clone = v => JSON.parse(JSON.stringify(v));
  // src を dst に重ねる。型がちがう値は使わない。dst にない名前は、いちばん上（武器の名前など）では足さず、その下では文字・数字・真偽だけ足す
  function merge(dst, src, top) {
    if (!isObj(dst) || !isObj(src)) return;
    for (const k of Object.keys(src)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      const s = src[k], d = dst[k];
      if (isObj(s)) { if (isObj(d)) merge(d, s); continue; }
      if (s === null || isObj(d)) continue;
      if (d === undefined ? !top && ['string', 'number', 'boolean'].includes(typeof s) : typeof d === typeof s) dst[k] = s;
    }
  }
  // dst を元（base）の数字に戻す（物はそのまま使い、中身だけ戻す。ほかの所が持っている参照がこわれないように）
  function reset(dst, base) {
    for (const k of Object.keys(dst)) if (!(k in base)) delete dst[k];
    for (const k of Object.keys(base)) { const b = base[k], d = dst[k]; if (isObj(b) && isObj(d)) reset(d, b); else dst[k] = isObj(b) ? clone(b) : b; }
  }
  const T = {}, base = {}, own = isObj(raw.data) ? raw.data : {};
  let cur = own;
  return {
    info: { version: +raw.version || 0, updated: String(raw.updated || ''), draft: !!raw.draft },
    own, base, isObj,
    look: isObj(raw.look) ? raw.look : {},
    news: Array.isArray(raw.news) ? raw.news.filter(n => isObj(n) && typeof n.t === 'string') : [],
    reg(n, o) { T[n] = o; base[n] = clone(o); merge(o, own[n], true); },
    // 数字を d（なければ自分の数字）にする。同じなら何もしない
    use(d) {
      d = isObj(d) ? d : own; if (d === cur) return; cur = d;
      for (const n in T) { reset(T[n], base[n]); merge(T[n], d[n], true); }
      for (const k in WS) delete WS[k];
    },
  };
})();
GD.reg('wt', WT); GD.reg('elem', ELEM); GD.reg('skills', SKILLS); GD.reg('specials', SPECIALS); GD.reg('weapons', WEAPONS);
GD.reg('moves', MOVES); GD.reg('sta', STA); GD.reg('step', STEP); GD.reg('gauge', GAUGE);
// 頭と体の装備。体には、体につける部品すべてが入る（同時に付けられるのは1つ）
// 効果（しくみと、そうび画面の文字）は js/gimmick.js（GIM）。頭は数字の強化、体は動きが変わる能力（2026-12-25 作者）
// card：一覧のカードに出す名前（全部同じ大きさの字で出すため、7文字までを | で2行にする。なければ name をそのまま・cardSpan）
const HEADS = {
  none: { name: 'なし' },
  crown: { name: '王様の王冠', role: '8つの山の金の王冠。正面に赤い宝石' },
  // ここから下は 20種の装備（docs/gear.md）。番号を通信で送るので、末尾に足すだけ
  wizard: { name: 'ウィザードハット', card: 'ウィザード|ハット', role: '先に金の星がゆれる、つばの広い紺の帽子' },
  valkyrie: { name: 'ヴァルキリーサークレット', card: 'ヴァルキリー|サークレット', role: '青いひし形の宝石と、白銀の羽の金の輪' },
  viking: { name: 'バイキングホーン兜', card: 'バイキング|ホーン兜', role: '鋲を打った紺の兜。両わきに大きなツノ' },
  goggle: { name: 'スナイパーゴーグル', card: 'スナイパー|ゴーグル', role: '額に2つ、右目の前に1つのレンズ' },
  silk: { name: 'スチームシルクハット', card: 'スチーム|シルクハット', role: 'ゴーグルと歯車をつけた、こげ茶の高い帽子' },
  explorer: { name: '探検ライトヘルメット', card: '探検ライト|ヘルメット', role: '正面にライト、くちばしの下にあごひもの探検帽' },
  knight: { name: '重装ナイトヘルム', card: '重装|ナイトヘルム', role: '銀の兜に赤い房。暗い中で目が光る' },
  box: { name: 'ダンボール兜', role: '穴からのぞく、手作りの箱の兜' },
  robo: { name: 'ヒーローロボヘルム', card: 'ヒーロー|ロボヘルム', role: '紺と白のペンギンロボ。水色の窓に目が光る' },
  // 2回目の15種（js/gear2.js。docs/gear.md「2回目の15種」）
  head_propeller_cap: { name: 'プロペラ・パイロットキャップ', card: 'プロペラ|キャップ', role: '青い飛行帽。てっぺんの黄色いプロペラが回る' },
  head_toy_soldier: { name: 'おもちゃの兵隊帽', card: 'おもちゃの|兵隊帽', role: '赤いポンポンと金の紋の、背の高い黒い帽子' },
  head_bulb_helmet: { name: 'ぴかぴかワーク・電球メット', card: 'ぴかぴか|電球メット', role: '黄色い安全帽の上で電球が光る。うしろに電池の箱' },
  head_space_radar: { name: 'スペース・レーダーヘルメット', card: 'レーダー|ヘルメット', role: '白とオレンジの宇宙ヘルメット。レーダーの皿が回る' },
  head_origami_samurai: { name: 'おりがみかぶと', role: '青と白の折り紙のかぶと。額に金の丸' },
  head_block_crown: { name: 'つみきの城かんむり', card: 'つみきの|城かんむり', role: '赤・青・黄のつみきを並べた、城の形の冠' },
  head_artist_beret: { name: '芸術家のベレー', card: '芸術家の|ベレー', role: '深い赤のふっくらしたベレー帽' },
  head_pirate_hat: { name: '海賊の三角帽', role: '金のふちの三角帽と、赤いバンダナ' },
  head_ninja_band: { name: '忍者のはちまき', card: '忍者の|はちまき', role: '金の板がついた、紺の太いはちまき' },
  head_rescue_helmet: { name: 'レスキューヘルメット', card: 'レスキュー|ヘルメット', role: 'ライトと赤いサイレンつきのヘルメット' },
  head_cowboy_hat: { name: 'カウボーイハット', card: 'カウボーイ|ハット', role: 'つばの反った茶色い帽子。前に金の星' },
  head_chef_hat: { name: 'コック帽', role: '雲のようにふくらんだ白い帽子' },
  head_diver_cap: { name: 'ダイバーキャップ', card: 'ダイバー|キャップ', role: '丸いゴーグルと、黄色いシュノーケル' },
  head_matsuri_hachimaki: { name: 'ねじりはちまき', card: 'ねじり|はちまき', role: '赤と白をよった、おまつりのはちまき' },
};
const BODIES = {
  none: { name: 'なし' },
  cape: { name: '勇者の赤マント', card: '勇者の|赤マント', role: '金の留め具の赤いマント。厚くて重い布' },
  kcape: { name: '騎士のマント', role: '青いマント。厚くて重い布' },
  pack: { name: '冒険おもちゃリュック', card: '冒険|リュック', role: '木の定規がのぞく革のリュック。走るとはねる' },
  tread: { name: 'キャタピラ', role: '鋲つきの桶に乗る。履帯が左右べつべつに回る', vw: -.6 },
  armor: { name: '重装ナイトアーマー', card: '重装|ナイトアーマー', role: '銀の鎧。肩当てと小手は腕といっしょに動く', vw: -.5 },
  wings: { name: 'カッコいい翼', role: '金の骨と白銀の羽。ふだんは たたみ、空中でひらく' },
  neck: { name: 'ネックレス', wip: true, role: '首かざり' },
  // ここから下は 20種の装備（docs/gear.md）。番号を通信で送るので、末尾に足すだけ
  zenmai: { name: 'スチームゼンマイ', card: 'スチーム|ゼンマイ', role: '背中のねじ巻き。走ると速く回る' },
  jet: { name: 'ジェットパック', card: 'ジェット|パック', role: '銀の筒から青い炎。速いほど大きくなる' },
  scarf: { name: 'アサシンマフラー', card: 'アサシン|マフラー', role: 'えんじ色の布が2本たなびく。腰に革のベルトと小袋', vw: -.5 },
  robe: { name: '魔導ローブケープ', card: '魔導|ローブケープ', role: '紺に金のふちのローブ。腰に魔法の本', vw: -.5 },
  boxarmor: { name: 'ダンボール甲冑', card: 'ダンボール|甲冑', role: '体がすっぽり入る箱。ふたがパタパタゆれる', vw: -.5 },
  // 2回目の15種（js/gear2.js。docs/gear.md「2回目の15種」）
  body_toy_soldier: { name: 'おもちゃの兵隊服', card: 'おもちゃの|兵隊服', role: '金の肩章の赤い上着。背中の小太鼓が足音に合わせて鳴る' },
  body_origami_samurai: { name: 'おりがみ陣羽織', card: 'おりがみ|陣羽織', role: '紙を折った青い陣羽織。背中に大きなクリップ' },
  body_block_armor: { name: 'つみきアーマー', card: 'つみき|アーマー', role: '木のつみきを革で留めた、おもちゃの鎧', vw: -.5 },
  body_artist_smock: { name: '芸術家のスモック', card: '芸術家の|スモック', role: '生成りの仕事着。赤いリボンタイ' },
  body_pirate_vest: { name: '海賊のベスト', role: '金ボタンのベストと、斜め掛けの革ベルト' },
  body_ninja_dogi: { name: '忍者の胴着', role: '紺の胴着と赤い帯。背中に大きな巻物' },
  body_rescue_vest: { name: 'レスキューベスト', card: 'レスキュー|ベスト', role: '光る線のベストと、赤い消火タンク' },
  body_cowboy_vest: { name: 'カウボーイのベスト', card: 'カウボーイ|のベスト', role: '革のベストと赤いスカーフ。腰に投げ縄' },
  body_chef_apron: { name: 'コックのエプロン', card: 'コックの|エプロン', role: '白い前かけ。背中に大きな赤いリボン' },
  body_marine_gear: { name: 'マリンギア', role: '浮き輪と、2本の黄色いボンベ' },
  body_matsuri_happi: { name: 'おまつりハッピ', card: 'おまつり|ハッピ', role: '背中に「祭」の青いはっぴ' },
  body_roller_dash: { name: 'ローラーダッシュ・ギア', card: 'ローラー|ダッシュ', role: '背中を守るベストと、4輪のローラー' },
};
const HLIST = Object.keys(HEADS), BLIST = Object.keys(BODIES);
HLIST.splice(2, 0, 'none', 'none');   // 消した装備（騎士の兜・魔導士の帽子。2026-12-25）の番号は空けておく（前の版の端末と、通信の番号がずれないように）
const okWeapon = id => WEAPONS[id] ? id : OLD_W[id] || 'none';
const okHead = id => HEADS[id] && !HEADS[id].wip ? id : 'none';
const okBody = id => BODIES[id] && !BODIES[id].wip ? id : 'none';
function lookName(o) { const a = [HEADS[o.head], BODIES[o.body]].filter(x => x && x !== HEADS.none && x !== BODIES.none).map(x => x.name); return a.length ? a.join('＋') : '装備なし'; }

// 持っている装備と、いまの装備の保存（このブラウザの中だけ）
const BETA = true;   // ベータ版の間は、まだ手に入れていない装備も全部使える
const SAVE_KEY = 'penpen-save';
// せってい の始めの値（リセットでもどる）。bgm・se：0 なし・1 小・2 中・3 大、mute 消音、q 画質（QUAL の番号）、sh 影、fps 1なら60・0なら30、shk 画面のゆれ、dmg ダメージの数字、camSpd カメラの速さ（CAM_SPD の番号）、ix・iy カメラの反転、btn ボタンの大きさ（BTNZ の番号）
const OPT0 = { bgm: 2, se: 2, mute: 0, q: coarse ? 1 : 2, sh: 1, fps: 1, shk: 1, dmg: 1, camSpd: 2, ix: 0, iy: 0, btn: 1, lab: 1, auto: 1, fpsv: 0, aim: 1 };   // auto：重いとき自動で軽くする（RES）、fpsv：コマ数を出す
const save = (() => {
  let s = null; try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) {}
  if (!s || typeof s !== 'object') s = {};
  const eq = Object.assign({ head: 'crown', body: 'cape', weapon: 'burning_sword', sub: 'none' }, s.eq);
  // sub：サブ武器（'none' はなし。メインと同じ武器にはしない）
  s.eq = { head: okHead(eq.head), body: okBody(eq.body), weapon: okWeapon(eq.weapon), sub: okWeapon(eq.sub) };
  if (s.eq.sub === s.eq.weapon) s.eq.sub = 'none';
  if (!Array.isArray(s.own)) s.own = [];
  s.wins = Object.assign({ cpu: 0, online: 0 }, s.wins);
  s.solo = s.solo && typeof s.solo === 'object' && s.solo.n > 0 && s.solo.best > 0 ? { ...s.solo, n: s.solo.n | 0, best: +s.solo.best } : { ...s.solo, n: 0, best: 0 };   // 1人用（子供部屋）：クリアした回数と、いちばん早いタイム（秒）
  s.solo = { n: s.solo.n, best: s.solo.best, box: clamp(s.solo.box | 0, 0, 99), of: clamp(s.solo.of | 0, 0, 99) };   // box：1回の冒険で見つけた宝箱の いちばん多い数・of：ぜんぶの数
  s.ice = window.CoolerKit.fix(s.ice); s.peso = Number.isFinite(s.peso) && s.peso > 0 ? Math.min(9999999, Math.floor(s.peso)) : 0;   // クーラーボックス（冷凍アイテム・箱の広さ・詰め方。js/cooler.js）と、ペソ（コイン）
  { const o = s.opt || {}; s.opt = {}; for (const k in OPT0) s.opt[k] = Number.isInteger(o[k]) ? o[k] : OPT0[k]; }
  { const o = s.lay && typeof s.lay === 'object' ? s.lay : {}; s.lay = {}; for (const k of ['joy', 'atk', 'skl', 'dodge', 'dash', 'jump', 'lock', 'wpn', 'slots']) if (Array.isArray(o[k]) && o[k].length === 2 && o[k].every(v => Number.isFinite(v) && Math.abs(v) < 4000)) s.lay[k] = o[k]; }   // ボタンの配置（LAY）
  s.shop = window.PenShop.fix(s.shop, s.own, s.eq, (k, id) => k === 'weapon' && !!(WEAPONS[id] && WEAPONS[id].start));   // ショップ（消耗品・開店いわい・前に使った持ち物。js/shop.js）。買った武器と装備は own
  // CPU戦の前に選んだルール（RULES）と、席ごとのCPU（CPUS の番号。-1 はランダム）。次の試合でも同じものから始める
  const c = s.cpu && typeof s.cpu === 'object' ? s.cpu : {}, st = Array.isArray(c.seats) ? c.seats : [];
  s.cpu = { stg: c.stg === 'r' || Number.isInteger(c.stg) ? c.stg : 0, rule: typeof c.rule === 'string' ? c.rule : 'surv', seats: [0, 1, 2].map(i => Number.isInteger(st[i]) && st[i] >= -1 ? st[i] : -1), lv: [0, 1, 2].map(i => Array.isArray(c.lv) && Number.isInteger(c.lv[i]) && c.lv[i] >= 0 && c.lv[i] < 4 ? c.lv[i] : 1) };
  return s;
})();
// ?prev=武器：工房の見た目のプレビュー（そうび画面をその武器で開く。保存はしない）
const PREV = new URLSearchParams(location.search).get('prev');
let saveAs = null;   // 1人用の冒険の間に保存するとき、かわりに書く中身（下の「冒険の間の保存」）
function writeSave() { if (PREV !== null) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify((saveAs && saveAs()) || save)); } catch (e) {} }
// 使えるか：start の武器と「なし」は最初から持っている。ほかは1人用で手に入れると使える
function owned(kind, id) { return BETA || id === 'none' || (kind === 'weapon' && WEAPONS[id] && WEAPONS[id].start) || save.own.includes(kind + ':' + id); }
const goldM = M(0xf5c330, { metalness: .7, roughness: .25 });
const SWM = {};
// 手に持つ武器の形。g.userData.tip：刃先（炎や氷の粒を出す場所）、len：全体の長さ（ずかんの表示に使う）
function buildWeapon(id) {
  // ひな形ができた武器は js/weapons.js の部品キットで作る（off：左手の盾）
  if (WK && WK.has(id)) {
    const r = WK.build(id); Object.assign(r.g.userData, { tip: r.tip, len: r.len, off: r.off, shieldH: r.shieldH, edge: r.edge, pair: r.pair, gun: !!r.gun, snipe: !!r.snipe, bolt: r.bolt, clip: r.clip, hands: r.hands, boltK: r.boltK, port: r.port, rocket: !!r.rocket, shell: r.shell, lamps: r.lamps, glove: !!r.glove, polearm: r.polearm, hold: r.hold || 0, head: r.head, sling: !!r.sling, band: r.band, yoyo: !!r.yoyo, cord: r.cord });
    return r.g;
  }
  if (!SWM.grip) {
    SWM.grip = toonMat(0x6a3d1c, { shade: 0xb59a88 });
    SWM.gold = toonMat(0xf5c330, { shade: 0xd99a5a, gloss: .9 });
    SWM.fire = toonMat(0xff9b3d, { shade: 0xf0a070, tint: 0x3a1000, gloss: .7 });
    SWM.ice = toonMat(0xc4f4ff, { shade: 0x9cc4f0, gloss: 1, opacity: .85 });
    SWM.none = toonMat(0xdfe5ee, { shade: 0x95a2bc, gloss: 1 });
    SWM.blade = new THREE.CylinderGeometry(1, 1, 1, 4, 1); SWM.blade.rotateX(Math.PI / 2); SWM.blade.translate(0, 0, .5);
    SWM.tip = new THREE.ConeGeometry(1, 1, 4, 1); SWM.tip.rotateX(Math.PI / 2); SWM.tip.translate(0, 0, .5);
    SWM.cyl = new THREE.CylinderGeometry(1, 1, 1, 10); SWM.cyl.rotateX(Math.PI / 2);
    SWM.box = new THREE.BoxGeometry(1, 1, 1); SWM.ball = new THREE.SphereGeometry(1, 12, 8);
    for (const v of Object.values(SWM)) SHARED.add(v);
  }
  const t = wType(id), e = wElem(id);
  if (t === 'none') { const g = new THREE.Group(), tip = new THREE.Object3D(); g.add(tip); g.userData.tip = tip; g.userData.len = 0; return g; }
  const g = new THREE.Group(), big = t === 'great', L = big ? 1.5 : 1.0, bw = big ? .3 : .17, bm = SWM[e] || SWM.none, ol = e !== 'ice';
  tm(SWM.cyl, SWM.grip, g, 0, 0, -.04, .045, .045, .3);
  tm(SWM.ball, SWM.gold, g, 0, 0, -.2, .06, .06, .06);
  tm(SWM.box, SWM.gold, g, 0, 0, .13, .07, big ? .52 : .38, .08);
  tm(SWM.blade, bm, g, 0, 0, .17, .028, bw / 2, L, ol);
  tm(SWM.tip, bm, g, 0, 0, .17 + L, .028, bw / 2, big ? .3 : .22, ol);
  const tip = new THREE.Object3D(); tip.position.z = .17 + L * .85; g.add(tip); g.userData.tip = tip; g.userData.len = .2 + .17 + L + (big ? .3 : .22);
  return g;
}
// 使い回す形と材質（装備を付け替えるときに捨てない）
const SHARED = new WeakSet();
// ---------- 影をかるくする（2026-12-27） ----------
// 影は同じ形をもう1回描くので、影の間だけ かるい形に取りかえる（見える形は同じ）。影の地図は 1マス 約3〜6cm なので、5cm より細かい形は影に出ない。
// lite(m)：m を影の間だけ かるい形（同じ点を使い、面だけへらす。骨・ゆれる布でもそのまま動く）で描く
// shadowOf(geos)：形をいくつか合わせて かるくした、影だけの物（武器。部品ごとに描かずに1回ですむ）
const SHC = .05; let SHD = false;
const shRender = renderer.shadowMap.render;
renderer.shadowMap.render = function (...a) { SHD = true; try { return shRender.apply(this, a); } finally { SHD = false; } };
// まとめて描く形（InstancedMesh）は、three.js r128 だと画面の外でも必ず描く（1つ1つの置き場所を知らないため）。置き場所をぜんぶ囲む箱を持たせて、
// カメラにも影の範囲にも入らないときは描かない（1人用の部屋。2026-12-31）。置き場所が毎コマ変わる形（玉・音符など）は、3回変わったらあきらめて、いつも描く。
// 箱は形ごとに覚える（近い・遠いで形を入れかえる物と、影だけ軽い形〔lite〕があるため。入れかえは「変わった」に数えない）
const boxOf = new THREE.Box3(), inFrustum = THREE.Frustum.prototype.intersectsObject;
THREE.Frustum.prototype.intersectsObject = function (o) {
  const c = o.userData.cull; if (!c) return inFrustum.call(this, o);
  const v = o.instanceMatrix.version, n = o.count; if (!n) return false;
  if (c.v !== v || c.n !== n) { if (c.box.size && ++c.moved > 3) { o.userData.cull = null; o.frustumCulled = false; return true; } c.box.clear(); c.v = v; c.n = n; }
  const g = o.geometry; let b = c.box.get(g); if (!b) c.box.set(g, b = instBox(o, g));
  return this.intersectsBox(boxOf.copy(b).applyMatrix4(o.matrixWorld));
};
function instBox(o, g) {
  const m = new THREE.Matrix4(), b = new THREE.Box3(), all = new THREE.Box3(); if (!g.boundingBox) g.computeBoundingBox();
  for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); all.union(b.copy(g.boundingBox).applyMatrix4(m)); }
  return all;
}
function cullAll(root) { root.traverse(o => { if (o.isInstancedMesh && o.userData.cull === undefined) { o.userData.cull = { moved: 0, v: -1, n: 0, box: new Map() }; o.frustumCulled = true; } }); }
// 近い点（SHC のマス）を1つにまとめて、つぶれた面と重なった面を捨てた、点の番号の並び
function thin(geo, cell) {
  const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, at = i => I ? I.getX(i) : i, map = new Map(), rep = new Int32Array(P.count).fill(-1), out = [], seen = new Set(), q = v => Math.round(v / cell) + 512;
  for (let i = 0; i < n; i++) { const v = at(i); if (rep[v] < 0) { const k = (q(P.getX(v)) * 1024 + q(P.getY(v))) * 1024 + q(P.getZ(v)), o = map.get(k); if (o === undefined) map.set(k, v); rep[v] = o === undefined ? v : o; } }
  for (let i = 0; i + 2 < n; i += 3) {
    const a = rep[at(i)], b = rep[at(i + 1)], c = rep[at(i + 2)]; if (a === b || b === c || a === c) continue;
    const m = Math.min(a, b, c), t = m === a ? [a, b, c] : m === b ? [b, c, a] : [c, a, b], k = t.join(); if (seen.has(k)) continue; seen.add(k); out.push(a, b, c);
  }
  return out;
}
const LITE = new WeakMap();
function liteOf(geo) {
  let g = LITE.get(geo); if (g !== undefined) return g || geo;
  const P = geo.attributes.position, n = P ? (geo.index ? geo.index.count : P.count) / 3 : 0;
  if (n < 200 || geo.groups.length || geo.drawRange.count !== Infinity) { LITE.set(geo, null); return geo; }
  const ix = thin(geo, SHC); if (!ix.length || ix.length > n * 2.4) { LITE.set(geo, null); return geo; }
  g = new THREE.BufferGeometry(); for (const k of ['position', 'skinIndex', 'skinWeight']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(ix); if (!geo.boundingSphere) geo.computeBoundingSphere(); g.boundingSphere = geo.boundingSphere;
  LITE.set(geo, g); geo.addEventListener('dispose', () => g.dispose()); return g;
}
function lite(m) { let g = m.geometry; Object.defineProperty(m, 'geometry', { get: () => SHD ? liteOf(g) : g, set: v => { g = v; }, configurable: true, enumerable: true }); return m; }
const SHM = new THREE.MeshBasicMaterial({ color: 0 }); SHARED.add(SHM);
function shadowOf(geos) {
  const B = []; for (const g of geos) { const p = g.attributes.position, a = p.array; for (const i of thin(g, SHC * .7)) B.push(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B, 3)); g.computeBoundingSphere(); SHARED.add(g); return g;
}
function shadowMesh(geo) { const m = new THREE.Mesh(geo, SHM); m.castShadow = true; m.userData.ol = m.userData.sh = true; Object.defineProperty(m, 'visible', { get: () => SHD, set() {}, configurable: true, enumerable: true }); return m; }
// 外した装備の形と材質を捨てる（使い回しているものは残す）
function disposeTree(o) {
  o.traverse(m => {
    if (m.geometry && !SHARED.has(m.geometry)) m.geometry.dispose();
    if (m.material && !SHARED.has(m.material) && m.material !== outlineM && m.material !== outlineSM) m.material.dispose();
  });
}
// ---------- アニメ調の塗り（トゥーン）と黒い輪郭線 ----------
// 光が当たる面は元の色、影の面は少し青みがかった色の2段階で塗る（イラストと同じ塗り方）
// 光の向きはカメラから見て固定（どの角度から見ても顔が明るく、下側とふちに影が入る）
// 箱の兜（材質に BOX が付いているときだけ）：箱の外で、開いたふたより上にある所を描かない。uBox は世界 → 箱の座標。形の数字は boxClip
const BOX_VD = `#ifdef BOX
uniform mat4 uBox; uniform float uBoxR; varying vec3 vBx;
#endif`, BOX_VM = `#ifdef BOX
  vBx = (uBox * modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`, BOX_VR = `#ifdef BOX
  if (transformed.y > 0.0) transformed.y *= 1.0 + uBoxR;
  #endif`, BOX_FD = `#ifdef BOX
uniform vec4 uBoxS, uBoxF; uniform float uBoxT, uBoxL, uBoxE, uBoxB; varying vec3 vBx;
#endif`, BOX_FM = `#ifdef BOX
  { float dx = abs(vBx.x) - uBoxS.x, dz = max(vBx.z - uBoxS.y, -vBx.z - uBoxS.z), d = max(dx, dz); vec2 f = dx > dz ? uBoxF.xy : uBoxF.zw;
    if (vBx.z > uBoxB && (d > uBoxE || vBx.y > uBoxT + uBoxE) && d < f.y * uBoxL && vBx.y > uBoxS.w - min(d, f.y) * f.x + (d > f.y ? 0.03 : 0.006)) discard; }
  #endif`;
const TOON_LIGHT = V3(.25, .72, .65).normalize();
// 骨つきの形（ペンペンの体とヒレ。材質の skinning が true のときだけ）は、骨の計算をしてから塗る。骨のない形は今までと同じ計算
const TOON_V = `
#include <fog_pars_vertex>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
#ifdef HAS_VCOL
attribute vec3 tcol; varying vec3 vCol;
#endif
#ifdef HAS_VSH
attribute vec4 tsh; varying vec4 vSh;
#endif
${BOX_VD}
void main() {
  vUv = uv;
  #ifdef HAS_VCOL
  vCol = tcol;
  #endif
  #ifdef HAS_VSH
  vSh = tsh;
  #endif
  vec3 objectNormal = normal, transformed = position;
  ${BOX_VR}
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  ${BOX_VM}
  vN = normalize(normalMatrix * objectNormal);
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  vV = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const TOON_F = `
#include <fog_pars_fragment>
uniform vec3 uColor; uniform vec3 uShade; uniform vec3 uTint; uniform vec3 uLight;
uniform float uGloss; uniform float uOpacity; uniform vec3 uSpec;
#ifdef HAS_MAP
uniform sampler2D tMap;
#endif
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
#ifdef HAS_VCOL
varying vec3 vCol;
#endif
#ifdef HAS_VSH
varying vec4 vSh;
#endif
${BOX_FD}
void main() {
  ${BOX_FM}
  vec3 base = uColor;
  #ifdef HAS_MAP
  base *= texture2D(tMap, vUv).rgb;
  #endif
  #ifdef HAS_VCOL
  base *= vCol;
  #endif
  #ifdef HAS_VSH
  vec3 shd = vSh.rgb, spc = mix(vec3(1.0), base, 0.18); float gls = max(vSh.a, 0.0);
  #else
  vec3 shd = uShade, spc = uSpec; float gls = uGloss;
  #endif
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vV);
  vec3 L = normalize(uLight);
  float lit = smoothstep(-0.07, 0.03, dot(N, L));
  vec3 c = mix(base * shd, base, lit);
  float s = pow(max(dot(N, normalize(L + V)), 0.0), 70.0);
  // つや：真っ白を足すのではなく「つや色」に寄せる（黄色い部品が白飛びしないように）
  c = mix(c, spc, gls * smoothstep(0.5, 0.58, s) * 0.75);
  c += smoothstep(0.7, 0.92, 1.0 - max(dot(N, V), 0.0)) * lit * 0.07;
  #ifdef HAS_VSH
  c = mix(c, base * 0.97, step(vSh.a, -0.5) * 0.9);   // 光る所（つやが -1）：影もつやも付けず、いつも明るい色のまま
  #endif
  float t = max(uTint.r, max(uTint.g, uTint.b));
  c = mix(c, uTint / max(t, 0.001) * 0.95, clamp(t * t * 0.9 + t * 0.35, 0.0, 0.85));
  gl_FragColor = vec4(c, uOpacity);
  #include <fog_fragment>
}`;
// emissive（uTint）：ダメージ時の赤・燃焼のオレンジ・鈍足の青などの「色かぶせ」に使う
function toonMat(color, o) {
  o = o || {};
  const op = o.opacity === undefined ? 1 : o.opacity, defines = {};
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uColor: { value: new THREE.Color(color) }, uShade: { value: new THREE.Color(o.shade === undefined ? 0xc9d0e6 : o.shade) },
    uTint: { value: new THREE.Color(o.tint || 0) }, uLight: { value: TOON_LIGHT }, uGloss: { value: o.gloss || 0 }, uSpec: { value: new THREE.Color(o.spec === undefined ? 0xffffff : o.spec) }, uOpacity: { value: op }, tMap: { value: null },
  }]);
  if (o.map) { defines.HAS_MAP = ''; uniforms.tMap.value = o.map; }
  if (o.vcol) defines.HAS_VCOL = '';
  if (o.vsh) defines.HAS_VSH = '';   // 影の色とつやも形の点ごとに持つ（tsh。武器：金・鉄・革・宝石を1つの材質で描く）
  const m = new THREE.ShaderMaterial({ uniforms, defines, vertexShader: TOON_V, fragmentShader: TOON_F, fog: true, side: o.side || THREE.FrontSide, transparent: op < 1, depthWrite: op >= 1 });
  m.emissive = uniforms.uTint.value;
  if (o.skin) m.skinning = true;   // 骨つきの形だけに使う（骨のない形と同じ材質を使い回さない。r128 は形ごとに切りかえない）
  return m;
}
// 輪郭線：形を法線方向に少しふくらませた「裏側だけ描く黒い殻」を重ねる。太さは画面上でほぼ一定
const outlineM = new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uPx: { value: 1.7 }, uK: { value: .002 }, uColor: { value: new THREE.Color(0x1c1820) } }]),
  vertexShader: `
uniform float uPx; uniform float uK; attribute vec3 onrm;
#include <fog_pars_vertex>
#include <skinning_pars_vertex>
${BOX_VD}
void main() {
  vec3 objectNormal = onrm, transformed = position;
  ${BOX_VR}
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  ${BOX_VM}
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  vec3 n = normalize(normalMatrix * objectNormal);
  mvPosition.xyz += n * clamp(uPx * uK * -mvPosition.z, 0.006, 0.035);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
  fragmentShader: `
uniform vec3 uColor;
#include <fog_pars_fragment>
${BOX_FD}
void main() {
  ${BOX_FM}
  gl_FragColor = vec4(uColor, 1.0);
  #include <fog_fragment>
}`,
  side: THREE.BackSide, fog: true,
});
// 骨つきの形（ペンペンの体とヒレ）の輪郭線。数字（太さ・色）は outlineM と同じものを使う
const outlineSM = new THREE.ShaderMaterial({ uniforms: outlineM.uniforms, vertexShader: outlineM.vertexShader, fragmentShader: outlineM.fragmentShader, side: THREE.BackSide, fog: true });
outlineSM.skinning = true;
// 角ばった形でも輪郭線が割れないように、同じ位置の頂点の法線を平均したものを用意する
function outlineNormals(geo) {
  if (geo.attributes.onrm) return geo;
  const p = geo.attributes.position, n = geo.attributes.normal, acc = new Map(), keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4);
    keys.push(k); const a = acc.get(k) || [0, 0, 0];
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); acc.set(k, a);
  }
  const out = new Float32Array(p.count * 3);
  keys.forEach((k, i) => { const a = acc.get(k), l = Math.hypot(a[0], a[1], a[2]) || 1; out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; });
  geo.setAttribute('onrm', new THREE.BufferAttribute(out, 3));
  return geo;
}
function addOutline(mesh) { const o = new THREE.Mesh(outlineNormals(mesh.geometry), outlineM); o.userData.ol = true; mesh.add(o); return mesh; }
// トゥーン用の部品を置く（影を落とす・輪郭線つき）
function tm(geo, mat, parent, x, y, z, sx, sy, sz, ol) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  if (sx !== undefined) m.scale.set(sx, sy, sz);
  // 小さい部品は影を落とさない（スマホの負担を減らす）
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  m.castShadow = geo.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z) > .2; if (m.castShadow) lite(m);
  parent.add(m);
  if (ol !== false) addOutline(m);
  return m;
}
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 球を変形して作る形（しずく形のヒレ・くちばしなど）。法線は元の球のものを使う（継ぎ目が出ない）
function warpSphere(ws, hs, fn) {
  const g = new THREE.SphereGeometry(1, ws, hs), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = fn(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, v[0], v[1], v[2]); }
  return g;
}

// ---------- ペンペンの体 ----------
// 正面のイラストから測った体の輪郭（[半径, 高さ]）。高さ0が体の底で、体は足の上に PEN_LIFT だけ浮いて乗る
const PEN_LIFT = .07;
const BODY_PROFILE = new THREE.SplineCurve([
  [0, 0], [.12, .004], [.2, .016], [.27, .042], [.334, .081], [.392, .124], [.434, .167], [.465, .211], [.488, .254], [.504, .297], [.519, .351],
  [.528, .405], [.532, .46], [.535, .52], [.53, .58], [.521, .64], [.513, .7], [.505, .76], [.496, .82], [.486, .88], [.471, .95], [.454, 1.02],
  [.431, 1.087], [.404, 1.15], [.37, 1.21], [.33, 1.262], [.279, 1.313], [.221, 1.355], [.165, 1.383], [.1, 1.404], [.045, 1.416], [0, 1.42],
].map(([r, y]) => new THREE.Vector2(r, y))).getPoints(64).map(v => new THREE.Vector2(Math.max(v.x, 1e-4), v.y));
// 横から見た形：前（お腹側）は少し平たく、おしりの下の方は後ろにふくらむ
const bodyDepth = (y, z) => z >= 0 ? .965 - .06 * Math.exp(-(((y - .12) / .14) ** 2)) : .97 + .24 * Math.exp(-(((y - .13) / .2) ** 2));
// 高さ y での体の半径（正面から見た幅の半分）
function surfR(y) {
  const P = BODY_PROFILE; let lo = 0, hi = P.length - 1;
  if (y <= P[0].y) return P[0].x; if (y >= P[hi].y) return 0;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].y > y) hi = m; else lo = m; }
  return P[lo].x + (P[hi].x - P[lo].x) * (y - P[lo].y) / (P[hi].y - P[lo].y);
}
// 正面から見て (x, y) の位置にある体の表面の前後位置
const surfZ = (x, y) => Math.sqrt(Math.max(0, surfR(y) ** 2 - x * x)) * bodyDepth(y, 1);
// 点 p が体にめりこんでいたら、方向 n に押し出して表面から gap だけ離す
function conform(p, n, gap) {
  for (let i = 0; i < 8; i++) {
    const r = surfR(p.y); if (r <= 0) break;
    const d = r + gap - Math.hypot(p.x, p.z / bodyDepth(p.y, p.z)); if (d <= 0) break;
    p.addScaledVector(n, d * 1.15);
  }
  return p;
}
// くちばし（正面から見た形）。x' はくちばしの中心から端までを 0〜1 にした値
const BK_W = .125, BK_Y = .898;
const beakTop = q => BK_Y + .085 * Math.pow(Math.max(0, 1 - Math.pow(q, 1.9)), .9);   // 上の輪郭
const beakMid = q => BK_Y - .027 * Math.pow(1 - q, 1.3);                               // 口の線
const beakBot = q => BK_Y - .072 * Math.pow(Math.max(0, 1 - q * q), .9);               // 下の輪郭
// チューリップ（お腹のマーク）：イラストの線をそのままなぞった点（右半分、上から時計回り）。左右対称に使う
const TULIP = [[0, .5184], [.0198, .5004], [.0288, .4896], [.036, .4788], [.0432, .468], [.0486, .4572], [.054, .4464], [.0594, .4374], [.0612, .4464],
  [.0684, .4572], [.0774, .468], [.0882, .4788], [.099, .4896], [.1134, .5004], [.1224, .5094], [.1278, .5004], [.135, .4896], [.1404, .4788],
  [.144, .468], [.1494, .4572], [.1512, .4464], [.1548, .4356], [.1566, .4248], [.1584, .4068], [.1584, .3888], [.1566, .3708], [.1548, .36],
  [.153, .3492], [.1494, .3384], [.144, .3276], [.1386, .3168], [.1314, .306], [.1242, .2952], [.1134, .2844], [.1008, .2736], [.0828, .2628],
  [.0576, .252], [.0324, .2448], [0, .2412]];
// 頭と体の装備の部品キット（js/gear.js）
const GK = window.GearKit ? GearKit({ THREE, toonMat, outlineNormals, outlineM, SHARED, surfR, bodyDepth, TULIP, lite }) : null;
// 武器の部品キット（js/weapons.js。作り直した武器の形は js/weapons2.js で、装備の部品の道具 GK.tools を使う）
const WK = window.WeaponKit ? WeaponKit({ THREE, toonMat, outlineNormals, outlineM, SHARED, TULIP, shadowOf, shadowMesh, tools: GK && GK.tools }) : null;
// 工房で変えた武器の色（GD.look：{ 武器: { 'sword.blade.flat': '#rrggbb' } }）。元の色の材質の名前は GD.lookBase に残す（工房が読む）
GD.lookBase = {};
if (WK) {
  const names = new Map(Object.entries(WK.MAT).map(([k, v]) => [v, k]));
  const walk = (o, path, out) => { for (const k of Object.keys(o)) { const v = o[k], p = path ? path + '.' + k : k; if (names.has(v)) out[p] = names.get(v); else if (GD.isObj(v)) walk(v, p, out); } };
  for (const id of Object.keys(WK.RECIPES)) walk(WK.RECIPES[id], '', GD.lookBase[id] = {});
  for (const id of Object.keys(GD.look)) {
    const L = GD.look[id], B = GD.lookBase[id]; if (!GD.isObj(L) || !B) continue;
    for (const [path, hex] of Object.entries(L)) {
      if (!B[path] || !/^#[0-9a-f]{6}$/i.test(hex)) continue;
      const ks = path.split('.'), last = ks.pop(); let o = WK.RECIPES[id]; for (const k of ks) o = o[k];
      o[last] = Object.assign({}, WK.MAT[B[path]], { c: parseInt(hex.slice(1), 16) });
    }
  }
}
// お腹のクリーム色の部分の輪郭（[高さ, 半分の幅]）
const BELLY = [[.737, 0], [.713, .128], [.686, .18], [.659, .218], [.632, .247], [.605, .27], [.578, .29], [.551, .308], [.524, .324], [.497, .337],
  [.47, .349], [.443, .358], [.416, .367], [.389, .376], [.362, .382], [.335, .385], [.308, .388], [.281, .388], [.254, .384], [.227, .38],
  [.2, .374], [.173, .365], [.146, .353], [.119, .338], [.092, .317], [.065, .29], [.038, .25], [.01, .2], [-.02, .12], [-.03, 0]];
// 正面から見た顔とお腹の絵（単位はゲーム内の長さ。x：右が＋、y：上が＋）。目は別の部品（表情が変わる）
function drawFace(c) {
  const poly = (pts, mirror) => {
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    if (mirror) for (let i = pts.length - 1; i >= 0; i--) c.lineTo(-pts[i][0], pts[i][1]);
    c.closePath();
  };
  // お腹（クリーム色。下の方は少し暗いベージュ）
  poly(BELLY.map(([y, w]) => [w, y]), true);
  c.save(); c.clip();
  c.fillStyle = '#fff8e3'; c.fillRect(-.6, -.1, 1.2, 1);
  c.fillStyle = '#ded1c0'; c.beginPath(); c.moveTo(-.6, -.1); c.lineTo(-.6, .25); c.lineTo(-.4, .25); c.quadraticCurveTo(0, -.03, .4, .25); c.lineTo(.6, .25); c.lineTo(.6, -.1); c.closePath(); c.fill();
  c.restore();
  poly(BELLY.map(([y, w]) => [w, y]), true); c.lineWidth = .0075; c.strokeStyle = '#a8927a'; c.stroke();
  // チューリップ
  poly(TULIP, true); c.fillStyle = '#fedf58'; c.fill(); c.lineWidth = .0075; c.lineJoin = 'round'; c.strokeStyle = '#b3913a'; c.stroke();
  // くちばしの下の影（水色）と、口の中（くちばしを開けたときに見える）
  c.fillStyle = '#c9d3e6'; c.beginPath();
  for (let i = 0; i <= 24; i++) { const q = i / 12 - 1; c.lineTo(q * BK_W + .008, beakBot(Math.abs(q)) - .002); }
  for (let i = 24; i >= 0; i--) { const q = i / 12 - 1; c.lineTo(q * BK_W * 1.02 + .012, beakBot(Math.abs(q)) - .03 * (1 - q * q) - .002); }
  c.fill();
  c.fillStyle = '#5c1a26'; c.beginPath();
  for (let i = 0; i <= 24; i++) { const q = i / 12 - 1; c.lineTo(q * BK_W * .98, beakMid(Math.abs(q)) + .004); }
  for (let i = 24; i >= 0; i--) { const q = i / 12 - 1; c.lineTo(q * BK_W * .98, beakBot(Math.abs(q)) + .004); }
  c.fill();
  c.fillStyle = '#d0506a'; c.beginPath(); c.ellipse(0, .848, .055, .018, 0, 0, Math.PI * 2); c.fill();
  // くちばしのまわりの黒い線（顔に描いておくと、どの角度でも輪郭がとぎれない）
  c.beginPath();
  for (let i = 0; i <= 40; i++) { const q = i / 20 - 1; c.lineTo(q * BK_W, beakTop(Math.abs(q))); }
  for (let i = 40; i >= 0; i--) { const q = i / 20 - 1; c.lineTo(q * BK_W, beakBot(Math.abs(q))); }
  c.closePath(); c.lineWidth = .011; c.lineJoin = 'round'; c.strokeStyle = '#17131a'; c.stroke();
  // 角の横に落ちる水色の影
  for (const s of [-1, 1]) {
    c.fillStyle = 'rgba(190,203,226,.9)'; c.beginPath();
    c.moveTo(.291 * s, 1.132); c.lineTo(.331 * s, 1.3); c.lineTo(.352 * s, 1.3); c.lineTo(.314 * s, 1.12); c.closePath(); c.fill();
  }
  // ほっぺ（ピンクのぼかしと、手描きの線：左は「ʌʌ/」、右は「N/」）
  for (const s of [-1, 1]) {
    c.save(); c.translate(.327 * s, .911); c.scale(1, .72);
    const cg = c.createRadialGradient(0, 0, 0, 0, 0, .105); cg.addColorStop(0, 'rgba(255,140,150,.5)'); cg.addColorStop(.55, 'rgba(255,150,160,.3)'); cg.addColorStop(1, 'rgba(255,160,170,0)');
    c.fillStyle = cg; c.beginPath(); c.arc(0, 0, .105, 0, Math.PI * 2); c.fill(); c.restore();
  }
  c.strokeStyle = '#df7680'; c.lineWidth = .0068; c.lineCap = c.lineJoin = 'round';
  const line = pts => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  line([[-.379, .893], [-.341, .929], [-.339, .891], [-.302, .923], [-.302, .889], [-.273, .916]]);
  line([[.269, .891], [.296, .923], [.301, .891], [.332, .925]]);
  line([[.339, .891], [.368, .927]]);
}
// 正面の絵を、卵形の体に正面から投影して貼る（1回だけ作って全員で使い回す）
function makeBodyTex() {
  const S = 800, DW = 960, DH = 1160;
  const dc = document.createElement('canvas'); dc.width = DW; dc.height = DH;
  const d = dc.getContext('2d'); d.setTransform(S, 0, 0, -S, DW / 2, DH); drawFace(d);
  const src = d.getImageData(0, 0, DW, DH).data;
  const TW = 2048, TH = 1024, tc = document.createElement('canvas'); tc.width = TW; tc.height = TH;
  const t = tc.getContext('2d'), img = t.createImageData(TW, TH), o = img.data; o.fill(255);
  const P = BODY_PROFILE, N = P.length - 1;
  for (let j = 0; j < TH; j++) {
    const f = (1 - (j + .5) / TH) * N, k = Math.min(N - 1, Math.floor(f)), u = f - k;
    const r = P[k].x + (P[k + 1].x - P[k].x) * u, Y = P[k].y + (P[k + 1].y - P[k].y) * u;
    const py = DH - Y * S - .5;
    if (py < 0 || py >= DH - 1) continue;
    const y0 = Math.floor(py), fy = py - y0;
    for (let i = TW / 4; i < TW * 3 / 4; i++) {
      const px = DW / 2 + r * Math.sin(Math.PI + (i + .5) / TW * Math.PI * 2) * S - .5;
      if (px < 0 || px >= DW - 1) continue;
      const x0 = Math.floor(px), fx = px - x0, a = (y0 * DW + x0) * 4, b = a + DW * 4;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      const al = (src[a + 3] * w00 + src[a + 7] * w10 + src[b + 3] * w01 + src[b + 7] * w11) / 255;
      if (al <= 0) continue;
      const q = (j * TW + i) * 4;
      for (let ch = 0; ch < 3; ch++) {
        // 透明度で重みをつけて混ぜる（ふちが黒ずまないように）
        const cv = (src[a + ch] * src[a + 3] * w00 + src[a + 4 + ch] * src[a + 7] * w10 + src[b + ch] * src[b + 3] * w01 + src[b + 4 + ch] * src[b + 7] * w11) / 255 / al;
        o[q + ch] = 255 * (1 - al) + cv * al;
      }
    }
  }
  t.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(tc); tex.anisotropy = 4;
  return tex;
}
// ---------- 目と表情 ----------
// 目は顔の上に乗った薄いおわん形の部品。表情ごとの絵を1枚の画像（4×4マス）にまとめ、マスを切り替えて表情を変える
const EXPR = ['normal', 'blink', 'angry', 'hurt', 'ko', 'happy', 'dizzy', 'sad'];
const EYE_X = .188, EYE_Y = 1.01, EYE_R = .09;   // 目の中心と、1マスに描く範囲（半径）
function drawEye(c, e, s) {
  const r = .066, ink = '#17131a', inner = -s;   // inner：顔の中心側（x の向き）
  c.lineCap = c.lineJoin = 'round';
  const stroke = (w, pts) => { c.strokeStyle = ink; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  const curve = (w, a, m, b) => { c.strokeStyle = ink; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); c.stroke(); };
  const ball = (lid, shine) => {
    c.save();
    if (lid) { c.beginPath(); c.moveTo(lid[0][0], lid[0][1]); c.lineTo(lid[1][0], lid[1][1]); c.lineTo(lid[1][0], -.2); c.lineTo(lid[0][0], -.2); c.closePath(); c.clip(); }
    const g = c.createRadialGradient(-.016, .022, .004, 0, 0, r + .004);
    g.addColorStop(0, '#fff3a0'); g.addColorStop(.45, '#fde35a'); g.addColorStop(1, '#e9bd22');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,249,196,.8)'; c.beginPath(); c.ellipse(-.004, -.035, .037, .019, 0, 0, Math.PI * 2); c.fill();
    if (shine) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(shine[0], shine[1], shine[2], 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = ink; c.lineWidth = .0135; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
    c.restore();
    if (lid) { c.save(); c.beginPath(); c.arc(0, 0, r + .009, 0, Math.PI * 2); c.clip(); stroke(.017, lid); c.restore(); }
  };
  if (e === 'normal') ball(null, [.026, .03, .021]);
  else if (e === 'blink') curve(.015, [-.06, .008], [0, -.04], [.06, .008]);
  else if (e === 'angry') ball([[s * .09, .05], [inner * .09, -.002]], [.02, -.008, .015]);
  else if (e === 'sad') ball([[inner * .09, .05], [s * .09, .004]], [.018, -.012, .014]);
  else if (e === 'hurt') { const k = inner; stroke(.018, [[-k * .04, .045], [k * .036, 0], [-k * .04, -.045]]); }
  else if (e === 'ko') { stroke(.017, [[-.042, -.042], [.042, .042]]); stroke(.017, [[-.042, .042], [.042, -.042]]); }
  else if (e === 'happy') curve(.017, [-.054, -.018], [0, .07], [.054, -.018]);
  else if (e === 'dizzy') {
    ball(null, null); const pts = [];
    for (let a = 0; a <= Math.PI * 6; a += .2) { const rr = .004 + .05 * a / (Math.PI * 6); pts.push([Math.cos(a * s) * rr, Math.sin(a * s) * rr]); }
    stroke(.0095, pts);
  }
}
let EYE_TEX = null;
function makeEyeTex() {
  const C = 256, cv = document.createElement('canvas'); cv.width = cv.height = C * 4;
  const c = cv.getContext('2d'), K = C / (2 * EYE_R);
  EXPR.forEach((e, i) => [-1, 1].forEach((s, j) => {
    const n = i * 2 + j; c.setTransform(K, 0, 0, -K, (n % 4) * C + C / 2, (n >> 2) * C + C / 2); drawEye(c, e, s);
  }));
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
  return tex;
}
const EYE_V = `
#include <fog_pars_vertex>
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const EYE_F = `
#include <fog_pars_fragment>
uniform sampler2D tMap; uniform vec2 uCell; uniform vec3 uGlow, uHalo; varying vec2 vUv;
void main() {
  vec4 c = texture2D(tMap, uCell + clamp(vUv, 0.01, 0.99) * 0.25);
  if (c.a < 0.03) discard;
  if (uGlow.g > 0.0) { float l = dot(c.rgb, vec3(0.333)); c.rgb = mix(uHalo, uGlow, smoothstep(0.15, 0.5, l)); }   // 顔が暗い兜の中：目は光の色、黒い線はふちの色
  gl_FragColor = c;
  #include <fog_fragment>
}`;
function eyeMat() {
  if (!EYE_TEX) EYE_TEX = makeEyeTex();
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tMap: { value: null }, uCell: { value: new THREE.Vector2(0, .75) }, uGlow: { value: new THREE.Color(0) }, uHalo: { value: new THREE.Color(0) } }]),
    vertexShader: EYE_V, fragmentShader: EYE_F, fog: true, transparent: true, depthWrite: false,
  }), u = m.uniforms;
  u.tMap.value = EYE_TEX;   // 画像は全員で1枚（merge の後に入れないと1羽ごとに複製される）
  return m;
}
// 目のおわん：正面から見て丸く見えるように、正面の位置で絵を貼る
function eyeGeo(s) {
  const cx = EYE_X * s, cy = EYE_Y, RS = [0, .02, .038, .052, .062, .069, .0745, .08, .086, EYE_R], NA = 32;
  const bump = q => q <= .0745 ? .012 + .02 * (1 - (q / .0745) ** 2) : .012 * Math.max(0, 1 - (q - .0745) / (EYE_R - .0745));
  const pos = [], uv = [], idx = [];
  RS.forEach((q, i) => {
    const n = i ? NA : 1;
    for (let j = 0; j < n; j++) {
      const a = j / NA * Math.PI * 2, x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q;
      pos.push(x, y, surfZ(x, y) + bump(q)); uv.push(.5 + Math.cos(a) * q / (2 * EYE_R), .5 + Math.sin(a) * q / (2 * EYE_R));
    }
  });
  for (let j = 0; j < NA; j++) idx.push(0, 1 + j, 1 + (j + 1) % NA);
  for (let i = 1; i < RS.length - 1; i++) for (let j = 0; j < NA; j++) {
    const a = 1 + (i - 1) * NA + j, b = 1 + (i - 1) * NA + (j + 1) % NA, c = a + NA, d = b + NA;
    idx.push(a, c, d, a, d, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); return g;
}
function setExpr(P, e) {
  if (P.expr === e) return; P.expr = e;
  const i = Math.max(0, EXPR.indexOf(e));
  P.eyes.forEach((m, j) => { const n = i * 2 + j; m.material.uniforms.uCell.value.set((n % 4) * .25, 1 - ((n >> 2) + 1) * .25); });
}
// ---------- 角とくちばし（三角形を並べて作る） ----------
// 三角形の配列から形を作る。dir を渡すと、その向きに面が向くように頂点の順番をそろえる
// 輪郭線の向き（onrm）：点に .o があればそれを使い、なければ同じ位置の面の向きを平均する
function triGeo(tris) {
  const pos = [], col = [], ol = [], keys = [], acc = new Map(), a = V3(0, 0, 0), b = V3(0, 0, 0), n = V3(0, 0, 0);
  for (const [p0, p1, p2, cl, dir] of tris) {
    a.subVectors(p1, p0); b.subVectors(p2, p0); n.crossVectors(a, b);
    if (n.lengthSq() < 1e-12) continue;
    let q = [p0, p1, p2];
    if (dir && n.dot(dir) < 0) { q = [p0, p2, p1]; n.negate(); }
    n.normalize();
    for (const p of q) {
      pos.push(p.x, p.y, p.z); col.push(cl[0], cl[1], cl[2]); ol.push(p.o || null);
      const k = Math.round(p.x * 1e4) + ',' + Math.round(p.y * 1e4) + ',' + Math.round(p.z * 1e4); keys.push(k);
      if (!p.o) acc.set(k, (acc.get(k) || V3(0, 0, 0)).add(n));
    }
  }
  const on = new Float32Array(pos.length);
  ol.forEach((o, i) => { const v = o || acc.get(keys[i]).clone().normalize(); on[i * 3] = v.x; on[i * 3 + 1] = v.y; on[i * 3 + 2] = v.z; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tcol', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setAttribute('onrm', new THREE.BufferAttribute(on, 3));
  g.computeVertexNormals(); return g;
}
const hex3 = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// 角：目の上から頭に沿って生え、外側・上・少し後ろへ伸びる平たい刃。外側のふちは濃い金色の面取り、内側のふちは明るい線
function hornGeo(s) {
  const T = V3(.395 * s, 1.564, -.01);
  const corner = [[.291, 1.132], [.241, 1.073], [.097, 1.055]];   // 根元：外側の角 → 面取りの角 → 内側の角（目に隠れる）
  const base = w => {
    const [A, B, k] = w <= .25 ? [corner[0], corner[1], w / .25] : [corner[1], corner[2], (w - .25) / .75];
    const x = (A[0] + (B[0] - A[0]) * k) * s, y = A[1] + (B[1] - A[1]) * k;
    return V3(x, y, surfZ(x, y));
  };
  const Bo = base(0), Bi = base(1), n = new THREE.Vector3().crossVectors(Bi.clone().sub(Bo), T.clone().sub(Bo)).normalize();
  if (n.z < 0) n.negate();
  const W = [0, .25, .92, 1], prof = [0, 1, .55, 0], NS = 18;
  const H = t => (.004 + .03 * smooth(0, .2, t)) * Math.pow(1 - t, .8);
  const back = [], front = [], nb = n.clone().negate(), down = Bo.clone().add(Bi).multiplyScalar(.5).sub(T).normalize();
  // 輪郭線の向き：ふちは刃の面にそって外へ、表は前、裏は後ろ、先端は先へ、根元は下へ（薄い刃でも線が消えない）
  const side = Bo.clone().sub(Bi); side.addScaledVector(n, -side.dot(n)).normalize();
  const flat = v => v.addScaledVector(n, -v.dot(n)).normalize();
  const eo = flat(side.clone().addScaledVector(down, -.35)), ei = flat(side.clone().negate().addScaledVector(down, -.2));
  for (let i = 0; i <= NS; i++) {
    const t = i / NS, bk = [], fr = [];
    for (let k = 0; k < W.length; k++) {
      const p = conform(base(W[k]).lerp(T, t), n, .003), f = p.clone().addScaledVector(n, H(t) * prof[k]);
      if (k === 0 || k === W.length - 1) p.o = f.o = (k ? ei : eo).clone().addScaledVector(n, .3);
      else { p.o = nb.clone(); f.o = n.clone(); }
      if (i === 0) { p.o = p.o.clone().add(down); f.o = f.o.clone().add(down); }
      if (i === NS) p.o = f.o = down.clone().negate().addScaledVector(n, .3);
      p.o.normalize(); f.o.normalize();
      bk.push(p); fr.push(f);
    }
    back.push(bk); front.push(fr);
  }
  const C = [hex3(0xd9a548), hex3(0xfee25c), hex3(0xfff3b4)], CB = hex3(0xf0c850), CC = hex3(0xcf9a42), tris = [];
  for (let i = 0; i < NS; i++) for (let k = 0; k < W.length - 1; k++) {
    const f = front, b = back;
    tris.push([f[i][k], f[i + 1][k], f[i + 1][k + 1], C[k], n], [f[i][k], f[i + 1][k + 1], f[i][k + 1], C[k], n]);
    tris.push([b[i][k], b[i + 1][k], b[i + 1][k + 1], CB, nb], [b[i][k], b[i + 1][k + 1], b[i][k + 1], CB, nb]);
  }
  for (let k = 0; k < W.length - 1; k++) {
    tris.push([front[0][k], back[0][k], back[0][k + 1], CC, down], [front[0][k], back[0][k + 1], front[0][k + 1], CC, down]);
  }
  return triGeo(tris);
}
// くちばし：上と下に分かれた、先のとがった平たい形。顔の表面から生えるので、どの角度から見てもすき間ができない
// part 'u'：上くちばし、'l'：下くちばし（口の線を軸に開く）
function beakGeo(part) {
  const up = part === 'u', Hm = up ? .082 : .066;
  const US = [-1, -.88, -.75, -.6, -.45, -.3, -.15, 0, .15, .3, .45, .6, .75, .88, 1];
  const VS = up ? [0, .14, .28, .42, .56, .7, .84, 1] : [0, .12, .3, .48, .66, .83, 1];
  const edge = q => up ? beakTop(q) : beakBot(q);
  const cross = u => Math.pow(Math.max(0, 1 - u * u), .55);
  const prof = v => (1 - v) * (1 + (up ? .75 : .45) * v);
  const P = (u, v, h) => {
    const q = Math.abs(u), x = u * BK_W, y = beakMid(q) + (edge(q) - beakMid(q)) * v;
    return V3(x, y, surfZ(x, y) + h);
  };
  // ふち（顔に接するところ）の輪郭線は、顔にそって外向き＋少し前に出す（顔に埋もれて消えないように）
  const rimDir = p => { const s = V3(p.x, .3, p.z).normalize(), o = V3(p.x, p.y - BK_Y, 0); o.addScaledVector(s, -o.dot(s)).normalize(); return o.addScaledVector(s, .7).normalize(); };
  const fr = [], bk = [], ins = [];
  US.forEach(u => {
    const F = [], B = [], L = [], rimU = Math.abs(u) === 1;
    VS.forEach(v => {
      const f = P(u, v, Hm * cross(u) * prof(v)), b = P(u, v, -.012 * cross(u) * (1 - v * v));
      if (rimU || v === 1) f.o = b.o = rimDir(f);
      F.push(f); B.push(b);
    });
    for (let k = 0; k <= 3; k++) { const p = P(u, 0, -.012 * cross(u) + (Hm + .012) * cross(u) * k / 3); if (rimU) p.o = rimDir(p); L.push(p); }
    fr.push(F); bk.push(B); ins.push(L);
  });
  // 色：上は明るい黄色。下は濃い金色で、口の線（こげ茶）とそのすぐ下の明るい帯をつける
  const CU = hex3(0xfdd560), CL = [hex3(0x4a3018), hex3(0xe8b452)], CLd = hex3(0xdaa946);
  const colF = j => up ? CU : (j === 0 ? CL[0] : j === 1 ? CL[1] : CLd);
  const CI = up ? hex3(0x7a2230) : hex3(0xc8485e), CB = up ? CU : CLd, tris = [];
  const out = V3(0, 0, 1), inn = V3(0, 0, -1), lip = V3(0, up ? -1 : 1, 0);
  for (let i = 0; i < US.length - 1; i++) {
    for (let j = 0; j < VS.length - 1; j++) {
      const c = colF(j);
      tris.push([fr[i][j], fr[i + 1][j], fr[i + 1][j + 1], c, out], [fr[i][j], fr[i + 1][j + 1], fr[i][j + 1], c, out]);
      tris.push([bk[i][j], bk[i + 1][j], bk[i + 1][j + 1], CB, inn], [bk[i][j], bk[i + 1][j + 1], bk[i][j + 1], CB, inn]);
    }
    for (let k = 0; k < 3; k++) tris.push([ins[i][k], ins[i + 1][k], ins[i + 1][k + 1], CI, lip], [ins[i][k], ins[i + 1][k + 1], ins[i][k + 1], CI, lip]);
  }
  return triGeo(tris);
}
// 足：上から見ると3本指の水かき。かかと（体の下）は厚く、指先に行くほど薄い。ふちは丸く、指の間に溝
function footGeo() {
  const FR = [.42, .7, .86, .95, 1], Z0 = -.02, AN = [];   // AN：まわりの角度。指のある前だけ細かく、丸いかかとは粗く
  for (let a = -1.12; a < 1.12; a += .053) AN.push(a); for (let i = 0, n = 24, a0 = AN[AN.length - 1]; i < n; i++) AN.push(a0 + (Math.PI * 2 - 1.12 - a0) * (i + 1) / (n + 1)); const NA = AN.length;
  const toes = [-.62, 0, .62], gaps = [-.31, .31];
  const R = a => {
    let lobe = 0; toes.forEach((c, i) => { lobe = Math.max(lobe, (i === 1 ? 1.08 : 1) * Math.exp(-(((a - c) / .27) ** 2))); });
    return .125 + .115 * lobe * smooth(1.55, 1.02, Math.abs(a));
  };
  const thick = z => .04 + .048 * (1 - smooth(-.06, .2, z));            // かかと .088 → 指先 .04
  const prof = f => f < .5 ? 1 : Math.sqrt(Math.max(0, 1 - ((f - .5) / .5) ** 2));   // ふちの丸み
  const pos = [], col = [], idx = [];
  const C0 = hex3(0xfcd45b), CH = hex3(0xe3ae4a), CG = hex3(0xc8923a);
  const put = (x, y, z, c) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; };
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const top0 = put(0, thick(Z0), Z0, CH);
  const ring = [];
  FR.forEach(f => {
    const row = [];
    for (let j = 0; j < NA; j++) {
      const a = angDiff(0, AN[j]), r = R(a) * f, x = Math.sin(a) * r, z = Z0 + Math.cos(a) * r * (Math.cos(a) < 0 ? .85 : 1);
      let g = 0; for (const c of gaps) g = Math.max(g, Math.exp(-(((a - c) / .055) ** 2)) * smooth(.45, .75, f));
      const y = thick(z) * prof(f) * (1 - .3 * g);
      let c = mix(CH, C0, smooth(-.04, .1, z)); c = mix(c, CG, g * .9);
      row.push(put(x, y, z, c));
    }
    ring.push(row);
  });
  for (let j = 0; j < NA; j++) idx.push(top0, ring[0][j], ring[0][(j + 1) % NA]);
  for (let i = 0; i < FR.length - 1; i++) for (let j = 0; j < NA; j++) {
    const a = ring[i][j], b = ring[i][(j + 1) % NA], c = ring[i + 1][j], d = ring[i + 1][(j + 1) % NA];
    idx.push(a, c, d, a, d, b);
  }
  // 裏（平ら）
  const bot0 = put(0, 0, Z0, CH), rim = ring[FR.length - 1].map(k => put(pos[k * 3], 0, pos[k * 3 + 2], CH));
  for (let j = 0; j < NA; j++) idx.push(bot0, rim[(j + 1) % NA], rim[j]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('tcol', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
// ---------- ペンペンの骨（2026-12-19。企画書「ペンペンの体のしくみ」） ----------
// 体：お腹（根元）→ 胸 → 頭 の3本。骨の付け根の高さと効き方は、体の高さ（形から測る）の割合で決める（形を作り直しても使い回せる）
//   belly お腹の骨の付け根・chest/head [付け根, 幅]：付け根 ± 幅 の間で、下の骨から上の骨へなめらかにうつる
// ヒレ：付け根 → 中ほど の2本。fmid [中ほどの骨の付け根, 幅]（付け根 0〜先 1 の割合）・fmax 中ほどを曲げられる角（ひじに見えないように小さく）
// 骨の角度が 0 なら今までと同じ形。曲げるのは地形の動きと武器のモーション（毎コマ anim の始めに 0 にもどす）
//   z 骨の前後の位置（体の座標。- で背中の方。背骨のように背中寄りにすると、そらしたときに背中がつぶれてしわにならない）
const BONE = { belly: .15, chest: [.25, .2], head: [.5, .09], z: -.4, fmid: [.5, .2], fmax: .6 };
// 形に骨の重みを入れる（skinIndex・skinWeight）。fn(x, y, z) は [骨の番号 a, b, c, 重み a, b, c]
function skinBy(geo, fn) {
  const p = geo.attributes.position, si = new Float32Array(p.count * 4), sw = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const r = fn(p.getX(i), p.getY(i), p.getZ(i)); for (let k = 0; k < 3; k++) { si[i * 4 + k] = r[k]; sw[i * 4 + k] = r[k + 3]; } }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
}
// 体の高さ h（0 足もと〜1 てっぺんの割合）での、お腹・胸・頭の骨の重み
function bodyW(h) { const a = smooth(BONE.chest[0] - BONE.chest[1], BONE.chest[0] + BONE.chest[1], h), b = smooth(BONE.head[0] - BONE.head[1], BONE.head[0] + BONE.head[1], h); return [1 - a, a - b, b]; }
let BODY_TEX = null;
const PG = {};   // 部品の形（全員で使い回す）
function penguinGeos() {
  const G = PG;
  if (G.body) return G;
  // 段は、輪郭（と模様の貼り方）のずれが 約1mm におさまる所だけ残す（65段 → 約40段。見た目は同じで三角形がへる）
  const BP = BODY_PROFILE, keep = [0]; for (let a = 0; a < BP.length - 1;) { let b = a + 1; while (b + 1 < BP.length && BP[b + 1].y - BP[a].y < .075) { const c = b + 1; let e = 0; for (let i = a + 1; i < c; i++) { const k = (i - a) / (c - a); e = Math.max(e, Math.hypot(BP[a].x + (BP[c].x - BP[a].x) * k - BP[i].x, BP[a].y + (BP[c].y - BP[a].y) * k - BP[i].y)); } if (e > .0011) break; b = c; } keep.push(a = b); }
  G.body = new THREE.LatheGeometry(keep.map(i => BP[i]), 48, Math.PI, Math.PI * 2);
  { const u = G.body.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, keep[i % keep.length] / (BP.length - 1)); }
  // 前後の厚みを整え、法線を計算し直す（つなぎ目の法線はそろえる）
  const bp = G.body.attributes.position, NP = keep.length;
  for (let i = 0; i < bp.count; i++) bp.setZ(i, bp.getZ(i) * bodyDepth(bp.getY(i), bp.getZ(i)));
  G.body.computeVertexNormals();
  const bn = G.body.attributes.normal;
  for (let j = 0; j < NP; j++) {
    const a = j, b = 48 * NP + j, x = bn.getX(a) + bn.getX(b), y = bn.getY(a) + bn.getY(b), z = bn.getZ(a) + bn.getZ(b), l = Math.hypot(x, y, z) || 1;
    bn.setXYZ(a, x / l, y / l, z / l); bn.setXYZ(b, x / l, y / l, z / l);
  }
  // 骨の重み：体の高さ（形から測る）の割合から。骨の番号 0 お腹・1 胸・2 頭
  G.body.computeBoundingBox(); const bb = G.body.boundingBox; G.bodyY = [bb.min.y, bb.max.y - bb.min.y];
  skinBy(G.body, (x, y) => [0, 1, 2, ...bodyW((y - G.bodyY[0]) / G.bodyY[1])]);
  // ヒレ：根元が細く、先の方が広い木の葉形。体に向いた内側はベージュ
  for (const s of [-1, 1]) {
    const g = warpSphere(20, 14, (x, y, z) => { const t = (1 - y) / 2, w = 1 - .45 * (1 - t) * (1 - t); return [x * w, y, z * w]; });
    const n = g.attributes.normal, col = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) {
      const k = smooth(.05, .5, -s * n.getX(i) * .85 - n.getY(i) * .35);
      col[i * 3] = 1 - .125 * k; col[i * 3 + 1] = 1 - .18 * k; col[i * 3 + 2] = 1 - .243 * k;
    }
    g.setAttribute('tcol', new THREE.BufferAttribute(col, 3));
    // 骨の重み：付け根（y=1）から先（y=-1）までの割合で、付け根の骨 → 中ほどの骨へ。番号は 右のヒレ 3・4、左のヒレ 5・6（1羽の骨の組の中）
    const i0 = s < 0 ? 3 : 5, F = BONE.fmid;
    skinBy(g, (x, y) => { const m = smooth(F[0] - F[1], F[0] + F[1], (1 - y) / 2); return [i0, i0 + 1, 0, 1 - m, m, 0]; });
    G['flip' + s] = g;
    G['horn' + s] = hornGeo(s);
    G['eye' + s] = eyeGeo(s);
  }
  G.beakU = beakGeo('u'); G.beakL = beakGeo('l');
  G.foot = footGeo();
  // しっぽ：おしりから後ろ下に出る、平たい三角
  G.tail = new THREE.ConeGeometry(1, 1, 8, 1); G.tail.translate(0, .5, 0);
  G.tail.setAttribute('tcol', new THREE.BufferAttribute(new Float32Array(G.tail.attributes.position.count * 3).fill(1), 3));
  G.spike = new THREE.ConeGeometry(1, 1, 4, 1); G.spike.translate(0, .5, 0);   // 王冠のとげ
  G.sphere = new THREE.SphereGeometry(1, 20, 14);
  for (const v of Object.values(G)) SHARED.add(v);
  return G;
}
const PM = {};   // 体以外の共通の色
function penguinMats() {
  if (PM.horn) return PM;
  PM.horn = toonMat(0xffffff, { vcol: true, shade: 0xf0cfa0 });   // 角：色は頂点ごと（面取り・明るい縁）
  PM.foot = toonMat(0xffffff, { vcol: true, shade: 0xdcab78, gloss: .45, spec: 0xfff4c0 });
  PM.beakU = toonMat(0xffffff, { vcol: true, shade: 0xf0d0a0, gloss: .6, spec: 0xfff6cc });
  PM.beakL = toonMat(0xffffff, { vcol: true, shade: 0xeed9cc });
  // 目を回したときに頭の上を回る星（いつもカメラの方を向く板）
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const x = sc.getContext('2d');
  x.translate(32, 32); x.beginPath();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 11 : 26; x.lineTo(Math.sin(a) * r, -Math.cos(a) * r); }
  x.closePath(); x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = '#3a2a10'; x.stroke(); x.fillStyle = '#ffd84a'; x.fill();
  PM.star = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(sc), depthWrite: false });
  return PM;
}
// 部品の向き：y軸を (dx,dy,dz) に向け、平たい面（z軸）をできるだけ前に向ける
const orient = (m, dx, dy, dz) => {
  const y = V3(dx, dy, dz).normalize(), z = V3(0, 0, 1).addScaledVector(y, -y.z);
  if (z.lengthSq() < 1e-4) z.set(0, 1, 0); z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); return m;
};
// 骨つきの形を置く（tm と同じ：影・黒い輪郭線つき。輪郭線も骨つき）。骨の組は skinBind でつなぐ
function skinMesh(geo, mat, parent, x, y, z, sx, sy, sz) {
  const m = new THREE.SkinnedMesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
  if (sx !== undefined) m.scale.set(sx, sy, sz);
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  m.castShadow = geo.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z) > .2; if (m.castShadow) lite(m);
  parent.add(m);
  const o = new THREE.SkinnedMesh(outlineNormals(geo), outlineSM); o.userData.ol = true; m.add(o);
  return m;
}
// 骨の組につなぐ：骨の元の置き方を、形の親の座標の置き方（mesh.matrix）で持つ（世界の座標によらない。ヒレをのばしたときは flipExt がつなぎ直す）
function skinBind(m, skel) { m.updateMatrix(); m.bind(skel, m.matrix); m.children[0].bind(skel, m.matrix); }
// 骨を全部 0 にもどす（毎コマ anim の始め・restPose。曲げるのは地形の動きのモーションだけ）
function unbend(P) {
  if (!P.bent) return; P.bent = false;
  P.bc.quaternion.identity(); P.bh.quaternion.identity(); P.bh.matrixAutoUpdate = P.ub.matrixAutoUpdate = true; for (const F of P.flips) F.fm.quaternion.identity();
}
// 体を曲げる：胸（cx）と頭（hx）の骨を x のまわりに（- で背中の方へそらす＝胸から上を起こす）。cz・hz は左右（+ で左へ）
function bendBody(P, cx, hx, cz, hz) { P.bent = true; P.bc.rotation.set(cx, 0, cz || 0); P.bh.rotation.set(hx, 0, hz || 0); }
// 頭だけ、つぶれた体（model の大きさ）の形を打ち消して、立っている時と同じ形のまま置く（すべり・ほふく。2026-12-31。前は体ごとつぶしていたので、目が離れて くちばしが横長になり、別の生き物に見えた）。
// H：頭の付け根（体の座標の高さ BONE.head）を置く所 y・z（坂の面の座標。足もとが原点）・p 前への倒れ・s 大きさ。yaw 左右を向く・rol かたむき・k 0〜1（0 は ふつうの骨のまま）
const _hq = new THREE.Quaternion(), _he = new THREE.Euler(0, 0, 0, 'YXZ'), _hp = new THREE.Vector3(), _hs = new THREE.Vector3(), _hC = new THREE.Matrix4(), _hB = new THREE.Matrix4(), _hA = new THREE.Matrix4();
function holdHead(P, H, yaw, rol, k) {
  const m = P.model, b = P.bh; b.updateMatrix(); _hA.copy(b.matrix); P.up.updateMatrix(); m.updateMatrix(); _hC.copy(m.matrix); for (const o of [P.sl, P.torso, P.bc.parent, P.bc]) { o.updateMatrix(); _hC.multiply(o.matrix); }
  _hp.set(0, H.y, H.z).applyQuaternion(m.quaternion); _hq.copy(m.quaternion).multiply(_cq.setFromEuler(_he.set(H.p, yaw, rol, 'YXZ')));
  _hB.compose(_hp, _hq, _hs.setScalar(H.s)).multiply(_bt.makeTranslation(0, P.up.position.y, 0));   // 体の座標（up）→ 足もとの座標
  _hB.premultiply(_hC.invert()).multiply(_bt.copy(P.up.matrix).invert());
  const a = _hA.elements, c = _hB.elements; for (let i = 0; i < 16; i++) a[i] += (c[i] - a[i]) * k;
  b.matrix.copy(_hA); b.matrixAutoUpdate = false; b.matrixWorldNeedsUpdate = true;
  // 体の装備：頭の骨から はなして、胸の骨の置き方（立っている時の体の座標のまま、体といっしょにつぶれる）へ
  const u = P.ub, bB = P.bc.parent; _hB.multiplyMatrices(b.matrix, P.up.matrix); _hC.makeTranslation(0, -bB.position.y - P.bc.position.y, -bB.position.z);
  const f = _hB.elements, g = _hC.elements; _hA.copy(_hB); const e = _hA.elements; for (let i = 0; i < 16; i++) e[i] += (g[i] - f[i]) * k;
  u.matrix.copy(_hB).invert().multiply(_hA); u.matrixAutoUpdate = false; u.matrixWorldNeedsUpdate = true;
}
// ヒレの中ほどを曲げる：a は平たい面の向き（+ で内側＝ベージュの方へ巻く）。BONE.fmax まで
function bendFlip(P, F, a) { P.bent = true; F.fm.quaternion.setFromAxisAngle(F.ax, -F.s * clamp(a, -BONE.fmax, BONE.fmax)); }
// 骨を曲げた体の、胴の座標の点 v（元の形の点）がどこへ行くか（骨の計算と同じ。坂にふれる高さを求めるのに使う）
const _bm = [new THREE.Matrix4(), new THREE.Matrix4()], _bt = new THREE.Matrix4(), _bv = new THREE.Vector3();
function bendMats(P) {
  const b = P.bc.parent, yc = b.position.y + P.bc.position.y, z = b.position.z; b.updateMatrix(); P.bc.updateMatrix(); if (P.bh.matrixAutoUpdate) P.bh.updateMatrix();
  _bm[0].multiplyMatrices(b.matrix, P.bc.matrix);
  _bm[1].multiplyMatrices(_bm[0], P.bh.matrix).multiply(_bt.makeTranslation(0, -yc - P.bh.position.y, -z));
  _bm[0].multiply(_bt.makeTranslation(0, -yc, -z));
  return _bm;
}
function bendPt(M, v, w, out) { out.copy(v).multiplyScalar(w[0]).addScaledVector(_bv.copy(v).applyMatrix4(M[0]), w[1]).addScaledVector(_bv.copy(v).applyMatrix4(M[1]), w[2]); return out; }
function buildPenguin(o) {
  const g = penguinGeos(), pm = penguinMats();
  if (!BODY_TEX) BODY_TEX = makeBodyTex();
  const root = new THREE.Group(), model = new THREE.Group(), sl = new THREE.Group(), feet = []; root.add(model); model.add(sl);
  // sl：体と足をまとめた組。お腹で滑るときだけ前へ倒す（model は坂の面の向きと、坂の面にそったつぶし。ふだんは何もしない）
  // torso：足より上の全部（体・角・顔・ヒレ・装備）。つぶれたり伸びたりするのはここ
  const torso = new THREE.Group(); torso.position.y = PEN_LIFT; sl.add(torso);
  // 体とヒレは1羽ずつ自分の材質を持つ（ダメージで赤く光らせるため）。骨つきの体とヒレは、骨のない しっぽ と材質を分ける
  const bodyM = toonMat(0xffffff, { map: BODY_TEX, shade: 0xcbd3e8, skin: true });
  const flipM = toonMat(0xffffff, { vcol: true, shade: 0xcbd3e8 });
  const flipSM = toonMat(0xffffff, { vcol: true, shade: 0xcbd3e8, skin: true });
  const body = skinMesh(g.body, bodyM, torso);   // torso の 1つ目の子（テストが読む）
  // 体の骨：お腹 → 胸 → 頭（付け根の高さは BONE の割合 × 体の高さ）。up は頭の骨についていく組（骨が 0 なら torso と同じ置き方。中の部品の数字は今までのまま）
  const by = [BONE.belly, BONE.chest[0], BONE.head[0]].map(h => g.bodyY[0] + h * g.bodyY[1]);
  const bB = new THREE.Bone(), bC = new THREE.Bone(), bH = new THREE.Bone(), up = new THREE.Group(), ub = new THREE.Group();
  bB.position.set(0, by[0], BONE.z); bC.position.y = by[1] - by[0]; bH.position.y = by[2] - by[1]; up.position.set(0, -by[2], -BONE.z);
  torso.add(bB); bB.add(bC); bC.add(bH); bH.add(up); up.add(ub);   // ub：体の装備を付ける組（ふだんは up と同じ所。寝ている間〔すべり・ほふく〕だけ、頭から はなして胸の骨に合わせる＝holdHead）
  const tail = orient(tm(g.tail, flipM, torso, 0, .31, -.47, .15, .26, .08), 0, -.5, -1); tail.userData.q0 = tail.quaternion.clone();
  const eyes = [], horns = [];
  for (const s of [-1, 1]) {
    horns.push(tm(g['horn' + s], pm.horn, up, 0, 0, 0));
    const e = new THREE.Mesh(g['eye' + s], eyeMat()); e.renderOrder = 1; up.add(e); eyes.push(e);
    const ft = new THREE.Group(); ft.position.set(.26 * s, 0, .12); ft.rotation.y = .5 * s; sl.add(ft);
    tm(g.foot, pm.foot, ft, 0, 0, 0);
    feet.push(ft);
  }
  const beakU = tm(g.beakU, pm.beakU, up, 0, 0, 0);
  // 下くちばしは口の両端を結ぶ線を軸に開く
  const jaw = new THREE.Group(); jaw.position.set(0, BK_Y, surfZ(BK_W, BK_Y)); up.add(jaw);
  tm(g.beakL, pm.beakL, jaw, 0, -BK_Y, -jaw.position.z);
  // ヒレ。ペンペンは +z を向いているので、ペンペンの右手は -x、左手は +x。
  // 右（arm）は武器を持つ手、左（lf）は盾などを持つ手。振る動きは arm / lf の回転で付ける。少しねじって内側のベージュを前に見せる
  // 骨：付け根 fr → 中ほど fm（ヒレの開きの組 sp の中）。手の点は中ほどの骨についていく組 ff の中（骨が 0 なら今までと同じ置き方）
  // ax：中ほどを曲げる軸（ヒレの幅の向き。平たい面の向きに曲がる）
  const flipper = (s, spread) => {
    const pivot = new THREE.Group(); pivot.position.set(.47 * s, .9, .02); up.add(pivot);
    const sp = new THREE.Group(); sp.rotation.z = spread * s; pivot.add(sp);
    const mesh = skinMesh(g['flip' + s], flipSM, sp, 0, -.25, 0, .042, .275, .125); mesh.rotation.y = .55 * s;   // sp の 1つ目の子（flipExt が読む）
    const py = -.25 + .275 * (1 - 2 * BONE.fmid[0]);   // 中ほどの骨の付け根（sp の座標）
    const fr = new THREE.Bone(), fm = new THREE.Bone(), ff = new THREE.Group(); fm.position.y = py; ff.position.y = -py;
    sp.add(fr); fr.add(fm); fm.add(ff);
    const hand = new THREE.Object3D(); hand.position.set(0, -.44, 0); ff.add(hand);
    return { pivot, hand, spread, s, ext: 1, mesh, fr, fm, ff, py, ax: V3(Math.sin(.55 * s), 0, Math.cos(.55 * s)) };
  };
  const R = flipper(-1, .3), L = flipper(1, .6);
  R.pivot.rotation.order = L.pivot.rotation.order = 'YXZ';   // 腕：横に開く→前後に振る→水平に回す、の順（水平に斬る動きのため。左は双剣で使う）
  // 1羽の骨の組（7本）。骨の元の置き方の逆（boneInverses）は、形の親（体は torso・ヒレは sp）の座標で持つ（bindMatrix も同じ座標）
  const T = (y, z) => new THREE.Matrix4().makeTranslation(0, -y, -(z || 0));
  const skel = new THREE.Skeleton([bB, bC, bH, R.fr, R.fm, L.fr, L.fm], [T(by[0], BONE.z), T(by[1], BONE.z), T(by[2], BONE.z), T(0), T(R.py), T(0), T(L.py)]);
  for (const m of [body, R.mesh, L.mesh]) skinBind(m, skel);
  // 両手持ちの武器（大剣）を置く所。剣の位置と向きをキーで動かし、両方のヒレが柄をつかみに行く（twoHands）
  const grip = new THREE.Group(); torso.add(grip);
  const head = new THREE.Group(); head.position.set(0, 1.32, -.04); up.add(head);
  const back = new THREE.Group(); back.position.set(0, .8, -.49); ub.add(back);
  const stars = new THREE.Group(); stars.position.set(0, 1.62, 0); stars.visible = false; up.add(stars);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, m = new THREE.Sprite(pm.star); m.scale.setScalar(.17); m.position.set(Math.sin(a) * .32, 0, Math.cos(a) * .32); stars.add(m); }
  const P = { root, model, sl, torso, tail, mats: [bodyM, flipM, flipSM], arm: R.pivot, hand: R.hand, handRoll: -R.spread * R.s, ws: R.s, lf: L.pivot, lhand: L.hand, grip, two: false, dual: false, flips: [R, L], head, back, gear: [], feet, eyes, jaw, stars, expr: '',
    body, up, ub, skel, bc: bC, bh: bH, bent: false, face: { horn: horns, beak: [beakU, jaw], tail: [tail], foot: feet } };   // face：装備が隠せる部品（ツノ・くちばし・しっぽ・足）
  setExpr(P, 'normal');
  buildGear(P, o);
  return P;
}
// 頭と背中の装備
function buildGear(P, o) {
  const head = P.head, back = P.back;
  // 新しい装備（js/gear.js）：形を付ける場所（頭の組・頭の骨についていく組 up など）へ置き、動く所（布）は P.gear に入れて毎コマ gearTick で動かす。
  // P が組だけ（ずかんの回転台・小さな絵）のときは、動かさずに元の形のまま見せる
  // armR・armL：ヒレの付け根の骨（袖）。組だけのときは、立っているときのヒレと同じ向きに置く
  P.gear = [];
  const arm = i => { if (P.flips) return P.flips[i].fr; const q = new THREE.Group(), s = i ? 1 : -1; q.position.set(.47 * s, .9, .02); q.rotation.z = (i ? .6 : .3) * s; P.torso.add(q); return q; };
  for (const [kind, id] of [['head', o.head], ['body', o.body]]) {
    if (!GK || !GK.has(kind, id)) continue;
    const r = GK.build(kind, id), at = { head, back, up: kind === 'body' && P.ub || P.up || P.torso, torso: P.torso, base: P.sl, footR: P.feet && P.feet[0], footL: P.feet && P.feet[1] };
    if (!at.base) { at.base = new THREE.Group(); at.base.position.y = -PEN_LIFT; P.torso.add(at.base); }   // base：地面の組（高さ 0 が地面。履帯）
    for (const k of ['footR', 'footL']) if (r.parts[k] && !at[k]) { const q = at[k] = new THREE.Group(), s = k === 'footL' ? 1 : -1; q.position.set(.26 * s, -PEN_LIFT, .12); q.rotation.y = .5 * s; P.torso.add(q); }   // foot：足の組（足の裏が高さ 0。ローラー）
    for (const k in r.parts) (at[k] || arm(k === 'armR' ? 0 : 1)).add(r.parts[k]);
    P.gear.push(r);
  }
  // 顔を隠す兜：ツノ・くちばしを隠す（hide）・目を光らせる（glow）。着けていなければ元どおり
  if (P.face) {
    for (const k in P.face) for (const m of P.face[k]) m.visible = !P.gear.some(r => r.hide && r.hide.includes(k));
    const gl = (P.gear.find(r => r.glow) || {}).glow || [0, 0]; for (const e of P.eyes) { e.material.uniforms.uGlow.value.set(gl[0]); e.material.uniforms.uHalo.value.set(gl[1]); }
  }
  if (P.mats) P.mats[2].uniforms.uColor.value.set((P.gear.find(r => r.arm) || { arm: 0xffffff }).arm);   // ヒレの色（鎧の黒い下地）
  if (P.body) { const r = P.gear.find(r => r.fit); fitBody(P, r); fitArms(P, r && r.arms || [0, 0]); }
  const cl = P.face && P.gear.find(r => r.clip); if (cl) boxClip(P, cl);
}

// 箱に入る体（ダンボール甲冑）：体の形を箱の内がわまで平らにした写しに取りかえる。fit は [名前, 点を動かす関数]（体の座標）。なければ元の形
const FITG = {};
function fitBody(P, r) {
  const g0 = penguinGeos().body; let g = g0;
  if (r) { const [k, f] = r.fit; if (!FITG[k]) { const c = FITG[k] = g0.clone(), a = c.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); f(v); a.setXYZ(i, v.x, v.y, v.z); } SHARED.add(c); } g = FITG[k]; }
  if (P.body.geometry !== g) { P.body.geometry = g; for (const o of P.body.children) if (o.userData.ol) o.geometry = g; }
}
// ヒレの付け根を消す（箱のふたの下を通る間だけ）：付け根から .15 までを平らに切った形に取りかえる。on は [右, 左]
function fitArms(P, on) {
  const G = penguinGeos();
  P.flips.forEach((F, i) => {
    const k = 'flip' + F.s; let g = G[k];
    if (on[i]) { if (!FITG[k]) { const c = FITG[k] = g.clone(), a = c.attributes.position; for (let j = 0; j < a.count; j++) a.setY(j, Math.min(a.getY(j), .36)); SHARED.add(c); } g = FITG[k]; }
    if (F.mesh.geometry !== g) { F.mesh.geometry = g; for (const o of F.mesh.children) if (o.userData.ol) o.geometry = g; }
  });
}
// 箱の兜：箱からはみ出す所（体・ツノ・腕の付け根・体の装備の首元）だけ描かない（作者 2026-12-24「貫通したパーツの表示を消す」）。
// 材質を BOX つきの写しに取りかえる（数字は元の材質と同じ物を指すので、ダメージの赤なども効く）。clearGear で元にもどす
function boxClip(P, r) {
  const c = r.clip, g = r.parts.head, a = new THREE.Vector3(), b = new THREE.Vector3(), L = [{ value: 0 }, { value: 0 }]; let fr = -1;
  const u = { uBox: { value: new THREE.Matrix4() }, uBoxS: { value: new THREE.Vector4(c.W, c.Z, c.Zb, c.Y0) }, uBoxF: { value: new THREE.Vector4(c.fx[1] / c.fx[0], c.fx[0], c.fz[1] / c.fz[0], c.fz[0]) }, uBoxT: { value: c.Y1 } }, E = { value: -.004 }, EO = { value: -.045 };   // E：箱の板のどれだけ手前から消すか（輪郭線は外へふくらむので多め）
  // 腕は、下げてふたの下を通るときだけ付け根を消す（上げたときは箱の横から出る）
  const f = p => { const dx = Math.abs(p.x) - c.W, dz = Math.max(p.z - c.Z, -p.z - c.Zb), s = dx > dz ? c.fx : c.fz, d = Math.max(dx, dz); return [p.y - c.Y0 + d * s[1] / s[0], d / s[0]]; };
  const upd = () => {   // 描く直前（1回の描画で1度）：動いたあとの箱の位置
    if (fr === renderer.info.render.frame) return; fr = renderer.info.render.frame; u.uBox.value.copy(g.matrixWorld).invert();
    P.flips.forEach((F, i) => { const [h0, d0] = f(a.setFromMatrixPosition(F.pivot.matrixWorld).applyMatrix4(u.uBox.value)), [h1, d1] = f(b.setFromMatrixPosition(F.hand.matrixWorld).applyMatrix4(u.uBox.value)), k = h0 / (h0 - h1); L[i].value = h0 > 0 && h1 < 0 && d0 + (d1 - d0) * k < 1.1 ? 1 : 0; });
  };
  P.boxed = [];
  const put = (root, uL, R = 0, B = -9) => root.traverse(m => {
    const o = m.material; if (!m.isMesh || !o.uniforms || P.boxed.some(q => q[0] === m)) return;
    const k = new THREE.ShaderMaterial({ uniforms: Object.assign({}, o.uniforms, u, { uBoxL: uL, uBoxE: m.userData.ol ? EO : E, uBoxR: { value: R }, uBoxB: { value: B } }), defines: Object.assign({ BOX: '' }, o.defines), vertexShader: o.vertexShader, fragmentShader: o.fragmentShader, fog: o.fog, side: o.side, transparent: o.transparent, depthWrite: o.depthWrite });
    if (o.skinning) k.skinning = true; m.material = k; m.onBeforeRender = upd; P.boxed.push([m, o]);
  });
  put(P.body, { value: 9 }); for (const h of P.face.horn) put(h, { value: 9 }); P.flips.forEach((F, i) => put(F.mesh, L[i], .45));   // 腕は付け根を箱の中までのばす（上げたときに箱から離れて見えないように）
  // マント（布）は、ふたの先より外でも、ふたの高さより上は出さない。背中のかたい物（リュックなど）は、箱のうしろに出ている所は残し、横へ突きぬける肩ひもだけ消す
  for (const q of P.gear) if (q !== r) for (const k in q.parts) put(q.parts[k], { value: q.cloth || q.wrap && k.startsWith('arm') ? 2.2 : 1 }, 0, q.cloth || q.wrap ? -9 : -.36);   // wrap：体を包む物（鎧・箱）。うしろも消す・肩当てはふたの先より外も上へ出さない
}

// 頭と体の装備を外す
function clearGear(P) {
  if (P.boxed) { for (const [m, o] of P.boxed) { m.material.dispose(); m.material = o; delete m.onBeforeRender; } P.boxed = null; }
  for (const g of [P.head, P.back]) while (g.children.length) { const c = g.children[0]; g.remove(c); disposeTree(c); }
  for (const r of P.gear || []) for (const k in r.parts) { const m = r.parts[k]; if (m.parent) { m.parent.remove(m); disposeTree(m); } }
  P.gear = [];
}

// ---------- effects ----------
const fx = [], fxGeo = new THREE.SphereGeometry(1, 6, 5);
// 火花・土けむりの粒：まとめて1回で描く（js/techfx.js の PT）
function particle(pos, color, vel, life, size, grav, grow) { TF.dot(pos, color, vel, life, size, grav, grow); }
// 当たった瞬間の衝撃：白い星（4つのとがり。すぐしぼむ）と、属性の色の広がる輪。どちらもカメラの方を向く板で、体の前に出す
const IMP = (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? .2 : 1; sh[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  const g = { star: new THREE.ShapeGeometry(sh), ring: new THREE.RingGeometry(.78, 1, 24) }; SHARED.add(g.star); SHARED.add(g.ring); return g;
})();
function fxBill(geo, pos, color, life, size, grow, op = 1) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
  m.position.copy(pos); m.renderOrder = 6; m.scale.setScalar(size); scene.add(m);
  fx.push({ m, vel: V3(0, 0, 0), life, max: life, size, grav: 0, grow, bill: rnd(0, 6.3) });
}
function impact(pos, color, big) {
  fxBill(IMP.star, pos, 0xffffff, big ? .14 : .1, big ? 1.1 : .7, false);
  fxBill(IMP.ring, pos, color, big ? .24 : .18, big ? 1.6 : 1.1, true);
}
// ===== 当てた手ごたえ（2026-12-31。docs/battle.md の 10） =====
// 武器の重さに合わせて、止まる時間・体のゆれ・火花・衝撃の形・画面のゆれをそろえる（強さや ひるむ時間は変えない）
// hs 止まる秒 [ふつう, 強い]・s 衝撃の大きさ・n かけらの数・k 形（cut 斬る・hit たたく・poke 突く・shot 弾・mag 魔法）・sq 体のゆれ・sh 画面のゆれ（自分が当てた・当てられた時だけ）
const FEEL = {
  foe: { hs: [.055, .1], s: 1, n: 8, k: 'hit', sq: 2.8, sh: 0 },   // 敵・爆風など（前の数字のまま）
  none: { hs: [.045, .085], s: .8, n: 5, k: 'hit', sq: 2.5, sh: .06 }, glove: { hs: [.055, .125], s: 1.05, n: 8, k: 'hit', sq: 3.4, sh: .12 },
  dual: { hs: [.035, .08], s: .8, n: 5, k: 'cut', sq: 2.2, sh: .06 }, sword: { hs: [.055, .105], s: 1, n: 7, k: 'cut', sq: 2.8, sh: .1 }, great: { hs: [.095, .15], s: 1.5, n: 13, k: 'cut', sq: 4.6, sh: .22 },
  spear: { hs: [.05, .1], s: .95, n: 6, k: 'poke', sq: 2.6, sh: .09 }, hammer: { hs: [.105, .17], s: 1.6, n: 15, k: 'hit', sq: 5.2, sh: .26 },
  gun: { hs: [.025, .065], s: .6, n: 4, k: 'shot', sq: 1.7, sh: .04 }, snipe: { hs: [.05, .13], s: 1.05, n: 9, k: 'shot', sq: 3, sh: .12 }, rocket: { hs: [.06, .12], s: 1.2, n: 12, k: 'hit', sq: 3.4, sh: .1 },
  staff: { hs: [.035, .11], s: .85, n: 7, k: 'mag', sq: 2.2, sh: .06 }, sling: { hs: [.035, .085], s: .75, n: 6, k: 'shot', sq: 2.1, sh: .05 },
  yoyo: { hs: [.045, .1], s: .95, n: 8, k: 'hit', sq: 2.6, sh: .08 },
};
// 衝撃の形：カメラを向く平たい絵（uv.y：0 まん中＝白 → 1 ふち＝濃い色）。白いペンペンの上でも見えるように、属性の色で太くふちどる
const FEELG = (() => {
  const star = (n, f) => () => { const v = [[0, 0, 0, 0, 0]], ix = []; for (let i = 0; i <= n * 2; i++) { const a = i / n * Math.PI, r = i % 2 ? f(-1, i) : f(1, (i / 2) % n); v.push([Math.sin(a) * r, Math.cos(a) * r, 0, 0, 1]); if (i) ix.push(0, i, i + 1); } return TF.build(v, ix); };
  const lens = () => { const v = [], ix = [], N = 12; for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1, w = .15 * (1 - t * t) * (1 - .35 * t); v.push([-w, t, 0, 0, .985], [0, t, 0, 0, Math.abs(t) * .5], [w, t, 0, 0, .985]); if (i) { const b = i * 3; ix.push(b - 3, b - 2, b, b - 2, b + 1, b, b - 2, b - 1, b + 1, b - 1, b + 2, b + 1); } } return TF.build(v, ix); };
  return { hit: star(9, (s, i) => s < 0 ? .5 : [1, .78, .92, .74, 1, .82, .72, .96, .8][i]), poke: star(4, (s, i) => s < 0 ? .2 : i % 2 ? .5 : 1), shot: star(6, (s, i) => s < 0 ? .34 : i % 2 ? .7 : 1), mag: star(5, s => s < 0 ? .46 : 1), cut: lens };
})(), FEELN = [0xffffff, 0xfff0a0, 0xffb51e, 0x8a2f00].map(h => new THREE.Color(h));   // FEELN：無属性の色（黄色と こげ茶）
function feelMesh(k, p, el, size, ang, life, sx = 1) {
  const m = TF.mesh(TF.geo('feel_' + k, FEELG[k]), TF.mat(7, el, { top: true }), 6); m.position.copy(p);
  return TF.act(m, life, (o, t) => { const g = t < .22 ? .45 + t / .22 * .65 : 1.1 - .1 * t, w = t < .45 ? 1 : 1 - (t - .45) / .55; m.quaternion.copy(camera.quaternion); m.rotateZ(ang); m.scale.set(size * g * sx * (k === 'cut' ? w : .55 + .45 * w), size * g * (k === 'cut' ? 1 + t * .25 : .55 + .45 * w), 1); m.material.uniforms.uO.value = t < .7 ? 1 : 1 - (t - .7) / .3; });
}
// o 当たった相手・c 体のまん中・r 体の半径・nf ひるまない当たり。もどり値：止まる秒
function hitFx(o, c, r, src, dmg, kbv, effect, nf) {
  const F = (src && src !== o && !src.foe && FEEL[src.wt]) || FEEL.foe, strong = (kbv && kbv.length() > 7) || dmg >= 9, el = HE[effect] || (src && !src.foe && src.el && src.el !== 'none' ? src.el : 'none'), C = el === 'none' ? FEELN : el, H = TF.hex(el);
  const d = src && src !== o ? src.pos.clone().sub(o.pos).setY(0) : V3(0, 0, 0), far = d.length(); if (far > 1e-3) d.divideScalar(far);
  // 相手の体の、当てた側。カメラから見て少し横へずらす（自分の背中にかくれないように）。左右は交互
  const sd = o.feelS = -(o.feelS || 1), side = V3(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize(), p = c.clone().addScaledVector(d, r * .75).addScaledVector(side, sd * r * .5); p.y += .12 + rnd(-.08, .12);
  const s = F.s * (strong ? 1.18 : .85) * (nf ? .7 : 1) * clamp(camera.fov / 55, .3, 1), life = (strong ? .24 : .17) + F.hs[strong ? 1 : 0] * .6, view = o.pos.distanceTo(camera.position) < 40;
  if (view) {
    const f2 = d.clone().negate().applyQuaternion(camera.quaternion.clone().invert()), aim = Math.atan2(-f2.x, f2.y || .01);   // aim：攻撃が進む向き（画面の中）
    if (F.k === 'cut') { const a = strong ? sd * .42 : sd * (1.05 + rnd(-.15, .15)); feelMesh('cut', p, C, s * 1.15, a, life); if (strong) feelMesh('hit', p, C, s * .42, rnd(0, 3), life * .8); }
    else if (F.k === 'poke') feelMesh('poke', p, C, s * .85, aim, life, .8);
    else feelMesh(F.k, p, C, s * (F.k === 'hit' ? .54 : .5), rnd(0, 3), life);
    if (strong) fxBill(IMP.ring, p, H[2], .26, s * 1.15, true, .9);
    const kd = kbv && kbv.lengthSq() > 1e-4 ? kbv.clone().setY(0).normalize() : d.clone().negate(); TF.shards(p, nf ? Math.ceil(F.n / 2) : strong ? Math.ceil(F.n * 1.5) : F.n, el === 'none' ? [0xffd23e, 0xff9a1e, 0xfff3c0] : [H[1], H[2], H[3]], { v: 3.4 + s * 2.2, s: .07 + s * .045, dir: kd, k: .55, up: 1.5 + s });
    if (strong && !o.fly) TF.dust(o.pos, F.s > 1.3 ? 12 : 6, .4, 1.8 + F.s);
  }
  const sh = F.sh * (strong ? 1 : .5); if (sh && (src === player || o === player)) shake(sh);
  if (!nf && o.sqv !== undefined) o.sqv -= F.sq * (strong ? 1.3 : 1);
  return nf ? Math.min(.025, F.hs[0]) : F.hs[strong ? 1 : 0];
}
// 回避・ステップの残像：体の形（たまご形）の、ふちの濃い光を、少しずつ置いていく
function ghost(f) {
  const g = TF.geo('ghost', () => { const e = new THREE.SphereGeometry(1, 20, 14), p = e.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y > 0 ? 1 - .16 * y * y : 1; p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k); } return e; });
  const m = TF.mesh(g, TF.mat(3, 'ice', { S: [1.4, 0], A: 2, B: 1, O: .7 }), 2); m.position.copy(f.pos).add(V3(0, .72, 0)); m.rotation.y = f.yaw; m.scale.set(.6, .74, .56);
  TF.act(m, .24, (o, k) => { m.material.uniforms.uO.value = .7 * (1 - k); m.scale.set(.6 * (1 - k * .25), .74 * (1 - k * .1), .56 * (1 - k * .25)); });
}
// 技の見た目の道具（js/techfx.js）：光の刃・帯・地割れ・光の柱・はじける輪・かけら・床の印
const TF = TechFx({ THREE, SHARED, scene, camera, V3, rnd, pick, clamp, ease, groundAt: (x, z, y) => groundAt(x, z, y), outlineNormals, outlineM, IMP, TULIP, fxBill });
function sparks(pos, color, n, sp) { for (let i = 0; i < n; i++) particle(pos, color, V3(rnd(-1, 1), rnd(0, 1.2), rnd(-1, 1)).multiplyScalar(sp || 5), rnd(.25, .5), rnd(.05, .1), 9); }
function puff(pos, color, n) { for (let i = 0; i < n; i++) particle(V3(pos.x, pos.y + .1, pos.z), color, V3(rnd(-2, 2), rnd(.3, 1.2), rnd(-2, 2)), rnd(.3, .55), rnd(.12, .22), 0); }
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const o = fx[i]; o.life -= dt;
    if (o.life <= 0) { scene.remove(o.m); o.m.material.dispose(); fx.splice(i, 1); continue; }
    if (o.tr) { const k = o.life / o.max, w = o.tr * (.25 + .75 * k); o.m.material.opacity = o.op * k; o.m.scale.set(w, w, o.len); continue; }   // 撃った線：細くなって消える
    o.m.position.addScaledVector(o.vel, dt); o.vel.y -= o.grav * dt;
    const k = o.life / o.max; o.m.material.opacity = o.sv ? k * .55 : o.grow ? k * .8 : k;
    if (o.sv) o.m.scale.copy(o.sv).multiplyScalar(.85 + .15 * k);
    else o.m.scale.setScalar(o.grow ? o.size * (1.15 - k) : o.size * (.4 + .6 * k));
    if (o.bill !== undefined) { o.m.quaternion.copy(camera.quaternion); o.m.rotateZ(o.bill); }
  }
}
// 斬撃の軌跡：三日月形の板を一瞬だけ出す（横斬り・縦斬り・突きで形を変える）。
// うしろのカメラからも見えるように、横斬りは少し斜めに、縦斬りは右上から左下への斜め（けさ斬り）にかたむける
const trails = [], trailGeo = {};
function trail(f, kind, r, arc, tilt, sx = .25) {
  const key = kind + r.toFixed(2) + '|' + arc + (kind === 'diag' ? Math.sign(sx) : '');
  let g = trailGeo[key];
  if (!g) {
    if (kind === 'line') { g = new THREE.PlaneGeometry(.2, r); g.rotateX(-Math.PI / 2); g.translate(0, 0, r / 2 + .2); }
    else if (kind === 'v') { g = new THREE.RingGeometry(r * .4, r, 24, 1, -.55, 2.5); g.rotateY(-Math.PI / 2); }   // 頭の上から前の下へ
    else if (kind === 'diag') {   // 八の字の斬り下げ：頭の上（真ん中の少し外）から外の下へ、少しだけ外にふくらむ帯（前から見た面なので、うしろのカメラから見える）。右の形（左は x を逆に）
      const k = r / 1.9, sd = -Math.sign(sx), N = 20, v = [], ix = [], P = [[.3, 1.95, .3], [.98, 1.42, .45], [1.3, .55, .4]];
      const bz = (u, c) => (1 - u) * (1 - u) * P[0][c] + 2 * (1 - u) * u * P[1][c] + u * u * P[2][c];
      for (let i = 0; i <= N; i++) { const u = i / N, x = bz(u, 0), y = bz(u, 1), z = bz(u, 2), dx = bz(Math.min(1, u + .01), 0) - bz(Math.max(0, u - .01), 0), dy = bz(Math.min(1, u + .01), 1) - bz(Math.max(0, u - .01), 1), l = Math.hypot(dx, dy) || 1, w = .22 * Math.pow(Math.sin(Math.PI * u), .7);
        for (const s2 of [-1, 1]) v.push(sd * (x - dy / l * w * s2) * k, (y + dx / l * w * s2) * k, z * k);
        if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
      g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix);
    }
    else if (kind === 'wave') { g = new THREE.RingGeometry(.82, 1, 48); g.rotateX(-Math.PI / 2); }
    else { const a = Math.min(arc, 359.9) * Math.PI / 180; g = new THREE.RingGeometry(r * .45, r, 32, 1, Math.PI / 2 - a / 2, a); g.rotateX(Math.PI / 2); }
    trailGeo[key] = g; SHARED.add(g);
  }
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: ELEM[f.el].col, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
  m.position.copy(f.pos).add(V3(0, kind === 'v' ? .95 : kind === 'wave' ? .12 : kind === 'diag' ? 0 : .8, 0));
  m.rotation.order = 'YXZ'; m.rotation.y = f.yaw; m.rotation.z = tilt || 0;
  if (kind === 'v') m.position.add(V3(-Math.cos(f.yaw) * sx, 0, Math.sin(f.yaw) * sx));   // 縦斬りは右手の側（sx が - なら左手の側）
  scene.add(m);
  trails.push(kind === 'wave' ? { m, life: .4, max: .4, s0: .3, s1: r, op: .9 } : { m, life: .16, max: .16, s0: 1, s1: 1.1, op: .85 });
}
function updateTrails(dt) {
  for (let i = trails.length - 1; i >= 0; i--) {
    const o = trails[i]; o.life -= dt;
    if (o.life <= 0) { scene.remove(o.m); o.m.material.dispose(); trails.splice(i, 1); continue; }
    const k = o.life / o.max; o.m.material.opacity = o.op * k; o.m.scale.setScalar(o.s1 + (o.s0 - o.s1) * k);
  }
}
// 技の動きごとの軌跡：[形（v 縦・h 横・line 突き）, かたむき（+ で右上→左下）]
// 3つ目が true なら、かたむきを逆にした軌跡ももう1本（双剣の両手の技）。4つ目は横へのずれ（v）か右・左（diag）で、2本目は反対の側に出す。diag：八の字の斬り下げの帯
const TRAIL = { chop: ['v', .6], cutR: ['h', .3], cutL: ['h', -.3], thrust: ['line', 0], gKesa: ['v', .55], gSweep: ['h', -.12], gRise: ['v', -.45], gSlam: ['v', .15],
  dR: ['h', .3], dL: ['h', -.3], dX: ['h', .55, true], d8: ['diag', 0, true, 1], dOut: ['h', .2, true] };
// 当たりの見た目と音。kind：技の動き（cutR/cutL/chop/thrust/bash や大剣の gKesa など）。軌跡の形を決める
function slashFx(f, range, arc, kind) {
  if (kind === 'skill') return;   // スキルの見た目は SPK.skillFx
  if (ARMS.fx[kind]) { ARMS.fx[kind](f, range, arc); return; }   // 新しい4種（js/arms.js）
  if (f.wt === 'glove') { punchFx(f, kind, range || 1.6); return; }
  if (kind === 'bash') {   // 盾で押す：前に白い火花
    sfx('bash', f); const fw = f.fwd();
    if (!f.hidden) { const q = f.pos.clone().add(V3(fw.x * 1.05, .85, fw.z * 1.05)); fxBill(IMP.ring, q, 0x4d8dff, .18, .95, true); TF.burst(q, .34, 'gold', 6, { dir: fw, k: .8, v: 5 }); } return;
  }
  if (f.state !== 'attack') swSnd(f, arc >= 360 ? 2 : 1);   // ふつうの技の振る音は swTick
  if (f.wt === 'none') { if (!f.hidden) { const w = f.fwd(), q = f.pos.clone().add(V3(w.x * range * .62, .78, w.z * range * .62)), big = f.mv === 'cs' || f.mv === 'ra'; fxBill(IMP.star, q, 0xffe27a, .12, big ? .8 : .5, false); TF.burst(q, big ? .5 : .3, 'gold', big ? 7 : 4, { dir: w, k: .8, v: 5 }); } return; }
  if (f.state === 'attack' && f.mvD && f.mvD().anim === 'thrust') { ARMS.thrustFx(f, range, f.mv === 'cs' && f.mvLv === 2 ? 1.5 : 1); return; }   // 突き：光の槍
  if (MO.RIB[f.mvD && f.state === 'attack' ? f.mvD().anim : '']) { slashDust(f, range, arc); return; }   // 刃の跡は帯で描く（js/motion.js）。ここでは かけらだけ
  const tr = TRAIL[kind] || ['h', 0];
  if (f.wt !== 'none') { const sx = tr[3] || .25; trail(f, tr[0], Math.max(1, range * .9), arc, tr[1], sx); if (tr[2]) trail(f, tr[0], Math.max(1, range * .9), arc, -tr[1], tr[3] ? -sx : sx); }
  const n = arc >= 360 ? 20 : 9;
  for (let i = 0; i < n; i++) {
    const a = f.yaw + (arc >= 360 ? i / n * Math.PI * 2 : (i / (n - 1) - .5) * arc * Math.PI / 180);
    const p = V3(f.pos.x + Math.sin(a) * range * .8, f.pos.y + .8, f.pos.z + Math.cos(a) * range * .8);
    particle(p, ELEM[f.el].col, V3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(2), .22, .13, 0);
  }
}
// 斬った所にちる、属性の色のかけら
function slashDust(f, range, arc) {
  if (f.hidden) return; const n = arc >= 360 ? 10 : 6, c = TF.hex(f.el);
  for (let i = 0; i < n; i++) { const a = f.yaw + (arc >= 360 ? i / n * Math.PI * 2 : (i / (n - 1) - .5) * arc * Math.PI / 180), d = V3(Math.sin(a), 0, Math.cos(a)); TF.PT.put(1, V3(f.pos.x + d.x * range * .72, f.pos.y + rnd(.6, 1), f.pos.z + d.z * range * .72), pick([c[1], c[2], c[2]]), d.multiplyScalar(rnd(2, 4)).setY(rnd(-.5, 1.5)), .28, .13, 4); }
}
// グローブで殴った：拳の先に白い輪と火花、前へ拳圧の粒。kind：'gL' 左・'gR' 右・'gB' 両方の拳
function punchFx(f, kind, range) {
  if (f.hidden) return;   // 振る音は swTick
  const p = f.p, fw = f.fwd(), list = kind === 'gB' ? [p.wpn, p.off] : [kind === 'gL' ? p.off : p.wpn];
  for (const g of list) {
    if (!g || !g.visible) continue;
    const q = g.localToWorld(V3(0, -.36, 0));
    TF.burst(q.clone(), f.mv === 'a5' ? .26 : f.mv === 'a6' || f.mv === 'cs' || f.mv === 'ja' ? .62 : .4, f.el, f.mv === 'a5' ? 3 : 6, { dir: fw, k: .8, v: 6 });
  }
}
// 見切り（ステップでよけた）：体のまわりに水色の輪と光、「見切り！」の文字（体も一瞬水色に光る。anim の tint）
function mikiriFx(f) {
  if (f.mkT <= 0) f.mkT = STEP.mk;   // 他の端末のキャラは光らせるためだけに
  sfx('mikiri', f); dmgText(f, '見切り！', '#9ff0ff');
  TF.shock(f.pos, 1.7, 'ice', { h: .35 });
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; particle(f.pos.clone().add(V3(Math.sin(a) * .5, rnd(.3, 1.4), Math.cos(a) * .5)), i % 2 ? 0x2ea8d8 : 0x9ff0ff, V3(Math.sin(a) * 2.4, rnd(.8, 2), Math.cos(a) * 2.4), .4, .12, 0); }
}
// 渾身の振り下ろし（ためきり）：剣を落とした所から地面を走る輪と土けむり
function quakeFx(f, r) {
  const fw = f.fwd(), c = f.pos.clone().add(V3(fw.x * 1.6, 0, fw.z * 1.6));
  sfx('slam', f, .8); if (player && player.pos.distanceTo(f.pos) < 12) shake(.3);
  TF.shock(c, r, f.el, { h: .55 }); TF.crackRound(c, r * .62, f.el, .9); TF.debris(c, 9, 5.5); TF.dust(c, 10, .5, 3);
}
// 必殺技の着地：地面を走る衝撃波の輪と土けむり
function slamFx(f, r) {
  const p = f.pos; sfx('slam', f); if (f.hidden) return;
  TF.shock(p, r, f.el, { h: .4 }); TF.crackRound(p, r * .55, f.el, .7); TF.debris(p, 6, 4.5); TF.dust(p, 9, .5, 2.8);
}
// ガードで止めた：盾（大剣は刃の腹）から青白い火花と「ガード」の文字。took：減らしたあとで受けたダメージ（大剣）
function blockFx(f, took) {
  const sp = f.p.off ? f.p.off.getWorldPosition(V3(0, 0, 0)) : f.p.two && f.p.wpn ? f.p.wpn.localToWorld(V3(0, 0, .45)) : f.pos.clone().add(V3(0, 1, 0));
  sparks(sp, 0xbfe6ff, 12, 5); sfx('guard', f); dmgText(f, took > 0 ? 'ガード ' + Math.max(1, Math.round(took)) : 'ガード', '#9fd8ff');
}
let shakeT = 0;
const shake = t => { shakeT = Math.max(shakeT, t); };

// ---------- DOM labels ----------
const pv = new THREE.Vector3();
function toScreen(v) { pv.copy(v).project(camera); return { x: (pv.x + 1) / 2 * GW, y: (1 - pv.y) / 2 * GH, ok: pv.z < 1 && pv.z > -1, in: pv.z < 1 && pv.z > -1 && Math.abs(pv.x) < .96 && Math.abs(pv.y) < .96 }; }
const pops = [];
// at：数字を出す所（なければ頭の上）。weak：弱点に入った（金色で大きく）
function dmgText(f, v, color, at, weak) {
  if (!save.opt.dmg) return;
  const el = document.createElement('div'); el.className = weak ? 'dmg weak' : 'dmg'; el.style.opacity = 0;   // 場所が決まる（updateLabels）まで見せない。画面の左上のかどに一瞬出ていた
  el.textContent = typeof v === 'number' ? Math.max(1, Math.round(v)) : v; el.style.color = color;
  labels.appendChild(el);
  pops.push({ el, pos: (at || f.pos.clone().setY(f.pos.y + (f.foe ? f.h + .15 : 1.7))).add(V3(rnd(-.3, .3), 0, rnd(-.3, .3))), t: 0 });
}
const toastEl = $('#toast'); let toastT = 0;
function toast(msg) { toastEl.textContent = msg; toastEl.style.opacity = 1; toastT = 2.2; }

// ---------- fighters ----------
let fighters = [], player = null, lockT = null, lockHint = false;
const projs = [], bombs = [];
// 敵（1人用の、ペンペンではない相手。下の「敵の土台」の Foe）。攻撃が当たる相手を探すときは hitList（ペンペン＋敵）を見る
const foes = [];
const hitList = () => foes.length ? fighters.concat(foes) : fighters;
// 当たりの大きさ：ペンペンは半径 0.45・高さ 1.6 の前提で数字が決めてある。敵は円柱（r 半径・h 高さ）なので、そのちがいを足す
// xr：ペンペンより太い分。dyOf：足もとの高さ y から見た上下のずれ（ペンペンは |dy|。背の高い敵は上のほうも当たる）。topOf：体のてっぺん（低い敵も 1.2 までは当たる）
// midOf：ねらう高さ（ペンペンは足もと＋def）。coreOf：点 p にいちばん近い体のしん（爆風・ビームの距離。ペンペンは足もと＋def）。aimOk：ロック・自動ねらいの相手にできるか
const xr = o => o.foe ? Math.max(0, o.r - .45) : 0;
const dyOf = (o, y) => o.foe ? Math.max(o.pos.y - y, y - o.pos.y - Math.max(o.h, 1.6) + 1.6, 0) : Math.abs(o.pos.y - y);
const topOf = o => o.pos.y + (o.foe ? Math.max(o.h, 1.2) : 1.6);
const midOf = (o, def) => o.pos.y + (o.foe ? o.h * .5 : def);
function coreOf(o, p, def = .6) {
  if (!o.foe) return o.pos.clone().add(V3(0, def, 0));
  const lo = Math.min(def, o.h / 2); return V3(o.pos.x, clamp(p.y, o.pos.y + lo, o.pos.y + Math.max(lo, o.h - def)), o.pos.z);
}
const BAT = { r: 6.5, cone: .3 };   // 打ち返せる玉：この近さで、ロックした相手の側（cos がこれより大きい）から来る玉を先にたたく
function batNear(f, tgt) {
  const tx = tgt.pos.x - f.pos.x, tz = tgt.pos.z - f.pos.z, tl = Math.hypot(tx, tz) || 1; let best = null, bd = BAT.r;
  for (const o of foes) { if (!o.bat || !o.alive || o === tgt) continue; const x = o.pos.x - f.pos.x, z = o.pos.z - f.pos.z, d = Math.hypot(x, z); if (d < bd && x * tx + z * tz > BAT.cone * d * tl && Math.abs(o.pos.y - f.pos.y) < 2) { bd = d; best = o; } }
  return best;
}
const aimOk = o => (!o.foe || o.lock !== false) && !GIM.unseen(o) && !GIM.afloat(o);   // unseen：アサシンマフラーで すがたを消している・afloat：ダイバーが浮き輪で泳いでいる

// ---------- 効果音（音そのものは js/sound.js） ----------
// f：音の出どころ（ペンペンなど pos を持つもの）。遠いほど小さく、画面の左右の位置に合わせて左右から鳴らす
const Snd = window.Snd || { play() {}, bgm() {}, jingle() {}, setVol() {} };
function sfx(name, f, v = 1) {
  let pan = 0;
  if (f && f.pos) {
    const ear = (gs === 'play' || gs === 'ending' || gs === 'count') && player ? player.pos : camera.position;
    v *= clamp(1.3 - Math.hypot(f.pos.x - ear.x, f.pos.z - ear.z) / 24, .15, 1);
    if (f !== player) { const q = toScreen(f.pos); pan = q.ok ? clamp(q.x / GW * 2 - 1, -1, 1) * .5 : 0; }
  }
  Snd.play(name, v, pan);
}
// 武器を振る音（js/sfx.js の sw＋種類）。lv：0 ふつう・1 強い技（H）・2 ぐるっと回る技（R）。at：音の出どころ（なければ f）。属性の武器は、炎・氷などの音を重ねる
const SWN = { sword: 'Sword', great: 'Great', dual: 'Dual', spear: 'Spear', hammer: 'Ham', staff: 'Staff', sling: 'Staff', yoyo: 'Yo' };
function swSnd(f, lv = 0, v = 1, at) { sfx('sw' + (SWN[f.wt] || 'Fist') + ['', 'H', 'R'][lv], at || f, v); elSnd(f, v * (lv ? .9 : .5), at); }
function elSnd(f, v = 1, at) { if (f.el && f.el !== 'none') sfx('el_' + f.el, at || f, v); }
// ふつうの技の振る音は、当たる少し前から鳴らす（当たる音と重なってにごらないように。いちばん大きい所が、刃の通る時）。lead：音の始めから山までの秒
const LEAD = { Sword: .07, Great: .14, Dual: .05, Spear: .08, Ham: .2, Fist: .05, Staff: .07, Yo: .08 };
function swTick(f) {
  if (f.state !== 'attack') return; if (f.swA !== f.atkId) { f.swA = f.atkId; f.swI = 0; }
  const M = f.mvD(), H = M.hits; if (!H || M.shot || M.snipe || M.rkt) return; const L = LEAD[SWN[f.wt] || 'Fist'];
  while (f.swI < H.length) {
    const h = H[f.swI], b = MOVES[f.wt] && MOVES[f.wt].a1, big = h.dmg >= 1.35 * (b && b.hits && b.hits[0] ? b.hits[0].dmg : 6), lv = h.arc >= 360 && !h.land ? f.swI ? 0 : 2 : big ? 1 : 0;
    if (f.st < h.t - L * (lv === 1 ? 1.4 : 1)) break; f.swI++; if (h.arc && !h.shot && !h.thr && !h.shield) swSnd(f, lv, h.dmg < 3 ? .6 : 1);
  }
}
// 当たった音：材質（刃・打撃・弾・魔法・玉）×強さ×属性。src：当てた羽（分からなければ打撃）。同じ当たりで2回鳴らないように、鳴らした時刻を覚える
const MATS = { sword: 'Blade', great: 'Great', dual: 'Dual', spear: 'Stab', hammer: 'Ham', gun: 'Shot', snipe: 'Shot', staff: 'Magic' }, HE = { burn: 'fire', slow: 'ice', shock: 'thunder', blast: 'wind', blind: 'light', drain: 'dark' };
function hitSnd(o, effect, src, dmg = 6, kb = 0) {
  o.sndT = clock; const w = src && !src.foe && src.wt, el = HE[effect] || (w && src.el !== 'none' && src.el), big = dmg >= 11 || kb > 7.5;
  if (w === 'sling' && !big) sfx('ballHit', o); else sfx('hit' + (MATS[w] || 'Blunt') + (big ? 'H' : ''), o, clamp(.72 + dmg * .03, .75, 1));
  if (el) sfx('he_' + el, o, HE[effect] ? 1 : big ? .7 : .4);   // 効果が出た時は はっきり、ふつうの当たりは うすく重ねる
}
// 盾の構え：左のヒレを少し前へ出して（x）、外へ開く（z）。ヒレが体から離れて見えるので「持っている」とわかる。盾はほぼ正面向きに立てる
// yaw：盾の面の向き（0＝真正面、+で外向き）、tilt：上下の傾き、back：手の先から盾の中心までの距離、s：盾の大きさ
const GUARD = { x: -.55, z: .3, yaw: .25, tilt: .05, back: .075, drop: .05, s: .9 };
function shieldPose(p) {
  // 構えたときの手の先の位置を体の座標で求め、そこに盾の裏が来るように、盾の置き場所を手の座標に直す
  const sp = p.lf.children[0];
  p.lf.rotation.set(GUARD.x, 0, GUARD.z); p.lf.updateMatrix(); sp.updateMatrix(); p.lhand.updateMatrix();
  const M = p.lf.matrix.clone().multiply(sp.matrix).multiply(p.lhand.matrix);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(GUARD.tilt, GUARD.yaw, 0, 'YXZ'));
  const pos = new THREE.Vector3().setFromMatrixPosition(M).addScaledVector(V3(0, 0, 1).applyQuaternion(q), GUARD.back).addScaledVector(V3(0, 1, 0).applyQuaternion(q), -GUARD.drop);
  const W = new THREE.Matrix4().compose(pos, q, V3(GUARD.s, GUARD.s, GUARD.s));
  M.invert().multiply(W).decompose(p.off.position, p.off.quaternion, p.off.scale);
  p.offCarry = { p: p.off.position.clone(), q: p.off.quaternion.clone(), s: p.off.scale.clone() };
}
// ガード中に前に出す膜（円柱の一部）
const BARRIER_GEO = new THREE.CylinderGeometry(.95, .95, 1.3, 20, 1, true, -1.15, 2.3); BARRIER_GEO.translate(0, .85, 0); SHARED.add(BARRIER_GEO);
// ガードの構え：盾を体の前（胸の少し左）に、正面へ向けて構える。x/y/z は体の座標、lfx/lfz は左のヒレの回転、push は盾で押すときに前へ出す量
const GUARD2 = { x: .26, y: .86, z: .62, yaw: -.12, tilt: .06, lfx: -1.47, lfz: -.93, push: .35 };
const _H = new THREE.Matrix4(), _C = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const _gq = new THREE.Quaternion().setFromEuler(new THREE.Euler(GUARD2.tilt, GUARD2.yaw, 0, 'YXZ'));
// 盾をふだんの持ち方とガードの構えの間で動かす。g：0 ふだん → 1 ガード、push：0 → 1 前へ突き出す
function shieldBlend(p, g, push) {
  const c = p.offCarry; if (!c) return;
  if (g < .002) { p.off.position.copy(c.p); p.off.quaternion.copy(c.q); return; }
  const sp = p.lf.children[0];
  p.lf.updateMatrix(); sp.updateMatrix(); p.lhand.updateMatrix();
  _H.copy(p.lf.matrix).multiply(sp.matrix).multiply(p.lhand.matrix);
  _C.compose(c.p, c.q, c.s).premultiply(_H).decompose(_v, _q, _s);   // ふだんの持ち方の盾（体の座標）
  _v.lerp(V3(GUARD2.x, GUARD2.y, GUARD2.z + push * GUARD2.push), g); _q.slerp(_gq, g);
  _C.compose(_v, _q, _s).premultiply(_H.invert()).decompose(p.off.position, p.off.quaternion, p.off.scale);
}
// ---------- 両手持ち（大剣） ----------
// 剣の位置と向きをキーで動かし、両方のヒレの先が柄に届くようにヒレを向ける（ヒレは短いので、付け根を少し前に出し、少しだけ伸ばす）。
// 体（torso）の座標で：gx/gy/gz 両手のまん中、yw 剣の向き（左右）、pt 剣の向き（上下。-1.57 で真上、0 で前、+ で下）、rl 剣のひねり、tz 剣を振る面のかたむき（+ で右上→左下）。
// 刃は剣の -y の側（武器の edge）。rl=0 のとき、pt を増やす（上から前へ振り下ろす）と刃が先になる。rl=π なら振り上げで刃が先
const G2 = {
  idle: { gx: -.06, gy: .52, gz: .62, yw: 0, pt: -1.6, rl: .7, tz: .8, hb: 0, bo: 0, lw: 0, lhx: .42, lhy: .5, lhz: .42, lp: 0, sl: 0, h0: 0, h1: 0, pl: 0, hr: 0, wd: 0, rw: 0, rhx: -.5, rhy: .5, rhz: .3 },   // 構え：両手でおなかの前に持ち、刃を右上へ立てる（うしろから刃の広い面が見え、刃は前を向く）
  // hb/bo/lw/lh*/lp：スナイパーだけ使う。hb 右手をにぎりからボルトへ（0〜1）、bo ボルトを引く（0〜1）、lw 左手を銃から体の座標の点（lhx, lhy, lhz）へ（0〜1。リロード・罠）、
  // lp 左手を先台から弾の口（銃の左の横）へ（0〜1。リロード）
  keys: ['gx', 'gy', 'gz', 'yw', 'pt', 'rl', 'tz', 'hb', 'bo', 'lw', 'lhx', 'lhy', 'lhz', 'lp', 'sl', 'h0', 'h1', 'pl', 'hr', 'wd', 'rw', 'rhx', 'rhy', 'rhz'],   // sl・h0・h1：槍とハンマー（js/arms.js）
  hold: .17,          // 両手のまん中から剣の根元（刃の始まりの下）までの長さ
  hands: [.1, -.1],   // 右手・左手のつかむ所（両手のまん中から剣の向きに）
  sh: [.32, .84, .36], // 両手持ちのときのヒレの付け根（体の前の横。少し下げて、両手を胸より下で持てるように）
  reach: .44,         // ヒレの長さ（付け根から手の先）
};
const _gq2 = new THREE.Quaternion(), _gz = new THREE.Quaternion(), _ge = new THREE.Euler(0, 0, 0, 'YXZ'), _gm = new THREE.Matrix4();
const _gx = new THREE.Vector3(), _gy = new THREE.Vector3(), _gzv = new THREE.Vector3(), _gt = new THREE.Vector3();
// 両手持ちにする／やめる（ヒレの付け根と形を戻す）
function setTwo(p, on) {
  p.two = on; p.grip.visible = on;
  for (const F of p.flips) {
    const sp = F.pivot.children[0];
    if (on) { F.pivot.position.set(G2.sh[0] * F.s, G2.sh[1], G2.sh[2]); sp.rotation.z = 0; }
    else { F.pivot.position.set(.47 * F.s, .9, .02); sp.rotation.z = F.spread * F.s; F.pivot.scale.set(1, 1, 1); F.pivot.rotation.set(0, 0, 0); }
  }
}
// 剣を置いて、両方のヒレで柄をつかむ。スナイパーは武器の hands（柄の座標の右手・左手）をつかみ、hb でボルト、lw で体の座標の点へ手を動かす
const SN_BOLT = .09;   // ボルトを引く長さ（銃の座標）
const _gb = new THREE.Vector3();
// グローブの手首を曲げる（v。手の座標の x まわり、- で拳を前へ）。曲がるのは拳だけ（userData.wrist）で、手甲はヒレにそったまま
// グローブは y まわりにひねってある（GL_TW + roll）ので、そのひねりを戻した軸で回す（グローブごと Rx(v)·Ry(ひねり) で回したのと同じ拳の向き）
const _wa = new THREE.Vector3();
function glWrist(gw, v) { gw.userData.wr = v; const W = gw.userData.wrist; if (W) { const y = gw.rotation.y; W.quaternion.setFromAxisAngle(_wa.set(Math.cos(y), 0, Math.sin(y)), v); } }
// ヒレの長さを e 倍に（グローブのパンチ。手に持った物は伸ばさない）
function flipExt(F, e) {
  if (F.ext === e) return; F.ext = e; const m = F.pivot.children[0].children[0];
  F.hand.position.y = -.44 * e; m.position.y = -.25 * e; m.scale.y = .275 * e;
  // 骨：中ほどの骨の付け根も e 倍の所へ。骨の元の置き方と形の置き方（bindMatrix）をつなぎ直す（骨が 0 なら今までと同じ形）
  if (F.fm) { const y = F.py * e; F.fm.position.y = y; F.ff.position.y = -y; m.skeleton.boneInverses[m.skeleton.bones.indexOf(F.fm)].makeTranslation(0, -y, 0); skinBind(m, m.skeleton); }
}
// 槍・ハンマー：手が届かない（近すぎる）ときは、ヒレがのびちぢみできる長さになる所まで、手を柄にそってすべらせる
const _sd = new THREE.Vector3(), _gbi = new THREE.Matrix4();
function slideHand(p, bn) {
  const lo = .74 * G2.reach, hi = 1.4 * G2.reach, L = _gt.length(); if (L >= lo && L <= hi) return; _sd.set(0, 0, 1).applyQuaternion(p.grip.quaternion); if (bn) _sd.transformDirection(_gbi);
  const b = _gt.dot(_sd), q = L * L - b * b, R = L < lo ? lo : hi, w = Math.sqrt(Math.max(0, R * R - q)), s = (b < 0 ? -w : w) - b; _gt.addScaledVector(_sd, clamp(s, -.34, .34));
}
function twoHands(p, G) {
  const bn = p.bent; if (bn) _gbi.copy(bendMats(p)[1]).invert();
  _ge.set(G.pt, G.yw, G.rl); _gq2.setFromEuler(_ge); _gz.setFromAxisAngle(_gzv.set(0, 0, 1), G.tz);
  p.grip.quaternion.copy(_gz.multiply(_gq2)); p.grip.position.set(G.gx, G.gy, G.gz);
  const H = p.wpn && p.wpn.userData.hands, W = p.wpn && p.wpn.userData;
  if (W && W.polearm) p.wpn.position.z = W.hold + (G.sl || 0);   // 槍・ハンマー：柄を手の中ですべらせる
  if (W && W.band) { const q = W.band.at(G.hr); H[0][0] = q[0] - .03; H[0][2] = q[2]; W.band.set(G.pl, G.wd); }   // パチンコ：右手は玉受けの所・ゴムの形
  for (let i = 0; i < 2; i++) {
    const F = p.flips[i], pv = F.pivot;
    // つかむ所（柄の座標）：右手はボルトへ（hb）、左手は弾の口へ（lp）寄せられる
    if (H) _gt.set(H[i][0], H[i][1], H[i][2] + (i ? G.h1 : G.h0) || 0); else _gt.set(0, 0, G2.hands[i]);
    if (i === 0 && H && G.hb > 0 && W.boltK) { _gb.set(W.boltK[0], W.boltK[1], W.boltK[2] - (G.bo || 0) * SN_BOLT * p.wpn.scale.z); _gt.lerp(_gb, G.hb); }
    if (i === 1 && H && G.lp > 0 && W.port) { _gb.set(W.port[0], W.port[1], W.port[2]); _gt.lerp(_gb, G.lp); }
    _gt.applyQuaternion(p.grip.quaternion).add(p.grip.position);   // 体の座標へ
    if (i === 1 && H && G.lw > 0) { _gb.set(G.lhx, G.lhy, G.lhz); _gt.lerp(_gb, G.lw); }   // 左手を銃からはなして、体の座標の点へ
    if (i === 0 && G.rw > 0) { _gb.set(G.rhx, G.rhy, G.rhz); _gt.lerp(_gb, G.rw); }   // 右手も はなせる（パチンコ）
    if (bn) _gt.applyMatrix4(_gbi);   // 体を曲げているとき：ヒレの付け根（頭の骨についていく）から見た座標へ
    _gt.sub(pv.position);   // 付け根から、つかむ所まで
    if (W && W.polearm && !(i === 1 && G.lw > 0)) slideHand(p, bn);
    const L = _gt.length(); _gy.copy(_gt).multiplyScalar(-1 / (L || 1));   // ヒレの +y は手と逆の向き
    _gx.set(1, 0, 0).addScaledVector(_gy, -_gy.x); if (_gx.lengthSq() < .01) _gx.set(0, 0, 1).addScaledVector(_gy, -_gy.z);
    _gx.normalize(); _gzv.crossVectors(_gx, _gy);
    pv.quaternion.setFromRotationMatrix(_gm.makeBasis(_gx, _gy, _gzv));
    pv.scale.set(1, clamp(L / G2.reach, .7, 1.45), 1);   // 届かないときは伸ばす（1.45倍まで。作者「このくらいは全然分からない、自然」）
  }
}
// ---------- 技の動き（キー） ----------
// [時刻, 値] を並べ、その間をなめらかにつなぐ。値が null のところは「技が始まったときの姿勢」
// h：当たる時刻、d：技の長さ。腕：ax 前後（-1.57 で前に水平）、ay 水平に回す（+ で左へ）、az 横に開く。roll 1.45 で刃が横向き（水平斬り用）
// spin 体のひねり（- で右を向く＝左肩が前）、lean 前かがみ、dsq かがみ、gb 盾の構え（0 ふだん→1 ガード）、push 盾を前へ押す
function keyAt(K, t, v0) {
  const v = x => x === null ? v0 : x;
  if (t <= K[0][0]) return v(K[0][1]);
  for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const a = K[i - 1], b = K[i], va = v(a[1]), k = (t - a[0]) / (b[0] - a[0]); return va + (v(b[1]) - va) * (b[2] ? k : ease(k)); }   // b[2]：線形（細かく並べたキー。速さの山は並べるほうで作る）
  return v(K[K.length - 1][1]);
}
const ANIMS = {
  // 右から左へ水平に斬る（1段目）
  cutR: (h, d) => ({
    ay: [[0, null], [h - .03, -.95], [h + .05, 1.35], [d, 0]], spin: [[0, null], [h - .03, -.35], [h + .05, .55], [d, 0]],
    az: [[0, null], [h - .03, .95], [h + .05, .85], [d, 0]], ax: [[0, null], [h - .03, -.55], [h + .05, -.35], [d, -.5]],
    roll: [[0, null], [.06, 1.45], [d - .08, 1.45], [d, 0]], lean: [[0, null], [h - .03, -.05], [h + .05, .22], [d, 0]],
  }),
  // 左から右へ切り返す（2段目）
  cutL: (h, d) => ({
    ay: [[0, null], [h - .03, 1.05], [h + .05, -1.35], [d, 0]], spin: [[0, null], [h - .03, .5], [h + .05, -.5], [d, 0]],
    az: [[0, null], [h - .03, .5], [h + .05, 1], [d, 0]], ax: [[0, null], [h - .03, -.8], [h + .05, -.4], [d, -.5]],
    roll: [[0, null], [.06, 1.45], [d - .08, 1.45], [d, 0]], lean: [[0, null], [h - .03, -.05], [h + .05, .22], [d, 0]],
  }),
  // 振りかぶって縦に振りおろす（3段目・大剣・ジャンプ中）。M.hop：小さく跳ぶ高さ
  chop: (h, d, M) => Object.assign({
    ax: [[0, null], [h - .03, -2.6], [h + .05, .5], [d, -.5]], ay: [[0, null], [Math.max(.04, h * .5), 0]], az: [[0, null], [Math.max(.04, h * .5), 0]],
    roll: [[0, null], [Math.max(.04, h * .5), 0]], spin: [[0, null], [Math.max(.04, h * .5), 0]], lean: [[0, null], [h - .03, -.1], [h + .05, .32], [d, 0]],
  }, M.hop ? { hop: [[0, 0], [h, M.hop], [h + .14, 0]] } : {}),
  // 体ごと前へ突く（ため攻撃・ダッシュ攻撃）
  thrust: (h, d) => ({
    ax: [[0, null], [h - .03, -.15], [h + .05, -.3], [d, -.5]], ay: [[0, null], [h - .03, -.55], [h + .05, .12], [d, 0]],
    az: [[0, null], [h, .2], [d, 0]], spin: [[0, null], [h - .03, -.6], [h + .05, .35], [d, 0]],
    lean: [[0, null], [h - .03, -.05], [h + .05, .45], [d, 0]], dsq: [[0, null], [h - .03, -.12], [h + .08, -.05], [d, 0]],
    roll: [[0, null], [.06, 1.45], [d - .08, 1.45], [d, 0]],
  }),
  // 盾で押して（1回目）、そのまま右から左へ斬る（2回目）
  bash: (h, d) => ({
    gb: [[0, null], [.05, 1], [h + .1, 1], [h + .22, 0]], push: [[0, 0], [.03, 0], [h, 1], [h + .07, 1], [h + .16, 0]],
    spin: [[0, null], [h, -.6], [.31, -.5], [.39, .55], [d, 0]], lean: [[0, null], [h, .18], [.31, 0], [.39, .22], [d, 0]],
    ay: [[0, null], [.12, 0], [.31, -1.25], [.39, 1.35], [d, 0]], az: [[0, null], [.31, .95], [.39, .85], [d, 0]],
    ax: [[0, null], [.31, -.55], [.39, -.35], [d, -.5]], roll: [[0, null], [.15, 1.45], [d - .08, 1.45], [d, 0]],
  }),
  // ----- 両手持ち（大剣）。値は G2 の説明を参照。h：当たる時刻、d：技の長さ -----
  // けさ斬り（1段目）：右の頭の上へ振りかぶり、右上から左下へ斜めに斬りおろす
  gKesa: (h, d) => {
    const a = h - .06, b = h + .06, c = h + .3, I = G2.idle;
    return {
      gx: [[0, null], [a, -.22], [b, -.08], [c, -.08], [d, I.gx]], gy: [[0, null], [a, 1.12], [b, .7], [c, .7], [d, I.gy]], gz: [[0, null], [a, .46], [b, .58], [c, .58], [d, I.gz]],
      yw: [[0, null], [a, 0], [d, I.yw]], pt: [[0, null], [a, -2.35], [b, .2], [c, .2], [d, I.pt]],
      rl: [[0, null], [a - .06, 0], [c, 0], [d, I.rl]], tz: [[0, null], [a, .55], [c, .55], [d, I.tz]],
      spin: [[0, null], [a, -.45], [b, .35], [c, .3], [d, 0]], lean: [[0, null], [a, -.12], [b, .22], [c, .18], [d, 0]], dsq: [[0, null], [a, .02], [b, -.12], [c, -.1], [d, 0]],
    };
  },
  // 横なぎ（2段目）：体を左へひねって剣を左に寝かせ、体ごと左から右へ大きくなぐ
  gSweep: (h, d) => {
    const a = h - .07, b = h + .07, c = h + .28, I = G2.idle;
    return {
      gx: [[0, null], [a, .04], [b, -.04], [c, -.04], [d, I.gx]], gy: [[0, null], [a, .76], [b, .76], [c, .76], [d, I.gy]], gz: [[0, null], [a, .54], [b, .6], [c, .6], [d, I.gz]],
      yw: [[0, null], [a, 1.35], [b, -1.35], [c, -1.35], [d, I.yw]], pt: [[0, null], [a, -.12], [b, -.05], [c, -.05], [d, I.pt]],
      rl: [[0, null], [a, -1.57], [c, -1.57], [d, I.rl]], tz: [[0, null], [a, 0], [c, 0], [d, I.tz]],
      spin: [[0, null], [a, .65], [b, -.75], [c, -.7], [d, 0]], lean: [[0, null], [a, -.05], [b, .2], [c, .15], [d, 0]], dsq: [[0, null], [a, -.06], [b, -.12], [c, -.1], [d, 0]],
    };
  },
  // 斬り上げ（3段目・ダッシュ攻撃）：右下へ低く構え、右下から左上へ斬り上げる（M.hop：跳ぶ高さ）
  gRise: (h, d, M) => {
    const a = h - .07, b = h + .07, c = h + .3, I = G2.idle;
    return Object.assign({
      gx: [[0, null], [a, -.08], [b, .02], [c, .02], [d, I.gx]], gy: [[0, null], [a, .62], [b, 1.12], [c, 1.12], [d, I.gy]], gz: [[0, null], [a, .55], [b, .46], [c, .46], [d, I.gz]],
      yw: [[0, null], [a, 0], [d, I.yw]], pt: [[0, null], [a, .22], [b, -2], [c, -2], [d, I.pt]],
      rl: [[0, null], [a, Math.PI], [c, Math.PI], [d, I.rl]], tz: [[0, null], [a, -.45], [c, -.45], [d, I.tz]],
      spin: [[0, null], [a, -.4], [b, .4], [c, .35], [d, 0]], lean: [[0, null], [a, .15], [b, -.15], [c, -.1], [d, 0]], dsq: [[0, null], [a, -.15], [b, .05], [c, 0], [d, 0]],
    }, M && M.hop ? { hop: [[0, 0], [b, M.hop], [b + .2, 0]] } : {});
  },
  // 渾身の振り下ろし（ため攻撃・ジャンプ攻撃）：頭のうしろへ振りかぶった所から、まっすぐ前へたたきつける
  gSlam: (h, d) => {
    const a = h - .06, b = h + .05, c = h + .35, I = G2.idle, U = G2.up;
    return {
      gx: [[0, null], [a, U.gx], [b, 0], [c, 0], [d, I.gx]], gy: [[0, null], [a, U.gy], [b, .66], [c, .66], [d, I.gy]], gz: [[0, null], [a, U.gz], [b, .58], [c, .58], [d, I.gz]],
      yw: [[0, null], [a, 0], [d, I.yw]], pt: [[0, null], [a, U.pt], [b, .1], [c, .1], [d, I.pt]],
      rl: [[0, null], [a, 0], [c, 0], [d, I.rl]], tz: [[0, null], [a, U.tz], [c, U.tz], [d, I.tz]],
      spin: [[0, null], [a, -.2], [b, .1], [c, .1], [d, 0]], lean: [[0, null], [a, -.15], [b, .3], [c, .25], [d, 0]], dsq: [[0, null], [a, -.1], [b, -.18], [c, -.12], [d, 0]],
    };
  },
};
// ---------- 双剣（左右の手に1本ずつ） ----------
// 右手は ax/ay/az/roll、左手は bx/by/bz/broll。左手は右手の鏡うつし（by + で体の内側へ回す、bz + で外へ開く、broll は右の roll と同じ意味）。
// だから bx=ax, by=ay, bz=az, broll=roll で左右対称の姿勢になる。刃（片刃）は roll 0 で下、1.45 で体の内側（右手なら左）を向く
const DUAL = {
  idle: { ax: -.75, ay: .2, az: .35, roll: .25, bx: -.75, by: .2, bz: .35, broll: .25 },   // 構え：両手を前に出し、刃先を前の上へ
  charge: { ax: .35, ay: -.3, az: .55, roll: 1.45, bx: .35, by: -.3, bz: .55, broll: 1.45, spin: 0, lean: .12, dsq: -.14 },   // ため：両手をうしろへ引いて低く構える
  rush: { ax: .55, ay: 0, az: .3, roll: .25, bx: .55, by: 0, bz: .3, broll: .25, lean: .45, dsq: -.06 },   // 走りよる：両手をうしろへ
  step: { ax: -1, ay: .6, az: .2, roll: .25, bx: -1, by: .6, bz: .2, broll: .25, lean: .1, dsq: -.15 },   // ステップ：両手を前で交差させて身を低く
};
// 右手だけの姿勢（ax...）を左手（bx...）に、左右を入れかえる（体のひねりは逆）
const DL = { ax: 'bx', ay: 'by', az: 'bz', roll: 'broll', bx: 'ax', by: 'ay', bz: 'az', broll: 'roll', ext: 'bext', bext: 'ext', wr: 'bwr', bwr: 'wr' };
const mir = o => { const r = {}; for (const k in o) r[DL[k] || k] = k === 'spin' ? -o[k] : o[k]; return r; };
// 右で右→左へ水平に斬る：W 振りかぶり、T 振りぬき（刃は左を向く）／G 斬らない手の構え（右手）
const DR = { W: { ax: -.75, ay: -1.1, az: .3, roll: 1.45 }, T: { ax: -.55, ay: 1.2, az: .25, roll: 1.45 }, G: { ax: -.95, ay: .35, az: .25, roll: .25 } };
// 双剣の技のキーを作る。fr：[時刻, 姿勢] の並び（時刻の順）。出てくる値だけ、始めの姿勢から順につなぎ、最後（d）は構えに戻す
// （その値の最後のキーが d ちょうどなら戻さない。回る技は体のひねりを 2π で終えて、そのまま構えにつなぐ）
function dk(d, fr, base = DUAL.idle) {
  const K = {}, end = Object.assign({ cx: 0, hx: 0, cz: 0, hz: 0, fz0: 0, fz1: 0, fx: 0, spin: 0, lean: 0, dsq: 0, hop: 0, ext: 1, bext: 1, wr: 0, bwr: 0 }, base);
  for (const [t, o, lin] of fr) for (const c in o) (K[c] || (K[c] = [[0, c === 'hop' ? 0 : null]])).push(lin ? [t, o[c], 1] : [t, o[c]]);   // lin：そのキーへは線形につなぐ
  for (const c in K) if (K[c][K[c].length - 1][0] < d) K[c].push([d, end[c]]);
  return K;
}
const both = o => Object.assign({}, o, mir(o));   // 右手の姿勢を左手にも（左右対称）
// ---- 腕と剣の向きから姿勢を出す道具（右手。左手は both で鏡うつし） ----
// 右腕は Ry(ay)·Rx(ax)·Rz(-az) で回り、剣は手の z（いつも腕に直角）、刃は roll で剣のまわりに回る。
// A：肩から手の向き、B：剣の向き、D：刃の向き（体の座標：+z 前・+y 上・右手は -x）。B は A に、D は B に直角にしてから使う
// 腕と剣を、腕と剣の面の中の軸のまわりに回すと、剣は長さの向きにすべらない（刃から当たる）。剣を立てたまま腕だけ回すと、剣は横へ運ばれるだけになる
const ARM0 = new THREE.Vector3(-Math.sin(.3), -Math.cos(.3), 0), Z3 = new THREE.Vector3(0, 0, 1);   // 回す前の肩から手（ヒレの開き 0.3 をふくむ）
const ARM0M = new THREE.Matrix4().makeBasis(ARM0, Z3, ARM0.clone().cross(Z3)).transpose();
function armPose(A, B, D) {
  const C = A.clone().cross(B), Q = new THREE.Matrix4().makeBasis(A, B, C).multiply(ARM0M), e = new THREE.Euler().setFromRotationMatrix(Q, 'YXZ');
  const d = D.clone().applyMatrix4(Q.clone().transpose());
  return { ax: e.x, ay: e.y, az: -e.z, roll: Math.atan2(d.x, -d.y) };
}
// 姿勢 a から b へ、腕の回転を slerp でつなぐ（オイラー角のまま線形につなぐと、剣が体や頭を通ることがある）
const armQ = o => new THREE.Quaternion().setFromEuler(new THREE.Euler(o.ax, o.ay, -o.az, 'YXZ'));
function armMix(a, b, t) { const e = new THREE.Euler().setFromQuaternion(armQ(a).slerp(armQ(b), t), 'YXZ'), br = armNear({ roll: b.roll }, { roll: a.roll }).roll; return { ax: e.x, ay: e.y, az: -e.z, roll: a.roll + (br - a.roll) * t }; }
// 前のキーと 2π ずれないように角度を寄せる
function armNear(o, p) { for (const k in p) { while (o[k] - p[k] > Math.PI) o[k] -= 2 * Math.PI; while (o[k] - p[k] < -Math.PI) o[k] += 2 * Math.PI; } return o; }
// 5段目「八の字の斬り下げ」（2026-12-16 作者の案）：跳んで両手を頭の上へ振りかぶり（剣は頭のうしろで交差）、着地しながら両手を外の下へ振り下ろす。
// 剣は腕のまわりに回って体の前を通り（当たる瞬間は前を向く）、終わりは外の下を向いて、うしろから見ると「八」の字になる。
// elev：振りかぶった腕の高さ（度）、back：剣をうしろへたおす量、drop：腕を外の下へおろす量、sweep：剣が回る量、cd：斬る時間、at：斬りのどこで当たるか
const HACHI = { elev: 70, back: 30, drop: 50, sweep: 200, cd: .12, at: .6 };
function hachiKeys(h, d, M) {
  const r = Math.PI / 180, F = Z3, H = HACHI, e = H.elev * r, As = new THREE.Vector3(-Math.cos(e), Math.sin(e), 0);
  const u = F.clone().cross(As).normalize(); if (u.x < 0) u.negate();   // 腕に直角で、前から見た面の中の向き（内の上）
  const Bs = u.clone().applyAxisAngle(As, H.back * r); if (Bs.z > 0) Bs.copy(u).applyAxisAngle(As, -H.back * r);   // 剣は内の上から、うしろへたおす
  const sg = Bs.clone().applyAxisAngle(As, .1).z > Bs.z ? 1 : -1, T = H.sweep * r, dr = H.drop * r;   // 剣が前へ向かう向きに回す
  const at = th => {   // 剣が th 回ったときの姿勢（腕も同じ割合で外の下へ）
    const al = dr * th / T, A = As.clone().applyAxisAngle(F, al), B = Bs.clone().applyAxisAngle(As, sg * th).applyAxisAngle(F, al);
    const w = F.clone().multiplyScalar(dr / T).addScaledVector(A, sg), p = A.clone().multiplyScalar(.44).addScaledVector(B, .45), v = w.cross(p);
    return armPose(A, B, v.addScaledVector(B, -v.dot(B)).normalize());
  };
  const I = { ax: DUAL.idle.ax, ay: DUAL.idle.ay, az: DUAL.idle.az, roll: DUAL.idle.roll }, c0 = h - H.cd * H.at, c1 = c0 + H.cd, tw = c0 - .02, te = c1 + .1, W0 = at(0), E = at(T), fr = [];
  let pv = I;
  const put = (t, o) => { pv = armNear(o, pv); fr.push([t, both(pv), true]); };
  for (let i = 1; i <= 4; i++) put(tw * i / 4, armMix(I, W0, ease(i / 4)));   // 構えから振りかぶりへ
  put(c0, at(0));
  for (let i = 1; i <= 10; i++) put(c0 + H.cd * i / 10, at(T * ease(i / 10)));     // 斬る（真ん中がいちばん速い）
  put(te, at(T));
  for (let i = 1; i <= 4; i++) put(te + (d - .02 - te) * i / 4, armMix(E, I, ease(i / 4)));   // 構えへ戻る
  const hp = M && M.hop || 0;
  fr.push([tw, { lean: -.12, dsq: .06, hop: hp }], [c1, { lean: .3, dsq: -.16, hop: 0 }], [te, { lean: .25, dsq: -.1 }], [te + .1, { lean: .1, dsq: 0 }]);
  return dk(d, fr.sort((a, b) => a[0] - b[0]));
}
Object.assign(ANIMS, {
  // 1段目：右で斬る（左手は構えたまま）
  dA1: (h, d) => dk(d, [[h - .05, Object.assign({}, DR.W, mir(DR.G), { spin: -.3, lean: -.05 })], [h + .04, Object.assign({}, DR.T, mir(DR.G), { spin: .45, lean: .18 })]]),
  // 2段目：左で斬る（1段目の鏡うつし）
  dA2: (h, d) => dk(d, [[h - .05, mir(Object.assign({}, DR.W, mir(DR.G), { spin: -.3, lean: -.05 }))], [h + .04, mir(Object.assign({}, DR.T, mir(DR.G), { spin: .45, lean: .18 }))]]),
  // 3段目：両手を外の上へ振りかぶり、体の前で交差させて内の下へ斬る
  dA3: (h, d) => dk(d, [[h - .06, Object.assign(both({ ax: -2.3, ay: -.4, az: .9, roll: .7 }), { lean: -.1, dsq: .02 })], [h + .05, Object.assign(both({ ax: -.45, ay: .95, az: .25, roll: .7 }), { lean: .25, dsq: -.1 })]]),
  // 4段目：両手を横に広げて（剣は上へ立てる）、くるっと1回まわる（まわる間に2回当たる）。
  // 左へまわるので、右の剣は前へ、左の剣はうしろへ動く。左の剣だけ半回転ひねって、どちらも刃から当てる
  dA4: (h, d) => dk(d, [[.04, Object.assign(both({ ax: -1.45, ay: 0, az: 1.45, roll: 1.45 }), { broll: .95 - Math.PI, spin: -.35, lean: .05, dsq: -.06 })], [.34, { spin: Math.PI * 2 }], [d, { spin: Math.PI * 2 }]]),
  // 5段目：八の字の斬り下げ（hachiKeys）
  dA5: hachiKeys,
  // ため攻撃：その場で左右6回の連続斬り、最後に両手を交差させた所から外へ斬り払う
  dCs: (h, d, M) => {
    const fr = [];
    M.hits.forEach((x, i) => {
      if (x.hand === 'B') { fr.push([x.t - .06, Object.assign(both({ ax: -.85, ay: .95, az: .3, roll: -1.87 }), { spin: 0, lean: -.05 })], [x.t + .05, Object.assign(both({ ax: -.45, ay: -1.2, az: 1, roll: -1.87 }), { lean: .2 })]); return; }
      const W = Object.assign({}, DR.W, { spin: -.2 }), T = Object.assign({}, DR.T, { spin: .2 });
      fr.push([x.t - .05, x.hand === 'L' ? mir(W) : W], [x.t + .03, x.hand === 'L' ? mir(T) : T]);
    });
    return dk(d, fr.sort((a, b) => a[0] - b[0]));
  },
  // ジャンプ攻撃：空中で両手を広げて2回まわる（3回当たる）
  dJa: (h, d) => dk(d, [[.02, Object.assign(both({ ax: -1.45, ay: 0, az: 1.45, roll: 1.45 }), { broll: .95 - Math.PI, spin: -.3, lean: .1 })], [.32, { spin: Math.PI * 4 }], [d, { spin: Math.PI * 4 }]]),
  // ダッシュ攻撃：走りながら右、左の順に斬り抜ける
  dRa: (h, d, M) => {
    const a = M.hits[0].t, b = M.hits[1].t;
    return dk(d, [[a - .05, Object.assign({}, DR.W, mir(DR.G), { spin: -.3, lean: .35 })], [a + .04, Object.assign({}, DR.T, { spin: .3 })],
      [b - .05, mir(DR.W)], [b + .04, Object.assign(mir(DR.T), { spin: -.3, lean: .3 })]]);
  },
  // スキル（はさみ牙）：低く構えて両手を外へ大きく開き、踏みこみながら左右からはさむ（X の形に交差して止まる）
  dFang: (h, d) => dk(d, [[h - .07, Object.assign(both({ ax: -1.35, ay: -1.05, az: .75, roll: 1.2 }), { lean: -.1, dsq: -.12, cx: -.22, hx: -.08, fz0: -.14, fz1: .1 })], [h + .03, Object.assign(both({ ax: -1.05, ay: 1.08, az: .2, roll: 1.2 }), { lean: .24, dsq: -.16, cx: .26, hx: -.1, fz0: .24, fz1: -.12 })], [h + .17, Object.assign(both({ ax: -1.0, ay: 1.16, az: .18, roll: 1.2 }), { lean: .2, dsq: -.12, cx: .22, hx: -.1, fz0: .24, fz1: -.12 })]]),
});
// ---------- グローブ（両手の拳） ----------
// 腕のキーは双剣と同じ（右 ax/ay/az、左 bx/by/bz。左は右の鏡うつしで、同じ値なら左右対称）。roll・broll は拳のひねり（腕のまわりに回す）。
// GL_TW：ヒレのねじれ（外の側をうしろへ 0.55）に合わせたグローブのひねり（roll 0 のとき）
const GL_TW = .55;
const GL_FIGHT = 1.4;   // 技を出したあと、拳を構えている秒（そのあと手を下ろす）
// 右の拳の形（左は mir）。数字は拳の先の位置と向き・手の甲の向きから逆に解いた（肩は高さ約 0.97。相手の胸は 0.7 くらい）
// 体は卵の形で、ヒレの付け根（肩）はくちばしの高さにある。ヒレにはひじが無く、拳はヒレの向きを向くので、手首（wr）で曲げ、ヒレの長さ（ext）を伸び縮みさせる
// REST ふだん（ヒレを下ろす）、READY ため・百裂の左手（胸の前）、W つかむ・ロケットパンチの前に引く、CHAMB ため攻撃の引き手（うしろの下へ大きく引く）、
// HKW/HKT フックの振りかぶり/振りぬき、UPW/UPT アッパーの沈み/突き上げ、
// CHG ため（拳を頭のうしろへ振りかぶる。ax は -2π して、そこから頭の上を通って前へ振りおろす）、CS ためきりの打ちおろし
const GP = {
  REST: { ax: -.27, ay: .01, az: -.09, roll: -.25 }, READY: { ax: -.86, ay: .73, az: .15, roll: -.8 },
  W: { ax: -.97, ay: .75, az: .15, roll: -1.14 }, CHAMB: { ax: .29, ay: -.1, az: .15, roll: -.97 },
  HKW: { ax: -1.21, ay: .05, az: -.09, roll: -.96 }, HKT: { ax: -1.4, ay: .54, az: 0, roll: -1.22 },
  UPW: { ax: -.43, ay: 1.25, az: .24, roll: -1.34 }, UPT: { ax: -2.3, ay: .46, az: 0, roll: -.06 },
  CHG: { ax: -3.33, ay: .09, az: .16, roll: -1.2 }, CS: { ax: -1.99, ay: -.11, az: 0, roll: -2.36 },
  // 両手の技：SLAM 真下へたたきつける（両方の拳を前の地面へ）、GRAB つかむ（胸の高さで前へ）、THR 投げおろす、RPF ロケットパンチで突き出す
  // 押忍の構え（2026-12-18 作者の2回目の感想と写真「腰に力が入った構え」「打たない手は腰で引く」「打つ手は伸ばす」）：
  // ヒレにはひじが無いので、手首（wr。- で拳を前へ）で拳を曲げる（手甲はヒレにそったまま。glWrist）
  // OSS 押忍（3回目 作者「横から見て拳がうしろすぎる・上から見て構えに見えない」→ 候補 A「腰の前・広め」を作者が選んだ：拳は腰の高さで体の幅より外、体の前へ。こぶしは前、手の甲は上と外）、
  // OSSW 打つ前に引く（構えの拳をそのまま 0.27 うしろへ）、PUL 打たない拳の引き手（腰の横）、
  // PM1・PM2 打つ途中（拳は前を向いたまま腰の高さを前へ進み、手首をのばしながらひねる）、
  // STR2 腕と拳をまっすぐ前へ伸ばしきるストレート（ext でヒレを 1.35倍に）
  OSS: { ax: -.36, ay: .23, az: .23, roll: -1.01, wr: -1.2 }, OSSW: { ax: .18, ay: -.07, az: .08, roll: -.98, wr: -1.8 }, PUL: { ax: .7, ay: 0, az: .25, roll: -.3, wr: -2.2 },
  PM1: { ax: -.6, ay: 0, az: .15, roll: -1.1, wr: -.95, ext: .8 }, PM2: { ax: -.9, ay: -.05, az: .1, roll: -1.4, wr: -.6, ext: .85 },
  STR2: { ax: -1.66, ay: -.09, az: 0, roll: -2.02, wr: 0, ext: 1.35 },
  JAB2: { ax: -1.66, ay: .09, az: 0, roll: -2.03, ext: 1.25 }, BODY3: { ax: -1.73, ay: -.02, az: 0, roll: -2.08, ext: 1.3 }, RAP2: { ax: -1.69, ay: .12, az: .01, roll: -2.05, ext: 1.15 },   // ジャブ・ボディ（おなかの高さ）・連打
  SLAM: { ax: -1.08, ay: .79, az: 0, roll: -1.65 }, GRAB: { ax: -1.49, ay: .65, az: 0, roll: -.49 }, THR: { ax: -1.33, ay: .74, az: 0, roll: -1.84 }, RPF: { ax: -1.5, ay: .58, az: 0, roll: -2.14 },
};
// PK：打つ手（右の形 A）と、もう片方の手（右の形 B を左へ）と、体（spin・lean・dsq・hop）。左で打つときは frames ごと mir する
const PK = (A, B, b) => Object.assign({}, A, mir(B), b || {});
const gSide = (L, fr) => L ? fr.map(([t, o, l]) => [t, mir(o), l]) : fr;
// 手首・ヒレの長さ・足幅の初めの値（技のキーに書いていないときはこれ。構えの手首の曲げが技に残らないように）
const GKD = { wr: 0, bwr: 0, ext: 1, bext: 1 };
const GLOVE = {
  idle: PK(GP.REST, GP.REST, { wr: 0, bwr: 0, ext: 1, bext: 1 }),       // ふだん：両手を下ろす（2026-12-18 作者「通常時は手を下ろしてて欲しい」）
  ready: PK(GP.OSS, GP.OSS, { lean: .1, dsq: -.03, ext: 1, bext: 1 }),    // 戦っている間（技のあと少しの間）：押忍。両拳を腰の前（体の幅より外）で前へ向ける。体はほとんど沈めない（作者「ずっと潰れている」）
  charge: PK(GP.CHG, GP.READY, Object.assign({}, GKD, { spin: -.8, lean: .02, dsq: -.22 })),   // ため：右の拳を頭のうしろへ振りかぶり、左の拳で胸を守って低く（作者「いい感じ」のまま）
  rush: PK(GP.OSS, GP.OSS, { lean: .45, dsq: -.05, ext: 1, bext: 1 }),   // 走りよる：押忍の拳のまま、低く前へ
};
const gk = (d, fr) => dk(d, fr.map(([t, o, l]) => [t, Object.assign({}, GKD, o), l]), GLOVE.ready);   // グローブの技のキー（終わりは押忍の構えへ。そのあと少しして手を下ろす）
const lerpB = (a, b, k) => { const o = {}; for (const c in b) o[c] = (a[c] || 0) + (b[c] - (a[c] || 0)) * k; return o; };
// 腰から打つ1発（2026-12-18 作者の2回目の感想と写真。3回目で構えを腰の前に）：打つ拳を構えからまっすぐうしろへ引き（s 秒前。体は逆へひねる）→ 拳は前を向いたまま腰の前を進み（PM1）→ 手首をのばしながらひねって（PM2）
// → h でヒレを伸ばして打ち出す（T。線形）→ 伸びきったまま少し止める（hold）。打たない拳は腰へ引く（O）。L：左で打つ。bw・bt：引いたとき・打ったときの体（右で打つときの向き）
// q：速い連打（途中を省いて、引く→打つだけ）
const hipPunch = (L, h, o) => { const s = o.s || .05, O = o.O || GP.PUL, bt = o.bt, bw = o.bw;
  const fr = o.q ? [[h - s, PK(GP.OSSW, GP.OSS, bw)], [h, PK(o.T, O, bt), 1]]
    : [[h - s, PK(GP.OSSW, GP.OSS, bw)], [h - s * .6, PK(GP.PM1, GP.OSS, lerpB(bw, bt, .45)), 1], [h - s * .3, PK(GP.PM2, O, lerpB(bw, bt, .65)), 1], [h, PK(o.T, O, bt), 1]];
  fr.push([h + (o.hold || .07), PK(Object.assign({}, o.T, { ext: (o.T.ext || 1) - .05 }), O, Object.assign({}, bt, { spin: bt.spin * 1.08, lean: (bt.lean || 0) + .03, dsq: (bt.dsq || 0) * .5 }))]);
  return gSide(L, fr); };
// 腰から打つ形のセット：T 打った形、s 引いてから当たるまで、bw・bt 体、O 打たない拳
const GPU = {
  jab: { T: GP.JAB2, s: .035, O: GP.OSS, bw: { spin: -.15, lean: .08, dsq: -.05 }, bt: { spin: .25, lean: .16, dsq: -.04 }, hold: .05 },
  str: { T: GP.STR2, s: .05, bw: { spin: -.4, lean: .08, dsq: -.07 }, bt: { spin: .42, lean: .22, dsq: -.03 } },
  body: { T: GP.BODY3, s: .055, bw: { spin: -.4, lean: .1, dsq: -.12 }, bt: { spin: .4, lean: .28, dsq: -.1 } },
  rap: { T: GP.RAP2, s: .03, O: GP.OSS, q: 1, bw: { spin: -.1, lean: .15, dsq: -.05 }, bt: { spin: .25, lean: .2, dsq: -.05 }, hold: .02 },
  rush: { T: GP.STR2, s: .06, bw: { spin: -.35, lean: .4, dsq: -.06 }, bt: { spin: .42, lean: .32, dsq: -.05 }, hold: .1 },
};
Object.assign(ANIMS, {
  // 1段目：左ジャブ（腰から速くまっすぐ。右の拳は腰のまま）
  kA1: (h, d) => gk(d, hipPunch(true, h, GPU.jab)),
  // 2段目：右ストレート（右の拳を引いて、腰の前を進ませ、ひねって伸ばす。左の拳は腰のうしろへ引く。体を左へひねって前へ）
  kA2: (h, d) => gk(d, hipPunch(false, h, GPU.str)),
  // 3段目：左フック（左の拳を外へ振りかぶり、体を右へひねって横から振りぬく。右の拳は腰へ引く）
  kA3: (h, d) => gk(d, gSide(true, [[h - .05, PK(GP.HKW, GP.OSS, { spin: -.38, lean: 0, dsq: -.05 })], [h, PK(Object.assign({}, GP.HKT, { ext: 1.2 }), GP.PUL, { spin: .58, lean: .2, dsq: -.05 }), 1],
    [h + .07, PK(Object.assign({}, GP.HKT, { ext: 1.15 }), GP.PUL, { spin: .68, lean: .22, dsq: -.03 })]])),
  // 4段目：右ボディ（深くしゃがんで、腰から前の下へ打ちこむ）
  kA4: (h, d) => gk(d, hipPunch(false, h, GPU.body)),
  // 5段目：左右の速い連打（5発。腰から短くまっすぐ）
  kA5: (h, d, M) => gk(d, [].concat(...M.hits.map(x => hipPunch(x.hand === 'L', x.t, GPU.rap)))),
  // 6段目：右アッパー（ぐっと沈んでためてから、下から一気に突き上げる。少し跳ぶ。左の拳は腰へ引く）
  kA6: (h, d) => gk(d, [[h - .07, PK(GP.UPW, GP.OSS, { spin: -.38, lean: .3, dsq: -.14, hop: 0 })], [h - .04, PK(GP.UPW, GP.OSS, { spin: -.42, lean: .33, dsq: -.16, hop: 0 })], [h, PK(Object.assign({}, GP.UPT, { ext: 1.15 }), GP.PUL, { spin: .34, lean: -.22, dsq: .1, hop: .32 }), 1],
    [h + .14, PK(GP.UPT, GP.PUL, { spin: .36, lean: -.26, dsq: .06, hop: .36 })], [h + .3, { hop: 0 }]]),
  // ため攻撃：頭のうしろへ振りかぶった右の拳を、踏みこんで頭の上から打ちおろす（大ぶり）。打ちぬいたまま少し止める（作者「いい感じ」のまま）
  kCs: (h, d) => gk(d, [[h - .06, PK(Object.assign({}, GP.CHG, { ax: GP.CHG.ax - .15 }), GP.READY, { spin: -.95, lean: -.06, dsq: -.26 })], [h, PK(GP.CS, GP.CHAMB, { spin: .78, lean: .4, dsq: -.16 }), 1],
    [h + .2, PK(GP.CS, GP.CHAMB, { spin: .82, lean: .42, dsq: -.1 })]]),
  // ジャンプ攻撃：両手を頭の上へ振りかぶり、着地しながら真下へたたきつける
  kJa: (h, d) => gk(d, [[.04, Object.assign(PK(GP.CHG, GP.CHG), { spin: 0, lean: -.18, dsq: .06 })], [h, PK(GP.SLAM, GP.SLAM, { spin: 0, lean: .45, dsq: -.28 }), 1], [h + .22, PK(GP.SLAM, GP.SLAM, { spin: 0, lean: .38, dsq: -.18 })]]),
  // ロック中のダッシュ攻撃：低く走りこんで、すべりながら腰から右ストレート
  kRa: (h, d) => gk(d, hipPunch(false, h, GPU.rush)),
  // つかみ投げ：両手を前へ出してつかみ（.14）、頭の上へかかげて（.45）、前へ投げおろす（.62）
  kGr: (h, d, M) => { const t = M.hits[1].t; return gk(d, [[h - .05, PK(GP.W, GP.W, { lean: -.04, dsq: .02 })], [h, PK(GP.GRAB, GP.GRAB, { lean: .2, dsq: -.1 }), 1],
    [t - .14, Object.assign(PK(GP.CHG, GP.CHG), { spin: 0, lean: -.22, dsq: .06 })], [t, PK(GP.THR, GP.THR, { spin: 0, lean: .42, dsq: -.2 }), 1], [t + .16, PK(GP.THR, GP.THR, { spin: 0, lean: .32, dsq: -.1 })]]); },
  // スキル（ロケットパンチ）：両方の拳を胸へ引いて、左（t）・右（t2）の順に突き出す。グローブが飛んでいる間は突き出したまま（作者「いい感じ」のまま）
  kRp: (h, d, h2) => gk(d, [[h - .07, PK(GP.W, GP.W, { spin: 0, lean: -.06, dsq: -.08 })], [h, PK(GP.W, GP.RPF, { spin: -.3, lean: .18, dsq: -.12 }), 1],
    [h2 - .02, PK(GP.W, GP.RPF, { spin: -.34, lean: .18, dsq: -.08 })], [h2, PK(GP.RPF, GP.RPF, { spin: .06, lean: .2, dsq: -.12 }), 1], [d - .12, PK(GP.RPF, GP.RPF, { spin: .04, lean: .14, dsq: -.04 })]]),
});

// ---------- 銃（右手に1丁） ----------
// 腕を前へのばす（ax -1.57）と銃口が前・水平を向く。ay を少し + にして、銃口を体の真ん中の前へ寄せる。
// lx/ly/lz：左のヒレ（lx 前後、ly 水平〔- で体の内側へ〕、lz 横に開く〔- で内へ〕）。ため・散弾・ビームでは銃をささえ、リロードでは銃にさわる
const GUN = {
  idle: { ax: -1.1, ay: .12, az: .08, roll: 0 },   // 構え：銃口を前の下へ
  aim: { ax: -1.57, ay: .12, az: .05, roll: 0 },   // ねらう：銃口を前へ水平に
  brace: { lx: -1.3, ly: -.6, lz: -.35 },          // 左のヒレで銃をささえる
};
// リロードの形：arm 銃を持つ腕（体の前で横向きに）、take 弾倉を取る左のヒレ（体の横）、push 弾倉を押しこむ左のヒレ、cell 弾倉が出る・ins 押しこむ（リロードの時間の割合）
// 左のヒレは短く体が丸いので、銃のほうを体の前の左へ横向きに寄せる（ヒレを内へ回すと体にめりこむ）。銃は胸の下（くちばしにかからない高さ）
const RL = { arm: { ax: -1.1, ay: .95, az: 0, roll: 0 }, spin: .1, take: { lx: .35, ly: 0, lz: .3 }, push: { lx: -1.1, ly: -.95, lz: 0 }, cell: .2, ins: .56 };
// 撃つ：h の瞬間に腕がはね上がり（反動）、すぐねらいに戻る。k：反動の大きさ（大きすぎると上へ撃ったように見えるので、強い弾でも30°くらいまで。
// 強さは体ののけぞり・うしろへすべるほうで出す）
const gShot = (h, d, k, more) => Object.assign({
  ax: [[0, null], [Math.max(.02, h - .04), -1.57], [h + .03, -1.57 - k], [Math.min(d, h + .13 + k * .12), -1.57], [d, -1.57]], ay: [[0, null], [Math.max(.02, h - .04), .12]], az: [[0, null], [Math.max(.02, h - .04), .05]], roll: [[0, null], [Math.max(.02, h - .04), 0]],
  spin: [[0, null], [Math.max(.02, h - .04), -.12], [d, -.08]], lean: [[0, null], [h, 0], [h + .04, -k * .4], [d, 0]],
}, more || {});
const brK = (a, b, d) => ({ lx: [[0, 0], [a, GUN.brace.lx], [b, GUN.brace.lx], [d, 0]], ly: [[0, 0], [a, GUN.brace.ly], [b, GUN.brace.ly], [d, 0]], lz: [[0, 0], [a, GUN.brace.lz], [b, GUN.brace.lz], [d, 0]] });
Object.assign(ANIMS, {
  // 1・2発目：小さな反動
  bShot: (h, d) => gShot(h, d, .22),
  // 3発目（強い弾）：反動が大きく、体ものけぞる
  bShot3: (h, d) => gShot(h, d, .45, Object.assign({ dsq: [[0, null], [h - .04, -.08], [h + .05, .02], [d, 0]] }, brK(.05, h + .1, d))),
  // ため撃ち：左のヒレでささえて撃ち、のけぞって、うしろへすべる
  bCs: (h, d) => gShot(h, d, .55, Object.assign({ dsq: [[0, null], [h - .03, -.12], [h + .06, .04], [d, 0]] }, brK(.03, h + .12, d))),
  // ジャンプ撃ち：空中でななめ下へ2発
  bJa: (h, d, M) => { const a = M.hits[0].t, b = M.hits[1].t; return {
    ax: [[0, null], [a - .03, -1.0], [a + .03, -1.3], [b - .03, -1.0], [b + .03, -1.3], [d, -1.1]], ay: [[0, null], [.03, .12]], az: [[0, null], [.03, .05]], roll: [[0, null], [.03, 0]],
    lean: [[0, null], [a, .25], [d, .1]], spin: [[0, null], [a, -.1], [d, 0]] }; },
  // ダッシュ撃ち：低くかがんで体をうしろへ倒し、すべりながら2発
  bRa: (h, d, M) => { const a = M.hits[0].t, b = M.hits[1].t; return Object.assign({
    ax: [[0, null], [a - .04, -1.57], [a + .03, -1.9], [b - .04, -1.57], [b + .03, -1.9], [d, -1.57]], ay: [[0, null], [.06, .12]], az: [[0, null], [.06, .05]], roll: [[0, null], [.06, 0]],
    dsq: [[0, null], [.08, -.26], [.46, -.26], [d, 0]], lean: [[0, null], [.08, -.3], [.46, -.3], [d, 0]], spin: [[0, null], [.08, -.2], [d, 0]] }, brK(.08, .46, d)); },
  // 近い相手を銃でなぐる：頭の上へ振りかぶって、前へ振りおろす
  bMel: (h, d) => ({
    ax: [[0, null], [h - .06, -2.75], [h + .04, -.35], [d, -1.1]], ay: [[0, null], [h - .06, .3], [h + .04, -.15], [d, .12]], az: [[0, null], [h - .06, .2], [d, .08]], roll: [[0, null], [h - .06, 0]],
    spin: [[0, null], [h - .06, -.35], [h + .04, .3], [d, 0]], lean: [[0, null], [h - .06, -.12], [h + .04, .32], [d, 0]] }),
  // 散弾（スキル）：左のヒレでささえて撃ち、のけぞってうしろへ
  bSpread: (h, d) => gShot(h, d, .45, Object.assign({ dsq: [[0, null], [h - .05, -.12], [h + .05, 0], [d, 0]] }, brK(.06, h + .15, d))),
  // リロード（2026-12-16 作り直し。前の「くるっと回す」は体を貫通して分かりにくかった）：
  // 銃を体の前へ横向きに寄せ、左のヒレで横から光る弾倉を取って、銃の先に押しこむ（カチッと光る）→ 構えに戻る。弾倉は RL.cell〜RL.ins の間だけ左のヒレに出る
  bReload: d => { const a = d * .16, c = d * RL.cell, g = d * .34, i = d * RL.ins, b = d * .74, e = d * .9;
    return {
      ax: [[0, null], [a, RL.arm.ax], [i - .02, RL.arm.ax], [i + .03, RL.arm.ax + .1], [i + .1, RL.arm.ax], [b, RL.arm.ax], [e, -1.1]],
      ay: [[0, null], [a, RL.arm.ay], [b, RL.arm.ay], [e, .12]], az: [[0, null], [a, RL.arm.az], [b, RL.arm.az], [e, .08]], roll: [[0, null], [a, RL.arm.roll], [b, RL.arm.roll], [e, 0]],
      lean: [[0, null], [a, .06], [b, .06], [e, 0]], spin: [[0, null], [a, RL.spin], [b, RL.spin], [e, 0]],
      lx: [[0, 0], [c - .04, RL.take.lx], [c + .04, RL.take.lx], [g, RL.take.lx], [i, RL.push.lx], [i + .06, RL.push.lx - .15], [b, RL.push.lx], [e, 0]],
      ly: [[0, 0], [c - .04, RL.take.ly], [g, RL.take.ly], [i, RL.push.ly], [b, RL.push.ly], [e, 0]],
      lz: [[0, 0], [c - .04, RL.take.lz], [g, RL.take.lz], [i, RL.push.lz], [b, RL.push.lz], [e, 0]] }; },
});
// 両手持ちの振りかぶり（ため・渾身の振り下ろしの始め）：右肩の上へかつぐ。剣は右うしろ上へのびて、頭とは重ならない（2026-12-16 作者の監修で直した）
G2.up = { gx: -.32, gy: .94, gz: .5, yw: 0, pt: -2.2, rl: 0, tz: .8 };
// 両手持ちのガード：剣を左上へ斜めに立て、刃の腹（平たい面）を前に向けて受ける。刃（-y）は左下を向く
G2.guard = { gx: -.06, gy: .7, gz: .66, yw: 0, pt: -1.57, rl: 1.57, tz: -.7 };
// ---------- スナイパー（両手持ちの長い銃） ----------
// 大剣と同じしくみ（G2 の値で銃を置き、両方のヒレがにぎりと先台をつかむ）。銃は z が銃口なので、pt 0 で前へ水平、+ で下、yw + で左へ。
// ヒレが短く台じりが体にささるので、銃は体の前をななめに通し、体を右へひねって（spin -）銃口をまっすぐ前へ向ける（ライフルを構える人と同じ半身）
const SN = {
  idle: Object.assign({}, G2.idle, { gx: .02, gy: .55, gz: .55, yw: 1.25, pt: -.5, rl: .4, tz: 0 }),   // 構え：体の前をななめに、銃口を左の肩の外へ（うしろの試合のカメラからも銃口が見える）
  aim: { gx: -.3, gy: .62, gz: .5, yw: 1.0, pt: 0, rl: 0, tz: 0, spin: -1.0 },                         // ねらう（スコープなし）：体を右へ向けて（半身）、銃を体の右へ出し、銃口はまっすぐ前へ水平に（うしろから銃が見える）
  scope: { gx: -.13, gy: .72, gz: .6, yw: .4, pt: 0, rl: 0, tz: 0, spin: -.4, lean: .06, dsq: -.05 },  // スコープ：顔の前（くちばしの下）まで上げてのぞく
  boltRl: -.35,   // ボルトを引くとき、銃を右へ少しかたむける（右の横のボルトが見えるように）
};
// ボルトを引いて弾を込める（b0 で右手がボルトへ、b0〜b1 で引いて戻す、b1 のあと右手がにぎりへ）
const snBolt = (b0, b1) => ({
  hb: [[0, null], [b0 - .1, 0], [b0, 1], [b1, 1], [b1 + .08, 0]],
  bo: [[0, null], [b0 + .02, 0], [b0 + .12, 1], [b1 - .12, 1], [b1 - .02, 0]],
  rl: [[0, null], [b0 - .1, 0], [b0, SN.boltRl], [b1, SN.boltRl], [b1 + .08, 0]],
});
// 撃つ：h の瞬間に銃口がはね上がり（反動）、うしろへ下がる。A：構え（SN の形）、k：反動の大きさ
const snShot = (h, d, A, k, more) => Object.assign({
  gx: [[0, null], [Math.max(.02, h - .03), A.gx]], gy: [[0, null], [Math.max(.02, h - .03), A.gy]], gz: [[0, null], [Math.max(.02, h - .03), A.gz], [h + .03, A.gz - .07 * k], [h + .2, A.gz]],
  yw: [[0, null], [Math.max(.02, h - .03), A.yw]], pt: [[0, null], [Math.max(.02, h - .03), A.pt || 0], [h + .03, (A.pt || 0) - .4 * k], [h + .22, A.pt || 0]], tz: [[0, null], [Math.max(.02, h - .03), 0]],
  spin: [[0, null], [Math.max(.02, h - .03), A.spin || 0], [d, (A.spin || 0) * .6]], lean: [[0, null], [h, A.lean || 0], [h + .04, (A.lean || 0) - .12 * k], [h + .25, 0]],
  dsq: [[0, null], [h, A.dsq || 0], [h + .05, .03], [h + .2, 0]],
}, more || {});
Object.assign(ANIMS, {
  // スコープなしの1発：腰だめで撃って、ボルトを引く
  sHip: (h, d, M) => snShot(h, d, SN.aim, .8, snBolt(M.bolt[0], M.bolt[1])),
  // スコープ撃ち：のぞいたまま撃ち、大きくはね上がって、ボルトを引く
  sScope: (h, d, M) => snShot(h, d, SN.scope, 1.3, snBolt(M.bolt[0], M.bolt[1])),
  // ジャンプ撃ち：空中で下へ向けて撃ち、反動で上へはねる
  sJa: (h, d) => snShot(h, d, Object.assign({}, SN.aim, { pt: .55, gy: .7 }), 1, { lean: [[0, null], [h, .2], [h + .05, -.05], [d, 0]] }),
  // うしろへ跳びながら1発（ダッシュ攻撃）：体を少しうしろへ倒して撃ち、着地してからボルトを引く
  sBack: (h, d, M) => snShot(h, d, Object.assign({}, SN.aim, { lean: -.18 }), .9, Object.assign(snBolt(M.bolt[0], M.bolt[1]), { dsq: [[0, null], [.1, .04], [h, 0], [M.bolt[0], -.12], [d, 0]] })),
  // リロード：銃を右へかたむけて左の横の弾の口を上へ、左手で腰から光る弾の束を取って口へ押しこみ（カチッと光る）、先台へもどしてボルトを引く
  sReload: d => { const a = d * .12, c = d * SN_RL.take, g = d * .34, i = d * SN_RL.ins, e = d * .66, b0 = d * .72, b1 = d * .9;
    const R = SN_RL.rifle;
    return Object.assign({
      gx: [[0, null], [a, R.gx], [b1, R.gx], [d, SN.idle.gx]], gy: [[0, null], [a, R.gy], [b1, R.gy], [d, SN.idle.gy]], gz: [[0, null], [a, R.gz], [i - .03, R.gz], [i + .03, R.gz - .02], [i + .1, R.gz], [b1, R.gz], [d, SN.idle.gz]],
      yw: [[0, null], [a, R.yw], [b1, R.yw], [d, SN.idle.yw]], pt: [[0, null], [a, R.pt], [b1, R.pt], [d, SN.idle.pt]], tz: [[0, null], [a, 0]],
      rl: [[0, null], [a, R.rl], [e, R.rl], [b0, SN.boltRl], [b1, SN.boltRl], [d, 0]],
      lw: [[0, 0], [a, 0], [c, 1], [g, 1], [i - .04, 0]], lp: [[0, 0], [g - .02, 0], [g, 1], [i + .08, 1], [e, 0]],
      lhx: [[0, SN_RL.hip[0]]], lhy: [[0, SN_RL.hip[1]]], lhz: [[0, SN_RL.hip[2]]],
      hb: [[0, null], [b0 - .08, 0], [b0, 1], [b1, 1], [b1 + .06, 0]], bo: [[0, null], [b0 + .02, 0], [b0 + .08, 1], [b1 - .08, 1], [b1 - .02, 0]],
      spin: [[0, null], [a, SN_RL.spin], [b1, SN_RL.spin], [d, 0]], lean: [[0, null], [a, .06], [b1, .06], [d, 0]],
    }); },
  // しびれ罠（スキル）：前かがみになって、左手で足元へ罠を置く（h で手からはなれて落ちる）
  sTrap: (h, d) => ({
    gx: [[0, null], [.12, -.18]], gy: [[0, null], [.12, .6]], gz: [[0, null], [.12, .55]], yw: [[0, null], [.12, .7]], pt: [[0, null], [.12, .5]], rl: [[0, null], [.12, 0]], tz: [[0, null], [.12, 0]],
    lw: [[0, 0], [h - .1, 1], [h + .06, 1], [d, 0]], lhx: [[0, null], [h - .1, .24]], lhy: [[0, null], [h - .1, .32]], lhz: [[0, null], [h - .1, .56]],
    lean: [[0, null], [h - .08, .42], [h + .08, .42], [d, 0]], dsq: [[0, null], [h - .08, -.16], [h + .08, -.16], [d, 0]], spin: [[0, null], [h, -.1], [d, 0]],
  }),
});
// リロードの形：rifle 銃（弾の口を上へ向ける）、hip 弾の束を取る左手の位置（体の座標。左の腰）、take 取る・ins 押しこむ（リロードの時間の割合。弾の束はこの間だけ見せる）
// ---------- ロケットランチャー（右の肩にかつぐ両手持ち） ----------
// 大剣・スナイパーと同じしくみ（G2 の値で筒を置き、両方のヒレが持ち手をつかむ）。筒は z が口で、pt + で下へ向く。
// かつぎ方（2026-12-18 作者と決めた）：筒はほっぺの横（体の中心から 0.57 外。これより内は卵形の体にめりこむ）、まっすぐ前。
// 右のヒレは下のにぎり、左のヒレはくちばしの前を横切って、筒の前の左下の持ち手をにぎる（作者「手が横になってる感じがロケランっぽくていい」）
const RK = {
  idle: Object.assign({}, G2.idle, { gx: -.57, gy: .94, gz: .2, yw: 0, pt: 0, rl: 0, tz: 0 }),
  air: .5,     // 空中で撃つとき、筒を下へ向ける角度（MOVES の down と合わせてある）
  load: .5,    // 撃ってから、次のロケットが筒の口に見えるまで（秒）
};
// 撃つ：h の瞬間に筒がはね上がってうしろへ下がり、体が右の肩からうしろへひねられる（重い反動）。A：構え（RK の形）、k：反動の大きさ
const rkShot = (h, d, A, k) => {
  const a = Math.max(.03, h - .04);
  return {
    gx: [[0, null], [a, A.gx]], gy: [[0, null], [a, A.gy], [h + .05, A.gy + .03 * k], [h + .4, A.gy]],
    gz: [[0, null], [a, A.gz], [h + .04, A.gz - .1 * k], [h + .45, A.gz]],
    yw: [[0, null], [a, A.yw]], pt: [[0, null], [a, A.pt], [h + .04, A.pt - .17 * k], [h + .5, A.pt]], rl: [[0, null], [a, 0]], tz: [[0, null], [a, 0]],
    spin: [[0, null], [a, 0], [h + .05, -.1 * k], [h + .5, 0]], lean: [[0, null], [a, A.lean || 0], [h + .05, (A.lean || 0) - .12 * k], [h + .5, 0]],
    dsq: [[0, null], [a, -.04], [h + .06, .04], [h + .3, -.03], [d, 0]],
  };
};
Object.assign(ANIMS, {
  // ふつうの1発：かついだまま撃ち、反動でうしろへ下がる
  rShot: (h, d) => rkShot(h, d, RK.idle, 1),
  // 空中の1発：筒を ななめ下へ向けて撃つ（反動で少し上へはねる）
  rJa: (h, d) => rkShot(h, d, Object.assign({}, RK.idle, { pt: RK.air, lean: .12 }), .8),
});
const SN_RL = { rifle: { gx: -.14, gy: .62, gz: .58, yw: .75, pt: .1, rl: .55 }, hip: [.5, .42, .2], take: .26, ins: .56, spin: -.6 };   // spin：体を右へ向けて、うしろからも手元が見えるように
// スコープ（スナイパーのため。2026-12-17 作者「ロックを外すか緩くして、ちゃんとねらわないと当たらないように」）：
// のぞいている間はロックの相手を追わず、スティックと画面のなぞりで自分でねらう。のぞきはじめはねらいがぶれ、長くのぞくほど落ち着く
// eye 目の高さ、fwd 目を前へ出す量（カメラに自分の頭が映らないように）、r 当たる太さ（体の半径）、sway のぞきはじめ・ためきりのぶれ（ラジアン）、
// fov のぞきはじめ・ためきりの画角、spd スティックでねらいを動かす速さ（ラジアン/秒。画角がせまいほどゆっくり）、stick スティックの効き方（大きいほど少し倒したときにゆっくり）、
// drag 画面をなぞったときの速さ、sticky ねらいが相手に重なっているときの速さの倍率（少し止まりやすい。吸いつきはしない）、pmin/pmax 上下の角度のはば
const SCOPE = { eye: 1.12, fwd: .62, r: .5, sway: [.035, .01], fov: [30, 18], spd: 1.1, stick: 1.7, drag: .0026, sticky: .5, pmin: -.55, pmax: .45 };
GD.reg('scope', SCOPE);
const scopeFov = k => SCOPE.fov[0] + (SCOPE.fov[1] - SCOPE.fov[0]) * k;
// 属性の効果を出すか決める。em：null（出さない）・'roll'（その属性の確率で）・'always'（必ず）
// サブ武器の持ち替え（2026-12-16 作者が決めた）：止まっている時だけ（地上で何もしていない時）、0.3秒。その間は技が出せず、ゆっくり歩ける（ダメージは受ける）。
// 見た目は「ポンと出す」だけ（背中には出さない。マントなどで隠れるため）。スタミナと技ゲージは共通、銃の弾は武器ごとにおぼえる。
// t：持ち替えの時間（ポンの見た目と合わせてある）、buf：動いている最中に押したとき、止まったら替えるまで待つ時間、walk：持ち替え中の歩く速さの倍率
const SWAP = { t: .3, buf: .4, walk: .5 };
// ポンの大きさ（k：0〜1）。小さい所から少し大きくなって、元の大きさにもどる
const popScale = k => k >= 1 ? 1 : k < .6 ? .1 + 1.05 * ease(k / .6) : 1.15 - .15 * ease((k - .6) / .4);
// チーム戦の味方か（味方の攻撃は当たらない・ねらわない）
const ally = (a, b) => !!a && !!b && a !== b && a.team != null && a.team === b.team;
function rollElem(el, em) { const E = ELEM[el]; if (!em || !E || !E.effect) return null; return em === 'always' || Math.random() < E.p ? E.effect : null; }

// 地形の動き（1人用。2026-12-18。当たりの形は Claude のおまかせ。モーション：お腹で滑る SLD・よじ登り CLB。ほかはまだ：作者に1つ見せてから作る）
// crawl ほふくの速さ（倍）・reach よじ登れる縁の高さ（足もとから）・over よじ登って縁から入る長さ・climb よじ登りの秒
// ladder はしごを登る速さ・ladFar はしごの前のどこまでで登り始めるか・ladTop 上の床まであとどれだけで上へ乗るか
// down 上から はしごへ下りる秒（よじ登りの逆。その前に turn 秒で ぴょんと ふり返る）・downIn 上の床の縁からどこまでで下り始めるか
// slide0 滑り始めの速さ・slideA 坂を下る力（重さの何倍）・slideMax いちばん速い・slideSteer よこへ曲がる速さ・slideOut 坂を出てからも滑る秒
const TERR = { crawl: .45, reach: 1.5, over: 1.1, climb: .55, ladder: 2.6, ladFar: .9, ladTop: 1, down: .6, turn: .16, downIn: .6, slide0: 3, slideA: .9, slideMax: 14, slideSteer: 4, slideOut: .45 };
// お腹で滑るモーション（2026-12-19。作者のイメージ画像 docs/solo-ref/motion-slide.jpg。数字は Claude が決めた）：
// lean 坂に対して体を前へ倒す角（首がないので、倒しきらずに頭を少し起こす）・in 倒れこむ速さ・out 起き上がる速さ・up 起き上がりの秒
// fl ヒレの向き（坂の面の座標：横・上・前）・rud 曲がるときにヒレを下げる量・bank 曲がるときに体をかたむける角
// ft 足の位置（体の土台の座標。横・高さ・お腹の方）・fr 足の角（x：足の裏をうしろへ向ける・y：つま先の開き）・kick 足のぱたぱた・tail しっぽの向き（体の座標。足の方へ流す）
// ほふくと はねるのモーション（2026-12-19。作者「そこまでこだわらなくていい。簡単でいい」。数字は Claude が決めた）
// はねる：はね台で minV より速く はね上がると、flip 秒で前へ1回転する（体のまん中 c のまわり）
// ほふく（2026-12-19 骨を使って作り直し。作者の参考絵 docs/solo-ref/motion-crawl.jpg。数字は Claude が決めた）：お腹で滑る（お餅のつぶれ）を平らな床で使い、頭を起こして前を向く。
// ヒレは左右かわりばんこ：ななめ前・外へのばして床につき（中ほどの骨で先を床へ曲げる）、体が進む分だけうしろへ（床の上ですべらない）。うしろまで来たら浮かせて前へもどす。反対の足でける
// sh ヒレの付け根（頭の骨の座標。ふだんは .47・.9・.02）・hd 頭（つぶさない。holdHead）・lean 前への倒れ・sq つぶし（横・高さ・前後）・dsq 体を少し縮める・bd 胸の骨（- で起こす）・stride ヒレが1回ずつかく間に進む長さ・duty ヒレが床についている割合
// w ヒレをつく所の幅（体のまん中から）・zf ヒレをつく所（前へ）・st ヒレをのばせる倍（体ごと低くつぶすので、見た目は よじ登りの 1.45 くらい）・ty ヒレの先をねらう高さ（中ほどを曲げて床にふれる）・lift ヒレを前へもどすときに上げる高さ・arc もどすときに外へ回す量・fb ヒレの中ほどの曲げ
// roll 引いた方へ体をかたむける・yaw 引いた方へ頭を向ける・surge 引くたびに体が前後にのびちぢみ・kick 足でける角
// 止まっているとき：rest 両方のヒレをつく所（幅・前へ）・hu 頭をもう少し起こす角・br 息（1秒の回数〔ラジアン〕・体がふくらむ割合）
const CRW = { sh: [.47, .9, .05], lean: 1.35, sq: [1.2, .43, 1.08], dsq: -.06, bd: -.12, hd: { y: .1, z: .2, p: .38, s: .84 }, stride: 1.4, duty: .6, w: .85, zf: .85, st: 1.8, ty: .045, lift: .16, arc: .1, fb: .4,
  roll: .07, yaw: .12, surge: .04, kick: .8, rest: [.66, .72], hu: -.1, br: [2.4, .03] };
// つるされる（クレーンのアームなどにつかまれて運ばれる。1人用。2026-12-28）の数字：in 形へ寄せる秒・az/amp/fq ヒレの開き（ラジアン）・ばたつきの大きさ・速さ・ft/fk/ff 足のさがり（- は体の方へ）・けりの大きさ・速さ・str 体ののび
//   cam：カメラを引く長さ・見下ろす角の足し分・向き（view）へ回す速さと上限（1秒のラジアン）・手で回したあと待つ秒・入る/もどる速さ
const HNG = { in: .16, az: 1.25, amp: .5, fq: 15, ft: -.07, fk: .55, ff: 11, str: .07, cam: { dist: 2.6, pitch: .16, turn: 2.6, vmax: 2.8, wait: 1.2, rate: 3 } };
const BNC = { minV: 8, flip: .6, c: .75 };
// bd 胸の骨を起こす角（- で背中の方へそらす）・hd 頭を置く所（y・z 頭の付け根の高さと前へ〔坂の面から〕・p 前への倒れ・s 大きさ）：頭はつぶさず、立っている時と同じ顔のまま前を向く（holdHead。2026-12-31）
// お餅のつぶれ（2026-12-19 作り直し。作者「超斜めに不自然に落ちているようにしか見えない」→ Gemini の案「お餅のように平たくつぶれて滑る」）：
// sq 坂の面にそったつぶし（横・坂の面の向き・坂にそった前後。体積は少し減ってよい）・mk ばねの強さ・md ばねの止まりやすさ（小さいほど ぽよんと ゆれる）・pop 乗った瞬間のつぶれる勢い
// jig 滑っている間の ぷるぷる（1秒の角の速さ・大きさ）
const SLD = { lean: 1.35, in: 16, out: 18, up: .2, fl: [1, .12, -.42], rud: .3, bank: .3, ft: [.18, .1, 0], fr: [1.9, .3], kick: .12, tail: [0, -1, -.35], bd: -.2, hd: { y: .2, z: .13, p: .12, s: .92 },
  sq: [1.22, .5, 1], mk: 220, md: 13, pop: 6, jig: [9, .03] };
// 体の前半分の表面の点（胴の座標。体の形 BODY_PROFILE と前後の厚み bodyDepth から1回だけ作る）。坂にいちばん近い点を探すのに使う（よじ登りの縁でも使う）
let SLD_PTS = null;
function sldPts() {
  if (!SLD_PTS) {
    SLD_PTS = [];
    for (let y = 0; y <= 1.42; y += .05) for (let a = -100; a <= 100; a += 20) {
      const r = surfR(y), z = r * Math.cos(a * Math.PI / 180);
      SLD_PTS.push([r * Math.sin(a * Math.PI / 180), y, z * bodyDepth(y, z), bodyW((y - PG.bodyY[0]) / PG.bodyY[1])]);   // 4つ目：骨の重み
    }
  }
  return SLD_PTS;
}
const _sl0 = new THREE.Vector3(), _sl1 = new THREE.Vector3(), _hd = {};
function slideLow(n, sx, sy, sz, P, body) {   // body：頭の骨の点は見ない（頭は holdHead で別に置く）
  let lo = 9; if (sz === undefined) sz = sx;
  const M = P && P.bent ? bendMats(P) : null;   // 骨を曲げているときは、曲げた体の点で
  for (const b of sldPts()) {
    if (body && b[3][2] > .02) continue;
    const v = M ? bendPt(M, _sl0.set(b[0], b[1], b[2]), b[3], _sl1) : _sl1.set(b[0], b[1], b[2]);
    const d = n.x * v.x * sx + n.y * (PEN_LIFT + v.y * sy) + n.z * v.z * sz; if (d < lo) lo = d;
  }
  return lo;   // 体の土台の原点（足もと）を通る、向き n の面からの、いちばん近い点の高さ
}
// よじ登りのモーション（2026-12-19。企画書の Gemini の案「羽をパタパタさせて這い上がる」。数字は Claude が決めた）。時刻は よじ登りの秒（TERR.climb）を 1 とした割合：
// a ヒレを縁へのばしてつく（ここから体が上がる）・b 足もとが縁の高さまで上がる（ここから前へ乗る）・fr ヒレを縁からはなし始める・land 立つ（着地）
// crouch 始めのかがみ・str 上がる間の体の伸び・lean0 かがむときの前への倒れ・pull 上がりきったときの前への倒れ（お腹を縁にのせる）・back 倒れた分、体の下を壁からうしろへ逃がす長さ（いちばん大きく）
// in ヒレをつく所（縁から内側へ）・w ヒレをつく所の幅（体のまん中から）・reach ヒレの付け根から先までの長さ・stretch ヒレをのばせる倍（両手持ちと同じ 1.45）
// kick 足のパタパタ（1秒の回数・上げる高さ・つま先の角）・fl 縁をこえるときのヒレ（横・上・前。白い外側を上に）・tail しっぽをふる（1秒の回数・角）
const CLB = { a: .16, b: .6, fr: .7, land: .9, crouch: -.12, str: .07, lean0: .1, pull: .9, back: .35, in: .05, w: .68, reach: .5, stretch: 1.45,
  kick: [9, .08, .6], fl: [1, -.25, .2], tail: [8, .35] };
// よじ登りの今の割合（0〜1）。上から はしごへ下りるとき（rev）は、ふり返る間は 1、そのあと 1 → 0（逆にたどる）
const clbK = C => C.rev ? 1 - clamp((C.t - TERR.turn) / TERR.down, 0, 1) : Math.min(1, C.t / TERR.climb);
// よじ登りの体と縁：体の前半分の点を前へ th 倒したとき、目の前の縁（前へ E より先・高さ T より下）にどれだけ入るか（前後の深さ）
function clbIn(th, E, T, sx, sy) {
  const c = Math.cos(th), s = Math.sin(th); let d = 0;
  for (const b of sldPts()) { const y = PEN_LIFT + b[1] * sy, z = b[2] * sx, Y = y * c - z * s, Z = y * s + z * c; if (Y < T && Z - E > d) d = Z - E; }
  return d;
}
// 縁の上（前へ E より先）に出た所が、縁の上の面（高さ 0）に入らないように体を上げる高さ
function clbLift(th, E, sx, sy) {
  const c = Math.cos(th), s = Math.sin(th); let u = 0;
  for (const b of sldPts()) { const y = PEN_LIFT + b[1] * sy, z = b[2] * sx, Y = y * c - z * s, Z = y * s + z * c; if (Z > E && -Y > u) u = -Y; }
  return u;
}
const _cq = new THREE.Quaternion(), _cq2 = new THREE.Quaternion(), _cI = new THREE.Quaternion(), _clv = new THREE.Vector3(), _cd = new THREE.Vector3();
const _sTail = new THREE.Object3D(), _sv = new THREE.Vector3(), _sc = new THREE.Vector3(), _sUp = new THREE.Vector3(0, 1, 0), _sOne = new THREE.Vector3(1, 1, 1), _sE = new THREE.Euler();
const _sq1 = new THREE.Quaternion(), _sq2 = new THREE.Quaternion(), _sm1 = new THREE.Matrix4(), _sm2 = new THREE.Matrix4();
const _sa1 = new THREE.Vector3(), _sa2 = new THREE.Vector3(), _sa3 = new THREE.Vector3(), _sb1 = new THREE.Vector3(), _sb2 = new THREE.Vector3(), _sb3 = new THREE.Vector3();
// はしごのモーション（2026-12-19。作者「次は はしご」。数字は Claude が決めた）。段には合わせない（作者「いつかは植物の蔓や金網も考えているから、手を交互に登るのはだいたいでいい」）。
// ヒレは はしごの左右の柱をつかむ（体の外なので、うしろ＝試合のカメラから見える。のばす間は外へ大きく回す）。左右かわりばんこに、つかんだヒレが体について lo まで下がったら（下りるときは hi まで上がったら）、はなして hi（lo）へのばす
// in つかまるまでの秒・sh 肩の高さ（足もとから）・lo/hi ヒレをつかむ高さの下と上（肩から）・rt ヒレをのばす秒・arc のばす間にヒレを はしごから はなす量（うしろ・外）
// gap お腹と はしごの前の面の間・lean 体の前への倒れ・w ヒレをつく所の幅（体のまん中から。柱の外側をつかむ。この間）・tip ヒレの先を はしごの前の面より奥へ入れる量（柱をにぎる）
// reach/stretch ヒレの長さとのばせる倍（よじ登りと同じ）・bob ヒレをのばす間に体が少し下がる（よいしょ）
// ft 足（段にのせる高さ・つま先を上げる角・つま先の開き）・sway 体の左右のゆれ（上のヒレの方へ）・tail しっぽ（1秒の回数・角）・idle 止まっているときの足のぶらぶら（1秒の回数・角）
const LAD = { in: .12, sh: .97, lo: .05, hi: .55, rt: .1, arc: [.1, .2], gap: .02, lean: .08, w: [.42, .55], tip: .04, reach: .5, stretch: 1.45, bob: .03,
  ft: [.22, .5, .22], sway: .1, tail: [6, .25], idle: [1.4, .18] };
const _lm = new THREE.Matrix4(), _lp = new THREE.Vector3();
// 体の曲げと足の位置（技のキーで動かす。胸・頭の前後 cx・hx、左右 cz・hz、右足・左足を前へ fz0・fz1、足幅 fx）
const BDK = ['cx', 'hx', 'cz', 'hz', 'fz0', 'fz1', 'fx'];
class Fighter {
  constructor(o) {
    Object.assign(this, { name: o.name, isPlayer: !!o.player, hp: 100, max: 100, alive: true, pos: V3(o.x, 0, o.z), vy: 0, yaw: o.yaw || 0, ground: true,
      state: 'idle', st: 0, stunDur: 0, kb: V3(0, 0, 0), vel: V3(0, 0, 0), slowT: 0, flatT: 0, slipT: 0, burnT: 0, burnTick: 0, inv: { potion: o.potion, bomb: o.bomb, rocket: o.rocket || 0 }, inv0: { potion: o.potion, bomb: o.bomb, rocket: o.rocket || 0 }, rw: 0,
      dodgeCd: 0, dodgeK: 1, iT: 0, combo: 0, comboT: 0, flash: 0, lft: 0, lfk: 0, phase: 0, didHit: false, dodgeDir: V3(0, 0, 1), place: 0, atkId: 0,
      // sta：スタミナ、gauge：技ゲージ。mv：いまの技、mvLv：技の強さ（ため・カウンター）、hitI：技の何回目の当たりまで出したか
      sta: STA.max, staT: 0, staFail: 0, gauge: GAUGE.start, gFail: 0, mv: 'a1', mvLv: 1, hitI: 0, buf: 0, sBuf: 0, spBuf: 0,
      blockT: 0, guardEnd: 0, shockT: 0, blindT: 0, gb: 0, dash: false, chargeFull: false, rushTo: null, bd: Object.fromEntries(BDK.map(k => [k, 0])), grow: 1, chD: 0, spA: null, spAim: null, spMk: null, spFired: false, spT: null, inMv: null, inAim: null,
      // 双剣：stepK ステップ中、mkT 見切りのあと反撃できる残り時間、mkSrc よけた相手、mkDone このステップで見切りを出したか、rushLv ダッシュ攻撃の強さ
      stepK: false, mkT: 0, mkSrc: null, mkDone: false, rushLv: 0,
      // 銃：ammo 残りの弾、aimF ねらっている相手（弾を向ける先）、slideDir ダッシュ撃ちですべる向き
      ammo: 0, aimF: null, slideDir: V3(0, 0, 1), slideT: 0,
      // サブ武器：weapons［メイン, サブ（なければ null）］、wi いま持っている方、ammoBy 武器ごとの残りの弾、swapT 持ち替え中、swBuf 持ち替えの押しおき、popAt ポンを始めた時刻
      ammoBy: {}, wi: 0, swapT: 0, swBuf: 0, popAt: -9,
      // ロケットランチャー（宝箱武器）：inv.rocket 残りの弾（0 なら持っていない）、rkBuf アイテム欄の4つ目のマスの押しおき（持ち替えはサブ武器と同じ）
      rkBuf: 0,
      // team：チーム戦のチーム（0 か 1。ほかのルールは null）、deaths：倒された数、spawnT：復活したあとの無敵、loseT：負けて悔しがる（表情）
      // lastBy / lastByT：最後に攻撃を当ててきた相手とその時刻（自分の爆弾などで倒れたときも、その相手の撃破にする）
      team: o.team != null ? o.team : null, deaths: 0, assists: 0, hits: [], spawnT: 0, loseT: 0, lastBy: null, lastByT: -9,
      dealt: 0, kills: 0, agg: o.agg || 1, skill: o.skill || .5, lv: o.lv === undefined ? 1 : o.lv, ai: { t: 0, target: null, strafe: 1, seen: -1, stuck: 0, last: V3(0, 0, 0), guardT: 0, chargeT: 0, blind: 0 } });
    // id：通信で使う名前。owned：この端末が動かしているか（false なら他の端末から届く情報で動く）
    this.id = o.id; this.owned = o.owned !== false; this.cpu = !!o.cpu; this.slot = o.slot; this.dummy = !!o.dummy;
    // home：ロビーや練習で戻ってくる定位置（ものさしの上なら、その高さに立つ）
    // o.y：立つ高さの目安（1人用で机の上などに出すとき。なければ床）
    this.pos.y = groundAt(o.x, o.z, o.y || 0); this.home = this.pos.clone(); this.homeYaw = this.yaw; this.lobIn = null;
    this.net = null; this.sentAt = -1e9; this.sentKey = ''; this.sentPos = ''; this.koShown = false; this.sndT = -9;
    // 表情とリアクション：sq は体の伸び縮み（ばね）、blinkT はまばたきまでの時間、exprT/exprF はロビーで見せる表情
    Object.assign(this, { sq: 0, sqv: 0, dsq: 0, blinkT: rnd(1, 4), joyT: 0, winT: 0, exprT: 0, exprF: '' });
    // 地形の動き（1人用の地形。TERR）：crawl ほふく中、clb よじ登り中、lad はしご中、sld 滑っている坂、sldV/sldDir 滑る速さと向き、sldT 坂を出てからも滑る残り、gc 立っている当たり
    Object.assign(this, { crawl: false, clb: null, lad: null, sld: null, sldV: 0, sldDir: V3(0, 0, 1), sldT: 0, gc: null, rid: null });
    // 乗って動く床（MOVER）：cv 床から受けついだ速さ（空中の間だけ足す）・cvT 最後に床に運ばれた時刻
    this.cv = V3(0, 0, 0); this.cvT = -1;
    // お腹で滑るモーション（SLD）：slOn 滑る姿勢を動かしている（武器をしまっている）、slK 起き上がりの残り、slN 坂の向き（自分の向きの座標）、sldNw 坂の向き（世界の座標）、slB 曲がる量
    Object.assign(this, { slOn: false, slK: 0, slN: V3(0, 1, 0), sldNw: V3(0, 1, 0), slB: 0, slM: 0, slMv: 0 });
    // よじ登りのモーション（CLB）：clOn よじ登る姿勢を動かしている（武器をしまっている）、clF 始めのヒレの形
    Object.assign(this, { clOn: false, clF: null });
    // はしごのモーション（LAD）：ldOn はしごの姿勢を動かしている（武器をしまっている）、ldS ヒレと足の様子・始めの形
    Object.assign(this, { ldOn: false, ldS: null });
    // head / body：頭と体の装備。hidden：スタジオ表示（そうび・ずかん）で隠しているか
    this.head = okHead(o.head); this.body = okBody(o.body); this.hidden = false;
    { const b = this.dummy ? 0 : GIM.bag(this.body); if (b) for (const v of [this.inv, this.inv0]) { v.potion += b; v.bomb += b; } }   // リュック：始めから1つずつ持っている
    this.p = buildPenguin({ head: this.head, body: this.body }); scene.add(this.p.root); this.setWeapon(o.weapon); this.sync();
    const sub = o.sub ? okWeapon(o.sub) : 'none';
    this.weapons = [this.weapon, sub !== 'none' && sub !== this.weapon ? sub : null];
    if (!this.isPlayer) {
      this.tag = document.createElement('div'); this.tag.className = 'tag';
      this.tag.innerHTML = '<span></span><div class="bar"><i></i></div>';
      this.tag.firstChild.textContent = this.name; labels.appendChild(this.tag);
    }
  }
  // 武器を持ちかえる。wt：武器の種類、el：属性
  // pop：試合中の持ち替え（ポンと出す。通信で届いた持ち替えも）。quiet なら見た目なしで替える
  setWeapon(k, quiet) {
    const p = this.p; k = okWeapon(k);
    const pop = !quiet && !!p.wpn && !isMenu() && k !== this.weapon && gs !== 'end';
    const same = k === this.weapon;
    if (this.weapon && !same) this.ammoBy[this.weapon] = this.ammo;   // 銃の弾は武器ごとにおぼえておく（同じ武器を持ち直したときは満タンにする）
    if (p.wpn) { p.wpn.parent.remove(p.wpn); disposeTree(p.wpn); }
    if (p.off) { p.lhand.remove(p.off); disposeTree(p.off); p.off = null; }
    this.weapon = k; this.wt = wType(k); this.el = wElem(k); this.Wd = wStats(k);
    p.wpn = buildWeapon(k); this.spOut = null; this.outA = 0; this.ammo = !same && k in this.ammoBy ? this.ammoBy[k] : WT[this.wt].mag || 0;
    if (this.wt === 'rocket' && this.owned && !isMenu()) this.ammo = this.inv.rocket;   // ロケランの弾は持ち物（inv.rocket）。ほかの端末の羽は撃った知らせ（rk）で数える
    // 左のヒレを元に戻す（双剣・銃のあと）。両手持ちの setTwo より先にする（あとにすると、両手持ちの左のヒレが開いたままになり、柄から 0.26 ずれる）
    p.lf.rotation.y = 0; p.lf.children[0].rotation.z = p.flips[1].spread * p.flips[1].s;
    setTwo(p, !!WT[this.wt].two);
    if (p.clip) { p.clip.parent.remove(p.clip); p.clip = null; }
    if (p.two) {
      // 両手持ち：大剣は柄の上に剣の根元、スナイパーは柄の原点に銃（にぎりの上）。スナイパーの弾の束は左手に持たせておく（リロードの間だけ見せる）
      // ロケットランチャーもスナイパーと同じく柄の原点（右手のにぎりの上）に置く
      const rk = !!p.wpn.userData.rocket, sn = !!p.wpn.userData.snipe || rk, AT = ARMS.two[this.wt]; p.wpn.position.set(0, 0, sn || AT ? 0 : G2.hold); p.grip.add(p.wpn); this.g2 = Object.assign({}, G2.idle, rk ? RK.idle : sn ? SN.idle : AT ? AT.idle : null); twoHands(p, this.g2);
      if (sn && !rk) { p.clip = p.wpn.userData.clip; p.clip.visible = false; p.clip.position.set(0, -.03, .02); p.clip.rotation.set(.3, 0, 0); p.lhand.add(p.clip); }
    }
    else { p.wpn.position.set(0, 0, p.wpn.userData.gun ? 0 : .05); p.wpn.rotation.z = p.handRoll; p.hand.add(p.wpn); }
    // 双剣：左手にもう1本（右手の鏡うつしに持つ。左のヒレの開きも右とそろえる）
    p.dual = !!p.wpn.userData.pair; p.glove = !!p.wpn.userData.glove;
    // グローブ：右手（wpn）と左手（off）のヒレの先にかぶせる。ヒレのねじれに合わせて腕のまわりに回す（GL_TW）。左のヒレの開きも右とそろえる
    if (!p.glove) for (const F of p.flips) flipExt(F, 1);
    if (p.glove) { p.wpn.position.set(0, 0, 0); p.wpn.rotation.set(0, -GL_TW, 0); p.off = p.wpn.userData.off; p.off.rotation.set(0, GL_TW, 0); glWrist(p.wpn, 0); glWrist(p.off, 0); p.lhand.add(p.off); p.lf.children[0].rotation.z = p.flips[0].spread; }
    else if (p.dual) { p.off = p.wpn.userData.off; p.off.position.set(0, 0, .05); p.off.rotation.z = -p.handRoll; p.lhand.add(p.off); p.lf.children[0].rotation.z = p.flips[0].spread; }
    // 盾：左のヒレの先が盾の裏（取っ手）に入るように持つ
    else if (p.wpn.userData.off) { p.off = p.wpn.userData.off; shieldPose(p); p.lhand.add(p.off); }
    else if (!p.two) { p.lf.rotation.z = 0; }
    for (const w of [p.wpn, p.off]) if (w) w.userData.s0 = w.scale.clone();
    if (pop) {
      this.popAt = clock; this.sqv += 1.8; sfx('equip', this, .8);
      const c = ELEM[this.el] ? ELEM[this.el].col : 0xfff2b0, h = this.pos.clone().add(V3(0, 1, 0)).addScaledVector(this.fwd(), .4);
      sparks(h, c, 12, 3.5); sparks(h, 0xffffff, 6, 2.5);
    }
  }
  // サブ武器に持ち替える（止まっている時だけ。update の idle から）
  doSwap() {
    this.swBuf = 0; this.buf = this.sBuf = this.spBuf = 0; this.dash = false;
    if (this.wt !== 'rocket') this.wi = 1 - this.wi;   // ロケランを持っているときは、いまの武器（メインかサブ）へもどるだけ
    this.swapT = SWAP.t; this.setWeapon(this.weapons[this.wi]);
    if (this.isPlayer) refreshSlots();
  }
  // ロケランに持ち替える／元の武器へもどす（アイテム欄の4つ目のマス。サブ武器と同じく、止まっている時だけ・0.3秒・ポン）。弾は残る
  doRocket() {
    this.rkBuf = this.swBuf = 0; this.buf = this.sBuf = this.spBuf = 0; this.dash = false;
    this.swapT = SWAP.t; this.setWeapon(this.wt === 'rocket' ? this.weapons[this.wi] : RKT_ID);
    if (this.isPlayer) refreshSlots();
  }
  // ロケランを撃ちきった：元の武器へもどり、ロケランは消える（練習では何度でも使える）
  rocketEmpty() {
    this.inv.rocket = mode === 'practice' && this.isPlayer ? WT.rocket.mag : 0; delete this.ammoBy[RKT_ID];
    const q = this.pos.clone().add(V3(0, 1.1, 0)).addScaledVector(this.fwd(), .2);
    puff(q, 0xd8d2c8, 6); sparks(q, 0xffd54a, 8, 3);
    this.swapT = SWAP.t; this.setWeapon(this.weapons[this.wi]);
    if (this.isPlayer) { toast('ロケットランチャーを撃ちきった'); refreshSlots(); }
  }
  // いったん、まっすぐ立っている状態にもどす（場所・向き・HP・スタミナ・技ゲージはそのまま）。技・ため・スコープ・はしご・滑るなどは取りやめる
  stand() {
    for (const o of hitList()) if (o.heldBy === this) o.heldT = 0;   // つかんでいた相手を放す
    for (let i = projs.length - 1; i >= 0; i--) if (projs[i].fist && projs[i].owner === this) { scene.remove(projs[i].g); projs.splice(i, 1); }   // 飛んでいるロケットパンチ（もどる手がなくなるため）
    Object.assign(this, { state: 'idle', st: 0, buf: 0, sBuf: 0, spBuf: 0, swapT: 0, swBuf: 0, rkBuf: 0, hs: 0, mkT: 0, slideT: 0, heldT: 0, dash: false, stepK: false, chargeFull: false, rushTo: null, held: null, blitzA: undefined, rpN: null,
      crawl: false, clb: null, lad: null, hng: null, sld: null, sldV: 0, sldT: 0, rid: null });
    FL.stop(this);   // 決めポーズ・くせ をやめる
    if (this.hgOn) this.hangEnd(true);
    if (this.slOn) this.slideEnd(true);
    if (this.clOn) this.climbEnd(true);
    if (this.ldOn) this.ladderEnd(true);
    this.restPose(true);
  }
  // れんしゅうのポーズで選んだ装備（save.eq と同じ形）に、その場で付けかえる。変わったら true。武器を変えたらメインを持ち、弾は満タン（ロケランは4つ目のマスに残る）
  refit(e) {
    const main = okWeapon(e.weapon), sb = okWeapon(e.sub), sub = sb !== 'none' && sb !== main ? sb : null, w = main !== this.weapons[0] || sub !== this.weapons[1];
    if (!w && okHead(e.head) === this.head && okBody(e.body) === this.body) return false;
    if (this.alive) this.stand();
    this.setGear(e.head, e.body);
    if (w) { this.weapons = [main, sub]; this.wi = 0; this.ammoBy = {}; this.setWeapon(main, true); this.ammoBy = {}; if (this.isPlayer) refreshSlots(); }
    if (this.alive) { this.popAt = clock; this.sqv += 1.8; sparks(this.pos.clone().add(V3(0, 1, 0)), 0xfff2b0, 14, 3.5); puff(this.pos, 0xffffff, 6); }
    sfx('equip', this, .8); return true;
  }
  // 頭と体の装備を付け替える
  setGear(head, body) {
    head = okHead(head); body = okBody(body);
    if (head === this.head && body === this.body) return;
    this.head = head; this.body = body; clearGear(this.p); buildGear(this.p, { head, body }); GIM.reset(this); this.lft = this.p.gear.reduce((m, r) => Math.max(m, r.lift || 0), 0); this.lfk = this.lft ? 1 : 0;
  }
  // 装備の動く所（布など）を1コマ進める。体の姿勢と場所が決まったあとに、frame から1回だけ呼ぶ（試合・勝利画面・そうび画面のどれでも同じ）
  gearTick(dt) {
    const p = this.p; if (!p.gear.length || this.hidden || (!this.alive && this.st > 3)) return;
    // floor：足もとの床の高さ（布が床に入らないように）。空中では、最後に立っていた高さか自分の足の、低い方
    this.gfl = this.ground || this.gfl === undefined ? this.pos.y : Math.min(this.gfl, this.pos.y);
    // 遠い羽は2コマに1回（形は体の座標で持つので、休んだコマも体といっしょに動く）
    if (camera.position.distanceToSquared(this.pos) > 196 && !this.gSkip) { this.gSkip = dt; return; }
    dt = Math.min(.1, dt + (this.gSkip || 0)); this.gSkip = 0;
    // v：横の速さ（場所の変わり方から。通信の相手でも同じ）・air：空中にいるか。どちらも急に変わらないようにならす
    const g0 = this.gp || (this.gp = this.pos.clone()), d = dt > 0 ? Math.hypot(this.pos.x - g0.x, this.pos.z - g0.z) / dt : 0, k = 1 - Math.exp(-10 * dt); g0.copy(this.pos);
    this.gv = (this.gv || 0) + ((d > 40 ? 0 : d) - (this.gv || 0)) * k; this.ga = (this.ga || 0) + ((this.ground || this.lad || this.clb || this.sld ? 0 : 1) - (this.ga || 0)) * k;
    { const L = p.gear.reduce((m, r) => Math.max(m, r.lift || 0), 0), on = L && !this.lad && !this.clb && !this.sld && !this.crawl ? 1 : 0; this.lfk = (this.lfk === undefined ? on : this.lfk) + (on - (this.lfk || 0)) * k; this.lft = L * this.lfk; }
    const S = { P: p, t: clock, floor: this.gfl, v: this.gv, air: this.ga, fly: this.fly || 0, lift: this.lfk }; GIM.vis(this, dt, S);   // fly：飛行・ホバリングの強さ（this.fly はテストが動かす。ジェットパックとおりがみは GIM.vis が入れる）
    for (const r of p.gear) if (r.tick) { r.tick(dt, S); if (r.arms) fitArms(p, r.arms); }
  }
  get W() { return this.Wd; }
  fwd() { return V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  faceTo(v, rate, dt) { const d = angDiff(this.yaw, Math.atan2(v.x, v.z)), m = rate * dt; this.yaw += Math.abs(d) <= m ? d : Math.sign(d) * m; }
  // 近くの相手のほうを向く（ロックしていないとき）。cone：寄せる角度（銃はせまい）。見つけた相手は aimF におぼえる（銃の弾を向ける先）
  autoAim(range, pref, cone = 1.9) {
    this.aimF = null;
    if (isMenu()) return null;   // ホームなどでは、まっすぐ技を出す
    const f = pref ? V3(pref.x, 0, pref.z).normalize() : this.fwd(); let best = null, bs = 1e9;
    for (const o of hitList()) {
      if (o === this || !o.alive || ally(o, this) || !aimOk(o)) continue;
      const d = o.pos.clone().sub(this.pos).setY(0), L = d.length(); if (L - xr(o) > range) continue;
      const ang = Math.acos(clamp(f.dot(d) / (L || 1), -1, 1)); if (ang > cone) continue;
      const s = L + ang * 2; if (s < bs) { bs = s; best = d; this.aimF = o; }
    }
    const dk = GIM.lure(this, this.aimF); if (dk) { this.aimF = dk; best = dk.pos.clone().sub(this.pos).setY(0); }   // 忍者の身代わり
    return best;
  }
  update(dt, inp) {
    const p = this.p;
    if (!this.alive) {
      FL.ko(this, dt); return;   // ふっとんで、のびて、ポンと消える（js/flair.js）
    }
    // ヒットストップ（hs）：当てた・受けた瞬間に、ほんの少しだけ止まる（時間を 0.08 倍にする。ボタンは受けつける）
    if (this.hs > 0) { const r = Math.min(this.hs, dt); this.hs -= dt; dt -= r * .92; }
    GIM.pre(this, dt, inp); this.st += dt * GIM.rate(this);   // GIM：装備の特殊能力（js/gimmick.js）
    for (const k of ['dodgeCd', 'iT', 'slowT', 'flatT', 'slipT', 'flash', 'staT', 'blockT', 'guardEnd', 'buf', 'sBuf', 'spBuf', 'shockT', 'blindT', 'staFail', 'gFail', 'mkT', 'slideT', 'spawnT', 'swapT', 'swBuf', 'rkBuf', 'sldT']) this[k] = Math.max(0, this[k] - dt);
    if ((this.comboT -= dt) <= 0) this.combo = 0;
    if (this.burnT > 0) { this.burnT -= dt; if ((this.burnTick -= dt) <= 0) { this.burnTick = .5; this.hurt(1.5, this.burner, true); if (!this.alive) return; } }
    // つかまれている（グローブのつかみ投げ）：つかんだ相手の前から頭の上へ持ち上げられて動けない。放されるか時間が切れると落ちる
    if (this.heldT > 0) {
      this.heldT -= dt; const H = this.heldBy;
      if (H && H.alive && this.heldT > 0) {
        const k = ease(clamp((this.heldT0 - this.heldT) / .3, 0, 1)), fw = H.fwd();
        this.pos.set(H.pos.x + fw.x * (1.05 - .6 * k), H.pos.y + .25 + 1.25 * k, H.pos.z + fw.z * (1.05 - .6 * k)); pushOut(this.pos, .3, this.pos.y);
        this.yaw = H.yaw + Math.PI; this.vel.set(0, 0, 0); this.kb.set(0, 0, 0); this.vy = 0; this.ground = false; this.state = 'stun'; this.st = 0;
        this.anim(dt, 0); this.sync(); return;
      }
      this.heldT = 0;
    }
    // スタミナ：使ってから少し待つと回復する（ガード中はゆっくり）。技ゲージ：時間でたまる（練習モードでは早くたまる）
    if (this.staT <= 0) this.sta = Math.min(this.staMax, this.sta + dt * STA.regen * (this.pw ? 1 + this.pw.staRegen : 1) * GIM.sta(this) * (this.state === 'guard' ? .35 : 1));   // pw：強さの倍率（1人用の自分だけ）
    if (STG.onKing(this)) this.addG(dt * GAUGE.crown);
    this.addG(dt * GAUGE.time * (mode !== 'practice' ? 1 : this.isPlayer ? 4 : PRAC.atk && this === PRAC.foe ? 3 : 1));   // 攻撃してくる練習相手も早め（炎のスキルなどを試しやすく）
    if (mode === 'practice' && PRAC.full && this.isPlayer) this.gauge = GAUGE.stock;
    if (isMenu()) { this.sta = this.staMax; this.gauge = GAUGE.stock; }   // ホームなどでは使い放題
    const sp = 6.4 * (this.slowT > 0 ? .55 : 1) * (this.flatT > 0 ? FLAT.slow : 1) * (WT[this.wt].spd || 1) * (this.pw ? 1 + this.pw.speed : 1) * GIM.spd(this), mv = inp.move, ml = Math.hypot(mv.x, mv.z);
    const tgt = inp.face && inp.face.alive ? inp.face : null, tgtDir = tgt ? tgt.pos.clone().sub(this.pos).setY(0) : null;
    const act = WT[this.wt].act;
    this.inMv = ml > .1 ? mv : null; this.inAim = tgtDir; this.faceF = tgt; this.manual = !!inp.stick;   // manual：人が動かしている（照準 js/aim.js）
   
    if (this.hng) { this.hangMove(dt, inp); this.anim(dt, 0); this.sync(); return; }   // つるされている：場所は動かす側（PenGame.carry）が決める
    if (this.clb || this.lad) { this.terrMove(dt, inp); this.anim(dt, 0); this.sync(); return; }   // よじ登り・はしご：技は出せない
    // 先に押された技は少しの間おぼえておき、いまの動きが終わったら出す
    if (inp.attack) this.buf = .3;
    if (inp.skill) this.sBuf = .3;
    if (inp.special) this.spBuf = .3;
    if (WT[this.wt].act === 'warp') { if (inp.step) this.wBuf = .25; else if (this.wBuf > 0 && (this.wBuf -= dt) > 0) inp = Object.assign({}, inp, { step: true }); }   // 杖のワープも、少しの間おぼえておく（続けて出しやすい）
    if (inp.swap && (this.weapons[1] || this.wt === 'rocket')) this.swBuf = SWAP.buf;
    if (inp.item === 'rocket') { inp.item = null; if (this.inv.rocket > 0 || this.wt === 'rocket') this.rkBuf = SWAP.buf; }   // ロケラン：アイテムではなく持ち替え
    if (this.spOut) { if (this.buf + this.sBuf + this.spBuf > 0) this.outA = this.buf > 0 ? 1 : this.sBuf > 0 ? 2 : 3; this.buf = this.sBuf = this.spBuf = 0; if (inp.charge || inp.step || inp.item === 'rocket' || inp.swap) inp = Object.assign({}, inp, { charge: false, step: false, swap: false, item: null }); }   // 槍を投げている間は、もどるまで技を出せない（押した技はおぼえておく）
    else if (this.outA) { this[['', 'buf', 'sBuf', 'spBuf'][this.outA]] = .3; this.outA = 0; }
    this.vel.set(0, 0, 0);
    if (this.state === 'idle' && (this.sld || this.sldT > 0)) {
      // お腹で滑る（すべり台の坂）：坂を下る向きにだんだん速くなる。スティックのよこで少し曲がる。ジャンプで飛び出せる。技は出せない
      this.buf = this.sBuf = this.spBuf = 0; this.dash = false;
      const c = this.sld;
      if (this.rideMove(dt, mv, c, inp)) { /* ガイドつきの滑り台（RIDE） */ }
      else if (c) {
        const up = c.tb > c.ta ? 1 : -1, rise = Math.abs(c.tb - c.ta);
        this.sldDir.set(-c.s * up, 0, -c.c * up);
        this.sldV = Math.min(TERR.slideMax, Math.max(this.sldV, TERR.slide0) + G * TERR.slideA * rise / Math.hypot(rise, 2 * c.hd) * dt);
        this.sldT = TERR.slideOut;
        const gr = (c.tb - c.ta) / (2 * c.hd); this.sldNw.set(-gr * c.s, 1, -gr * c.c).normalize();   // 坂の面の向き（モーションで体を坂にそわせる）
      } else { this.sldV *= Math.exp(-4 * dt); if (this.ground) this.sldNw.set(0, 1, 0); }   // 坂を出たら少しずつ止まる
      const D = this.sldDir, side = mv.x * D.z - mv.z * D.x;
      if (!this.rid) this.vel.set(D.x * this.sldV + D.z * side * TERR.slideSteer, 0, D.z * this.sldV - D.x * side * TERR.slideSteer);
      this.faceTo(D, 10, dt);
      if (inp.jump && this.ground) { this.vy = GIM.jumpV(this, 9.5); this.ground = false; this.sqv += 2.2; sfx('jump', this, .8); }
      if (this.sldT <= 0) this.sldV = 0;
    } else if (this.state === 'idle' && this.crawl) {
      // ほふく前進（低い隙間）：ゆっくり進むだけ。技・ジャンプ・回避は出せない（押した技は捨てる）
      this.buf = this.sBuf = this.spBuf = 0; this.dash = false;
      if (ml > .05) { const cs = sp * TERR.crawl; this.vel.set(mv.x * cs, 0, mv.z * cs); }
      if (ml > .1) this.faceTo(V3(mv.x, 0, mv.z), 10, dt);
    } else if (this.state === 'idle' && this.swapT > 0) {
      // 持ち替えの間：技は出せない（押した技はおぼえておき、持ち替えが終わったら出る）。ゆっくり歩ける
      if (ml > .05) this.vel.set(mv.x * sp * SWAP.walk, 0, mv.z * sp * SWAP.walk);
      const fd = tgtDir && tgtDir.lengthSq() > .01 ? tgtDir : (ml > .1 ? V3(mv.x, 0, mv.z) : null);
      if (fd) this.faceTo(fd, 10, dt);
    } else if (this.state === 'idle') {
      if (inp.item) this.useItem(inp.item, inp.face);
      const gun = act === 'reload', mag = WT[this.wt].mag;
      if (this.wt === 'rocket' && this.ammo <= 0 && !isMenu()) this.rocketEmpty();   // 撃ちきった（撃ったあとの動きが終わってから）
      else if (this.rkBuf > 0 && this.ground && (this.inv.rocket > 0 || this.wt === 'rocket')) this.doRocket();
      else if (this.swBuf > 0 && this.ground && (this.weapons[1] || this.wt === 'rocket')) this.doSwap();
      else if (inp.dodge && this.dodgeCd <= 0) this.doDodge(mv, ml);
      else if (act === 'step' && inp.step && this.dodgeCd <= 0) this.doStep(mv, ml, tgtDir);
      else if (gun && inp.step && this.ammo < mag) this.doReload();   // 銃：武器ボタンでリロード
      else if (act === 'sweep' && inp.step && this.ground) { this.buf = 0; if (this.useSta(this.mvD('sw').sta)) this.startMove('sw'); else if (this.isPlayer) sfx('deny', this, .5); }   // 槍：武器ボタンで はらい
      else if (act === 'bat' && inp.step && this.ground) { this.buf = 0; if (this.useSta(this.mvD('bt').sta)) this.startMove('bt'); else if (this.isPlayer) sfx('deny', this, .5); }   // ハンマー：武器ボタンで打ち返し
      else if (act === 'warp' && inp.step) this.doWarp(tgtDir);   // 杖：スキルボタンでワープ（入れかえは playerInput）
      else if (act === 'fling' && inp.step && this.ground) this.doFling();   // パチンコ：自分を玉にして飛ぶ
      else if (act === 'hook' && inp.step) { this.buf = 0; if (!this.useSta(this.mvD('hk').sta)) { if (this.isPlayer) sfx('deny', this, .5); } else { this.startMove('hk'); this.dash = false; } }   // ヨーヨー：ひっかける（空中でも）
      else if (act === 'grab' && inp.step && this.ground) { this.buf = 0; this.held = null; this.startMove('gr'); }   // グローブ：武器ボタンでつかみ投げ
      else if (this.spBuf > 0 && this.gauge >= GAUGE.special && !WT[this.wt].noSk) this.doSpecial(tgt);
      else if (this.sBuf > 0 && !WT[this.wt].noSk) this.doSkill();
      else if (this.orbT > 0 && !inp.charge) this.orbGo();   // 杖：ワープや回避のあと、もう押していなければ玉を飛ばす
      else if (this.buf > 0) this.doAttack(tgt);
      else if (gun && this.ammo <= 0 && !isMenu()) this.doReload();   // 弾が空になったら自動でリロード
      else if (inp.charge && (this.ground || this.orbT > 0) && !WT[this.wt].noSk) { this.state = 'charge'; this.st = 0; this.chargeFull = false; this.atkId++; sfx('charge', this, .7); if (WT[this.wt].scope) this.scopeStart(tgt); }
      else if (act === 'guard' && inp.guard) { this.state = 'guard'; this.st = 0; }
      else {
        // ダッシュ：回避を押したままにすると速く走る（スタミナを使う）
        // ダッシュをやめた直後の少しの間は slideT（銃：スティックを倒したまま攻撃でスライディング撃ち。スマホではダッシュと攻撃を同時に押せないため）
        const was = this.dash;
        this.dash = !!inp.dash && ml > .1 && this.sta > 0 && this.ground;
        if (was && !this.dash) this.slideT = SLIDE_WIN;
        if (this.dash && !isMenu()) { if (!(this === player && SOLO.staT > 0)) this.sta -= STA.dash * dt; this.staT = .35; if (Math.random() < .5 && !GIM.unseen(this) && !GIM.sink(this)) puff(this.pos, 0xe8d2ad, 1); }
        const v = sp * (this.dash ? 1.6 : 1);
        if (ml > .05) this.vel.set(mv.x * v, 0, mv.z * v);
        if (inp.jump && this.ground) { this.vy = GIM.jumpV(this, 9.5); this.ground = false; this.sqv += 2.2; puff(this.pos, 0xe8d2ad, 4); sfx('jump', this, .8); }
        const fd = tgtDir && tgtDir.lengthSq() > .01 ? tgtDir : (ml > .1 ? V3(mv.x, 0, mv.z) : null);
        if (fd) this.faceTo(fd, GIM.turn(this, 14), dt);
      }
    } else if (this.state === 'attack' && act === 'step' && inp.step && this.dodgeCd <= 0 && this.doStep(mv, ml, tgtDir)) {
      // 双剣：攻撃の途中からステップ
    } else if (this.state === 'attack') {
      const M = this.mvD(), t = this.st;
      if ((t < M.hits[0].t || M.walk || M.slide) && tgtDir) this.faceTo(tgtDir, 12, dt);
      // 銃：撃ちながら歩ける（walk）。ダッシュ撃ちは走っていた向きへすべる（slide）
      if (M.walk && ml > .05) this.vel.set(mv.x * sp * M.walk, 0, mv.z * sp * M.walk);
      if (M.slide && t >= M.slide[0] && t < M.slide[1]) { this.vel.copy(this.slideDir).multiplyScalar(M.slide[2] * (1 - (t - M.slide[0]) / (M.slide[1] - M.slide[0])) + 2); if (Math.random() < .7) puff(this.pos, 0xe8d2ad, 1); }
      const fk = this.mvLv === 2 && M.full ? Math.sqrt(M.full) : 1;
      if (M.float && t < M.float && this.vy < -.6) this.vy = -.6; if (M.drop && t >= M.drop[0] && !this.ground) this.vy = Math.min(this.vy, -M.drop[1]);   // drop：その秒から すばやく下りる（ヨーヨー）
      for (const [a, b, v] of M.go || []) if (t >= a && t < b) this.vel.copy(this.fwd()).multiplyScalar(v * fk * (M.keep && ARMS.YO.reach(this, M.keep + 1) < M.keep ? .3 : 1));   // keep：円盤の先の相手に近づきすぎない（ヨーヨー）
      if (this.yh) ARMS.YO.zip(this, dt);   // ヨーヨー：壁に引っかけて飛んでいく
      // land：着地したときに当たる（グローブのジャンプ攻撃。着地しなければ技の終わりに）
      swTick(this);
      while (this.hitI < M.hits.length && t >= M.hits[this.hitI].t && (!M.hits[this.hitI].land || this.ground || t >= M.dur - .05)) this.moveHit(M, M.hits[this.hitI++]);
      if (M.air && t > M.air && this.ground && t < M.dur - .18) this.st = M.dur - .18;   // 飛んで着地したら、すぐ立つ
      if (this.thru) this.thruHit(t);
      if (M.bolt) boltFx(this, M);
      if (M.next && this.buf > 0 && t >= M.open && (!M.gnd || this.ground) && (act !== 'reload' || this.ammo > 0 || isMenu())) { this.buf = 0; this.startMove(M.next); }
      else if (act === 'guard' && inp.guard && this.hitI >= M.hits.length && t >= M.dur * .75) { this.state = 'guard'; this.st = 0; }
      else if (t >= M.dur) { this.state = 'idle'; this.st = 0; }
    } else if (this.state === 'charge' && WT[this.wt].scope) {
      this.scopeUpdate(inp, dt, tgt);   // スナイパー：スコープをのぞいて、自分でねらう（動けない）
    } else if (this.state === 'charge') {
      // ため：押している間ためて、0.9秒でためきり（光って音が鳴る）。はなすと技が出る
      const kn = WT[this.wt].knead, cw = kn ? ARMS.ORB.walk : WT[this.wt].chW || .25;   // 杖：練りながら歩ける・跳べる・ワープできる・魔法陣も出せる
      if (ml > .05) this.vel.set(mv.x * sp * cw, 0, mv.z * sp * cw);
      if (kn && inp.jump && this.ground) { this.vy = GIM.jumpV(this, ARMS.ORB.jump); this.ground = false; this.sqv += 2; puff(this.pos, 0xe8d2ad, 4); sfx('jump', this, .8); }
      const fd = tgtDir && tgtDir.lengthSq() > .01 ? tgtDir : AIM.aimed(this) ? AIM.solve(this).dir : (ml > .1 ? V3(mv.x, 0, mv.z) : null);   // 遠い武器は、ためている間も照準の方を向く
      if (fd) this.faceTo(fd, 8, dt);
      if (!kn && this.st >= .9 && !this.chargeFull) { this.chargeFull = true; sfx('chargeFull', this); sparks(this.tipPos(), 0xffe27a, 12, 3); }
      if (inp.dodge && this.dodgeCd <= 0) this.doDodge(mv, ml);
      else if (act === 'step' && inp.step && this.dodgeCd <= 0) this.doStep(mv, ml, tgtDir);
      else if (kn && inp.step) this.doWarp(tgtDir);
      else if (kn && this.sBuf > 0 && this.gauge >= GAUGE.skill) this.doSkill();
      else if (!inp.charge) { if (kn) this.orbGo(); else this.startMove('cs', this.chargeFull ? 2 : 1); }
    } else if (this.state === 'guard') {
      // ガード：前からの攻撃を盾で止める（スタミナが減る）。ゆっくりしか歩けない。ガード中に攻撃でカウンター
      if (ml > .05) this.vel.set(mv.x * sp * .35, 0, mv.z * sp * .35);
      const fd = tgtDir && tgtDir.lengthSq() > .01 ? tgtDir : (ml > .1 ? V3(mv.x, 0, mv.z) : null);
      if (fd) this.faceTo(fd, 8, dt);
      if (inp.dodge && this.dodgeCd <= 0) this.doDodge(mv, ml);
      else if (this.buf > 0) { if (MOVES[this.wt].ctr) this.doCounter(); else { this.state = 'idle'; this.st = 0; this.doAttack(tgt); } }   // 盾はカウンター、大剣はふつうの攻撃
      else if (!inp.guard) { this.state = 'idle'; this.st = 0; this.guardEnd = .25; }
    } else if (this.state === 'rush') {
      // ロックオン中のダッシュ攻撃：相手の近くまで走って、着いたら攻撃
      const o = this.rushTo, M = this.mvD('ra');
      const d = o && o.alive ? o.pos.clone().sub(this.pos).setY(0) : null;
      const rv = WT[this.wt].rushFar ? 16 : 15;   // グローブは遠くから速く走りよる
      if (!d || this.st > (WT[this.wt].rushFar ? WT[this.wt].rushFar / rv + .1 : .7) || d.length() - xr(o) <= M.hits[0].r * .7 + .3) { this.inAim = d; this.startMove('ra', this.rushLv || 1); this.rushLv = 0; }
      else { this.faceTo(d, 20, dt); this.vel.copy(d.setLength(rv)); if (Math.random() < .6) puff(this.pos, 0xe8d2ad, 1); }
    } else if (this.state === 'skill') {
      // スキル：武器についている技（SKILLS）。属性の効果は確率で出る
      const K = this.SK;
      if (K.kind === 'fang' && this.st < K.t && tgtDir) this.faceTo(tgtDir, 14, dt);
      if (K.kind === 'fang' && this.st > K.t - .1 && this.st < K.t + .03) this.vel.copy(this.fwd()).multiplyScalar(6);   // はさみ牙：小さく踏みこむ
      if (K.kind === 'tackle' && this.st < .34) this.vel.copy(this.fwd()).multiplyScalar(14 * (1 - this.st / .42));   // 前へ突進して頭からぶつかる
      if ((K.kind === 'shot' || K.kind === 'spread') && this.st < K.t - .02 && tgtDir) this.faceTo(tgtDir, 12, dt);
      if (K.kind === 'spread' && this.st >= K.t && this.st < K.t + .2) this.vel.copy(this.fwd()).multiplyScalar(-7 * (1 - (this.st - K.t) / .2));   // 散弾の反動でうしろへ
      if (K.kind === 'rpunch' && this.st < K.t - .02 && tgtDir) this.faceTo(tgtDir, 14, dt);
      if (K.kind === 'rpunch' && K.t2 && this.st >= K.t2 && !this.didHit2) { this.didHit2 = true; if (this.owned) shoot(this, 'R'); }   // ロケットパンチの2発目（右）
      if (this.st >= K.t && !this.didHit) { this.didHit = true; if (K.kind === 'shot' || K.kind === 'rpunch' || ARMS.shoot[K.kind]) shoot(this); else if (K.kind === 'spread') fireSpread(this); else if (K.kind === 'trap') dropTrap(this); else { SPK.skillFx(this, K); this.swing(K.r, K.arc, K.dmg, K.kb, 'roll', 'skill'); } }
      if (K.kind === 'lance') {   // 槍投げ：投げたら歩ける。回避もできる。槍をつかんだら終わり
        if (this.st < K.t - .02 && tgtDir) this.faceTo(tgtDir, 14, dt);
        if (this.st > K.t + .2) { if (ml > .05) this.vel.set(mv.x * sp * .7, 0, mv.z * sp * .7); if (tgtDir || ml > .1) this.faceTo(tgtDir || V3(mv.x, 0, mv.z), 10, dt); if (inp.dodge && this.dodgeCd <= 0) this.doDodge(mv, ml); else if (!this.spOut) this.state = 'idle'; }
      }
      if (this.state === 'skill' && this.st >= K.dur) this.state = 'idle';
    } else if (this.state === 'special') {
      // 必殺技：かまえ → 床の印が相手を追う → 止まる → 発動（js/specials.js）。属性の効果は必ず出る
      if (SPK.own(this, dt, tgt, mv, ml, ml > .4 || inp.dodge || this.buf > 0)) { this.state = 'idle'; if (inp.dodge && this.dodgeCd <= 0) this.doDodge(mv, ml); }
    } else if (this.state === 'dodge' && this.stepK) {
      // ステップ（双剣）：短く速く動く。相手のほうを向いたまま。少し動いたら攻撃で止めて、すぐ攻撃できる
      this.vel.copy(this.dodgeDir).multiplyScalar((STEP.v * (1 - this.st / STEP.dur) + 3) * this.dodgeK);
      if (tgtDir) this.faceTo(tgtDir, 14, dt);
      if (Math.random() < .5) puff(this.pos, 0xe8d2ad, 1);
      if (this.buf > 0 && this.st >= .08) { this.stepK = false; this.state = 'idle'; this.st = 0; this.doAttack(tgt); }
      else if (this.st >= STEP.dur) { this.stepK = false; this.state = 'idle'; this.st = 0; }
    } else if (this.state === 'dodge') {
      this.vel.copy(this.dodgeDir).multiplyScalar((17 * (1 - this.st / .3) + 3) * this.dodgeK);
      if (Math.random() < .5) puff(this.pos, 0xe8d2ad, 1);
      if (this.st >= .3) { this.state = 'idle'; this.st = 0; this.slideT = SLIDE_WIN; }   // 回避のあとも少しの間スライディング撃ちが出せる
    } else if (this.state === 'reload') {
      // リロード（銃）：ゆっくり歩ける。回避で取りやめ（弾はそのまま）。終わると弾が満タン
      if (ml > .05) this.vel.set(mv.x * sp * .7, 0, mv.z * sp * .7);
      const fd = tgtDir && tgtDir.lengthSq() > .01 ? tgtDir : (ml > .1 ? V3(mv.x, 0, mv.z) : null);
      if (fd) this.faceTo(fd, 10, dt);
      if (inp.dodge && this.dodgeCd <= 0) this.doDodge(mv, ml);
      else if (this.st >= WT[this.wt].rl) { this.ammo = WT[this.wt].mag; this.state = 'idle'; this.st = 0; }   // 音と光は弾倉を押しこんだときに出す（anim）
    } else if (this.state === 'stun') {
      if (this.st >= this.stunDur) { this.state = 'idle'; this.st = 0; }
    }
    if (this.state !== 'idle') { this.dash = false; this.rid = null; }
    if (this.thru && this.state !== 'attack') this.thru = null;   // つらぬく技の途中でひるんだ：体の押し合いをもどす
    GIM.move(this, dt, inp, ml);
    this.vel.add(this.kb); this.kb.multiplyScalar(Math.exp(-7 * dt));
    const px0 = this.pos.x, pz0 = this.pos.z; this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    if (!this.ground) { this.pos.x += this.cv.x * dt; this.pos.z += this.cv.z * dt; }   // 動く床から跳んだ・落ちた：床の速さを空中でも引きつぐ
    pushOut(this.pos, .5, this.pos.y); if (pushC && this.state === 'attack' && this.mv === 'fl' && this.st > .22) ARMS.flingWall(this, pushNx, pushNz);
    // 試合の舞台の柵：どの高さでも外へは出られない（柵は 1.8m で、ふつうのジャンプでも越えられた。2026-12-26）。元から外にいる羽（表彰など）は動かさない
    if (mode !== 'solo') { if (STG.at.bound) STG.at.bound(this.pos, .5); else { const e = A - .5; if (Math.abs(px0) <= A) this.pos.x = clamp(this.pos.x, -e, e); if (Math.abs(pz0) <= A) this.pos.z = clamp(this.pos.z, -e, e); } }
    const wall = pushC, wnx = pushNx, wnz = pushNz;   // ぶつかった壁（よじ登れる縁を見る）
    const g = groundAt(this.pos.x, this.pos.z, this.pos.y), gc = gHit, gc0 = this.gc;
    {
      this.vy -= G * dt; GIM.fall(this); this.pos.y += this.vy * dt;
      if (this.pos.y <= g) {
        if (!this.ground && this.vy < -4) this.sqv -= Math.min(3.2, -this.vy * .28); this.pos.y = g; this.vy = 0; this.ground = true;
        if (gc && gc.bounce) { this.vy = gc.bounce; this.ground = false; if (gc.bounce >= BNC.minV) this.flipT = 0; this.sqv -= 2.5; puff(this.pos, 0xe8d2ad, 3); sfx('jump', this, .7); }   // 跳ね台：乗るとはね上がる
      }
      // 坂を下りるときは足もとについていく（坂の上・坂から出た所だけ。今の舞台の段差は今までどおり落ちる）
      else if (this.ground && this.vy <= 0 && this.pos.y - g < .45 && ((gc && (gc.k === 1 || gc.k === 3)) || (gc0 && (gc0.k === 1 || gc0.k === 3)))) { this.pos.y = g; this.vy = 0; }
      else this.ground = false;
    }
    this.gc = this.ground ? gc : null; this.sld = this.gc && this.gc.slide ? this.gc : null;
    if (this.ground && clock - this.cvT > MOVER.stale) this.cv.set(0, 0, 0);   // 動かない床に下りたら、受けついだ速さは消える
    // 頭の上：足もとから天井までが立っている高さより低ければ、ほふく。天井に頭が当たったら止める
    const cl = ceilAt(this.pos.x, this.pos.z, this.pos.y);
    this.crawl = cl - g < BODY_H;
    const hh = this.crawl ? CRAWL_H : BODY_H;
    if (this.pos.y + hh > cl) { this.pos.y = Math.max(g, cl - hh); if (this.vy > 0) this.vy = 0; }
    if (this.state === 'idle' && !this.swapT && !this.crawl && ml > .3) this.terrStart(mv, ml, wall, wnx, wnz);
    const spd = Math.hypot(this.vel.x, this.vel.z);
    if ((this.state === 'idle' || this.state === 'guard' || this.state === 'charge' || this.state === 'reload' || (this.state === 'attack' && this.mvD().walk)) && spd > .5 && this.ground && !GIM.skating(this)) this.phase += dt * (this.dash ? 17 : 13);
    else this.calm(dt);
    this.anim(dt, spd); this.sync();
  }
  // 止まったとき：歩きのゆれ（phase。歩いた分だけ増えつづける）を、いちばん近い「まっすぐ立った形」へもどす。
  // そのまま 0 へ減らすと、長く歩いたあとほど sin が何十回も行き来して、ふるえながら止まって見えた（2026-12-24 作者）。sin の値は変えずに -90°〜90° へ直してから減らす
  calm(dt) { const n = Math.round(this.phase / Math.PI), r = this.phase - n * Math.PI; this.phase = (n % 2 ? -r : r) * Math.exp(-10 * dt); }
  // 地形の動きを始める（1人用の地形。ボタンは使わず、ふれると自動で出る）：はしごの前でそちらへ進む → はしご、よじ登れる縁へ押す → よじ登り
  terrStart(mv, ml, wall, wnx, wnz) {
    for (const c of ladders) {
      toLocal(c, this.pos.x, this.pos.z);
      // 上の床から：はしごの上の縁（うしろの箱の前の面）へ向けて歩くと、ふり返って はしごへ下りる（ジャンプ・回避で出ると今までどおり飛び降りる）
      if (this.ground && Math.abs(LX) <= c.hw && LZ >= c.hd - .05 && LZ <= c.hd + TERR.downIn && Math.abs(this.pos.y - c.h) < .15 && -(mv.x * c.s + mv.z * c.c) / ml >= .6) { this.climbDown(c); return; }
      if (Math.abs(LX) > c.hw + .2 || LZ < -c.hd - TERR.ladFar || LZ > c.hd || this.pos.y < c.ba - .3 || this.pos.y > c.h - TERR.ladTop) continue;
      if ((mv.x * c.s + mv.z * c.c) / ml < .6) continue;
      const lx = clamp(LX, -Math.max(0, c.hw - .3), Math.max(0, c.hw - .3)), lz = -c.hd - .45, x0 = this.pos.x, z0 = this.pos.z;
      this.pos.x = c.cx + lx * c.c + lz * c.s; this.pos.z = c.cz - lx * c.s + lz * c.c; this.yaw = c.yaw;
      this.lad = { c, ox: x0 - this.pos.x, oz: z0 - this.pos.z }; this.vy = 0; this.sldT = 0; return;   // ox, oz：寄る前の所（モーションで はしごへ寄せる）
    }
    if (!wall || !wall.ledge || -(mv.x * wnx + mv.z * wnz) / ml < .6) return;
    toLocal(wall, this.pos.x, this.pos.z); const top = topAt(wall, LZ), up = top - this.pos.y;
    if (up <= .4 || up > TERR.reach) return;
    this.yaw = Math.atan2(-wnx, -wnz); this.climbTo(this.pos.x - wnx * TERR.over, top, this.pos.z - wnz * TERR.over, .5);
  }
  // よじ登りを始める：x, y, z 乗る所・e 縁までの前への長さ（モーションで使う。縁は押し出しの半径 0.5 の先）・fy 縁の方の向き
  // ガイドつきの滑り台（col.slider の guide。2026-12-31 作者「体が端っこに行きやすくて楽しくない。真ん中に固定して滑るとか」）：
  // 向きは いつも道の向き（まっすぐの板の向きではない）。何もしないと まん中へもどり、スティックのよこで端まで寄れる。速さは坂の急さで決まる。
  // ジャンプの間と、切れ目（gaps）を飛びこえる間も、道の上を進む（落ちない）。this.rid：{ S 滑り台, d 道の距離, u まん中からのずれ, fly 切れ目の終わり, hop 空中の秒 }
  rideMove(dt, mv, c, inp) {
    let r = this.rid; const S = c ? c.sl : r && r.S;
    if (!S || !S.guide || (this.ground && !c && !(r && r.d < 1.5))) { this.rid = null; return false; }
    if (!r || r.S !== S) { toLocal(c, this.pos.x, this.pos.z); r = this.rid = { S, d: clamp(c.sd0 + LZ, 0, S.path.len), u: 0, fly: 0, hop: 0, boost: 0 }; }
    // いまの道の距離：前の距離の近くで、いちばん近い所
    let q = S.path.at(r.d); { const dx = this.pos.x - q.x, dz = this.pos.z - q.z; r.d = clamp(r.d + dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw), 0, S.path.len); q = S.path.at(r.d); }
    if (r.d >= S.path.len - .9 || (!this.ground && !r.fly && this.pos.y < q.y - 3)) { this.rid = null; if (c) return false; this.sldV = Math.min(this.sldV, 12); return false; }
    const sx = Math.sin(q.yaw), cz = Math.cos(q.yaw), a = S.path.at(r.d + 1.5), slope = -(a.y - S.path.at(r.d - 1.5).y) / 3;
    if (r.boost > 0) r.boost -= dt;
    const want = clamp(RIDE.flat + RIDE.steep * slope, RIDE.min, RIDE.max) + (r.boost > 0 ? RIDE.boost : 0);
    if (!r.fly) this.sldV += (want - this.sldV) * (1 - Math.exp(-(want > this.sldV ? RIDE.up : RIDE.down) * dt));
    r.u = (this.pos.x - q.x) * cz - (this.pos.z - q.z) * sx; const hw = Math.max(0, S.w / 2 - .55), side = clamp(mv.x * cz - mv.z * sx, -1, 1), vs = clamp((side * hw - r.u) * RIDE.pull, -RIDE.side, RIDE.side);
    // 曲がり角でおくれないよう、少し先の向きへ
    // 内がわを滑っているときは道のりが短い（外がわは長い）ので、その分 先まで進めて、見た目の速さを同じにする
    const e1 = S.path.at(r.d + .7), sx1 = Math.sin(e1.yaw), cz1 = Math.cos(e1.yaw), real = Math.hypot(e1.x + cz1 * r.u - q.x - cz * r.u, e1.z - sx1 * r.u - q.z + sx * r.u) / .7;
    const g = S.path.at(r.d + this.sldV * dt / clamp(real, .45, 1.6)), gx = g.x + Math.cos(g.yaw) * r.u - q.x - cz * r.u, gz = g.z - Math.sin(g.yaw) * r.u - q.z + sx * r.u;
    this.vel.set(gx / dt + cz * vs, 0, gz / dt - sx * vs); this.sldDir.set(sx, 0, cz); this.sldT = TERR.slideOut; this.sldNw.set(slope * sx, 1, slope * cz).normalize(); r.side = side;
    // 切れ目：ふちに来たら、向こうの少し先に下りる高さで とび出す
    const G0 = !r.fly && S.gaps.find(k => r.d >= k[0] - .5 && r.d < k[1]);
    if (G0 && this.ground) { const e = S.path.at(G0[1] + RIDE.over), T = Math.max(.3, (G0[1] + RIDE.over - r.d) / this.sldV); r.fly = G0[1]; this.vy = clamp((e.y - this.pos.y) / T + G * T / 2, 2, 15); this.ground = false; this.sqv += 2.6; sfx('jump', this, .9); if (S.onFly) S.onFly(this); }
    else if (r.fly && r.d > r.fly && (this.ground || c)) r.fly = 0;
    return true;
  }
  climbTo(x, y, z, e) { this.clb = { t: 0, x0: this.pos.x, y0: this.pos.y, z0: this.pos.z, x1: x, y1: y, z1: z, e, k0: 0, fy: this.yaw }; this.vy = 0; this.sldT = 0; this.sld = null; this.sqv += 1.2; sfx('jump', this, .5); }
  // 上の床から はしごへ下りる（よじ登りの逆）：ぴょんと ふり返って（TERR.turn）から、はしごを登りきった所（x0, y0, z0）から今の所（x1, y1, z1）へのよじ登りを逆にたどる。終わると はしごにつかまる
  climbDown(c) {
    const lz = -c.hd - .45; toLocal(c, this.pos.x, this.pos.z); const lx = clamp(LX, -Math.max(0, c.hw - .3), Math.max(0, c.hw - .3));
    this.clb = { t: 0, rev: true, lad: c, yaw0: this.yaw, fy: c.yaw, x0: c.cx + lx * c.c + lz * c.s, y0: c.h - TERR.ladTop, z0: c.cz - lx * c.s + lz * c.c,
      x1: this.pos.x, y1: c.h, z1: this.pos.z, e: .45 + 2 * c.hd, ld: 2 * c.hd, k0: 1 };
    this.vy = 0; this.sldT = 0; this.sld = null; this.sqv -= 1.2; sfx('jump', this, .5);
  }
  // よじ登り・はしごの間の動き（モーションは climbAnim・ladderAnim）。clbK：よじ登りの今の割合（上から下りるときは 1 → 0）
  terrMove(dt, inp) {
    this.vel.set(0, 0, 0); this.kb.set(0, 0, 0); this.vy = 0; this.ground = false; this.dash = false; this.buf = this.sBuf = this.spBuf = 0; this.calm(dt);
    const C = this.clb;
    if (C) {
      // よじ登り：ヒレを縁へのばしてから（CLB.a）、縁の高さまで上がり（CLB.b）、上へ乗る（モーションは climbAnim）。上から下りるときは、ふり返ってから逆にたどる
      C.t += dt;
      if (C.rev) this.yaw = C.t < TERR.turn ? C.yaw0 + angDiff(C.yaw0, C.fy) * ease(C.t / TERR.turn) : C.fy;
      const k = clbK(C), a = ease(clamp((k - CLB.a) / (CLB.b - CLB.a), 0, 1)), b = ease(clamp((k - CLB.b) / (1 - CLB.b), 0, 1));
      this.pos.set(C.x0 + (C.x1 - C.x0) * b, C.y0 + (C.y1 - C.y0) * a, C.z0 + (C.z1 - C.z0) * b);
      if (C.rev && k <= 0 && C.t > TERR.turn) { this.clb = null; this.lad = { c: C.lad, ox: 0, oz: 0 }; }
      else if (!C.rev && k >= 1) { this.clb = null; this.pos.y = groundAt(this.pos.x, this.pos.z, C.y1); this.ground = true; }
      return;
    }
    // はしご：はしごへ向けてスティックを倒すと登る、反対で下りる。上まで来たら上の床へ乗る。ジャンプ・回避で手をはなす
    const c = this.lad.c, mv = inp.move, push = mv.x * c.s + mv.z * c.c;
    this.yaw = c.yaw;
    if (inp.jump || inp.dodge) { this.lad = null; if (inp.jump) this.vy = 6; this.kb.set(-c.s * 5, 0, -c.c * 5); return; }
    if (Math.abs(push) > .3) this.pos.y += Math.sign(push) * TERR.ladder * dt;
    if (this.pos.y >= c.h - TERR.ladTop) { this.lad = null; this.climbTo(this.pos.x + c.s * (TERR.over + .45 + 2 * c.hd), c.h, this.pos.z + c.c * (TERR.over + .45 + 2 * c.hd), .45 + 2 * c.hd); this.clb.ld = 2 * c.hd; return; }   // ld：縁の手前の はしごの奥行き（体は はしごの面に合わせる）
    const g = groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.pos.y <= g) { this.pos.y = g; this.lad = null; this.ground = true; }
  }
  // つるされている間：スティックとジャンプを hng に入れるだけ（どう動くかは、動かす側〔PenGame.carry〕が決める）。技・回避は出せない
  hangMove(dt, inp) {
    const H = this.hng, mv = inp.move; H.t += dt; H.mx = mv.x; H.mz = mv.z; if (inp.jump) H.jump = true;
    this.vel.set(0, 0, 0); this.kb.set(0, 0, 0); this.cv.set(0, 0, 0); this.vy = 0; this.ground = false; this.gc = null; this.dash = false; this.crawl = false; this.state = 'idle'; this.st = 0;
    this.buf = this.sBuf = this.spBuf = this.swBuf = this.rkBuf = 0; this.calm(dt);
  }
  // いまの技のデータ（mv を渡すとその技）
  mvD(mv) { return moveOf(this.wt, mv || this.mv); }
  // いまの武器のスキルと必殺技
  get SK() { return this.Wd.sk; }
  get SP() { return this.Wd.sp; }
  // 技ゲージをためる（ストック3つまで。試合の外ではためない）
  addG(v) { if (!isMenu()) this.gauge = Math.min(GAUGE.stock, this.gauge + v * (this.pw ? 1 + this.pw.gauge : 1) * GIM.gauge(this)); }
  get staMax() { return STA.max * GIM.smax(this) + (this.pw ? this.pw.sta : 0); }   // スタミナの最大（頭の装備・強さの倍率で変わる）
  get stocks() { return Math.floor(this.gauge + 1e-6); }
  useSta(n) { if (isMenu() || (this === player && SOLO.staT > 0)) return true; if (this.sta < n) { this.staFail = .4; return false; } this.sta -= n; this.staT = STA.delay; return true; }
  // 技を始める。lv：1 ふつう、2 ためきり、3 ジャストカウンター（ガードした直後のカウンター）
  startMove(mv, lv) {
    this.snap(); this.state = 'attack'; this.st = 0; this.mv = mv; this.mvLv = lv || 1; this.hitI = 0; this.atkId++; this.sqv += 1.2; this.thru = null;
    const W = WT[this.wt], M = this.mvD(), h0 = M.hits[0];
    if (M.jump && this.ground) { this.vy = M.jump; this.ground = false; this.sqv += 1.5; }   // 跳びながら撃つ（スナイパーのダッシュ攻撃）
    if (M.float && !this.ground) this.vy = Math.max(this.vy, 3.4);   // 杖のジャンプ攻撃：ふわっと浮く
    if (M.fall && !this.ground) this.vy = Math.min(this.vy, -M.fall);   // 真下へ落ちる（グローブのジャンプ攻撃）
    if (h0.snipe) { this.tell(); return; }   // スコープ撃ち：自分で合わせたねらい（aimY・aimP）のまま。ロックの相手へは向けない
    // 銃の弾：ロック中はその相手、していなければ前のせまい角度の中の相手へ向ける
    // スナイパーのダッシュ撃ち（jump）：ロックしていなくても、いちばん近い相手へふり向いて撃ち、その相手から離れる向きへ跳ぶ（どの向きでも）
    const aq = AIM.aimed(this) && !M.jump && (h0.shot || h0.rkt || h0.orb || h0.mb) ? AIM.solve(this) : null; this.aimQ = !!aq;   // ロックしていない遠い武器：照準の印の所へ（js/aim.js）
    const a = this.inAim ? (this.aimF = this.faceF, this.inAim) : aq ? (this.aimF = aq.T, V3(Math.sin(aq.yaw), 0, Math.cos(aq.yaw))) : M.jump ? this.autoAim(W.aim, null, Math.PI) : W.ranged && (h0.shot || h0.rkt || h0.orb || h0.mb) ? this.autoAim(W.aim, this.inMv, W.cone) : this.autoAim(h0.hook ? ARMS.YO.HK.len + .6 : h0.yo ? ARMS.YO.SPOT[this.mvLv === 2 ? 1 : 0] + 1 : h0.r + 1.6, this.inMv);
    if (a && a.lengthSq() > 1e-4) this.yaw = Math.atan2(a.x, a.z);
    this.tell();
  }
  // 予備動作の光（相手の攻撃を見てからガード・回避しやすく）：自分以外が攻撃を始めたら、武器の先がキラッと光り、体が一瞬明るくなる
  tell() {
    if (this.isPlayer || isMenu() || this.hidden) return;
    this.teleT = .2; const tp = this.tipPos();
    fxBill(IMP.star, tp, 0xffffff, .22, 1.1, false); fxBill(IMP.ring, tp, 0xff4a2a, .24, .8, true);   // 白い星と、赤い輪（「来るぞ」の合図。明るい床でも見える）
  }
  doAttack(tgt) {
    this.buf = 0;
    if (this.wt === 'rocket') { this.rocketAttack(); return; }
    if (WT[this.wt].ranged) { this.gunAttack(tgt); return; }
    // 見切りのあとの攻撃：よけた相手へ走りよって斬り抜ける（スタミナを使わない。威力1.5倍）
    if (this.mkT > 0) {
      this.mkT = 0; const o = this.mkSrc; this.mkSrc = null;
      if (o && o.alive && Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < STEP.far) {
        dmgText(this, '反撃！', '#9ff0ff'); sfx('dash', this, .7);
        this.state = 'rush'; this.st = 0; this.rushTo = o; this.rushLv = 3; this.atkId++; this.sqv += 1; return;
      }
      this.startMove('a1', 3); return;
    }
    if (this.guardEnd > 0 && MOVES[this.wt] && MOVES[this.wt].ctr) { this.doCounter(); return; }   // ガードをはなしてすぐの攻撃もカウンター（スマホの片手操作用）
    if (!this.ground && MOVES[this.wt] && MOVES[this.wt].ja) { this.startMove('ja'); return; }
    if (this.wt === 'spear' && !isMenu() && this.autoAim(ARMS.SPR.push, this.inMv)) { this.startMove('mel'); return; }   // 槍：近すぎる相手は柄で押し返す
    // 打ち返せる玉（敵の bat）が前から来ているときは、ロックした相手へ走らず、玉へ向けてふる（ロックしていないときと同じように打ち返せる）
    const bt = tgt && !isMenu() && batNear(this, tgt); if (bt) { this.inAim = bt.pos.clone().sub(this.pos).setY(0); this.faceF = bt; this.startMove('a1'); return; }
    // ロックオン中で相手が少し遠いときは、ダッシュで近づいて攻撃（スタミナを使う）
    if (tgt && !isMenu()) {
      const L = Math.hypot(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z) - xr(tgt);
      const near = this.mvD('a1').hits[0].r + 1.2, far = WT[this.wt].rushFar || STA.rushFar;
      if (L > near && L < far) {
        // スタミナは距離で決まる（近いと少なく、遠いと多く）。足りなければその場で攻撃して、棒を赤く光らせる
        if (!this.useSta(rushCost(L, near, far))) { this.startMove('a1'); return; }
        this.state = 'rush'; this.st = 0; this.rushTo = tgt; this.atkId++; this.sqv += 1; sfx('dash', this, .7); return;
      }
    }
    this.startMove('a1');
  }
  // 銃の攻撃：近い相手は銃でなぐる。弾がなければリロード。空中ではななめ下へ2発、走っている（ダッシュ）ときはすべりながら2発、ふだんは3連射の1発目
  gunAttack(tgt) {
    const W = WT[this.wt], tg = tgt && tgt.alive ? tgt : null, menu = isMenu();
    const nd = tg ? Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z) - xr(tg) : 1e9;
    if (W.near && this.ground && !menu && (nd < W.near || (!tg && this.autoAim(W.near, this.inMv)))) { this.startMove('mel'); return; }   // スナイパーはなぐらない（near なし）
    if (W.mag && this.ammo <= 0 && !menu) { this.doReload(); return; }
    if (!this.ground) { this.startMove('ja'); return; }
    // スライディング撃ち：ダッシュ中か、ダッシュ・回避のすぐあと（SLIDE_WIN 秒）にスティックを倒したまま攻撃
    if ((this.dash || (this.slideT > 0 && this.inMv)) && !menu && this.useSta(STA.rush[0])) {
      const m = this.inMv; this.slideT = 0; this.slideDir.copy(m ? V3(m.x, 0, m.z).normalize() : this.fwd()); this.startMove('ra'); sfx(W.scope ? 'jump' : 'dash', this, .6); return;
    }
    this.startMove('a1');
  }
  // ロケットランチャー：押すたびに1発（空中では ななめ下へ）。ダッシュ中もふつうの1発。弾がなければ何もしない（動きが終わると元の武器へもどる）
  rocketAttack() {
    if (this.ammo <= 0 && !isMenu()) { sfx('empty', this); return; }
    this.startMove(this.ground ? 'a1' : 'ja');
  }
  // リロード（銃の武器ボタン。弾が空になったときは自動）
  doReload() {
    if (this.ammo >= (WT[this.wt].mag || 0)) return;
    this.snap(); this.state = 'reload'; this.st = 0; this.atkId++; this.buf = 0; sfx('reload', this);
  }
  doCounter() {
    this.buf = 0; const just = this.blockT > 0;
    this.startMove('ctr', just ? 3 : 1);
    if (just) { dmgText(this, 'カウンター！', '#ffd54a'); sfx('counter', this); }
  }
  doDodge(mv, ml) {
    if (!this.useSta(STA.dodge)) { if (this.isPlayer) sfx('deny', this, .5); return; }
    this.state = 'dodge'; this.st = 0; this.iT = .3; this.dodgeCd = .45; this.stepK = false; sfx('dodge', this); GIM.dodge(this);
    if (ml > .1) this.dodgeDir.set(mv.x / ml, 0, mv.z / ml); else this.dodgeDir.copy(this.fwd()).negate();
    this.dodgeK = GIM.dodgeK(this); this.iT *= GIM.dodgeInv(this);   // 体の装備：回避の長さ・無敵の時間
    puff(this.pos, 0xe8d2ad, 8);
  }
  // ステップ（双剣の武器ボタン）：押した向きへ短く動く（押していなければうしろへ）。出したら true
  doStep(mv, ml, tgtDir) {
    if (!this.useSta(STEP.sta)) { if (this.isPlayer) sfx('deny', this, .5); return false; }
    this.snap(); this.state = 'dodge'; this.stepK = true; this.mkDone = false; this.st = 0; this.iT = STEP.win; this.dodgeCd = STEP.cd; this.atkId++; sfx('step', this); GIM.dodge(this);
    if (ml > .1) this.dodgeDir.set(mv.x / ml, 0, mv.z / ml);
    else if (tgtDir && tgtDir.lengthSq() > .01) this.dodgeDir.copy(tgtDir).normalize().negate();
    else this.dodgeDir.copy(this.fwd()).negate();
    this.dodgeK = GIM.dodgeK(this); this.iT *= GIM.dodgeInv(this);
    puff(this.pos, 0xe8d2ad, 5); return true;
  }
  // 自分を飛ばす（パチンコの武器ボタン）：スティックの向き（なければ前）へ、丸まって飛ぶ
  doFling() {
    this.buf = 0; if (!this.useSta(this.mvD('fl').sta)) { if (this.isPlayer) sfx('deny', this, .5); return false; }
    const m = this.inMv; this.startMove('fl'); if (m && Math.hypot(m.x, m.z) > .1) this.yaw = Math.atan2(m.x, m.z); this.dash = false; return true;
  }
  // 杖のボタンをはなした：練った玉を飛ばす。まだ玉になっていなければ火花
  orbGo() { const l = ARMS.orbLv(this); this.buf = 0; if (!l) this.orbT = 0; this.startMove(!this.ground ? 'ja' : l ? 'cs' : 'a1'); }
  // ワープ（杖のスキルボタン）：消えて、スティックの向き（なければ相手と反対）へ少しはなれて出る。消えている間は無敵。練った玉は持ったまま
  doWarp(tgtDir) {
    this.buf = this.wBuf = 0; if (!this.useSta(this.mvD('wp').sta)) { if (this.isPlayer) sfx('deny', this, .5); return false; }
    const m = this.inMv; this.wpD = m && Math.hypot(m.x, m.z) > .1 ? V3(m.x, 0, m.z).normalize() : tgtDir && tgtDir.lengthSq() > .01 ? V3(-tgtDir.x, 0, -tgtDir.z).normalize() : null; const y = this.yaw; this.startMove('wp'); this.yaw = y; this.iT = Math.max(this.iT, .24); this.dash = false; return true;
  }
  // 見切り：ステップの無敵の間に攻撃を受けた。よけたことを見せて、少しの間（STEP.mk）攻撃すると反撃になる
  mikiri(src) {
    this.mkDone = true; this.mkT = STEP.mk; this.mkSrc = src && src !== this ? src : null; this.iT = Math.max(this.iT, .4);
    this.addG(GAUGE.block); mikiriFx(this);
    if (online && this.owned) netEvent({ k: 'mk', f: this.id });
  }
  doSkill() {
    this.sBuf = 0;
    if (this.gauge < GAUGE.skill && !isMenu()) { this.gFail = .5; if (this.isPlayer) sfx('deny', this, .5); return; }
    if (!isMenu()) this.gauge -= GAUGE.skill;
    this.state = 'skill'; this.st = 0; this.didHit = false; this.didHit2 = false; this.atkId++; sfx(this.SK.snd, this); elSnd(this, .7);
    const aq = AIM.aimed(this) ? AIM.solve(this) : null; this.aimQ = !!aq; if (aq) this.aimF = aq.T;
    const a = this.inAim || (aq ? aq.dir : this.autoAim(12, this.inMv)); if (a) this.yaw = Math.atan2(a.x, a.z);
    GIM.skill(this);
  }
  // 必殺技：ストックが3つのとき、スキルを長押し。ストックを3つ使う（かまえを止められたら2つもどる）
  doSpecial(tgt) {
    this.spBuf = this.sBuf = 0; if (!isMenu()) this.gauge = Math.max(0, this.gauge - GAUGE.special);
    const a = this.inAim || (this.autoAim(this.SP.len + 3, this.inMv) ? this.aimF.pos.clone().sub(this.pos).setY(0) : null); if (a && a.lengthSq() > .01) this.yaw = Math.atan2(a.x, a.z);
    this.snap(); this.state = 'special'; this.st = 0; this.atkId++; SPK.start(this, tgt || (a ? this.aimF : null)); GIM.skill(this);
  }
  // 技の当たり。属性の効果はふつうの攻撃では出さない
  moveHit(M, h) {
    if (h.grab) { this.grabHit(h); return; }
    if (h.thr) { this.throwHit(h); return; }
    if (h.snipe) { this.snipeShot(M, h); return; }
    if (h.rkt) { this.fireRocket(h); return; }
    if (h.warp) { ARMS.warp(this, true); this.kb.set(0, 0, 0); return; }   // 杖：ワープ
    if (h.orb && (ARMS.fireOrb(this) || !h.shot)) return;                              // 杖：練った玉を飛ばす
    if (h.mb) { ARMS.shootMarble(this, h); return; }                      // パチンコ：ビー玉
    if (h.fling) { ARMS.fling(this); return; }                            // パチンコ：自分を飛ばす
    if (h.hook) { ARMS.YO.hook(this); return; }                           // ヨーヨー：ひっかける
    if (h.yo) { ARMS.YO.hit(this, M, h); return; }                        // ヨーヨー：円盤のある所に当たる
    if (h.shot) { this.fire(M, h); return; }
    const k = this.mvLv === 2 && M.full ? M.full : 1, just = this.mvLv === 3 ? 1.5 : 1;
    const bonus = this.el === 'none' && this.wt !== 'none' ? 1.1 : 1;   // 「なし」属性は少し強い
    // グローブ：ひるむ時間（stg）・ガードを崩す（gbk・brk）・打ち上げ（up）を当たりにつける。ためきりは届く距離ものびる（fullR）
    let x; const W = WT[this.wt]; x = W.stg ? { stg: h.stg || W.stg, gbk: h.gbk || W.gbk } : null;
    if (x && h.brk) x.brk = 1; if (x && h.up) x.up = h.up; if (h.flat) x = Object.assign(x || {}, { flat: 1 });   // flat：ぺちゃんこ（ハンマー）
    const lk = linkOf(this.wt, M, h); if (lk) x = Object.assign(x || {}, { lk: 1, stg: Math.max(x && x.stg || 0, lk) }); else if (h.stg) x = Object.assign(x || {}, { stg: h.stg });   // 連続攻撃のつながり（LINK）   
    const r = h.r * (this.mvLv === 2 && M.fullR ? M.fullR : 1);
    const n = this.swing(r, h.arc, h.dmg * k * just * bonus, h.kb * (1 + (k - 1) * .8) * (just > 1 ? 1.3 : 1), null, h.shield ? 'bash' : h.fx || M.anim, h.cw, x, h.thru ? (this.thru = { h, r, x, end: h.t + h.thru, set: new Set(), dmg: h.dmg * k * just * bonus, kb: h.kb * (1 + (k - 1) * .8) }).set : null);
    if (n) this.addG(GAUGE.hit * n * (W.gk || 1));
    if (h.land) { slamFx(this, h.r); if (player && player.pos.distanceTo(this.pos) < 10) shake(.18); }   // ジャンプ攻撃のたたきつけ
    if (M.fullR && this.mvLv === 2 && !this.hidden) { const q = this.pos.clone().add(V3(0, .95, 0)).addScaledVector(this.fwd(), r * .6); fxBill(IMP.ring, q, 0xfff2b0, .25, 1.6, true); sparks(q, 0xffe27a, 10, 5); }   // ためきり：拳から衝撃
    if (M.quake && this.mvLv === 2) this.quake(M.quake);   // ためきり：地面に衝撃波
  }
  // つらぬく技（当たりの thru）：進んでいる間、通り道の相手に1回ずつ当たる
  thruHit(t) {
    const T = this.thru; if (t >= T.end || this.state !== 'attack') { this.thru = null; return; }
    const n = this.swing(T.r, T.h.arc, T.dmg, T.kb, null, false, T.h.cw, T.x, T.set); if (n) this.addG(GAUGE.hit * n * (WT[this.wt].gk || 1));
  }
  // つかむ（グローブのつかみ投げ）：前のいちばん近い相手を1羽つかむ（ガードしていても入る。よけている相手はつかめない）
  grabHit(h) {
    const f = this.fwd(), M = this.mvD(), th = M.hits.find(q => q.thr); let best = null, bl = h.r + .45;
    for (const o of hitList()) {
      if (o === this || !o.alive || ally(o, this) || o.heldT > 0 || (o.foe && !o.grab)) continue;   // 重い敵はつかめない（Foe の grab）
      const d = o.pos.clone().sub(this.pos), dy = dyOf(o, this.pos.y); d.y = 0; const L = d.length() - xr(o);
      if (L > bl || dy > 1.2 || (L > .3 && Math.acos(clamp(f.dot(d) / d.length(), -1, 1)) * 180 / Math.PI > h.arc / 2)) continue;
      bl = L; best = o;
    }
    this.held = null;
    if (best && applyHit(best, h.dmg, this, V3(0, 0, 0), null, 1, false, { ub: 1, hold: 1, ht: (th ? th.t - h.t : .5) + .15 })) {
      this.held = best; sfx('bash', this); sparks(best.pos.clone().add(V3(0, .9, 0)), 0xffffff, 8, 3);
    } else swSnd(this, 0, .6);   // 空ぶり
  }
  // 投げる：つかんだ相手を前へ投げる（ガードしていても入る。大きくふっとんでダウン）
  throwHit(h) {
    const o = this.held; this.held = null;
    if (!o || !o.alive) return;
    const bonus = this.el === 'none' ? 1.1 : 1, kv = this.fwd().multiplyScalar(h.kb);
    if (applyHit(o, h.dmg * bonus, this, kv, null, 1, false, { ub: 1, rel: 1, up: h.up })) { this.addG(GAUGE.hit * 2); slamFx(this, 1.4); if (player && player.pos.distanceTo(this.pos) < 10) shake(.2); }
  }
  // 銃の弾を撃つ（moveHit から）。弾を使う（ホームなどでは減らない）。ねらう相手（aimF）がいれば体の真ん中へ、いなければ前（down で下へ）
  fire(M, h) {
    if (!isMenu() && WT[this.wt].mag) { if (this.ammo <= 0) { sfx('empty', this); return; } this.ammo = Math.max(0, this.ammo - (M.am || 1)); }
    const o = this.tipPos(), V = AIM.shot(this, o), f = this.fwd(), T = this.aimF && this.aimF.alive ? this.aimF : null;
    let d = null;
    if (T) { d = T.pos.clone().setY(midOf(T, .85)).sub(o); if (d.length() - xr(T) > h.r + 3 || d.clone().setY(0).normalize().dot(f) < .6) d = null; }
    if (!d) d = V || V3(f.x, h.down ? -h.down : 0, f.z);
    d.normalize(); if (!h.down && !V) d.y = clamp(d.y, -.35, .35);
    // スコープなしの弾（スナイパー）：ねらいが左右・上下にばらける
    if (h.spr) { const a = rnd(-1, 1) * h.spr, b = rnd(-1, 1) * h.spr * .6, yw = Math.atan2(d.x, d.z) + a, hz = Math.hypot(d.x, d.z), pt = Math.atan2(d.y, hz) + b; d.set(Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)); }
    if (h.kick) { this.vy = Math.max(this.vy, h.kick); this.ground = false; }   // 空中で撃った反動で、少し上へはねる
    const bonus = this.el === 'none' ? 1.1 : 1;
    const b = { dmg: h.dmg * bonus * (this.mvLv === 3 ? 1.5 : 1), kb: h.kb, cw: h.cw, nf: h.nf, lv: this.mvLv };
    spawnBullet(this, h.shot, o, d.normalize(), b);
    if (online && this.owned) netEvent({ k: 'bul', f: this.id, t: h.shot, lv: this.mvLv, p: [o.x, o.y, o.z].map(r2), v: [d.x, d.y, d.z].map(r2) });
  }
  // ロケットを撃つ（moveHit から）。弾を1つ使う。ねらう相手（aimF）がいれば体へ、いなければ前（空中は down で ななめ下へ）
  fireRocket(h) {
    if (!isMenu()) { if (this.ammo <= 0) { sfx('empty', this); return; } this.ammo--; this.inv.rocket = this.ammo; if (this.isPlayer) refreshSlots(); }
    const o = this.tipPos(), V = AIM.shot(this, o), f = this.fwd(), T = this.aimF && this.aimF.alive ? this.aimF : null;
    let d = null;
    if (T) { d = T.pos.clone().setY(midOf(T, .7)).sub(o); if (d.clone().setY(0).normalize().dot(f) < .6) d = null; }
    if (!d) d = V || V3(f.x, h.down ? -h.down : 0, f.z);
    d.normalize(); if (!h.down && !V) d.y = clamp(d.y, -.3, .3);
    if (h.kick) { this.vy = Math.max(this.vy, h.kick); this.ground = false; }   // 空中で撃った反動で、少し上へはねる
    spawnRocket(this, o, d.normalize());
    if (online && this.owned) netEvent({ k: 'rk', f: this.id, n: this.ammo, p: [o.x, o.y, o.z].map(r2), v: [d.x, d.y, d.z].map(r2) });
  }
  // ---------- スナイパー：スコープ ----------
  // のぞきはじめ：ねらいは今向いている向き（ロック中はその相手のほう。ロックの相手は追わない）。上下はロックの相手の体の高さ（いなければ水平）
  scopeStart(tgt) {
    let sq = null; if (!tgt && AIM.aimed(this)) { sq = AIM.solve(this); this.yaw = sq.yaw; tgt = sq.T; }   // ロックしていない時は、照準の印の所からのぞく
    this.aimY = this.yaw; this.aimP = sq && !tgt ? clamp(Math.asin(sq.dir.y), SCOPE.pmin, SCOPE.pmax) : 0; this.chargeK = 0; this.swT = rnd(0, 20);
    if (tgt) { const d = tgt.pos.clone().setY(midOf(tgt, .8)).sub(this.eyePos()); this.aimP = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), SCOPE.pmin, SCOPE.pmax); }
    // CPU：ねらいのずれ（うでが悪いほど大きい）。のぞいている間にだんだん小さくする
    if (!this.isPlayer) { const e = .02 + (1 - this.skill) * .09; this.ai.aimE = [e * (Math.random() < .5 ? -1 : 1) * rnd(.6, 1), e * rnd(-.5, .5)]; }
  }
  // のぞいている間：動けない。プレイヤーはスティック（PCは WASD）と画面のなぞりでねらう。CPUは相手へだんだん寄せる。はなすとスコープ撃ち
  scopeUpdate(inp, dt, tgt) {
    if (!isFinite(this.aimY)) this.scopeStart(tgt);   // のぞきはじめを通らずに来たとき（ねらいの向きが まだない）
    const W = WT[this.wt], k = clamp(this.st / W.chargeT, 0, 1);
    this.swT = (this.swT || 0) + dt;
    if (this.isPlayer) {
      const fk = scopeFov(k) / SCOPE.fov[0], st = inp.stick || { x: 0, y: 0 }, sl = Math.min(1, Math.hypot(st.x, st.y));
      const on = !!this.scopeRay(this.eyePos(), this.scopeDir(true), 40).hit, v = SCOPE.spd * fk * Math.pow(sl, SCOPE.stick) / (sl || 1) * (on ? SCOPE.sticky : 1);
      this.aimY -= st.x * v * dt; this.aimP += st.y * v * dt;
      if (inp.drag) { const dk = SCOPE.drag * fk * (on ? SCOPE.sticky : 1); this.aimY -= inp.drag[0] * dk; this.aimP -= inp.drag[1] * dk; }
    } else if (tgt) {
      const d = tgt.pos.clone().add(V3(0, .8, 0)).sub(this.eyePos()), e = this.ai.aimE || [0, 0], f = 1 - .75 * k, r = 1.6 * dt;
      this.aimY += clamp(angDiff(this.aimY, Math.atan2(d.x, d.z) + e[0] * f), -r, r);
      this.aimP += clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)) + e[1] * f - this.aimP, -r, r);
    }
    this.aimP = clamp(this.aimP, SCOPE.pmin, SCOPE.pmax); this.yaw = this.aimY;
    if (k >= 1 && !this.chargeFull) { this.chargeFull = true; sfx('chargeFull', this); }
    const mv = inp.move, ml = Math.hypot(mv.x, mv.z);
    if (inp.dodge && this.dodgeCd <= 0) this.doDodge(mv, ml);
    else if (inp.step && this.ammo < W.mag) this.doReload();   // 武器ボタン：やめてリロード
    else if (!inp.charge) { this.chargeK = k; this.startMove('cs', k >= 1 ? 2 : 1); }
  }
  // ねらいの向き（aimY 左右・aimP 上下。+ で上）。sway：のぞいている間のぶれ（のぞきはじめは大きく、長くのぞくほど小さい）を足す
  scopeDir(sway) {
    let y = this.aimY, q = this.aimP || 0;
    if (sway) { const w = this.swayAt(); y += w[0]; q += w[1]; }
    return V3(Math.sin(y) * Math.cos(q), Math.sin(q), Math.cos(y) * Math.cos(q));
  }
  swayAt() {
    const k = this.state === 'charge' ? clamp(this.st / WT[this.wt].chargeT, 0, 1) : this.chargeK || 0, A = SCOPE.sway[0] + (SCOPE.sway[1] - SCOPE.sway[0]) * k, t = this.swT || 0;
    return [A * (Math.sin(t * 1.13) + .45 * Math.sin(t * 2.37 + 1.1)) / 1.45, A * .75 * (Math.sin(t * 1.71 + .6) + .4 * Math.sin(t * 3.1)) / 1.4];
  }
  // スコープの目の位置（ねらいの線のはじまり。プレイヤーのカメラもここに置く）
  eyePos() { return this.pos.clone().add(V3(0, SCOPE.eye, 0)).addScaledVector(V3(Math.sin(this.aimY), 0, Math.cos(this.aimY)), SCOPE.fwd); }
  // スコープの線の上で、最初に当たる相手（とその距離）。pierce：壁も相手もつらぬく（必殺技。当たった相手を全部返す）
  scopeRay(o, d, max, pierce, r = SCOPE.r) {
    const L = pierce ? max : segHit(o, d, max), hz = d.x * d.x + d.z * d.z, out = [];
    let best = null, bt = L;
    for (const t of hitList()) {
      if (t === this || !t.alive || ally(t, this)) continue;
      const rx = t.pos.x - o.x, rz = t.pos.z - o.z, u = hz > 1e-6 ? (rx * d.x + rz * d.z) / hz : 0;   // いちばん近づく所（横から見た距離）
      if (u < 0 || u > L) continue;
      if (Math.hypot(rx - d.x * u, rz - d.z * u) > r + xr(t)) continue;
      const y = o.y + d.y * u; if (y < t.pos.y - .05 || y > topOf(t)) continue;
      if (pierce) out.push([t, u]); else if (u < bt) { bt = u; best = t; }
    }
    return { L: pierce ? L : bt, hit: best, all: out };
  }
  // スコープ撃ち（ため攻撃）：のぞいた長さ（chargeK）で威力が上がる。弾は飛ばずに、ねらった線の上の最初の相手に当たる（撃った人の画面で当たっていれば当たり）
  snipeShot(M, h) {
    if (!isMenu()) { if (this.ammo <= 0) { sfx('empty', this); return; } this.ammo = Math.max(0, this.ammo - 1); }
    const k = this.chargeK || 0, o = this.eyePos(), d = this.scopeDir(true), R = this.scopeRay(o, d, h.r);
    const bonus = this.el === 'none' ? 1.1 : 1, dmg = (h.dmg + (h.dmgF - h.dmg) * k) * bonus, kb = h.kb + (h.kbF - h.kb) * k;
    if (R.hit) applyHit(R.hit, Math.round(dmg * 10) / 10, this, V3(d.x, 0, d.z).setLength(kb), null, 1);
    const end = o.clone().addScaledVector(d, R.L);
    tracerFx(this, this.tipPos(), end, k);
    if (this === player) shake(.12 + k * .1);
    if (online && this.owned) { const tp = this.tipPos(); netEvent({ k: 'snp', f: this.id, p: [tp.x, tp.y, tp.z].map(r2), e: [end.x, end.y, end.z].map(r2), w: r2(k) }); }
  }
  // 衝撃波：剣を落とした所（前に1.6）から地面を走る輪。剣が届いた相手（swing の touched）と、跳んでいる相手には当たらない
  quake(Q) {
    const fw = this.fwd(), c = this.pos.clone().add(V3(fw.x * 1.6, 0, fw.z * 1.6)); let n = 0;
    quakeFx(this, Q.r);
    for (const o of hitList()) {
      if (o === this || !o.alive || ally(o, this) || (this.touched || []).includes(o) || o.pos.y - this.pos.y > .5) continue;
      const d = o.pos.clone().sub(c); d.y = 0; if (d.length() > Q.r + .45 + xr(o)) continue;
      if (applyHit(o, Q.dmg, this, (d.lengthSq() > 1e-4 ? d : fw.clone()).setLength(Q.kb), null)) n++;
    }
    if (n) this.addG(GAUGE.hit * n);
  }
  tipPos() { const t = this.p.wpn && this.p.wpn.userData.tip; return t ? t.getWorldPosition(V3(0, 0, 0)) : this.pos.clone().add(V3(0, 1, 0)); }
  heal(v) { if (v <= 0 || !this.alive) return; this.hp = Math.min(this.max, this.hp + v); dmgText(this, '+' + Math.max(1, Math.round(v)), '#c8a8ff'); }
  // em：属性の効果の出し方（null 出さない、'roll' 確率で出す、'always' 必ず出す）。fx：見た目（false で出さない）。当たった数を返す
  // cw：相手の「連続で受けた数」に足す量（MOVES の説明）
  // x：当たりの追加（グローブ。hurt の x）
  swing(range, arc, dmg, kb, em, fx, cw, x, thru) {
    const f = this.fwd(), M0 = this.state === 'attack' ? this.mvD() : null; let n = 0; this.touched = [];   // touched：届いた相手（ガードされても入る）
    for (const o of hitList()) {
      if (o === this || !o.alive || ally(o, this)) continue;
      const d = o.pos.clone().sub(this.pos), dy = dyOf(o, this.pos.y); d.y = 0; const L = d.length();
      if (L > range + .45 + xr(o) || dy > (M0 && M0.dy || 1.4)) continue;
      if (arc < 360 && L > .3 && (Math.acos(clamp(f.dot(d) / L, -1, 1)) - (o.foe ? Math.atan(xr(o) / L) : 0)) * 180 / Math.PI > arc / 2) continue;   // 大きい敵は体のはしが入れば当たる
      if (thru && thru.has(o)) continue;   // つらぬく技：1羽に1回だけ
      const e = rollElem(this.el, em), rk = ARMS.reach(this, L - xr(o)); this.touched.push(o); if (thru) thru.add(o);
      const kv = (L > .01 ? d.normalize() : f.clone()).multiplyScalar(e === 'blast' ? Math.max(kb * 2, 12) : kb * (rk < 1 ? .7 : 1));
      if (applyHit(o, dmg * rk, this, kv, e, cw, false, x)) { n++; if (rk > 1) ARMS.tipHit(this, o); if (e === 'drain') this.heal(dmg * rk * .5); }
    }
    if (fx !== false) slashFx(this, range, arc, fx);
    return n;
  }
  // 攻撃が前（盾のある側）から来たか。kbv：ふっとばしの向き（攻撃した側→自分）
  facing(kbv, src) {   // 引きよせる技（pull）は、ふっとばす向きが逆なので、撃った相手の場所で見る（kbv に null を渡す）
    let x, z;
    if (kbv && kbv.x * kbv.x + kbv.z * kbv.z > 1e-4) { x = -kbv.x; z = -kbv.z; }
    else if (src && src !== this) { x = src.pos.x - this.pos.x; z = src.pos.z - this.pos.z; }
    else return false;
    return (Math.sin(this.yaw) * x + Math.cos(this.yaw) * z) / (Math.hypot(x, z) || 1) > .34;   // 前の約140°
  }
  // ガードで受けた（WT の grd）。take：受けるダメージの割合（盾は0でダメージなし。大剣は減らすだけ）。
  // スタミナが減り（受けたダメージ×sta、少なくとも min）、なくなるとガードがくずれる（しばらく動けない）。ガード中はひるまない
  // x.gbk：減るスタミナの倍率（グローブはガードを早く崩す）、x.brk：一撃でガードを崩す（グローブのため攻撃）
  block(dmg, src, kbv, x) {
    const G = WT[this.wt].grd || WT.sword.grd, took = dmg * G.take;
    this.sta -= Math.max(G.min, dmg * G.sta) * (x && x.gbk || 1); this.staT = STA.delay; this.blockT = .6;
    if (x && x.brk) this.sta = 0;
    this.addG(GAUGE.block);
    if (kbv) this.kb.add(V3(kbv.x, 0, kbv.z).multiplyScalar(G.kb));
    this.sqv -= 1.2; blockFx(this, took);
    if (took > 0) { this.hp = Math.max(0, this.hp - took); this.flash = .08; if (src && src !== this) src.dealt += took; }
    if (this.hp <= 0) { this.die(src); return; }
    if (this.sta <= 0) {
      this.sta = 0; this.staT = 1.2; this.state = 'stun'; this.st = 0; this.stunDur = 1.1; this.blockT = 0;
      sfx('guardBreak', this); dmgText(this, 'ガードブレイク', '#ffb0a0'); if (this.isPlayer) shake(.15);
    }
  }
  // 光の効果：ロックオンが外れて、少しの間ロックできない
  blind() {
    this.blindT = 2;
    if (this.isPlayer && lockT) { setLock(null); toast('まぶしい！ロックオンが外れた'); }
    if (this.cpu) { this.ai.target = null; this.ai.t = 1.2; this.ai.blind = 1.2; }
  }
  // nf：ひるまない当たり（銃のふつうの弾・ビーム）。ダメージと少しのふっとばしだけ（連続で受けた数には入る）
  // x：グローブの当たりの追加（なければ null）。stg ひるむ秒、gbk・brk ガードを崩す（block）、up 上へ打ち上げる速さ、ub ガードしていても入る（つかみ投げ）、
  // hold つかまれる（ht 秒。つかんだ相手の前に持ち上げられる）、rel 投げられる（つかみを放す）、pull 引きよせ（kbv の量だけ引かれる。ダウンしない）、nod 連続で受けた数に入れない（百裂パンチ）
  hurt(dmg, src, silent, kbv, effect, cw, nf, x) {
    if (!this.alive || isMenu()) return false;   // 試合の外ではダメージなし
    // 復活してすぐの無敵・味方の攻撃（チーム戦）・時間切れのあと（撃破数のルールは点数を決めたあとで変えない）はダメージなし
    if (this.spawnT > 0 || ally(this, src) || (!online && mode === 'cpu' && gs !== 'play')) return false;
    if (!silent && SPK.firing(this)) { if (src && !(this.nhT > clock - .5)) { this.nhT = clock; dmgText(this, '無敵', '#ffe9a0'); sfx('guard', this, .6); } return false; }   // 必殺技を放っている間は、終わるまで無敵
    const raw = dmg, chg = SPK.charging(this); if (chg) dmg *= SPK.SOFT;   // かまえの間は半分
    dmg *= GIM.guard(this);   // 頭の装備：受けるダメージ（やけど・ガードで受ける分も）
    if (this.pw) dmg *= 1 - this.pw.guard;   // 強さの倍率：受けるダメージを減らす（やけど・ガードで受ける分も）
    if (!silent && this.iT > 0) { if (this.state === 'dodge') { if (this.stepK && !this.mkDone) this.mikiri(src); GIM.evade(this, src); } return false; }   // ステップでよけた：見切り。忍者の胴着：回避でもステップでも身代わり
    if (!silent && this.state === 'guard' && this.facing(x && x.pull ? null : kbv, src) && !(x && x.ub)) { this.block(dmg, src, x && x.pull ? null : kbv, x); return false; }
    if (effect === 'burn' && GIM.noBurn(this)) effect = null;   // レスキュー：やけどしない
    const tk = GIM.take(this, dmg, src, silent, kbv, effect, x); dmg = tk.dmg; kbv = tk.kbv;   // 装備の特殊能力（tk.arm：ふんばってひるまない・ダウンしない）
    this.hp = Math.max(0, this.hp - dmg); this.flash = .12;
    if (!silent) this.clb = this.lad = null; if (!silent || this.hp <= 0) this.hng = null;   // よじ登り・はしご・つるされている途中で当たると落ちる
    if (src && src !== this) { src.dealt += dmg; this.lastBy = src; this.lastByT = clock; this.hits.push([src, clock, dmg]); if (this.hits.length > 40) this.hits.shift(); }   // hits：アシストを決めるための、受けた攻撃の記録
    dmgText(this, tk.box ? 'ガード' : dmg, tk.box ? '#ffcf8a' : silent ? '#ffae5c' : (this.isPlayer ? '#ff8f80' : '#ffffff'));   // tk.box：ダンボール甲冑の箱が ぜんぶ受けた
    if (silent) sfx('burn', this, .7);
    else { hitSnd(this, effect, src, dmg, kbv ? Math.hypot(kbv.x, kbv.z) : 0); if (this.isPlayer) sfx('ouch', this); }
    if (!silent) {
      // 手ごたえ（FEEL）：衝撃・かけら・体のゆれと、ヒットストップ。近くで当てた側も一緒に止まる
      const hs = hitFx(this, this.pos.clone().add(V3(0, .95, 0)), .6, src, dmg, kbv, effect, nf); this.hs = Math.max(this.hs || 0, hs);
      if (src && src !== this && src.alive && src.pos.distanceTo(this.pos) < 4.5) src.hs = Math.max(src.hs || 0, hs);
      if (effect === 'burn') { this.burnT = 3; this.burnTick = .5; this.burner = src; }
      if (effect === 'slow') this.slowT = 2.5;
      if (effect === 'blind') this.blind();
      this.addG(GAUGE.hurt);
      const M = this.state === 'attack' ? this.mvD() : null;
      // 必殺技：かまえの間は、ひるまない・ふっとばない・しびれない・つかまれない。合わせて SPK.HOLD 受けたら中止（1発では止まらない）。発動してからは無敵（上で返る）
      const lk = !!(x && x.lk); if (lk && kbv && kbv.length() > LINK.kb) kbv = kbv.clone().setLength(LINK.kb);
      let hold = SPK.charging(this); if (hold && SPK.hurt(this, raw)) { hold = false; this.combo = 3; this.state = 'stun'; this.st = 0; this.stunDur = .7; }
      const fire = hold, big = !fire && !tk.arm && !lk && !(x && (x.pull || x.hold)) && kbv && kbv.length() > 7;
      const armor = tk.arm || hold || (M && M.armor && this.st >= M.armor[0] && this.st < M.armor[1]) || (this.state === 'charge' && WT[this.wt].chArmor);   // グローブはためている間もひるまない
      if (x && x.rel) this.heldT = 0;   // 投げられた：つかみを放す（このあと大きくふっとぶ）
      // 3回続けて受けるか、大きくふっとばされるとダウン（少しの間無敵）。双剣など当たる数が多い技は cw で少しずつ数える
      if (!(x && (x.nod || x.hold))) { this.combo += cw || 1; this.comboT = 1.2; }
      if (hold) this.combo = 0;
      const kt = WT[this.wt].kbTake || 1;   // kt：ふっとびやすさ（双剣は大きい）
      if (x && x.hold && src && src !== this && !fire) {
        // つかまれた：つかんだ相手の前に持ち上げられて動けない（update の heldT）
        this.heldBy = src; this.heldT = this.heldT0 = clamp(x.ht || .6, .1, 1.5); this.state = 'stun'; this.st = 0; this.stunDur = this.heldT + .05; this.kb.set(0, 0, 0); this.dash = false;
      } else if (!fire && ((!tk.arm && this.combo >= (lk ? LINK.stop : 3) - 1e-6) || big)) {
        this.combo = 0; const dir = kbv && kbv.lengthSq() > 1e-4 ? kbv.clone() : (src ? this.pos.clone().sub(src.pos).setY(0) : V3(0, 0, 1));
        this.kb.copy(dir.setLength(Math.max(big ? kbv.length() : 0, 9 * tk.kt) * kt)); this.vy = 5.5;   // tk.kt：ダウンのときの いちばん小さいふっとび（9）も、ダイバーはへる
        this.state = 'stun'; this.st = 0; this.stunDur = .6; this.iT = 1.0;
      } else if (!armor && (!nf || (this.state === 'rush' && this.rushLv !== 3 && !WT[this.wt].heavy))) { if (kbv) { if (x && x.pull) this.kb.copy(kbv); else this.kb.addScaledVector(kbv, kt); } this.stunDur = x && x.stg ? x.stg : nf ? .34 : .22; this.state = 'stun'; this.st = 0; }   // nf（ひるまない弾）でも、走りよってくる相手（ダッシュ攻撃）は止まる。大剣とハンマー（heavy）は止まらない
      else if (kbv) this.kb.add(kbv.multiplyScalar(hold ? .12 : .3));
      if (x && x.up && !armor) { this.vy = Math.max(this.vy, x.up); this.ground = false; }   // 打ち上げ（アッパー）
      // 雷：少しの間しびれて動けない
      if (effect === 'shock' && !fire) { this.state = 'stun'; this.st = 0; this.stunDur = Math.max(this.stunDur, .8); this.shockT = .8; }
      if (x && x.flat && !tk.arm && !fire && this.hp > 0) { this.flatT = FLAT.sec; this.sqv = 0; if (!big && this.state === 'stun') { this.stunDur = Math.max(this.stunDur, FLAT.stun); if (this.vy > 0) this.vy = 0; } sfx('flat', this); dmgText(this, 'ぺちゃんこ！', '#ffd54a'); }   // ハンマー：平らになって、動きが遅い
      if (x && x.slip && !tk.arm && !fire && this.hp > 0 && this.state === 'stun') { this.slipT = ARMS.SLIP * .8; dmgText(this, 'つるん！', '#9fe0ff'); }   // ビー玉ばらまき：すべって転ぶ
      if (this.isPlayer) shake(.12);
    }
    if (silent && this.hp > 0 && SPK.charging(this) && SPK.hurt(this, raw)) { this.state = 'stun'; this.st = 0; this.stunDur = .7; }
    if (this.hp <= 0) this.die(src);
    return true;
  }
  die(src) {
    this.alive = false; this.state = 'dead'; this.st = 0; this.p.root.visible = true; this.koFace(); sfx('ko', this); SPK.stop(this); ARMS.orbOff(this);
    this.place = fighters.filter(f => f.alive).length + 1; this.deaths++;
    // 倒したのは、とどめを刺した相手。自分の爆弾ややけどで倒れたときは、5秒以内に最後に当ててきた相手
    const by = src && src !== this ? src : this.lastBy && this.lastBy !== this && clock - this.lastByT < 5 ? this.lastBy : null;
    if (by) by.kills++;
    // アシスト：とどめの羽のほかに、倒れる前の8秒以内に10ダメージ以上与えていた羽（ダメージは合計）
    const as = new Map();
    for (const [c, t, d] of this.hits) if (c !== by && c !== this && clock - t < RULE_N.assistSec) as.set(c, (as.get(c) || 0) + d);
    const ass = [...as].filter(([c, d]) => d >= RULE_N.assistDmg).map(([c]) => c);
    for (const c of ass) c.assists++;
    this.hits = [];
    toast(by ? `${by.name} が ${this.name} を撃破！${ass.length ? `（アシスト：${ass.map(c => c.name).join('・')}）` : ''}` : `${this.name} がダウン！`);
    sparks(this.pos.clone().add(V3(0, .8, 0)), 0xffffff, 24, 7);
    lockDown(this);
    if (online && this.owned) { sendState(this, true); netEvent({ k: 'ko', to: this.id, by: by ? by.id : null }); }
    checkEnd();
  }
  // 練習モード：倒れても定位置で復活する。撃破数のルール（rule.re）：スタートの場所で復活して、少しの間無敵。
  // HP・スタミナは満タン、技ゲージは試合の始めと同じ量（練習は減らさない）。アイテムはそのまま
  revive() {
    FL.koEnd(this); FL.stop(this);
    const re = rule.re && mode === 'cpu';
    // ロケランは倒れたらなくなる（持ったまま倒れたら元の武器で復活。練習では何度でも）
    if (this.wt === 'rocket') this.setWeapon(this.weapons[this.wi], true);
    this.inv.rocket = mode === 'practice' && this.isPlayer ? WT.rocket.mag : 0; delete this.ammoBy[RKT_ID];
    Object.assign(this, { alive: true, hp: this.max, state: 'idle', st: 0, vy: 0, burnT: 0, slowT: 0, flatT: 0, slipT: 0, shockT: 0, blindT: 0, flash: 0, iT: re ? 0 : 1.2, combo: 0, dodgeCd: 0, sta: this.staMax,
      gauge: re ? GAUGE.start : Math.max(this.gauge, GAUGE.start), ammo: WT[this.wt].mag || 0, ammoBy: {}, swapT: 0, orbT: 0, swBuf: 0, spawnT: re ? RULE_N.safe : 0, hs: 0, mkT: 0, dash: false, rushTo: null, lastBy: null, hits: [],
      crawl: false, clb: null, lad: null, sld: null, sldV: 0, sldT: 0, gc: null });
    this.kb.set(0, 0, 0); this.cv.set(0, 0, 0); this.pos.copy(this.home); this.yaw = this.homeYaw; GIM.reset(this); this.hng = null;
    if (this.slOn) this.slideEnd(true);
    if (this.clOn) this.climbEnd(true);
    if (this.ldOn) this.ladderEnd(true);
    const r = this.p.root; r.visible = true; r.rotation.x = 0; this.sq = this.sqv = 0;
    if (this.isPlayer) { if (!re && mode !== 'solo') this.inv.potion = this.inv.bomb = 99; refreshSlots(); beginCam(); }
    sparks(this.pos.clone().add(V3(0, .8, 0)), 0xfff2b0, 16, 4); this.sync(); sfx('revive', this, .7);
  }
  // 他の端末のキャラが倒れたとき（撃破の表示は 'ko' イベント側で出す）
  markDead() {
    if (!this.alive) return;
    this.alive = false; this.state = 'dead'; this.st = 0; this.hp = 0; this.p.root.visible = true; this.koFace(); sfx('ko', this); SPK.stop(this); ARMS.orbOff(this);
    this.place = fighters.filter(f => f.alive).length + 1;
    sparks(this.pos.clone().add(V3(0, .8, 0)), 0xffffff, 24, 7);
    lockDown(this);
    checkEnd();
  }
  // 他の端末が動かしているキャラ：届いた位置へなめらかに寄せ、状態に合わせて動きだけ再生する
  updateRemote(dt) {
    const p = this.p, n = this.net;
    if (!this.alive) {
      FL.ko(this, dt); return;   // ふっとんで、のびて、ポンと消える（js/flair.js）
    }
    this.st += dt; this.flash = Math.max(0, this.flash - dt); this.mkT = Math.max(0, this.mkT - dt);
    if (n) {
      const age = Math.min(.15, (performance.now() - n.at) / 1000);
      const tx = n.x + n.vx * age, tz = n.z + n.vz * age;
      if (Math.hypot(tx - this.pos.x, tz - this.pos.z) > 4) this.pos.set(tx, n.y, tz);
      else { const k = Math.min(1, dt * 14); this.pos.x += (tx - this.pos.x) * k; this.pos.z += (tz - this.pos.z) * k; this.pos.y += (n.y - this.pos.y) * k; }
      this.yaw += angDiff(this.yaw, n.yaw) * Math.min(1, dt * 14);
      this.vel.set(n.vx, 0, n.vz);
    }
    // 技の見た目（斬撃エフェクト）だけ出す。ダメージは攻撃した側の端末が判定する
    if (this.state === 'attack') { const M = this.mvD(); swTick(this); if (M.bolt) boltFx(this, M); while (this.hitI < M.hits.length && this.st >= M.hits[this.hitI].t) { const h = M.hits[this.hitI++]; if (h.warp) { ARMS.warp(this, false); continue; } if (h.fling) { ARMS.fling(this); continue; } if (h.hook) { ARMS.YO.hook(this); continue; } if (h.yo) { ARMS.YO.hitFx(this, h); continue; } if (h.shot || h.orb || h.mb || h.snipe || h.rkt || h.grab || h.thr) continue; slashFx(this, h.r, h.arc, h.shield ? 'bash' : h.fx || M.anim); if (h.land) slamFx(this, h.r); if (M.quake && this.mvLv === 2) quakeFx(this, M.quake.r); } }   // 銃の弾は 'bul'、ロケットは 'rk' で届く
    // スキル・必殺技は武器から決まるので、届いた武器の番号だけで同じ見た目が出せる
    const K = this.SK;
    if (this.state === 'skill' && K.kind !== 'shot' && K.kind !== 'spread' && K.kind !== 'trap' && K.kind !== 'rpunch' && !ARMS.shoot[K.kind] && !this.didHit && this.st >= K.t) { this.didHit = true; SPK.skillFx(this, K); slashFx(this, K.r, K.arc, 'skill'); }   // 罠は 'trp' で届く
    if (this.state === 'special') SPK.remote(this);
    if (this.state === 'charge' && this.st >= (WT[this.wt].chargeT || .9) && !this.chargeFull && !WT[this.wt].knead) { this.chargeFull = true; sfx('chargeFull', this); }
    this.aimY = this.yaw;   // スナイパーのねらいの線（向きは届いた向き、上下は aimP）
    const spd = Math.hypot(this.vel.x, this.vel.z);
    if (STG.cur && STG.cur.slides) this.remSlide(dt, spd);
    if ((this.state === 'idle' || this.state === 'guard' || this.state === 'charge') && spd > .5 && !GIM.skating(this)) this.phase += dt * 13; else this.calm(dt);
    this.anim(dt, spd); this.sync();
  }
  // ほかの端末の羽が 舞台のすべり台の上にいる：お腹ですべる姿勢にする（滑っているかは届かないので、場所と速さから決める）
  remSlide(dt, spd) {
    const q = this.pos, g = groundAt(q.x, q.z, q.y + .5), c = gHit; if (!c || !c.slide || q.y - g > .5 || spd < 1.5) { this.sld = null; this.sldT = Math.max(0, this.sldT - dt); return; }
    const x = this.vel.x / spd, z = this.vel.z / spd, n = (g - groundAt(q.x + x * .4, q.z + z * .4, q.y + .5)) / .4, m = clamp(n, -1.2, 1.2); this.sld = c; this.sldT = .18; this.sldV = spd; this.sldDir.set(x, 0, z); this.sldNw.set(m * x, 1, m * z).normalize();
  }
  // 通信で届いた状態 [x, y, z, 向き, 状態, 状態の経過秒, HP, 武器, フラグ, 攻撃番号, 頭, 体, 技, 技の強さ, ねらいの上下] を反映する
  applyNet(a) {
    const [x, y, z, yaw, code, st, hp, wc, fl, atk, hc, bc, mc, lv, ap] = a, now = performance.now(), n = this.net;
    this.aimP = clamp(+ap || 0, -1, 1);   // スナイパーのねらいの上下（前の版の端末からは届かない → 0）
    let vx = 0, vz = 0;
    if (n) { const ds = (now - n.at) / 1000; if (ds > .01 && ds < .5) { vx = clamp((x - n.x) / ds, -20, 20); vz = clamp((z - n.z) / ds, -20, 20); } }
    this.net = { x, y, z, yaw, vx, vz, at: now };
    if (!n) { this.pos.set(x, y, z); this.yaw = yaw; }
    const s = STATES[code] || 'idle';
    if (WLIST[wc] && WLIST[wc] !== this.weapon) this.setWeapon(WLIST[wc]);
    if (s !== 'dead' && (s !== this.state || atk !== this.atkId)) {
      if (s === 'skill') { sfx(this.SK.snd, this); elSnd(this, .7); GIM.skill(this); }
      else if (s === 'dodge' && this.state !== 'dodge') { sfx('dodge', this); GIM.dodge(this); }
      else if (s === 'special') { this.chD = 0; this.spAim = this.spG = null; this.spFired = this.spFix = false; GIM.skill(this); }   // かまえの光は SPK.remote が出す
      else if (s === 'charge' && this.state !== 'charge') sfx('charge', this, .7);
      else if (s === 'reload' && this.state !== 'reload') sfx('reload', this);
      this.state = s; this.st = st + .05; this.didHit = false; this.hitI = 0; this.chargeFull = false;
      if (s === 'attack') this.tell();
      this.mv = MVLIST[mc] || 'a1'; this.mvLv = lv || 1; this.snap();
    }
    this.atkId = atk;
    if (HLIST[hc] && BLIST[bc]) this.setGear(HLIST[hc], BLIST[bc]);
    if (hp < this.hp) {
      if (SPK.charging(this)) this.chD = Math.min(SPK.HOLD - .1, (this.chD || 0) + Math.min(SPK.CAP, (this.hp - hp) / SPK.SOFT));   // かまえの結晶が割れる（止まったかは、状態で届く）
      this.flash = .12; this.sqv -= 2.8;
      // 当たった音：攻撃した本人の端末ではもう鳴らしているので、少し前に鳴っていたら鳴らさない
      if (clock - this.sndT > .35) { if (this.hp - hp <= 2 && fl & 2) sfx('burn', this, .7); else hitSnd(this); }
    }
    this.hp = hp;
    GIM.net(this, fl); this.iT = fl & 1 ? 1 : 0; this.burnT = fl & 2 ? 1 : 0; this.slowT = fl & 4 ? 1 : 0; this.shockT = fl & 8 ? 1 : 0; this.flatT = fl & 16384 ? 1 : 0; this.slipT = fl & 32768 ? 1 : 0;
    if (s === 'dead' || hp <= 0) this.markDead();
  }
  useItem(k, face) {
    if (this.inv[k] <= 0) return;
    if (k === 'potion') {
      if (this.hp >= this.max) { if (this.isPlayer) toast('HPは満タンです'); return; }
      const hv = 35 * (this.pw ? 1 + this.pw.potion : 1) * GIM.potion(this);   // 強さの倍率：回復薬の回復量
      this.inv.potion--; this.hp = Math.min(this.max, this.hp + hv); this.burnT = 0; this.joyT = .9; sfx('potion', this);
      dmgText(this, '+' + Math.round(hv), '#7dff6a'); GIM.ate(this);
      for (let i = 0; i < 14; i++) particle(this.pos.clone().add(V3(rnd(-.6, .6), rnd(.2, 1.4), rnd(-.6, .6))), 0x7dff6a, V3(0, rnd(1, 2.5), 0), rnd(.5, .9), .08, 0);
    } else { this.inv.bomb--; throwBomb(this, face); }
    if (mode === 'practice' && this.isPlayer) this.inv[k] = 99;   // 練習では使い放題
    if (this.isPlayer) refreshSlots();
  }
  // 技が始まったときの姿勢をおぼえる（技の動きはここから始まるので、技がつながっても姿勢が飛ばない）
  snap() {
    const p = this.p, m = p.model;
    this.pose0 = { ax: p.arm.rotation.x, ay: p.arm.rotation.y, az: p.arm.rotation.z * p.ws, roll: p.glove ? -p.wpn.rotation.y - GL_TW : p.wpn ? p.wpn.rotation.z - p.handRoll : 0,
      spin: Math.atan2(Math.sin(m.rotation.y), Math.cos(m.rotation.y)), lean: m.rotation.x, gb: this.gb, push: 0, dsq: this.dsq, hop: 0 };
    Object.assign(this.pose0, this.bd); if (this.wt === 'gun' || this.wt === 'none') Object.assign(this.pose0, { lx: p.lf.rotation.x, ly: p.lf.rotation.y, lz: p.lf.rotation.z });
    if (p.dual || p.glove) Object.assign(this.pose0, { bx: p.lf.rotation.x, by: -p.lf.rotation.y, bz: p.lf.rotation.z, broll: p.glove ? p.off.rotation.y - GL_TW : -p.off.rotation.z - p.handRoll });
    if (p.glove) Object.assign(this.pose0, { ext: -p.hand.position.y / .44, bext: -p.lhand.position.y / .44, wr: p.wpn.userData.wr || 0, bwr: p.off.userData.wr || 0 });
    if (p.two) Object.assign(this.pose0, this.g2);
  }
  // いまの状態の姿勢。ax/ay/az 右腕（前後・水平・横に開く）、roll 剣のひねり、spin 体のひねり、lean 前かがみ、dsq かがみ、gb 盾の構え、push 盾で押す、hop 浮き
  pose(t) {
    if (this.p.two) return this.pose2(t);
    const P = { cx: 0, hx: 0, cz: 0, hz: 0, fz0: 0, fz1: 0, fx: 0, ax: -.5, ay: 0, az: 0, roll: 0, bx: 0, by: 0, bz: 0, broll: 0, spin: 0, lean: 0, dsq: 0, gb: 0, push: 0, hop: 0, lx: 0, ly: 0, lz: 0, ext: 1, bext: 1, wr: 0, bwr: 0, keyed: false, spinD: false }, s = this.state;
    const D = this.p.dual; if (D) Object.assign(P, DUAL.idle);   // 双剣：左手も右手と同じように動かす（bx...）
    // グローブ：ふだんは両手を下ろす。技を出したあと少しの間（GL_FIGHT 秒）は押忍の構え（両拳を腰に）
    const Gl = this.p.glove; if (Gl) { if (s !== 'idle') this.glT = clock; Object.assign(P, clock - (this.glT || -9) < GL_FIGHT ? GLOVE.ready : GLOVE.idle); }
    const Gn = this.wt === 'gun'; if (Gn) Object.assign(P, GUN.idle);   // 銃：右手で前の下へ向けて構える
    const keys = K => { P.keyed = true; const p0 = this.pose0 || {}; for (const c in K) P[c] = keyAt(K[c], t, p0[c] !== undefined ? p0[c] : P[c]); };
    if (s === 'attack') { const M = this.mvD(); keys(M._k || (M._k = ANIMS[M.anim](M.hits[0].t, M.dur, M))); }
    else if (s === 'reload') keys(ANIMS._rl || (ANIMS._rl = ANIMS.bReload(WT.gun.rl)));
    else if (s === 'special') { keys(SPK.keysOf(this)); const v = SPK.shiver(this); P.ax += v; if (D || Gl) P.bx -= v; P.spin += v * .6;
    } else if (s === 'skill') {
      const k = this.SK.kind;
      if (k === 'whirl') { P.az = 1.4; P.ax = 0; P.roll = Math.PI; P.spinD = true; P.spin = t < .25 ? -.5 * (t / .25) : t < .95 ? -.5 + (t - .25) / .7 * (Math.PI * 4 + .5) : 0; }
      else if (k === 'tackle') { P.ax = .9; P.az = .5; P.lean = t < .4 ? .75 : .75 * Math.max(0, 1 - (t - .4) / .15); P.dsq = t < .34 ? -.12 : 0; }
      else if (k === 'spread') keys(this.SK._k || (this.SK._k = ANIMS.bSpread(this.SK.t, this.SK.dur)));
      else if (k === 'rpunch') keys(this.SK._k || (this.SK._k = ANIMS.kRp(this.SK.t, this.SK.dur, this.SK.t2)));
      else if (D) keys(this.SK._k || (this.SK._k = ANIMS.dFang(this.SK.t, this.SK.dur)));
      else if (k === 'shot') keys(this.SK._k || (this.SK._k = ANIMS.swWave(this.SK.t, this.SK.dur)));
      else P.ax = t < .22 ? -.5 - 1.1 * (t / .22) : -1.6;
    } else if (s === 'charge') {
      // ため：剣を後ろに引いて低く構える。ためきると小さくふるえる
      const f = this.chargeFull ? Math.sin(clock * 70) * .03 : 0;
      if (D) Object.assign(P, DUAL.charge, { ay: DUAL.charge.ay + f, by: DUAL.charge.by + f });
      else if (Gl) Object.assign(P, GLOVE.charge, { ay: GLOVE.charge.ay + f });
      else if (Gn) Object.assign(P, GUN.aim, GUN.brace, { ax: GUN.aim.ax + f, lean: -.04, dsq: -.1, spin: -.1 });
      else Object.assign(P, { ax: -.2, ay: -.75 + f, spin: -.6, lean: -.08, dsq: -.14, roll: 1.45 });
    } else if (s === 'guard') Object.assign(P, { ax: -.3, ay: -.25, spin: -.25, lean: -.05, dsq: -.06, gb: 1 });
    else if (s === 'rush') Object.assign(P, D ? DUAL.rush : Gl ? GLOVE.rush : { ax: -.15, ay: -.4, spin: -.3, lean: .45, dsq: -.06, roll: 1.45 });
    else if (s === 'dodge') { if (D && this.stepK) Object.assign(P, DUAL.step); else { P.dsq = -.2; P.lean = .4; } }
    else if (s === 'stun') P.lean = -.4;
    else if (this.dash) P.lean = .22;
    if (s === 'idle' && !P.keyed) { const w = GIM.skateArm(this); if (w) { P.ax += w; P.bx -= w; P.lx -= w * 1.3; } }   // ローラー：すべるのに合わせて腕をふる
    // 双剣で歩く・走るときは、両手を交互に小さく振る
    if (D && !P.keyed && (s === 'idle' || s === 'charge')) { const w = Math.sin(this.phase) * .18; P.ax += w; P.bx -= w; }
    // グローブ：歩くと手を交互に振る。構えているときは拳を小さく上下に（ボクサーのリズム）
    if (Gl && !P.keyed && s === 'idle') { const fi = clock - (this.glT || -9) < GL_FIGHT, w = Math.sin(this.phase) * (fi ? .14 : .32), b = fi ? Math.sin(clock * 4.5 + (this.slot || 0)) * .06 : 0; P.ax += w + b; P.bx += -w + b; }
    // 銃で歩くときは、銃を小さくゆらし、左のヒレを振る（ささえていなければ）
    if (Gn && !P.keyed && s === 'idle') { P.ax += Math.sin(this.phase) * .06; P.lx = Math.sin(this.phase) * .45; }
    return P;
  }
  // 両手持ち（大剣）の姿勢。剣の位置と向き（G2 の値）と、体のひねり・前かがみ・かがみ・浮き
  pose2(t) {
    if (ARMS.two[this.wt]) return ARMS.pose(this, t);   // 槍・ハンマー（js/arms.js）
    if (this.wt === 'snipe') return this.poseS(t);
    if (this.wt === 'rocket') return this.poseR(t);
    const P = Object.assign({ cx: 0, hx: 0, cz: 0, hz: 0, fz0: 0, fz1: 0, fx: 0, spin: 0, lean: 0, dsq: 0, gb: 0, push: 0, hop: 0, keyed: false, spinD: false }, G2.idle), s = this.state;
    const keys = K => { P.keyed = true; const p0 = this.pose0 || {}; for (const c in K) P[c] = keyAt(K[c], t, p0[c] !== undefined ? p0[c] : P[c]); };
    // 回る技：剣を右へ水平にのばし、刃を前（回る向き）に向ける
    const spinPose = () => Object.assign(P, { gx: -.02, gy: .76, gz: .62, yw: -1.5, pt: -.08, rl: 1.57, tz: 0, lean: .1, dsq: -.08, spinD: true });
    if (s === 'attack') { const M = this.mvD(); keys(M._k || (M._k = ANIMS[M.anim](M.hits[0].t, M.dur, M))); }
    else if (s === 'special') { keys(SPK.keysOf(this)); const v = SPK.shiver(this); P.pt += v; P.gx += v * .4;
    } else if (s === 'skill') {
      const k = this.SK.kind;
      if (k === 'whirl') { spinPose(); P.spin = t < .25 ? -.5 * (t / .25) : t < .95 ? -.5 + (t - .25) / .7 * (Math.PI * 4 + .5) : 0; }
      else if (k === 'tackle') { P.lean = t < .4 ? .75 : .75 * Math.max(0, 1 - (t - .4) / .15); P.dsq = t < .34 ? -.12 : 0; }
      else Object.assign(P, G2.up, { pt: t < .22 ? G2.idle.pt + (G2.up.pt - G2.idle.pt) * (t / .22) : G2.up.pt });
    } else if (s === 'charge') {
      // ため：頭のうしろへ大きく振りかぶる。ためきると小さくふるえる
      const f = this.chargeFull ? Math.sin(clock * 70) * .04 : 0;
      Object.assign(P, G2.up, { pt: G2.up.pt + f, spin: -.25, lean: -.12, dsq: -.12 });
    } else if (s === 'guard') Object.assign(P, G2.guard, { spin: -.15, lean: -.04 - this.blockT * .35, dsq: -.08 });   // 受けたときは少しのけぞる
    else if (s === 'rush') Object.assign(P, { lean: .45, dsq: -.06, gy: .66, pt: -1.45 });
    else if (s === 'dodge') { P.dsq = -.2; P.lean = .4; }
    else if (s === 'stun') P.lean = -.4;
    else if (this.dash) P.lean = .22;
    return P;
  }
  // スナイパーの姿勢（両手持ちの G2 の値）。スコープ・必殺技のねらいでは、銃の上下を aimP（ねらいの上下の角度）に合わせる
  poseS(t) {
    const P = Object.assign({ cx: 0, hx: 0, cz: 0, hz: 0, fz0: 0, fz1: 0, fx: 0, spin: 0, lean: 0, dsq: 0, gb: 0, push: 0, hop: 0, keyed: false, spinD: false }, SN.idle), s = this.state;
    const keys = K => { P.keyed = true; const p0 = this.pose0 || {}; for (const c in K) P[c] = keyAt(K[c], t, p0[c] !== undefined ? p0[c] : P[c]); };
    if (s === 'attack') { const M = this.mvD(); keys(M._k || (M._k = ANIMS[M.anim](M.hits[0].t, M.dur, M))); }
    else if (s === 'reload') keys(ANIMS._srl || (ANIMS._srl = ANIMS.sReload(WT.snipe.rl)));
    else if (s === 'charge') Object.assign(P, SN.scope, { pt: -(this.aimP || 0) - SN.scope.lean });
    else if (s === 'skill') keys(this.SK._k || (this.SK._k = ANIMS.sTrap(this.SK.t, this.SK.dur)));
    else if (s === 'special') { keys(SPK.keysOf(this)); P.pt += SPK.shiver(this); }
    else if (s === 'dodge') { P.dsq = -.2; P.lean = .4; }
    else if (s === 'stun') P.lean = -.4;
    else if (this.dash) P.lean = .22;
    return P;
  }
  // ロケットランチャーの姿勢（両手持ちの G2 の値）。かついだまま撃つだけ（ため・スキル・必殺技・ガードはない）
  poseR(t) {
    const P = Object.assign({ cx: 0, hx: 0, cz: 0, hz: 0, fz0: 0, fz1: 0, fx: 0, spin: 0, lean: 0, dsq: 0, gb: 0, push: 0, hop: 0, keyed: false, spinD: false }, RK.idle), s = this.state;
    if (s === 'attack') { const M = this.mvD(), K = M._k || (M._k = ANIMS[M.anim](M.hits[0].t, M.dur, M)), p0 = this.pose0 || {}; P.keyed = true; for (const c in K) P[c] = keyAt(K[c], t, p0[c] !== undefined ? p0[c] : P[c]); }
    else if (s === 'dodge') { P.dsq = -.2; P.lean = .4; }
    else if (s === 'stun') P.lean = -.4;
    else if (this.dash) P.lean = .22;
    return P;
  }
  anim(dt, spd) {
    if (this.koQ) FL.koEnd(this);
    unbend(this.p);   // 骨は毎コマ 0 にもどす（武器の技は下で、キーの cx・hx〔胸・頭の前後〕と cz・hz〔左右〕の分だけ曲げる）
    if (this.cerA || this.clb || this.lad || this.hng || this.sld || this.crawl || this.heldT > 0) GIM.unskate(this);   // ローラー・浮き輪の姿勢をやめる
    if (this.cerA) { this.cerAnim(dt); return; }   // 勝利画面の演出（武器はしまってある）
    if (this.hangAnim(dt)) return;   // つるされている（武器はしまってある）
    if (this.climbAnim(dt)) return;   // よじ登り（武器はしまってある）
    if (this.ladderAnim(dt)) return;   // はしご（武器はしまってある）
    if (this.slideAnim(dt, spd)) return;   // お腹で滑る（武器はしまってある）
    const p = this.p, m = p.model, t = this.st;
    if (this.flA) { m.rotation.x -= this.flA; m.position.z -= this.flZ; this.flA = this.flZ = 0; }   // はね台の1回転（前のコマの分を戻してから）
    m.position.y = Math.abs(Math.sin(this.phase)) * .07; m.rotation.z = Math.sin(this.phase) * .09;
    if (this.winT && this.state === 'idle' && !this.wpW) { const h = Math.abs(Math.sin(clock * 7)); m.position.y = h * .28; if (h < .15 && this.hopT !== Math.floor(clock * 7 / Math.PI)) { this.hopT = Math.floor(clock * 7 / Math.PI); this.sqv -= 1.6; } }   // 勝ったら跳ねて喜ぶ
    const P = FL.pose(this, dt, this.pose(t), spd); MO.bend(this, P, t);   // FL：決めポーズ・立っている時のくせ
    if (GIM.reeling(this)) P.lean = 0;   // ローラーのよろけ：体は GIM.reel が動かす
    m.position.y += P.hop;
    this.grow = SPK.growOf(this); m.scale.setScalar(this.grow);   // 必殺技「ビッグおなか」で大きくなる
    // 技の動きはキーどおりにそのまま、それ以外はなめらかに寄せる
    const k = P.keyed ? 1 : Math.min(1, dt * 14), k2 = P.keyed ? 1 : Math.min(1, dt * 20);
    if (p.two) {
      // 両手持ち：剣の位置と向きを寄せて、両方のヒレで柄をつかむ
      const G = this.g2 || (this.g2 = Object.assign({}, G2.idle));
      for (const c of G2.keys) G[c] += (P[c] - G[c]) * k;
      twoHands(p, G);
      const U = p.wpn.userData;
      if (U.bolt) U.bolt.position.z = -G.bo * SN_BOLT;   // ボルトを引く
      if (U.rocket) {
        // 筒の口のロケット：撃ってから RK.load 秒は見せない（次のロケットがポンと出る）。撃ちきったら見せない。上のランプは残りの弾の数だけ光る
        const M = this.state === 'attack' ? this.mvD() : null, h = M ? M.hits[0].t : 0, n = isMenu() ? WT.rocket.mag : this.ammo;
        const gone = M && this.st >= h && this.st < h + RK.load;
        U.shell.visible = n > 0 && !gone; U.shell.scale.setScalar(M && this.st >= h + RK.load ? popScale(clamp((this.st - h - RK.load) / .25, 0, 1)) : 1);
        U.lamps.forEach((l, i) => { l.visible = i < n; });
      }
      if (p.clip) {
        // リロードの弾の束：左手に、取ってから押しこむまでだけ出す（押しこんだ瞬間に銃が光る）
        const rl = WT.snipe.rl, on = this.state === 'reload' && this.st > rl * SN_RL.take && this.st < rl * SN_RL.ins && !this.hidden;
        p.clip.visible = on;
        if (this.state === 'reload' && this.rackA !== this.atkId && this.st >= rl * .8) { this.rackA = this.atkId; sfx('bolt', this, .9); }
        if (this.state === 'reload' && !this.hidden && this.cellIn !== this.atkId && this.st >= rl * SN_RL.ins) { this.cellIn = this.atkId; sparks(p.lhand.getWorldPosition(V3(0, 0, 0)), gunCol(this.el), 8, 2.2); sfx('reloaded', this); }
      }
    } else {
      p.arm.rotation.x += (P.ax - p.arm.rotation.x) * k;
      p.arm.rotation.y += (P.ay - p.arm.rotation.y) * k;
      p.arm.rotation.z += (P.az * p.ws - p.arm.rotation.z) * k2;   // az は「外へ開く」向き（右手は -x 側なので符号を合わせる）
      if (p.glove) {
        // グローブ：roll・broll は拳のひねり（腕のまわり）
        p.wpn.rotation.y += (-(GL_TW + P.roll) - p.wpn.rotation.y) * k; p.off.rotation.y += ((GL_TW + P.broll) - p.off.rotation.y) * k;
        // ext・bext：ヒレの長さ（ひじの代わり。縮めて引き、打つ瞬間に伸ばすと、拳がまっすぐ飛び出す）
        flipExt(p.flips[0], p.flips[0].ext + ((P.ext || 1) - p.flips[0].ext) * k); flipExt(p.flips[1], p.flips[1].ext + ((P.bext || 1) - p.flips[1].ext) * k);
        // wr・bwr：手首（拳だけをヒレの振る向きに曲げる。- で拳を前へ）。ひじの無いヒレで「拳を前へ向ける」ため。手甲はヒレにそったまま
        const w0 = p.wpn.userData.wr || 0, w1 = p.off.userData.wr || 0; glWrist(p.wpn, w0 + ((P.wr || 0) - w0) * k); glWrist(p.off, w1 + ((P.bwr || 0) - w1) * k);
      } else if (p.wpn) {
        // 1回まわした（銃のリロード）あとは、逆に1周して戻らないように 2π ずらす
        const r = p.handRoll + P.roll; while (p.wpn.rotation.z - r > Math.PI + .2) p.wpn.rotation.z -= Math.PI * 2; while (r - p.wpn.rotation.z > Math.PI + .2) p.wpn.rotation.z += Math.PI * 2;
        p.wpn.rotation.z += (r - p.wpn.rotation.z) * k;
      }
      if (p.dual || p.glove) {
        // 双剣・グローブの左手：右手の鏡うつし（y の回転と剣のひねりを逆に）
        p.lf.rotation.x += (P.bx - p.lf.rotation.x) * k;
        p.lf.rotation.y += (-P.by - p.lf.rotation.y) * k;
        p.lf.rotation.z += (P.bz - p.lf.rotation.z) * k2;
        if (p.dual) p.off.rotation.z += (-(p.handRoll + P.broll) - p.off.rotation.z) * k;
      }
    }
    // 左のヒレ：盾を持っているときは構えたまま小さく揺らす（ガードでは前に出す）。何も持っていなければ歩きに合わせて大きく振る
    if (p.dual || p.glove) { /* 双剣・グローブは上で動かした */ }
    else if (p.off) {
      this.gb = P.keyed ? P.gb : this.gb + (P.gb - this.gb) * Math.min(1, dt * 18);
      const g = this.gb, push = P.push;
      p.lf.rotation.x = GUARD.x + (Math.sin(this.phase) * .1 - GIM.skateArm(this) * .5) * (1 - g) + (GUARD2.lfx - GUARD.x) * g - push * .35;
      p.lf.rotation.z = GUARD.z + (GUARD2.lfz - GUARD.z) * g;
      shieldBlend(p, g, push);
      // ガード中は前にうすい青い膜を出す（うしろから見ている自分にも、ガードしているのが分かるように）
      if (g > .05 && !this.hidden && !p.barrier) { p.barrier = new THREE.Mesh(BARRIER_GEO, new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); p.model.add(p.barrier); }
      if (p.barrier) { p.barrier.visible = g > .05 && !this.hidden && !(this.wpT >= 0); p.barrier.material.opacity = .22 * g * (this.blockT > 0 ? 2 : 1); }
    } else if (this.wt === 'gun' || (this.wt === 'none' && (this.wpT >= 0 || this.state === 'special' || this.state === 'attack' || this.state === 'charge' || this.state === 'skill'))) {
      // 銃：左のヒレはふだん歩きに合わせて振り、ため・散弾・ビームでは銃をささえ、リロードでは銃にさわる
      const kl = this.state === 'special' || (this.wt === 'none' && P.keyed) ? k : Math.min(1, dt * 16);
      p.lf.rotation.x += (P.lx - p.lf.rotation.x) * kl; p.lf.rotation.y += (P.ly - p.lf.rotation.y) * kl; p.lf.rotation.z += (P.lz - p.lf.rotation.z) * kl;
      // リロードの弾倉：左のヒレの先に、取ってから押しこむまでだけ出す（押しこんだ瞬間に銃が光る）
      const rl = WT.gun.rl, cellOn = this.wt === 'gun' && this.state === 'reload' && this.st > rl * RL.cell && this.st < rl * RL.ins && !this.hidden;
      if (cellOn && !p.cell) p.cell = gunCell(p);
      if (p.cell) { p.cell.visible = cellOn; if (cellOn) p.cell.children[1].material = bulMats(gunCol(this.el))[0]; }
      if (this.state === 'reload' && this.rackA !== this.atkId && this.st >= rl * .84) { this.rackA = this.atkId; sfx('rack', this); }   // もどす（ジャキン）
      if (this.state === 'reload' && !this.hidden && this.cellIn !== this.atkId && this.st >= rl * RL.ins) { this.cellIn = this.atkId; sparks(p.lhand.getWorldPosition(V3(0, 0, 0)), gunCol(this.el), 8, 2.2); sfx('reloaded', this); }
    } else if (!p.two) { p.lf.rotation.x = Math.sin(this.phase) * .5 - GIM.skateArm(this) * 1.5; p.lf.rotation.y = 0; p.lf.rotation.z = 0; }
    m.rotation.x += (P.lean - m.rotation.x) * (P.keyed ? 1 : Math.min(1, dt * 12));
    // 回る技（2π まで回して終わる）のあとは、-π〜π に直してから戻す（逆に1周しないように）
    if (!P.keyed && !P.spinD && Math.abs(m.rotation.y) > Math.PI) m.rotation.y = Math.atan2(Math.sin(m.rotation.y), Math.cos(m.rotation.y));
    m.rotation.y = P.spinD || P.keyed ? P.spin : m.rotation.y + (P.spin - m.rotation.y) * Math.min(1, dt * 12);
    this.squash(dt, P.dsq - GIM.brace(this));
    // はね台で はね上がったら、前へ1回転（体のまん中のまわり）。着地・ひるむと やめる
    if (this.flipT >= 0) {
      this.flipT += dt; const u = this.flipT / BNC.flip;
      if (u >= 1 || this.ground || this.state === 'stun' || !this.alive) this.flipT = -1;
      else { const a = Math.PI * 2 * ease(u), h = BNC.c; this.flA = a; this.flZ = -h * Math.sin(a); m.rotation.x += a; m.position.z += this.flZ; m.position.y += h - h * Math.cos(a); }
    }
    // 前転（パチンコのダッシュ攻撃・自分を飛ばす）：キーの rol だけ、体のまん中のまわりに回す
    if (P.rol && !(this.flipT >= 0)) { const a = P.rol % (Math.PI * 2), h = BNC.c * .85; this.flA = a; this.flZ = -h * Math.sin(a); m.rotation.x += a; m.position.z += this.flZ; m.position.y += h - h * Math.cos(a); }
    // すべって転んだ：あおむけに ひっくり返る（起きる時は はね起きる）
    { const on = this.slipT > 0 && this.alive ? 1 : 0; if (on || this.slK > .01) { this.slK = (this.slK || 0) + (on - (this.slK || 0)) * Math.min(1, dt * (on ? 15 : 13)); const a = -1.42 * this.slK, h = .42; this.flA = (this.flA || 0) + a; const z = -h * Math.sin(a); this.flZ = (this.flZ || 0) + z; m.rotation.x += a; m.position.z += z * .6; this.flZ -= z * .4; m.position.y += (h - h * Math.cos(a)) + .3 * Math.sin(Math.PI * this.slK) * on; } else this.slK = 0; }
    this.face(dt); ARMS.trail(this, dt); MO.trail(this);
    scopeFx(this); SPK.look(this, dt);
    this.tint(dt);
    // 歩くときは足を交互に上げる
    const B = this.bd; let bn = 0; for (const c of BDK) { B[c] += (P[c] - B[c]) * k; if (Math.abs(B[c]) < 1e-4) B[c] = 0; bn += Math.abs(B[c]); }
    if (bn) { bendBody(p, B.cx, B.hx, B.cz, B.hz); if (p.two) twoHands(p, this.g2); }   // 両手持ち：曲げた体に合わせて、手をつかむ所へもどす
    // 足：歩くときは交互に上げる。技のキー fz0・fz1（右・左の足を前へ）、fx（足幅を広げる）で踏みしめる（動く間は少し上げる）
    for (let i = 0; i < 2; i++) { const st = Math.max(0, Math.sin(this.phase + i * Math.PI)), F = p.feet[i], z = .12 + B[i ? 'fz1' : 'fz0'], mv = Math.min(.09, Math.abs(z - F.position.z) * .9); F.position.y = st * .1 + mv; F.rotation.x = -st * .35; F.position.z = z; F.position.x = (.26 + B.fx) * (i ? 1 : -1); }
    GIM.skate(this, dt, spd); GIM.reel(this, dt);   // ローラー：片足ずつすべる・よろけ
    if (this.hidden) return;
    const E = ELEM[this.el];
    if (this.el !== 'none' && this.wt !== 'none' && Math.random() < dt * (this.el === 'fire' ? 16 : 7))
      particle(this.tipPos(), this.el === 'fire' ? pick([0xff8a2a, 0xffc14a, 0xff4a00]) : E.col, V3(rnd(-.4, .4), rnd(.6, 1.4), rnd(-.4, .4)), rnd(.3, .6), rnd(.04, .08), -1);
    // ため：剣の先に光が集まる
    if (this.state === 'charge' && this.wt !== 'none' && Math.random() < dt * (this.chargeFull ? 30 : 14)) {
      const tp = this.tipPos(), o = V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).setLength(.6);
      particle(tp.clone().add(o), this.chargeFull ? 0xffe27a : 0xffffff, o.multiplyScalar(-1.6), .35, .06, 0);
    }
    if (this.burnT > 0 && Math.random() < dt * 14) particle(this.pos.clone().add(V3(rnd(-.4, .4), rnd(.3, 1.2), rnd(-.4, .4))), pick([0xff7a1a, 0xffc14a]), V3(0, 1.6, 0), .4, .07, 0);
    if (this.shockT > 0 && Math.random() < dt * 20) particle(this.pos.clone().add(V3(rnd(-.5, .5), rnd(.3, 1.5), rnd(-.5, .5))), 0xfff27a, V3(rnd(-2, 2), rnd(-1, 2), rnd(-2, 2)), .15, .06, 0);
  }
  // 伸び縮み：ばね（被弾・着地でつぶれ、ジャンプ・攻撃で伸びる）＋回避中のかがみ（dsq）。体積が変わらないように横は逆に
  squash(dt, dsq) {
    this.sqv += (-this.sq * 260 - this.sqv * 16) * dt; this.sq = clamp(this.sq + this.sqv * dt, -.3, .3);
    this.dsq += (dsq - this.dsq) * Math.min(1, dt * 20);
    let sy = 1 + this.sq + this.dsq;
    // ぺちゃんこ：ぺたんと平らになって、終わりにポンともどる
    const fl = this.flatT > 0 && this.alive ? 1 : 0; if (fl || this.flK > .01) { if (!fl && this.flW) { this.sqv += 5; sfx('jump', this, .6); puff(this.pos, 0xe8d2ad, 5); } this.flK = (this.flK || 0) + (fl - (this.flK || 0)) * Math.min(1, dt * (fl ? 34 : 16)); sy *= 1 - .62 * this.flK; } else this.flK = 0; this.flW = fl;
    const sx = Math.min(1.62, 1 / Math.sqrt(sy)); this.p.torso.scale.set(sx, sy, sx);
  }
  // 体の色：当たった・しびれ・やけど・遅い・ためきり などで光らせる
  tint(dt) {
    const glow = this.state === 'charge' && this.chargeFull && Math.floor(clock * 12) % 2 ? 0x3a2a00 : 0;
    if (this.teleT > 0) this.teleT -= dt;
    const tint = this.flash > 0 ? 0xff3b2f : this.teleT > 0 ? 0x8a7a40 : this.mkT > STEP.mk - .25 ? 0x2a6070 : this.shockT > 0 && Math.floor(clock * 16) % 2 ? 0x4a4000 : this.burnT > 0 ? 0x4a1800 : this.slowT > 0 ? 0x0c3050 : glow;
    for (const mt of this.p.mats) mt.emissive.setHex(tint);
  }
  // お腹で滑る（滑る坂。数字は SLD）：体ごと前へ倒してお腹を坂につけ、ヒレを横へ広げ、足をうしろへそろえる。武器はしまい、起き上がったらポンと出す。
  // 姿勢は今の形から寄せていく（倒れこみ・起き上がり）。体の高さと前後は、そのときの傾きから毎回求める：お腹が坂にふれ、体のまん中は立っていた所の上に来る。
  // 坂の向きは自分の向きの座標で持つ（坂をななめに下っても体が坂にそう）。動かしている間は true を返す（ふだんの anim は動かさない）
  slideAnim(dt, spd) {
    const cr = this.crawl && !this.sld && this.sldT <= 0;   // ほふく（低い隙間）：平らな床でお餅の形になり、頭を起こして前を向き、ヒレで床をかいて進む（数字は CRW）
    const on = this.alive && this.state === 'idle' && !!(this.sld || this.sldT > 0 || cr) && !isMenu();
    if (!on && !this.slOn) return false;
    if (!this.slOn) this.slideBegin();
    if (on) this.slCr = cr;   // 起き上がりの間は、最後の形（滑る・ほふく）からもどす
    const C = this.slCr;
    // 起き上がり：up 秒で寄せきって、ふだんの anim へもどす（当たってひるんだときは半分の時間）
    this.slK = on ? 1 : this.slK - dt / (this.state === 'idle' ? SLD.up : SLD.up / 2);
    if (this.slK <= 0) { this.slideEnd(); return false; }
    const p = this.p, m = p.model, k = 1 - Math.exp(-dt * (on ? SLD.in : SLD.out));
    for (const w of [p.wpn, p.off, p.cell, p.barrier, p.clip]) if (w) w.visible = false;   // 武器・盾・弾倉・ガードの膜（とちゅうで持ち替えても出さない）
    // 坂の向き（自分の向きの座標）と、曲がる量（スティックのよこ）
    const N = this.slN, W = cr ? _sUp : this.sldNw, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    N.lerp(_sv.set(W.x * cy - W.z * sy, W.y, W.x * sy + W.z * cy), Math.min(1, dt * 10)).normalize();
    const D = this.sldDir, mv = this.inMv;
    // ほふく：かいた回数は進んだ道のりから（ヒレが床の上ですべらない）。mk 動いているか（体のゆれ・表情）。sd 右のヒレで引いている（+1）・左（-1）
    if (cr) this.crP += spd * dt / CRW.stride;
    this.crMv = cr && spd > .3 ? Math.min(1, this.crMv + dt * 6) : Math.max(0, this.crMv - dt * 4);
    this.crK = on && cr ? Math.min(1, this.crK + dt / .15) : 0;
    const mk = this.crMv, sd = Math.cos((this.crP - CRW.duty / 2) * Math.PI * 2);
    this.slB += ((on && mv && !cr ? clamp(mv.x * D.z - mv.z * D.x, -1, 1) : 0) - this.slB) * Math.min(1, dt * 8);
    // 体：model を坂の面にそわせ、sl で前へ倒し（lean）、曲がる向きへ体をかたむける（体の長い軸のまわり）。小さくゆれる。ほふくは引いた方へかたむける
    if (on) { _sq1.setFromUnitVectors(_sUp, N); _sq2.setFromEuler(_sE.set(cr ? CRW.lean : SLD.lean, cr ? sd * CRW.roll * mk : -this.slB * SLD.bank + Math.sin(clock * 5.5) * .04, 0)); }
    else { _sq1.identity(); _sq2.identity(); }
    m.quaternion.slerp(_sq1, k); p.sl.quaternion.slerp(_sq2, k);
    // お餅のつぶれ（2026-12-19 作り直し）：坂の面にそって体ごと低く・横に広くつぶす（model の大きさ。坂の面の向きなので、倒した体がななめに縮まない）。
    // 乗った瞬間は ばねで つぶれすぎてから もどる（ぽよん）。滑っている間も小さくぷるぷる。起き上がりは すっともどす。ほふくも同じ形（CRW.sq）で、引くたびに前後に のびちぢみ
    if (on) { this.slMv += ((1 - this.slM) * SLD.mk - this.slMv * SLD.md) * dt; this.slM += this.slMv * dt; }
    else { this.slM -= this.slM * k; this.slMv = 0; }
    const SQ = C ? CRW.sq : SLD.sq, mq = this.slM + (on && !cr ? Math.sin(clock * SLD.jig[0]) * SLD.jig[1] * clamp(this.sldV / 6, 0, 1) : 0);
    // ほふくで止まっているときは、ゆっくり息をする（体が少しふくらむ）
    const br = on && cr ? (1 - mk) * this.crK * (.5 - .5 * Math.cos(clock * CRW.br[0])) * CRW.br[1] : 0;
    m.scale.set((1 + (SQ[0] - 1) * mq) * (1 + br * .6), (1 + (SQ[1] - 1) * mq) * (1 + br), (1 + (SQ[2] - 1) * mq) * (C ? 1 + Math.sin(this.crP * Math.PI * 4) * CRW.surge * mk : 1));
    this.squash(dt, on && cr ? CRW.dsq : 0);
    const ts = p.torso.scale;
    // 体の骨：お腹は坂（床）につけたまま、頭を起こして前を向く（起き上がりで 0 へもどす）。ほふくは引いた方へ頭を少し向ける
    this.slBd += ((on ? 1 : 0) - this.slBd) * k;
    const BD = C ? CRW.bd : SLD.bd;
    this.crHu += ((on && cr ? (1 - mk) * CRW.hu : 0) - this.crHu) * Math.min(1, dt * 5);   // 止まると頭をもう少し起こして前を見る
    if (this.slBd > 1e-3) bendBody(p, BD * this.slBd, 0, 0, 0);
    // 坂にいちばん近い体の点：点 v（sl の座標）の坂からの高さは N・(model の向き × つぶし × sl の向き × v) なので、N を sl の座標へもどして測る
    _sv.copy(N).applyQuaternion(_sq2.copy(m.quaternion).invert()).multiply(m.scale).applyQuaternion(_sq2.copy(p.sl.quaternion).invert());
    const lo = slideLow(_sv, ts.x, ts.y, ts.z, p, true);
    // 体のまん中（立っていた所の上）が、傾けた・つぶした分だけずれたのを坂にそって戻し、お腹が坂にふれる高さへ上げる
    _sc.set(0, PEN_LIFT + .75 * ts.y, 0); _sv.copy(_sc).applyQuaternion(p.sl.quaternion).multiply(m.scale).applyQuaternion(m.quaternion).sub(_sc); _sv.addScaledVector(N, -_sv.dot(N));
    m.position.copy(N).multiplyScalar(Math.max(0, -lo)).sub(_sv);
    // 頭：つぶさずに起こして前を向く（ほふくは引いた方へ少し向く。止まると少し起こす。滑るときは 曲がる向きへかたむける）
    if (this.slBd > 1e-3) { const H = C ? CRW.hd : SLD.hd; holdHead(p, C ? Object.assign(_hd, H, { p: H.p + this.crHu, y: H.y + Math.abs(sd) * .02 * mk + br * .6 }) : Object.assign(_hd, H, { y: H.y + (on ? Math.sin(clock * SLD.jig[0]) * SLD.jig[1] * .5 * clamp(this.sldV / 6, 0, 1) : 0) }), C ? sd * CRW.yaw * mk : -this.slB * .3, C ? 0 : -this.slB * SLD.bank * .8, this.slBd); }
    // ヒレ：横へ広げて少しうしろへ流し、白い外側を上に向ける（曲がる側のヒレを下げる）。起き上がりは下ろした形（武器を持つ前の形）へ。ほふくは crawlFlips
    const two = !!WT[this.wt].two;
    if (on && cr) this.crawlFlips(k, mk);
    else for (const F of p.flips) {
      const pv = F.pivot, s = F.s, sh = !on && two ? G2.sh : null;
      pv.position.lerp(_sv.set(sh ? sh[0] * s : .47 * s, sh ? sh[1] : .9, sh ? sh[2] : .02), k); pv.scale.lerp(_sOne, k);
      if (C && !on) {   // ほふくで 0 にしたヒレの開きと、中ほどの曲げをもどす
        pv.children[0].rotation.z += ((two ? 0 : F.spread * s) - pv.children[0].rotation.z) * k;
        if (this.crB) bendFlip(p, F, this.crB[s < 0 ? 0 : 1] * this.slBd);
      }
      if (on) {
        const sz = pv.children[0].rotation.z, cz = Math.cos(sz), szn = Math.sin(sz), ci = Math.cos(.55), si = Math.sin(.55);
        // 今のヒレの形（付け根の座標）：a1 手へ向かう向き・a2 内側（ベージュ）の向き → 体の座標の b1（広げる向き）・b2（お腹の方）へ
        _sa1.set(szn, -cz, 0); _sa2.set(-s * ci * cz, -s * ci * szn, si); _sa3.crossVectors(_sa1, _sa2);
        _sb1.set(SLD.fl[0] * s, SLD.fl[1] - this.slB * s * SLD.rud + Math.sin(clock * 6 + s) * .04, SLD.fl[2]).normalize();
        _sb2.set(0, -1, 0).addScaledVector(_sb1, _sb1.y).normalize(); _sb3.crossVectors(_sb1, _sb2);
        _sm1.makeBasis(_sb1, _sb2, _sb3).multiply(_sm2.makeBasis(_sa1, _sa2, _sa3).transpose()); _sq1.setFromRotationMatrix(_sm1);
        _sq1.premultiply(_sq2.setFromEuler(_he.set(_hd.p || 0, -this.slB * .3, -this.slB * SLD.bank * .8, 'YXZ')).invert());   // fl は坂の面の座標。ヒレの付け根は頭についていくので、頭の向きの分をもどす
      } else _sq1.identity();
      pv.quaternion.slerp(_sq1, k);
    }
    // 足：うしろへそろえて足の裏を上へ。速いときは小さくぱたぱた。ほふくは、反対のヒレで引いている間に けり出す
    const kick = on && !cr ? SLD.kick * clamp(this.sldV / 8, 0, 1) : 0;
    p.feet.forEach((f, i) => {
      const s = i ? 1 : -1, P = f.position, R = f.rotation;
      let kx = Math.sin(clock * 13 + i * Math.PI) * kick;
      if (on && cr) {   // 右足（i 0）は左のヒレ（かく回数 +0.5）と、左足は右のヒレと いっしょに
        const u = (((this.crP + (i ? 0 : .5)) % 1 + 1) % 1) / CRW.duty; kx = u < 1 ? Math.sin(Math.PI * u) * CRW.kick * mk : 0;
        if (u < 1 && this.crFt && this.crFt[i] < .5 && u >= .5 && mk > .5 && !this.hidden) this.crDust(s * .2, -.55, 2);
        (this.crFt || (this.crFt = [1, 1]))[i] = u;
      }
      P.x += ((on ? SLD.ft[0] : .26) * s - P.x) * k; P.y += ((on ? SLD.ft[1] : 0) - P.y) * k; P.z += ((on ? SLD.ft[2] : .12) - P.z) * k;
      R.x += ((on ? SLD.fr[0] + kx : 0) - R.x) * k; R.y += ((on ? SLD.fr[1] : .5) * s - R.y) * k; R.z += -R.z * k;
    });
    // しっぽ：うしろ下を向いているので、寝ると背中から上へとがる。足の方へ流す
    if (!_sTail.userData.ok) { orient(_sTail, SLD.tail[0], SLD.tail[1], SLD.tail[2]); _sTail.userData.ok = 1; }
    p.tail.quaternion.slerp(on ? _sTail.quaternion : p.tail.userData.q0, k);
    this.face(dt); SPK.look(this, dt); scopeFx(this); this.tint(dt);
    // 速いときは、お腹の下から小さな砂ぼこり
    if (on && this.ground && this.sldV > 5 && !this.hidden && Math.random() < dt * 12) {
      const q = this.pos.clone().addScaledVector(D, .15).add(_sv.set(rnd(-.3, .3), .05, rnd(-.3, .3)));
      particle(q, 0xf4ecdc, V3(-D.x * 1.2 + rnd(-.5, .5), rnd(.4, 1), -D.z * 1.2 + rnd(-.5, .5)), rnd(.25, .4), rnd(.06, .1), 0);
    }
    return true;
  }
  // ほふくのヒレ（数字は CRW）：左右かわりばんこに、ななめ前・外の床につき（中ほどの骨で先を床へ曲げる）、体が進む分だけうしろへ（床の上ですべらない）。
  // うしろまで来たら浮かせて、外へ回しながら前へもどす。ねらう所は自分の座標（足もとの床が 0）で決め、頭の骨についていく組 up の座標へなおして向ける（はしごと同じやり方）
  crawlFlips(k, mk) {
    const p = this.p, K = CRW, bB = p.bc.parent, ch = [p.sl, p.torso, bB, p.bc, p.bh, p.up];
    p.model.updateMatrix(); _lm.copy(p.model.matrix); for (const o of ch) { if (o.matrixAutoUpdate) o.updateMatrix(); _lm.multiply(o.matrix); }
    _lm.invert();
    _cd.set(0, -1, 0).transformDirection(_lm);   // 下（床の方）：ヒレの内側（ベージュ）を向ける＝白い外側が上
    const ci = Math.cos(.55), si = Math.sin(.55), kk = this.crK < 1 ? k : 1, r = 1 - mk;   // r 止まっている（両方のヒレを前へそろえてつく）
    if (!this.crB) this.crB = [0, 0];
    p.flips.forEach((F, i) => {
      const pv = F.pivot, sp = pv.children[0], s = F.s, ph = ((this.crP + i * .5) % 1 + 1) % 1, Dt = K.duty;
      pv.position.lerp(_sv.set(K.sh[0] * s, K.sh[1], K.sh[2]), k); sp.rotation.z -= sp.rotation.z * k;
      let x = s * K.w, y = K.ty, z, b = K.fb;
      if (ph < Dt) z = K.zf - ph * K.stride;   // 床についている：体が進む分だけうしろへ
      else { const v = (ph - Dt) / (1 - Dt), e = ease(v), a = Math.sin(Math.PI * v); z = K.zf - Dt * K.stride * (1 - e); y += K.lift * a; x += s * K.arc * a; b *= 1 - a; }   // 浮かせて前へ
      // 止まる・動き出す：つく所へ浮かせて運ぶ（床の上ですべらせない）
      if (r > 0) { x += (s * K.rest[0] - x) * r; z += (K.rest[1] - z) * r; y += (K.ty - y) * r + (ph < Dt ? K.lift * .7 * Math.sin(Math.PI * r) : 0); b += (K.fb - b) * r; }
      this.crB[i] = b;
      if (this.crPh && this.crPh[i] > ph && mk > .5 && !this.hidden) this.crDust(x, z, 3);   // ついた所に砂ぼこり
      _lp.set(x, y, z).applyMatrix4(_lm).sub(pv.position);
      const Ln = _lp.length(); _sb1.copy(_lp).divideScalar(Ln || 1);
      const sz = sp.rotation.z, cz = Math.cos(sz), szn = Math.sin(sz);
      _sa1.set(szn, -cz, 0); _sa2.set(-s * ci * cz, -s * ci * szn, si); _sa3.crossVectors(_sa1, _sa2); _sm2.makeBasis(_sa1, _sa2, _sa3).transpose();
      _sb2.copy(_cd).addScaledVector(_sb1, -_cd.dot(_sb1)); if (_sb2.lengthSq() < 1e-4) _sb2.set(0, 0, 1); _sb2.normalize(); _sb3.crossVectors(_sb1, _sb2);
      _cq.setFromRotationMatrix(_sm1.makeBasis(_sb1, _sb2, _sb3).multiply(_sm2));
      pv.quaternion.slerp(_cq, kk);
      pv.scale.set(pv.scale.x + (1 - pv.scale.x) * k, pv.scale.y + (clamp(Ln / CLB.reach, .8, K.st) - pv.scale.y) * kk, pv.scale.z + (1 - pv.scale.z) * k);
      bendFlip(p, F, b * this.slBd);
    });
    this.crPh = [((this.crP % 1) + 1) % 1, (((this.crP + .5) % 1) + 1) % 1];
  }
  // ほふくの砂ぼこり：自分の座標 (x, 0, z) の床から n こ
  crDust(x, z, n) {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), q = V3(this.pos.x + x * cy + z * sy, this.pos.y + .04, this.pos.z - x * sy + z * cy);
    for (let j = 0; j < n; j++) particle(q.clone().add(V3(rnd(-.08, .08), 0, rnd(-.08, .08))), 0xf4ecdc, V3(rnd(-.5, .5) - sy * .3, rnd(.3, .7), rnd(-.5, .5) - cy * .3), rnd(.25, .4), rnd(.05, .08), 0);
  }
  // 滑り始め：お腹からポン（体が少しつぶれる）。グローブで伸ばしたヒレは元の長さに
  slideBegin() {
    if (this.flA) { this.p.model.rotation.x -= this.flA; this.p.model.position.z -= this.flZ; } this.flA = this.flZ = 0; this.flipT = -1;   // はね台の1回転の途中なら やめる
    this.slOn = true; this.slK = 1; this.slB = 0; this.slBd = 0; this.slM = 0; this.slMv = SLD.pop; this.crP = this.crP || 0; this.crMv = this.crK = this.crHu = 0; this.crPh = this.crFt = this.crB = null;
    for (const F of this.p.flips) flipExt(F, 1);
    this.sqv -= 1.4; sfx('dodge', this, .5);
  }
  // 起き上がり（滑り終わり）：体・足・ヒレの付け根を元にもどし、武器を持ち直す（持ち替えと同じポン。quiet なら音とポンなし）
  slideEnd(quiet) { this.slOn = false; this.slK = 0; this.slB = 0; this.slBd = 0; this.slM = this.slMv = 0; this.restPose(quiet); }
  // 地形の動きのモーション（お腹で滑る・よじ登り）のあと：体・足・ヒレの付け根・しっぽを元にもどし、武器を持ち直す（持ち替えと同じポン。quiet なら音とポンなし）
  restPose(quiet) {
    const p = this.p, m = p.model;
    m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); p.sl.quaternion.identity(); unbend(p);
    p.feet.forEach((f, i) => { const s = i ? 1 : -1; f.position.set(.26 * s, 0, .12); f.rotation.set(0, .5 * s, 0); });
    for (const F of p.flips) { F.pivot.rotation.set(0, 0, 0); F.pivot.scale.set(1, 1, 1); }
    p.tail.quaternion.copy(p.tail.userData.q0);
    setTwo(p, !!WT[this.wt].two);   // ヒレの付け根・開き・のび（両手持ちは柄をつかむ形へ）
    if (p.glove || p.dual) p.lf.children[0].rotation.z = p.flips[0].spread;   // 双剣・グローブの左のヒレの開きは右とそろえる（setWeapon と同じ）
    for (const w of [p.wpn, p.off]) if (w) w.visible = true;
    if (!quiet) { this.popAt = clock; this.sqv += 1.4; sfx('equip', this, .45); }
  }
  // よじ登り（数字は CLB。位置の動きは terrMove）：両方のヒレを縁へのばしてつき、体を引き上げながら前へ倒して（縁に入らない分まで）お腹を縁にのせる。足は壁をパタパタける。
  // 縁をこえるときは体を起こしながら（縁の上に出た所はめりこまない高さへ上げる）、ヒレを縁からはなして横へ広げ、足をそろえて立つ。
  // 武器はしまい、立ったらポンと出す（お腹で滑るのと同じ）。途中で当たって落ちたら、すぐ元の姿にもどす。動かしている間は true を返す（ふだんの anim は動かさない）
  climbAnim(dt) {
    const C = this.clb;
    if (!C || !this.alive) {
      if (this.clOn) { if (this.lad && this.alive) { this.clOn = false; this.clF = null; } else this.climbEnd(); }   // 上から下りて はしごにつかまった：形のまま はしごのモーションへ
      return false;
    }
    if (!this.clOn) this.climbBegin();
    const p = this.p, m = p.model, K = CLB, k = clbK(C);
    for (const w of [p.wpn, p.off, p.cell, p.barrier, p.clip]) if (w) w.visible = false;
    // 体の伸び縮み：かがむ → 引き上げる間は伸びる → 元にもどる（着地で少しつぶれる）
    this.squash(dt, k < K.a ? K.crouch : k < K.b ? K.str : 0);
    const ts = p.torso.scale, sx = ts.x, sy = ts.y, cy = Math.cos(C.fy), sn = Math.sin(C.fy);
    // 縁：自分の前へ E の所に縁、自分の足もとから T 上に縁の上の面（上から下りるときに ふり返っている間も、縁の方の向き fy で測る）
    const E = C.e - ((this.pos.x - C.x0) * sn + (this.pos.z - C.z0) * cy), T = C.y1 - this.pos.y, Eb = E - (C.ld || 0);   // Eb：体を合わせる面（はしごの上なら はしごの前の面。ヒレは縁 E へ）
    // 体の前への倒れ：上がる間に前へ倒していく。お腹が壁に入る分は体をうしろへ逃がす（bk。ヒレでぶらさがって、足の方がうしろへふれる）。
    // うしろへ逃がしきれない分は倒さない。縁をこえたら起こしていき、縁の上に出た所が上の面に入らないように上げる（lift）
    let th, bk, lift = 0;
    if (C.rev && C.th === undefined) {   // 上から下りる：縁の高さまで下りた所（b）の倒れを先に求めておく（そこへ向けて倒していく）
      let lo = 0, hi = K.pull;
      const e0 = C.e - (C.ld || 0);
      if (clbIn(hi, e0, 0, sx, sy) > K.back) for (let i = 0; i < 7; i++) { const md = (lo + hi) / 2; if (clbIn(md, e0, 0, sx, sy) <= K.back) lo = md; else hi = md; }
      else lo = hi;
      C.th = lo; C.bk = clbIn(lo, e0, 0, sx, sy);
    }
    if (k < K.b) {
      const want = K.lean0 + (K.pull - K.lean0) * ease(clamp((k - K.a) / (K.b - K.a), 0, 1));
      let lo = 0, hi = want;
      if (clbIn(hi, Eb, T, sx, sy) > K.back) for (let i = 0; i < 7; i++) { const md = (lo + hi) / 2; if (clbIn(md, Eb, T, sx, sy) <= K.back) lo = md; else hi = md; }
      else lo = hi;
      th = C.th = lo; bk = C.bk = clbIn(th, Eb, T, sx, sy);
    } else {
      const r = 1 - ease(clamp((k - K.b) / (K.land - K.b), 0, 1));
      th = (C.th || 0) * r; bk = (C.bk || 0) * r; lift = clbLift(th, Eb + bk, sx, sy);
    }
    m.rotation.set(th, 0, 0); m.position.set(0, lift, -bk);
    if (C.rev && C.t < TERR.turn) m.position.y += .14 * Math.sin(Math.PI * C.t / TERR.turn);   // ふり返る：ぴょん
    // 始め（ヒレを縁へのばす間）は、始めの体の形（はしごの上なら はしごの形）から寄せる
    const wB = !C.rev && k < K.a && C.m0 ? ease(clamp(k / K.a, 0, 1)) : 1;
    if (wB < 1) { m.position.lerpVectors(C.m0.p, m.position, wB); m.rotation.x = C.m0.rx + (th - C.m0.rx) * wB; m.rotation.z = C.m0.rz * (1 - wB); }
    const c = Math.cos(th), s = Math.sin(th);
    // ヒレ：始めの形 → 縁へのばしてつく（a）→ そのまま縁を押す（付け根から縁の点へ向け、届かなければ 1.45倍までのばす）→ はなして横へ広げる（fr〜land）→ 下ろす（立つ）
    // 内側（ベージュ）は縁の面へ向ける。始めの形は武器ごとにちがうので、ふだんの付け根・開きへ寄せていく。立つときは武器を持つ前の形（両手持ちは柄を持つ所）へ
    const two = !!WT[this.wt].two, wIn = C.rev ? 1 : ease(clamp(k / K.a, 0, 1)), wOut = ease(clamp((k - K.fr) / (K.land - K.fr), 0, 1)), wRest = ease(clamp((k - K.land) / (1 - K.land), 0, 1));
    _cd.set(0, -c, s);   // 下の向き（体の座標）
    p.flips.forEach((F, i) => {
      const pv = F.pivot, sp = pv.children[0], fs = F.s, B = this.clF[i];
      const z1 = two ? 0 : i && (p.glove || p.dual) ? p.flips[0].spread : F.spread * fs;   // 立ったときの開き（restPose と同じ）
      _sv.set(.47 * fs, .9, .02);
      // 上から下りるとき（rev）は、立った形が始めの形（B）なので、B から横へ広げていく
      if (k < K.a) pv.position.lerpVectors(B.p, _sv, wIn);
      else if (k >= K.land && C.rev) pv.position.lerpVectors(_sv, B.p, wRest);
      else if (k < K.land || !two) pv.position.copy(_sv);
      else pv.position.lerp(_sc.set(G2.sh[0] * fs, G2.sh[1], G2.sh[2]), wRest);
      sp.rotation.z = k < K.a ? B.z * (1 - wIn) : k < K.land ? 0 : (C.rev ? B.z : z1) * wRest;
      // 縁につく点（自分の座標 → 体の座標 → 胴の座標）。付け根からの向き b1 と長さ L
      const py = T - lift, pz = E + K.in + bk;
      _sb1.set(fs * K.w / sx, (py * c + pz * s - PEN_LIFT) / sy, (-py * s + pz * c) / sx).sub(pv.position);
      const L = _sb1.length(); _sb1.divideScalar(L || 1);
      const sIK = clamp(L / K.reach, .8, K.stretch);
      // 今のヒレ（開き 0）：a1 手へ向かう向き・a2 内側（ベージュ）の向き → b1・b2（下の向き）へ
      const ca = Math.cos(.55), sa = Math.sin(.55);
      _sa1.set(0, -1, 0); _sa2.set(-fs * ca, 0, sa); _sa3.crossVectors(_sa1, _sa2); _sm2.makeBasis(_sa1, _sa2, _sa3).transpose();
      const basis = (b1, q) => {
        _sb2.copy(_cd).addScaledVector(b1, -_cd.dot(b1)); if (_sb2.lengthSq() < 1e-4) _sb2.set(-fs, 0, 0); _sb2.normalize(); _sb3.crossVectors(b1, _sb2);
        return q.setFromRotationMatrix(_sm1.makeBasis(b1, _sb2, _sb3).multiply(_sm2));
      };
      basis(_sb1, _cq);
      let q = _cq, sc = sIK;
      if (k < K.a) { q = _cq2.copy(B.q).slerp(_cq, wIn); sc = B.sy + (sIK - B.sy) * wIn; }
      else if (k >= K.fr) {
        basis(_clv.set(fs * K.fl[0], K.fl[1], K.fl[2]).normalize(), _cq2);   // 横へ広げる（白い外側を上へ）
        if (k < K.land) { q = _cq.slerp(_cq2, wOut); sc = sIK + (1 - sIK) * wOut; }
        else { q = _cq2.slerp(C.rev ? B.q : _cI, wRest); sc = C.rev ? 1 + (B.sy - 1) * wRest : 1; }
      }
      pv.quaternion.copy(q); pv.scale.set(1, sc, 1);
    });
    // 足：上がる間は壁をパタパタける（かわりばんこに上げて、つま先を上下）。体が前へ倒れた分は少し起こす。縁をこえたら、そろえて立つ
    const kw = ease(clamp((k - K.a * .5) / K.a, 0, 1)) * (1 - ease(clamp((k - K.b) / (K.land - K.b), 0, 1)));
    p.feet.forEach((f, i) => {
      const fs = i ? 1 : -1, ph = C.t * K.kick[0] * Math.PI * 2 + i * Math.PI, up = Math.max(0, Math.sin(ph)), rx = -th * (k < K.b ? .6 : 1) - K.kick[2] * Math.sin(ph) * kw;
      let fy = K.kick[1] * up * kw; const fz = .12 + .06 * kw;
      // 縁の上に出た足（つま先まで）は、上の面に入らないように上げる（体が前へ倒れている分）
      if (k >= K.b && fz * c + fy * s + .25 - bk > Eb) { const lo = lift + fy * c - fz * s + footLow(i, th + rx); if (lo < 0) fy -= lo / c; }
      f.position.set(.26 * fs, fy, fz); f.rotation.set(rx, .5 * fs, 0);
      if (wB < 1) { const F0 = C.ft0[i]; f.position.lerpVectors(F0.p, f.position, wB); f.rotation.set(F0.r.x + (rx - F0.r.x) * wB, F0.r.y + (.5 * fs - F0.r.y) * wB, F0.r.z * (1 - wB)); }
    });
    // しっぽ：上がる間は小さくふる
    p.tail.quaternion.copy(p.tail.userData.q0).premultiply(_cq.setFromAxisAngle(_sUp, Math.sin(C.t * K.tail[0] * Math.PI * 2) * K.tail[1] * kw));
    // ヒレが縁についた（パタン）・着地：小さな砂ぼこりと音
    if (C.k0 < K.a && k >= K.a && !this.hidden) {
      for (const fs of [-1, 1]) puff(_clv.set(this.pos.x + fs * K.w * cy + (E + K.in) * sn, C.y1 - .1, this.pos.z - fs * K.w * sn + (E + K.in) * cy), 0xe8d2ad, 2);
      sfx('step', this, .6);
    }
    if (C.k0 < K.land && k >= K.land) { this.sqv -= 1.6; if (!this.hidden) puff(this.pos, 0xe8d2ad, 3); sfx('step', this, .5); }
    // 上から下りる：ふり返って着地・ヒレを縁についた
    if (C.rev && C.t - dt < TERR.turn && C.t >= TERR.turn) { this.sqv -= 1.2; sfx('step', this, .5); }
    if (C.rev && C.k0 > K.fr && k <= K.fr && !this.hidden) {
      for (const fs of [-1, 1]) puff(_clv.set(this.pos.x + fs * K.w * cy + (E + K.in) * sn, C.y1 - .1, this.pos.z - fs * K.w * sn + (E + K.in) * cy), 0xe8d2ad, 2);
      sfx('step', this, .6);
    }
    C.k0 = k;
    this.face(dt); SPK.look(this, dt); scopeFx(this); this.tint(dt);
    return true;
  }
  // よじ登り始め：始めのヒレの形をおぼえる（そこから縁へのばす）。グローブで伸ばしたヒレは元の長さに。お腹で滑っている途中なら起こしてから
  climbBegin() {
    this.flA = this.flZ = 0; this.flipT = -1;   // はね台の1回転の途中なら やめる（体の形はこちらで決める）
    if (this.slOn) this.slideEnd(true);
    if (this.ldOn) { this.ldOn = false; this.ldS = null; }   // はしごの上から：はしごの形のまま よじ登りへ（元の姿にもどさない）
    this.clOn = true;
    for (const F of this.p.flips) flipExt(F, 1);
    this.clF = this.p.flips.map(F => ({ q: F.pivot.quaternion.clone(), p: F.pivot.position.clone(), sy: F.pivot.scale.y, z: F.pivot.children[0].rotation.z }));
    const m = this.p.model, C = this.clb;   // 始めの体と足（そこから寄せる。はしごの上から乗るときに飛ばないように）
    C.m0 = { p: m.position.clone(), rx: m.rotation.x, rz: m.rotation.z }; C.ft0 = this.p.feet.map(f => ({ p: f.position.clone(), r: f.rotation.clone() }));
  }
  // よじ登り終わり（立った・当たって落ちた）：元の形にもどして武器を持ち直す（ポン。quiet なら音とポンなし）
  climbEnd(quiet) { this.clOn = false; this.clF = null; this.restPose(quiet); }
  // はしご（数字は LAD。位置の動きは terrMove）：お腹を はしごにつけ、ヒレを左右かわりばんこに上へのばして段にかけ、反対の足を段にのせる（よちよち少しゆれる）。
  // 下りるときは同じ動きの逆（ヒレを下へ）。止まると両方のヒレでつかまったまま足をぶらぶら。武器はしまい、はしごから下りたらポンと出す。
  // 上の床へ乗る所は よじ登りのモーション（climbBegin が はしごの形を引きつぐ）。動かしている間は true を返す（ふだんの anim は動かさない）
  ladderAnim(dt) {
    const L = this.lad;
    if (!L || !this.alive) { if (this.ldOn) this.ladderEnd(); return false; }
    if (!this.ldOn) this.ladderBegin();
    const p = this.p, m = p.model, K = LAD, S = this.ldS, c = L.c;
    for (const w of [p.wpn, p.off, p.cell, p.barrier, p.clip]) if (w) w.visible = false;
    S.k = Math.min(1, S.k + dt / K.in); const wIn = ease(S.k);
    // 登り下りの向き（止まると mv が減っていく：表情・しっぽ・足のぶらぶら）
    const dy = this.pos.y - S.py; S.py = this.pos.y;
    if (Math.abs(dy) > 1e-4) { S.dir = Math.sign(dy); S.mv = .2; } else S.mv = Math.max(0, S.mv - dt);
    this.squash(dt, S.mv > 0 ? .03 : .012 * Math.sin(clock * 3));
    // はしごの前の面：自分の前へ E。ヒレをつかむ柱：体のまん中から gx（柱の外側）
    toLocal(c, this.pos.x, this.pos.z); const E = -c.hd - LZ, gx = clamp(c.hw + .03, K.w[0], K.w[1]);
    const yLo = c.ba + .15, yHi = c.h - .05, rel0 = this.pos.y + K.sh;
    // ヒレ：つかんでいる方が lo まで下がったら（下りるときは hi まで上がったら）、もう片方がつかんでいれば はなして、体について hi（lo）へのばす。反対の足も段を上げる
    for (let i = 0; i < 2; i++) {
      const H = S.h[i], O = S.h[1 - i];
      if (H.u < 1) { H.u = Math.min(1, H.u + dt / K.rt); if (H.u >= 1) H.y = clamp(rel0 + H.to, yLo, yHi); continue; }
      if (O.u < 1 || S.k < 1) continue;
      const rel = H.y - rel0;
      let to = null;
      if (S.dir > 0 && rel < K.lo && O.y >= H.y && H.y < yHi - .01) to = K.hi;
      else if (S.dir < 0 && rel > K.hi && O.y <= H.y && H.y > yLo + .01) to = K.lo;
      if (to === null) continue;
      if (Math.abs(O.y - H.y) < .15) to = (K.lo + K.hi) / 2;   // 両方が同じくらいの高さ（上から下りてきた所など）：半分だけのばして、かわりばんこにもどす
      H.fy = H.y; H.fx = H.x; H.fz = H.z; H.to = to; H.u = 0;
      const F = S.f[1 - i]; F.u = 0; F.f0 = F.r; F.y = S.dir > 0 ? this.pos.y + K.ft[0] + .2 : -Infinity;
    }
    // 体：少し前へ倒し、お腹（と頭の装備）が はしごの前の面にふれるところまで寄せる。上のヒレの方へ少しかたむける。ヒレをのばす間は少し下がる（よいしょ）
    const th = S.rx0 * (1 - wIn) + K.lean * wIn;
    let front = 0; {
      const cs = Math.cos(th), sn = Math.sin(th), ts = p.torso.scale;
      for (const b of sldPts()) { const Z = (PEN_LIFT + b[1] * ts.y) * sn + b[2] * ts.x * cs; if (Z > front) front = Z; }
      for (let j = 0; j < S.gp.length; j += 2) { const Z = (PEN_LIFT + S.gp[j] * ts.y) * sn + S.gp[j + 1] * ts.x * cs; if (Z > front) front = Z; }
    }
    S.rz += (K.sway * clamp((S.h[0].y - S.h[1].y) / (K.hi - K.lo), -1, 1) - S.rz) * Math.min(1, dt * 12);
    const bob = S.mv > 0 ? -K.bob * Math.max(S.h[0].u < 1 ? Math.sin(Math.PI * S.h[0].u) : 0, S.h[1].u < 1 ? Math.sin(Math.PI * S.h[1].u) : 0) : 0;
    m.rotation.set(th, 0, S.rz);
    m.position.set(S.m0.x * (1 - wIn), S.m0.y * (1 - wIn) + bob, S.m0.z * (1 - wIn) + (E - K.gap - front) * wIn);
    m.updateMatrix(); p.torso.updateMatrix(); _lm.multiplyMatrices(m.matrix, p.torso.matrix).invert();
    _cd.set(0, 0, 1).transformDirection(_lm);   // はしごの向き（胴の座標）：ヒレの内側（ベージュ）を向ける
    const ca = Math.cos(.55), sa = Math.sin(.55);
    p.flips.forEach((F, i) => {
      const pv = F.pivot, sp = pv.children[0], fs = F.s, B = S.f0[i], H = S.h[i];
      _sv.set(.47 * fs, .9, .02);
      if (S.k < 1) { pv.position.lerpVectors(B.p, _sv, wIn); sp.rotation.z = B.z * (1 - wIn); } else { pv.position.copy(_sv); sp.rotation.z = 0; }
      // つく点（自分の座標）：柱の前の面の少し奥。のばしている間は、はなした所から体についた次の所へ、はしごから少しはなして弧をえがく
      const tx = fs * gx, tz = E + K.tip;
      if (H.u < 1) {
        const e = ease(H.u), arc = Math.sin(Math.PI * H.u);
        _lp.set(H.fx + (tx - H.fx) * e + fs * K.arc[1] * arc, (H.fy - this.pos.y) * (1 - e) + clamp(rel0 + H.to, yLo, yHi) * e - this.pos.y * e, H.fz + (tz - H.fz) * e - K.arc[0] * arc);
      } else _lp.set(tx, H.y - this.pos.y, tz);
      H.x = _lp.x; H.z = _lp.z;
      _sb1.copy(_lp).applyMatrix4(_lm).sub(pv.position);
      const Ln = _sb1.length(); _sb1.divideScalar(Ln || 1);
      const sIK = clamp(Ln / K.reach, .8, K.stretch);
      _sa1.set(0, -1, 0); _sa2.set(-fs * ca, 0, sa); _sa3.crossVectors(_sa1, _sa2); _sm2.makeBasis(_sa1, _sa2, _sa3).transpose();
      _sb2.copy(_cd).addScaledVector(_sb1, -_cd.dot(_sb1)); if (_sb2.lengthSq() < 1e-4) _sb2.set(0, 0, 1); _sb2.normalize(); _sb3.crossVectors(_sb1, _sb2);
      _cq.setFromRotationMatrix(_sm1.makeBasis(_sb1, _sb2, _sb3).multiply(_sm2));
      if (S.k < 1) { pv.quaternion.copy(B.q).slerp(_cq, wIn); pv.scale.set(1, B.sy + (sIK - B.sy) * wIn, 1); }
      else { pv.quaternion.copy(_cq); pv.scale.set(1, sIK, 1); }
    });
    // 足：ヒレをのばすと反対の足を段へ上げ（つま先を上げて）、のせた足は体が上がると下へ。止まっていると ぶらぶら。つま先は はしごの前の面まで
    const ib = 1 - Math.min(1, S.mv / .2);
    p.feet.forEach((f, j) => {
      const fs = j ? 1 : -1, F = S.f[j];
      let r = clamp(F.y - this.pos.y, 0, K.ft[0]), up = 0;
      if (F.u < 1) { F.u = Math.min(1, F.u + dt / K.rt); const e = ease(F.u); up = Math.sin(Math.PI * F.u); r = F.f0 + (r - F.f0) * e + (S.dir > 0 ? 0 : .1 * up); }
      F.r = r;
      const rx = -th - K.ft[1] * up + ib * Math.sin(clock * K.idle[0] * Math.PI * 2 + j * Math.PI) * K.idle[1], ry = K.ft[2] * fs;
      const fz = E - K.gap - .24 - m.position.z;   // 足は体（model）についているので、寄せた分を引く
      f.position.set(.24 * fs, r, fz); f.rotation.set(rx, ry, 0);
      if (S.k < 1) { const F0 = S.ft0[j]; f.position.lerpVectors(F0.p, f.position, wIn); f.rotation.set(F0.r.x + (rx - F0.r.x) * wIn, F0.r.y + (ry - F0.r.y) * wIn, F0.r.z * (1 - wIn)); }
    });
    // しっぽ：登り下りの間は小さくふる
    const kw = Math.min(1, S.mv / .2);
    p.tail.quaternion.copy(p.tail.userData.q0).premultiply(_cq.setFromAxisAngle(_sUp, Math.sin(clock * K.tail[0] * Math.PI * 2) * K.tail[1] * kw));
    // ヒレが はしごについた：小さな音
    if (S.k0 < 1 && S.k >= 1) sfx('step', this, .5);
    S.k0 = S.k;
    this.face(dt); SPK.look(this, dt); scopeFx(this); this.tint(dt);
    return true;
  }
  // はしごにつかまる：始めのヒレの形と体の位置（はしごの前へ寄る前の所）をおぼえる（そこから はしごへ）。ヒレは右を高く・左を低く（高さを半分ずらす）。頭の装備の前の形もおぼえる（はしごに入らないように）。
  // グローブで伸ばしたヒレは元の長さに。お腹で滑っている途中なら起こしてから
  ladderBegin() {
    this.flA = this.flZ = 0; this.flipT = -1;   // はね台の1回転の途中なら やめる（体の形はこちらで決める）
    if (this.slOn) this.slideEnd(true);
    this.ldOn = true;
    const p = this.p, L = this.lad, c = L.c, K = LAD, cy = Math.cos(this.yaw), sn = Math.sin(this.yaw);
    for (const F of p.flips) flipExt(F, 1);
    const m0 = p.model.position.clone(), ox = L.ox || 0, oz = L.oz || 0;
    m0.x += ox * cy - oz * sn; m0.z += ox * sn + oz * cy;   // 寄る前の所（自分の座標）
    // 頭の装備の形（胴の座標の [高さ, 前]。前半分だけ・数を減らして）
    const gp = []; p.torso.updateMatrixWorld(true); _lm.copy(p.torso.matrixWorld).invert();
    p.head.traverseVisible(o => { if (!o.isMesh || o.userData.ol) return; const a = o.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 120)); _sm1.multiplyMatrices(_lm, o.matrixWorld);
      for (let i = 0; i < a.count; i += st) { _lp.fromBufferAttribute(a, i).applyMatrix4(_sm1); if (_lp.z > .1 && Math.abs(_lp.x) < .6) gp.push(_lp.y, _lp.z); } });
    const h = y => clamp(y, c.ba + .15, c.h - .05), y0 = h(this.pos.y + K.sh + K.hi - .05);   // 左右のヒレは高さを半分ずらす（上から下りてきて はしごの上で つかまるときも）
    this.ldS = { k: 0, k0: 0, py: this.pos.y, dir: 1, mv: 0, rz: p.model.rotation.z, rx0: p.model.rotation.x, m0, gp, ft0: p.feet.map(f => ({ p: f.position.clone(), r: f.rotation.clone() })),
      f0: p.flips.map(F => ({ q: F.pivot.quaternion.clone(), p: F.pivot.position.clone(), sy: F.pivot.scale.y, z: F.pivot.children[0].rotation.z })),
      h: [{ y: y0, u: 1, x: 0, z: 0 }, { y: Math.min(h(this.pos.y + K.sh + (K.lo + K.hi) / 2 - .05), y0 - (K.hi - K.lo) / 2), u: 1, x: 0, z: 0 }],
      f: [{ y: -Infinity, u: 1, r: 0, f0: 0 }, { y: -Infinity, u: 1, r: 0, f0: 0 }] };
  }
  // はしごから下りた（下に着いた・ジャンプや回避で手をはなした・当たって落ちた）：元の形にもどして武器を持ち直す（ポン。quiet なら音とポンなし）
  ladderEnd(quiet) { this.ldOn = false; this.ldS = null; this.restPose(quiet); }
  // つるされている（数字は HNG）：体はアームのゆれ（hng の ax・az。世界の向き）といっしょにかたむき、ヒレをばたばた、足をじたばた。武器はしまい、はなされたらポンと出す。
  hangAnim(dt) {
    const H = this.hng;
    if (!H || !this.alive) { if (this.hgOn) this.hangEnd(); return false; }
    const p = this.p, m = p.model, K = HNG;
    if (!this.hgOn) {
      if (this.slOn) this.slideEnd(true); if (this.clOn) this.climbEnd(true); if (this.ldOn) this.ladderEnd(true);
      this.flA = this.flZ = 0; this.flipT = -1; this.restPose(true); setTwo(p, false); p.lf.children[0].rotation.z = p.flips[0].spread; this.hgOn = true; this.sqv += 2.4;
    }
    for (const w of [p.wpn, p.off, p.cell, p.barrier, p.clip]) if (w) w.visible = false;
    const k = ease(clamp(H.t / K.in, 0, 1)), L = Math.hypot(H.ax, H.az), hard = Math.min(1, .55 + L * 1.2), a = clock * K.fq, b = clock * K.ff;
    // かたむき：ゆれの軸（世界）を自分の向きの座標へ。足もとを中心に回す（場所は動かす側が、アームの付け根から決めている）
    if (L > 1e-4) { const x = -H.az / L, z = H.ax / L, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw); m.quaternion.setFromAxisAngle(_sv.set(x * cy - z * sy, 0, x * sy + z * cy), L); } else m.quaternion.identity();
    m.position.set(0, 0, 0); this.squash(dt, K.str + .02 * Math.sin(a * .5));
    const f0 = (K.az + K.amp * hard * Math.sin(a)) * k, f1 = (K.az + K.amp * hard * Math.sin(a + 1.1)) * k;
    p.arm.rotation.set(-.2 * k, 0, f0 * p.ws); p.lf.rotation.set(-.2 * k, 0, f1);
    p.feet.forEach((f, i) => { const s = i ? 1 : -1, q = Math.sin(b + (i ? Math.PI : 0)); f.position.set(.24 * s, -K.ft * k + .05 * q * k, .12 + .16 * q * k); f.rotation.set((.35 - K.fk * q * hard) * k, .3 * s, 0); });
    bendBody(p, -.08 * k, (-.12 + .05 * Math.sin(b * .5)) * k);
    this.tint(dt); return true;
  }
  hangEnd(quiet) { this.hgOn = false; this.restPose(quiet); }
  // 勝利画面：武器と盾をしまう（見えなくする）。演出は全部の武器で同じ（武器が増えても作りなおさない。2026-12-17 作者）。
  // 両手持ち（大剣）のヒレの付け根と、左のヒレの開きを元にもどして右とそろえる（演出のヒレは左右の鏡うつしで動かす）
  stow() {
    const p = this.p;
    if (this.hgOn) this.hangEnd(true);
    if (this.slOn) this.slideEnd(true);
    if (this.clOn) this.climbEnd(true);
    if (this.ldOn) this.ladderEnd(true);
    for (const w of [p.wpn, p.off, p.cell, p.barrier]) if (w) w.visible = false;
    setTwo(p, false);
    p.lf.children[0].rotation.z = p.flips[0].spread;
  }
  // 勝利画面の演出。cerA：{ k：CER の名前, t：始まってからの時間（負の間は待つ）, sd：まん中の向き（左にいれば 1）, nofx：できごと（光・砂煙）を出さない }
  cerAnim(dt) {
    const p = this.p, m = p.model, A = this.cerA, t0 = A.t, t = (A.t += dt), D = CER[A.k];
    const P = Object.assign({}, CER_N, t > 0 ? D.pose(t, A) : null);
    if (P.bx === undefined) Object.assign(P, { bx: P.ax, by: P.ay, bz: P.az });   // 左のヒレを書いていなければ右の鏡うつし
    if (D.fx && t > 0 && !A.nofx) D.fx(this, Math.max(0, t0), t);
    // ヒレ：右（arm）は az を外へ開く向きに直す。左（lf）は鏡うつし（双剣と同じ）。fl：ヒレを少し伸ばす（gl：左だけ別に）
    p.arm.rotation.set(P.ax, P.ay, P.az * p.ws); p.lf.rotation.set(P.bx, -P.by, P.bz);
    p.flips[0].pivot.scale.set(1, P.fl, 1); p.flips[1].pivot.scale.set(1, P.gl === undefined ? P.fl : P.gl, 1);
    // 伸び縮み：ばね（着地でつぶれる）＋かがみ
    this.sqv += (-this.sq * 260 - this.sqv * 16) * dt; this.sq = clamp(this.sq + this.sqv * dt, -.3, .3);
    this.dsq += (P.dsq - this.dsq) * Math.min(1, dt * 20);
    const sy = 1 + this.sq + this.dsq, sx = 1 / Math.sqrt(sy); p.torso.scale.set(sx, sy, sx);
    // 体を前へ倒す（lean）：足は地面に残して、体が地面にめりこまない分だけ持ち上げる
    const c = Math.cos(P.lean), s = Math.sin(P.lean), lift = Math.max(0, -(PEN_LIFT + bodyLow(c, s, sx, sy)));
    p.torso.rotation.x = P.lean; p.torso.position.y = PEN_LIFT + lift;
    m.position.y = P.hop + Math.abs(Math.sin(P.tilt)) * .3; m.rotation.set(0, P.spin, P.tilt);   // 横にかたむけても、足が地面に沈まないように
    // 足：ふだんは地面。fa（0〜1）で体についていく（うつぶせ）。f0・f1：右足・左足を上げる
    for (let i = 0; i < 2; i++) {
      const ft = p.feet[i], up = i ? P.f1 : P.f0, k = P.fa, ly = -PEN_LIFT, lz = .12;
      const y = PEN_LIFT + lift + ly * sy * c - lz * sx * s, z = ly * sy * s + lz * sx * c;
      ft.rotation.x = P.lean * k + up * (k ? 2 : -2.5);   // 上げた足はつま先を上へ（うつぶせでは、足の裏を上へけり上げる）
      ft.position.set(.26 * (i ? 1 : -1) * (1 + (sx - 1) * k), Math.max(y * k + up, -footLow(i, ft.rotation.x)), .12 + (z - .12) * k);   // つま先が地面に沈まないように
    }
    // どよーん（がっくり）：頭の上の青い縦線
    if (P.gloom > .01 && !p.gloom) { p.gloom = new THREE.Sprite(new THREE.SpriteMaterial({ map: gloomTex(), transparent: true, depthWrite: false })); p.gloom.position.set(0, 1.78, -.02); p.gloom.scale.set(.62, .5, 1); p.torso.add(p.gloom); }
    if (p.gloom) { p.gloom.visible = P.gloom > .01; p.gloom.material.opacity = P.gloom; }
    this.cerE = P.e; this.cerMo = P.mo;
    this.face(dt);
    for (const mt of p.mats) mt.emissive.setHex(0);
    SPK.look(this, dt);
  }
  // 表情と口：状態から決める（他の端末のキャラも、届いた状態から同じ規則で動く）
  face(dt) {
    const p = this.p, t = this.st, s = this.state;
    this.blinkT -= dt; this.joyT = Math.max(0, this.joyT - dt); this.exprT = Math.max(0, this.exprT - dt);
    let e = 'normal', mo = 0;
    if (this.cerA) e = this.cerE;   // 勝利画面の演出が決める
    else if (this.exprT > 0) e = this.exprF;
    else if (GIM.reeling(this)) e = 'hurt';   // ローラーのよろけ（おっとっと）
    else if (s === 'stun' && this.stunDur >= .5) e = 'dizzy';
    else if (this.flash > 0 || s === 'stun') e = 'hurt';
    else if (this.slOn && this.slK >= 1) e = this.slCr ? 'normal' : 'happy';   // お腹で滑っている（わーい）・ほふく（ふつうの丸い目。2026-12-19 作者）
    else if (this.clOn) e = 'angry';   // よじ登っている（うんしょ）
    else if (this.ldOn && this.ldS.mv > 0) e = 'angry';   // はしごを登り下りしている（止まるとふつうの顔）
    else if (s === 'attack' || s === 'skill' || s === 'special' || s === 'charge' || s === 'rush' || s === 'guard') e = 'angry';
    else if (this.joyT > 0 || this.winT) e = 'happy';
    else if (this.loseT) e = 'sad';   // 試合に負けた（撃破数のルールの勝利画面）
    else if (this.hp < this.max * .3) e = 'sad';
    if ((e === 'normal' || e === 'sad') && this.blinkT < .12) { e = 'blink'; if (this.blinkT < 0) this.blinkT = rnd(1.8, 4.5); }
    if (this.cerA) mo = this.cerMo;
    else if (e === 'angry') mo = this.clOn || this.ldOn ? .2 : s === 'attack' ? (this.mvD().hits.some(h => t >= h.t - .04 && t < h.t + .14) ? .5 : .1) : s === 'guard' ? .05 : .4;
    else mo = { hurt: .45, happy: .32, dizzy: .2, ko: .3 }[e] || 0;
    setExpr(p, e);
    p.jaw.rotation.x += (mo - p.jaw.rotation.x) * Math.min(1, dt * 18);
    p.stars.visible = e === 'dizzy';
    if (p.stars.visible) p.stars.rotation.y += dt * 6;
  }
  koFace() { const p = this.p; setExpr(p, 'ko'); p.jaw.rotation.x = .3; p.stars.visible = false; p.torso.scale.set(1, 1, 1); }
  sync() {
    const r = this.p.root; r.position.copy(this.pos); r.position.y += this.lft - GIM.sink(this) * .27; r.rotation.y = this.yaw;   // lft：ローラーの高さだけ体を上げる（gearTick）
    // 持ち替えのポン：新しい武器が小さい所から少し大きくなって、元の大きさにもどる
    const pk = (clock - this.popAt) / SWAP.t;
    if (pk >= 0 && pk < 1.5) for (const w of [this.p.wpn, this.p.off]) if (w && w.userData.s0) w.scale.copy(w.userData.s0).multiplyScalar(popScale(pk));
    r.visible = !this.hidden && !(this.alive && (this.spawnT > 0 || (this.iT > 0 && this.state !== 'dodge' && this.state !== 'special')) && Math.floor(clock * 20) % 2);
    if (this.yoDt !== undefined) { const d = this.yoDt; this.yoDt = undefined; ARMS.YO.place(this, d); }   // ヨーヨーの円盤と糸（js/yoyo.js）
    // 回避・ステップの無敵の間は、うしろに残像を置いていく（無敵だとわかるように）
    if (r.visible && this.alive && this.state === 'dodge' && this.iT > 0 && clock - (this.ghC || 0) > .045) { this.ghC = clock; ghost(this); }
  }
}

// ---------- projectiles & bombs ----------
// 片手剣のスキル：属性ごとの飛び道具（炎＝火の玉、氷＝つらら、なし＝白い斬撃）
const SHOT = { fire: { spd: 13, dmg: 10, col: [0xff8a2a, 0xffc14a] }, ice: { spd: 18, dmg: 8, col: [0xdff8ff] }, none: { spd: 16, dmg: 9, col: [0xffffff, 0xfff2b0] } };
function shoot(f, h) {
  if (ARMS.shoot[f.SK.kind]) { ARMS.shoot[f.SK.kind](f, h); if (online && f.owned) netEvent({ k: 'shot', f: f.id }); return; }   // 新しい4種（js/arms.js）
  if (f.SK.kind === 'rpunch') { rocketPunch(f, h); return; }
  const k = SHOT[f.el] ? f.el : 'none', w = SPK.wave(f);   // 見た目は js/specials.js の wave
  projs.push(Object.assign(w, { vel: f.fwd().multiplyScalar(SHOT[k].spd * GIM.shot(f)), yaw: f.yaw, owner: f, owned: f.owned, life: .9, k, el: f.el, pk: powTag(f), wv: true }));
  sfx('waveGo', f); elSnd(f);
  if (online && f.owned) netEvent({ k: 'shot', f: f.id });
}
// ---------- グローブ：ロケットパンチ ----------
// 右のグローブが前へ飛び（spd・out 秒）、当たるか飛びきるか壁に当たると、手へもどる（back の速さ）。飛んでいる間は手のグローブを隠す。
// 当たった相手は stg 秒のけぞって、near の距離まで手前へ引きよせられる（ダウンしない）。ダメージは撃った本人の端末だけが決める
const RP = { spd: 21, out: .4, back: 24, r: .8, dmg: 4.5, stg: .46, near: 1.5 };
GD.reg('rp', RP);
// h：どちらの手か（'L' 左・'R' 右）。左を SKILLS の t、右を t2 で撃つ
function rocketPunch(f, h = 'L') {
  const p = f.p; if (!p.wpn || !p.glove) return;
  const W = buildWeapon(f.weapon), L = h === 'L', g = L ? W.userData.off : W, src = L ? p.off : p.wpn, dir = f.fwd();
  const o = src.getWorldPosition(V3(0, 0, 0)).addScaledVector(dir, .2);
  // 向き：拳（グローブの -y）を飛ぶ向きへ、手の甲（右は -x・左は +x）を上へ
  g.quaternion.setFromAxisAngle(V3(0, 1, 0), f.yaw).multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -Math.PI / 2)).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), L ? -Math.PI / 2 : Math.PI / 2));
  g.scale.setScalar(1.2); g.position.copy(o); scene.add(g);
  src.visible = false; f.rpN = f.rpN || { L: 0, R: 0 }; f.rpN[h]++;
  projs.push({ g, vel: dir.multiplyScalar(RP.spd), owner: f, owned: f.owned, life: 3, fist: true, h, t: 0, back: false, el: f.el, shared: true, pk: powTag(f) }); SPK.jetFx(projs[projs.length - 1]);
  sfx('dash', f, .8); sparks(o, 0xffb040, 8, 3);
  if (online && f.owned) netEvent({ k: 'shot', f: f.id, h });
}
// ロケットパンチの1コマ（updateProjs から）。おわったら true
function updateFist(pr, dt) {
  const f = pr.owner, g = pr.g, pos = g.position; pr.t += dt;
  if (!pr.back) {
    const p0 = pos.clone(); pos.addScaledVector(pr.vel, dt);
    if (!f.hidden && Math.random() < .9) particle(pos.clone().addScaledVector(pr.vel, -.03), pick([0xff8a2a, 0xffd04a, 0xffffff]), V3(rnd(-.4, .4), rnd(0, .6), rnd(-.4, .4)), .25, .09, 0);
    let hit = null;
    const sx = pos.x - p0.x, sz = pos.z - p0.z, sl = sx * sx + sz * sz;
    for (const o of hitList()) {
      if (o === f || !o.alive || ally(o, f)) continue;
      const u = sl > 1e-8 ? clamp(((o.pos.x - p0.x) * sx + (o.pos.z - p0.z) * sz) / sl, 0, 1) : 1;
      if (Math.hypot(o.pos.x - p0.x - sx * u, o.pos.z - p0.z - sz * u) < RP.r + xr(o) && pos.y > o.pos.y - .2 && pos.y < topOf(o) + .1) { hit = o; break; }
    }
    if (hit) {
      pr.back = true; sparks(pos, 0xffffff, 10, 4); fxBill(IMP.ring, pos, 0xfff2b0, .2, 1.1, true); if (!f.hidden) TF.burst(pos, .7, f.el === 'none' ? 'fire' : f.el, 8, { v: 6 });
      if (pr.owned) {
        // 引きよせ：相手から撃った羽への向きに、near の距離までの分だけ（kb は 1/7 の距離を進む）
        const d = V3(f.pos.x - hit.pos.x, 0, f.pos.z - hit.pos.z), L = d.length() - xr(hit), e = rollElem(pr.el, 'roll'), bonus = pr.el === 'none' ? 1.1 : 1;
        const kv = L > .01 ? d.setLength(Math.max(0, L - RP.near) * 7) : V3(0, 0, 0);
        if (applyHit(hit, RP.dmg * bonus, f, kv, e, .6, false, { stg: RP.stg, pull: 1 }, pr.pk)) { f.addG(GAUGE.hit * (WT[f.wt].gk || 1)); if (e === 'drain') f.heal(RP.dmg * .5); }
      }
    } else if (pr.t >= RP.out || insideSolid(pos)) pr.back = true;
    return false;
  }
  // もどる：その手（ヒレの先）へ向かって飛び、着いたら消えて、手のグローブが出る
  const L = pr.h === 'L', hand = L ? f.p.lhand : f.p.hand, src = L ? f.p.off : f.p.wpn;
  const hp = hand.getWorldPosition(V3(0, 0, 0)), d = hp.sub(pos), dl = d.length();
  if (dl < .45 || pr.t > 2.2 || !f.alive) {
    const N = f.rpN || (f.rpN = { L: 0, R: 0 }); N[pr.h] = Math.max(0, N[pr.h] - 1);
    if (N[pr.h] === 0 && src && !f.hidden) src.visible = true;
    return true;
  }
  pos.addScaledVector(d.normalize(), Math.min(dl, RP.back * dt));
  if (!f.hidden && Math.random() < .5) particle(pos.clone(), 0xffffff, V3(0, .3, 0), .18, .06, 0);
  return false;
}
// ---------- 銃の弾・散弾 ----------
// 弾の色：属性の色（なしは水色）
// 弾とビームの色（2026-12-16 作者「色を濃く」：うすい色は床の黄色にまぎれて見えなかったので、こい色にした）
const gunCol = el => el === 'none' ? 0x1f86ff : el === 'light' ? 0xff9a00 : el === 'wind' ? 0x0fbf6e : ELEM[el] ? ELEM[el].col : 0xffffff;
// 弾の種類。spd 速さ、life 飛ぶ秒数（spd×life が届く距離）、r 当たる広さ、s 太さ、len 長さの倍率、pierce つらぬく。
// n ふつう、h 強い弾（3発目）、c ため撃ち（つらぬく。ためきり lv 2 は当たった所・止まった所で爆発 BOOM）、p 散弾の粒
// 弾：spd 速さ（m/秒）、life 飛ぶ時間（届く距離＝spd×life）、r 当たりの大きさ（相手の中心からの距離）、s 見た目の大きさ、len うしろの尾の長さ
// （2026-12-16 作者「弾が思ったより速くて軽い。遠くの剣の相手がギリギリよけられるくらいに」：速さを26→15、見た目を大きく、ふちどりをつけた）
const BUL = { n: { spd: 15, life: .95, r: .6, s: .15, len: 3 }, h: { spd: 15, life: 1, r: .7, s: .21, len: 3 }, c: { spd: 12, life: 1.25, r: .95, s: .28, len: 2.2, pierce: true }, p: { spd: 18, life: .36, r: .75, s: .11, len: 2 },
  s: { spd: 28, life: .55, r: .45, s: .085, len: 6 }, m: { spd: 14, life: .8, r: .5, s: .1, len: 2.4 } };   // s：スナイパーのスコープなしの弾（細い。ばらける。2026-12-17 作者「スコープなしが速くて正確で強い」→ 42→28m/秒・届くのは約15m）
const BOOM = { r: 2.4, dmg: 16, kb: 10 };
// ロケット（ロケットランチャーの弾と爆風）：spd 速さ、life 飛ぶ時間（届くのは spd×life。飛びきっても爆発する）、hitR 相手に当たる大きさ、
// dmg 爆風のまん中の威力、edge 爆風のはしの威力の割合、boomR 爆風の半径、kb ふっとばし（7より大きいのでダウン）、self 自分が受ける割合（自分の爆風は自分にも当たる。爆弾と同じ半分）、
// chest 宝箱からロケランが出る確率（持っている間は出ない）
const RKT = { spd: 13, life: 1.5, hitR: .6, dmg: 28, edge: .5, boomR: 2.5, kb: 12, self: .5, chest: .15 };
const RKT_ID = 'crown_bazooka', RKT_BIG = 1.7;   // RKT_BIG：飛ぶロケットの見た目の大きさ（筒の中のロケットの何倍か）   // 宝箱から出るロケットランチャー（いまは1本）
GD.reg('shot', SHOT); GD.reg('bul', BUL); GD.reg('boom', BOOM); GD.reg('rkt', RKT);
const SLIDE_WIN = .45;   // ダッシュ・回避をやめてから、スライディング撃ちが出せる時間（秒）
const BG = {};   // 弾の形と材質（使い回す）
function bulMats(col) {
  if (!BG.geo) { BG.geo = new THREE.SphereGeometry(1, 12, 8); BG.ink = new THREE.MeshBasicMaterial({ color: 0x14213d, side: THREE.BackSide }); BG.core = new THREE.MeshBasicMaterial({ color: 0xffffff }); SHARED.add(BG.geo); SHARED.add(BG.ink); SHARED.add(BG.core); BG.m = {}; }
  if (!BG.m[col]) { BG.m[col] = [new THREE.MeshBasicMaterial({ color: col }), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .45, depthWrite: false })]; BG.m[col].forEach(m => SHARED.add(m)); }
  return BG.m[col];
}
// リロードで左のヒレに持つ光る弾倉（形と材質は使い回す）
function gunCell(p) {
  bulMats(0xffffff);
  if (!BG.cell) { BG.cell = new THREE.CylinderGeometry(.05, .05, .15, 10); BG.cell.rotateX(Math.PI / 2); SHARED.add(BG.cell); }
  const g = new THREE.Group(), ink = new THREE.Mesh(BG.cell, BG.ink), body = new THREE.Mesh(BG.cell, BG.core), cap = new THREE.Mesh(BG.geo, BG.core);
  ink.scale.setScalar(1.2); cap.scale.setScalar(.035); cap.position.z = .085; g.add(ink, body, cap); g.position.set(0, -.02, .07); p.lhand.add(g); return g;
}
const BL = BulletKit({ THREE, TF, V3, rnd, outlineM, outlineNormals, fxBill, IMP, ELEM, sparks, SHARED });
// 弾を出す（撃った本人の端末なら当たりを決める。ほかの端末から届いた弾は見た目だけ）。b：{ dmg, kb, cw, nf, lv }、grp：散弾の1回分（属性の効果を相手ごとに1回だけ出す）
function spawnBullet(f, k, o, dir, b, grp) {
  const B = BUL[k], col = gunCol(f.el), lv2 = k === 'c' && b.lv === 2, big = lv2 ? 1.35 : 1, g = BL.mesh(k, f.el, lv2);   // 形は js/bullets.js（種類 × 属性）
  g.scale.setScalar(B.s * big * .92); g.position.copy(o); g.quaternion.setFromUnitVectors(V3(0, 0, 1), dir); scene.add(g);
  projs.push({ g, vel: dir.clone().multiplyScalar(B.spd * GIM.shot(f)), owner: f, owned: f.owned, life: B.life, k: 'bul', bk: k, el: f.el, r: B.r * big, col: [col, 0xffffff], shared: true,
    dmg: b.dmg || 3, kb: b.kb || 1, cw: b.cw, nf: b.nf, pierce: B.pierce, boom: k === 'c' && b.lv === 2, hitSet: [], grp, em: grp ? 'grp' : null, pk: powTag(f) });
  if (!f.hidden) BL.muzzle(k, f.el, o, dir, f);   // 銃口の光
  if (!grp) sfx(k === 'm' ? 'spark' : k === 's' ? 'snipe' : (k === 'c' ? 'gunC_' : k === 'h' ? 'gunH_' : 'gun_') + (f.el === 'light' || f.el === 'wind' ? f.el : 'none'), f);
}
// 散弾（銃のスキル）：扇形に n 発。ねらう相手がいれば、その高さへ
function fireSpread(f) {
  const K = f.SK, o = f.tipPos(), V = AIM.shot(f, o), fw = f.fwd(), T = f.aimF && f.aimF.alive ? f.aimF : null;
  let dy = V ? V.y / Math.max(.3, Math.hypot(V.x, V.z)) : 0; if (T) { const d = T.pos.clone().add(V3(0, .85, 0)).sub(o); dy = clamp(d.y / Math.max(1, Math.hypot(d.x, d.z)), -.3, .3); }
  spreadShots(f, o, V3(fw.x, dy, fw.z).normalize(), K, { e: rollElem(f.el, 'roll'), hit: [] });
  if (online && f.owned) netEvent({ k: 'sg', f: f.id, p: [o.x, o.y, o.z].map(r2), v: [fw.x, dy, fw.z].map(r2) });
}
function spreadShots(f, o, dir, K, grp) {
  const yaw = Math.atan2(dir.x, dir.z);
  for (let i = 0; i < K.n; i++) {
    const a = yaw + (i / (K.n - 1) - .5) * 2 * K.ang, d = V3(Math.sin(a), dir.y, Math.cos(a)).normalize();
    spawnBullet(f, 'p', o, d, { dmg: K.dmg, kb: K.kb, cw: K.cw }, grp);
  }
  sfx('spread', f); SPK.spreadFx(f, o); if (f === player) shake(.1);
}
// ためきりの弾の爆発（当たりは撃った本人の端末だけ）
function gunBoom(pr) {
  const p = pr.g.position.clone(), c = pr.col[0];
  TF.burst(p.clone(), BOOM.r * .8, pr.owner.el, 16); sfx('boom', { pos: p }, .8);
  if (pr.owned) for (const o of hitList()) {
    if (o === pr.owner || !o.alive || ally(o, pr.owner)) continue;
    const d = coreOf(o, p).sub(p), L = d.length() - xr(o); if (L > BOOM.r + .3) continue;
    d.y = 0; applyHit(o, BOOM.dmg * (pr.owner.el === 'none' ? 1.1 : 1), pr.owner, (d.lengthSq() > 1e-4 ? d : pr.vel.clone().setY(0)).setLength(BOOM.kb), null, 1, false, ARMS.PJ, pr.pk);
  }
  if (player && player.pos.distanceTo(p) < 12) shake(.25);
}
// ロケット：筒の中のロケットと同じ形が、おそめに飛ぶ（よけられる）。うしろから火と煙。当たりは撃った本人の端末だけ（ほかの端末は見た目だけ）
function spawnRocket(f, o, dir) {
  // 飛ぶロケットは、筒の中より大きく見せる（RKT_BIG 倍。試合のカメラから見えて、よけられるように）。うしろの火は白いしんと だいだいの外側
  const [fm, fo] = bulMats(0xff8a1a), g = new THREE.Group(), sh = WK && WK.shell ? WK.shell(RKT_ID) : null, fl = new THREE.Mesh(BG.geo, fo), fc = new THREE.Mesh(BG.geo, BG.core), fb = new THREE.Mesh(BG.geo, fm);
  if (sh) { sh.scale.multiplyScalar(RKT_BIG); sh.position.z = -.62 * sh.scale.z; g.add(sh); }   // 筒の中のロケットは z .29〜.71（銃の座標）。まん中が飛ぶ所に来るように
  const tz = -.36 * RKT_BIG; fl.scale.set(.2, .2, .42); fl.position.z = tz - .2; fb.scale.set(.13, .13, .24); fb.position.z = tz - .1; fc.scale.set(.07, .07, .12); fc.position.z = tz - .04; g.add(fl, fb, fc);
  g.position.copy(o); g.quaternion.setFromUnitVectors(V3(0, 0, 1), dir); scene.add(g);
  projs.push({ g, vel: dir.clone().multiplyScalar(RKT.spd), owner: f, owned: f.owned, life: RKT.life, k: 'bul', bk: 'r', rk: true, el: 'none', r: RKT.hitR, col: [0xff8a2a, 0xffd54a], shared: true, hitSet: [], fl, pk: powTag(f) });
  fxBill(IMP.star, o, 0xffb43a, .14, 1.3, false); puff(o, 0xe0dad0, 4);   // 筒の口の光と煙
  sfx('rocket', f); if (f === player) shake(.12);
}
// ロケットの爆発：まわり（RKT.boomR）をダウンさせる。自分の爆風は自分にも当たる（RKT.self の割合）。チームの味方には当たらない
function rocketBoom(pr) {
  const p = pr.g.position.clone(), R = RKT.boomR;
  TF.burst(p.clone(), R * .8, 'fire', 24); TF.dust(p, 10, R * .4, 4); sfx('boom', { pos: p });
  if (pr.owned) for (const o of hitList()) {
    if (!o.alive || ally(o, pr.owner)) continue;
    const d = coreOf(o, p).sub(p), L = Math.max(0, d.length() - xr(o)); if (L > R + .3) continue;
    const dmg = RKT.dmg * (pr.bm || 1) * (1 - (1 - RKT.edge) * clamp(L / R, 0, 1)) * (o === pr.owner ? RKT.self : 1);
    d.y = 0; applyHit(o, dmg, pr.owner, (d.lengthSq() > 1e-4 ? d : pr.vel.clone().setY(0)).setLength(RKT.kb), null, 1, false, ARMS.PJ, pr.pk);
  }
  if (player && player.pos.distanceTo(p) < 14) shake(.32);
}
function updateProjs(dt) {
  ARMS.parry();   // 槍の はらい：弾をはじく
  for (let i = projs.length - 1; i >= 0; i--) {
    const pr = projs[i];
    if (pr.own) { if (pr.own(pr, dt)) { scene.remove(pr.g); projs.splice(i, 1); } continue; }   // 動きを自分で決める弾（js/arms.js）
    if (pr.fist) { if (updateFist(pr, dt)) { scene.remove(pr.g); projs.splice(i, 1); } continue; }   // ロケットパンチ
    pr.life -= dt; const p0 = pr.g.position.clone(); pr.g.position.addScaledVector(pr.vel, dt);
    const pos = pr.g.position; let dead = pr.life <= 0 || insideSolid(pos) || pos.y < groundAt(pos.x, pos.z, pos.y) + .05;
    const sx = pos.x - p0.x, sz = pos.z - p0.z, sl = sx * sx + sz * sz;
    const col = pr.col || SHOT[pr.k].col;
    if (pr.rk) {
      // ロケット：うしろから火（ちらつく）と白い煙
      pr.fl.scale.z = .42 + Math.random() * .3; const tail = pos.clone().addScaledVector(pr.vel, -.06);
      particle(tail, 0xf2eee6, V3(rnd(-.3, .3), rnd(.2, .7), rnd(-.3, .3)), .7, .24, 0); particle(tail, pick(col), V3(0, 0, 0), .18, .14, 0);
    } else if (pr.wv) pr.tick(pr, dt);
    else if (pr.bk) BL.tick(pr, dt); else particle(pos, pick(col), V3(rnd(-.5, .5), rnd(0, .8), rnd(-.5, .5)), .3, .12, 0);
    if (!dead && !pr.dfl) for (const o of hitList()) {
      if (o === pr.owner || !o.alive || ally(o, pr.owner) || (pr.hitSet && pr.hitSet.includes(o))) continue;
      // この1コマで動いた線の上で、いちばん近い所で見る（速い弾が相手をすりぬけないように）
      const u = sl > 1e-8 ? clamp(((o.pos.x - p0.x) * sx + (o.pos.z - p0.z) * sz) / sl, 0, 1) : 1, qy = p0.y + (pos.y - p0.y) * u;
      if (Math.hypot(o.pos.x - p0.x - sx * u, o.pos.z - p0.z - sz * u) < (pr.r || .85) + xr(o) && qy > o.pos.y - .2 && qy < topOf(o) + .1) {
        if (!pr.pierce) pos.lerpVectors(p0, pos.clone(), u);   // 当たった所に置く（火花・爆発の位置）
        if (pr.boom || pr.rk) { dead = true; break; }   // ためきりの弾・ロケット：当たった所で爆発（下で）
        // ダメージは撃った本人の端末だけが判定する（他の端末では見た目だけ）
        // 属性の効果はスキルなので確率で出る（散弾は1回分で決めた効果を、相手ごとに最初の1発で出す。銃のふつうの弾では出ない）
        if (pr.owned) {
          const e = pr.grp ? (pr.grp.hit.includes(o) ? null : (pr.grp.hit.push(o), pr.grp.e)) : pr.bk ? null : rollElem(pr.el, 'roll'), dmg = pr.dmg || SHOT[pr.k].dmg;
          const kv = pr.vel.clone().setY(0).setLength(e === 'blast' ? Math.max((pr.kb || 3) * 2, 12) : pr.bk ? pr.kb : 3);
          if (applyHit(o, dmg, pr.owner, kv, e, pr.cw, pr.nf, ARMS.PJ, pr.pk) && e === 'drain') pr.owner.heal(dmg * .5);
        }
        if (pr.pierce) { pr.hitSet.push(o); continue; }
        dead = true; break;
      }
    }
    if (dead) {
      if (pr.wv) { pr.end(pr, pr.life > 0); projs.splice(i, 1); continue; }
      if (pr.rk) rocketBoom(pr); else if (pr.boom) gunBoom(pr); else if (pr.bk) BL.hit(pr, pos); else sparks(pos, col[0], 10, 4);
      scene.remove(pr.g); if (!pr.shared) pr.g.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); projs.splice(i, 1);
    }
  }
}
// 光の線の形（ねらいの線・撃った線）
const BEAM = {};
function beamGeo() { if (!BEAM.geo) { BEAM.geo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); BEAM.geo.rotateX(Math.PI / 2); BEAM.geo.translate(0, 0, .5); BEAM.ball = new THREE.SphereGeometry(1, 14, 10); SHARED.add(BEAM.geo); SHARED.add(BEAM.ball); } return BEAM.geo; }
// ---------- スナイパーの見た目 ----------
// ボルト：引いた瞬間にカシャッと鳴り、金の薬きょうが右へ飛ぶ（撃った本人もほかの端末も、技の時刻から同じように出す）
function boltFx(f, M) {
  if (f.boltI === f.atkId || f.st < M.bolt[0] + .06) return;
  f.boltI = f.atkId; sfx('bolt', f, .9);
  if (f.hidden || !f.p.wpn) return;
  const b = f.p.wpn.userData.bolt, q = b ? b.getWorldPosition(V3(0, 0, 0)) : f.tipPos(), r = V3(-Math.cos(f.yaw), 0, Math.sin(f.yaw));
  particle(q, 0xf5c330, r.multiplyScalar(2.6).add(V3(0, 2.4, 0)), .45, .035, 9);
}
// 撃った線（スコープ撃ち）：銃口から当たった所まで、光の線が一瞬出て細くなって消える
function tracerFx(f, a, b, k) {
  const d = b.clone().sub(a), L = d.length(); if (L < .05) return;
  const g = beamGeo(), col = gunCol(f.el), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), d.divideScalar(L));
  for (const [c, r, op, life] of [[col, .06 + .06 * k, .5, .3], [0xffffff, .025 + .02 * k, .95, .22]]) {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false }));
    m.position.copy(a); m.quaternion.copy(q); m.scale.set(r, r, L); scene.add(m);
    fx.push({ m, vel: V3(0, 0, 0), life, max: life, size: 1, grav: 0, tr: r, len: L, op });
  }
  fxBill(IMP.star, a, col, .1, .6 + .4 * k, false);
  fxBill(IMP.ring, b, col, .22, .7 + .4 * k, true);
  sparks(b, col, 6, 4);
  sfx('snipeS', f);
}
// ねらいの線（スコープ）：銃口から、ねらった線の上の最初の物まで赤い線と赤い点。ねらわれた相手からも見える（2026-12-17 作者と決めた）。
// スコープのレンズがきらっと光る。体の root の中に置く（体と一緒に消える）。のぞいている本人の画面では、体ごと隠れる
const LASER = {};
function scopeFx(f) {
  const on = f.alive && !f.hidden && WT[f.wt].scope && f.state === 'charge';
  let g = f.p.laser;
  f.laserHit = null;
  if (!on) { if (g) g.visible = false; return; }
  if (!LASER.dot) { LASER.dot = new THREE.SphereGeometry(1, 10, 8); SHARED.add(LASER.dot); }
  if (!g) {
    const mk = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
    g = f.p.laser = new THREE.Group();
    const line = new THREE.Mesh(beamGeo(), mk(0xff2a2a, .5)), core = new THREE.Mesh(beamGeo(), mk(0xffd0c8, .8)), dot = new THREE.Mesh(LASER.dot, mk(0xff3a2a, .9)), glow = new THREE.Mesh(LASER.dot, mk(0xff5a3a, .35));
    const glint = new THREE.Mesh(IMP.star, new THREE.MeshBasicMaterial({ color: 0xeafcff, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide }));
    g.add(line, core, dot, glow, glint); f.p.root.add(g);
  }
  g.visible = true;
  const [line, core, dot, glow, glint] = g.children, k = clamp(f.st / WT[f.wt].chargeT, 0, 1);
  if (!f.owned) f.aimY = f.yaw;
  const o = f.eyePos(), d = f.scopeDir(f.owned), R = f.scopeRay(o, d, 34, false, SCOPE.r);
  f.laserHit = R.hit;
  const a = f.tipPos(), b = o.addScaledVector(d, R.L);
  f.p.root.updateMatrixWorld(); const la = f.p.root.worldToLocal(a.clone()), lb = f.p.root.worldToLocal(b.clone()), ld = lb.clone().sub(la), L = ld.length();
  const blink = k >= 1 && Math.floor(clock * 10) % 2, w = .014;
  for (const [m, r, op] of [[line, w, (.22 + .4 * k) * (blink ? .5 : 1)], [core, w * .35, .5 + .4 * k]]) {
    m.position.copy(la); m.quaternion.setFromUnitVectors(V3(0, 0, 1), ld.clone().divideScalar(L || 1)); m.scale.set(r, r, Math.max(.01, L)); m.material.opacity = op;
  }
  dot.position.copy(lb); dot.scale.setScalar(.06); glow.position.copy(lb); glow.scale.setScalar(.14 * (1 + .25 * Math.sin(clock * 20)));
  // レンズのきらめき：カメラのほうを向く星。遠くからでも見えるように、離れるほど大きく
  const lens = f.p.root.worldToLocal(f.p.wpn.localToWorld(V3(0, .158, .4))), cd = camera.position.distanceTo(f.pos);
  glint.position.copy(lens); glint.quaternion.copy(f.p.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(camera.quaternion)); glint.rotateZ(clock * 2);
  glint.scale.setScalar((.12 + .02 * cd) * (.8 + .3 * Math.sin(clock * 13)));
}
// ---------- しびれ罠（スナイパーのスキル） ----------
// 1羽に1つ（置きなおすと前の罠は消える）。置いた本人の端末が、近づいた相手を見つけて電気を走らせる（ほかの端末では見た目だけ。'trx' で消える）
const traps = [], TRAPM = {};
function trapMesh() {
  if (!TRAPM.base) {
    TRAPM.base = new THREE.CylinderGeometry(.26, .3, .08, 18); TRAPM.cap = new THREE.CylinderGeometry(.13, .16, .07, 14); TRAPM.ring = new THREE.TorusGeometry(.27, .025, 6, 24); TRAPM.ring.rotateX(Math.PI / 2);
    TRAPM.prong = new THREE.ConeGeometry(.035, .14, 6); TRAPM.ball = new THREE.SphereGeometry(.05, 10, 8);
    TRAPM.navy = toonMat(0x2c4f90, { shade: 0xa8b4d8 }); TRAPM.gold = toonMat(0xf5c330, { shade: 0xd99a5a, gloss: .9 });
    for (const v of Object.values(TRAPM)) SHARED.add(v);
  }
  const g = new THREE.Group(), add = (geo, m, y, x = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); const ol = new THREE.Mesh(geo, outlineM); ol.userData.ol = true; me.add(ol); return me; };
  add(TRAPM.base, TRAPM.navy, .04); add(TRAPM.cap, TRAPM.gold, .1);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; add(TRAPM.prong, TRAPM.gold, .14, Math.sin(a) * .2, Math.cos(a) * .2); }
  const ring = new THREE.Mesh(TRAPM.ring, new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: .9 })); ring.position.y = .06; g.add(ring);
  const lamp = new THREE.Mesh(TRAPM.ball, new THREE.MeshBasicMaterial({ color: 0x6fd8ff })); lamp.position.y = .16; g.add(lamp);
  g.userData.ring = ring; g.userData.lamp = lamp; return g;
}
function placeTrap(f, pos, K) {
  removeTrap(f.id, false);
  const g = trapMesh(); g.position.copy(pos); scene.add(g);
  traps.push({ f, id: f.id, g, pos: pos.clone(), vy: 0, life: K.life, arm: K.arm, K, owned: f.owned, pk: powTag(f) });
}
// スキルの時刻に、左手の先から罠を落とす（少し前に）
function dropTrap(f) {
  const K = f.SK, h = f.p.lhand.getWorldPosition(V3(0, 0, 0)).addScaledVector(f.fwd(), .15);
  placeTrap(f, h, K); sfx('trap', f);
  if (online && f.owned) netEvent({ k: 'trp', f: f.id, p: [h.x, h.y, h.z].map(r2) });
}
function removeTrap(id, burst) {
  const i = traps.findIndex(t => t.id === id); if (i < 0) return;
  const T = traps[i]; if (burst) trapBurst(T);
  scene.remove(T.g); T.g.traverse(m => { if (m.material && !m.userData.ol && m.material.type === 'MeshBasicMaterial') m.material.dispose(); }); traps.splice(i, 1);
}
function trapBurst(T) {
  const c = T.pos.clone().add(V3(0, .3, 0));
  fxBill(IMP.ring, c, 0xfff27a, .3, T.K.r * 1.3, true); fxBill(IMP.star, c, 0xffffff, .18, 1.2, false); SPK.trapFx(T.pos, T.K.r);
  for (let i = 0; i < 24; i++) { const a = rnd(0, Math.PI * 2), v = rnd(3, 7); particle(c, pick([0xfff27a, 0xffffff, 0x6fd8ff]), V3(Math.sin(a) * v, rnd(1, 4), Math.cos(a) * v), rnd(.2, .4), rnd(.04, .08), 4); }
  sfx('zap', { pos: T.pos });
}
function updateTraps(dt) {
  for (let i = traps.length - 1; i >= 0; i--) {
    const T = traps[i]; T.life -= dt; T.arm -= dt;
    const gy = groundAt(T.pos.x, T.pos.z, T.pos.y);
    if (T.pos.y > gy) { T.vy -= 20 * dt; T.pos.y = Math.max(gy, T.pos.y + T.vy * dt); if (T.pos.y === gy) puff(T.pos, 0xe8d2ad, 3); }
    T.g.position.copy(T.pos);
    // 動き出すまでは水色でゆっくり、動き出したら黄色で点滅。消える前は速く点滅
    const armed = T.arm <= 0, bl = T.life < 2 ? Math.floor(clock * 12) % 2 : armed ? Math.floor(clock * 3) % 2 : 1;
    T.g.userData.lamp.material.color.setHex(armed && bl ? 0xfff27a : 0x6fd8ff); T.g.userData.ring.material.opacity = (armed ? .5 + .4 * Math.sin(clock * 8) : .4) * (bl ? 1 : .3);
    if (T.life <= 0 || !T.f.alive) { removeTrap(T.id, false); continue; }
    if (!T.owned || !armed || isMenu()) continue;
    const hit = hitList().filter(o => o !== T.f && o.alive && !ally(o, T.f) && Math.hypot(o.pos.x - T.pos.x, o.pos.z - T.pos.z) < T.K.r + xr(o) && Math.abs(o.pos.y - T.pos.y) < 1.2);
    if (!hit.length) continue;
    const bonus = T.f.el === 'none' ? 1.1 : 1;
    for (const o of hit) { const d = o.pos.clone().sub(T.pos).setY(0); applyHit(o, T.K.dmg * bonus, T.f, (d.lengthSq() > 1e-4 ? d : V3(0, 0, 1)).setLength(T.K.kb), 'shock', 1, false, null, T.pk); }
    T.f.addG(GAUGE.hit * hit.length);
    if (online) netEvent({ k: 'trx', f: T.id });
    removeTrap(T.id, true);
  }
}
function throwBomb(f, face) {
  const from = f.pos.clone().add(V3(0, 1.2, 0));
  const to = face && face.alive ? face.pos.clone() : f.pos.clone().addScaledVector(f.fwd(), 7);
  const d = to.clone().sub(from), dist = Math.hypot(d.x, d.z), T = clamp(dist / 11, .45, 1);
  if (dist > .1) f.yaw = Math.atan2(d.x, d.z);
  const vel = V3(d.x / T, (d.y + .5 * 20 * T * T) / T, d.z / T);
  spawnBomb(from, vel, f);
  if (online && f.owned) netEvent({ k: 'bomb', f: f.id, p: [from.x, from.y, from.z].map(r2), v: [vel.x, vel.y, vel.z].map(r2) });
}
function spawnBomb(from, vel, f) {
  const g = new THREE.Group();
  add(new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 12), M(0x222428, { roughness: .35, metalness: .3 })), 0, 0, 0, g);
  add(new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .2, 6), M(0x8a6a45)), 0, .36, 0, g);
  g.position.copy(from); scene.add(g); sfx('throw', f);
  bombs.push({ g, vel, owner: f, owned: f.owned, landed: false, fuse: .75, pk: powTag(f, true) });
}
function updateBombs(dt) {
  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i], p = b.g.position;
    if (Math.random() < .7) particle(p.clone().add(V3(0, .5, 0)), pick([0xffd34a, 0xff7a1a]), V3(rnd(-1, 1), rnd(1, 2), rnd(-1, 1)), .25, .05, 0);
    if (!b.landed) {
      b.vel.y -= 20 * dt; p.addScaledVector(b.vel, dt); b.g.rotation.x += dt * 8;
      const gr = groundAt(p.x, p.z, p.y);
      if (p.y <= gr + .3 || insideSolid(p)) { p.y = Math.max(p.y, gr + .3); b.landed = true; puff(p, 0xe8d2ad, 5); }
    } else {
      b.fuse -= dt; b.g.scale.setScalar(1 + (Math.sin(b.fuse * 40) > 0 ? .15 : 0));
      if (b.fuse <= 0) { explode(b); scene.remove(b.g); bombs.splice(i, 1); }
    }
  }
}
function explode(b) {
  const p = b.g.position, R = 3.4;
  TF.burst(p.clone(), R * .8, 'fire', 24); TF.dust(p, 8, R * .4, 4); sfx('boom', { pos: p });
  if (b.owned) for (const o of hitList()) {
    if (!o.alive || ally(o, b.owner)) continue;
    const d = coreOf(o, p).sub(p), L = Math.max(0, d.length() - xr(o)); if (L > R) continue;
    const dmg = 24 * (1 - L / R * .45) * (o === b.owner ? .5 : 1);
    d.y = 0; applyHit(o, dmg, b.owner, (d.lengthSq() > 1e-4 ? d : V3(1, 0, 0)).setLength(10), null, 1, false, null, b.pk);
  }
  if (player && player.pos.distanceTo(p) < 12) shake(.3);
}

// ---------- chests ----------
let chests = [];
// 宝箱：舞台ごとに、出る場所だけ決まっている（STG.at.chests。箱は使い回す）。始めは first こ、あとは gap 秒ごとに、あいている場所のどこかへ1つずつ空から降ってくる。いちどに出ているのは max こまで＝全部の場所には出ない（2027-01-01 作者）
// 通信対戦：始めの場所は試合の番号で決める（どの端末も同じ）。途中の分は、部屋を作った人の端末が決めて 'chs' で知らせる
const CHEST = { first: 2, max: 3, gap: [9, 15], drop: .62, far: 4.5 }; let chestT = 0;
function chestReset() {
  let h = 7; const id = online && match ? String(match.id) : ''; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const rn = id ? () => (h = (h * 1664525 + 1013904223) >>> 0) / 4294967296 : Math.random;
  const L = chests.map((_, i) => i); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rn() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } const on = L.slice(0, CHEST.first);
  chests.forEach((c, i) => { c.active = on.includes(i); c.g.visible = scenery === 'full' && c.active; c.g.position.y = c.y; c.g.scale.setScalar(1); c.lid.rotation.x = 0; c.open = c.fall = 0; c.last = -99; }); chestT = rnd(...CHEST.gap);
}
// i 番目の場所へ降らせる
function dropChest(i) { const c = chests[i]; if (!c || c.active || c.fall > 0) return; c.fall = CHEST.drop; c.roof = groundAt(c.x, c.z, c.y + 9) > c.y + .1; c.open = 0;   // roof：上に橋や山がある所は、降らずに床から ふくらんで出る
  c.lid.rotation.x = 0; c.g.visible = scenery === 'full'; c.g.position.y = c.y + (c.roof ? 0 : 9); c.g.scale.setScalar(c.roof ? .01 : 1); if (!c.roof) TF.pillar(V3(c.x, c.y, c.z), .55, 7, 'gold', .8, { down: true }); sfx('starFall', { pos: V3(c.x, c.y, c.z) }, .5); }
function nextChest() {   // あいている場所から：さっき開いた所と、だれかのすぐそばは なるべくさける
  const L = chests.map((c, i) => i).filter(i => !chests[i].active && chests[i].open <= 0 && !(chests[i].fall > 0)); if (!L.length) return -1;
  const near = c => fighters.some(f => f.alive && Math.hypot(f.pos.x - c.x, f.pos.z - c.z) < CHEST.far && Math.abs(f.pos.y - c.y) < 2), G = L.filter(i => clock - chests[i].last > 20 && !near(chests[i])), Q = G.length ? G : L;
  let w = Math.random() * Q.reduce((a, i) => a + chests[i].w, 0); return Q.find(i => (w -= chests[i].w) < 0) ?? Q[Q.length - 1];   // w：出やすさ（頂上は出やすい）
}
const chestPool = []; let chestWood = null;
function buildChests(list) {
  const wood = chestWood || (chestWood = M(0x8a5a2b)); for (const c of chestPool) c.g.visible = false;
  chests = list.map(([x, z, y = 0, w = 1], i) => {   // y：床の高さ（舞台の表の3つ目）
    const c = chestPool[i]; if (c) { c.g.position.set(x, y, z); return Object.assign(c, { x, z, y, w, active: false, open: 0, fall: 0, last: -99 }); }
    const g = new THREE.Group();
    add(new THREE.Mesh(BX(1, .6, .7), wood), 0, .3, 0, g);
    const lid = new THREE.Group(); lid.position.set(0, .6, -.35); g.add(lid);
    add(new THREE.Mesh(BX(1, .28, .7), wood), 0, .14, .35, lid);
    add(new THREE.Mesh(BX(1.04, .08, .74), goldM), 0, .2, .35, lid);
    add(new THREE.Mesh(BX(.18, .22, .06), goldM), 0, .52, .37, g);
    g.position.set(x, y, z); scene.add(g);
    return chestPool[i] = { g, lid, x, z, y, w, active: false, open: 0, fall: 0, last: -99 };
  });
}
function openChest(c) { if (!c || !c.active) return; c.active = false; c.fall = 0; c.g.position.y = c.y; c.open = .6; c.last = clock; sparks(V3(c.x, c.y + .8, c.z), 0xffe27a, 16, 4); sfx('chest', { pos: V3(c.x, c.y, c.z) }); }
function updateChests(dt) {
  if (gs === 'play' && !cer && (!online || (room && room.host)) && (chestT -= dt) <= 0) { chestT = rnd(...CHEST.gap); if (chests.filter(c => c.active || c.fall > 0).length < CHEST.max) { const i = nextChest(); if (i >= 0) { dropChest(i); if (online) netEvent({ k: 'chs', i }); } } }
  for (const c of chests) {
    if (c.active) {
      if (Math.random() < dt * 4) particle(V3(c.x + rnd(-.6, .6), c.y + rnd(.4, 1.2), c.z + rnd(-.5, .5)), 0xffe27a, V3(0, .8, 0), .6, .06, 0);
      for (const f of fighters) {
        if (!f.alive || !f.owned || Math.hypot(f.pos.x - c.x, f.pos.z - c.z) > 1.25 || f.pos.y - c.y > 1.2 || f.pos.y - c.y < -.9) continue;
        // まれにロケットランチャー（持っている間は出ない）。ほかは回復薬か爆弾
        const rk = f.inv.rocket <= 0 && f.wt !== 'rocket' && Math.random() < RKT.chest, k = rk ? 'rocket' : Math.random() < .5 ? 'potion' : 'bomb';
        if (rk) f.inv.rocket = WT.rocket.mag; else f.inv[k]++;
        openChest(c);
        if (online) netEvent({ k: 'chest', i: chests.indexOf(c) });
        if (f.isPlayer) { toast(rk ? `宝箱から ${wName(RKT_ID)} を手に入れた！（4つ目のマスで持ち替え）` : `宝箱から ${k === 'potion' ? '回復薬' : '爆弾'} を手に入れた！`); refreshSlots(); }
        else if (rk && !online) toast(`${f.name} が ${wName(RKT_ID)} を手に入れた！`);
        break;
      }
    } else if (c.open > 0) {
      c.open -= dt; c.lid.rotation.x = -Math.min(1.9, (.6 - c.open) * 6);
      if (c.open <= 0) c.g.visible = false;
    } else if (c.fall > 0) {   // 空から降ってきて、ドンと着く
      c.fall -= dt; const k = clamp(1 - c.fall / CHEST.drop, 0, 1); if (c.roof) c.g.scale.setScalar(Math.max(.01, k)); else c.g.position.y = c.y + 9 * (1 - k * k);
      if (c.fall <= 0) { c.g.position.y = c.y; c.active = true; c.pop = .3; const q = V3(c.x, c.y + .1, c.z); TF.shock(q, 1.7, 'gold', { h: .4 }); TF.dust(q, 8, .6, 3); sparks(V3(c.x, c.y + .8, c.z), 0xffe27a, 10, 3); sfx('slam', { pos: q }, .45); }
    }
    if (c.pop > 0) { c.pop -= dt; const u = Math.sin(clamp(c.pop / .3, 0, 1) * Math.PI) * .22; c.g.scale.set(1 + u, 1 - u, 1 + u); }
  }
}

// ---------- CPU ----------
const still = { move: { x: 0, z: 0 } };
// c が o と戦っているか（CPU はねらっている相手、自分はロックか、3秒以内に当てた・当てられた相手。近くにいるときだけ）
function fighting(c, o) {
  if (c.pos.distanceTo(o.pos) > 9) return false;
  if (c.cpu) return c.ai.target === o;
  return lockT === o && c.isPlayer || (o.lastBy === c && clock - o.lastByT < 3) || (c.lastBy === o && clock - c.lastByT < 3);
}
// CPU の頭は js/cpu.js（AI。強さ4段階 AI.LV。f.lv が段）
function aiInput(f, dt) { return AI.input(f, dt); }
function separate() {
  for (let i = 0; i < fighters.length; i++) for (let j = i + 1; j < fighters.length; j++) {
    const a = fighters[i], b = fighters[j]; if (!a.alive || !b.alive || a.thru || b.thru) continue;   // thru：つらぬく技の間は体をすりぬける
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
    if (d < 1 && d > 1e-4 && Math.abs(a.pos.y - b.pos.y) < 1.2) { const k = (1 - d) / 2 / d; if (a.owned) { a.pos.x -= dx * k; a.pos.z -= dz * k; } if (b.owned) { b.pos.x += dx * k; b.pos.z += dz * k; } }
  }
  if (foes.length) foeSeparate();
}

// ---------- input ----------
const keys = {}, pressed = new Set();
let gs = 'title';
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;   // 名前や部屋番号の入力中はゲームの操作にしない
  if (gs === 'title') { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); goHome(); } return; }
  if (VIEW()) { menuKey(e); return; }
  if (CINE.on && gs === 'play' && (e.code === 'Escape' || e.code === 'Enter') && !(CINE.o && CINE.o.skip === false)) { cineStop(true); return; }   // ムービーをスキップ
  if (paused) { if (e.code === 'Escape') { if (pauseV) renderPause(''); else resumePlay(); } return; }
  if (e.code === 'Escape' && canPause()) { setPause(true); return; }
  if (gs !== 'play') return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!keys[e.code]) pressed.add(e.code); keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });
// held：押したままのボタン（画面のボタン・マウスの右ボタン）。長押し（ため・必殺技・ガード・ダッシュ）に使う
const held = new Set();
// 画面を離れた・指が見えなくなったとき：押したままの物を全部はなす（スティックも。2026-12-31：スティックだけ倒れたまま残って、勝手に歩き続けるバグがあった）
const letGo = () => { for (const k in keys) keys[k] = false; held.clear(); joyOff(); camId = aimPid = null; document.querySelectorAll('.dn').forEach(b => b.classList.remove('dn')); };
addEventListener('blur', letGo); addEventListener('pagehide', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
// iPhone の2本指ズーム・ダブルタップ拡大・ページの引っぱりを止める（ゲーム中に画面が動かないように）
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
// 中身があふれている枠（overflow が auto/scroll）の中だけは、指でスライドできる（触った時に1回だけ調べる）
let scrOK = false;
const scrollBox = e => { for (; e && e.nodeType === 1 && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return null; };
document.addEventListener('touchstart', e => { if (e.touches.length === 1) scrOK = !!scrollBox(e.target); }, { passive: true });
document.addEventListener('touchmove', e => { if (!scrOK && e.cancelable) e.preventDefault(); }, { passive: false });
const joy = $('#joy'), knob = $('#knob');
let joyId = null, joyTouch = false, jx = 0, jy = 0, jc = null;
function moveJoy(e) { const q = gpt(e); let dx = q.x - jc.x, dy = q.y - jc.y; const L = Math.hypot(dx, dy), R = jc.R * .75; if (L > R) { dx *= R / L; dy *= R / L; } jx = dx / R; jy = dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`; }
joy.addEventListener('pointerdown', e => { e.preventDefault(); joyId = e.pointerId; joyTouch = e.pointerType === 'touch'; try { joy.setPointerCapture(e.pointerId); } catch (_) {} const r = grect(joy); jc = { x: r.left + r.width / 2, y: r.top + r.height / 2, R: r.width / 2 }; moveJoy(e); });
joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) moveJoy(e); });
function joyOff() { joyId = null; joyTouch = false; jx = jy = 0; knob.style.transform = ''; }
const joyEnd = e => { if (e.pointerId === joyId) joyOff(); };
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) joy.addEventListener(t, joyEnd);
// 念のため：「はなした」の知らせ（pointerup）が来なくても、スティックに指がのこっていなければ はなす（iPhone は、通知や画面のはしの操作で知らせが来ないことがある）
const joyLost = e => {
  if (joyId !== null && joyTouch && ![...e.touches].some(t => joy.contains(t.target))) joyOff();
  if (!e.touches.length) { for (const k of [...held]) if (k.startsWith('btn:')) held.delete(k); document.querySelectorAll('.dn').forEach(b => b.classList.remove('dn')); }
};
for (const t of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(t, joyLost, { passive: true, capture: true });
let camId = null, camLX = 0, camLY = 0, camDX = 0, camDY = 0, downX = 0, downY = 0, downT = 0;
cv.addEventListener('pointerdown', e => { if (camId !== null) return; camId = e.pointerId; cv.setPointerCapture(e.pointerId); const q = gpt(e); camLX = downX = q.x; camLY = downY = q.y; downT = performance.now(); });
cv.addEventListener('pointermove', e => { if (e.pointerId !== camId) return; const q = gpt(e); camDX += q.x - camLX; camDY += q.y - camLY; camLX = q.x; camLY = q.y; });
const camEnd = e => {
  if (e.pointerId !== camId) return; camId = null;
  const tap = e.type === 'pointerup' && Math.hypot(gpt(e).x - downX, gpt(e).y - downY) < (e.pointerType === 'mouse' ? 6 : 12) && performance.now() - downT < 350;
  if (tap && gs === 'equip' && tapPenguin(gpt(e))) poke(player);   // そうびのペンペンはさわると反応する
  else if (tap && e.pointerType === 'mouse' && e.button === 0) pressed.add('click');
};
cv.addEventListener('pointerup', camEnd); cv.addEventListener('pointercancel', camEnd);
// ホーム・そうび・ずかん：2本指でつまんで拡大・縮小、マウスはホイール
const pts = new Map();
const pinchLen = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, gpt(e)); });
cv.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return;
  const before = pts.size === 2 ? pinchLen() : 0;
  pts.set(e.pointerId, gpt(e));
  if (pts.size === 2) { if (VIEW() && before > 0) lob.zoom = clamp(lob.zoom * before / Math.max(1, pinchLen()), .45, 1.8); camDX = camDY = 0; }
});
const ptEnd = e => pts.delete(e.pointerId);
cv.addEventListener('pointerup', ptEnd); cv.addEventListener('pointercancel', ptEnd);
const VIEW = () => gs === 'home' || gs === 'equip' || gs === 'zukan' || gs === 'sres';
cv.addEventListener('wheel', e => { if (!VIEW()) return; e.preventDefault(); lob.zoom = clamp(lob.zoom * Math.exp(e.deltaY * .0012), .45, 1.8); }, { passive: false });
// 攻撃ボタンを押したまま指を動かした量（aimDX/aimDY）：スナイパーのスコープは、攻撃の指をはなさずに画面のどこへでもすべらせてねらい、はなすと撃つ（2026-12-17 作者）
let aimPid = null, aimLX = 0, aimLY = 0, aimDX = 0, aimDY = 0;
document.querySelectorAll('[data-act]').forEach(b => {
  const k = 'btn:' + b.dataset.act, up = () => { held.delete(k); b.classList.remove('dn'); };
  if (b.dataset.act === 'atk') {
    b.addEventListener('pointerdown', e => { aimPid = e.pointerId; const q = gpt(e); aimLX = q.x; aimLY = q.y; });
    b.addEventListener('pointermove', e => { if (e.pointerId !== aimPid) return; const q = gpt(e); aimDX += q.x - aimLX; aimDY += q.y - aimLY; aimLX = q.x; aimLY = q.y; });
    const aimEnd = e => { if (e.pointerId === aimPid) aimPid = null; };
    b.addEventListener('pointerup', aimEnd); b.addEventListener('pointercancel', aimEnd); b.addEventListener('lostpointercapture', aimEnd);
  }
  b.addEventListener('pointerdown', e => { e.preventDefault(); pressed.add(k); held.add(k); b.classList.add('dn'); try { b.setPointerCapture(e.pointerId); } catch (_) {} });
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
});
// マウスの右ボタン：押している間ガード（武器ボタン）
cv.addEventListener('pointerdown', e => { if (e.button === 2) { held.add('mouse2'); pressed.add('mouse2'); } });
addEventListener('pointerup', e => { if (e.button === 2) held.delete('mouse2'); });
cv.addEventListener('contextmenu', e => { if (gs === 'play') e.preventDefault(); });

// ---------- slots ----------
// 下のスロット：持っている武器（1本）と道具。武器は試合の前に「そうび」で選ぶ
// 4つ目：ロケットランチャー（宝箱から出たときだけ出る。押すと持ち替え、もう一度押すと元の武器へ。右上は残りの弾）
const SLOTS = [{ w: true }, { item: 'potion', name: '回復薬' }, { item: 'bomb', name: '爆弾' }, { item: 'rocket', name: 'ロケラン', box: true }];
const ICONS = {
  potion: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2h6v3l-1 1v3l4 5v5a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-5l4-5V6L9 5z" fill="#d9f5de" stroke="#0005" stroke-width=".6"/><path d="M6.4 14.5h11.2v4a3 3 0 0 1-3 3H9.4a3 3 0 0 1-3-3z" fill="#3fcf5a"/></svg>',
  bomb: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="14" r="7" fill="#26282d" stroke="#000" stroke-width=".6"/><circle cx="8.5" cy="11.5" r="1.8" fill="#fff6"/><path d="M15 8 q2 -4 5 -4" stroke="#8a6a45" stroke-width="1.6" fill="none"/><circle cx="20" cy="4" r="1.8" fill="#ffb43a"/></svg>',
};
const slotsEl = $('#slots');
slotsEl.innerHTML = SLOTS.map((s, i) => `<button class="slot${s.w ? ' wslot on' : ''}${s.box ? ' bslot' : ''}" data-slot="${i}" aria-label="${s.w ? '武器' : s.name}"${s.box ? ' hidden' : ''}>${s.w ? '' : ICONS[s.item] || ''}<span>${s.w ? '' : s.name}</span><em></em><kbd>${i + 1}</kbd></button>`).join('');
slotsEl.querySelectorAll('.slot').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); pressed.add('slot' + b.dataset.slot); b.classList.add('dn'); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => b.classList.remove('dn')); });
function refreshSlots() {
  if (!player) return;
  slotsEl.querySelectorAll('.slot').forEach((b, i) => {
    const s = SLOTS[i];
    // 武器のマス：いま持っている武器。サブ武器があれば右上に ⇄（押すと持ち替え）
    // ロケランを持っている間は、もどる先の武器を出して、光らせない（押すと、その武器へもどる）
    const rk = player.wt === 'rocket';
    if (s.w) {
      const cw = rk ? player.weapons[player.wi] : player.weapon, w2 = player.weapons && player.weapons[1], key = cw + '|' + !!w2; b.classList.toggle('on', !rk);
      if (b.dataset.w !== key) { b.dataset.w = key; b.innerHTML = `${gearIcon('weapon', cw)}${slotName(wName(cw))}${w2 ? '<em class="sw">⇄</em>' : ''}<kbd>1</kbd>`; b.setAttribute('aria-label', '武器：' + wName(cw) + (w2 ? '（押すと持ち替え）' : '')); }
    } else if (s.box) {
      // ロケラン：持っていないときは出さない。右上は残りの弾の数
      const n = player.inv.rocket; b.hidden = n <= 0 && !rk; b.classList.toggle('on', rk);
      if (!b.dataset.w) { b.dataset.w = '1'; b.innerHTML = `${gearIcon('weapon', RKT_ID)}${fitSpan(s.name)}<em></em><kbd>4</kbd>`; b.setAttribute('aria-label', wName(RKT_ID) + '（押すと持ち替え）'); }
      b.querySelector('em').textContent = n + '発';
    } else { const n = player.inv[s.item]; b.querySelector('em').textContent = mode === 'practice' ? '∞' : '×' + n; b.classList.toggle('empty', n <= 0); }
  });
}
// 押している長さを数える。tap：短く押してはなした、long：長押しになった瞬間、holding：長押しの最中、rel：長押しをはなした
const HOLD = { atk: -1, skl: -1, dodge: -1, lock: -1, sp: false };
function holdKey(k, down, hit, dt, th) {
  let t = HOLD[k], tap = false, long = false, rel = false, holding = false;
  if (t < 0 && (down || hit)) t = 0;
  if (t >= 0) {
    if (down) { const was = t; t += dt; long = was < th && t >= th; holding = t >= th; }
    else { if (t < th) tap = true; else rel = true; t = -1; }   // 同じフレームで押してはなしたときも tap
  }
  HOLD[k] = t; return { tap, long, rel, holding };
}
// ダッシュの切り替え（2026-12-27 作者「回避を通さずに走るボタンを切り替え式で」）：押すと、進む間ずっとダッシュ。もう一度押す・止まる（stop 秒）・スタミナがなくなると切れる。
// 立っているときに押せば、歩き出したところから走る。攻撃や回避では切れない（終わればまた走る）。mv 走り出したか・t 止まっている秒
const RUN = { on: false, mv: false, t: 0, stop: .5 };
function runOff() { RUN.on = RUN.mv = false; RUN.t = 0; }
function runTick(hit, l, dt) {
  if (hit) { if (RUN.on) { runOff(); sfx('back', null, .6); } else if (player.sta <= 0) sfx('deny', player, .5); else { RUN.on = true; RUN.mv = false; RUN.t = 0; sfx('tap'); } }
  if (!RUN.on) return false;
  if (l > .1) { RUN.mv = true; RUN.t = 0; } else if (RUN.mv && player.state === 'idle') RUN.t += dt;
  if (RUN.t > RUN.stop || player.sta <= 0) runOff();
  return RUN.on;
}
function playerInput(dt) {
  const P = (...ks) => ks.some(k => pressed.has(k)), H = (...ks) => ks.some(k => keys[k] || held.has(k));
  let ix = jx, iy = -jy;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (keys.KeyW || keys.ArrowUp) iy += 1; if (keys.KeyS || keys.ArrowDown) iy -= 1;
  const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
  const y = cam.yaw, move = { x: Math.sin(y) * iy - Math.cos(y) * ix, z: Math.cos(y) * iy + Math.sin(y) * ix };
  let item = null;
  SLOTS.forEach((s, i) => { if (P('Digit' + (i + 1), 'slot' + i) && s.item) item = s.item; });
  // 武器のマス（PCは 1 キー）：サブ武器に持ち替える
  let swap = false;
  if (P('slot0', 'Digit1')) { if (player.weapons[1] || player.wt === 'rocket') swap = true; else toast(`サブ武器は、${mode === 'practice' ? 'ポーズ' : 'ホーム'}の「そうび」で選べます`); }
  // 攻撃：短く押すとふつうの攻撃、0.25秒より長く押すとため（はなすとため攻撃）
  const a = holdKey('atk', H('KeyJ', 'btn:atk'), P('KeyJ', 'btn:atk', 'click'), dt, .25);
  // スキル：短く押すとスキル、0.45秒より長く押すと（ストックが3つなら）必殺技
  const s = holdKey('skl', H('KeyK', 'btn:skl'), P('KeyK', 'btn:skl'), dt, .45);
  let special = false;
  if (s.long && player.gauge >= GAUGE.special) { special = true; HOLD.sp = true; }
  let skill = s.tap || (s.rel && !HOLD.sp), step = P('KeyI', 'btn:wpn', 'mouse2');
  if (s.tap || s.rel) HOLD.sp = false;
  // 杖：スキルボタンでワープ・武器ボタンで魔法陣（2027-01-01 作者「ワープ死ぬほど使う」）。ワープは押した瞬間に出す。ストックが3つの時だけ、長押しの必殺技と分けるために、はなした時に出す
  if (WT[player.wt].act === 'warp') { const c = step, q = P('KeyK', 'btn:skl'); if (q) HOLD.wp = player.gauge < GAUGE.special; step = (q && HOLD.wp) || (skill && !HOLD.wp); skill = c; }
  // 回避：押した瞬間に回避、そのまま押していればダッシュ
  const d = holdKey('dodge', H('ShiftLeft', 'ShiftRight', 'btn:dodge'), P('ShiftLeft', 'ShiftRight', 'btn:dodge'), dt, .2);
  // ロック：短く押すとロック（ロック中は次の相手へ）、0.4秒長押しでロックを外す（2026-12-16 作者「遠ざからないと外せない」）
  const lk = holdKey('lock', H('KeyL', 'Tab', 'btn:lock'), P('KeyL', 'Tab', 'btn:lock'), dt, .4);
  // stick：スティックそのまま（右が +x、上が +y）、drag：画面をなぞった量と、攻撃ボタンを押したまま指を動かした量。スナイパーのスコープでねらいを動かすのに使う
  return { move, stick: { x: ix, y: iy }, drag: [camDX + aimDX, camDY + aimDY], item, swap, attack: a.tap, charge: a.holding, skill, special, dodge: P('ShiftLeft', 'ShiftRight', 'btn:dodge'), dash: runTick(P('KeyR', 'btn:run'), l, dt) || d.holding,
    guard: H('KeyI', 'btn:wpn', 'mouse2'), step, jump: P('Space', 'btn:jump'), jumpH: H('Space', 'btn:jump'), lock: lk.tap || (lk.long && !lockT), unlock: lk.long && !!lockT };
}

// ---------- 装備の特殊能力（js/gimmick.js） ----------
const RADAR = [];   // 1人用：レーダーヘルメットがさがす物（PenGame.radar で足す）
const treasures = () => {
  if (mode !== 'solo') return chests.filter(c => c.active);
  const L = RADAR.filter(o => o && o.visible !== false), rt = SOLO.root; if (rt) for (const o of rt.children) if (o.visible && /key$/.test(o.name) && !L.includes(o)) L.push(o);
  return L.map(o => o.position || o);
};
const GIM = GimKit({ THREE, SHARED, IMP, fx, particle, fxBill, sparks, puff, dmgText, toast, sfx, V3, rnd, pick, clamp, angDiff, hitList, ally, xr, applyHit, groundAt, toonMat, addOutline, disposeTree,
  E: { scene, get player() { return player; }, treasures, isMenu: () => isMenu(), get solo() { return !!SOLO.run && !SOLO.run.fly; }, get clock() { return clock; }, get lockT() { return lockT; }, setLock: t => setLock(t), get fighters() { return fighters; } } });
GD.reg('gim', GIM.N);
// ---------- 必殺技とスキルの見た目（js/specials.js） ----------
// 技の名前の札（かまえている羽の頭の上。段が上がると点がつく）
const plates = [];
function spPlate(f, name, c) {
  const el = document.createElement('div'); el.className = 'spn' + (f === player ? ' me' : ally(f, player) ? '' : ' foe'); el.style.setProperty('--c', '#' + c[2].toString(16).padStart(6, '0')); el.style.setProperty('--d', '#' + c[3].toString(16).padStart(6, '0'));
  el.innerHTML = `<b>${esc(name)}</b><span><i></i><i></i><i></i></span>`; labels.appendChild(el);
  const o = { el, f, lv(n) { [...el.lastChild.children].forEach((e, i) => e.classList.toggle('on', i < n)); el.dataset.lv = n; } }; plates.push(o); return o;
}
function plateTick() { for (const o of plates) { const f = o.f, s = toScreen(f.pos.clone().setY(f.pos.y + 2.75 * (1 + (f.grow - 1) * .8))), k = clamp(1.25 - f.pos.distanceTo(camera.position) / 34, .62, 1); o.el.style.display = s.ok && !isMenu() && !GIM.unseen(f) ? '' : 'none'; const y = clamp(s.y, 92, GH - 60), h = $('#hp'); if (!o.w) { o.w = o.el.offsetWidth; o.lo = h.offsetLeft + h.offsetWidth + 6; } const lo = y < 122 && GW > 520 ? o.lo + o.w * k / 2 : 90;   // 左上の体力の枠にかくれないように
     o.el.style.left = clamp(Math.max(s.x, lo), 90, GW - 90) + 'px'; o.el.style.top = y + 'px'; o.el.style.transform = `translate(-50%,-100%) scale(${k.toFixed(2)})`; } }
// 新しい4種の武器（槍・ハンマー・魔法の杖・パチンコ。js/arms.js）
const ARMS = ArmsKit({ AIM: () => AIM, swSnd, elSnd, THREE, TF, scene, V3, rnd, pick, clamp, ease, keyAt, groundAt, insideSolid, hitList, xr, topOf, midOf, ally, applyHit, ELEM, GAUGE, GIM, sfx, shake, sparks, puff, dmgText, fxBill, IMP, G2, clock: () => clock, powTag: (f, i) => powTag(f, i), netEvent: e => netEvent(e), SPK: () => SPK, buildWeapon, projs, fighters: () => fighters, player: () => player, bombs, SHOT, pushOut, fenceIn, fence: () => mode === 'solo' ? 0 : A, toonW: WK.K2.MT, outlineM, prop: k => WK.prop(k), rollElem });
// 前からある武器の体の動きと刃の軌跡（js/motion.js）
const FL = FlairKit({ THREE, TF, V3, rnd, clamp, keyAt, groundAt, insideSolid, sfx, puff, fxBill, IMP, scene, camera, segHit, setFov: v => setFov(v), fenceIn, fence: () => mode === 'solo' ? 0 : A, ending: () => gs === 'ending', held: f => f.heldT > 0 || GIM.reeling(f) });   // 決めポーズ・倒れ方・立っている時のくせ（js/flair.js）
const MO = MotionKit({ ANIMS, TF, V3, sfx, armPose, clock: () => clock, own: w => !!ARMS.two[w], unseen: f => GIM.unseen(f) });
const SPK = SpecialKit({ swSnd, elSnd, ARMS: () => ARMS, pushOut, fenceIn, fence: () => mode === 'solo' ? 0 : A, THREE, TF, scene, V3, rnd, pick, clamp, ease, angDiff, groundAt, segHit, hitList, xr, topOf, midOf, ally, aimOk, applyHit, ELEM, GAUGE, GIM, powTag: (f, i) => powTag(f, i), sfx, shake, dmgText, netEvent: e => netEvent(e), toonMat, fxBill, IMP, G2, DUAL, GP, GLOVE, GUN, SN, buildWeapon,
  plate: spPlate, unplate(o) { o.el.remove(); const i = plates.indexOf(o); if (i >= 0) plates.splice(i, 1); }, online: () => online, get player() { return player; } });
const AI = CpuKit({ V3, rnd, pick, clamp, WT, MOVES, STA, STEP, GAUGE, RKT, GIM, SPK, ARMS, ally, projs, chests: () => chests, stage: () => STG.at, nav: () => mode === 'solo' ? null : STG.nav(), onKing: f => STG.onKing(f), segHit, fighting, fighters: () => fighters, clock: () => clock, fenceIn, fence: () => mode === 'solo' ? 0 : A });   // CPU の頭

// ---------- lock-on & camera ----------
// 照準：今撃つ弾の届く距離（速さ×飛ぶ秒）
function aimReach(f) {
  if (f.wt === 'rocket') return RKT.spd * RKT.life; if (f.wt === 'sling') return WT.sling.aim; if (f.wt === 'staff') { const r = ARMS.orbReach(f); if (r) return r; }
  const B = BUL[f.wt === 'gun' && f.state === 'charge' ? 'c' : ((MOVES[f.wt].a1.hits[0].shot) || 'n')]; return B.spd * B.life * GIM.shot(f);
}
// 照準（js/aim.js）：ロックしていない時の「今攻撃したら どこに当たるか」の印
const AIM = AimKit({ THREE, SHARED, scene, camera, V3, clamp, WT, MOVES, GIM, segHit, groundAt: (x, z, y) => groundAt(x, z, y), hitList: () => hitList(), ally, aimOk, midOf, xr, angDiff, toScreen, pitch: .27, cam: () => cam, player: () => player, menu: () => isMenu(), H: () => GH, box: $('#labels'), drop: f => ARMS.mbDrop(f), reach: f => aimReach(f), on: () => !!save.opt.aim && gs === 'play' && !lockT && !CINE.on && !cer && !paused });
const lockEl = $('#lock');
// 2026-12-27 作り直し（作者「近い順に・3体目にも行けるように・別の階や壁の向こうは入れない・倒したら次へ」）。オートロックは入れない（ロックしていないときに勝手にロックしない）
// LOCK：r ロックできる遠さ（対戦）・solo 1人用・boss 体力の棒を出しているボス・up 足の高さの差・keep これより離れると外れる・hide 見えなくなって外れるまでの秒・again これだけ押さなかったら一巡をやり直す秒
const LOCK = { r: 20, solo: 15, boss: 26, up: 4, keep: 26, hide: 2, again: 4 };
let lockSeen = new Set(), lockAt = -99, lockHid = 0;   // この一巡でロックした相手・最後に押した時刻・見えなくなってからの秒
function setLock(t) { if (t !== lockT) lockHid = 0; lockT = t; lockEl.style.display = t ? 'block' : 'none'; $('#b-lock').classList.toggle('on', !!t); }
// 自分の目から、相手の体のまん中か頭が見えるか（壁と床。高さ1より低い物は見ない）
function lockSees(o) {
  const a = player.pos.clone(); a.y += player.crawl ? .5 : 1.2;
  return [midOf(o, .9), topOf(o) - .3].some(y => { const d = V3(o.pos.x, y, o.pos.z).sub(a), L = d.length(); return L < 1e-3 || segHit(a, d.divideScalar(L), L) >= L - .05; });
}
// ロックできる相手のうち、いちばん近い相手（skip は入れない）
function lockNear(skip) {
  let best = null, bs = Infinity;
  for (const o of hitList()) {
    if (o === player || !o.alive || skip.has(o) || ally(o, player) || !aimOk(o)) continue;
    const dy = Math.abs(o.pos.y - player.pos.y), L = Math.max(0, Math.hypot(o.pos.x - player.pos.x, o.pos.z - player.pos.z) - xr(o)), s = Math.hypot(L, dy);
    if (s >= bs || dy > LOCK.up || L > (mode !== 'solo' ? LOCK.r : o === BOSS.e ? LOCK.boss : LOCK.solo) * GIM.lockR(player) || !lockSees(o)) continue;
    bs = s; best = o;
  }
  return best;
}
// ロックのボタン：1回目はいちばん近い相手。押すたびに、この一巡でまだロックしていない中でいちばん近い相手へ。全部まわったら最初から
function cycleLock() {
  if (player.blindT > 0) { toast('まぶしくて、まだロックできない'); return; }
  if (!lockT || clock - lockAt > LOCK.again) lockSeen = new Set();
  lockAt = clock; if (lockT) lockSeen.add(lockT);
  let t = lockNear(lockSeen);
  if (!t && lockT) { lockSeen = new Set(); t = lockNear(new Set([lockT])); }
  if (!t) { toast(lockT ? 'ほかにロックできる相手がいません（長押しで外す）' : '近くにロックできる相手がいません'); return; }
  lockSeen.add(t); setLock(t);
  if (!lockHint) { lockHint = true; toast('ロック：もう一度押すと次の相手、長押しで外す'); }
}
// ロックした相手 o が倒れた：同じ決まりで、次に近い相手へ（いなければ外れる）
function lockDown(o) {
  if (lockT !== o) return;
  const t = gs === 'play' && player.alive && !(player.blindT > 0) ? lockNear(new Set([o])) : null;
  lockSeen = new Set(t ? [t] : []); lockAt = clock; setLock(t);
}
// 毎コマ：離れすぎ・姿を消した → すぐ外れる。壁の向こうや別の階へ行って見えない → hide 秒で外れる
function lockTick(dt) {
  const o = lockT; if (!o) return;
  if (!o.alive || o.pos.distanceTo(player.pos) > LOCK.keep * GIM.lockR(player) || GIM.unseen(o) || GIM.afloat(o)) { setLock(null); return; }
  lockHid = lockSees(o) && Math.abs(o.pos.y - player.pos.y) <= LOCK.up + 2 ? 0 : lockHid + dt;
  if (lockHid >= LOCK.hide) { setLock(null); toast('見えなくなったので、ロックが外れた'); }
}
let watchF = null;   // 観戦で映している羽
const cam = { yaw: Math.PI, pitch: .38, dist: 6.4, look: V3(0, 1.5, 15), side: 0 };
// 試合の視点：肩ごし（低く近い。右の肩のうしろから見る。ペンペンは画面の少し左）。2026-12-24 作者が肩ごしに固定と決めた（「ふつう」と切りかえのボタン・V キーは消した）
// dist 距離、pitch 上下の角度（初め）、lockP ロック中の角度、pmin/pmax 角度のはば、side 右へずらす量、up 見る点の高さ、fwd 見る点を前へ出す量、fov 画角
// lockYaw：ロック中にカメラを相手の向きから少しまわす量（相手が自分の体のうしろに隠れないよう、相手を画面の右に出す）
// lockLook：ロック中に見る点を相手の方へ寄せる割合（0。寄せるとペンペンが大きく下にずれて、真ん中にいなくなる）
// 肩ごし（2026-12-16 2回目）：1回目は右へずらしすぎ（1.6）・低すぎて、ペンペンが画面の左下で大きく切れた（作者「普通の方がいい」）。
// Fortnite のように、ペンペンは真ん中の少し左（side 0.5）、全身が見えて、足がアイテム欄より上に来るように、少し上から見下ろす
const CAM = { dist: 4.6, pitch: .27, lockP: .27, pmin: -.9, pmax: 1.1, side: .5, up: -.12, fwd: 0, fov: 60, lockYaw: .2, lockLook: 0 };
// 2026-12-19 作者「探索で本棚など高い所を見上げたい」：上下の幅を広げた（元は -.1〜.9。マイナスが見上げる）。
// 見上げるとカメラが床にもぐるので、床の少し上（CAM_FLOOR）で止めて、向きはそのまま上へ向ける（ペンペンは画面の下へ）
const CAM_FLOOR = .3;
// カメラを回す速さ（せってい。作者「設定で変えられたらいい」）：1〜5 の 3 がふつう（倍率）
const CAM_SPD = [.5, .75, 1, 1.4, 1.9];
const camSpd = () => CAM_SPD[save.opt.camSpd] || 1;
// 画角（縦方向の角度）。縦長の画面では横が狭くなるので、部屋の画面では広げる
function setFov(f) { if (Math.abs(camera.fov - f) > .01) { camera.fov = f; camera.updateProjectionMatrix(); } }
// ほふくの間のカメラ（低い隙間の天井ごしに見ると、ほふくのペンペンが天井にかくれる）：h 見る高さ（足もとから。低い隙間はいちばん低くて 0.8）・p 見下ろす角（低くして隙間の外のうしろから見る）
const CAM_CRAWL = { h: .55, p: .1 };
// 壁に当たったときのカメラの距離（2026-12-27 作者「城の中でカメラがひどい」。前は、柱の前を通るたびに1コマで 3m 動いていた）
// min いちばん近い距離・gap 壁の手前・r まわりの光線の広がり・in/vin 寄る速さ（割合と、1秒の上限）・hold 離れ始めるまで待つ秒・out/vout 離れる速さ
// tight ふつうの距離のこの割合より近くなるとき、上下の角 tilt を試す（cost 1ラジアン変えるのは何m分の損か・keep これだけ得なら変える・turn 1秒に回す上限・pmin 見下ろす角の下）
const CAMW = { min: 1.2, gap: .35, r: .28, in: 14, vin: 18, hold: .15, out: 4, vout: 8, tight: .7, tilt: [-.15, -.3, .25, .5, .75], cost: 1.6, keep: .35, turn: 1.4, pmin: -.05 };
function updateCamera(dt) {
  if (VIEW()) { viewCamera(dt); SEE.k = 0; seeSet(false); return; }
  if (gs === 'title' || gs === 'room') return;   // 1枚絵・部屋（3Dは描かない）
  // 勝利画面・ムービー・スコープ・ずかんの間は透かさない
  if (cer && cer.set && (gs === 'ending' || gs === 'end')) { ceremonyCamera(dt); SEE.k = 0; seeSet(false); return; }
  if (cineCamera(dt) || FL.cam(dt) || scopeCamera(dt)) { SEE.k = 0; seeSet(false); return; }
  const C = CAM;
  setFov(C.fov); if (mode === 'solo') setFog(SOLO.fog[0], SOLO.fog[1]); else setFog(48, 100);
  if (!lockT) {
    const sp = camSpd();
    cam.yaw -= camDX * .006 * sp * (save.opt.ix ? -1 : 1) + ((keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0)) * 2.2 * dt * sp;
    cam.pitch = clamp(cam.pitch + camDY * .004 * sp * (save.opt.iy ? -1 : 1), C.pmin, C.pmax);
  }
  // 対人戦で自分が倒れたら、生き残っている誰かを映す（観戦）
  // 自分が倒れたら、生き残っている誰かを映す（観戦。対人戦と、CPU戦の生き残り・1対1）。倒した相手を先に
  let me = player;
  if (!player.alive && (online || spect)) {
    if (!watchF || !watchF.alive) watchF = player.lastBy && player.lastBy.alive ? player.lastBy : fighters.find(f => f.alive);
    me = watchF || player;
  }
  // ほふくの間（ck 0〜1 でなめらかに）：見る高さを天井より下へ・見下ろす角を小さく（CAM_CRAWL）。スティックで決めた角（cam.pitch）は変えない
  cam.ck = (cam.ck || 0) + ((me.crawl && me.alive ? 1 : 0) - (cam.ck || 0)) * Math.min(1, dt * 4);
  // つるされている間（hk 0〜1。はなれてから着地するまで）：少し引いて、下が見えるように見下ろす。手で回していなければ、行く先（view）の方へ回す（HNG.cam）
  { const H = me.hng, Q = HNG.cam; if (camDX || camDY) cam.hw = Q.wait; cam.hw = Math.max(0, (cam.hw || 0) - dt); if (H) cam.hv = true; else if (me.ground || !me.alive) cam.hv = false;
    cam.hk = (cam.hk || 0) + ((cam.hv ? 1 : 0) - (cam.hk || 0)) * Math.min(1, dt * Q.rate); if (H && H.view != null && !lockT && !cam.hw) { const m = Q.vmax * dt * Math.min(1, .15 + H.t * 2.5); cam.yaw += clamp(angDiff(cam.yaw, H.view) * Math.min(1, dt * Q.turn), -m, m); } }
  const head = me.pos.clone().add(V3(0, 1.5 + (CAM_CRAWL.h - 1.5) * cam.ck, 0)), bk0 = cam.bk || 0, bk = bossCam(dt, me); let want = head;
  if (!lockT && bk < bk0) cam.pitch = Math.max(C.pmin, cam.pitch - (BCAM.pitch - C.lockP) * (bk0 - bk));   // ロックが外れたら、見下ろす角も元へ
  if (bk) setFov(C.fov + BCAM.fov * bk);
  if (lockT) {
    const d = lockT.pos.clone().sub(me.pos);
    if (!SOLO.eye) cam.yaw += angDiff(cam.yaw, Math.atan2(d.x, d.z) + (C.lockYaw || 0) + (cam.lys || 0)) * Math.min(1, dt * 5);
    cam.pitch += (C.lockP + (BCAM.pitch - C.lockP) * bk - cam.pitch) * Math.min(1, dt * 3);
    want = head.clone().lerp(lockT.pos.clone().add(V3(0, 1, 0)), C.lockLook);
  }
  cam.look.lerp(want, Math.min(1, dt * 10));
  // 切りかえたときに急に飛ばないよう、距離と横のずれはなめらかに寄せる
  const k = Math.min(1, dt * 6); cam.dist += ((C.dist + (BCAM.dist - C.dist) * bk + HNG.cam.dist * cam.hk) * SPK.camK(me) - cam.dist) * k;   // camK：必殺技のかまえで少し寄り、発動で少し引く
  cam.side += (camSide(C.side) - cam.side) * k; cam.up = (cam.up || 0) + (C.up - (cam.up || 0)) * k; cam.fwd = (cam.fwd || 0) + (C.fwd - (cam.fwd || 0)) * k;
  cam.spP = (cam.spP || 0) + (SPK.camP(me) - (cam.spP || 0)) * Math.min(1, dt * 5);
  const pt = Math.min(C.pmax, cam.pitch + cam.spP + (Math.min(cam.pitch, CAM_CRAWL.p) - cam.pitch) * cam.ck + HNG.cam.pitch * cam.hk);
  const right = V3(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw)), fw = V3(Math.sin(cam.yaw), 0, Math.cos(cam.yaw));
  // 見る点：頭の上を少し上げて、肩ごしでは前へ出す。カメラは見る点から、うしろ（dir）と右（side）へ離す。壁があれば手前に寄せる（CAMW。急に動かさない）
  const base = cam.look.clone().add(V3(0, cam.up, 0)), at = p => V3(-Math.sin(cam.yaw) * Math.cos(p), Math.sin(p), -Math.cos(cam.yaw) * Math.cos(p)).multiplyScalar(cam.dist).addScaledVector(right, cam.side);
  const snap = cam.d == null || cam.look.distanceTo(head) > 8;   // 始め・ワープ：すぐその場所へ
  // 天井が低い・うしろの段が高いとき：スティックで決めた角（pt）のまま近づきすぎるより、角を少し変えたほうが離れられるなら、そちらへ（po）
  // ロック中は、敵が見えるかも合わせて、回りこむ角と上下の角をえらぶ（lockView）
  if (lockT && me === player) lockView(dt, me, base, pt); else { cam.ly = 0; cam.lv = null; }
  cam.lys = (cam.lys || 0) + clamp((cam.ly || 0) - (cam.lys || 0), -LCAM.turn * dt, LCAM.turn * dt);
  const room0 = lockT ? 1e9 : camRoom(base, at(pt)); let po = lockT ? cam.pw || 0 : 0;
  if (room0 < CAMW.tight * cam.dist) {
    let bs = room0 + CAMW.keep;
    for (const o of CAMW.tilt) { const p = clamp(pt + o, Math.min(pt, CAMW.pmin), Math.max(pt, C.pmax)), v = camRoom(base, at(p)) - Math.abs(p - pt) * CAMW.cost + (Math.abs(p - pt - (cam.pw || 0)) < .02 ? .3 : 0); if (v > bs) { bs = v; po = p - pt; } }
  }
  cam.pw = po; cam.po = snap ? po : (cam.po || 0) + clamp((po - (cam.po || 0)) * Math.min(1, dt * 5), -CAMW.turn * dt, CAMW.turn * dt);
  const pa = pt + cam.po, off = at(pa), ol = off.length(), room = camRoom(base, off);
  if (snap) cam.d = room;
  else if (room < cam.d) { cam.dH = CAMW.hold; cam.d -= Math.min((cam.d - room) * Math.min(1, dt * CAMW.in), CAMW.vin * dt); }
  else if ((cam.dH = (cam.dH || 0) - dt) <= 0) cam.d += Math.min((room - cam.d) * Math.min(1, dt * CAMW.out), CAMW.vout * dt);
  const dist = Math.min(cam.d, ol);
  camera.position.copy(base).addScaledVector(off, dist / ol);
  let tgt = base.clone().addScaledVector(right, cam.side * dist / ol).addScaledVector(fw, cam.fwd);
  // 見上げてカメラが床にもぐるときは、床の少し上で止めて、見る向き（-dir）はそのまま（もぐり始めの瞬間は同じ向きなので、とばない）
  const fy = groundAt(camera.position.x, camera.position.z, me.pos.y + 1) + CAM_FLOOR, up = Math.max(0, fy - camera.position.y);
  cam.lift = snap ? up : (cam.lift || 0) + clamp(up - (cam.lift || 0), -CAMW.vout * dt, CAMW.vin * .6 * dt);   // 段の上に出入りしたときも、とばない
  // ただしペンペンが画面の下に外れないよう、上へ向けるのはペンペンの頭が画面の下のはし（画角の半分の 55%）に来るまで
  if (cam.lift > 1e-4) {
    camera.position.y += cam.lift;
    const P = camera.position, hd = Math.hypot(cam.look.x - P.x, cam.look.z - P.z), aH = Math.atan2(cam.look.y + cam.up - P.y, hd);
    const c = Math.min(-pa, aH + camera.fov * Math.PI / 360 * .55);
    tgt = P.clone().add(V3(fw.x * Math.cos(c), Math.sin(c), fw.z * Math.cos(c)).multiplyScalar(10));
  }
  slideCamera(dt, me, tgt);
  if (!SOLO.eye) lockFrame(dt, me, tgt);
  roomCam(dt, tgt);
  if (shakeT > 0) { shakeT -= dt; if (!reduce && save.opt.shk) { camera.position.x += rnd(-1, 1) * shakeT * .7; camera.position.y += rnd(-1, 1) * shakeT * .7; } }
  camera.lookAt(tgt);
  cineBack(dt);
  seeTick(dt, me);
}
// 右の肩のうしろ（side）に壁があるときは、カメラを壁と反対のほうへずらす（せまい廊下で、壁に当たって寄らないように）
function camSide(side) {
  const o = cam.look, d = V3(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw)), m = CAMW.r + .2, hi = segHit(o, d, side + m, 2) - m;
  if (hi >= side - 1e-6) return side;
  const lo = m - segHit(o, d.negate(), side + m, 2); return lo > hi ? (lo + hi) / 2 : hi;   // 両がわとも壁なら、まん中
}
// カメラの通り道：見る点 o から off まで、どこまで下がれるか。まん中と、先で少し広がるまわりの4本の光線の、いちばん短い所（壁の中に入らない）。細い物は見ない
function camRoom(o, off) {
  const L = off.length(), h = Math.hypot(off.x, off.z) || 1, a = V3(off.z / h, 0, -off.x / h), b = a.clone().cross(off).divideScalar(L);
  let m = segHit(o, off.clone().divideScalar(L), L, 2);
  for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const d = off.clone().addScaledVector(a, u * CAMW.r).addScaledVector(b, v * CAMW.r), l = d.length(); m = Math.min(m, segHit(o, d.divideScalar(l), l, 2) * L / l); }
  return m < L ? Math.max(CAMW.min, m - CAMW.gap) : L;
}
// ---------- 透かす（2026-12-27）：カメラとペンペンの間に物が入っている間だけ、ペンペンのまわりの丸い所を、点々でぬいて見せる ----------
// 材質に小さい処理を足しておき（seeOn）、要るときだけ入れる（SEE.on。ふだんは今までと同じ重さ）。足もとより低い所（床）はぬかない。影はそのまま
// r 丸の大きさ（ペンペンの所で。m。カメラに近い物ほど画面を広くふさぐので、丸も大きくする）・top 体のまん中の高さ・near ペンペンよりこれだけ手前の物から・in/out 出入りの速さ
const SEE = { r: 1.15, top: .85, near: .6, in: 9, out: 5, k: 0, on: false, list: [], base: [], u: { uSeeP: { value: V3() }, uSeeU: { value: V3() }, uSeeV: { value: V3() }, uSeeQ: { value: V3() }, uSeeW: { value: new THREE.Vector4() } }, k2: 0 };
const seeHook = sh => {
  Object.assign(sh.uniforms, SEE.u);
  sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
#ifdef SEE
  { float a = max(seeA(-vViewPosition, uSeeP, vec4(uSeeV, .72)), seeA(-vViewPosition, uSeeQ, uSeeW));
    vec2 g = mod(floor(gl_FragCoord.xy), 4.), h = mod(g, 2.), e = floor(g * .5);
    float b = (4. * mod(2. * h.x + 3. * h.y, 4.) + mod(2. * e.x + 3. * e.y, 4.) + .5) / 16.;
    if (a > b) discard; }
#endif`).replace('void main() {', `uniform vec3 uSeeP, uSeeU, uSeeV, uSeeQ; uniform vec4 uSeeW;
#ifdef SEE
float seeA(vec3 q, vec3 P, vec4 V) { float t = dot(q, P) / max(dot(P, P), .001), r = length(q / max(t, .001) - P), R = V.y * (1. + 1.3 * max(0., .8 - t));
  return V.x * (1. - smoothstep(R * .72, R, r)) * step(t, V.z) * step(-V.w, dot(q - P, uSeeU)); }
#endif
void main() {`);
};
// root の中の舞台の材質に足す
function seeAdd(root, list) {
  root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && !list.includes(m)) { m.onBeforeCompile = seeHook; m.needsUpdate = true; list.push(m); } });
}
function seeSet(on) {
  if (!on) SEE.k2 = 0; if (SEE.on === on) return; SEE.on = on;
  for (const m of SEE.base.concat(SEE.list)) { if (on) m.defines.SEE = ''; else delete m.defines.SEE; m.needsUpdate = true; }
}
// 透かす形も先に作っておく（初めて透けるときに止まらないように）
function seeWarm() { seeSet(true); renderer.compile(scene, camera); seeSet(false); }
function seeTick(dt, me) {
  const c = me.pos.clone(); c.y += SEE.top; let hid = false; const sk = cam.sk > .05 ? 1 : 0;   // 滑り台は、滑っている間だけ「かくす物」に数えない
  if (me.alive) {
    const rx = Math.cos(cam.yaw) * .3, rz = -Math.sin(cam.yaw) * .3;
    for (const [s, y] of [[0, 0], [0, .55], [0, -.45], [1, 0], [-1, 0]]) {
      const a = V3(c.x + rx * s, c.y + y, c.z + rz * s), d = camera.position.clone().sub(a), L = d.length();
      if (L > .5 && segHit(a, d.divideScalar(L), L, sk) < L - .02) { hid = true; break; }
    }
  }
  // ロックした敵も：自分からは見えるのに、カメラからは体のまん中も上も見えないとき、敵のまわりをぬく
  const e = lockT, m = e && midOf(e, .9), hid2 = !!e && e.alive && me === player && !lockHid && lockHidden(e, camera.position, sk);
  if (e) SEE.q = V3(e.pos.x, m, e.pos.z);
  SEE.k = clamp(SEE.k + (hid ? SEE.in : -SEE.out) * dt, 0, 1); SEE.k2 = clamp((SEE.k2 || 0) + (hid2 ? SEE.in : -SEE.out) * dt, 0, 1); seeSet(SEE.k > 0 || SEE.k2 > 0); if (!SEE.on) return;
  camera.updateMatrixWorld(); const V = camera.matrixWorldInverse, U = SEE.u;
  U.uSeeP.value.copy(c).applyMatrix4(V); U.uSeeU.value.set(0, 1, 0).transformDirection(V); U.uSeeV.value.set(SEE.k, SEE.r, 1 - SEE.near / U.uSeeP.value.length());
  if (SEE.k2 > 0 && SEE.q) { const h = e ? topOf(e) - e.pos.y : 1.6; U.uSeeQ.value.copy(SEE.q).applyMatrix4(V); U.uSeeW.value.set(SEE.k2, clamp(h * .62, SEE.r, 3.6), 1 - (SEE.near + (e ? xr(e) : 0)) / U.uSeeQ.value.length(), (e ? m - e.pos.y : .9) - .13); } else U.uSeeW.value.set(0, 1, 0, 0);
}
// ---------- 部屋のカメラ（1人用。2026-12-31。PenGame.roomCam） ----------
// せまい部屋で、部屋の中の物を全部見せたいとき：カメラを決まった所に置く。うしろに置くふつうのカメラだと、壁に押されて自分の背中で画面がうまる
// SOLO.eye＝{ at, look, yaw, tan }：場所・見る点・スティックの上の向き・横に入れたい広さ（まん中から端までの傾き。画面の形に合わせて画角を決める）
function roomCam(dt, tgt) {
  const E = SOLO.eye; cam.ek = clamp((cam.ek || 0) + (E ? dt : -dt) / .55, 0, 1); if (E) cam.ev = E; if (!cam.ek || !cam.ev) return;
  const k = cam.ek * cam.ek * (3 - 2 * cam.ek), V = cam.ev, f = clamp(2 * Math.atan(V.tan / camera.aspect) * 180 / Math.PI, 50, 84);
  if (E) cam.yaw += angDiff(cam.yaw, V.yaw) * Math.min(1, dt * 9);
  camera.position.lerp(V.at, k); tgt.lerp(V.look, k); setFov(camera.fov + (f - camera.fov) * k);
}
// ---------- 道にそった滑り台（らせんスライダー）のカメラ（2026-12-19） ----------
// ふつうのカメラは「向きのうしろ」に置くので、らせんの曲がる所ではスライダーの外に出て、壁や上の周がペンペンの前にかぶる。
// 滑り台の上では、カメラを滑り台の道の上（ペンペンの back 手前・高さ up）に置き、ペンペンの頭を見る。
// 曲がる所でも、道の上どうしを結ぶ線は道の中を通るので（半径 3.2 で back 3.8 なら内へ 0.54m。道の半分の幅は 0.8）、壁がかぶらない。出たら rate でふつうのカメラへもどる
const SLCAM = { back: 3.8, up: 1.4, look: .6, rate: 5 };
// ガイドつきの滑り台：もっと離れて高く、道の先を見る（景色と、次のコインが見えるように）。fov 速いときに足す画角
const RDCAM = { back: 6.4, up: 3.1, ahead: 9, mix: .5, look: .9, fov: 9 };
function slideCamera(dt, me, tgt) {
  const c = me.alive ? (me.sld && me.sld.sl ? me.sld : me.gc && me.gc.sl ? me.gc : null) : null;
  const r = me.alive ? me.rid : null;
  if (r) {
    const q = r.S.path.at(r.d - RDCAM.back), a = r.S.path.at(r.d + RDCAM.ahead), b = r.S.path.at(r.d), cx = Math.cos(b.yaw), sx = Math.sin(b.yaw), hop = Math.max(0, me.pos.y - b.y) * .45; cam.slk = null;
    cam.slP = (cam.slP || V3()).set(q.x + cx * r.u * .35, Math.max(q.y, b.y) + RDCAM.up + hop, q.z - sx * r.u * .35); cam.slY = b.yaw;
    cam.slL = (cam.slL || V3()).set(b.x + cx * r.u * .6, b.y + RDCAM.look + hop, b.z - sx * r.u * .6).lerp(V3(a.x, a.y + RDCAM.look, a.z), RDCAM.mix * (1 - .62 * clamp(Math.abs(angDiff(a.yaw, b.yaw)) / 1.5, 0, 1)));   // 急な曲がり角では、自分の方を見る（画面から出ないように）
  } else if (c) { cam.slL = null; toLocal(c, me.pos.x, me.pos.z); const d = c.sd0 + LZ, q = c.sl.path.at(d - SLCAM.back); cam.slP = (cam.slP || V3()).set(q.x, q.y + SLCAM.up, q.z); cam.slY = c.sl.path.at(d).yaw; }
  cam.sk = (cam.sk || 0) + ((c || r ? 1 : 0) - (cam.sk || 0)) * Math.min(1, dt * SLCAM.rate);
  cam.rf = (cam.rf || 0) + ((r ? clamp((me.sldV - 9) / 11, 0, 1) : 0) - (cam.rf || 0)) * Math.min(1, dt * 2.5); if (cam.rf > .003 && !CINE.on && !CINE.back) setFov(CAM.fov + RDCAM.fov * cam.rf);
  if (cam.sk < .001 || !cam.slP) return;
  if (c || r) cam.yaw += angDiff(cam.yaw, cam.slY) * Math.min(1, dt * 8);   // 出たあとも、うしろから映すように
  camera.position.lerp(cam.slP, cam.sk);
  tgt.lerp(cam.slL && r ? cam.slL : V3(me.pos.x, me.pos.y + SLCAM.look, me.pos.z), cam.sk);
}
// ---------- ロック中のカメラ（2026-12-28 作り直し） ----------
// 作者「ボスを全部映すから、足もとの赤い印が見えない」「壁ぎわや物があると、敵がまったく映らない（上から見下ろすとき）」。
// ① 大きい敵（bossCam）：カメラを高く、うしろへ引く。床の印がつぶれず見える角度が先で、ボスのてっぺんは入る分だけ（前は床から 0.8m の低いカメラで見上げていた）
// ② 壁や物があるとき（lockView）：左右に回りこむ角と上下の角をいくつか試し、敵が見えて、離れられる所をえらぶ
// ③ 見る向き（lockFrame）：カメラがどこにあっても、自分と敵の両方が画面に入る向きにする
// ④ それでも物にかくれたら、敵のまわりを透かす（SEE の2つ目の丸）
// BCAM：big この高さから効き始めて、2つ目で全部効く（大将 3.2m は半分くらい）・dist うしろの距離・pitch 見下ろす角・fov 広げる画角・top/bot 敵のてっぺん/自分の足を、画角の半分のどこまでに入れるか・rate 入る/もどる速さ
const BCAM = { big: [2.4, 4.2], dist: 8.2, pitch: .5, fov: 10, top: .6, bot: .54, rate: 2.5 };
// LCAM：lag 遅れてついてくる分を、この角まで数える・yaw 回りこむ角・cost 1ラジアン回りこむのは何m分の損か・hid 敵が見えないのは何m分の損か・keep 今の角のままなら得・move 今の角から1ラジアン動かすのは何m分の損か・flip 反対がわへ回りなおすのは何m分の損か（行ったり来たりすると酔うため）・every 考える間かく・hold 一度変えたら、もどすまで待つ秒・turn 回りこむ速さ（1秒に。ラジアン）
//   top/bot/side 敵の上のはし・自分の足・左右を、画角の半分のどこまでに入れるか・rate 向きを変える速さ
const LCAM = { yaw: [0, .4, -.4, .8, -.8, 1.15, -1.15], cost: 1.2, hid: 5, keep: 1, move: .8, flip: 2.5, every: .1, hold: 1, turn: 2.2, top: .66, bot: .8, side: .66, rate: 7, lag: .5 };
// 大きい敵にロックしている度合い（0〜1）
function bossCam(dt, me) {
  const e = lockT, h = e && e.foe && e.alive && me === player && me.alive && mode === 'solo' ? e.h : 0, want = clamp((h - BCAM.big[0]) / (BCAM.big[1] - BCAM.big[0]), 0, 1);
  cam.bk = (cam.bk || 0) + (want - (cam.bk || 0)) * Math.min(1, dt * BCAM.rate); if (!want && cam.bk < .002) cam.bk = 0; return cam.bk;
}
// 敵 e の体のまん中も上も、点 p から見えないか（skip 2：細い物と光の壁は、かくしている物に数えない・sink カメラが壁にめりこんでいる分は数えない）
function lockHidden(e, p, skip = 1, sink = .05) {
  const m = midOf(e, .9); return [m, Math.max(m, topOf(e) - .2)].every(y => { const a = V3(e.pos.x, y, e.pos.z), d = p.clone().sub(a), L = d.length(); return L > .3 && segHit(a, d.divideScalar(L), L, skip) < L - sink; });
}
// 点 p から見て、自分の体（太さ .5・高さ 1.65）が敵 e の前に重なるか
function lockBehind(me, e, p) {
  const X = e.pos.x - p.x, Z = e.pos.z - p.z, t = ((me.pos.x - p.x) * X + (me.pos.z - p.z) * Z) / (X * X + Z * Z || 1); if (t <= 0 || t >= 1 || Math.hypot(p.x + X * t - me.pos.x, p.z + Z * t - me.pos.z) > .5) return false;
  const m = midOf(e, .9); return [m, Math.max(m, topOf(e) - .2)].every(y => { const h = p.y + (y - p.y) * t - me.pos.y; return h > -.1 && h < 1.65; });
}
// 回りこむ角 cam.ly と、上下の角の足し分 cam.pw をえらぶ。base 見る点・pt 決めてある上下の角
function lockView(dt, me, base, pt) {
  if ((cam.lh = (cam.lh || 0) - dt) > 0 && cam.lv === lockT) return; cam.lh = LCAM.every; const fresh = cam.lv !== lockT; cam.lv = lockT;
  const e = lockT, Y = Math.atan2(e.pos.x - me.pos.x, e.pos.z - me.pos.z) + (CAM.lockYaw || 0), L = cam.dist;
  // 敵のまわりを走っている間、カメラは狙いの向きに遅れてついてくる。その遅れ（lag）の分だけずれた所でも、自分の体が敵の前に来ないかを見る（2026-12-31。低い角のとき、体で敵がかくれ続けた）
  const lag = clamp(angDiff(Y + (cam.lys || 0), cam.yaw), -LCAM.lag, LCAM.lag), late = (off) => { const c = Math.cos(lag), s = Math.sin(lag); return V3(base.x + off.x * c + off.z * s, base.y + off.y, base.z + off.z * c - off.x * s); };
  // min より点が高くなりえない角は、光線をとばさずに落とす（重さのため）
  const tryAt = (yo, po, min = -1e9) => {
    const y = Y + yo, p = clamp(pt + po, Math.min(pt, CAMW.pmin), Math.max(pt, CAM.pmax)), off = V3(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)).multiplyScalar(L).add(V3(-Math.cos(y), 0, Math.sin(y)).multiplyScalar(cam.side)), ol = off.length();
    const now = Math.abs(yo - (cam.ly || 0)) < .02 && Math.abs(p - pt - (cam.pw || 0)) < .02;
    const add = (now ? LCAM.keep : 0) - Math.abs(yo) * LCAM.cost - Math.abs(p - pt) * CAMW.cost - Math.abs(yo - (cam.ly || 0)) * LCAM.move - (yo * (cam.ly || cam.lp || 0) < 0 ? LCAM.flip : 0);
    if (ol + add + LCAM.hid <= min) return null;
    const room = Math.min(camRoom(base, off), ol); if (room + add + LCAM.hid <= min) return null;
    const q = base.clone().addScaledVector(off, room / ol), see = !lockBehind(me, e, q) && !lockBehind(me, e, late(off.multiplyScalar(room / ol))) && !lockHidden(e, q, 2, room <= CAMW.min + .01 ? 1 : .05), close = Math.max(0, xr(e) + 2.5 - Math.hypot(q.x - e.pos.x, q.z - e.pos.z));
    return { yo, po: p - pt, see, good: see && room >= CAMW.tight * L, s: room + add + (see ? LCAM.hid : 0) - close * 2 };
  };
  let b = tryAt(0, 0);
  if (b.good) {
    // ふつうの角でよい：少し待ってからもどす（ふらつかない）。今の角で敵が見えないなら、待たない
    if (fresh || (cam.lo = (cam.lo || 0) - LCAM.every) <= 0 || ((cam.ly || cam.pw) && !tryAt(cam.ly || 0, cam.pw || 0).see)) { if (cam.ly) { cam.lp = cam.ly; cam.lq = 1.5; } cam.ly = 0; cam.pw = 0; }
    if (fresh || (cam.lq = (cam.lq || 0) - LCAM.every) <= 0) cam.lp = 0; return;
  }
  if (cam.ly || cam.pw) { const c = tryAt(cam.ly || 0, cam.pw || 0, b.s); if (c && c.s > b.s) b = c; }
  for (const yo of LCAM.yaw) for (const po of [0, ...CAMW.tilt]) if (yo || po) { const c = tryAt(yo, po, b.s); if (c && c.s > b.s) b = c; }
  if (b.yo !== cam.ly || Math.abs(b.po - (cam.pw || 0)) > .001) cam.lo = LCAM.hold; cam.ly = b.yo; cam.pw = b.po;
}
// 見る向き：自分と敵の両方が画面に入るように、上下（fc）と左右（fy）を足す
function lockFrame(dt, me, tgt) {
  const P = camera.position, D = tgt.clone().sub(P), y0 = Math.atan2(D.x, D.z), c0 = Math.atan2(D.y, Math.hypot(D.x, D.z)), e = lockT, k = cam.bk || 0;
  let dc = 0, dy = 0;
  if (e && me === player && me.alive) {
    const half = camera.fov * Math.PI / 360, hh = Math.atan(Math.tan(half) * camera.aspect), up = (x, y, z) => Math.atan2(y - P.y, Math.max(.4, Math.hypot(x - P.x, z - P.z))), top = LCAM.top + (BCAM.top - LCAM.top) * k, bot = LCAM.bot + (BCAM.bot - LCAM.bot) * k;
    const eT = up(e.pos.x, topOf(e), e.pos.z), eB = up(e.pos.x, Math.min(midOf(e, .9), e.pos.y + 1), e.pos.z), mF = up(me.pos.x, me.pos.y + 1 - k, me.pos.z), mH = up(me.pos.x, me.pos.y + 1.5, me.pos.z);
    if (eT - top * half > c0) dc = Math.max(0, Math.min(eT - top * half, mF + bot * half) - c0);         // 敵が上に外れる：自分のおなか（大きい敵のときは足もと）が残る分だけ上へ
    else if (eB + bot * half < c0) dc = Math.min(0, Math.max(eB + bot * half, mH - .75 * half) - c0);    // 敵が下に外れる
    const b = angDiff(y0, Math.atan2(e.pos.x - P.x, e.pos.z - P.z)), w = LCAM.side * hh; if (Math.abs(b) > w) dy = clamp(b - Math.sign(b) * w, -.9, .9);
  }
  const s = Math.min(1, dt * LCAM.rate); cam.fc = (cam.fc || 0) + (dc - (cam.fc || 0)) * s; cam.fy = (cam.fy || 0) + (dy - (cam.fy || 0)) * s;
  if (Math.abs(cam.fc) + Math.abs(cam.fy) < 1e-4) return;
  const c = c0 + cam.fc, y = y0 + cam.fy; tgt.copy(P).add(V3(Math.sin(y) * Math.cos(c), Math.sin(c), Math.cos(y) * Math.cos(c)).multiplyScalar(10));
}

// スナイパーのスコープ：のぞいている間（と撃った直後）は、目の位置からねらいの向きを見る。画角はのぞくほどせまく（ズーム）。自分の体は隠す
// やめたら、カメラはねらっていた向きのうしろに戻る
const scopeEl = $('#scope'); let scopeWas = false;
function scopeCamera(dt) {
  const f = player, on = gs === 'play' && f && f.alive && WT[f.wt].scope && (f.state === 'charge' || (f.state === 'attack' && f.mv === 'cs' && f.st < .2));
  if (!on) {
    if (scopeWas) { scopeWas = false; document.body.removeAttribute('data-scope'); if (f) { f.p.root.visible = f.alive || f.st <= 3; cam.yaw = f.aimY; cam.look.copy(f.pos).add(V3(0, 1.5, 0)); } }
    return false;
  }
  const k = f.state === 'charge' ? clamp(f.st / WT[f.wt].chargeT, 0, 1) : f.chargeK || 0;
  if (!scopeWas) { scopeWas = true; document.body.setAttribute('data-scope', ''); }
  scopeEl.style.setProperty('--s', Math.round(Math.min(GW, GH) * .78) + 'px'); scopeEl.style.setProperty('--k', k.toFixed(3)); scopeEl.classList.toggle('full', k >= 1);
  f.p.root.visible = false;
  setFov(scopeFov(k)); setFog(48, 100);
  const o = f.eyePos(), d = f.scopeDir(true);
  if (f.state === 'attack') d.y += Math.max(0, .2 - f.st) * .5;   // 撃った反動で少しはね上がる
  camera.position.copy(o); camera.lookAt(o.add(d));
  cam.yaw = f.aimY;   // スティックの向き（回避の向き）をねらいに合わせる
  return true;
}

// ---------- HUD ----------
const hpFill = $('#hpfill'), hpBar = $('#hpbar'), hpLag = $('#hplag'), stEl = $('#st'), topEl = $('#top'), sklBtn = $('#b-skl'), wpnBtn = $('#b-wpn'), runBtn = $('#b-run'), ammoEl = wpnBtn.querySelector('i');
const staEl = $('#sta'), staFill = $('#stafill'), gauEl = $('#gau');
// 技ゲージ：ペンペンマーク（お腹のチューリップ）を3つ並べる。1つが1ストック
const PM_D = 'M' + TULIP.concat(TULIP.slice(1, -1).reverse().map(([x, y]) => [-x, y])).map(([x, y]) => ((x + .17) * 100).toFixed(1) + ' ' + ((.53 - y) * 100).toFixed(1)).join('L') + 'Z';
gauEl.innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 34 30" aria-hidden="true">${i ? '' : '<defs><linearGradient id="pm-blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#2f7fd8"/></linearGradient><linearGradient id="pm-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c0"/><stop offset=".55" stop-color="#ffd54a"/><stop offset="1" stop-color="#e09a10"/></linearGradient></defs>'}<clipPath id="pmc${i}"><path d="${PM_D}"/></clipPath><g clip-path="url(#pmc${i})"><rect class="bg" width="34" height="30"/><rect class="pf" width="34" y="30" height="0"/></g><path class="ol" d="${PM_D}"/></svg>`).join('');
const pmEls = [...gauEl.children], pmFill = pmEls.map(e => e.querySelector('.pf')), pmLast = [-1, -1, -1];
const mapC = $('#map'), mx = mapC.getContext('2d');
let timeLeft = 150, hpStr = '', stStr = '', scStr = '';
const scoreEl = $('#score');
// 技のボタンのしるし（文字の上に出す。.f は塗る所）。武器ボタンは武器の技で変わる
const HIC = {
  hook: '<path d="M3 21L13 11" stroke-width="2.6"/><path d="M13 11c-2.500-5 3-9.500 7-6.500s1.500 9-3.500 8.500" stroke-width="3"/><path class="f" d="M13 16l6.500-4.500.5 7z"/>',
  lock: '<circle cx="12" cy="12" r="7"/><path d="M12 1.500v6M12 16.500v6M1.500 12h6M16.500 12h6"/><circle class="f" cx="12" cy="12" r="1"/>',
  jump: '<path class="f" d="M12 2.500l7 7.500h-4v5H9v-5H5z"/><path d="M9 18.500h6M9 22h6"/>',
  dodge: '<path d="M4 5l7 7-7 7M12.500 5l7 7-7 7" stroke-width="3.600"/>',
  run: '<circle class="f" cx="15.500" cy="3.800" r="2.300"/><path d="M13.500 8.500l-4 5.500 4.500 3-1 5M9.500 14l-1.500 4.500H3.500M13.500 8.500L8.500 7 5.500 10.500M13.500 8.500l2.500 4h4" stroke-width="2.600"/>',
  skl: '<path class="f" d="M12 2c1 6 3 8.500 9 10-6 1.500-8 4-9 10-1-6-3-8.500-9-10 6-1.500 8-4 9-10z"/><path d="M20 2v4M18 4h4"/>',
  atk: '<path d="M3 3l1 4 10.500 10.500 3-3L7 4z" fill="#fff"/><path d="M21 3l-1 4L9.500 17.500l-3-3L17 4z" fill="#fff"/><path d="M4 13l7 7-1.500 1.500L6.500 19l-3 3-1.500-1.500 3-3L2.500 14.500zM20 13l-7 7 1.500 1.500 3-2.500 3 3 1.500-1.500-3-3 2.500-3z" fill="#ffd426"/>',
  guard: '<path class="f" d="M12 2l8.500 3v6c0 5.500-3.500 9-8.500 11-5-2-8.500-5.500-8.500-11V5z"/>',
  step: '<path d="M2 7h7M1 12h6M3 17h6"/><path class="f" d="M12 6h6a5 6 0 0 1 0 12h-6l2-6z"/>',
  reload: '<path d="M20 12a8 8 0 1 1-2.500-5.800"/><path class="f" d="M21 2v6h-6z"/>',
  sweep: '<path d="M3 15C5 7 14 3 21 7" stroke-width="3"/><path class="f" d="M22 3v7h-7z"/><path d="M5 21L17 13" stroke-width="2.600"/>',
  bat: '<circle class="f" cx="18" cy="6.500" r="3.500"/><path d="M3 21l8-8" stroke-width="3.400"/><path d="M8.500 9.500l6 6" stroke-width="5"/><path d="M12 3.500l2 2M21 13l-2-2"/>',
  warp: '<path d="M4 20c-3-6 1-15 8-16" stroke-dasharray="2.500 3"/><path class="f" d="M14 2.500l7 4.500-7.500 4z"/><path class="f" d="M15 13c.5 3 1.500 4 4.500 4.800-3 .8-4 1.700-4.500 4.700-.5-3-1.500-3.900-4.500-4.700 3-.8 4-1.800 4.500-4.800z"/>',
  circ: '<ellipse cx="12" cy="15" rx="10" ry="5.500"/><ellipse cx="12" cy="15" rx="5.500" ry="2.800"/><path class="f" d="M12 2c.5 3.500 1.500 4.700 5 5.500-3.500.8-4.500 2-5 5.500-.5-3.500-1.500-4.700-5-5.500 3.500-.8 4.500-2 5-5.500z"/>',
  fling: '<path d="M2 20c3-9 8-13 14-14" stroke-dasharray="3 3"/><circle class="f" cx="18" cy="7" r="4.500"/><path d="M4 12l3 2M8 20l2-2"/>',
  eye: '<path d="M1.500 12C5 6.500 8.500 5 12 5s7 1.500 10.500 7C19 17.500 15.500 19 12 19s-7-1.500-10.500-7z"/><circle class="f" cx="12" cy="12" r="3"/>',
  grab: '<path class="f" d="M6 12V7a1.500 1.500 0 0 1 3 0V4.500a1.500 1.500 0 0 1 3 0V4a1.500 1.500 0 0 1 3 0v2a1.500 1.500 0 0 1 3 0v8c0 5-2.500 7.500-6.500 7.500S6 19 4 15.500L2.500 13a1.500 1.500 0 0 1 2.500-1.500z"/>',
};
HIC.face = '<circle cx="12" cy="12" r="9.500"/><path d="M7.500 14.500c2 3.500 7 3.500 9 0"/><circle class="f" cx="8.500" cy="9.500" r="1"/><circle class="f" cx="15.500" cy="9.500" r="1"/>';
const hic = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${HIC[k]}</svg>`;
document.querySelectorAll('.btn').forEach(b => b.insertAdjacentHTML('beforeend', hic(b.dataset.act === 'wpn' ? 'guard' : b.dataset.act)));
// 1人用の案内の帯：小さい画面で長い文が体力の棒にかぶるときは、棒とポーズのボタンの間へずらす。それでも入らなければ字を縮める（2026-12-31）
let topW = 0;
// 1人用：画面の上のまん中（案内の帯 → ボスの棒 → 順番のしるし → お知らせ → 場所の名前）を、見えている物だけ上から順に積む。
// 体力・鍵・ペソ・ポーズ・地図とぶつかる行は、空いている側へずらし、入らなければ字を縮める（2026-12-31 作者「表示が重なってるところがあった」）
let midKey = '';
function midFit() {
  const boss = $('#boss'), notes = $('#notes'), cine = document.body.hasAttribute('data-cine'), toastOn = toastT > 0, bossOn = document.body.hasAttribute('data-boss'), kids = placeEl.firstElementChild;
  if (!kids) placeEl.dataset.y = ''; const key = [topW, topEl.textContent, bossOn, boss.textContent.length, notes.childElementCount, toastOn ? toastEl.textContent : '', kids ? kids.textContent : '', cine, bossEl.classList.contains('open'), player.hp > 0, stEl.childElementCount, stEl.textContent.length].join('|');
  if (key === midKey) return; midKey = key; if (cine) return;
  // ボス戦の間のお知らせは、ボスの顔にかぶらないように、体力の棒の名前の所に出す（2026-12-31）
  const say = toastOn && !!toastEl.textContent && bossOn && !!BOSS.e && !BOSS.e.meter; bossEl.classList.toggle('say', say); toastEl.style.visibility = say ? 'hidden' : '';
  if (say && bossSay.textContent !== toastEl.textContent) { bossSay.textContent = toastEl.textContent; bossSay.style.animation = 'none'; void bossSay.offsetWidth; bossSay.style.animation = ''; } else if (!say) bossSay.textContent = '';
  const side = ['#hp .hpb', '#solo-key', '#solo-peso', '#pausebtn', '#map', '#st'].map(q => $(q)).filter(e => e && e.checkVisibility()).map(grect).filter(q => q.width > 1), g0 = grect(game), GAP = 7; let y = 0;
  const row = (e, on, wide) => {
    e.style.top = e.style.transform = e.style.fontSize = e.style.width = ''; if (!on) return;
    if (y) e.style.top = Math.max(e.offsetTop, y) + 'px';
    let b = grect(e); const mid = (g0.left + g0.right) / 2; let L = g0.left + 10, R = g0.right - 10;
    for (const q of side) if (b.top < q.bottom + 3 && b.bottom > q.top - 3) { if ((q.left + q.right) / 2 < mid) L = Math.max(L, q.right + 10); else R = Math.min(R, q.left - 12); }
    if (b.width > R - L) { if (wide) e.style.width = (R - L) + 'px'; else e.style.fontSize = Math.max(9, parseFloat(getComputedStyle(e).fontSize) * (R - L - 38) / (b.width - 38)).toFixed(1) + 'px'; b = grect(e); }
    const x = Math.max(L - b.left, 0) || Math.min(R - b.right, 0); if (x) e.style.transform = `translateX(calc(-50% + ${x.toFixed(1)}px))`;
    y = e.offsetTop + e.offsetHeight + GAP;
  };
  row(topEl, !!topEl.textContent); row(boss, bossOn, true); row(notes, notes.childElementCount > 0); row(toastEl, toastOn && !say);
  if (say) { const n = [...bossSay.textContent].reduce((a, c) => a + (c === ' ' ? .3 : 1), 0); bossSay.style.fontSize = Math.min(15, (bossSay.clientWidth - 12) / n).toFixed(1) + 'px'; }
  if (kids) { const at = Math.max(+placeEl.dataset.y || 0, y); placeEl.style.top = placeEl.style.transform = ''; if (at > placeEl.offsetTop) placeEl.style.top = at + 'px'; placeEl.dataset.y = at; let x = 0; for (const e of kids.children) { const b = grect(e); for (const q of side) if (b.width && (q.left + q.right) / 2 < GW / 2 && b.top < q.bottom + 2 && b.bottom > q.top - 12) x = Math.max(x, q.right + 10 - b.left); } if (x) placeEl.style.transform = `translateX(${x.toFixed(1)}px)`; }   // 出ている間は上へもどさない（とちゅうで動くと読みにくい）
}
function updateHud() {
  if (!player) return;
  // 体力：数字は出さない（読み上げ用の名前にだけ入れる）。3割を切ったら赤くなって光る
  const hs = `体力 ${Math.ceil(player.hp)} / ${player.max}`;
  if (hs !== hpStr) { hpStr = hs; hpBar.setAttribute('aria-label', hs); hpFill.style.width = hpLag.style.width = (player.hp / player.max * 100) + '%'; const lo = player.hp < player.max * .3; hpBar.classList.toggle('low', lo && player.hp > 0); hpFill.style.background = lo ? 'linear-gradient(#ff8a6a,#d33a2c)' : ''; }
  // スタミナと技ゲージ。足りなくて使えなかったときは赤く光る
  staFill.style.width = (player.sta / player.staMax * 100) + '%'; staEl.classList.toggle('fail', player.staFail > 0);
  for (let i = 0; i < 3; i++) {
    const v = Math.round(clamp(player.gauge - i, 0, 1) * 40) / 40;   // このマークのたまり具合（0〜1）
    if (v !== pmLast[i]) { pmLast[i] = v; pmFill[i].setAttribute('y', 29 - v * 28); pmFill[i].setAttribute('height', v ? v * 28 + 1 : 0); pmEls[i].classList.toggle('on', v >= 1); }
  }
  gauEl.classList.toggle('full', player.gauge >= GAUGE.special); gauEl.classList.toggle('fail', player.gFail > 0);
  const s = (player.burnT > 0 ? '<span style="background:#c2410c">燃焼</span>' : '') + (player.slowT > 0 ? '<span style="background:#1d6fa8">鈍足</span>' : '') + (player.flatT > 0 ? '<span style="background:#8a5a12">ぺちゃんこ</span>' : '')
    + (player.shockT > 0 ? '<span style="background:#a18a00">しびれ</span>' : '') + (player.blindT > 0 ? '<span style="background:#8a7a40">まぶしい</span>' : '')
    + SOLO.buffs.map(b => `<span style="background:${b.o.staFree ? '#a87600' : '#b3341f'}">${b.label} ${Math.ceil(b.t)}</span>`).join('') + (lockT ? '<span style="background:#b91c1c">ロック中</span>' : '');
  if (s !== stStr) { stEl.innerHTML = s; stStr = s; }
  const tl = Math.max(0, Math.ceil(timeLeft));
  if (document.body.hasAttribute('data-spect') !== spect) { document.body.toggleAttribute('data-spect', spect); if (spect) joyOff(); }   // 観戦中は操作のボタンを隠す
  // 持ち替え中は、持ち替えた先のマス（武器かロケラン）を光らせる
  const ws = slotsEl.firstChild, bs = slotsEl.lastChild, swp = player.swapT > 0, rkw = player.wt === 'rocket';
  if (ws.classList.contains('swapping') !== (swp && !rkw)) ws.classList.toggle('swapping', swp && !rkw);
  if (bs.classList.contains('swapping') !== (swp && rkw)) bs.classList.toggle('swapping', swp && rkw);
  if (mode === 'solo') { if (topEl.textContent !== SOLO.top || topW !== GW) { topEl.textContent = SOLO.top; topW = GW; } midFit(); }   // 1人用：solo.js が決める（PenGame.solo.top）
  else if (mode === 'practice') topEl.textContent = 'れんしゅう';
  else if (!online && rule.re) {
    // 撃破数のルール：時間と、倒れている間は復活までの秒。下の帯に点数（チーム戦はチームの合計）
    topEl.textContent = !player.alive && gs === 'play' ? `復活まで ${Math.max(1, Math.ceil(RULE_N.revive - player.st))}… / ${mmss(tl)}` : `のこり ${mmss(tl)}`;
    const nm = n => esc(n.length > 4 ? n.slice(0, 4) + '…' : n);
    const h = rule.team ? `<span class="t0">みかた <b>${teamPts(player.team)}</b></span><span class="t1">てき <b>${teamPts(1 - player.team)}</b></span>`
      : ranking().map(f => `<span${f === player ? ' class="me"' : ''}><i>${f.place}</i>${nm(f.name)}<b>${score(f)}</b></span>`).join('');
    if (h !== scStr) { scoreEl.innerHTML = h; scStr = h; }
  }
  else if (!online && rule.bo) {
    // 1対1：ラウンドと時間。下の帯に、勝ったラウンドの数（●）
    topEl.textContent = `ラウンド${round}　${mmss(tl)}`;
    const dots = f => '●'.repeat(f.rw) + '○'.repeat(Math.max(0, RULE_N.duelWins - f.rw));
    const h = fighters.map(f => `<span${f === player ? ' class="me"' : ''}>${esc(f.name.length > 5 ? f.name.slice(0, 5) + '…' : f.name)}<b>${dots(f)}</b></span>`).join('');
    if (h !== scStr) { scoreEl.innerHTML = h; scStr = h; }
  }
  // 勝利画面では倒れた羽も並べるために起こすので、残りの数はそのまま（数えなおすと「残り 4人」になる）
  else if (!cer) topEl.textContent = `${spect && !online ? '観戦中　' : ''}残り ${fighters.filter(f => f.alive).length}人 / ${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`;
  // スキルボタン：ストックが1つたまるまで暗く、3つで金色（長押しで必殺技）。武器ボタンは、その武器に武器の技があるときだけ出す
  const gcd = (player.gauge >= GAUGE.skill ? 0 : (1 - player.gauge / GAUGE.skill) * 100) + '%', warp = WT[player.wt].act === 'warp';   // 杖：スキルボタンはワープ（スタミナ）、武器ボタンは魔法陣（技ゲージ）
  sklBtn.style.setProperty('--cd', warp ? (player.sta >= MOVES.staff.wp.sta ? '0%' : (1 - player.sta / MOVES.staff.wp.sta) * 100 + '%') : gcd);
  const sl = warp ? 'ワープ' : 'スキル'; if (sklBtn.firstChild.textContent !== sl) { sklBtn.firstChild.textContent = sl; sklBtn.querySelector('svg').innerHTML = HIC[warp ? 'warp' : 'skl']; }
  sklBtn.classList.toggle('full', player.gauge >= GAUGE.special);
  const nsk = !!WT[player.wt].noSk; if (sklBtn.classList.contains('off') !== nsk) sklBtn.classList.toggle('off', nsk);   // ロケランを持っている間：スキル・必殺技はない
  if (runBtn.classList.contains('on') !== RUN.on) { runBtn.classList.toggle('on', RUN.on); runBtn.setAttribute('aria-pressed', RUN.on); }   // ダッシュの切り替え：走る間は金色
  const act = WT[player.wt].act;
  if (wpnBtn.hidden !== !act) wpnBtn.hidden = !act;
  // 武器ボタンの名前は武器の技で変わる（盾・大剣：ガード、双剣：ステップ、銃：リロード、グローブ：つかむ）。見切りのあと反撃できる間も光らせる
  const wl = act === 'step' ? 'ステップ' : act === 'reload' ? 'リロード' : act === 'grab' ? 'つかむ' : act === 'sweep' ? 'はらう' : act === 'bat' ? '打ち返す' : warp ? '魔法陣' : act === 'fling' ? '飛ぶ' : act === 'hook' ? 'ひっかける' : 'ガード'; if (wpnBtn.firstChild.textContent !== wl) { wpnBtn.firstChild.textContent = wl; wpnBtn.querySelector('svg').innerHTML = HIC[warp ? 'circ' : HIC[act] ? act : 'guard']; }
  wpnBtn.classList.toggle('on', player.state === 'guard' || player.mkT > 0 || player.state === 'reload');
  // 銃：上に残りの弾の数。空なら赤く、リロード中はボタンが時計まわりに明るくなる
  const gn = act === 'reload'; wpnBtn.classList.toggle('gun', gn);
  if (gn) {
    const mg = WT[player.wt].mag, am = `${player.ammo}/${mg}`; if (ammoEl.textContent !== am) ammoEl.textContent = am;
    wpnBtn.classList.toggle('empty', player.ammo <= 0);
    wpnBtn.style.setProperty('--cd', player.state === 'reload' ? (100 - player.st / WT[player.wt].rl * 100) + '%' : '0%');
  } else if (warp) wpnBtn.style.setProperty('--cd', gcd);
  else if (wpnBtn.style.getPropertyValue('--cd')) wpnBtn.style.removeProperty('--cd');
  // minimap：試合は舞台の全部。1人用は自分をまん中に SOLO.map m まで（近くのマスの当たりだけ描く。高さは自分の足もとからくらべる）
  const solo = mode === 'solo', S = mapC.width, half = solo ? SOLO.map : A + 1, mcx = solo ? player.pos.x : 0, mcz = solo ? player.pos.z : 0, py = solo ? player.pos.y : 0;
  const k = S / (2 * half), X = x => (x - mcx + half) * k, Z = z => (z - mcz + half) * k;
  mx.fillStyle = solo ? '#c99f68' : STG.at.map; mx.fillRect(0, 0, S, S); const hm = !solo && STG.at.hue; if (hm) mx.drawImage(STG.topMap(), 0, 0, S, S);
  const cl = solo ? colNear(mcx - half, mcz - half, mcx + half, mcz + half).filter(c => c.h > py - .5).sort((a, b) => a.h - b.h) : hm ? [] : colliders;
  for (const c of cl) {
    const r = c.h - py; mx.fillStyle = r > 1.2 ? '#f6f1e2' : solo && r <= .4 ? '#dcc08e' : '#7a5a35';
    if (!c.yaw) { mx.fillRect(X(c.x0), Z(c.z0), (c.x1 - c.x0) * k, (c.z1 - c.z0) * k); continue; }
    mx.beginPath();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = a * c.hw, lz = b * c.hd; mx.lineTo(X(c.cx + lx * c.c + lz * c.s), Z(c.cz - lx * c.s + lz * c.c)); }
    mx.fill();
  }
  if (!solo) for (const c of chests) if (c.active) { mx.fillStyle = '#f2c230'; mx.fillRect(X(c.x) - 5, X(c.z) - 5, 10, 10); }
  for (const f of fighters) {
    if (!f.alive || f.isPlayer || (GIM.unseen(f) && !ally(f, player))) continue;
    mx.fillStyle = f === lockT ? '#ff2d1a' : ally(f, player) ? '#3a8dff' : '#d33a2c'; mx.beginPath(); mx.arc(X(f.pos.x), Z(f.pos.z), 7, 0, 7); mx.fill();
  }
  // 敵（1人用）：赤い点（大きい敵は大きく）。map: false の敵は出さない
  for (const e of foes) {
    if (!e.alive || e.map === false || Math.abs(e.pos.x - mcx) > half || Math.abs(e.pos.z - mcz) > half) continue;
    mx.fillStyle = e === lockT ? '#ff2d1a' : '#c0302a'; mx.beginPath(); mx.arc(X(e.pos.x), Z(e.pos.z), Math.max(4, e.r * k), 0, 7); mx.fill();
  }
  mx.save(); mx.translate(X(player.pos.x), Z(player.pos.z)); mx.rotate(-player.yaw);
  mx.fillStyle = '#fff'; mx.strokeStyle = '#000'; mx.lineWidth = 2; mx.beginPath(); mx.moveTo(0, 12); mx.lineTo(8, -8); mx.lineTo(-8, -8); mx.closePath(); mx.fill(); mx.stroke(); mx.restore();
}
// 画面の外の敵の矢印：近く（12m以内）にいるのに画面に映っていない敵の向きを、画面のまん中のまわりに出す。攻撃してくる途中なら赤
const arrEls = [0, 1, 2].map(() => { const e = document.createElement('i'); e.className = 'oarr'; labels.appendChild(e); return e; }), _cv = new THREE.Vector3();
function offArrows() {
  const on = gs === 'play' && player && player.alive && !isMenu();
  const L = on ? hitList().filter(f => f !== player && f.alive && !ally(f, player) && aimOk(f) && (f.pos.distanceTo(player.pos) < 12 || (!f.foe && SPK.charging(f))))
    .map(f => ({ f, d: f.pos.distanceTo(player.pos) })).sort((a, b) => (SPK.charging(b.f) ? 1 : 0) - (SPK.charging(a.f) ? 1 : 0) || a.d - b.d) : [];   // 必殺技のかまえは、遠くても必ず出す
  let n = 0;
  for (const { f, d } of L) {
    if (n >= arrEls.length) break;
    _cv.copy(f.pos).setY(midOf(f, .8)).applyMatrix4(camera.matrixWorldInverse);
    const s = toScreen(f.pos.clone().setY(midOf(f, .8))), M = 30;
    if (_cv.z < 0 && s.x > M && s.x < GW - M && s.y > M && s.y < GH - M) continue;   // 映っている
    let dx = _cv.x, dy = -_cv.y; if (_cv.z > 0) dy += Math.abs(_cv.z) * .6;   // うしろにいる敵は下向き
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const t = 1 / Math.hypot(dx / (GW * .34), dy / (GH * .3));   // 画面のまん中のまわりの楕円（下のアイテム欄・右のボタンに重ならない）
    const e = arrEls[n++], hot = f.state === 'attack' || f.state === 'rush' || f.state === 'charge' || f.state === 'skill' || f.state === 'special';
    e.style.display = 'block'; e.style.left = (GW / 2 + dx * t) + 'px'; e.style.top = (GH / 2 + dy * t) + 'px';
    e.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`;
    e.style.opacity = clamp(1.5 - d / 12, .8, 1).toFixed(2); e.classList.toggle('hot', hot); e.classList.toggle('sp', SPK.charging(f));
  }
  for (; n < arrEls.length; n++) arrEls[n].style.display = 'none';
}
function updateLabels(dt) {
  // 名前札：遠い相手は小さく、ロック中の相手は必ず表示。近い相手を優先して、重なった札は上へずらす
  const placed = [];
  const list = fighters.filter(f => f.tag).map(f => ({ f, d: f.pos.distanceTo(camera.position) })).sort((a, b) => a.d - b.d);
  for (const { f, d } of list) {
    const show = !isMenu() && (f.alive || f.st < 1) && (d < 30 || f === lockT) && !(GIM.unseen(f) && !ally(f, player));
    const s = show && toScreen(f.pos.clone().add(V3(0, f.p.head.children.length ? 2.35 : 2, 0)));
    if (!s || !s.ok) { f.tag.style.display = 'none'; continue; }
    const k = clamp(1.25 - d / 28, .65, 1);
    let y = s.y;
    for (const q of placed) if (Math.abs(q.x - s.x) < 70 * Math.max(k, q.k) && Math.abs(q.y - y) < 30) y = q.y - 30;
    placed.push({ x: s.x, y, k });
    f.tag.style.display = ''; f.tag.style.left = s.x + 'px'; f.tag.style.top = y + 'px';
    f.tag.style.transform = `translate(-50%,-100%) scale(${k.toFixed(2)})`;
    f.tag.style.opacity = f === lockT ? 1 : k < .8 ? .8 : 1;
    f.tag.lastChild.firstChild.style.width = (f.hp / f.max * 100) + '%';
    if (!online && rule.re) { const t = `${esc(f.name)}<b>${score(f)}</b>`; if (f.tagS !== t) { f.tag.firstChild.innerHTML = t; f.tagS = t; } }   // 撃破数のルール：名前の横に点数
  }
  if (foes.length) foeTags();
  bossTick(dt); plateTick();
  offArrows(); AIM.tick(dt);
  if (lockT) { const s = toScreen(lockT.pos.clone().setY(midOf(lockT, .8))); lockEl.style.left = s.x + 'px'; lockEl.style.top = s.y + 'px'; lockEl.style.visibility = s.ok ? 'visible' : 'hidden'; }
  for (let i = pops.length - 1; i >= 0; i--) {
    const o = pops[i]; o.t += dt; o.pos.y += dt * 1.3;
    if (o.t > .9) { o.el.remove(); pops.splice(i, 1); continue; }
    const s = toScreen(o.pos); o.el.style.left = s.x + 'px'; o.el.style.top = s.y + 'px'; o.el.style.opacity = s.ok ? 1 - Math.max(0, o.t - .5) / .4 : 0;
  }
  if (toastT > 0 && (toastT -= dt) <= 0) toastEl.style.opacity = 0;
}

// ---------- match flow ----------
// 席（スロット）ごとの見た目と初期位置。対人戦でも席番号でこの見た目を使う
// 席0はあなた（装備は「そうび」で選んだもの）。CPUの見た目と武器はここで決める
// potion・bomb：始めの持ち物。試合は何も持たずに始まる（2026-12-26 作者。アイテムは宝箱から。リュックだけ1つずつ＝GIM.bag）
const ROSTER = [
  { name: 'ペンピン', player: true, x: 0, z: 15, yaw: Math.PI, weapon: 'burning_sword', head: 'crown', body: 'cape', potion: 0, bomb: 0 },
  { name: 'ナイト', x: -15, z: 0, yaw: Math.PI / 2, weapon: 'frost_sword', head: 'knight', body: 'kcape', potion: 0, bomb: 0, agg: 1, skill: .55 },
  { name: 'マジョリン', x: 15, z: 0, yaw: -Math.PI / 2, weapon: 'twin_fang', head: 'wizard', body: 'none', potion: 0, bomb: 0, agg: 1.1, skill: .45 },
  { name: 'ボウケン', x: 0, z: -15, yaw: 0, weapon: 'blue_blaster', head: 'none', body: 'pack', potion: 0, bomb: 0, agg: .9, skill: .4 },
];
// CPUの名簿（2026-12-16 作者「CPUを増やして、それぞれに武器を固定させて、ランダムで戦いに出る」）。
// CPUと対戦・対人戦の空いた席では、試合ごとにこの中から3羽をランダムに選ぶ。れんしゅう・タイトル・ロビーは先頭の3羽（ROSTER と同じ）。
// 対人戦はホストが選んだ番号（試合の roster の c）を送るので、足すときは末尾に（番号がずれないように）。名前はすべて仮
const CPUS = [
  { name: 'ナイト', weapon: 'frost_sword', head: 'knight', body: 'kcape', agg: 1, skill: .55 },
  { name: 'マジョリン', weapon: 'twin_fang', head: 'wizard', body: 'none', agg: 1.1, skill: .45 },
  { name: 'ボウケン', weapon: 'blue_blaster', head: 'none', body: 'pack', agg: .9, skill: .4 },
  { name: 'ゴウケン', weapon: 'volcano_blade', head: 'viking', body: 'pack', agg: 1, skill: .5 },
  { name: 'ユキマル', weapon: 'blizzard_blade', head: 'none', body: 'cape', agg: .9, skill: .45 },
  { name: 'イナズマ', weapon: 'bolt_fang', head: 'none', body: 'kcape', agg: 1.15, skill: .45 },
  { name: 'キラリ', weapon: 'flash_blaster', head: 'crown', body: 'none', agg: .95, skill: .45 },
  { name: 'ホムラ', weapon: 'burning_sword', head: 'silk', body: 'cape', agg: 1.05, skill: .5 },
  { name: 'ゲンコツ', weapon: 'iron_knuckle', head: 'none', body: 'pack', agg: 1.15, skill: .5 },   // グローブ（2026-12-18）
  // 新しい武器の4羽（2026-12-31）：槍・ハンマー・魔法の杖・パチンコ
  { name: 'トツゲキ', weapon: 'iron_spear', head: 'head_toy_soldier', body: 'body_toy_soldier', agg: 1.05, skill: .5 },
  { name: 'ペッタン', weapon: 'heavy_hammer', head: 'head_matsuri_hachimaki', body: 'body_matsuri_happi', agg: 1, skill: .5 },
  { name: 'ホシミ', weapon: 'blue_rod', head: 'valkyrie', body: 'robe', agg: .95, skill: .5 },
  { name: 'パチロー', weapon: 'horn_sling', head: 'head_cowboy_hat', body: 'body_cowboy_vest', agg: 1, skill: .5 },
  { name: 'クルリ', weapon: 'gear_yoyo', head: 'head_propeller_cap', body: 'body_roller_dash', agg: 1.05, skill: .5 },   // ヨーヨー（2027-01-01）
];
GD.reg('cpus', CPUS);
// CPUを n 羽、重ならないようにランダムに選ぶ（CPUS の番号）
function pickCpus(n) { const a = CPUS.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); }
// ---------- 試合のルール（CPU戦。2026-12-16 作者が決めた。中身は企画書「試合のルール（CPU戦）」） ----------
// 友だちとの対戦・れんしゅうは surv（今までのルール）のまま。n：羽の数、re：倒されても復活して点数（とどめ・アシスト－倒された）を競う、
// team：2対2（自分＋席0のCPU 対 席1・2のCPU。味方の攻撃は当たらない）、sec：試合の時間（RULE_N の名前）、seats：席の呼び名
const RULES = {
  surv: { name: '生き残り', tag: '1回で終わり', n: 4, sec: 'survSec', seats: ['てき1', 'てき2', 'てき3'] },
  score: { name: '撃破数', tag: '復活あり', n: 4, re: true, sec: 'scoreSec', seats: ['てき1', 'てき2', 'てき3'] },
  duel: { name: '1対1', tag: '2本先取', n: 2, sec: 'roundSec', bo: true, seats: ['あいて'] },
  team: { name: 'チーム戦', tag: '2対2・復活あり', n: 4, re: true, team: true, sec: 'scoreSec', seats: ['みかた', 'てき1', 'てき2'] },
};
const RLIST = ['surv', 'score', 'duel', 'team'];
// ルールの数字（工房で変えられる）。survSec：生き残り・1対1の時間、scoreSec：撃破数・チーム戦の時間、revive：倒されてから復活まで、safe：復活してからの無敵（秒）
// duelWins：1対1で勝ちになるラウンドの数（2本先取）、roundSec：1対1の1ラウンドの時間
const RULE_N = { survSec: 150, scoreSec: 180, revive: 3, safe: 2, duelWins: 2, roundSec: 90, killPt: 2, assistPt: 1, deathPt: 1, assistSec: 8, assistDmg: 10 };
GD.reg('rule', RULE_N);
// ---------- ベータの鍵（2026-12-19 作者「1人用モードは完成するまで、自分と許可した人だけ」） ----------
// 1人用（「ひとりで」のカードの中身：ダンジョンとためしの部屋）は、合言葉を入れた端末だけ開く。合言葉はハッシュ（SHA-256）で持つ。
// 作者が工房（スタミナ・ゲージのタブ）で合言葉を変える・鍵を外せる。合言葉を変えると、前の合言葉で開けた端末もまたしまる。
// 注意：コードは公開なので、くわしい人がわざわざ外すのは止められない（ふつうに遊ぶ友達が入れないようにするだけ）
const BKEY = { solo: true, key: 'bd873054d46167d6eef1267efc21195cd2776d836302ebc9f80dfc1b50b833b2' };
GD.reg('beta', BKEY);
const betaHash = async t => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('penpen:' + String(t).trim())); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); };
const betaKey = () => { try { return localStorage.getItem('penpen-beta') || ''; } catch (e) { return ''; } };
// テスト（?mock）では開いている（?mock&beta で鍵のテスト）
const betaOk = () => !BKEY.solo || (Net.mock && !/[?&]beta\b/.test(location.search)) || betaKey() === BKEY.key;
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const curRule = () => RULES[save.cpu.rule] ? save.cpu.rule : 'surv';
let rule = RULES.surv, matchLen = 150;
// 点数（とどめ2点＋アシスト1点－倒された1点。2026-12-17 作者と決めた）。同点なら与えたダメージが多いほうが上（2026-12-16 Claude のおまかせ）
const score = f => f.kills * RULE_N.killPt + f.assists * RULE_N.assistPt - f.deaths * RULE_N.deathPt;   // とどめ2点・アシスト1点・倒される－1点（工房で変えられる）
const teamPts = t => fighters.filter(f => f.team === t).reduce((a, f) => a + score(f), 0);
const teamDealt = t => fighters.filter(f => f.team === t).reduce((a, f) => a + f.dealt, 0);
// 席 slot に CPUS[c] を座らせる（位置は席のもの。c が正しくなければ席の初めの CPU）
// 席ごとのCPUの強さ（0 弱い・1 普通・2 強い・3 最強。中身は js/cpu.js の LV）
const cpuLv = i => { const v = (save.cpu.lv || [])[i]; return Number.isInteger(v) && v >= 0 && v < 4 ? v : 1; };
const seatCpu = (slot, c) => Object.assign({}, ROSTER[slot], Number.isInteger(c) && CPUS[c] ? CPUS[c] : {});
// 通信で番号として送る状態（足すときは末尾に。古い版は知らない番号を idle として扱う）
const STATES = ['idle', 'attack', 'skill', 'dodge', 'stun', 'dead', 'guard', 'charge', 'rush', 'special', 'reload'];
const r2 = v => Math.round(v * 100) / 100;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const quiet = p => { if (p && p.catch) p.catch(e => console.warn(e)); return p; };
let endT = 0, won = false;
// online：対人戦の部屋にいるか。room：部屋の情報。match：いま遊んでいる試合（開始前・部屋の画面では null）
let online = false, room = null, match = null, spect = false, countN = 0;
// mode：'cpu'（CPUと対戦）／'practice'（練習モード）／'online'（対人戦）／'solo'（1人用。下の「1人用の接続口」）
let mode = 'cpu';
// 1人用：mod（js/solo.js が登録したもの）・run（いま遊んでいる回）・root（1人用の世界の形を入れる箱）・arena（しまっておく試合の舞台の当たり）
// sky/fog 空の色と霧・top 上の帯の文字・map ミニマップに映す広さ（まん中から端まで m）・downAt 自分が倒れた時刻・why 終わった訳
const SOLO = { mod: null, run: null, root: null, arena: null, sky: SKY, fog: [48, 100], top: '', map: 18, downAt: null, why: '', view: null, pw: null, pwRaw: null, btn: '', st: 'room', quiet: false, song: null, pace: 1, t0: 0, buffs: [], staT: 0, onFoe: null, loot: null };   // pw・pwRaw：強さの倍率（powSet）
const subs = [], matchSubs = [];
const unsub = a => { while (a.length) a.pop()(); };
const byId = id => fighters.find(f => f.id === id);

function myName() { let n = ''; try { n = localStorage.getItem('penpen-name') || ''; } catch (e) {} return n.trim().slice(0, 8) || 'ペンピン'; }
function saveName() { const el = $('#nm'); if (!el) return; try { localStorage.setItem('penpen-name', el.value.trim().slice(0, 8)); } catch (e) {} }
// picks：席1〜3に座らせる CPUS の番号（なしなら ROSTER のまま）
function offlineRoster(picks) { return ROSTER.map((o, i) => { const c = i && picks ? seatCpu(i, picks[i - 1]) : o; return Object.assign({}, c, i === 0 ? save.eq : {}, { id: 'p' + i, slot: i, cpu: !o.player, name: i === 0 ? myName() : c.name }); }); }
// ルールに合わせた名簿。seats：席ごとの CPUS の番号（-1 はランダム。選んだCPUと重ならないように選ぶ）
// 1対1：あいては向かいの席。チーム戦：みかたは自分のとなり、てき2羽は向かいの側に並ぶ
const TEAM_AT = [[0, 15, Math.PI], [2.5, 15.5, Math.PI], [-2, -15, 0], [2, -15, 0]];
function ruleRoster(R, seats) {
  const n = R.n - 1, picks = seats.slice(0, n).map(c => Number.isInteger(c) && CPUS[c] ? c : -1);
  const pool = pickCpus(CPUS.length).filter(c => !picks.includes(c));
  for (let i = 0; i < n; i++) if (picks[i] < 0) picks[i] = pool.length ? pool.shift() : pickCpus(1)[0];
  const list = offlineRoster(picks.concat(pickCpus(3)).slice(0, 3)).slice(0, R.n);
  if (R === RULES.duel) Object.assign(list[1], { x: 0, z: -15, yaw: 0 });
  list.forEach((o, i) => { if (i) o.lv = cpuLv(i - 1); });
  if (R.team) list.forEach((o, i) => Object.assign(o, { x: TEAM_AT[i][0], z: TEAM_AT[i][1], yaw: TEAM_AT[i][2], team: i < 2 ? 0 : 1 }));
  return list;
}
// ロビー：ものさしの上に4羽ならべる
const LINE = [-4.5, -1.5, 1.5, 4.5];
function lobbyRoster() { return offlineRoster().map((o, i) => Object.assign(o, { x: LINE[i], z: 1, yaw: 0 })); }
// タイトル：右手前に自分のペンペン、うしろのものさしの上に3羽
const TLINE = [3.6, .4, -2.6, -5.4];
function titleRoster() { return offlineRoster().map((o, i) => Object.assign(o, { x: TLINE[i], z: 1, yaw: i ? .55 : .8 })); }
// 練習モード：自分の前に、練習相手を3羽。ふだんは攻撃してこない（dummy）
// DUMMY_CPU：CPUS の番号。まん中はホムラ（炎に強い装備を試せるように、炎の武器を持つ羽を入れた。2026-12-25）。team：練習相手どうしの攻撃は当たらない
const DUMMY_AT = [[0, 15], [-3.2, 10.8], [0, 10], [3.2, 10.8]], DUMMY_CPU = [0, 7, 2];
// 「相手が攻撃する」（ポーズの切りかえ。atk）：攻撃してくるのは1羽ずつ（3羽いっしょだと、能力を確かめる前に倒されるため）。foe：いま攻撃してくる羽。
// ロックした相手が先。ロックしていなければ、いちばん近い羽。倒すか、ほかの羽をロックすると かわる。ほかの羽は元の場所へもどって見ている
const PRAC = { atk: false, foe: null, full: false };   // full：「技ゲージ いつも満タン」（ポーズの切りかえ。自分だけ）
function pracFoe() {
  const ok = f => f && f.alive && f.dummy, d = f => f.pos.distanceTo(player.pos);
  if (ok(lockT)) PRAC.foe = lockT;
  else if (!ok(PRAC.foe) || !fighters.includes(PRAC.foe)) PRAC.foe = fighters.filter(ok).sort((a, b) => d(a) - d(b))[0] || null;
  return PRAC.foe;
}
// 舞台ごとの始まりの場所（STG.at.seats。なければ今までの場所）
function seatAt(list, k) { const S = STG.at.seats; if (S) list.forEach((o, i) => { const p = S[k][k === 'all' ? o.slot : i]; if (p) Object.assign(o, { x: p[0], z: p[1], y: p[2], yaw: p[3] }); }); return list; }
function practiceRoster() {
  return offlineRoster(DUMMY_CPU).map((o, i) => Object.assign(o, { x: DUMMY_AT[i][0], z: DUMMY_AT[i][1], yaw: i ? 0 : Math.PI, dummy: i > 0, team: i ? 1 : null, potion: i ? 0 : 99, bomb: i ? 0 : 99, rocket: i ? 0 : WT.rocket.mag }));   // 練習ではロケランも最初から
}

// 舞台にのこっている技を全部片づける（試合・ラウンド・表彰の始め）：弾・爆弾・罠・かまえと発動の途中の必殺技・練っている玉
function clearField() {
  for (const a of [projs, bombs]) { for (const o of a) { if (o.wv || o.bk === 'orb' || o.circ) TF.drop(o.g); if (o.off) o.off(); scene.remove(o.g); } a.length = 0; }
  while (traps.length) removeTrap(traps[0].id, false);
  for (const f of fighters) { SPK.stop(f); SPK.auraOff(f); ARMS.orbOff(f); f.thru = null; if (f.spOut) { f.spOut = null; if (f.p.wpn) f.p.wpn.visible = true; } } SPK.clear();   // spOut：投げている槍は手にもどす
}
function spawnRoster(list) {
  for (const f of fighters) { FL.koEnd(f); ARMS.orbOff(f); scene.remove(f.p.root); clearGear(f.p); f.p.skel.dispose(); if (f.tag) f.tag.remove(); }
  clearField(); GIM.clear();
  for (const o of trails) { scene.remove(o.m); o.m.material.dispose(); } trails.length = 0;
  TF.clear();
  for (const o of pops) o.el.remove(); pops.length = 0;
  fighters = list.map(o => new Fighter(o)); player = fighters.find(f => f.isPlayer) || fighters[0];
  chestReset();
  setLock(null); refreshSlots(); spect = false; cer = null; watchF = null; round = 1; roundBrk = false;
  for (const f of fighters) if (f.tag) f.tag.classList.toggle('ally', ally(f, player));   // チーム戦の味方は青い札
}
function beginCam() { runOff(); const C = CAM; cam.yaw = player.yaw; cam.pitch = C.pitch; Object.assign(cam, { dist: C.dist, side: C.side, up: C.up, fwd: C.fwd, d: null, dH: 0, po: 0, lift: 0 }); cam.look.copy(player.pos).add(V3(0, 1.5, 0)); }
function startLocal(m) {
  online = false; match = null; mode = m; PRAC.foe = null; GD.use();
  rule = m === 'cpu' ? RULES[curRule()] : RULES.surv; matchLen = m === 'cpu' ? RULE_N[rule.sec] : 150; STG.use(STG.roll());
  spawnRoster(seatAt(m === 'practice' ? practiceRoster() : ruleRoster(rule, save.cpu.seats), m === 'practice' ? 'prac' : rule === RULES.duel ? 'duel' : rule.team ? 'team' : 'all')); beginCam(); resStart(); gs = 'play'; timeLeft = matchLen;
  syncGs();
  toast(m === 'practice' ? 'れんしゅう：装備は ポーズで変えられる' : rule === RULES.duel ? '1対1：相手を倒せ！'
    : rule.team ? 'チーム戦：みかたと協力して、たくさん倒せ！' : rule.re ? '撃破数：たくさん倒して、倒されるな！' : '最後の1羽になれ！'); sfx('go');
  cv.focus?.();
}
const startOffline = () => startLocal('cpu'), startPractice = () => { PRAC.atk = PRAC.full = false; startLocal('practice'); };
// ----- ポーズ（スーパーUI。2026-12-24）：右上の黄色いボタンか Esc。止まっている間は frame が試合を進めない -----
// 通信対戦は止められないので出さない。ムービーと勝利画面の間も出さない
let paused = false, pauseV = '', atkWas = false;   // pauseV：'' メニュー・'eq' そうび（れんしゅうだけ）・'set' せってい・'help' あそびかた。atkWas：ポーズを開いたときの「相手が攻撃する」
const pauseEl = $('#pause');
// クーラーボックス（js/cooler.js）：開いている間は、ポーズと同じように試合を止める（COOL.open を frame が見る）
const COOL = window.CoolerKit({ $, save, writeSave, sfx, toast, gpt, grect, onOpen: freeKeys, onClose: () => { if (gs === 'play') cv.focus?.(); else if (gs === 'home' && cardK === 'solo') openCard('solo'); }, onApply: () => powAgain(true) });
// ショップ（js/shop.js）と、倒れたときの えらぶ画面。開いている間は、箱と同じように試合を止める
const SHOP = window.PenShop({ $, save, writeSave, sfx, HEADS, BODIES, WEAPONS, WLIST, WT, ELEM, isStart: (k, id) => k === 'weapon' && !!(WEAPONS[id] && WEAPONS[id].start), gearIcon: (k, id) => gearIcon(k, id), cardSpan: t => cardSpan(t), cardOf: (k, id) => cardOf(k, id), wName: id => wName(id), effects: (k, id) => GIM.text(k, id, true), coarse,
  onOpen: () => freeKeys(), onClose: v => { if (gs === 'play') cv.focus?.(); else if (v === 'shop' && gs === 'home' && cardK === 'solo') openCard('solo'); } });
// 冒険の間の保存（2026-12-31）：「いま やめた」のと同じ中身を書く（ペソは半分・冷凍アイテムは1つ・もっていった回復薬と爆弾は のこりだけ）。
// 前は、冒険中に せってい を変えて読みこみ直すと、ひろった物が全部のこった。何も保存しないと、電話が来てページが消えたときに全部なくなった
saveAs = () => { const q = COOL.asQuit(); return q && Object.assign({}, save, q, { shop: SOLO.pack ? SHOP.asQuit(player && player.inv) : save.shop }); };
const saveRun = () => { if (COOL.run) writeSave(); };
addEventListener('pagehide', saveRun); document.addEventListener('visibilitychange', () => { if (document.hidden) saveRun(); });
const canPause = () => !COOL.open && !SHOP.open && !online && !paused && !cer && !CINE.on && (gs === 'play' || gs === 'ending');
// 押したままのボタン・スティックをはなす（もどったときに勝手に動かない）
function freeKeys() {
  for (const k in keys) keys[k] = false; held.clear(); pressed.clear(); Object.assign(HOLD, { atk: -1, skl: -1, dodge: -1, lock: -1, sp: false }); runOff();
  joyOff(); camId = aimPid = null;
}
function setPause(on) {
  if (on === paused || (on && !canPause())) return;
  paused = on;
  freeKeys();
  pauseEl.hidden = !on;
  if (on) { atkWas = PRAC.atk; renderPause(''); } else { pauseEl.innerHTML = ''; cv.focus?.(); }
}
// つづける（✕・Esc も）。れんしゅう：ポーズの間に選んだ装備に、その場で付けかえる（止まっている間は布などが進まないので、ここで）
function resumePlay() {
  setPause(false); if (mode !== 'practice') return;
  const ch = player.refit(save.eq);
  if (PRAC.atk !== atkWas) toast(PRAC.atk ? '相手が1羽ずつ攻撃してくる（ロックした相手が先）' : '相手は攻撃しない');
  else if (ch) { const f = GIM.text('body', player.body, true).find(q => q[0] === 'sp'); if (f) toast(f[1]); }   // 能力の使い方
}
function renderPause(v) {
  pauseV = v;
  const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const x = `<button class="pzx" id="pz-x" aria-label="試合にもどる">${svg('<path d="M5 5l14 14M19 5L5 19"/>')}</button><i class="c1"></i><i class="c2"></i><i class="c3"></i>`;
  const back = `<button class="pzb" id="pz-b" aria-label="ポーズにもどる"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 3L6 10l7 7" fill="none" stroke="#0d1c3c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  const PLAY = '<path class="f" d="M6 4l14 8-14 8z"/>', bt = (id, c, t, p) => `<button class="pbt ${c}" id="${id}">${svg(p)}${t}</button>`;
  if (v === 'eq') {
    // そうび（れんしゅうだけ）：一覧と説明はホームの「そうび」と同じ物（renderEquip）。3Dは止まっているので見せない
    pauseEl.innerHTML = `<div class="pzp gear"><div class="pzh">${back}<b>そうび</b><div class="ptabs" id="pz-slots"></div></div><div id="pz-pick"></div><div class="pzf"><div class="eqi" id="pz-inf"></div>${bt('pz-go', 'go1', 'つづける', PLAY)}</div>${x}</div>`;
    EQ.det = false; renderEquip();
    $('#pz-b').addEventListener('click', () => renderPause('')); $('#pz-go').addEventListener('click', resumePlay);
  } else if (v) {
    pauseEl.innerHTML = `<div class="pzp wide"><div class="pzh">${back}<b>${v === 'set' ? 'せってい' : 'あそびかた'}</b></div>
      <div class="cbody scroll"><div class="sets" id="pz-sets"></div></div>${x}</div>`;
    if (v === 'set') renderSet($('#pz-sets'), false); else renderHelp($('#pz-sets'));
    $('#pz-b').addEventListener('click', () => renderPause(''));
  } else {
    const prac = mode === 'practice', cool = mode === 'solo' && !!COOL.run, [name, info] = mode === 'solo' ? ['ひとりで', SOLO.at ? `たおれても あと${SOLO.tries}回 つづけられる・めざましどけい ${SOLO.clockUsed ? '使った' : SHOP.item.clock + 'つ'}` : SOLO.top] : [rule.name, topEl.textContent];
    pauseEl.innerHTML = `<div class="pzp${prac ? ' pp' : ''}"><div class="pzh">${svg('<path d="M4 3h6v18H4zM14 3h6v18h-6z"/>')}<b>ポーズ</b></div>
      ${prac ? `<div class="pzs pr"><p>相手が攻撃する<small>1羽ずつ。ロックした相手が先</small></p><button class="tog${PRAC.atk ? ' on' : ''}" id="pz-atk" aria-label="相手が攻撃する" aria-pressed="${PRAC.atk}">${PRAC.atk ? 'ON' : 'OFF'}</button></div><div class="pzs pr"><p>技ゲージ いつも満タン<small>スキルと必殺技を 何度でもためせる</small></p><button class="tog${PRAC.full ? ' on' : ''}" id="pz-full" aria-label="技ゲージ いつも満タン" aria-pressed="${PRAC.full}">${PRAC.full ? 'ON' : 'OFF'}</button></div>` : `<div class="pzs">${esc(name)}<span>${esc(info)}</span></div>`}
      <div class="pzg${prac || cool ? ' two' : ''}">${bt('pz-go', 'go1', 'つづける', PLAY)}${prac ? bt('pz-eq', 'eq', 'そうび', '<path class="f" d="M12 2.500l8 3v6c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10v-6z"/>') : ''}${cool ? bt('pz-ice', 'eq ice', 'クーラーボックス', '<path class="f" d="M3 10h18v10.500H3z"/><path d="M3.500 6.500h17M9 6V3h6v3"/>') : ''}
      ${bt('pz-set', '', 'せってい', '<circle cx="12" cy="12" r="5.500" stroke-width="4"/><path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2 2M17.400 17.400l2 2M4.600 19.400l2-2M17.400 6.600l2-2" stroke-width="3.500"/>')}${bt('pz-help', '', 'あそびかた', '<circle cx="12" cy="12" r="10"/><path d="M9 9.500a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.100-1.500 2.200M12 17.600v.1"/>')}
      ${bt('pz-re', '', 'やりなおす', '<path d="M20 12a8 8 0 1 1-2.500-5.800"/><path class="f" d="M21 2v6h-6z"/>')}${bt('pz-home', 'red', 'ホームへ', '<path class="f" d="M12 3L2.500 11.500H5V20h5v-5.500h4V20h5v-8.500h2.500z"/>')}</div>${x}</div>`;
    const on = (id, f) => $(id).addEventListener('click', f);
    on('#pz-go', resumePlay); on('#pz-set', () => renderPause('set')); on('#pz-help', () => renderPause('help'));
    if (cool) on('#pz-ice', () => { setPause(false); COOL.show(); }); on('#pz-re', restartMatch); on('#pz-home', leaveMatch);
    if (prac) { on('#pz-eq', () => renderPause('eq')); on('#pz-atk', () => { PRAC.atk = !PRAC.atk; renderPause(''); if (!coarse) $('#pz-atk').focus({ preventScroll: true }); }); on('#pz-full', () => { PRAC.full = !PRAC.full; renderPause(''); if (!coarse) $('#pz-full').focus({ preventScroll: true }); }); }
    if (mode === 'solo' && !SOLO.btn) $('#pz-re').remove();
  }
  $('#pz-x').addEventListener('click', resumePlay);
  if (!coarse) (v ? $('#pz-b') : $('#pz-go')).focus({ preventScroll: true });
}
function leaveMatch() { setPause(false); if (mode === 'solo') soloEnd('quit'); else goHome(); }
// やりなおす：1人用は、いったん終わってから、始めたときのカードのボタンをもう一度押す（回の中身は solo.js・trial.js がそのたびに作るため）
function restartMatch() {
  if (mode !== 'solo') { setPause(false); startLocal(mode); return; }
  const id = SOLO.btn; leaveMatch(); const b = document.getElementById(id); if (b) b.click();
}
$('#pausebtn').addEventListener('click', () => setPause(true));
$('#tores').addEventListener('click', () => { if (spect && !online && gs === 'play') timeUp(true); });   // CPU戦の観戦中：残っている羽をHPで並べて終わる
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });   // 電話やほかのアプリに切りかえたら止める
function checkEnd() {
  if (gs !== 'play' || mode === 'practice' || mode === 'solo' || (!online && rule.re)) return;   // 1人用は solo.js が決める（soloTick）   // 撃破数のルールは、倒されても復活するので時間まで続く
  const alive = fighters.filter(f => f.alive);
  if (online) {
    // 対人戦：自分が倒れても試合は続く（観戦）。残り1羽以下で終わり
    if (!player.alive && !spect) { spect = true; setLock(null); setTimeout(() => { if (gs === 'play') toast('観戦中… 最後まで見届けよう'); }, 1600); }
    if (alive.length <= 1) onlineEnd('');
    return;
  }
  // 1対1（2本先取）：どちらかが倒れたらラウンドの終わり
  if (rule.bo) { if (alive.length <= 1) roundEnd(alive[0] || null); return; }
  // CPU戦（生き残り・1対1）：自分が倒れても、最後の1羽まで観戦できる（2026-12-16 作者）。終わったら表彰（勝利画面）
  if (!player.alive && !spect && alive.length > 1) { spect = true; setLock(null); setTimeout(() => { if (gs === 'play' && spect) toast('観戦中… 右上の「結果へ」ですぐ終われます'); }, 1600); }
  if (alive.length <= 1) {
    if (alive[0]) alive[0].place = 1;
    won = player.place === 1; drawn = !alive.length;
    startCer(alive.slice(0, 1), alive.length ? '' : 'ひきわけ…');
  }
}
// ---------- 1対1の2本先取（2026-12-16 作者「すぐ決着がつくのが惜しい」→ 先取制） ----------
// round：いまのラウンドの番号、roundBrk：ラウンドとラウンドのあいだ（gs は ending。終わったら次のラウンド）
// 引き分けのラウンドはどちらの勝ちにもしない。長引かないよう、ROUND_MAX ラウンドで終わり（勝ったラウンドが多いほう。同じなら引き分け）
let round = 1, roundBrk = false;
const ROUND_MAX = 5;
function roundEnd(w, pre = '') {
  if (w) w.rw++;
  const [a, b] = fighters, done = (w && w.rw >= RULE_N.duelWins) || round >= ROUND_MAX;
  const sc = `${a.rw} − ${b.rw}`;
  if (done) {
    const win = a.rw === b.rw ? null : a.rw > b.rw ? a : b;
    fighters.forEach(f => { f.place = win ? (f === win ? 1 : 2) : 1; });
    won = win === player; drawn = !win;
    startCer(win ? [win] : [], `${pre}${win ? win.name + ' の勝ち！' : '引き分け'}（${sc}）`);
    return;
  }
  gs = 'ending'; endT = 2.4; roundBrk = true; setLock(null);
  if (w) { w.winT = 1; FL.win(w); FL.camOn(w); } if (!pre) koSlow();
  toast(`${pre}ラウンド${round}：${w ? w.name + ' の勝ち' : '引き分け'}（${sc}）`);
}
function nextRound() {
  round++; roundBrk = false;
  clearField();
  for (const f of fighters) {
    if (!f.alive) f.revive(); FL.stop(f);
    if (f.wi || f.wt === 'rocket') { f.wi = 0; f.setWeapon(f.weapons[0], true); }   // ラウンドの始めはメインの武器（ロケランもなくなる）
    f.ammoBy = {};
    Object.assign(f, { hp: f.max, orbT: 0, sta: STA.max, gauge: GAUGE.start, ammo: WT[f.wt].mag || 0, state: 'idle', st: 0, iT: 0, spawnT: 0, winT: 0, combo: 0, burnT: 0, slowT: 0, flatT: 0, slipT: 0, shockT: 0, blindT: 0, flash: 0, hs: 0, vy: 0, dash: false, rushTo: null, mkT: 0 });
    GIM.reset(f); Object.assign(f.inv, f.inv0); f.kb.set(0, 0, 0); f.pos.copy(f.home); f.yaw = f.homeYaw; f.p.root.visible = true; f.p.root.rotation.x = 0; f.sync();
    if (f.cpu) { f.ai.target = null; f.ai.t = 0; }
  }
  refreshSlots(); beginCam(); timeLeft = RULE_N.roundSec; gs = 'play';
  toast(`ラウンド${round}　はじめ！`); sfx('go');
}
// 勝利画面を始める（win：勝った羽。少しして並べる）
// 勝った瞬間：決めポーズとカメラ（js/flair.js）。CER_WAIT 秒たってから表彰に並べる。とどめの一撃は一瞬ゆっくり（通信では時計がずれるのでしない）
const CER_WAIT = 2.3, koSlow = () => { if (!online) Object.assign(SLOW, { k: .35, t: .45 }); };
function startCer(win, msg) { gs = 'ending'; endT = CER_WAIT + 3.1; cer = { t: 0, set: false, win }; setLock(null); if (msg) toast(msg); for (const f of win || []) { f.winT = 1; FL.win(f); } FL.camOn((win || []).includes(player) ? player : (win || [])[0]); if (fighters.some(f => !f.alive && f.st < .1)) koSlow(); }
function timeUp(skip) {
  if (!online && rule.re) { scoreEnd(); return; }
  if (!online && rule.bo) {   // 1対1：時間切れは残りHP（の割合）が多いほうのラウンド。同じなら引き分けのラウンド
    const [a, b] = fighters, d = a.hp / a.max - b.hp / b.max;
    roundEnd(Math.abs(d) < 1e-6 ? null : d > 0 ? a : b, 'タイムアップ！ ');
    return;
  }
  const alive = fighters.filter(f => f.alive).sort((a, b) => b.hp - a.hp);
  if (!online) {
    // 残っている羽を、残りのHPの順に並べる
    alive.forEach((f, i) => { f.place = i + 1; });
    won = player.place === 1; drawn = false;
    startCer(alive.slice(0, 1), skip ? '' : 'タイムアップ！ 残りHPで順位を決めます');
    return;
  }
  onlineEnd('タイムアップ！ 残りHPで順位を決めます');
}
// 友だちとの対戦の終わり（2026-12-24）。CPU戦と同じ表彰をする。端末ごとに少し見え方がずれるので、
// 順位は部屋を作った人の端末が決めて配る（イベント 'res' の o・w）。与えたダメージは、それぞれの端末が自分の動かした羽の分を知らせる（d）
function onlineEnd(msg, ord, win) {
  if (!ord) {
    const alive = fighters.filter(f => f.alive).sort((a, b) => b.hp - a.hp || a.slot - b.slot);
    alive.forEach((f, i) => { f.place = i + 1; });
    ord = fighters.slice().sort((a, b) => a.place - b.place).map(f => f.id); win = alive[0] ? alive[0].id : '';
  }
  startCer([], msg); onlineOrder(ord, win);
  const ev = { k: 'res', d: {} }; for (const f of fighters) if (f.owned) ev.d[f.id] = Math.round(f.dealt);
  if (room && room.host) { ev.o = ord; ev.w = win; }
  netEvent(ev);
}
function onlineOrder(ord, win) {
  const w = byId(win), old = cer.win[0]; cer.ord = ord; cer.win = w ? [w] : [];
  ord.forEach((id, i) => { byId(id).place = i + 1; });
  won = w === player; drawn = !w;
  if (cer.set && old !== w) placeCeremony();   // もう並べたあとに、ちがう順位が届いた
}
// 'res' が届いた：ダメージは本人（CPU は部屋を作った人）の分だけ、順位は部屋を作った人の分だけ使う
function onRes(e) {
  const host = e.u === room.hostId, D = e.d && typeof e.d === 'object' ? e.d : {};
  match.dealt = match.dealt || {};
  for (const f of fighters) if (!f.owned && (f.id === e.u || (f.cpu && host)) && isFinite(D[f.id])) match.dealt[f.id] = clamp(+D[f.id], 0, 99999);
  const o = e.o; if (!host || !Array.isArray(o) || o.length !== fighters.length || !fighters.every(f => o.includes(f.id))) return;
  if (gs === 'play') onlineEnd('', o, e.w); else if (gs === 'ending' && cer) onlineOrder(o, e.w);
}
// 撃破数のルールの順位（同点なら与えたダメージ。それも同じなら同じ順位）
function ranking() {
  const a = fighters.slice().sort((x, y) => score(y) - score(x) || y.dealt - x.dealt);
  a.forEach((f, i) => { f.place = i && score(f) === score(a[i - 1]) && f.dealt === a[i - 1].dealt ? a[i - 1].place : i + 1; });
  return a;
}
// 撃破数のルールの勝ち負け。win：勝った羽（チーム戦はチームの2羽。同点ならいない＝引き分け）
function scoreWinners() {
  const a = ranking();
  if (rule.team) {
    const d = teamPts(0) - teamPts(1) || teamDealt(0) - teamDealt(1);
    return d ? fighters.filter(f => f.team === (d > 0 ? 0 : 1)) : [];
  }
  const top = a.filter(f => f.place === 1); return top.length === 1 ? top : [];
}
// 勝利画面（撃破数のルール）：タイムアップのあと、みんなを ものさしの前に並べ、勝った羽を真ん中のものさしの上に。
// cer：{ t：タイムアップからの時間, set：並べたか, win：勝った羽 }。勝った羽（winT）・負けた羽（loseT）は武器をしまって演出（CER）
let cer = null;
function scoreEnd() {
  const win = scoreWinners();
  won = win.includes(player); drawn = !win.length;
  startCer(win, 'タイムアップ！');
}
// 勝った羽はものさしの上（前）、負けた羽はそのうしろの左右（上の順位ほど近く）
const CER_AT = { 1: [[0, 1]], 2: [[-1.1, 1], [1.1, 1]] }, CER_LOSE = [[-2.7, -1.3], [2.7, -1.3], [-4.5, -2.4], [4.5, -2.4]];
function placeCeremony() {
  if (cer.ord) cer.ord.forEach((id, i) => { const f = byId(id); f.place = i + 1; f.winT = f.loseT = 0; });
  const [cx, cz, cy = 0, C] = STG.at.cer || [0, 0], CA = C || CER_AT, CL = C ? C.L : CER_LOSE;   // 舞台ごとの、表彰の場所 [x, z, 床の高さ, 立つ所]
  clearField(); FL.camOn(null); cer.set = true; for (const f of fighters) FL.stop(f); cerAt(0);
  const others = (rule.re ? ranking() : fighters.slice().sort((a, b) => a.place - b.place)).filter(f => !cer.win.includes(f)), W = cer.win.length ? cer.win : [];
  const put = (f, x, z) => {
    x += cx; z += cz; if (!f.alive) f.revive();
    Object.assign(f, { state: 'idle', st: 0, vy: 0, spawnT: 0, iT: 0, dash: false, hs: 0, burnT: 0, slowT: 0, flatT: 0, slipT: 0, shockT: 0, blindT: 0, flash: 0 });
    f.kb.set(0, 0, 0); f.pos.set(x, groundAt(x, z, cy), z); f.yaw = 0; f.p.root.visible = true; f.sync();
  };
  // 武器をしまって、演出を始める（cerPick。チーム戦の2羽は少し内側を向き合い、0.1秒ずらす）。引き分けは みんな負けの演出
  const K = cerPick();
  W.forEach((f, i) => { put(f, CA[W.length][i][0], CA[W.length][i][1]); f.winT = 1; f.stow(); f.cerA = { k: K.w, t: -.1 * i }; if (W.length > 1) f.yaw = i ? -.25 : .25; });
  others.forEach((f, i) => { put(f, CL[i][0], CL[i][1]); f.loseT = 1; f.stow(); f.cerA = { k: K.l[i % K.l.length], t: -rnd(0, .25), sd: CL[i][0] < 0 ? 1 : -1 }; });
  for (const a of [projs, bombs]) { for (const o of a) { if (o.wv || o.bk === 'orb' || o.circ) TF.drop(o.g); if (o.off) o.off(); scene.remove(o.g); } a.length = 0; }
  document.body.setAttribute('data-cer', '');   // 操作のボタンなどを隠す
  sfx('go');
}
// 勝利画面のカメラ：前から勝った羽を見る。結果を出したら、勝った羽が画面の左に来るよう右へずらす（結果は右に出る）
const cerCam = { pos: V3(0, 1.95, 5.4), look: V3(0, 1.05, 1) };
function cerAt(sx, k = 1) { const [cx, cz, cy = 0, C] = STG.at.cer || [0, 0], z = C ? C.z : 5.4, lz = C ? 0 : 1, up = C ? .3 : 0; cerCam.pos.lerp(V3(cx + sx, cy + 1.95 + up, cz + z), k); cerCam.look.lerp(V3(cx + sx, cy + 1.05 + up, cz + lz), k); }
function ceremonyCamera(dt) {
  setFov(50); setFog(48, 100);
  const sx = gs === 'end' ? (cer.win.length > 1 ? 2.35 : 1.9) : 0, k = Math.min(1, dt * 3);
  cerAt(sx, k);
  camera.position.copy(cerCam.pos); camera.lookAt(cerCam.look);
}
// ---------- 勝利画面の演出（2026-12-17 作者と決めた） ----------
// 武器はしまって（stow）、両方のヒレと体で動く。全部の武器で同じ。勝った羽・負けた羽ごとにランダムに選ぶ（負けた羽どうしはなるべく別のもの）。
// pose(t, A)：始まってからの時間 t の姿勢（A は cerA）。ax/ay/az 右のヒレ（前後・水平・外へ開く。0 でたらす）、bx/by/bz 左（書かなければ右の鏡うつし）、fl ヒレの長さ（倍）、
// spin 体のひねり（+ で左を向く）、tilt 体の横のかたむき、lean 体を前へ倒す（足は地面に残る）、hop 浮き、dsq かがみ（- でつぶれる）、
// f0/f1 右足・左足を上げる、fa 足を体につける（うつぶせ）、gl 左のヒレの長さ（書かなければ fl と同じ）、cape マントのゆれ、gloom どよーんの線（0〜1）、e 表情、mo 口の開き
// fx(f, a, b)：時間 a〜b の間に起きるできごと（光・砂煙・音）
const CER_KINDS = { win: ['banzai', 'flap', 'pose'], lose: ['stomp', 'slump', 'pound'] };
const CER_N = { ax: 0, ay: 0, az: 0, fl: 1, spin: 0, tilt: 0, lean: 0, hop: 0, dsq: 0, f0: 0, f1: 0, fa: 0, gloom: 0, e: 'happy', mo: .3 };
const kv = (K, t) => keyAt(K, t, 0);
const arc = (t, a, b, h) => t > a && t < b ? 4 * h * (t - a) * (b - t) / ((b - a) * (b - a)) : 0;   // a〜b に高さ h の山（跳ぶ）
const cyc = (t, L) => t - Math.floor(t / L) * L;   // くり返しの中の時間
const past = (a, b, L, x) => Math.floor((b - x) / L) > Math.floor((a - x) / L);   // a〜b の間に、L ごとにくり返す時刻 x を通ったか
const handAt = (f, i) => f.p.flips[i].hand.getWorldPosition(V3(0, 0, 0));
const footAt = (f, i) => f.p.feet[i].getWorldPosition(V3(0, 0, 0));
const kira = (f, pos, n) => { fxBill(IMP.star, pos, 0xfff2b0, .35, .55, false); sparks(pos, 0xffe27a, n, 3); sparks(pos, 0xffffff, n >> 1, 2.2); };
const CER = {
  // バンザイ：2回跳ねて、着地で両方のヒレを V の字に上げて胸をはる。あとは2秒ごとに小さく跳ねる
  banzai: {
    pose(t) {
      if (t < 1.1) return {
        hop: arc(t, .14, .5, .5) + arc(t, .6, .96, .5),
        dsq: kv([[0, 0], [.1, -.16], [.16, .06], [.46, .04], [.53, -.16], [.6, .06], [.92, .04], [1, -.18], [1.1, 0]], t),
        az: kv([[0, 0], [.1, .05], [.3, 2.15], [.5, 1.95], [.56, 1.6], [.76, 2.15]], t), ax: kv([[0, 0], [.1, .35], [.3, -.15]], t),
        lean: kv([[.95, 0], [1.1, -.12]], t), mo: .38 };
      const u = cyc(t - 1.1, 2);
      return { hop: arc(u, 1.3, 1.62, .18), dsq: kv([[1.2, 0], [1.28, -.1], [1.34, .05], [1.58, .03], [1.66, -.1], [1.8, 0]], u),
        az: 2.15 + kv([[1.2, 0], [1.3, -.25], [1.46, .12], [1.62, 0]], u), ax: -.15, lean: -.12, mo: .38 };
    },
    fx(f, a, b) {
      for (const x of [.14, .6]) if (a < x && b >= x) sfx('jump', f, .5);
      for (const x of [.5, .96]) if (a < x && b >= x) puff(f.pos, 0xe8d2ad, 3);
      if (a < 1 && b >= 1) { kira(f, f.pos.clone().add(V3(0, 1.85, 0)), 12); sfx('equip', f, .7); }
    },
  },
  // はばたき：両方のヒレをパタパタ羽ばたいて少し浮く（飛ぼうとする）→ 着地して胸をはる。あとはときどき小さく羽ばたく
  flap: {
    pose(t) {
      if (t < 1.5) {
        const w = Math.sin(t * Math.PI * 10), a = kv([[0, 0], [.1, 1], [1.1, 1], [1.25, 0]], t);   // 1秒に5回はばたく
        return { az: kv([[0, 0], [.1, 1], [1.15, 1], [1.3, .8]], t) + .75 * w * a, ax: kv([[0, 0], [.1, -.15], [1.15, -.15], [1.3, .35]], t),
          hop: kv([[0, 0], [.15, 0], [.7, .4], [1.05, .45], [1.25, 0]], t) + .03 * w * a,
          dsq: kv([[0, 0], [.12, .06], [1.2, .06], [1.28, -.18], [1.5, 0]], t), lean: kv([[0, 0], [.3, .08], [1.15, .08], [1.4, -.14]], t),
          f0: .05 * a, f1: .05 * a, mo: .35 };
      }
      const u = cyc(t - 1.5, 2.4), a = kv([[0, 0], [.08, 1], [.4, 1], [.5, 0]], u);
      return { az: .8 + .5 * Math.sin(u * Math.PI * 10) * a, ax: .35, hop: arc(u, .05, .45, .1), lean: -.14, mo: .35 };
    },
    fx(f, a, b) {
      if (b < 1.2 && past(a, b, .2, .05)) for (let i = 0; i < 2; i++) particle(handAt(f, i), 0xffffff, V3(rnd(-.6, .6), rnd(-.2, .3), rnd(-.6, .6)), rnd(.7, 1), rnd(.04, .06), .8);   // 羽が散る
      if (a < .1 && b >= .1) sfx('jump', f, .5);
      if (a < 1.25 && b >= 1.25) puff(f.pos, 0xe8d2ad, 4);
      if (a < 1.35 && b >= 1.35) { kira(f, f.pos.clone().add(V3(0, 1.85, 0)), 12); sfx('equip', f, .7); }
    },
  },
  // くるっと決め：その場で1回転 → 右のヒレで画面のこちらの ななめ上をビシッと指す（左のヒレはうしろへのばす）。
  // まっすぐこちらを指すと、ヒレが手前に縮んで短く見えるので、ななめ上にする
  pose: {
    pose(t) {
      const hold = { spin: Math.PI * 2 + .42, ax: -2.1, ay: -.55, az: .3, bx: .75, by: 0, bz: 1.05, tilt: -.06, lean: -.06, mo: .3 };
      if (t < .8) return {
        spin: kv([[0, 0], [.14, -.25], [.62, hold.spin]], t), hop: arc(t, .16, .6, .3),
        dsq: kv([[0, 0], [.12, -.16], [.2, .06], [.56, .03], [.64, -.14], [.8, 0]], t),
        az: kv([[0, 0], [.14, .05], [.3, 1.3], [.56, 1.3], [.68, hold.az]], t), bz: kv([[0, 0], [.14, .05], [.3, 1.3], [.56, 1.3], [.68, hold.bz]], t),
        ax: kv([[.56, 0], [.68, hold.ax]], t), bx: kv([[.56, 0], [.68, hold.bx]], t), ay: kv([[.56, 0], [.68, hold.ay]], t), by: 0,
        tilt: kv([[.56, 0], [.68, hold.tilt]], t), lean: kv([[.56, 0], [.68, hold.lean]], t), mo: .3 };
      const u = cyc(t - .8, 2.6);
      return Object.assign({}, hold, { ax: hold.ax + kv([[1.6, 0], [1.7, -.22], [1.9, 0]], u), hop: arc(u, 1.6, 1.85, .06) });
    },
    fx(f, a, b) {
      if (a < .16 && b >= .16) sfx('jump', f, .5);
      if (a < .7 && b >= .7) { kira(f, handAt(f, 0), 10); sfx('equip', f, .7); }
    },
  },
  // じだんだ：足を交互にドンドン（着くたびに体がつぶれる）、ヒレを下に突っぱってぶるぶる。顔は怒りとしょんぼりを交互に
  stomp: {
    pose(t) {
      const u = cyc(t, .44), r = u < .22 ? Math.sin(u / .22 * Math.PI) : 0, l = u >= .22 ? Math.sin((u - .22) / .22 * Math.PI) : 0, sh = Math.sin(t * 44) * .07;
      const ang = cyc(t, 1.8) < 1.25;
      return { f0: r * .2, f1: l * .2, tilt: (r - l) * .11, hop: (r + l) * .025, dsq: -.04, lean: .1,
        ax: -.12 + sh, az: .42 + sh * .5, bx: -.12 - sh, by: 0, bz: .42 - sh * .5, e: ang ? 'angry' : 'sad', mo: ang ? .45 : .05 };
    },
    fx(f, a, b) { for (const [x, i] of [[.22, 0], [.44, 1]]) if (past(a, b, .44, x)) { f.sqv -= .9; puff(footAt(f, i), 0xe8d2ad, 2); } },
  },
  // がっくり：前に大きく倒れて低くつぶれ、ヒレがだらん。ときどきため息。頭の上に青い縦線（どよーん）
  slump: {
    pose(t) {
      const d = kv([[0, 0], [.5, 1]], t), u = t > .6 ? cyc(t - .6, 2.8) : 9, sg = kv([[0, 0], [.35, 1], [.9, 0]], u);   // sg：ため息（すって、はく）
      const lean = .58 * d - .14 * sg;
      return { lean, dsq: -.18 * d + .08 * sg, ax: -lean - .08, az: .06, tilt: .04 * Math.sin(t * 1.3), gloom: kv([[.3, 0], [1, 1]], t), e: 'sad', mo: .12 * sg };
    },
    fx(f, a, b) {
      if (b > .6 && past(a - .6, b - .6, 2.8, .45)) {   // ため息の白い息
        const o = f.p.jaw.getWorldPosition(V3(0, 0, 0)), fw = f.fwd();
        for (let i = 0; i < 3; i++) particle(o.clone().addScaledVector(fw, .1), 0xffffff, fw.clone().multiplyScalar(rnd(.4, .7)).add(V3(rnd(-.15, .15), -.15, rnd(-.15, .15))), .8, .07, -.2, true);
      }
    },
  },
  // 地面をたたく：うつぶせに倒れて、ヒレで地面を交互にドンドンたたき、足もバタバタ（ヒレが短く、立ったままでは地面にとどかないため）。
  // 倒れながら横（頭をまん中）へ向く（前から見ると頭のてっぺんしか見えず、何をしているか分からないため）
  pound: {
    pose(t, A) {
      const d = kv([[0, 0], [.12, -.12], [.45, 1]], t), u = cyc(t, .36), r = Math.sin(u / .36 * Math.PI * 2), go = kv([[.35, 0], [.5, 1]], t);
      // R 上げる（上の外）・H たたく（下。ヒレを 1.2倍に伸ばすと地面にとどく）。右と左を交互に
      const R = { ax: 1.2, az: .5, fl: 1 }, H = { ax: -1.4, az: .25, fl: 1.2 }, at = (k, x) => R[x] + (H[x] - R[x]) * k;
      const kr = .5 + .5 * r, kl = .5 - .5 * r, g = (k, x) => at(k, x) * go + (x === 'az' ? .3 : x === 'fl' ? 1 : 0) * (1 - go);
      return { spin: 1.25 * Math.max(0, d) * (A.sd || 1), lean: 1.42 * d, dsq: -.1 * d, fa: Math.max(0, d), ax: g(kr, 'ax'), az: g(kr, 'az'), fl: g(kr, 'fl'), bx: g(kl, 'ax'), by: 0, bz: g(kl, 'az'), gl: g(kl, 'fl'),
        f0: .12 * go * Math.max(0, -r), f1: .12 * go * Math.max(0, r), e: 'hurt', mo: .4 };
    },
    fx(f, a, b) {
      if (a < .45 && b >= .45) puff(f.pos.clone().addScaledVector(f.fwd(), .7), 0xe8d2ad, 5);
      if (b > .5) for (const [x, i] of [[.09, 0], [.27, 1]]) if (past(a, b, .36, x)) { f.sqv -= .4; puff(handAt(f, i), 0xe8d2ad, 2); }
    },
  },
};
// 体（ペンギンの形）を前へ c=cos・s=sin だけ倒したときの、いちばん低い所（体の座標の原点から）。体のまん中の線の点だけで見る
let BLOW = null;
function bodyLow(c, s, sx, sy) {
  if (!BLOW) { const a = penguinGeos().body.attributes.position; BLOW = []; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) < .02) BLOW.push(a.getY(i), a.getZ(i)); }
  let lo = 0; for (let i = 0; i < BLOW.length; i += 2) { const v = BLOW[i] * sy * c - BLOW[i + 1] * sx * s; if (v < lo) lo = v; }
  return lo;
}
// 足を前へ a だけ回したときの、足のいちばん低い所（足の置き場所から）。足は外へ 0.5 ひらいている（i：0 右・1 左）
const FLOW = [];
function footLow(i, a) {
  if (!FLOW[i]) { const g = penguinGeos().foot.attributes.position, w = .5 * (i ? 1 : -1); FLOW[i] = []; for (let j = 0; j < g.count; j++) FLOW[i].push(g.getY(j), g.getZ(j) * Math.cos(w) - g.getX(j) * Math.sin(w)); }
  const c = Math.cos(a), s = Math.sin(a), L = FLOW[i]; let lo = 0;
  for (let j = 0; j < L.length; j += 2) { const v = L[j] * c - L[j + 1] * s; if (v < lo) lo = v; }
  return lo;
}
// どよーんの線（青い縦線。カメラの方を向く板）
let GLOOM = null;
function gloomTex() {
  if (GLOOM) return GLOOM;
  const c = document.createElement('canvas'); c.width = 64; c.height = 52; const x = c.getContext('2d');
  x.strokeStyle = '#4a63d8'; x.lineCap = 'round'; x.lineWidth = 4;
  [[10, 30], [22, 44], [34, 36], [46, 46], [56, 26]].forEach(([px, h]) => { x.beginPath(); x.moveTo(px, 4); x.lineTo(px, h); x.stroke(); });
  GLOOM = new THREE.CanvasTexture(c); return GLOOM;
}
// 演出を選ぶ：勝った羽はみんな同じもの（前の試合と同じものは続けない）、負けた羽はなるべく別のもの
let cerLast = '';
function cerPick() {
  const w = pick(CER_KINDS.win.filter(k => k !== cerLast)), l = CER_KINDS.lose.slice();
  for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; }
  cerLast = w; return { w, l };
}
let drawn = false;
function showResult() {
  gs = 'end';
  // 勝った数を数える（れんしゅうは数えない）
  if (won && (mode === 'cpu' || mode === 'online')) { save.wins[mode]++; writeSave(); }
  Snd.jingle(won ? 'win' : 'lose');
  // スーパーUI（2026-12-24。友だちとの対戦も同じ）：左は勝った羽の3D（表彰）、右に 勝ち負け・ルール・順位の表・ボタン。文の説明は出さない（点数の決まりは「あそびかた」）
  const panel = $('#panel'), side = !!cer, sec = Math.round(matchLen - Math.max(0, timeLeft)), place = `${player.place}位 <small>/ ${fighters.length}羽</small>`;
  const rtx = won ? '勝利！' : side && drawn ? '引き分け' : '敗北…', ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`, num = v => `<b>${v}</b>`;
  // cols：[見出し, 値]。1つ目をいちばん大きく出す
  const table = (list, cols) => `<table class="rank"><tr><th></th><th></th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr>${list.map((f, n) => `<tr class="${f === player ? 'me' : ''}${f.team != null ? ' t' + f.team : ''}" style="--n:${n}"><td class="p${f.place}">${f.place}</td><td class="nm">${esc(f.name)}</td>${cols.map((c, x) => `<td>${x ? c[1](f) : num(c[1](f))}</td>`).join('')}</tr>`).join('')}</table>`;
  const D = (online && match && match.dealt) || {}, dealt = ['ダメージ', f => Math.round(D[f.id] !== undefined ? D[f.id] : f.dealt)];
  if (online && cer && cer.ord) cer.ord.forEach((id, i) => { byId(id).place = i + 1; });
  let chip = online ? '友だちと対戦' : rule.name, h2 = place, body;
  if (rule.re) {   // 撃破数・チーム戦：点数の順
    if (rule.team) h2 = `<span class="tsc"><span class="t0">みかた ${teamPts(player.team)}</span> − <span class="t1">てき ${teamPts(1 - player.team)}</span></span>`;
    body = table(ranking(), [['点数', score], ['撃破', f => f.kills], ['アシスト', f => f.assists], ['倒された', f => f.deaths]]);
  } else if (rule.bo) {   // 1対1：勝ったラウンドの数と、全部のラウンドのダメージの合計
    h2 = `${fighters[0].rw} − ${fighters[1].rw}`; chip += `・${RULE_N.duelWins}本先取`;
    body = table(fighters.slice().sort((a, b) => a.place - b.place || b.rw - a.rw), [['ラウンド', f => f.rw], dealt]);
  } else {   // 生き残り・友だちとの対戦：倒れた順
    chip += ` ${mmss(sec)}`; body = table(fighters.slice().sort((a, b) => a.place - b.place), [['撃破', f => f.kills], dealt]);
  }
  const bt = (id, c, t, p) => `<button class="pbt ${c}" id="${id}">${ic(p)}${t}</button>`, RE = '<path d="M20 12a8 8 0 1 1-2.500-5.800"/><path class="f" d="M21 2v6h-6z"/>', HM = '<path class="f" d="M12 3L2.500 11.500H5V20h5v-5.500h4V20h5v-8.500h2.500z"/>';
  panel.className = 'scale rsl';
  panel.innerHTML = `<div class="rcol"><div class="rhd"><div class="res ${won ? 'win' : 'lose'}" data-t="${rtx}">${rtx}</div><div><p class="rchip">${chip}</p><h2>${h2}</h2></div></div>
    <div class="srows"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i>${body}</div>
    <div class="rbt">${online ? bt('again', 'go1', '部屋に戻る', HM) : bt('totitle', '', 'ホームへ', HM) + bt('torule', '', 'ルール', '<path d="M5 22V3"/><path class="f" d="M5 3h14l-4 5 4 5H5z"/>') + bt('again', 'go1', 'もう一度', RE)}</div></div>`;
  $('#ov').classList.toggle('side', side);   // CPU戦は結果を右に出し、左に勝った羽を見せる（勝利画面）
  if (online) {
    if (room && room.host) quiet(Net.update(room.path, { state: 'lobby' }));
    $('#again').addEventListener('click', backToRoom);
  } else {
    $('#again').addEventListener('click', startOffline);
    $('#torule').addEventListener('click', () => goHome(null, 'cpu'));
    $('#totitle').addEventListener('click', () => goHome());
  }
  syncGs();
}

// ---------- 画面：タイトル・ホーム・そうび・ずかん ----------
// アイコン（48×48）。武器は種類ごとの形で、刃の色が属性の色になる
const ICO = (() => {
  const g = (b, st) => `<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="${st || '#1b2f57'}" stroke-width="2" stroke-linejoin="round">${b}</g></svg>`;
  const box = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="9" width="30" height="30" rx="7" fill="none" stroke="#cfe6ff" stroke-width="2" stroke-dasharray="4 3"/><path d="M15 33L33 15" stroke="#cfe6ff" stroke-width="2"/></svg>';
  const cape = c => g(`<path d="M14 8h20l8 32c-6 3-12-2-18 1-6-3-12 2-18-1z" fill="${c}"/><path d="M14 8h20" stroke="#ffc928" stroke-width="4"/>`, '#2a1416');
  return {
    vs: g('<path d="M9 6l20 20-3 3L6 9V6z" fill="#e8eef6"/><path d="M39 6L19 26l3 3L42 9V6z" fill="#e8eef6"/><rect x="11" y="27" width="10" height="4" transform="rotate(45 16 29)" fill="#ffc928"/><rect x="27" y="27" width="10" height="4" transform="rotate(-45 32 29)" fill="#ffc928"/><circle cx="10" cy="38" r="4" fill="#ffc928"/><circle cx="38" cy="38" r="4" fill="#ffc928"/>'),
    solo: g('<path d="M6 20h36v20H6z" fill="#b8742c"/><path d="M6 20c0-8 8-12 18-12s18 4 18 12z" fill="#d48d3a"/><path d="M6 20h36"/><rect x="20" y="17" width="8" height="10" rx="2" fill="#ffc928"/>'),
    eq: g('<path d="M6 34L10 12l9 10 5-14 5 14 9-10 4 22z" fill="#fff4c2"/><rect x="6" y="34" width="36" height="7" rx="2" fill="#fff4c2"/><circle cx="24" cy="37.5" r="2.4" fill="#e0243f"/>', '#3b2500'),
    w: {
      none: g('<g transform="scale(2)" stroke-width="1"><path d="M7 4c5 1 9 6 10 13 .3 2-1.5 3.5-3.4 2.6C9.5 17.5 6.4 12 6 6c0-1.4.4-2.2 1-2z" fill="#fff"/><path d="M9 7c3 2 5 6 5.6 10" stroke="#ded1c0" stroke-width="1.6" fill="none"/></g>'),
      sword: c => g(`<path d="M36 4l6 2-1 6-20 20-6-6z" fill="${c}"/><path d="M12 24l12 12-3 3-12-12z" fill="#ffc928"/><path d="M13 33l-6 6 2 2 6-6" fill="#8a5a2b"/>`),
      onehand: c => g(`<path d="M36 4l6 2-1 6-20 20-6-6z" fill="${c}"/><path d="M12 24l12 12-3 3-12-12z" fill="#ffc928"/><path d="M13 33l-6 6 2 2 6-6" fill="#8a5a2b"/>`),
      great: c => g(`<path d="M34 3l10 1 1 10-22 22-10-10z" fill="${c}"/><path d="M8 22l18 18-3 3L5 25z" fill="#ffc928"/><path d="M12 36l-7 7 2 2 7-7" fill="#8a5a2b"/>`),
      dual: g('<path d="M10 4h4v26h-4z" fill="#e8eef6"/><path d="M5 30h14v3H5z" fill="#ffc928"/><path d="M10 33h4v9h-4z" fill="#8a5a2b"/><path d="M34 4h4v26h-4z" fill="#e8eef6"/><path d="M29 30h14v3H29z" fill="#ffc928"/><path d="M34 33h4v9h-4z" fill="#8a5a2b"/>'),
      spear: g('<path d="M42 3l1 12-5-2-3-5z" fill="#e8eef6"/><path d="M37 10l2 2L8 43l-2-2z" fill="#8a5a2b"/><path d="M34 12l4 4" stroke="#ffc928" stroke-width="4"/>'),
      staff: g('<path d="M30 16l3 3L10 44l-3-3z" fill="#8a5a2b"/><circle cx="36" cy="11" r="7" fill="#9b6dff"/><circle cx="34" cy="9" r="2" fill="#fff" stroke="none"/>'),
      glove: g('<path d="M12 18c0-6 6-10 14-10s12 4 12 10v10c0 6-5 10-12 10h-4c-6 0-10-4-10-10z" fill="#e0443c"/><path d="M10 26c-4 0-6 2-6 5s3 5 7 4" fill="#e0443c"/><rect x="13" y="36" width="22" height="7" rx="2" fill="#fff"/>'),
      gun: g('<path d="M6 16h30v8H6z" fill="#4fb6ff"/><path d="M36 17h6v6h-6z" fill="#c98a4a"/><path d="M12 24h9l-2 16h-8z" fill="#ffc928"/>'),
      snipe: g('<path d="M3 22h42v5H3z" fill="#5b6b7e"/><rect x="16" y="14" width="14" height="6" rx="3" fill="#2b3644"/><path d="M8 27h10l-3 12H8z" fill="#8a5a2b"/>'),
      rocket: g('<path d="M4 18h34v12H4z" fill="#5aa04a"/><path d="M38 16l8 8-8 8z" fill="#e0443c"/><path d="M14 30h8v10h-8z" fill="#8a5a2b"/>'),
      sling: g('<path d="M22 25h4v18h-4z" fill="#8a5a2b"/><path d="M11 5h5c0 10 3 16 8 16s8-6 8-16h5c0 13-5 21-13 21s-13-8-13-21z" fill="#8a5a2b"/><path d="M13 9c3 9 19 9 22 0" fill="none" stroke="#e0443c" stroke-width="2.5"/><circle cx="24" cy="13.5" r="3.2" fill="#cfd6e0"/>'),
      yoyo: g('<path d="M26 20C30 8 38 4 42 12" fill="none" stroke="#e0443c" stroke-width="2.5"/><circle cx="21" cy="28" r="16" fill="#ffc928"/><circle cx="21" cy="28" r="11" fill="#3a5fa8"/><path d="M14 25l3.5 3 3.5-5 3.5 5 3.5-3v5a7 6 0 0 1-14 0z" fill="#ffc928"/>'),
    },
    head: {
      none: box,
      crown: g('<path d="M7 33L9 13l8 9 7-13 7 13 8-9 2 20z" fill="#ffc928"/><rect x="7" y="33" width="34" height="6" rx="2" fill="#f2b632"/><circle cx="24" cy="36" r="2.6" fill="#e0243f"/>', '#7a4b00'),
    },
    body: {
      none: box,
      cape: cape('#d33a2c'), kcape: cape('#2e63b8'),
      pack: g('<rect x="12" y="10" width="24" height="28" rx="6" fill="#b8742c"/><path d="M12 20h24"/><rect x="17" y="24" width="14" height="9" rx="2" fill="#d48d3a"/><rect x="9" y="37" width="30" height="7" rx="3.5" fill="#4f8a3a"/>', '#3a2410'),
      tread: g('<rect x="6" y="26" width="36" height="14" rx="7" fill="#5b6b7e"/><circle cx="13" cy="33" r="4" fill="#cfd6e0"/><circle cx="24" cy="33" r="4" fill="#cfd6e0"/><circle cx="35" cy="33" r="4" fill="#cfd6e0"/><path d="M17 26V15h14v11" fill="#ffc928"/>'),
      armor: g('<path d="M10 12l8-4h12l8 4-2 10v16l-12 6-12-6V22z" fill="#c9d4e3"/><path d="M24 12v30"/><path d="M13 22h22" stroke="#5d7fb8" stroke-width="3"/>'),
      wings: g('<path d="M24 24C18 12 8 9 4 13c4 2 4 6 2 10 4 0 6 4 4 8 6-2 12-3 14-7z" fill="#fff"/><path d="M24 24c6-12 16-15 20-11-4 2-4 6-2 10-4 0-6 4-4 8-6-2-12-3-14-7z" fill="#fff"/>'),
      neck: g('<path d="M10 9c0 14 6 22 14 22s14-8 14-22" fill="none" stroke="#ffc928" stroke-width="3"/><path d="M24 31l5 6-5 6-5-6z" fill="#3fb6e8"/>'),
    },
  };
})();
const BLADE_HEX = { none: '#e8eef6', fire: '#ff9b3d', ice: '#bff3ff', thunder: '#ffe12e', wind: '#8ee8c2' };
// 小さな絵（アイコン）：ふだんは img/gear/ の絵を使う（その場で3Dから全部描くと、そうび画面を最初に開くときに止まるため。2026-12-25）。
// **形・色を変えたら `bash tools/test/run.sh thumbs.js` で作り直す**（`"thumbs.js check"` は、作り直しわすれを調べる）。工房で色を変えた武器だけ、今までどおりその場で描く
const THUMB_LIVE = Net.mock && /[?&]thumbs/.test(location.search);   // 絵を作る道具のとき
const thumbUrl = (kind, id) => `img/gear/${kind}-${id}.webp`;
// その場で描く：3Dの形をそのまま小さな絵にする（1つにつき1回だけ描いて覚えておく）。build(sc) は場面に形を置いて、あとで捨てる物の一覧を返す
// 大きさと位置は build で合わせなくてよい：広い画角で1回描いて絵の端を測り、2回目で四角にぴったり入れる（はしが切れない・小さく写らない。2026-12-27）
const THUMB = {};
function thumb(key, build) {
  if (key in THUMB) return THUMB[key];
  THUMB[key] = null;
  const S = 480, D = 3.6, rt = new THREE.WebGLRenderTarget(S, S), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .1, 20), th = 2 * Math.tan(30 * Math.PI / 180);
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), uk = outlineM.uniforms.uK.value, px = new Uint8Array(S * S * 4); let del = [];
  const draw = q => { outlineM.uniforms.uK.value = th * q / 160 * 1.3; renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px); };   // q：画面のうち見える割合（輪郭線の太さを、どの絵でも同じにする）
  try {
    sc.fog = new THREE.Fog(0, 1e4, 2e4);   // 本編と同じ描き方（霧あり）を使う
    del = build(sc);
    cam.position.set(0, 0, D); cam.lookAt(0, 0, 0);
    let q = 1, x0 = 0, y0 = 0;
    for (let n = 0; n < 2; n++) {   // 2回測る（1回目は小さく写って端があらいため）
      draw(q); let l = S, r = -1, t = S, b = -1;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (px[(y * S + x) * 4 + 3] > 60) { if (x < l) l = x; if (x > r) r = x; if (S - 1 - y < t) t = S - 1 - y; if (S - 1 - y > b) b = S - 1 - y; }
      if (r < 0) break;
      const k = Math.max(r - l + 1, b - t + 1) / S * 1.06, cx = x0 + (l + r + 1) / 2 / S * q, cy = y0 + (t + b + 1) / 2 / S * q; q *= k; x0 = cx - q / 2; y0 = cy - q / 2;
      cam.setViewOffset(S, S, x0 * S, y0 * S, q * S, q * S);
    }
    draw(q);
    const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), img = x.createImageData(S, S);
    for (let y = 0; y < S; y++) img.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);   // 上下を戻す
    x.putImageData(img, 0, 0);
    const o = document.createElement('canvas'), ox = o.getContext('2d'); o.width = o.height = 240; ox.imageSmoothingQuality = 'high'; ox.drawImage(c, 0, 0, 240, 240);   // 大きく描いてちぢめる（ギザギザを消す）
    THUMB[key] = o.toDataURL();
  } catch (e) { console.warn(e); }
  renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); outlineM.uniforms.uK.value = uk;
  rt.dispose(); for (const o of del) disposeTree(o);
  return THUMB[key];
}
// 形の本当の大きさ（点を1つずつ見る。Box3.setFromObject は、かたむけた物を大きく見つもる）
function tightBox(o) {
  const bb = new THREE.Box3(), v = V3(0, 0, 0); o.updateMatrixWorld(true);
  o.traverse(m => { const a = m.isMesh && !m.userData.ol && m.geometry.attributes.position; if (a) for (let i = 0; i < a.count; i++) bb.expandByPoint(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld)); });
  return bb;
}
// 武器を見せる置き方（小さな絵・ずかんで同じ）。正面（+z）から見て、2つの物が重ならないように並べ、真ん中を原点に合わせて返す
function layWeapon(id) {
  const g = new THREE.Group(), w = buildWeapon(id), u = w.userData, off = u.off, R = Math.PI / 2;
  const put = (o, x, y, z, tilt, k, face) => { const t = new THREE.Group(); t.add(o); face(o); t.position.set(x, y, z); t.rotation.z = tilt; t.scale.setScalar(k); g.add(t); return t; };
  const up = sd => o => { o.rotation.order = 'YXZ'; o.rotation.set(-R, -R * sd, 0); }, side = o => o.rotation.set(0, R, 0);   // up：刃を上に、面を前に（sd = -1 で裏の面。銃は これで銃口が右を向く）。side：銃口を右へ、上を上に
  if (u.glove) for (const [o, x, sd] of [[w, -.27, -1], [off, .27, 1]]) put(o, x, 0, 0, 0, 1, o => { o.rotation.order = 'YXZ'; o.rotation.set(0, sd * R, Math.PI - sd * .16); });   // グローブ：拳を上・手の甲を前に
  else if (u.gun || u.snipe || u.rocket) put(w, 0, 0, 0, u.gun ? .12 : u.snipe ? .42 : .22, 1, u.gun ? up(-1) : side);
  else if (u.pair) for (const [o, sd] of [[w, 1], [off, -1]]) put(o, sd * .17, 0, 0, -sd * .62, 1, up(sd));   // 双剣：V の形にひらく
  else if (u.yoyo) put(w, 0, 0, 0, .1, 1, o => { o.rotation.order = 'YXZ'; o.rotation.set(-R, -R + .5, 0); });   // ヨーヨー：面を ななめ前へ
  else { put(w, 0, 0, 0, -.72, 1, up(1)); if (off) put(off, .5, .02, .06, -.08, 1.2, () => {}); }   // 剣は刃先を右上へ。盾は あいている右下へ
  const c = tightBox(g).getCenter(V3(0, 0, 0)), box = new THREE.Group(); g.position.copy(c).negate(); box.add(g);
  return box;
}
function weaponThumb(id) {
  if (!WK || !WK.has(id)) return null;
  if (!THUMB_LIVE && !GD.look[id]) return thumbUrl('weapon', id);
  return thumb('w:' + id, sc => { const o = layWeapon(id); sc.add(o); return [o]; });
}
// 頭と体の装備（js/gear.js で作った物）：頭は少し横から、体はうしろ（表）から
function gearThumb(kind, id) {
  if (!GK || !GK.has(kind, id)) return null;
  if (!THUMB_LIVE) return thumbUrl(kind, id);
  return thumb(kind + ':' + id, sc => {
    const it = new THREE.Group(), turn = new THREE.Group(), vw = kind === 'body' ? BODIES[id].vw : null; buildGear({ head: it, back: it, torso: it }, { head: kind === 'head' ? id : 'none', body: kind === 'body' ? id : 'none' });
    tightBox(it).getCenter(it.position).negate(); turn.add(it); turn.rotation.set(.22, vw != null ? vw : kind === 'head' ? -.35 : Math.PI - .4, 0); sc.add(turn);   // vw：前から撮る物（ローブの本・マフラーの結び目が見えるように）
    return [it];
  });
}
function gearIcon(kind, id) {
  if (kind === 'weapon') {
    const th = weaponThumb(id); if (th) return `<img class="wth" src="${th}" alt="">`;
    const t = wType(id), w = ICO.w[t]; return typeof w === 'function' ? w(BLADE_HEX[wElem(id)]) : w;
  }
  const th = gearThumb(kind, id); if (th) return `<img class="wth" src="${th}" alt="">`;
  return (kind === 'head' ? ICO.head : ICO.body)[id] || ICO.head.none;
}
const KIND = { head: { name: '頭', list: HEADS }, body: { name: '体', list: BODIES }, weapon: { name: '武器' }, sub: { name: 'サブ武器' } };
// 装備の効果の文字（そうび・ずかん）。頭と体は GIM.text（実際の数字から作る）、武器は表に fx: [['up', '…']] と書くと出る（まだ全部なし）。full は くわしく（数字つき）
const FXM = { up: '▲', down: '▼', sp: '★' };
const fxOf = (kind, id, full) => kind === 'head' || kind === 'body' ? GIM.text(kind, id, full) : (WEAPONS[id] || {}).fx || [];
const fxHtml = (L, no = 'なし') => `<span class="fxs">${L.length ? L.map(([k, t]) => `<span class="${k}">${FXM[k]} ${esc(t)}</span>`).join('') : `<span class="no">${no}</span>`}</span>`;
// 武器の種類ごとに、その種類で選べる属性の武器
const variants = t => WLIST.filter(id => wType(id) === t);
// 武器を1本ずつ並べる（そうび・ずかん）
// 名前の文字の数（全角1・半角0.55）。枠の幅に入るように文字を小さくするのに使う（CSS の --n）
const fitN = t => [...t].reduce((a, c) => a + (c.charCodeAt(0) < 256 ? .55 : 1), 0).toFixed(2);
// 「プロペラ・パイロットキャップ」のように長い名前は、・ で2行にする（1行だと 5px になって読めない）
const fitSpan = t => { const i = t.length > 10 ? t.indexOf('・') : -1; return i < 0 ? `<span style="--n:${fitN(t)}">${esc(t)}</span>` : `<span class="two" style="--n:${Math.max(fitN(t.slice(0, i + 1)), fitN(t.slice(i + 1)))}">${esc(t.slice(0, i + 1))}<br>${esc(t.slice(i + 1))}</span>`; };
// アイテム欄の武器の名前：長い名前は「バーニング／ソード」のように2行にする
const WCUT = /^(.+?)(ソード|ブレード|ファング|ブラスター|スナイパー|ナックル|バズーカ|スピア|ランス|ハンマー|ロッド|スリング|ヨーヨー)$/;
const slotName = t => { const m = t.length > 5 && t.match(WCUT); return m ? `<span class="two" style="--n:${Math.max(fitN(m[1]), fitN(m[2]))}">${esc(m[1])}<br>${esc(m[2])}</span>` : fitSpan(t); };
// 一覧のカードの名前：どのカードも同じ大きさの字で、多くて2行（作者 2026-12-25「文字の大きさがバラバラ」）。1行は7文字まで入る。それより長い行だけ小さくする（--n）
const cardOf = (kind, id) => { const o = KIND[kind] && KIND[kind].list && KIND[kind].list[id]; return o ? o.card || o.name : id; };
const cardSpan = t => { const L = t.includes('|') ? t.split('|') : t.length > 7 && WCUT.test(t) ? t.match(WCUT).slice(1) : [t]; return `<span style="--n:${Math.max(7, ...L.map(fitN))}">${L.map(esc).join('<br>')}</span>`; };
const weaponCell = (id, sel) => `<button class="cell wc${sel ? ' sel' : ''}" data-id="${id}" aria-pressed="${!!sel}">${gearIcon('weapon', id)}${cardSpan(wName(id))}${WEAPONS[id] && WEAPONS[id].box ? '<em class="box">宝箱</em>' : wElem(id) !== 'none' ? `<em class="el ${wElem(id)}">${ELEM[wElem(id)].name}</em>` : ''}</button>`;
// おしらせ（2026-12-17 作者「ベータ版なので更新しなくていい。ボタンと表示だけ残す」→ 空にした。前のおしらせは docs/changelog.md。出したいときは工房の「おしらせ」から足す）
const NEWS = [];
// 工房で足したおしらせ（日付の新しい順。同じ日ならコードのおしらせより前）
NEWS.push(...GD.news.map(n => ({ d: String(n.d || ''), t: n.t, b: String(n.b || '') })).concat(NEWS.splice(0)).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
const SHOWN = ['title', 'home', 'equip', 'zukan', 'sres'];   // sres：1人用の結果
const isMenu = () => gs === 'title' || gs === 'home' || gs === 'equip' || gs === 'zukan' || gs === 'room' || gs === 'sres';
function setMsg(t) { const m = $('#msg'); if (m) m.textContent = t || ''; }
function busy(b) { document.querySelectorAll('#panel button,#h-cb button').forEach(x => { x.disabled = b; }); }
const dragHint = coarse ? 'なぞって回す・2本指で拡大' : 'ドラッグで回す・ホイールで拡大';
document.querySelectorAll('[data-drag]').forEach(e => { e.textContent = dragHint; });
document.querySelectorAll('[data-ico]').forEach(e => { e.innerHTML = ICO[e.dataset.ico]; });
$('#h-face').innerHTML = '<img src="img/ui/face.webp" alt="">';   // ホームの名前の札の顔（作者のUIの案から切り出した絵）
$('#t-tap span').textContent = (coarse ? 'タップ' : 'クリック') + 'してスタート';

// スタジオ表示（そうび・ずかん）：机の舞台を隠して、紺の背景と光る台の上にペンペンを置く
let STAGE = [], studioOn = false;
const studioBg = canvasTex(512, 512, (x, w, h) => {
  const gr = x.createRadialGradient(w / 2, h * .56, 10, w / 2, h * .56, w * .72);
  gr.addColorStop(0, '#3a7cc2'); gr.addColorStop(.55, '#1c4277'); gr.addColorStop(1, '#0f2546');
  x.fillStyle = gr; x.fillRect(0, 0, w, h);
});
const ped = new THREE.Group();
{
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, .12, 48), toonMat(0x7fd3ff, { shade: 0x5a8fd0 }));
  top.position.y = -.06; top.receiveShadow = true; ped.add(top);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.5, 64), new THREE.MeshBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .005; ped.add(ring);
  // 足元のかげ（トゥーンの塗りは影を受けないので、うすい丸を置く）
  const blob = new THREE.Mesh(new THREE.CircleGeometry(.55, 32), new THREE.MeshBasicMaterial({ color: 0x0a1830, transparent: true, opacity: .35, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = .008; ped.add(blob);
  ped.visible = false; scene.add(ped);
}
function captureStage() { STAGE = scene.children.filter(o => !o.isLight && o !== ped && o !== sun.target); STG.base = colliders.slice(); buildChests(STG.at.chests); }
// ---------- 対戦の舞台をえらぶ（2026-12-31。docs/battle.md の 9。形は js/stage.js） ----------
// 0 番は今までの舞台（buildWorld）。ほかの舞台は、はじめて使う時に作って とっておき、選んだ物だけ見せて、当たり・宝箱・空の色を入れかえる。試合のほか（ホーム・1人用）では必ず 0 番にもどす
// 回る台などは STG.tick が毎コマ動かす。角度は「試合の始めからの秒」だけで決める（通信では部屋の時計なので、みんな同じ角度になる）
const STK = window.StageKit({ THREE, V3, makeCol, makePoly, slider: o => sliderMake(Object.assign({ add: false }, o)), canvasTex, A, clamp, spin: .2, shd: () => SHD, sfx: (n, f, v) => sfx(n, f, v), fighters: () => fighters, mover: o => { const m = new Mover(o); m.live = true; movers.push(m); return m; } });
const NAV = NavKit({ V3, groundAt, ceilAt, insideSolid, pushOut, fenceIn, hit: () => gHit, A, G, JUMP: 1.5 });
const STG = { i: 0, at: STK.LIST[0], cur: null, made: [], base: null, t0: 0,
  // えらんでいる舞台（save.cpu.stg）：番号か 'r'（おまかせ＝試合ごとに どれか）
  want() { const v = save.cpu.stg; return v === 'r' ? 'r' : STK.LIST[v] ? v : 0; }, roll() { const v = STG.want(); return v === 'r' ? Math.floor(Math.random() * STK.LIST.length) : v; },
  use(i) {
    STG.t0 = clock; if (i === STG.i) return; if (STG.cur) { STG.cur.leave(); STG.cur.root.visible = false; }
    STG.i = i; STG.at = STK.LIST[i]; STG.cur = null;
    if (i) { let s = STG.made[i]; if (!s) { s = STG.made[i] = STK.make(i); scene.add(s.root); seeAdd(s.root, SEE.base); } STG.cur = s; setCols(s.cols.slice()); s.enter(); if (STG.at.nav) STG.nav(); } else setCols(STG.base.slice());
    buildChests(STG.at.chests); const m = scenery; scenery = ''; setScenery(m); if (i && !STG.cur.warm) { STG.cur.warm = true; STG.cur.root.visible = true; seeWarm(); STG.cur.root.visible = m === 'full'; }
  },
  // 頂上のかんむり（STG.at.king：{ x, z, y, r }）の上に立っているか
  onKing(f) { const k = mode !== 'solo' && STG.cur && STG.at.king; return !!k && f.alive && f.pos.y > k.y - .1 && f.pos.y < k.y + .6 && Math.hypot(f.pos.x - k.x, f.pos.z - k.z) < k.r; },
  kingTick(dt) {
    if (!STG.at.king || gs !== 'play') return;
    for (const f of fighters) { const on = STG.onKing(f) && !GIM.unseen(f); if (!on) { f.kgT = 0; continue; } const t0 = f.kgT || 0; f.kgT = t0 + dt; if (t0 <= .25 && f.kgT > .25) { sfx('tip', f, .9); TF.shock(f.pos.clone().setY(f.pos.y + .05), 2, 'gold', { h: .5 }); if (f.isPlayer && !STG.told) { STG.told = true; toast('かんむりの上：技ゲージが はやく たまる！'); } }
      if (Math.random() < dt * 16) particle(V3(f.pos.x + rnd(-.8, .8), f.pos.y + rnd(.1, .5), f.pos.z + rnd(-.8, .8)), pick([0xffc62e, 0xffe27a, 0xff9d2e]), V3(0, rnd(1.4, 2.4), 0), .7, .09, 0); }
  },
  // CPU の道案内の表（舞台の表に nav がある所だけ。はじめて使う時に作る）
  nav() { const s = STG.cur; if (!s || !STG.at.nav) return null; return s.nav || (s.nav = NAV.make()); },
  // 高さの色の地図（STG.at.hue：[高さ, 色] の表）。段のふちは こくする
  topMap() {
    const s = STG.cur; if (s.map) return s.map; const n = 120, cv = s.map = document.createElement('canvas'), x = cv.getContext('2d'), h = new Float32Array(n * n), hf = A + 1, L = STG.at.hue.map(([y, c]) => [y, new THREE.Color(c)]), I = x.createImageData(cv.width = n, cv.height = n), q = new THREE.Color(), v = V3();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { v.set(((i + .5) / n * 2 - 1) * hf, 0, ((j + .5) / n * 2 - 1) * hf); h[j * n + i] = STG.at.bound && STG.at.bound(v, 0) ? -9 : groundAt(v.x, v.z, 30); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const y = h[j * n + i], o = (j * n + i) * 4; if (y < -5) continue; let a = 0; while (a < L.length - 2 && y > L[a + 1][0]) a++; q.copy(L[a][1]).lerp(L[a + 1][1], clamp((y - L[a][0]) / (L[a + 1][0] - L[a][0]), 0, 1)); let e = 0; for (const [u, w] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) e = Math.max(e, y - (h[(j + w) * n + i + u] ?? y)); const k = e > .5 ? .55 : 1; I.data[o] = q.r * 255 * k; I.data[o + 1] = q.g * 255 * k; I.data[o + 2] = q.b * 255 * k; I.data[o + 3] = 255; }
    x.putImageData(I, 0, 0); return cv;
  },
  tick(dt) { STG.kingTick(dt); if (STG.cur) STG.cur.tick(dt, online && match ? (Net.now() - match.startAt) / 1000 : clock - STG.t0); } };
// 舞台の見せ方：full（試合：全部）・clean（タイトル・ホーム・部屋：床とものさしだけ残して、うしろをすっきり）・studio（そうび・ずかん）・solo（1人用：試合の舞台は全部隠す）
let scenery = 'full';
function setScenery(m) {
  if (m === scenery) return; scenery = m; studioOn = m === 'studio';
  for (const o of STAGE) o.visible = (m === 'full' && !STG.i) || (m === 'clean' && !!o.userData.base);
  if (STG.cur) STG.cur.root.visible = m === 'full';
  for (const c of chests) c.g.visible = m === 'full' && (c.active || c.fall > 0);
  const sky = m === 'solo' ? SOLO.sky : m === 'full' ? STG.at.sky : SKY;
  scene.background = studioOn ? studioBg : new THREE.Color(sky);
  scene.fog.color.set(sky);
  ped.visible = studioOn;
}
// 霧：タイトルとホームでは近めにかけて、うしろのごちゃごちゃを薄くする
function setFog(n, f) { if (scene.fog.near !== n || scene.fog.far !== f) { scene.fog.near = n; scene.fog.far = f; } }

// 画面（gs）が変わったときに、見た目の切り替え（HUDを隠す・画面を出す など）をまとめて行う
let gsShown = '', onlineShown = null;
const themeMeta = document.querySelector('meta[name=theme-color]');
// BGM：メニューの画面はホームの曲、試合は対戦の曲。試合が終わったら止める（結果画面で勝ち負けの短い曲）。1人用の回は quiet で止められる
function pickBgm() { if (gs !== 'end' && gs !== 'sres') Snd.bgm(isMenu() ? 'home' : (gs === 'ending' && !roundBrk) || (SOLO.run && SOLO.quiet) ? null : SOLO.run ? SOLO.song || 'room' : 'battle', SOLO.run ? SOLO.pace : 1); }   // 1人用：ふだんは探検の曲。ボスの体力の棒が出ている間は戦いの曲（bossShow の bgm）
function syncGs() {
  if (onlineShown !== online) { onlineShown = online; document.body.toggleAttribute('data-online', online); }
  if (gs === gsShown) return;
  gsShown = gs; document.body.dataset.gs = gs;
  pickBgm();
  for (const k of SHOWN) $('#' + k).hidden = gs !== k;
  $('#ov').style.display = gs === 'room' || gs === 'end' ? 'grid' : 'none';
  if (gs !== 'end') { $('#ov').classList.remove('side'); }
  if (gs !== 'ending' && gs !== 'end') document.body.removeAttribute('data-cer');
  document.body.toggleAttribute('data-re', !!(gs !== 'end' && !isMenu() && mode === 'cpu' && (rule.re || rule.bo)));   // 撃破数のルールの試合中（点数の帯を出す）
  setScenery(gs === 'equip' || gs === 'zukan' || gs === 'sres' ? 'studio' : isMenu() ? 'clean' : mode === 'solo' ? 'solo' : 'full');
  document.body.toggleAttribute('data-solo', mode === 'solo' && !isMenu());   // 1人用の試合中（solo.js が CSS で使える）
  // ページの背景色（iPhone のステータスバーのあたりに透けて見える色）を、画面の色に合わせる
  const bg = gs === 'title' ? '#dac6a5' : gs === 'home' || gs === 'room' ? '#0f2147' : studioOn ? '#17335d' : mode === 'solo' ? '#f1dfc2' : '#' + new THREE.Color(STG.at.sky).getHexString();
  document.body.style.background = bg; themeMeta.setAttribute('content', bg);
  if (!VIEW() && gs !== 'title') { camera.clearViewOffset(); viewKey = ''; }
  if (gs !== 'play' && gs !== 'ending') setPause(false);
  if (gs !== 'play') joyOff();   // スティックが画面から消えるとき（結果・ホームなど）は放す
  if (gs === 'play') layApply();   // ボタンが出たので、画面の外へ出ていないか測る
}

// ----- タイトル -----
function renderTitle() { spawnRoster(titleRoster()); gs = 'title'; syncGs(); }
// 「タップしてスタート」のボタンを押したときだけホームへ（2026-12-24 作者）
$('#t-tap').addEventListener('click', () => { if (gs !== 'title') return; goHome(); sfx('start'); });

// ----- ホーム -----
// ホームでは自分のペンペン1羽だけを、ものさしの上に立たせる
function homeRoster() { return [Object.assign(offlineRoster()[0], { x: 0, z: 1, yaw: 0 })]; }
// card：開いておくカード（部屋から出たときは「たいせん」に戻る）
function goHome(msg, card) {
  if (SOLO.run) soloTeardown();
  online = false; match = null; mode = 'cpu'; rule = RULES.surv; GD.use(); STG.use(0);
  spawnRoster(homeRoster()); Object.assign(lob, { a: -.42, p: .16, zoom: 1, idle: 0 });
  gs = 'home'; renderHome(); closeCard();
  if (msg || card) { openCard(card || 'fri'); setMsg(msg); }
  syncGs();
}
function renderHome() {
  setTimeout(warmThumbs, 800);   // ホームの絵が出てから
  $('#h-name').textContent = myName();
  $('#h-wins').textContent = `CPU戦 ${save.wins.cpu}勝・対人戦 ${save.wins.online}勝`;
}
// 右側のカード：メニューの場所に開く。k：vs（たいせん）・solo（ひとりで）・set（せってい）・help（遊び方）・news（おしらせ）
let cardK = '';
// たいせん：全画面（.full）。タブ cpu（CPUと対戦）・fri（ともだちと対戦。中に join＝番号で入る）・prac（れんしゅう）。'vs' は cpu と同じ
let setTab = 'snd';   // せってい で開いているタブ
const VTAB = { cpu: 'cpu', fri: 'fri', join: 'fri', prac: 'prac' };
const PH = {   // 絵がまだないカードの仮のしるし（作者が絵を作ったら img/ui にかえる）
  mk: '<svg viewBox="0 0 48 48"><g fill="#fff" stroke="#0d1c3c" stroke-width="2.5" stroke-linejoin="round"><path d="M6 24L24 8l18 16v18H6z"/><path d="M19 42V28h10v14z" fill="#ffd426"/></g></svg>',
  join: '<svg viewBox="0 0 48 48"><g fill="#fff" stroke="#0d1c3c" stroke-width="2.5"><rect x="9" y="5" width="30" height="38" rx="5"/><g fill="#ffd426"><rect x="14" y="11" width="6" height="6"/><rect x="21" y="11" width="6" height="6"/><rect x="28" y="11" width="6" height="6"/><rect x="14" y="20" width="6" height="6"/><rect x="21" y="20" width="6" height="6"/><rect x="28" y="20" width="6" height="6"/><rect x="21" y="29" width="6" height="6"/></g></g></svg>',
  prac: '<svg viewBox="0 0 48 48"><g stroke="#0d1c3c" stroke-width="2.5"><circle cx="24" cy="24" r="19" fill="#fff"/><circle cx="24" cy="24" r="12.500" fill="#e63946"/><circle cx="24" cy="24" r="6" fill="#ffd426"/></g></svg>',
};
const phCard = (id, ph, cls, name, tags) => `<button class="vc wide" id="${id}"><span class="fr"><span class="ph ${cls}">${PH[ph]}</span></span><span class="tx"><b class="nm">${name}</b><span class="tg">${tags.map(t => `<i>${t}</i>`).join('')}</span></span></button>`;
// 舞台をえらぶボタンと窓（たいせん・れんしゅう・友だちとの部屋で同じ物を使う）。選んだ物は save.cpu.stg
let stgPop = false;
const stgName = v => v === 'r' ? 'おまかせ' : STK.LIST[v].n, stgImg = v => v === 'r' ? `<i class="sgr">${STK.LIST.map(s => `<img src="img/ui/stg-${s.id}.webp" alt="">`).join('')}</i>` : `<img src="img/ui/stg-${STK.LIST[v].id}.webp" alt="">`;
const stgBtn = () => { const v = STG.want(); return `<button class="cpusel stgb" data-sg="open" aria-expanded="${stgPop}" aria-label="舞台をえらぶ：${stgName(v)}">${stgImg(v)}<small>舞台</small><span>${stgName(v)}</span></button>`; };
const stgBox = () => !stgPop ? '' : `<div class="stgpop" role="group" aria-label="舞台">${STK.LIST.map((_, i) => i).concat('r').map(v => `<button data-sg="${v}" class="${STG.want() === v ? 'on' : ''}" aria-pressed="${STG.want() === v}">${stgImg(v)}<b>${stgName(v)}</b><small>${v === 'r' ? '試合のたびに どれかになる' : STK.LIST[v].note}</small></button>`).join('')}</div>`;
function bindStg(el, redraw) { el.querySelectorAll('[data-sg]').forEach(b => b.addEventListener('click', () => { const v = b.dataset.sg; if (v === 'open') stgPop = !stgPop; else { save.cpu.stg = v === 'r' ? 'r' : +v; stgPop = false; writeSave(); } cpuPop = false; cpuOpen = -1; redraw(); })); }
const vsTabs = k => `<div class="vtabs">${[['cpu', 'cpu', 'CPUと対戦'], ['fri', 't-fri', 'ともだちと対戦'], ['prac', 't-prac', 'れんしゅう']].map(([t, id, n]) => `<button id="${id}" data-tab="${t}" class="${VTAB[k] === t ? 'on' : ''}" aria-pressed="${VTAB[k] === t}">${n}</button>`).join('')}</div>`;
const bindTabs = cb => cb.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { if (b.dataset.tab !== cardK) openCard(b.dataset.tab); }));
// ----- あそびかた（スーパーUI。2026-12-24）：せってい と同じ形（左にタブ、右に中身）。ホームの「？」とポーズで同じもの。文はなるべく短く -----
let helpTab = 'ctl', helpW = 'sword';
const HELPW = {   // 武器の種類ごと：[攻撃, ため, 武器ボタン, コツ]
  sword: ['3段の連続斬り', '突き', 'ガード。ガード中に攻撃でカウンター', 'なんでもできる基本の武器'],
  great: ['3段。振りかぶりの後半はひるまない', '振り下ろし。ためきると地面に衝撃波', 'ガード（4割は受ける・カウンターなし）', '遅いけれど威力が大きい'],
  dual: ['速い5段', 'その場で連続斬り', 'ステップ。当たる直前に出すと「見切り」、すぐ攻撃で反撃', '1発は弱い。ふっとびに弱い'],
  gun: ['押すたびに1発。3発目は強い', 'つらぬく大きな弾。ためきると爆発', 'リロード（弾は15発）', '撃ちながら歩ける。近い相手にはなぐる'],
  glove: ['6段。最後は打ち上げ', '踏みこんでガードを崩すストレート', 'つかみ投げ。ガード中の相手にも効く', 'リーチは短い。ロックすると遠くから走りこむ'],
  spear: ['4段。穂先で当てると強い。近い相手は柄で押し返す', '一直線に突進。何羽でもつらぬく', 'はらい。まわりの相手と弾をはじく', '離れて突く武器。近づかれすぎると弱い'],
  sling: ['ビー玉を1発ずつ。3発目は強い玉。近い相手は ゴムではたく', '引くほど速く強い。いっぱいまで引くと つらぬく', '自分を玉にして飛ぶ。壁では はね返る', '玉は壁や床で1回はね返る。はね返った玉は強くて、近くの相手へ向かう'],
  yoyo: ['まっすぐ投げる → 横なぎ → たたきつけの3段', '頭の上で回して ほうる。その場で回りつづけて、何度も当たる', 'ひっかける。相手を引きよせる。壁や積み木なら、自分が飛んでいく', '少しはなれて戦う。引きよせて、すぐ攻撃がつながる'],
  staff: ['小さい火花（弱い）。近い相手は杖でたたく', '長押しで魔法を練り、はなすと飛ぶ。3段階で大きくなる', '魔法陣（技ゲージ1つ）。スキルボタンが ワープ＝スティックの向きへ瞬間移動（玉は消えない）', '遠くで練って、近づかれたらワープ。ひるむと玉が消える'],
  hammer: ['3段。最後は相手を ぺちゃんこにする', 'ためるほど頭が大きくなり、目の前をたたきつぶす', '打ち返し。弾をねらって振ると、撃った相手へ返る', 'いちばん遅いが いちばん重い。当てれば試合が動く'],
  snipe: ['1発ずつ（弾は5発）。スコープなしは ばらける', 'スコープ。押したまま指をすべらせて ねらい、はなすと撃つ', 'リロード', 'のぞいている間は動けず、相手に赤い線が見える'],
  rocket: ['押すたびに1発（弾は3発）。当たると爆発', 'なし', 'なし', '宝箱からまれに出る。近くで撃つと自分も爆風を受ける'],
};
function renderHelp(el) {
  const row = (k, t, c = '') => `<div><span class="k"${c ? ` style="background:${c}"` : ''}>${k}</span><p>${t}</p></div>`;
  let h = '';
  if (helpTab === 'ctl') h = `<div class="hops">${[['atk', '攻撃', 'J', '長押しで ため攻撃'], ['skl', 'スキル', 'K', '長押しで必殺技（ゲージ3つ）'], ['dodge', '回避', 'Shift', '押したままでも ダッシュ'], ['run', 'ダッシュ', 'R', '押すと走り続ける。もう一度で切れる'], ['jump', 'ジャンプ', 'Space', '空中でも攻撃できる'],
    ['lock', 'ロック', 'L', 'もう一度で次の相手、長押しで外す。ロックしていない時は、画面の照準か床の弧が 当たる所'], ['guard', '武器ボタン', 'I', 'ガードなど。武器ごとに違う'], ['reload', '下のマス', '1・2・3', '左はしは持ち替え、ほかは回復薬・爆弾'], ['eye', '視点', 'ドラッグ', '画面をなぞると回る'], ['skl', '技ゲージ', '', '当てる・受ける・時間でたまる']]
    .map(([i, n, key, t]) => `<div><i>${hic(i)}</i><p><b>${n}${key ? `<kbd class="kb-only">${key}</kbd>` : ''}</b>${t}</p></div>`).join('')}</div>`;
  else if (helpTab === 'wpn') h = `<div class="ech">${Object.keys(HELPW).map(k => `<button class="${k === helpW ? 'sel' : ''}" data-hw="${k}" aria-pressed="${k === helpW}">${WT[k].name}</button>`).join('')}</div><div class="edet">${['攻撃', 'ため', 'ボタン', 'コツ'].map((n, i) => row(n, HELPW[helpW][i])).join('')}</div>`;
  else if (helpTab === 'elem') h = `<div class="edet wide">${Object.keys(ELEM).filter(k => WLIST.some(w => wElem(w) === k)).map(k => row(ELEM[k].name, ELEM[k].note, k === 'none' ? '#dfe9f8' : '#' + ELEM[k].col.toString(16).padStart(6, '0'))).join('')}</div>`;
  else if (helpTab === 'sp') h = `<div class="edet wide">${row('出し方', '技ゲージが3つたまったら、スキルを長押し。技は武器ごとにちがう')}${row('かまえ', '3秒かまえる間は、ダメージ半分・ひるまない。技が出ている間は無敵')}${row('床の印', '必殺技が当たる場所。出る直前まで追ってくる。ロックしていない時は、スティックで動かせる')}${row('よける', '印がピカッと光って止まったら、すぐ回避・ダッシュ・ジャンプ')}${row('止める', 'かまえている相手に 合わせて45ダメージ（2羽でかかると早い）')}${row('失敗', '止められても、なくなるゲージは1つだけ。2つはもどる')}</div>`;
  else { const N = RULE_N, R = (k, t) => row(RULES[k].name, t); h = `<div class="edet wide">${row('舞台', '試合の前にえらべる。「おもちゃの山」は 頂上で 技ゲージがはやくたまる')}${R('duel', `先に${N.duelWins}ラウンド取れば勝ち。1ラウンド ${mmss(N.roundSec)}`)}${R('surv', `最後の1羽になれば勝ち。復活なし・${mmss(N.survSec)}（友だちとの対戦もこれ）`)}${R('score', `倒されても${N.revive}秒で復活。${mmss(N.scoreSec)} で点数がいちばん多い羽の勝ち`)}${R('team', '味方のCPUと2対2。チームの点数の合計で勝負')}${row('宝箱', `始めは${CHEST.first}つだけ。時間がたつと、ちがう場所へ空から降ってくる`)}${row('点数', `とどめ ${N.killPt}点・アシスト ${N.assistPt}点・倒される －${N.deathPt}点`)}${row('矢印', '画面に映っていない敵の向き。赤は攻撃してくるところ、大きい赤は必殺技のかまえ')}</div>`; }
  el.innerHTML = `<div class="stabs">${Object.keys(HELPT).map(k => `<button data-ht="${k}" aria-pressed="${k === helpTab}"${k === helpTab ? ' class="on"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${HELPT[k][1]}</svg>${HELPT[k][0]}</button>`).join('')}</div>
    <div class="srows help2"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i><div class="hs scroll">${h}</div></div>`;
  el.querySelectorAll('[data-ht]').forEach(b => b.addEventListener('click', () => { helpTab = b.dataset.ht; renderHelp(el); }));
  el.querySelectorAll('[data-hw]').forEach(b => b.addEventListener('click', () => { helpW = b.dataset.hw; renderHelp(el); }));
}
function openCard(k) {
  if (k === 'vs') k = 'cpu'; if (k !== cardK) stgPop = false;
  cardK = k; const cb = $('#h-cb'), full = !!VTAB[k] || k === 'set' || k === 'help' || k === 'solo';
  const T = { solo: 'ひとりで', set: 'せってい', help: 'あそびかた', news: 'おしらせ' };
  $('#h-ct').textContent = VTAB[k] ? 'たいせん' : T[k];
  $('#h-card').classList.toggle('full', full);
  if (k === 'cpu') {
    cpuOpen = -1; cpuPop = false; renderCpuCard(cb);
  } else if (k === 'fri') {
    cb.innerHTML = `${vsTabs(k)}<div class="vbody"><div class="vgrid">${phCard('mk', 'mk', 'r', '部屋を作る', ['番号を伝える'])}${phCard('tojoin', 'join', '', '番号で入る', ['4けたの番号'])}</div><p id="msg" role="status"></p></div>`;
    $('#mk').addEventListener('click', createRoom);
    $('#tojoin').addEventListener('click', () => openCard('join'));
  } else if (k === 'prac') {
    cb.innerHTML = `${vsTabs(k)}<div class="vbody"><div class="vgrid">${phCard('prac', 'prac', 'g', 'れんしゅう', ['時間なし', '途中で装備を変えられる'])}</div></div>${stgBox()}<div class="vbar">${stgBtn()}</div>`;
    $('#prac').addEventListener('click', startPractice); bindStg(cb, () => openCard('prac'));
  } else if (k === 'join') {
    // 部屋番号は、ゲームの中のテンキーで入れる（スマホのキーボードを出さない。縦持ちで回しているときに横向きになるため）
    codeIn = '';
    cb.innerHTML = `${vsTabs(k)}<div class="vbody">
      <div class="codev" aria-label="4けたの部屋番号" id="codev"><span></span><span></span><span></span><span></span></div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button data-n="del" aria-label="1文字けす">けす</button><button data-n="0">0</button><button class="ok" id="jn">入る</button></div>
      <p id="msg" role="status"></p></div>`;
    cb.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => codeKey(b.dataset.n)));
    $('#jn').addEventListener('click', () => joinRoom(codeIn));
    showCode();
  } else if (k === 'solo' && !betaOk()) {
    // ベータの鍵：合言葉を入れた端末だけ（BKEY）
    cb.innerHTML = `<div class="vbody"><div class="bkey"><img src="img/ui/st-lock.webp" alt="">
      <div><b>ただいま準備中</b><label for="beta-in">合言葉を知っている人は遊べます</label><input type="password" id="beta-in" autocomplete="off" maxlength="40" placeholder="合言葉"><p id="beta-msg" role="status"></p>
      <button class="btlbtn" id="beta-go"><span>開ける</span></button></div></div></div>`;
    const go = async () => {
      const v = $('#beta-in').value; if (!v.trim()) return;
      let h = ''; try { h = await betaHash(v); } catch (e) { $('#beta-msg').textContent = 'このブラウザでは確かめられません'; return; }
      if (h === BKEY.key) { try { localStorage.setItem('penpen-beta', h); } catch (e) {} sfx('equip'); openCard('solo'); }
      else { sfx('back'); $('#beta-msg').textContent = '合言葉がちがいます'; }
    };
    $('#beta-go').addEventListener('click', go);
    // Enter はキーを離したときに開ける（押したときに開けると、同じ Enter で開いたカードの「しゅっぱつ」まで押してしまう）
    $('#beta-in').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') e.preventDefault(); });
    $('#beta-in').addEventListener('keyup', e => { e.stopPropagation(); if (e.key === 'Enter') go(); });
  } else if (k === 'solo') {
    renderSolo(cb);
  } else if (k === 'set') {
    cb.innerHTML = '<div class="vbody"><div class="sets" id="sets"></div></div><button class="setrs" id="set-rs"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.500-5.800" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M21 2v6h-6z" fill="currentColor"/></svg>リセット</button>';
    renderSet($('#sets'), true);
    $('#set-rs').addEventListener('click', () => { Object.assign(save.opt, OPT0); save.lay = {}; writeSave(); applyOpt(); renderSet($('#sets'), true); toast('せってい を始めの値にもどしました'); });
  } else if (k === 'help') {
    cb.innerHTML = '<div class="vbody"><div class="sets" id="helps"></div></div>'; renderHelp($('#helps'));
  } else if (k === 'news') {
    cb.innerHTML = NEWS.length ? `<ul class="news">${NEWS.map(n => `<li><time>${n.d}</time><b>${esc(n.t)}</b><p>${esc(n.b)}</p></li>`).join('')}</ul>` : '<p class="hint">いまは、おしらせはありません。</p>';
  }
  if (full && k !== 'cpu') bindTabs(cb);
  $('#h-menu').hidden = true; $('#h-card').hidden = false; cb.scrollTop = 0;
  const f = cb.querySelector('.vtabs .on') || cb.querySelector('button,input'); if (f && !coarse) f.focus({ preventScroll: true });
}
// CPU戦の前の画面：ルールを選ぶ → 席ごとに「ランダム」か8羽のどれか → はじめる。選んだものは保存して次も同じにする
let cpuOpen = -1;   // 候補を開いている席（-1 は閉じている）
let cpuPop = false;  // 相手を選ぶ窓（ふだんは閉じている。2026-12-24 作者：今後この機能は消すかもしれない）
const RTAG = { duel: () => [`${RULE_N.duelWins}本先取`, `時間 ${mmss(RULE_N.roundSec)}`], surv: () => ['最後の1羽', '復活なし'], team: () => ['2対2', '復活あり'], score: () => ['たくさん倒す', '復活あり'] };
function renderCpuCard(cb) {
  const k = curRule(), R = RULES[k], st = save.cpu.seats;
  const cname = c => CPUS[c] ? CPUS[c].name : 'おまかせ', cw = c => CPUS[c] ? wName(CPUS[c].weapon) : '毎回ちがう';
  const who = R.seats.some((_, i) => CPUS[st[i]]) ? R.seats.map((_, i) => cname(st[i])).join('・') : 'おまかせ';
  cb.innerHTML = `${vsTabs('cpu')}
    <div class="vbody"><div class="vgrid">${['duel', 'surv', 'team', 'score'].map(r => `<button class="vc rule${r === k ? ' on' : ''}" data-k="rule:${r}" aria-pressed="${r === k}"><span class="fr"><img src="img/ui/rule-${r}.webp" alt=""></span><span class="tx"><b class="nm">${RULES[r].name}</b><span class="tg">${RTAG[r]().map(t => `<i>${t}</i>`).join('')}</span></span></button>`).join('')}</div></div>
    ${cpuPop ? `<div class="cpupop"><div class="seats">${R.seats.map((lab, i) => `<button class="seat${cpuOpen === i ? ' open' : ''}" data-k="seat:${i}" aria-expanded="${cpuOpen === i}"><em${R.team && i === 0 ? ' class="ally"' : ''}>${lab}</em><span>${esc(cname(st[i]))}</span><b class="lv l${cpuLv(i)}">${AI.LV[cpuLv(i)].name}</b></button>`).join('')}</div>${cpuOpen >= 0 && cpuOpen < R.seats.length ? `<div class="clv" role="group" aria-label="つよさ"><i>つよさ</i>${AI.LV.map((L, l) => `<button class="l${l}${cpuLv(cpuOpen) === l ? ' on' : ''}" data-k="lv:${cpuOpen}:${l}" aria-pressed="${cpuLv(cpuOpen) === l}">${L.name}<small>${L.about}</small></button>`).join('')}</div>` : ''}${cpuOpen >= 0 && cpuOpen < R.seats.length ? `<div class="cpick">${[-1].concat(CPUS.map((_, c) => c)).map(c => `<button class="${st[cpuOpen] === c ? 'on' : ''}" data-k="pick:${cpuOpen}:${c}">${esc(cname(c))}<small>${esc(cw(c))}</small></button>`).join('')}</div>` : ''}</div>` : ''}
    ${stgBox()}<div class="vbar"><button class="cpusel" id="cpusel" aria-expanded="${cpuPop}"><small>相手のCPU</small><span>${esc(who)}</span><b class="lvs">${R.seats.map((_, i) => cpuLv(i)).filter((v, i, a) => i === 0 || a.some(x => x !== a[0])).map(v => `<i class="lv l${v}">${AI.LV[v].name}</i>`).join('')}</b></button>${stgBtn()}
      <button class="btlbtn" id="cpugo">${ICO.vs}<span>バトル開始！<small>${esc(R.name)} ／ ${mmss(RULE_N[R.sec])}</small></span></button></div>`;
  bindTabs(cb); bindStg(cb, () => renderCpuCard(cb));
  $('#cpusel').addEventListener('click', () => { stgPop = false; cpuPop = !cpuPop; cpuOpen = cpuPop ? 0 : -1; renderCpuCard(cb); });
  cb.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
    const [t, a, c] = b.dataset.k.split(':');
    if (t === 'rule') { save.cpu.rule = a; cpuOpen = -1; cpuPop = false; }
    else if (t === 'seat') cpuOpen = +a;
    else if (t === 'lv') { if (!Array.isArray(save.cpu.lv)) save.cpu.lv = [1, 1, 1]; save.cpu.lv[+a] = +c; }
    else save.cpu.seats[+a] = +c;
    writeSave(); renderCpuCard(cb);
  }));
  $('#cpugo').addEventListener('click', startOffline);
}
// ひとりで（スーパーUI。2026-12-24。お手本 11.jpg）：ステージのカードを選んで、右下の「しゅっぱつ！」。ほかのステージは未定なので鍵のカード（作者）
// 「しゅっぱつ」のボタンは solo.js（#solo-go）と trial.js（#trial-go）が作る。見えない入れ物に作ってもらい、下の帯へ移して、選んだほうだけ見せる
function renderSolo(cb) {
  const S = save.solo;
  const card = (k, n, tags) => `<button class="vc stg" data-st="${k}"><span class="fr"><img src="img/ui/st-${k}.webp" alt=""></span><span class="tx"><b class="nm">${n}</b><span class="tg">${tags.map(t => `<i>${t}</i>`).join('')}</span></span></button>`;
  cb.innerHTML = `<div class="vbody"><div class="vgrid">${card('room', '子供部屋', S.box ? [S.n ? 'ベスト ' + mmss(S.best) : '未クリア', `宝箱 ${S.box}/${S.of}`] : S.n ? ['クリア', 'ベスト ' + mmss(S.best)] : ['未クリア'])}${card('trial', 'ためしの部屋', ['れんしゅう'])}${card('lock', '？？？', ['未定'])}</div><p id="msg" role="status"></p></div>
    <div class="vbar"><button class="cpusel" id="s-eq" aria-label="そうびを変える"><i>${ICO.eq}</i><span>そうび</span></button><button class="cpusel ice" id="s-ice" aria-label="クーラーボックスを開く"><img src="img/ui/ice/bear.webp" alt=""><span>クーラーボックス</span>${save.ice.fresh.length ? '<em>NEW</em>' : ''}</button><button class="pchip shp" id="s-shop" aria-label="ショップを開く"><img src="img/ui/ice/peso-100.webp" alt=""><b>ショップ</b><span>${save.peso}</span>${save.shop.gift ? '' : '<em>500 プレゼント</em>'}</button><div class="sgo"></div></div>`;
  const go = cb.querySelector('.sgo'), box = document.createElement('div');
  if (SOLO.mod && SOLO.mod.card) soloCall(() => SOLO.mod.card(box, PenGame), true);
  const room = box.querySelector('#solo-go,button');   // solo.js の最初のボタンが「しゅっぱつ」
  if (window.PenTrial) soloCall(() => window.PenTrial.button(box, PenGame), true);   // trial.js がこわれても、画面はそのまま
  const B = { room, trial: box.querySelector('#trial-go') };
  for (const k in B) if (B[k]) { B[k].className = 'btlbtn'; B[k].insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h10V3.500L22 12l-10 8.500V15H2z" fill="#fff" stroke="#5a1020" stroke-width="1.500" stroke-linejoin="round"/></svg>'); go.appendChild(B[k]); }
  // ボスだけ ためす（solo.js の duel）：ためしの部屋を選んでいる間、クーラーボックスとショップ（ためしの部屋では使わない）のかわりに出す
  const duel = (SOLO.mod && SOLO.mod.duel || []).map(d => { const b = document.createElement('button'); b.className = 'cpusel duel'; b.id = 'duel-' + d.id; b.innerHTML = '<i><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 14l9 9 9-15 9 15 9-9-4 26H10z" fill="#ffc928" stroke="#1b2f57" stroke-width="2.500" stroke-linejoin="round"/></svg></i><span></span>'; b.lastChild.textContent = d.name; b.addEventListener('click', () => soloCall(d.start)); $('#s-shop').after(b); return b; }).reverse();
  duel.forEach(b => $('#s-shop').after(b));
  const show = () => {
    const cur = B[SOLO.st] ? SOLO.st : B.room ? 'room' : 'trial'; $('#s-ice').hidden = $('#s-shop').hidden = cur === 'trial'; for (const b of duel) b.hidden = cur !== 'trial';
    for (const c of cb.querySelectorAll('.stg')) { const k = c.dataset.st, on = k === cur; c.classList.toggle('on', on); c.disabled = !B[k]; if (k !== 'lock') c.setAttribute('aria-pressed', on); if (B[k]) B[k].hidden = !on; }
  };
  if (!room) cb.querySelector('[data-st=room] .tg').innerHTML = '<i>準備中</i>';
  cb.querySelectorAll('.stg').forEach(c => c.addEventListener('click', () => { SOLO.st = c.dataset.st; setMsg(''); show(); }));
  $('#s-shop').addEventListener('click', () => SHOP.show()); $('#s-ice').addEventListener('click', () => COOL.show()); $('#s-eq').addEventListener('click', goEquip);   // もどると、このカードが開いたまま
  show(); wearNote();
  cb.querySelectorAll('.stg').forEach(c => c.addEventListener('click', wearNote));
}
// 冒険へは持っている物だけ：まだ持っていない物を選んでいるときは、何で行くかを先に見せる
function wearNote() {
  if (SOLO.st === 'trial') return; const { sw } = SHOP.loadout(save.eq); if (!sw.length) return; const [k, a, b] = sw[0];
  setMsg(`「${SHOP.nameOf(k, a)}」は まだ もっていないので、${b === 'none' ? 'なし' : '「' + SHOP.nameOf(k, b) + '」'}で 行く${sw.length > 1 ? `（ほかにも ${sw.length - 1}つ）` : ''}。ショップで買える`);
}
function closeCard() { cardK = ''; $('#h-card').hidden = true; $('#h-menu').hidden = false; $('#h-cb').innerHTML = ''; }
$('#h-close').addEventListener('click', () => { if (cardK === 'join') openCard('fri'); else closeCard(); });
// 指で押したボタンを確実に反応させる（2026-12-16 作者「ボタンが押しにくい・何回押しても反応しづらい時がある」）。
// スマホのブラウザは、押している間に指が少しでも動いたり、ボタンが描き直されたりすると click を出さないことがある。
// そこで、指をはなした所が押したボタンの上なら、その場で自分で click を出す（あとから来るブラウザの click は二重にならないよう捨てる）。
// 押している間はボタンを明るくする（押せたことがわかるように）。技のボタン・アイテム欄は押した瞬間に動くので対象外
let tapB = null, tapX = 0, tapY = 0, tapSup = -1e9;
const tapOK = b => b && !b.disabled && !b.closest('[data-act],.slot,.btn');
const tapOff = () => { if (tapB) tapB.classList.remove('tapping'); tapB = null; };
document.addEventListener('pointerdown', e => {
  tapOff(); if (e.pointerType === 'mouse') return;
  const b = e.target.closest && e.target.closest('button'); if (!tapOK(b)) return;
  if (navigator.vibrate) navigator.vibrate(12);   // 押した瞬間に短くふるえる（Android だけ。iPhone のブラウザにはこの機能がない）
  tapB = b; tapX = e.clientX; tapY = e.clientY; b.classList.add('tapping');
}, true);
document.addEventListener('pointerup', e => {
  const b = tapB; tapOff(); if (!b || e.pointerType === 'mouse' || Math.hypot(e.clientX - tapX, e.clientY - tapY) > 26) return;
  // はなした所のボタン。押している間に描き直されていたら、同じ id か data-* の新しいボタンを押す
  const t = document.elementFromPoint(e.clientX, e.clientY), u = t && t.closest('button');
  const same = u && (u === b || (!b.isConnected && ((b.id && u.id === b.id) || (b.dataset.id && u.dataset.id === b.dataset.id) || (b.dataset.k && u.dataset.k === b.dataset.k))));
  const hit = same ? u : (b.isConnected && (() => { const r = b.getBoundingClientRect(); return e.clientX > r.left - 8 && e.clientX < r.right + 8 && e.clientY > r.top - 8 && e.clientY < r.bottom + 8; })() ? b : null);
  if (!tapOK(hit)) return;
  tapSup = performance.now(); hit.click();
}, true);
document.addEventListener('pointercancel', tapOff, true);
document.addEventListener('click', e => { if (e.isTrusted && performance.now() - tapSup < 700) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
// ボタンを押した音（技のボタン・道具・テンキー・そうびの選択は、それぞれの動きの音を鳴らすので除く）
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button');
  if (!b || b.disabled || b.closest('[data-act],.slot,#e-acts,.pad,#t-tap') || (gs === 'equip' && b.closest('.grid'))) return;
  sfx(b.matches('[data-back],#h-close,#nb-cancel') ? 'back' : 'tap');
}, true);
// ----- せってい（スーパーUI。2026-12-24）：左にタブ、右に項目。ホームとポーズで同じもの（ポーズでは データ のタブを出さない） -----
// 項目：[名前, 種類, save.opt の名前, えらぶ物]。種類 seg：ならんだボタン（スライダーより押しやすい）、tog：ON/OFF（いくつか並べられる）
const VOL = ['なし', '小', '中', '大'], QUAL = [1, 1.5, 2], BTNZ = [.87, 1, 1.15];
const SETS = {
  snd: ['おと', [['BGM', 'seg', 'bgm', VOL], ['効果音', 'seg', 'se', VOL], ['ぜんぶ消す', 'tog', [['mute', '']]]], '<path class="f" d="M3 9h4l6-5v16l-6-5H3z"/><path d="M16.500 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>'],
  scr: ['がめん', [['画質', 'seg', 'q', ['低', '中', '高']], ['なめらかさ', 'seg', 'fps', ['30コマ', '60コマ']], ['影', 'tog', [['sh', '']]], ['えんしゅつ', 'tog', [['shk', '画面のゆれ'], ['dmg', 'ダメージの数字']]], ['重いとき', 'tog', [['auto', '自動で軽く'], ['fpsv', 'コマ数を出す']]]], '<rect x="2.500" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'],
  ctl: ['そうさ', [['カメラの速さ', 'seg', 'camSpd', ['1', '2', '3', '4', '5']], ['カメラの反転', 'tog', [['ix', '左右'], ['iy', '上下']]], ['ボタンの大きさ', 'seg', 'btn', ['小', '中', '大']], ['画面の表示', 'tog', [['lab', 'ボタンの文字'], ['aim', '照準']]], ['ボタンの配置', 'btn', 'lay-go', '動かす']], '<path class="f" d="M7 6h10c4 0 5 6 5 10 0 3-3 3-5 0l-1-1H8l-1 1c-2 3-5 3-5 0C2 12 3 6 7 6z"/>'],
  data: ['データ', null, '<path d="M3 3h14l4 4v14H3z"/><path class="f" d="M7 3h8v5H7zM7 13h10v8H7z"/>'],
};
const HELPT = {
  ctl: ['そうさ', SETS.ctl[2]], wpn: ['武器', '<path class="f" d="M20 3l-1 5L9.500 17.500l-3-3L16 5z"/><path d="M4 13l7 7M6.500 17.500L3 21"/>'],
  elem: ['ぞくせい', '<path class="f" d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.500-7C10.500 8 12 6 12 2z"/>'], sp: ['必殺技', '<path class="f" d="M12 2l3 6.500 7 .8-5.200 4.800 1.500 7L12 17.500 5.700 21.100l1.500-7L2 9.300l7-.8z"/>'], rule: ['ルール', '<path d="M5 22V3"/><path class="f" d="M5 3h14l-4 5 4 5H5z"/>'],
};
// 重いとき（2026-12-31）：試合中に遅いコマが続いたら、描く細かさ（解像度）を1段ずつ下げる。下げても速くならなければ（電池の節約モードなど、描く量のせいではないとき）元にもどして、もう下げない。
// テスト（?mock）では絵が変わらないように止めておく（?mock&auto で動かす）
// 試合ごとに元の細かさから始める。始めの warm 秒（形の用意で止まりやすい）は数えない。遅い 2.5秒が2回続いたら下げる
const RES = { step: [1, .85, .72], warm: 4, wait: 0, slow: 0, i: 0, sum: 0, n: 0, was: 0, off: Net.mock && !/[?&]auto\b/.test(location.search), el: null, ms: 16 };
function resApply() { const k = RES.step[RES.i]; renderer.setPixelRatio(Math.min(devicePixelRatio, QUAL[save.opt.q] || 1.5) * k); }
function resTick(ms) {
  if (ms > 250) { RES.sum = RES.n = 0; return; }   // ほかのアプリから戻ったときなど
  if (RES.wait > 0) { RES.wait -= ms / 1000; return; }
  RES.sum += ms; RES.n++; if (RES.sum < 2500) return;
  const a = RES.ms = RES.sum / RES.n, slow = a > (save.opt.fps ? 21 : 39); RES.sum = RES.n = 0;
  if (save.opt.fpsv) { if (!RES.el) { RES.el = document.createElement('div'); RES.el.id = 'fpsv'; RES.el.className = 'ui hud'; $('#hp').after(RES.el); } const I = renderer.info.render; RES.el.textContent = `${Math.round(1000 / a)}コマ　描く ${I.calls}回・${(I.triangles / 1e4).toFixed(1)}万　細かさ ${Math.round(RES.step[RES.i] * 100)}%`; }
  if (RES.off || !save.opt.auto) return;
  if (RES.was && a > RES.was * .93) { RES.i--; RES.off = true; RES.was = 0; resApply(); return; }
  RES.was = 0; RES.slow = slow ? RES.slow + 1 : 0; if (RES.slow > 1 && RES.i < RES.step.length - 1) { RES.slow = 0; RES.was = a; RES.i++; resApply(); }
}
function resStart() { Object.assign(RES, { wait: RES.warm, slow: 0, sum: 0, n: 0, was: 0 }); if (RES.i) { RES.i = 0; resApply(); } }
function applyOpt() {
  const o = save.opt;
  for (const k of ['bgm', 'se']) Snd.setVol(k, o.mute ? 0 : o[k]);
  if (!o.auto) RES.i = 0; resApply(); sun.castShadow = !!o.sh; if (!o.fpsv && RES.el) RES.el.textContent = '';
  document.documentElement.style.setProperty('--bz', BTNZ[o.btn] || 1); document.documentElement.classList.toggle('nolab', !o.lab);
  layApply();
}
// ---------- ボタンの配置（2026-12-24 作者「配置を自分で動かせるように」） ----------
// save.lay：元の位置（CSS）からずらした量 { atk: [x, y], … }（px。「ボタンの大きさ」が中のとき）。動かしていない物は入れない。
// 画面の大きさが変わって外へ出るときは、出すときだけ中へ寄せる（保存した数字は変えない）
const LAY = { joy: '#joy', atk: '#b-atk', skl: '#b-skl', dodge: '#b-dodge', dash: '#b-run', jump: '#b-jump', lock: '#b-lock', wpn: '#b-wpn', slots: '#slots' };
const LAYE = {}; for (const k in LAY) LAYE[k] = $(LAY[k]);
let lay = null, layD = null;   // lay：動かしている間の下書き（null なら試合）、layD：いま動かしている物
const layZ = k => k === 'joy' || k === 'slots' ? 1 : BTNZ[save.opt.btn] || 1;
// 動かせる範囲：内カメラと画面のふちをよける
function layBox() { const c = getComputedStyle(vpEl), p = a => parseFloat(c[a]) || 0; return [p('paddingLeft') + 4, p('paddingTop') + 4, game.clientWidth - p('paddingRight') - 4, game.clientHeight - 6]; }
function layPut(k, v) {
  const e = LAYE[k], z = layZ(k); let x = v ? v[0] * z : 0, y = v ? v[1] * z : 0;
  const set = () => { e.style.translate = x || y ? `${x.toFixed(1)}px ${y.toFixed(1)}px` : ''; }; set();
  if (!v) return null;
  const r = grect(e); if (!r.width) return v;   // 出ていないときは測れない（試合が始まるときにもう一度）
  const [L, T, R, B] = layBox(), dx = r.left < L ? L - r.left : r.right > R ? R - r.right : 0, dy = r.top < T ? T - r.top : r.bottom > B ? B - r.bottom : 0;
  if (dx || dy) { x += dx; y += dy; set(); }
  return [x / z, y / z];
}
// ダッシュ（スティックの真上。2026-12-27）：自分で動かしていなければ、スティックについていく。ほかと重なるときは、スティックのまわりの空いている所へよける（どちらも保存はしない）
const RUN_AT = [[0, 0], [66, 22], [-66, 22], [98, 76], [0, -30], [98, 130], [-98, 76], [-98, 130], [0, -70], [150, 40], [150, 110]]; let runAt = null;
function runPut() {
  const S = lay || save.lay; runAt = null; if (S.dash || !Object.keys(S).length || !grect(LAYE.dash).width) return;
  const z = layZ('dash'), j = S.joy || [0, 0];
  for (const v of RUN_AT) { runAt = layPut('dash', [j[0] / z + v[0], j[1] / z + v[1]]); if (!layHit('dash')) return; }
  runAt = layPut('dash', [j[0] / z, j[1] / z]);
}
function layApply() { const S = lay || save.lay; for (const k in LAY) layPut(k, S[k]); runPut(); }
// 重なり：丸（ボタン・スティック・ポーズ）と四角（下のマス・左上の表示・上のまん中〔試合では時間と点数。ここでは「決定」の列〕）。少し（3px）ならよい
function layHit(k) {
  const sh = (e, rect) => { const r = grect(e); return { rect, l: r.left, t: r.top, r: r.right, b: r.bottom, x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, R: r.width / 2 }; };
  const hit = (a, b) => {
    if (a.rect && b.rect) return a.l < b.r - 3 && b.l < a.r - 3 && a.t < b.b - 3 && b.t < a.b - 3;
    if (a.rect) [a, b] = [b, a];
    if (b.rect) return Math.hypot(a.x - clamp(a.x, b.l, b.r), a.y - clamp(a.y, b.t, b.b)) < a.R - 3;
    return Math.hypot(a.x - b.x, a.y - b.y) < a.R + b.R - 3;
  };
  const me = sh(LAYE[k], k === 'slots');
  const S = lay || save.lay;   // スティックを動かす間は、ついてくるダッシュとの重なりは見ない
  return Object.keys(LAY).some(o => o !== k && !(k === 'joy' && o === 'dash' && !S.dash) && hit(me, sh(LAYE[o], o === 'slots'))) || hit(me, sh($('#hp .hpb'), true)) || hit(me, sh($('#pausebtn'), false)) || hit(me, sh($('#ledb .lb'), true));
}
const layMsg = (t = '指で動かせます') => { $('#led-t').textContent = t; };
function layOpen() {
  lay = JSON.parse(JSON.stringify(save.lay)); layD = null; document.body.setAttribute('data-led', ''); $('#led').hidden = $('#ledb').hidden = false; layMsg(); layApply();
}
function layClose(ok) {
  if (ok) { save.lay = lay; writeSave(); }
  if (layD) LAYE[layD.k].classList.remove('mv', 'ng');
  lay = layD = null; document.body.removeAttribute('data-led'); $('#led').hidden = $('#ledb').hidden = true; layApply();
}
$('#led-ok').addEventListener('click', () => layClose(true)); $('#led-x').addEventListener('click', () => layClose(false));
$('#led-rs').addEventListener('click', () => { lay = {}; layApply(); layMsg('もとの位置にもどしました'); });
// 動かしている間は、ボタンの本当のはたらき（攻撃など）に届く前に止める
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) document.addEventListener(t, e => {
  if (!lay || (e.target.closest && e.target.closest('#ledb button'))) return;
  e.stopPropagation(); if (e.cancelable) e.preventDefault();
  if (t === 'pointerdown') {
    const k = !layD && Object.keys(LAY).find(q => LAYE[q].contains(e.target)); if (!k) return;
    const q = gpt(e); layD = { k, id: e.pointerId, x: q.x, y: q.y, v: (lay[k] || (k === 'dash' && runAt) || [0, 0]).slice(), old: lay[k] }; LAYE[k].classList.add('mv'); layMsg();
  } else if (layD && e.pointerId === layD.id) {
    const D = layD, el = LAYE[D.k];
    if (t === 'pointermove') {
      const q = gpt(e), z = layZ(D.k); lay[D.k] = layPut(D.k, [D.v[0] + (q.x - D.x) / z, D.v[1] + (q.y - D.y) / z]); if (D.k === 'joy') runPut(); el.classList.toggle('ng', layHit(D.k)); return;
    }
    // はなした所がほかの物と重なっていたら、動かす前の所へもどす（重なると押しまちがえるため）
    if (t === 'pointercancel' || el.classList.contains('ng')) { if (D.old) lay[D.k] = D.old; else delete lay[D.k]; layPut(D.k, D.old || (D.k === 'dash' ? runAt : null)); if (D.k === 'joy') runPut(); if (t === 'pointerup') { layMsg('重なるので、もどしました'); sfx('back'); } }
    el.classList.remove('mv', 'ng'); layD = null;
  }
}, { capture: true, passive: false });
document.addEventListener('keydown', e => { if (!lay) return; e.stopImmediatePropagation(); if (e.code === 'Escape') layClose(false); }, true);
new ResizeObserver(() => { if (!layD) layApply(); }).observe(vpEl); new ResizeObserver(() => { if (!layD) layApply(); }).observe(game);
applyOpt();
function renderSet(el, all) {
  if (!all && setTab === 'data') setTab = 'snd';
  const o = save.opt, on = b => ` aria-pressed="${!!b}"${b ? ' class="on"' : ''}`;
  const row = ([n, t, k, v]) => `<div class="snd"><b>${n}</b>${t === 'btn' ? `<button class="ybtn" id="${k}">${v}</button></div>` : t === 'seg' ? `<div class="seg" role="group" aria-label="${n}">${v.map((x, i) => `<button data-k="${k}" data-v="${i}"${on(o[k] === i)}>${x}</button>`).join('')}</div>`
    : k.map(([q, lab]) => `${lab ? `<em>${lab}</em>` : ''}<button data-k="${q}" data-v="${o[q] ? 0 : 1}" aria-label="${n}${lab}" aria-pressed="${!!o[q]}" class="tog${o[q] ? ' on' : ''}"><span>${o[q] ? 'ON' : 'OFF'}</span></button>`).join('')}</div>`;
  const data = () => `<div class="snd"><b>なまえ</b><em>${esc(myName())}</em><button class="ybtn" id="nm-edit">変える</button></div>
    <div class="snd"><b>セーブを写す</b><button class="ybtn" id="dt-out">コピー</button><button class="ybtn" id="dt-in">読みこむ</button></div>
    <div class="snd"><b>全部消す</b><button class="ybtn red" id="dt-del">消す</button></div>
    <div class="snd"><b>ゲームの更新</b><button class="ybtn" id="up-go">最新にする</button></div>
    <p class="note">データは このブラウザの中だけにあります。機種を変えるときは「コピー」した文字を、新しいほうで「読みこむ」</p>`;
  el.innerHTML = `<div class="stabs">${Object.keys(SETS).filter(k => all || k !== 'data').map(k => `<button id="st-${k}" data-st="${k}"${on(k === setTab)}><svg viewBox="0 0 24 24" aria-hidden="true">${SETS[k][2]}</svg>${SETS[k][0]}</button>`).join('')}</div>
    <div class="srows"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i>${setTab === 'data' ? data() : SETS[setTab][1].map(row).join('')}${setTab === 'snd' ? `<p class="note">${Snd.ok === false ? 'このブラウザでは音を出せません' : 'iPhone は、消音スイッチが入っていると鳴りません'}</p>` : ''}</div>`;
  el.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => { setTab = b.dataset.st; renderSet(el, all); }));
  el.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { o[b.dataset.k] = +b.dataset.v; writeSave(); applyOpt(); renderSet(el, all); }));
  if (setTab === 'data') bindData();
  const lg = el.querySelector('#lay-go'); if (lg) lg.addEventListener('click', layOpen);
}
// データ：書き出しは文字（save と なまえ。合言葉は入れない）。読みこむ・消すは2回押し
function bindData() {
  $('#up-go').addEventListener('click', e => gameUpdate(e.currentTarget));
  $('#nm-edit').addEventListener('click', openName);
  $('#dt-out').addEventListener('click', async () => {
    const t = 'PENPEN1:' + btoa(unescape(encodeURIComponent(JSON.stringify({ save, name: myName() }))));
    try { await navigator.clipboard.writeText(t); toast('コピーしました。メモなどに貼っておこう'); } catch (e) { prompt('この文字を全部コピーしてください', t); }
  });
  const twice = (id, msg, fn) => { const b = $(id); let t = 0; b.addEventListener('click', () => { if (t) { clearTimeout(t); t = 0; fn(); return; } const was = b.textContent; b.textContent = msg; t = setTimeout(() => { t = 0; b.textContent = was; }, 3500); }); };
  twice('#dt-in', '今のデータは消えます', () => {
    const v = prompt('コピーした文字を貼ってください'); if (!v) { renderSet($('#sets'), true); return; }
    let d = null; try { d = JSON.parse(decodeURIComponent(escape(atob(v.trim().replace(/^PENPEN1:/, ''))))); } catch (e) {}
    if (!/^PENPEN1:/.test(v.trim()) || !d || !d.save || typeof d.save !== 'object') { toast('読みこめない文字です。データはそのままです'); renderSet($('#sets'), true); return; }
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(d.save)); localStorage.setItem('penpen-name', String(d.name || '').slice(0, 8)); } catch (e) { toast('保存できませんでした'); return; }
    location.reload();
  });
  twice('#dt-del', '本当に消す', () => { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem('penpen-name'); localStorage.removeItem('penpen-solo-films'); } catch (e) {} location.reload(); });
}
// ゲームの更新：ホーム画面に置いたアプリは、落とさないと新しい版にならない。このページが使ったファイルを全部サーバーから取りなおして
//（cache: 'reload' は、ブラウザの中の写しも新しくする）、読みこみなおす。1つでも取れなければ、そのまま遊べるように読みこみなおさない
const UPK = 'penpen-up'; let upNew = false;
async function gameUpdate(b) {
  if (b.disabled) return; b.disabled = true; const was = b.textContent; b.textContent = '確かめ中…';
  const dir = new URL('.', location.href).href, stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
  const urls = new Set([location.href.split('#')[0], ...[...document.scripts].map(s => s.src), ...performance.getEntriesByType('resource').map(r => r.name)].filter(u => u.startsWith(dir)));
  const get = async (u, cache) => { const r = await fetch(u, { cache, signal: stop.signal }); if (!r.ok) throw Error(u); return new Uint8Array(await r.arrayBuffer()); };
  try {
    await Promise.all([...urls].map(async u => { const a = await get(u, 'force-cache').catch(() => null), n = await get(u, 'reload'); if (!a || a.length !== n.length || a.some((v, i) => v !== n[i])) upNew = true; }));
  } catch (e) { stop.abort(); b.disabled = false; b.textContent = was; toast('更新できませんでした。電波のよい所でもう一度'); return; } finally { clearTimeout(t); }
  if (gs !== 'home') { toast('新しい版は、次に開いたときに変わります'); return; }   // 待っている間に試合を始めた
  try { sessionStorage.setItem(UPK, upNew ? 'new' : 'same'); } catch (e) {}
  location.reload();
}
function upDone() { let v = null; try { v = sessionStorage.getItem(UPK); sessionStorage.removeItem(UPK); } catch (e) {} if (v) toast(v === 'new' ? '新しい版になりました' : 'いまの版が最新です'); }
// 部屋番号のテンキー
let codeIn = '';
function showCode() { const v = $('#codev'); if (v) [...v.children].forEach((e, i) => { e.textContent = codeIn[i] || ''; e.classList.toggle('cur', i === codeIn.length); }); }
function codeKey(n) {
  if (n === 'del') codeIn = codeIn.slice(0, -1);
  else if (n === 'ok') { joinRoom(codeIn); return; }
  else if (codeIn.length < 4) codeIn += n;
  sfx(n === 'del' ? 'back' : 'tap'); setMsg(''); showCode();
}
// なまえの入力：ゲームの外（回さない）に出す小さな窓。縦持ちで回しているときも、キーボードと同じ向きで入力できる
const nameBox = $('#namebox'), nameIn = $('#nm');
function openName() {
  nameIn.value = (() => { try { return localStorage.getItem('penpen-name') || ''; } catch (e) { return ''; } })();
  $('#nb-note').textContent = ROT ? '入力のあいだだけ、縦向きで表示します' : '';
  nameBox.hidden = false; nameIn.focus();
}
function closeName(ok) {
  if (ok) { saveName(); if (player) player.name = myName(); renderHome(); if (cardK === 'set') openCard('set'); }
  nameIn.blur(); nameBox.hidden = true;
}
$('#nb-form').addEventListener('submit', e => { e.preventDefault(); closeName(true); });
$('#nb-cancel').addEventListener('click', () => closeName(false));
// ホームのボタン：押したのが見えるように、ぽんと戻る動き（.pop）を少し見せてから開く
function press(sel, fn) {
  const b = $(sel); let t = 0;
  b.addEventListener('click', () => {
    if (t) return; b.classList.add('pop');
    t = setTimeout(() => { t = 0; b.classList.remove('pop'); if (gs === 'home') fn(); }, reduce ? 0 : 110);
  });
}
press('#h-vs', () => openCard('vs'));
press('#h-solo', () => openCard('solo'));
press('#h-news', () => openCard('news'));
press('#h-help', () => openCard('help'));
press('#h-set', () => { setTab = 'snd'; openCard('set'); });
press('#h-plate', () => { setTab = 'data'; openCard('set'); });
press('#h-eq', goEquip);
press('#h-zukan', goZukan);
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', backHome));
// そうび・ずかんからホームへ（ペンペンは作り直さず、保存した装備に戻す）
function backHome() {
  zkClear();
  if (player) { player.hidden = false; player.setGear(save.eq.head, save.eq.body); if (player.weapon !== save.eq.weapon) player.setWeapon(save.eq.weapon); }
  gs = 'home'; renderHome(); syncGs();
}

// ----- ペンペンを眺める（ホーム・そうび・ずかん共通） -----
// a：まわりこむ角度（0で正面）、p：見下ろす角度、fit：画面の広さから決めた距離、zoom：ピンチ／ホイールでの拡大率、h：画面に収める高さ
const lob = { a: -.42, p: .16, fit: 4, zoom: 1, idle: 0, h: 2.1, focus: V3(0, 1.1, 1) };
// 表情ボタン：押すたびに次の表情を2秒ほど見せる
const FACES = [['angry', 'おこり'], ['hurt', 'いたい'], ['dizzy', 'めまい'], ['happy', 'うれしい'], ['sad', 'しょんぼり'], ['ko', 'ダウン'], ['blink', 'まばたき']];
let faceI = -1;
function lobAct(k) {
  const f = player; if (!f || !f.alive || f.hidden) return;
  if (k === 'face') {
    faceI = (faceI + 1) % FACES.length; const [e, name] = FACES[faceI];
    f.exprF = e; f.exprT = 2.2; if (e !== 'ko' && e !== 'blink') f.sqv -= e === 'happy' ? -2 : 2.4;
    toast(`表情：${name}`); sfx('poke'); return;
  }
  queueAct(f, k);
}
// 技の予約：前の技の途中で押されても、終わったら出す（0.8秒まで待つ）
function queueAct(f, k) { f.lobIn = { atk: { attack: true }, skl: { skill: true }, jump: { jump: true }, dodge: { dodge: true }, sp: { special: true } }[k]; if (k === 'sp') f.gauge = GAUGE.stock; f.lobK = k; f.lobT = .8; }
// 装備を付け替えたとき：うれしい顔で、ぴょこっと縮む
function cheer(f) { if (!f || f.hidden) return; f.exprF = 'happy'; f.exprT = 1.2; f.sqv += 1.6; }
// さわったときのリアクション
function poke(f) { if (!f || f.hidden || f.state !== 'idle') return; sfx('poke'); f.exprF = pick(['happy', 'happy', 'dizzy', 'angry']); f.exprT = 1.4; f.sqv += 2.2; if (Math.random() < .6) queueAct(f, 'jump'); }
function tapPenguin(q) {
  const f = player; if (!f || f.hidden) return false;
  const a = toScreen(f.pos.clone().add(V3(0, .1, 0))), b = toScreen(f.pos.clone().add(V3(0, 1.9, 0)));
  if (!a.ok || !b.ok) return false;
  const r = Math.abs(a.y - b.y) * .55, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
  return Math.hypot(q.x - cx, q.y - cy) < r;
}
$('#e-acts').innerHTML = [['atk', '攻撃'], ['skl', 'スキル'], ['jump', 'ジャンプ'], ['dodge', '回避'], ['face', '表情']].map(([k, t]) => `<button data-v="${k}" aria-label="${t}">${hic(k)}</button>`).join('');
$('#e-acts').querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => lobAct(b.dataset.v)));
function menuKey(e) {
  const k = e.code;
  if (gs === 'sres') { if (k === 'Escape') goHome(null, 'solo'); return; }
  if (k === 'Escape') { if (gs === 'home') { if (cardK === 'join') openCard('fri'); else closeCard(); } else backHome(); return; }
  if (cardK === 'join') {
    const d = /^(Digit|Numpad)(\d)$/.exec(k);
    if (d) { codeKey(d[2]); return; }
    if (k === 'Backspace') { codeKey('del'); return; }
    if (k === 'Enter' || k === 'NumpadEnter') { e.preventDefault(); codeKey('ok'); return; }
  }
  if (e.target && e.target.closest && e.target.closest('button,a') && (k === 'Space' || k === 'Enter')) return;
  if (k === 'KeyJ') lobAct('atk');
  else if (k === 'KeyK') lobAct('skl');
  else if (k === 'Space') { e.preventDefault(); lobAct('jump'); }
  else if (k === 'ShiftLeft' || k === 'ShiftRight') lobAct('dodge');
  else if (k === 'KeyF') lobAct('face');
}
// 定位置へ歩いて戻る入力（ものさしから落ちたらジャンプで登る）。着いたら faceYaw の向きへゆっくり向く
function homeInput(f, dt, faceYaw) {
  const inp = { move: { x: 0, z: 0 } };
  if (!f.alive || f.state !== 'idle') return inp;
  const dx = f.home.x - f.pos.x, dz = f.home.z - f.pos.z, L = Math.hypot(dx, dz);
  if (L > .25) {
    const k = Math.min(1, L / 1.5) * .7 + .3; inp.move = { x: dx / L * k, z: dz / L * k };
    inp.jump = f.ground && f.pos.y < f.home.y - .1 && L < 2.4;
  } else f.yaw += angDiff(f.yaw, faceYaw) * Math.min(1, dt * 5);
  return inp;
}
function lobbyTick(dt) {
  for (const f of fighters) {
    const inp = homeInput(f, dt, f.homeYaw);
    if (f.lobIn && gs !== 'room' && f.state === 'idle' && (f.lobK !== 'jump' || f.ground)) {
      if (f.lobK === 'dodge') f.dodgeCd = 0;
      Object.assign(inp, f.lobIn); f.lobIn = null;
    } else if (f.lobIn && (f.lobT -= dt) <= 0) f.lobIn = null;
    f.update(dt, inp);
  }
  separate(); updateProjs(dt); SPK.tick(dt);
  if (studioOn && player) { ped.position.copy(player.home); ped.children[1].material.opacity = .28 + Math.sin(clock * 2.4) * .08; }
  if (zk.turn && zk.sway != null) zk.turn.rotation.y = zk.face + Math.sin(zk.sway += dt * (reduce ? .35 : .9)) * .6;   // 武器：正面を中心に左右へゆっくり振る（1回転させると、横を向いた間は細くて見えない）
  else if (zk.turn) zk.turn.rotation.y += dt * (reduce ? .3 : .8);
}
// 画面の中の area（ペンペンを置く場所）の真ん中にペンペンが来るように、カメラの中心と距離を決める
let viewKey = '';
function layoutTo(el, h) {
  const r = grect(el), g = grect(game);
  const x0 = r.left - g.left, y0 = r.top - g.top, x1 = r.right - g.left, y1 = r.bottom - g.top;
  const key = [x0, y0, x1, y1, GW, GH, h * 100].map(Math.round).join();
  if (key === viewKey) return;
  viewKey = key;
  const ih = Math.max(60, y1 - y0), iw = Math.max(60, x1 - x0);
  // 距離はなるべく4前後に保ち（遠すぎると物にめり込む）、足りない分は画角を広げて合わせる
  const D = 4, need = Math.max(h * GH / (.8 * ih * D), h * 1.2 * GH / (.9 * iw * D));
  const t = clamp(need, 2 * Math.tan(20 * Math.PI / 180), 2 * Math.tan(50 * Math.PI / 180));
  camera.fov = 2 * Math.atan(t / 2) * 180 / Math.PI; lob.fit = D * need / t;
  camera.setViewOffset(GW, GH, -((x0 + x1) / 2 - GW / 2), -((y0 + y1) / 2 - GH / 2), GW, GH);
}
const AREA = { home: '#h-area', equip: '#e-area', zukan: '#z-area', sres: '#s-area' };
function viewCamera(dt) {
  const f = player; if (!f) return;
  const h = gs === 'zukan' && zk.turn ? zk.h : 2.1;
  layoutTo($(AREA[gs]), h);
  setFog(studioOn ? 1e4 : 7, studioOn ? 2e4 : 26);
  if (camDX || camDY) { lob.idle = 0; if (!lob.show) lob.to = null; } else lob.idle += dt;
  if (gs === 'equip' && lob.to != null) {
    if (lob.show && !f.lobIn && f.state === 'idle' && (lob.show = Math.max(0, lob.show - dt)) === 0) { lob.to = 0; lob.back = 1; }   // 技が終わった → 正面へ
    lob.a += angDiff(lob.a, lob.to) * Math.min(1, dt * 7);
    if (lob.back) { lob.zoom += (1 - lob.zoom) * Math.min(1, dt * 5); if (Math.abs(lob.a) < .01 && lob.zoom < 1.01) { lob.to = null; lob.back = 0; } }
  }
  lob.a -= camDX * .008; lob.p = clamp(lob.p + camDY * .005, -.12, 1.15);
  if (lob.idle > 6 && !reduce && gs === 'zukan' && !(zk.turn && zk.sway != null)) lob.a += dt * .2;   // しばらく触らないと、ゆっくり回って見せる
  const want = gs === 'zukan' && zk.turn ? V3(f.home.x, f.home.y + zk.h / 2 - .1, f.home.z) : V3(f.pos.x, f.home.y + .95 + (gs === 'equip' && lob.show ? Math.max(0, f.pos.y - f.home.y) * .7 : 0), f.pos.z);
  lob.focus.lerp(want, Math.min(1, dt * (gs === 'equip' && lob.show ? 14 : 6)));
  const cp = Math.cos(lob.p), d = lob.fit * lob.zoom;
  camera.position.set(lob.focus.x + Math.sin(lob.a) * cp * d, lob.focus.y + Math.sin(lob.p) * d, lob.focus.z + Math.cos(lob.a) * cp * d);
  if (!studioOn && camera.position.y < .35) camera.position.y = .35;
  camera.lookAt(lob.focus);
}

// ----- そうび -----
// det：くわしい説明を開いている
// ホームの「そうび」と、れんしゅうのポーズの「そうび」（paused）で同じ物を使う。ちがうのは、書く所（EQK）と、ポーズでは3Dのペンペンにさわらないこと（付けかえるのは「つづける」のとき＝resumePlay）
// top：ポーズの一覧のスクロールの位置（つづけて試すときに、開くたびに一番上にもどらないように）
const EQ = { slot: 'weapon', wf: 'all', det: false, top: {} };
// inf：選んだ物の名前・効果・「くわしく」。一覧をせまくしないように、ホームでは左のペンペンの上、ポーズでは「つづける」の横に出す（2026-12-25 作者「白いバーが常に下にあるから選びにくい」）
const EQK = () => paused ? { slots: $('#pz-slots'), pk: $('#pz-pick'), inf: $('#pz-inf'), id: 'pe' } : { slots: $('#e-slots'), pk: $('#e-pick'), inf: $('#e-inf'), id: 'e' };
// 技を見せる：カメラを横へ回して少し引き、終わったら正面へもどす（lob.show：見せている残りの秒）
function showAct(k) { lob.show = .9; lob.back = 0; lob.to = -1.15; lob.zoom = Math.max(lob.zoom, k === 'sp' ? 2 : 1.35); lobAct(k); }
// 小さな絵を先に読んでおく（そうびを開いたときに、絵があとから出てこないように）
let thWarm = false;
function warmThumbs() { if (thWarm || THUMB_LIVE) return; thWarm = true; for (const k of ['head', 'body']) for (const id of Object.keys(KIND[k].list)) { const u = gearThumb(k, id); if (u) new Image().src = u; } for (const id of WLIST) { const u = weaponThumb(id); if (u) new Image().src = u; } }
function goEquip() { gs = 'equip'; EQ.det = false; Object.assign(lob, { a: 0, p: .1, zoom: 1, idle: 0, to: null, show: 0 }); zkClear(); if (player) player.hidden = false; renderEquip(); syncGs(); }
function renderEquip() {
  const e = save.eq;
  const rows = [['head', cardOf('head', e.head).replace('|', ''), gearIcon('head', e.head)], ['body', cardOf('body', e.body).replace('|', ''), gearIcon('body', e.body)], ['weapon', wName(e.weapon), gearIcon('weapon', e.weapon)],
    ['sub', e.sub === 'none' ? 'なし' : wName(e.sub), e.sub === 'none' ? ICO.head.none : gearIcon('weapon', e.sub)]];
  // サブ武器の枠を選んでいる間は、サブ武器を持たせて見せる
  const show = EQ.slot === 'sub' && e.sub !== 'none' ? e.sub : e.weapon;
  if (!paused && player && player.weapon !== show) { player.setWeapon(show, true); FL.show(player); }   // 持ちかえたら決めポーズ
  const bar = EQK().slots; bar.innerHTML = rows.map(([k, n, ic]) => `<button class="eslot${EQ.slot === k ? ' on' : ''}" data-k="${k}" aria-pressed="${EQ.slot === k}"><i>${ic}</i><span>${k === 'sub' ? 'サブ' : KIND[k].name}<small style="--n:${n.length}">${esc(n)}</small></span></button>`).join('');
  bar.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { if (EQ.slot !== b.dataset.k) EQ.det = false; EQ.slot = b.dataset.k; renderEquip(); }));
  renderPick();
}
function equipSet(kind, id) {
  const e = save.eq;
  // メインにサブの武器を選んだら入れかえる。サブにメインの武器は選べない
  if (kind === 'weapon' && id === e.sub) e.sub = e.weapon;
  if (kind === 'sub' && id === e.weapon) return;
  e[kind] = id; writeSave();
  if (!paused) { if (kind !== 'weapon' && kind !== 'sub') player.setGear(e.head, e.body); cheer(player); }
  sfx('equip'); renderEquip();
}
let pickKey = '';   // 同じ一覧を描き直すときは、スクロールの位置を残す
function renderPick() {
  const k = EQ.slot, { pk } = EQK(), wpn = k === 'weapon' || k === 'sub', id = save.eq[k], none = id === 'none' && k !== 'weapon';
  if (EQ.det && !none) { pickKey = ''; renderInf(); renderDetail(pk, k, id); return; }
  EQ.det = false; renderInf();
  const key = k + (wpn ? EQ.wf : ''), old = pk.querySelector('.grid'), top = key === pickKey && old ? old.scrollTop : paused ? EQ.top[key] || 0 : -1; pickKey = key;
  // 同じ一覧なら、選んだしるしだけを変える（全部作りなおすと、押すたびに重い）
  const same = key + (k === 'sub' ? '/' + save.eq.weapon : '');
  if (old && old.dataset.same === same) { old.querySelectorAll('.cell').forEach(b => { const on = b.dataset.id === id; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); }); return; }
  let head, cells;
  if (wpn) {
    // 持っている武器を1本ずつ並べる。上のボタンで種類ごとに絞り込める（サブ武器は先頭に「なし」。メインの武器は出さない）
    const sub = k === 'sub', types = ['all', ...Object.keys(WT).filter(tk => !WT[tk].wip && !WT[tk].box)];   // 宝箱の武器（box）は、そうびでは選べない
    if (!types.includes(EQ.wf)) EQ.wf = 'all';
    const list = WLIST.filter(w => owned('weapon', w) && !WEAPONS[w].box && (EQ.wf === 'all' || wType(w) === EQ.wf) && !(sub && (w === 'none' || w === save.eq.weapon)));
    head = `<div class="ech">${types.map(tk => `<button class="${EQ.wf === tk ? 'sel' : ''}" data-f="${tk}" aria-pressed="${EQ.wf === tk}">${tk === 'all' ? 'すべて' : WT[tk].name}</button>`).join('')}</div>`;
    cells = (sub ? `<button class="cell wc${none ? ' sel' : ''}" data-id="none" aria-pressed="${none}">${ICO.head.none}${cardSpan('なし')}</button>` : '') + list.map(w => weaponCell(w, w === id)).join('');
  } else {
    const L = KIND[k].list;
    head = `<div class="ettl">${k === 'body' ? '体につける物を1つ' : '頭にかぶる物を1つ'}<small>${k === 'body' ? '動きが変わる能力がつく' : '数字が上がる・下がる'}</small></div>`;
    cells = Object.keys(L).map(x => `<button class="cell${x === id ? ' sel' : ''}${L[x].wip ? ' wip' : ''}" data-id="${x}" aria-pressed="${x === id}">${gearIcon(k, x)}${cardSpan(cardOf(k, x))}${L[x].wip ? '<em>準備中</em>' : ''}</button>`).join('');
  }
  pk.innerHTML = `${head}<div class="grid wgrid">${cells}</div>`;
  const g = pk.querySelector('.grid'); g.dataset.same = same;
  requestAnimationFrame(() => moreHint(g));
  if (top >= 0) g.scrollTop = top;   // 開いたとき・種類を変えたときは一番上から（選んだ物まで飛ばすと、上の素手・片手剣が隠れて「ない」ように見えた）
  pk.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { EQ.wf = b.dataset.f; renderPick(); }));
  pk.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => {
    const x = b.dataset.id, L = KIND[k].list;
    if (L && L[x].wip) { toast(`${L[x].name}はまだ作っていません（ずかんで予定が見られます）`); return; }
    equipSet(k, x);
  }));
}
// 選んだ物の名前・効果（短い文字）・「くわしく」
function renderInf() {
  const k = EQ.slot, { inf, id: q } = EQK(), wpn = k === 'weapon' || k === 'sub', id = save.eq[k], none = id === 'none' && k !== 'weapon'; let h, t;
  if (none) { h = k === 'sub' ? 'サブ武器なし' : `${KIND[k].name}の装備なし`; t = k === 'sub' ? '試合中に持ち替えられる2本目の武器' : 'ペンペンそのままの姿'; }
  else if (wpn) { const W = wStats(id), e = wElem(id); h = `${esc(wName(id))}${e === 'none' ? '' : `<small>［${ELEM[e].name}］</small>`}`; t = `<span><i>スキル</i>${esc(W.sk.name)}</span> <span><i>必殺技</i>${esc(W.sp.name)}</span>`; }
  else { h = esc(KIND[k].list[id].name); t = `<i>効果</i>${fxHtml(fxOf(k, id), 'これから付ける')}`; }
  inf.innerHTML = `<div><h3 style="--n:${fitN(none ? h : wpn ? wName(id) + '［炎' : KIND[k].list[id].name)}">${h}</h3><p>${t}</p></div>${none || EQ.det ? '' : `<button class="ybtn" id="${q}-det">くわしく</button>`}`;
  const b = $(`#${q}-det`); if (b) b.addEventListener('click', () => { EQ.det = true; renderPick(); });
}
// くわしい説明：右側を全部使って大きな字で（効果は数字つき）。「見る」で左のペンペンが技をやってみせる
function renderDetail(pk, k, id) {
  const wpn = k === 'weapon' || k === 'sub', t = wpn ? wType(id) : 'none', e = wpn ? wElem(id) : 'none', W = wpn && wStats(id), q = EQK().id, it = wpn ? WEAPONS[id] : KIND[k].list[id];
  const row = (k, n, tx, v) => `<div><span class="k">${k}</span><p>${n ? `<b>${esc(n)}</b>` : ''}${tx}</p>${v && !paused ? `<button class="ybtn" data-show="${v}">▶ 見る</button>` : ''}</div>`;
  pk.innerHTML = `<div class="edh">${gearIcon(wpn ? 'weapon' : k, id)}<h3>${esc(it.name)}<small>${wpn ? (e === 'none' ? '' : `［${ELEM[e].name}］`) + (t === 'none' ? '' : WT[t].name) : KIND[k].name + 'の装備'}</small></h3><button class="ybtn" id="${q}-list">一覧へもどる</button></div>
    <div class="edet">${wpn ? row('スキル', W.sk.name, esc(W.sk.note), 'skl') + row('必殺技', W.sp.name, esc(W.sp.note), 'sp') : ''}${row('効果', k === 'body' && fxOf(k, id).length ? fxOf(k, id)[0][1] : '', fxHtml(fxOf(k, id, true), wpn ? 'なし' : 'これから付ける'))}${t === 'none' ? '' : row('属性', ELEM[e].name, ELEM[e].note) + row('使い方', WT[t].name, esc(WT[t].role))}${row('見た目', '', esc(wpn ? it.desc : it.role || ''))}</div>`;
  pk.querySelector(`#${q}-list`).addEventListener('click', () => { EQ.det = false; renderPick(); });
  pk.querySelectorAll('[data-show]').forEach(b => b.addEventListener('click', () => showAct(b.dataset.show)));
}
// 続きがある枠（説明など）は下をうすくして、スクロールできることがわかるようにする
function moreHint(el) { if (el) el.classList.toggle('more', el.scrollHeight - el.scrollTop - el.clientHeight > 4); }
document.addEventListener('scroll', e => { const t = e.target; if (t.classList && ((t.closest('#e-pick,#z-pick,#pz-pick')))) { moreHint(t); if (paused && t.classList.contains('grid')) EQ.top[pickKey] = t.scrollTop; } }, true);
addEventListener('resize', () => document.querySelectorAll('#e-pick .grid,#pz-pick .grid,#z-list').forEach(moreHint));

// ----- ずかん -----
// turn：品物だけを見せる回転台、h：画面に収める高さ、hold：ペンペンに持たせて見る、sway：左右に振る時計（武器だけ。null なら1回転しつづける）、face：正面の向き
const zk = { det: false, tab: 'weapon', id: 'burning_sword', hold: false, turn: null, h: 2.4, sway: null, face: 0 };
function goZukan() { gs = 'zukan'; zk.det = false; Object.assign(lob, { a: -.42, p: .16, zoom: 1, to: null, show: 0 }); renderZukan(); syncGs(); }
function zkItems(tab) {
  if (tab === 'weapon') return [...WLIST.map(id => ({ id })), ...Object.keys(WT).filter(t => WT[t].wip).map(t => ({ id: t, wip: true, box: WT[t].box }))];
  const L = KIND[tab].list; return Object.keys(L).filter(id => id !== 'none').map(id => ({ id, wip: !!L[id].wip }));
}
function zkName(tab, id) { return tab === 'weapon' ? (WT[id] && WT[id].wip ? WT[id].name : wName(id)) : KIND[tab].list[id].name; }
function renderZukan() {
  const items = zkItems(zk.tab);
  if (!items.some(o => o.id === zk.id)) zk.id = items[0].id;
  const TI = { weapon: gearIcon('weapon', 'burning_sword'), head: gearIcon('head', 'crown'), body: gearIcon('body', 'cape') };
  $('#z-tabs').innerHTML = [['weapon', '武器'], ['head', '頭'], ['body', '体']].map(([k, n]) => `<button class="${zk.tab === k ? 'on' : ''}" role="tab" aria-selected="${zk.tab === k}" data-z="${k}"><i>${TI[k]}</i><span>${n}</span></button>`).join('');
  $('#z-tabs').querySelectorAll('[data-z]').forEach(b => b.addEventListener('click', () => { zk.tab = b.dataset.z; zk.id = ''; zk.hold = zk.det = false; renderZukan(); }));
  const all = ['weapon', 'head', 'body'].flatMap(k => zkItems(k).map(o => ({ ...o, k }))).filter(o => o.id !== 'none'), got = all.filter(o => !o.wip && owned(o.k, o.id)).length; $('#z-num').innerHTML = `あつめた数 <b>${got} / ${all.length}</b>`;
  const g = $('#z-list'), top = g.dataset.tab === zk.tab ? g.scrollTop : 0; g.dataset.tab = zk.tab;
  g.innerHTML = items.map(o => zk.tab === 'weapon' && !o.wip ? weaponCell(o.id, o.id === zk.id) : `<button class="cell${o.id === zk.id ? ' sel' : ''}${o.wip ? ' wip' : ''}" data-id="${o.id}" aria-pressed="${o.id === zk.id}">${gearIcon(zk.tab, o.id)}${cardSpan(zk.tab === 'weapon' ? zkName(zk.tab, o.id) : cardOf(zk.tab, o.id))}${o.box ? '<em class="box">宝箱</em>' : o.wip ? '<em>準備中</em>' : ''}</button>`).join('');
  g.scrollTop = top; requestAnimationFrame(() => moreHint(g));
  g.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => { zk.id = b.dataset.id; renderZukan(); }));
  zkInfo(); zkShow();
}
// 右下の短い説明・「くわしく」で右側全部の説明・左下のボタン（持たせる・そうびする）
function zkInfo() {
  const tab = zk.tab, id = zk.id, wpn = tab === 'weapon', wip = wpn ? !!(WT[id] && WT[id].wip) : !!KIND[tab].list[id].wip;
  const box = wpn && (WT[id] ? WT[id].box : WEAPONS[id] && WEAPONS[id].box);   // 宝箱でしか手に入らない（そうびできない）
  const get = box ? '宝箱でしか手に入らない' : wip ? '未定' : wpn && WEAPONS[id].start ? '最初から持っている' : BETA ? 'ベータ版の間は みんな使える' : '「ひとりで」で手に入る';
  const t = wpn && !wip ? wType(id) : '', e = t ? wElem(id) : 'none', it = wpn ? (wip ? WT[id] : WEAPONS[id]) : KIND[tab].list[id], W = t && !WT[t].noSk ? wStats(id) : null;
  const name = `${esc(zkName(tab, id))}<small>${e !== 'none' ? `［${ELEM[e].name}］` : ''}${t && t !== 'none' ? WT[t].name : ''}</small>`;
  const tag = `<span class="tg">${wip ? '<i class="wip">準備中</i>' : ''}${box ? '<i class="box">宝箱</i>' : ''}</span>`;
  $('#z-list').hidden = zk.det; $('#z-det').hidden = !zk.det;
  $('#z-info').innerHTML = `<h3>${name}${tag}</h3><p${W ? '' : ' class="w2"'}>${W ? `<i>スキル</i>${esc(W.sk.name)}<i>必殺技</i>${esc(W.sp.name)}` : `<i>とくちょう</i>${esc((wpn && !wip ? WEAPONS[id].desc : it.role || '').split('。')[0])}`}</p><p><i>入手</i>${get}</p><button class="ybtn" id="z-more">${zk.det ? '一覧へ' : 'くわしく'}</button>`;
  $('#z-more').addEventListener('click', () => { zk.det = !zk.det; zkInfo(); });
  if (zk.det) {
    const row = (k, n, tx) => `<div><span class="k">${k}</span><p>${n ? `<b>${esc(n)}</b>` : ''}${tx}</p></div>`;
    $('#z-det').innerHTML = (W ? row('スキル', W.sk.name, esc(W.sk.note)) + row('必殺技', W.sp.name, esc(W.sp.note)) : '') + row('効果', '', wip ? '未定' : fxHtml(fxOf(tab, id, true), wpn ? 'なし' : 'これから付ける')) + (t && t !== 'none' ? row('属性', ELEM[e].name, ELEM[e].note) : '')
      + (t ? row('使い方', WT[t].name, esc(WT[t].role)) + row('見た目', '', esc(it.desc)) : row('とくちょう', '', esc(it.role || ''))) + row('入手', '', get + (box ? '。試合中に宝箱から出たときだけ、アイテム欄の4つ目のマスで使える' : ''));
    $('#z-det').scrollTop = 0;
  }
  $('#z-acts').innerHTML = wip ? '' : `${t !== 'none' ? `<button id="z-hold">${zk.hold ? `${wpn ? '武器' : '品物'}だけ見る` : wpn ? '持たせてみる' : '着けてみる'}</button>` : ''}${box ? '' : `<button id="z-eq" ${save.eq[tab] === id ? 'disabled' : ''}>${save.eq[tab] === id ? 'そうび中' : 'そうびする'}</button>`}`;
  const hb = $('#z-hold'); if (hb) hb.addEventListener('click', () => { zk.hold = !zk.hold; zkInfo(); zkShow(); });
  const eb = $('#z-eq'); if (eb) eb.addEventListener('click', () => { if (wpn && save.eq.sub === id) save.eq.sub = save.eq.weapon === 'none' ? 'none' : save.eq.weapon; save.eq[tab] = id; writeSave();   /* サブ武器と同じならサブと入れかえる */ toast(`${zkName(tab, id)}をそうびしました`); zkInfo(); });
  $('#z-wip').hidden = !wip; if (wip) $('#z-wip i').innerHTML = gearIcon(tab, id);
}
function zkClear() { if (zk.turn) { scene.remove(zk.turn); disposeTree(zk.turn); zk.turn = null; } zk.sway = null; }
// まん中の3D：ふだんは品物だけを回転台で、「持たせてみる／着けてみる」でペンペンに付けて見せる
function zkShow() {
  const f = player; if (!f) return;
  zkClear(); f.hidden = false;
  const tab = zk.tab, id = zk.id, e = save.eq;
  if (tab === 'weapon') {
    const wip = WT[id] && WT[id].wip;
    f.setGear(e.head, e.body);
    if (wip) { f.hidden = true; return; }
    f.setWeapon(zk.hold || wType(id) === 'none' ? id : e.weapon);
    if (zk.hold || wType(id) === 'none') return;
    // 武器だけ：重ならない置き方（layWeapon）で、どの武器も台の上に同じくらいの大きさで見せる
    const o = layWeapon(id), z = tightBox(o).getSize(V3(0, 0, 0)), k = Math.min(1.7 / z.y, 1.95 / z.x), turn = new THREE.Group();
    o.scale.setScalar(k); o.position.y = .2 + z.y * k / 2 + Math.max(0, 1.3 - z.y * k) * .5; turn.add(o); turn.position.set(f.home.x, f.home.y, f.home.z);
    zk.sway = 0; turn.rotation.y = zk.face = lob.a;   // 今のカメラの方を向いて始める
    zk.h = 2.1; zk.turn = turn; scene.add(turn); f.hidden = true;
  } else {
    if (KIND[tab].list[id].wip) { f.hidden = true; return; }
    if (zk.hold) { f.setWeapon(e.weapon); f.setGear(tab === 'head' ? id : e.head, tab === 'body' ? id : e.body); cheer(f); return; }
    // 頭と体も品物だけを回転台で見せる（2026-12-24 作者）。体につける物は背中がわが表なので、うしろを向けて始める
    const it = new THREE.Group(), turn = new THREE.Group(); buildGear({ head: it, back: it, torso: it }, { head: tab === 'head' ? id : 'none', body: tab === 'body' ? id : 'none' });
    const bb = new THREE.Box3().setFromObject(it), sz = bb.getSize(V3(0, 0, 0)), c = bb.getCenter(V3(0, 0, 0)), s = 1.45 / Math.max(sz.x, sz.y, sz.z);
    it.scale.setScalar(s); it.position.set(-c.x * s, .2 - bb.min.y * s, -c.z * s); turn.add(it); turn.position.set(f.home.x, f.home.y + .15, f.home.z); if (tab === 'body') turn.rotation.y = Math.PI;
    zk.h = 2.1; zk.turn = turn; scene.add(turn); f.hidden = true;
  }
}

// ---------- 部屋（対人戦） ----------
async function createRoom() {
  busy(true); setMsg('通信の準備中…');
  try {
    const uid = await Net.init();
    for (let i = 0; i < 8; i++) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      // 空いている番号（または3時間以上放置された部屋）だけ取る
      const ok = await Net.tx(`rooms/${code}`, cur => (cur && cur.host && Net.now() - (cur.createdAt || 0) < 3 * 3600e3) ? undefined
        : { host: uid, createdAt: Net.now(), state: 'lobby', cpu: true, players: { [uid]: { name: myName(), slot: 0 } } });
      if (ok) { quiet(Net.dropOnDisconnect(`rooms/${code}`)); enterRoom(code, true); return; }
    }
    setMsg('部屋番号が取れませんでした。もう一度押してください');
  } catch (e) { console.error(e); setMsg('通信できませんでした：' + (e.message || e)); }
  busy(false);
}
async function joinRoom(code) {
  code = String(code || '').replace(/\D/g, '');
  if (!/^\d{4}$/.test(code)) { setMsg('4けたの部屋番号を入れてください'); return; }
  busy(true); setMsg('部屋をさがしています…');
  try {
    const uid = await Net.init(), p = `rooms/${code}`;
    const [host, state, players] = await Promise.all([Net.get(p + '/host'), Net.get(p + '/state'), Net.get(p + '/players')]);
    const n = Object.keys(players || {}).length;
    if (!host) setMsg('その番号の部屋はありません');
    else if (host === uid) setMsg('自分が作った部屋です（同じブラウザの別タブからは入れません）');
    else if (state === 'play') setMsg('その部屋はいま試合中です。終わってから入ってね');
    else if (n >= 4) setMsg('その部屋は満員です');
    else {
      await Net.set(`${p}/players/${uid}`, { name: myName(), slot: -1 });
      quiet(Net.dropOnDisconnect(`${p}/players/${uid}`));
      enterRoom(code, false); return;
    }
  } catch (e) { console.error(e); setMsg('通信できませんでした：' + (e.message || e)); }
  busy(false);
}
function enterRoom(code, isHost) {
  room = { code, path: `rooms/${code}`, host: isHost, players: {}, cpu: true, seen: undefined, msg: '' };
  online = true; match = null; gs = 'room'; closeCard(); spawnRoster(lobbyRoster());
  const R = room;
  subs.push(Net.on(`${R.path}/host`, h => { if (room === R) R.hostId = h; if (room === R && !h) leaveRoom('ホストが部屋を閉じました'); }));
  subs.push(Net.on(`${R.path}/cpu`, v => { if (room !== R) return; R.cpu = v !== false; if (gs === 'room') renderRoom(); }));
  subs.push(Net.on(`${R.path}/players`, v => {
    if (room !== R) return;
    R.players = v || {};
    if (!R.players[Net.uid]) { leaveRoom('部屋に入れませんでした（満員です）'); return; }
    // 試合中に部屋から消えた人（通信切れ・ページを閉じた）は脱落あつかい
    if (match && (gs === 'play' || gs === 'count')) for (const f of fighters) if (!f.cpu && !f.owned && f.alive && !R.players[f.id]) { toast(`${f.name} の通信が切れました`); f.markDead(); }
    if (R.host && gs === 'room') assignSlots();
    if (gs === 'room') renderRoom();
  }));
  // 最初に届く値は前の試合のもの。それ以降に新しい試合が書かれたら始める
  subs.push(Net.on(`${R.path}/match`, m => {
    if (room !== R) return;
    if (R.seen === undefined) { R.seen = m ? m.id : null; return; }
    if (m && m.id !== R.seen) { R.seen = m.id; startOnline(m); }
  }));
  renderRoom();
}
function assignSlots() {
  const used = new Set(), need = [];
  for (const [u, p] of Object.entries(room.players)) {
    const s = p && p.slot;
    if (s >= 0 && s < 4 && !used.has(s)) used.add(s); else need.push(u);
  }
  for (const u of need) {
    let s = 0; while (used.has(s)) s++;
    if (s < 4) { used.add(s); quiet(Net.set(`${room.path}/players/${u}/slot`, s)); }
    else quiet(Net.remove(`${room.path}/players/${u}`));
  }
}
function renderRoom() {
  const bySlot = [];
  for (const [u, p] of Object.entries(room.players)) if (p && p.slot >= 0 && p.slot < 4) bySlot[p.slot] = { u, name: p.name };
  const humans = bySlot.filter(Boolean).length, total = humans + (room.cpu ? 4 - humans : 0);
  const me = room.players[Net.uid];
  // 席のカード（スーパーUI。2026-12-24）：入っている人・CPU・空き。自分の席は黄色の枠と、持っていく武器
  const rows = [0, 1, 2, 3].map(s => {
    const p = bySlot[s], mine = p && p.u === Net.uid, cpu = !p && room.cpu;
    return `<li class="${p ? 'in' : cpu ? 'cpu' : 'no'}${mine ? ' me' : ''}" style="--c:${['#d33a2c', '#2e63b8', '#6b3fa0', '#8a5a2b'][s]}"><i class="fr"></i>
      <span class="ic">${p || cpu ? '<img src="img/ui/face.webp" alt="">' : '＋'}</span>${mine ? `<span class="wp">${gearIcon('weapon', save.eq.weapon)}</span>` : ''}
      <b>${p ? esc(p.name) : cpu ? 'CPU' : '空き'}</b><small>${s === 0 && p ? '<em>ホスト</em>' : ''}${mine ? '<em>あなた</em>' : ''}${cpu ? '<em>だれかはランダム</em>' : ''}</small></li>`;
  }).join('');
  const pn = $('#panel'); pn.className = 'scale rm';
  pn.innerHTML = `<div class="full ehd"><div class="chd"><button class="back" id="leave" aria-label="${room.host ? '部屋を閉じる' : '部屋を出る'}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 3L6 10l7 7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button><b>友だちと対戦</b></div></div>
    <div class="rmb"><div class="rmc"><span>部屋番号</span><div class="code">${[...String(room.code)].map(c => `<i>${c}</i>`).join('')}</div><span>友だちに伝えてね</span></div>
    <ul class="seats4">${rows}</ul>
    <div class="rmf">${room.host ? `<span class="cf">空いた席にCPU<button class="tog${room.cpu ? ' on' : ''}" id="cpuf" aria-pressed="${!!room.cpu}" aria-label="空いている席はCPUにする"><span>${room.cpu ? 'ON' : 'OFF'}</span></button></span>${stgBtn()}` : ''}<p id="msg" role="status"></p>${room.host ? `<button class="btlbtn" id="go" ${total >= 2 ? '' : 'disabled'}>${ICO.vs}<span>バトル開始！</span></button>` : ''}${room.host ? stgBox() : ''}</div></div>`;
  setMsg(room.host ? (total < 2 ? 'あと1羽で始められます' : room.msg) : room.msg || (me && me.slot >= 0 ? 'ホストが始めるのを待っています…' : '席を用意しています…'));
  syncGs(); $('#ov').style.display = 'grid';
  // 友だちがいる部屋をホストが閉じるときは2回押し（みんなが追い出されるため）
  let sure = 0;
  $('#leave').addEventListener('click', () => {
    if (room.host && humans > 1 && performance.now() - sure > 3000) { sure = performance.now(); setMsg('もう一度押すと部屋を閉じます'); return; }
    leaveRoom();
  });
  if (room.host) {
    $('#cpuf').addEventListener('click', () => quiet(Net.set(`${room.path}/cpu`, !room.cpu)));
    $('#go').addEventListener('click', hostStart); bindStg(pn, renderRoom);
  }
}
async function hostStart() {
  if (!room || !room.host) return;
  const roster = [];
  for (const [u, p] of Object.entries(room.players)) if (p && p.slot >= 0 && p.slot < 4) roster.push({ id: u, name: String(p.name || 'ペンギン').slice(0, 8), slot: p.slot });
  // 空いた席のCPUは試合ごとにランダム（c：CPUS の番号。古い版の端末は席の初めの CPU で表示する）
  const picks = pickCpus(4);
  if (room.cpu) for (let s = 0; s < 4; s++) if (!roster.some(r => r.slot === s)) roster.push({ id: 'cpu' + s, name: CPUS[picks[s]].name, slot: s, cpu: true, c: picks[s] });
  if (roster.length < 2) { setMsg('2羽以上そろうと始められます'); return; }
  roster.sort((a, b) => a.slot - b.slot);
  busy(true); setMsg('開始します…');
  try {
    // 前の試合の位置情報とイベントを消してから、3.5秒後に全員同時に始める
    await Promise.all([Net.remove(`${room.path}/st`), Net.remove(`${room.path}/ev`)]);
    // gd：部屋を作った人の工房の数字（みんなこれにそろえる）
    await Net.update(room.path, { state: 'play', match: { id: Net.newKey(`${room.path}/ev`), startAt: Net.now() + 3500, roster, gd: GD.own, sg: STG.roll() } });
  } catch (e) { console.error(e); setMsg('開始できませんでした：' + (e.message || e)); busy(false); }
}
function startOnline(m) {
  const list = Object.values(m.roster || {});
  if (!list.some(r => r.id === Net.uid)) { room.msg = 'この試合には参加できませんでした'; if (gs === 'room') renderRoom(); return; }
  unsub(matchSubs); match = m; online = true; mode = 'online'; rule = RULES.surv; matchLen = 150;   // 友だちとの対戦は今までのルール
  GD.use(m.gd || {});   // 部屋を作った人の数字にそろえる（なければコードの数字）
  STG.use(STK.LIST[m.sg] ? m.sg : 0);   // 舞台も、部屋を作った人が選んだ物
  spawnRoster(seatAt(list.map(r => Object.assign({}, r.cpu ? seatCpu(r.slot, r.c) : ROSTER[r.slot], r.id === Net.uid ? save.eq : {}, {
    id: r.id, name: r.name, slot: r.slot, cpu: !!r.cpu, lv: cpuLv(r.slot - 1),   // 空いた席のCPU：部屋を作った人が「たいせん」で決めた強さ
    player: r.id === Net.uid,
    owned: r.id === Net.uid || (!!r.cpu && room.host),   // CPU はホストの端末が動かす
  })), 'all'));
  const stP = `${room.path}/st/${m.id}`;
  quiet(Net.dropOnDisconnect(`${stP}/${Net.uid}`));
  const onSt = (k, v) => { const f = byId(k); if (f && !(cer && cer.set) && !f.owned && Array.isArray(v)) f.applyNet(v); };
  matchSubs.push(Net.onChildren(stP, {
    add: onSt, change: onSt,
    remove: k => { const f = byId(k); if (f && !f.owned && f.alive && (gs === 'play' || gs === 'count')) { toast(`${f.name} の通信が切れました`); f.markDead(); } },
  }));
  matchSubs.push(Net.onChildren(`${room.path}/ev`, { add: (k, e) => onEvent(e), change() {}, remove() {} }));
  beginCam(); resStart(); timeLeft = 150; gs = 'count'; countN = 0; room.msg = '';
  syncGs();
  for (const f of fighters) if (f.owned) sendState(f, true);
}
function beginPlay() { gs = 'play'; rule = RULES.surv; matchLen = 150; timeLeft = 150 - Math.max(0, (Net.now() - match.startAt) / 1000); toast('最後の1羽になれ！'); sfx('go'); cv.focus?.(); }
function backToRoom() {
  if (!room) { goHome(); return; }
  unsub(matchSubs); match = null; gs = 'room'; mode = 'cpu';
  spawnRoster(lobbyRoster());
  if (room.host) assignSlots();
  renderRoom();
}
function leaveRoom(msg) {
  if (!room) return;
  const R = room; room = null; match = null; online = false;
  unsub(subs); unsub(matchSubs);
  if (R.host) quiet(Net.remove(R.path));
  else { quiet(Net.remove(`${R.path}/players/${Net.uid}`)); quiet(Net.cancelDisconnect(`${R.path}/players/${Net.uid}`)); }
  goHome(msg, 'fri');
}

// ---------- 通信：状態とイベント ----------
// 自分の端末が動かしているキャラの状態を送る。変化があれば約30回/秒まで、動いていれば約12回/秒、止まっていれば1秒に1回
function sendState(f, force) {
  if (!online || !match || !room) return;
  const now = performance.now(), code = STATES.indexOf(f.state);
  const fl = (f.iT > 0 ? 1 : 0) | (f.burnT > 0 ? 2 : 0) | (f.slowT > 0 ? 4 : 0) | (f.shockT > 0 ? 8 : 0) | (f.flatT > 0 ? 16384 : 0) | (f.slipT > 0 ? 32768 : 0) | GIM.flags(f);   // 16 飛んでいる・64 身代わりが出た・128 姿を消している・256/512 箱のいたみ（GIM。32 はもう使わない）
  const key = `${code}|${f.atkId}|${f.weapon}|${f.head}|${f.body}|${Math.ceil(f.hp)}|${fl}`;
  // スナイパーがねらっている間は、向きとねらいの上下をこまかく送る（相手の画面の赤い線がずれないように）
  const aim = WT[f.wt].scope && (f.state === 'charge' || f.state === 'special');
  const pk = `${f.pos.x.toFixed(1)}|${f.pos.y.toFixed(1)}|${f.pos.z.toFixed(1)}|${aim ? f.yaw.toFixed(2) + '|' + (f.aimP || 0).toFixed(2) : f.yaw.toFixed(1)}`;
  const d = now - f.sentAt;
  if (!force && !(key !== f.sentKey && d > 33) && !(pk !== f.sentPos && d > 80) && d < 1000) return;
  f.sentAt = now; f.sentKey = key; f.sentPos = pk;
  quiet(Net.set(`${room.path}/st/${match.id}/${f.id}`, [r2(f.pos.x), r2(f.pos.y), r2(f.pos.z), r2(f.yaw), code, r2(f.st), Math.ceil(f.hp),
    WLIST.indexOf(f.weapon), fl, f.atkId, HLIST.indexOf(f.head), BLIST.indexOf(f.body), Math.max(0, MVLIST.indexOf(f.mv)), f.mvLv, r2(f.aimP || 0)]));   // 末尾に足すだけ（古い端末は読まない）
}
function netEvent(o) {
  if (!online || !match || !room) return;
  o.m = match.id; o.u = Net.uid;
  try { quiet(Net.push(`${room.path}/ev`, o)); } catch (e) { console.warn(e); }
}
// 攻撃が当たったとき。相手が自分の端末のキャラならその場でダメージ、他の端末のキャラなら「当たった」と知らせる
// pk：弾・罠・爆弾の攻撃の種類（powTag。出した時に決めておく）。なければ当てた羽のいまの技から決める
function applyHit(o, dmg, src, kbv, effect, cw, nf, x, pk) {
  if (ally(o, src)) return false;   // 味方の攻撃は当たらない（チーム戦）
  if (CINE.on && o === player) return false;   // 1人用のムービーの間、自分は無敵
  // 強さの倍率（1人用の自分だけ。自分の爆風が自分に当たるときは増やさない）。引きよせ（ロケットパンチ）の距離は変えない
  if (src && src.pw && src !== o) { dmg *= powMul(src, pk); if (kbv && !(x && x.pull) && src.pw.knock) kbv = kbv.clone().multiplyScalar(1 + src.pw.knock); }
  dmg = GIM.deal(src, o, dmg); kbv = GIM.push(src, o, kbv, x);   // 装備の特殊能力
  if (o.owned) { const hit = o.hurt(dmg, src, false, kbv, effect, cw, nf, x || null); if (hit) GIM.landed(src, o, x, dmg); return hit; }
  if (!o.alive) return false;
  const ev = { k: 'hit', to: o.id, by: src ? src.id : null, d: r2(dmg), kb: kbv ? [r2(kbv.x), r2(kbv.z)] : null, e: effect || null };
  if (cw && cw !== 1) ev.w = r2(cw);
  if (nf) ev.nf = 1;
  if (x) ev.x = x;   // グローブの当たりの追加（古い端末は読まない）
  // よけている（無敵）相手：回避中なら知らせる（ステップなら相手の端末で「見切り」になる）。ダメージは入らない
  if (o.iT > 0) { if (o.state === 'dodge') netEvent(ev); return false; }
  // 本当にガードできたかは相手の端末が決める。こちらでは見えている構えから「たぶんガード」を表示する
  netEvent(ev);
  if (o.state === 'guard' && o.facing(x && x.pull ? null : kbv, src) && !(x && x.ub)) { const g = WT[o.wt].grd, took = g ? dmg * g.take : 0; if (took > 0 && src && src !== o) src.dealt += took; blockFx(o, took); return false; }
  if (src && src !== o) src.dealt += dmg;
  o.flash = .12; hitSnd(o, effect, src, dmg, kbv ? Math.hypot(kbv.x, kbv.z) : 0);
  dmgText(o, dmg, '#ffffff');
  { const hs = hitFx(o, o.pos.clone().add(V3(0, .95, 0)), .6, src, dmg, kbv, effect, nf); if (src && src.owned && src !== o && src.pos.distanceTo(o.pos) < 4.5) src.hs = Math.max(src.hs || 0, hs); }   // 通信の相手：手ごたえ（止まるのは当てた側だけ）
  GIM.landed(src, o, x, dmg);
  return true;
}
// 届いた当たりの追加（グローブ）を、決まった名前と範囲の数字だけにする
function netX(x) {
  if (!x || typeof x !== 'object') return null;
  const o = {}, n = (k, a, b) => { if (x[k] !== undefined) o[k] = clamp(+x[k] || 0, a, b); };
  n('stg', 0, 2); n('gbk', 0, 5); n('up', 0, 12); n('ht', 0, 1.5);
  for (const k of ['brk', 'ub', 'hold', 'rel', 'pull', 'nod', 'flat', 'slip', 'pj', 'lk']) if (x[k]) o[k] = 1;
  return o;
}
function onEvent(e) {
  if (!e || !match || e.m !== match.id || e.u === Net.uid) return;
  if (e.k === 'res') { onRes(e); return; }
  if (cer && cer.set) return;   // 表彰の間は、おくれて届いた攻撃を受けない
  const f = byId(e.f);
  if (e.k === 'hit') {
    const o = byId(e.to), x = netX(e.x); if (x && x.pj && o && o.owned && ARMS.reflected(o, byId(e.by))) return;   // こちらで はじいた・打ち返した弾：撃った人の端末に伝わる前に届いた当たりは受けない
    if (o && o.owned) o.hurt(clamp(+e.d || 0, 0, 60), byId(e.by), false, e.kb ? V3(+e.kb[0] || 0, 0, +e.kb[1] || 0) : null, NET_EFX.includes(e.e) ? e.e : null, e.w ? clamp(+e.w || 1, .01, 1) : 1, !!e.nf, x);
  } else if (e.k === 'shot') { if (f && !f.owned && f.alive) shoot(f, e.h === 'R' ? 'R' : 'L'); }
  else if (e.k === 'bul' || e.k === 'sg') {
    // 銃の弾・散弾：見た目だけ出す（当たりは撃った本人の端末が決める）
    const P = e.p, D = e.v; if (!f || f.owned || !f.alive || !Array.isArray(P) || !Array.isArray(D) || !BUL[e.k === 'sg' ? 'p' : e.t]) return;
    const o = V3(+P[0] || 0, +P[1] || 0, +P[2] || 0), d = V3(+D[0] || 0, +D[1] || 0, +D[2] || 0); if (d.lengthSq() < 1e-4) return; d.normalize();
    if (e.k === 'sg') { if (f.SK.kind === 'spread') spreadShots(f, o, d, f.SK, { e: null, hit: [] }); } else spawnBullet(f, e.t, o, d, { lv: +e.lv || 1 });
  }
  else if (e.k === 'rk') {
    // ロケット：見た目だけ出す（爆風の当たりは撃った本人の端末が決めて 'hit' で届く）。n：残りの弾（筒のランプ）
    const P = e.p, D = e.v; if (!f || f.owned || !Array.isArray(P) || !Array.isArray(D)) return;
    const o = V3(+P[0] || 0, +P[1] || 0, +P[2] || 0), d = V3(+D[0] || 0, +D[1] || 0, +D[2] || 0); if (d.lengthSq() < 1e-4) return; d.normalize();
    f.ammo = clamp(Math.round(+e.n || 0), 0, WT.rocket.mag || 3); spawnRocket(f, o, d);
  }
  else if (e.k === 'mk') { if (f && !f.owned && f.alive) mikiriFx(f); }
  else if (e.k === 'snp') {
    // スナイパーのスコープ撃ち：線の見た目だけ（当たりは撃った本人の端末が決めて 'hit' で届く）
    if (!f || f.owned || !Array.isArray(e.p) || !Array.isArray(e.e)) return;
    tracerFx(f, V3(+e.p[0] || 0, +e.p[1] || 0, +e.p[2] || 0), V3(+e.e[0] || 0, +e.e[1] || 0, +e.e[2] || 0), clamp(+e.w || 0, 0, 1));
  }
  else if (e.k === 'sp') { if (f && !f.owned && f.alive) SPK.onNet(f, e); }   // 必殺技の場所と向きが止まった
  else if (e.k === 'orb') { if (f && !f.owned && f.alive && f.wt === 'staff') ARMS.orbNet(f, e, fighters.find(q => q.id === e.o) || null); }   // 杖の玉
  else if (e.k === 'mbl') { if (f && !f.owned && f.alive && f.wt === 'sling') ARMS.marbleNet(f, e); }   // パチンコの玉
  else if (e.k === 'yo') { if (f && !f.owned && f.alive && f.wt === 'yoyo') ARMS.YO.net(f, e, id => fighters.find(q => q.id === id) || null); }   // ヨーヨー（js/yoyo.js）
  else if (e.k === 'trp') { if (f && !f.owned && f.alive && Array.isArray(e.p) && f.SK.kind === 'trap') { placeTrap(f, V3(+e.p[0] || 0, +e.p[1] || 0, +e.p[2] || 0), f.SK); sfx('trap', f); } }   // 罠を置いた（見た目だけ）
  else if (e.k === 'trx') { if (f && !f.owned) removeTrap(f.id, true); }   // 罠に電気が走った
  else if (e.k === 'bomb') { if (f && !f.owned && e.p && e.v) spawnBomb(V3(+e.p[0], +e.p[1], +e.p[2]), V3(+e.v[0], +e.v[1], +e.v[2]), f); }
  else if (e.k === 'chest') { const c = chests[e.i]; if (c && c.fall > 0) c.active = true; openChest(c); }
  else if (e.k === 'chs') { if (e.u === room.hostId) dropChest(e.i); }   // 宝箱が降ってくる（部屋を作った人が決める）
  else if (e.k === 'ko') {
    const o = byId(e.to), s = byId(e.by);
    if (!o || o.owned || o.koShown) return;
    o.koShown = true;
    if (s && s !== o) s.kills++;
    toast(s && s !== o ? `${s.name} が ${o.name} を撃破！` : `${o.name} がダウン！`);
    o.markDead();
  }
}

// ---------- 敵の土台（2026-12-18。1人用の敵。企画書「6. モード」の「作ったもの：敵の土台」・docs/solo.md「5. 敵」） ----------
// 敵は、ペンペン（Fighter）ではない形の相手。当たりは円柱（r 半径・h 高さ。pos が足もとのまん中）。見た目と考える所（AI）は solo.js が作り、
// ここは「当たる・HP・ひるむ・ふっとぶ・ダウン・つかまれる・倒れる・地形の上を動く・体で押し合う・ロックオン・札・ミニマップ・敵の攻撃がペンペンに当たる」を受けもつ。
// ペンペンの攻撃は hitList（ペンペン＋敵）を見るので、今の技・弾・爆風・罠はそのまま敵に当たる（applyHit → Foe.hurt）。
// 敵の攻撃は applyHit でペンペンに当てるので、ガード（盾・大剣）・回避の無敵・見切りがそのまま効く
// FOE：Claude が決めた数字（仮）。stun ひるむ秒・down ダウンの秒・downN 続けて（1.2秒以内に）受けるとダウンする数・kbDown これより強いふっとばしはダウン・
//   pop ダウンで浮く速さ・fric ふっとびの止まりやすさ・bar 当ててから札（名前とHP）を出しておく秒・fade 倒れてから消えるまでの秒・
//   lean ひるんだときうしろへ傾く角度・knock ダウンで傾く角度・cd 敵の近接（strike）が同じ相手に続けて当たらない秒・slow 氷で遅くなる倍率
const FOE = { stun: .3, down: .9, downN: 3, kbDown: 7, pop: 5.5, fric: 7, bar: 4, fade: 1.1, lean: .32, knock: 1.15, cd: .5, slow: .55 };
const foeShots = [];
let foeN = 0;
// 数（solo.js から来た値）：数でなければ d、a〜b におさめる
const fnum = (v, d, a, b) => clamp(typeof v === 'number' && isFinite(v) ? v : d, a, b);
const fv3 = (p, d) => p && typeof p === 'object' ? V3(fnum(p.x, 0, -1e5, 1e5), fnum(p.y, 0, -1e5, 1e5), fnum(p.z, 0, -1e5, 1e5)) : d;
class Foe {
  // o の中身は docs/solo.md「5. 敵」（PenGame.enemy.add）
  constructor(o) {
    this.foe = true; this.id = 'foe' + (++foeN); this.owned = true; this.team = null; this.isPlayer = false;
    this.name = o.name != null ? String(o.name) : '';
    this.r = fnum(o.r, .5, .15, 8); this.h = fnum(o.h, 1.4, .2, 16);
    this.max = this.hp = fnum(o.hp, 20, 1, 1e6);
    this.weight = fnum(o.weight, 1, .2, 1000);
    this.grab = o.grab != null ? !!o.grab : this.weight <= 1.5;   // つかみ投げ（グローブ）でつかめるか。重い敵はつかめない
    this.armor = !!o.armor; this.solid = o.solid !== false; this.lock = o.lock !== false; this.bar = o.bar !== false; this.fly = !!o.fly; this.pose = o.pose !== false; this.map = o.map !== false; this.bat = !!o.bat;   // bat：打ち返せる玉（とちゅうで変えてよい）
    this.update = typeof o.update === 'function' ? o.update : null; this.onHit = typeof o.onHit === 'function' ? o.onHit : null; this.onDie = typeof o.onDie === 'function' ? o.onDie : null;
    this.data = o.data && typeof o.data === 'object' ? o.data : {};
    const y = fnum(o.y, 0, -50, 1e4);
    this.pos = V3(fnum(o.x, 0, -1e5, 1e5), 0, fnum(o.z, 0, -1e5, 1e5)); this.yaw = fnum(o.yaw, 0, -1e3, 1e3);
    this.pos.y = this.fly ? Math.max(y, groundAt(this.pos.x, this.pos.z, y)) : groundAt(this.pos.x, this.pos.z, y);   // y は立つ高さの目安（そこから 0.4 までの床に立つ）。飛ぶ敵はその高さ
    this.vel = V3(0, 0, 0); this.kb = V3(0, 0, 0); this.cv = V3(0, 0, 0); this.cvT = -1;   // cv：動く床から受けついだ速さ（MOVER）
    Object.assign(this, { vy: 0, ground: !this.fly, wall: null, alive: true, state: 'idle', stun: 0, knock: false, iT: 0, hs: 0, combo: 0, comboT: 0, slowT: 0, burnT: 0, burnTick: 0, burner: null, blindT: 0,
      heldT: 0, heldT0: 0, heldBy: null, hitT: -99, lastBy: null, lastByT: -9, dealt: 0, kills: 0, assists: 0, sq: 0, lean0: 0, deadT: 0, dsc: 1, keep: false, upd: true, sndT: -9 });
    this.cdMap = new Map();   // 近接（strike）が当たった相手 → もう一度当たってよい時刻
    // 見た目：g（エンジンが動かす箱。位置・向き・ひるみの傾き・当たったときのつぶれ）の中に solo.js の mesh を入れる（mesh の中は solo.js が自由に動かしてよい）
    this.g = new THREE.Group(); this.g.name = 'foe'; this.g.rotation.order = 'YXZ';
    this.mesh = o.mesh && o.mesh.isObject3D ? o.mesh : null; if (this.mesh) this.g.add(this.mesh);
    (SOLO.root || scene).add(this.g);
    if (this.bar) {
      this.tag = document.createElement('div'); this.tag.className = 'tag foe'; this.tag.style.display = 'none';
      this.tag.innerHTML = '<span></span><div class="bar"><i></i></div>'; this.tag.firstChild.textContent = this.name; labels.appendChild(this.tag);
    }
    this.sync();
  }
  fwd() { return V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  // (x, z) のほうへ向く（1秒に rate ラジアンまで）。向ききるまでの残りの角度（ラジアン）を返す
  face(x, z, rate = 6, dt = 1 / 60) {
    const d = angDiff(this.yaw, Math.atan2(x - this.pos.x, z - this.pos.z)), m = rate * dt;
    this.yaw += Math.abs(d) <= m ? d : Math.sign(d) * m; return Math.max(0, Math.abs(d) - m);
  }
  // ひるみ・ダウン・つかまれている間は動けない（solo.js は攻撃を始めない。vel は使われない）
  get busy() { return !this.alive || this.stun > 0 || this.heldT > 0; }
  // solo.js から：ダメージだけ与える（ひるまない。床のトゲなど）
  damage(n, by) { return this.hurt(fnum(n, 0, 0, 1e6), by && by.alive !== undefined ? by : null, true, null, null); }
  // 攻撃が当たった（applyHit から。引数は Fighter.hurt と同じ）。当たったら true
  hurt(dmg, src, silent, kbv, effect, cw, nf, x) {
    if (!this.alive || isMenu() || gs !== 'play' || this.iT > 0 || (src && src.foe)) return false;   // 敵どうしは当たらない
    // solo.js が当たる前に見る（盾で防ぐ・弱点で増やす など）：h.dmg を書きかえるとそのダメージ、false を返す（か dmg を 0 にする）と防いだ（ガードの火花）
    const plain = dmg;
    if (this.onHit) {
      const pull = x && x.pull, kx = kbv && !pull ? -kbv.x : src ? src.pos.x - this.pos.x : 0, kz = kbv && !pull ? -kbv.z : src ? src.pos.z - this.pos.z : 0, kl = Math.hypot(kx, kz);
      const H = { dmg, by: src || null, player: !!src && src === player, front: kl > 1e-4 && (Math.sin(this.yaw) * kx + Math.cos(this.yaw) * kz) / kl > .34, effect: effect || null,
        kb: kbv ? Math.hypot(kbv.x, kbv.z) : 0, ub: !!(x && x.ub), silent: !!silent, nf: !!nf };
      let r; soloCall(() => { r = this.onHit(H, this, PenGame); });
      if (r !== false) dmg = typeof H.dmg === 'number' && isFinite(H.dmg) ? Math.max(0, H.dmg) : dmg;
      if (r === false || dmg <= 0) { if (!silent) this.blocked(src); return false; }
    }
    this.hp = Math.max(0, this.hp - dmg); this.hitT = clock;
    if (src && src !== this) { src.dealt = (src.dealt || 0) + dmg; this.lastBy = src; this.lastByT = clock; }
    // 大きい敵は、頭の上だと画面の外や体力の棒のうしろになるので、当てた所の近くに出す。onHit で 1.2倍より増えていたら弱点（1.5倍・2倍）
    const weak = !silent && dmg > plain * 1.2, by = src && src !== this ? src.pos : null; let at = null;
    if (this.h > 2.6 && by) { const dx = by.x - this.pos.x, dz = by.z - this.pos.z, l = Math.hypot(dx, dz) || 1; at = V3(this.pos.x + dx / l * this.r, this.pos.y + Math.min(this.h + .15, Math.max(1.9, by.y - this.pos.y + 2.3)), this.pos.z + dz / l * this.r); }
    dmgText(this, dmg, weak ? '#ffd83a' : silent ? '#ffae5c' : '#ffffff', at, weak);
    if (silent) sfx('burn', this, .7);
    else {
      hitSnd(this, effect, src, dmg, kbv ? Math.hypot(kbv.x, kbv.z) : 0); if (weak) sfx('weak', this);
      const c = this.pos.clone().setY(midOf(this, 0)), strong = (kbv && kbv.length() > 7) || dmg >= 9, hs = hitFx(this, c, this.r, src, dmg, kbv, effect, nf); this.hs = Math.max(this.hs, hs);
      if (src && src !== this && src.alive && src.pos.distanceTo(this.pos) < 4.5 + xr(this)) src.hs = Math.max(src.hs || 0, hs);   // 近くで当てた側も一緒に止まる
      this.sq = Math.min(1, this.sq + (strong ? 1 : .7) * (this.armor ? .5 : 1));
      if (effect === 'burn') { this.burnT = 3; this.burnTick = .5; this.burner = src; }
      if (effect === 'slow') this.slowT = 2.5;
      if (effect === 'blind') this.blindT = 2;
      const w = this.weight, arm = this.armor, kv = kbv ? V3(kbv.x, 0, kbv.z) : null;
      if (x && x.rel) this.heldT = 0;   // 投げられた：つかみを放す（このあと大きくふっとぶ）
      if (!(x && (x.nod || x.hold))) { this.combo += cw || 1; this.comboT = 1.2; }
      const lk = !!(x && x.lk), big = !lk && !(x && (x.pull || x.hold)) && kv && kv.length() > FOE.kbDown;
      if (x && x.hold && src && src !== this && this.grab) {
        // つかまれた：つかんだ相手の前に持ち上げられて動けない（tick の heldT）
        this.heldBy = src; this.heldT = this.heldT0 = clamp(x.ht || .6, .1, 1.5); this.stun = this.heldT + .05; this.knock = false; this.kb.set(0, 0, 0);
      } else if (!arm && (this.combo >= (lk ? Math.max(LINK.stop, FOE.downN) : FOE.downN) - 1e-6 || big)) {
        // ダウン：大きくふっとんで少し浮き、しばらく動けない（ダウン中も当たる）
        this.combo = 0; const dir = kv && kv.lengthSq() > 1e-4 ? kv.clone() : src ? this.pos.clone().sub(src.pos).setY(0) : this.fwd().negate();
        this.kb.copy((dir.lengthSq() > 1e-6 ? dir : V3(0, 0, 1)).setLength(Math.max(big ? kv.length() : 0, 9) / w));
        if (!this.fly) { this.vy = Math.max(this.vy, FOE.pop / Math.max(1, w)); this.ground = false; }
        this.stun = FOE.down; this.knock = true;
      } else if (!arm && !nf) {
        if (kv) { if (x && x.pull) this.kb.copy(kv).divideScalar(w); else this.kb.addScaledVector(kv, 1 / w); }
        this.stun = Math.max(this.stun, x && x.stg ? x.stg : FOE.stun);
      } else if (kv) this.kb.addScaledVector(kv, .3 / w);   // ひるまない（armor・ひるまない弾）：少し押されるだけ
      if (x && x.up && !arm && !this.fly) { this.vy = Math.max(this.vy, x.up / Math.max(1, w)); this.ground = false; }
      if (effect === 'shock' && !arm) this.stun = Math.max(this.stun, .8);   // 雷：しびれて動けない
    }
    if (this.hp <= 0) this.die(src);
    return true;
  }
  // 防いだ（onHit が false）：体の前に青い火花と「ガード」
  blocked(src) {
    const d = src && src !== this ? src.pos.clone().sub(this.pos).setY(0) : this.fwd();
    const q = this.pos.clone().setY(midOf(this, 0)).addScaledVector(d.lengthSq() > 1e-4 ? d.normalize() : this.fwd(), this.r);
    sparks(q, 0xbfe6ff, 12, 5); sfx('guard', this); dmgText(this, 'ガード', '#9fd8ff'); this.sq = Math.min(1, this.sq + .3);
  }
  die(src) {
    if (!this.alive) return;
    if (BOSS.e === this && !BOSS.e.meter) slowMo(.22, .85);   // ボスを倒した一撃は ゆっくり
    this.alive = false; this.hp = 0; this.state = 'dead'; this.deadT = 0; this.heldT = 0; this.vel.set(0, 0, 0);
    const by = src && src !== this ? src : this.lastBy && clock - this.lastByT < 5 ? this.lastBy : null;
    if (by && !by.foe) by.kills++;
    sfx('ko', this); sparks(this.pos.clone().setY(midOf(this, 0)), 0xffffff, 18 + Math.round(this.r * 6), 6);
    lockDown(this);
    if (SOLO.onFoe) soloCall(() => SOLO.onFoe(this, by || null));   // おとし物（js/loot.js）
    // solo.js：倒れた（アイテムを落とす など）。false を返すと、消える動きを solo.js が自分で作る（終わったら e.remove()）
    if (this.onDie) soloCall(() => { if (this.onDie(this, by || null, PenGame) === false) this.keep = true; });
  }
  // 消す（倒れていなくても。札・ロックも消える）。形は捨てない（使い回しの形を守るため。回の終わりに solo.root ごと捨てる）
  remove() {
    const i = foes.indexOf(this); if (i >= 0) foes.splice(i, 1);
    if (this.g) { if (this.g.parent) this.g.parent.remove(this.g); this.g = null; }
    if (this.tag) { this.tag.remove(); this.tag = null; }
    if (lockT === this) setLock(null);
    this.alive = false; this.cdMap.clear();
  }
  // 1コマ（updateFoes から）
  tick(dt) {
    if (!this.alive) {
      if (this.keep || !this.g) return;   // solo.js が自分で片づける
      // 倒れる：うしろへ倒れて、少し待ってから小さくなって消える
      this.deadT += dt; const t = this.deadT / FOE.fade;
      this.kb.multiplyScalar(Math.exp(-FOE.fric * dt)); this.pos.x += this.kb.x * dt; this.pos.z += this.kb.z * dt; pushOut(this.pos, this.r, this.pos.y, this.h);
      if (!this.fly) { const g = groundAt(this.pos.x, this.pos.z, this.pos.y); this.vy -= G * dt; this.pos.y = Math.max(g, this.pos.y + this.vy * dt); if (this.pos.y <= g) this.vy = 0; }
      this.lean0 += ((this.pose ? -FOE.knock * 1.25 : 0) - this.lean0) * (1 - Math.exp(-10 * dt)); this.sq *= Math.exp(-12 * dt);
      this.dsc = 1 - ease(clamp((t - .55) / .45, 0, 1));
      if (t >= 1) { puff(this.pos, 0xe8d2ad, 6 + Math.round(this.r * 4)); this.remove(); return; }
      this.sync(); return;
    }
    // ヒットストップ：当てた・受けた瞬間に、少しだけ止まる
    if (this.hs > 0) { const r = Math.min(this.hs, dt); this.hs -= dt; dt -= r * .92; }
    for (const k of ['iT', 'slowT', 'blindT']) this[k] = Math.max(0, this[k] - dt);
    if (this.stun > 0 && (this.stun -= dt) <= 0) { this.stun = 0; this.knock = false; }
    if ((this.comboT -= dt) <= 0) this.combo = 0;
    this.sq *= Math.exp(-12 * dt);
    if (this.burnT > 0) { this.burnT -= dt; if ((this.burnTick -= dt) <= 0) { this.burnTick = .5; this.hurt(1.5, this.burner, true); if (!this.alive) return; } }   // やけど
    // つかまれている（グローブのつかみ投げ）：つかんだ相手の前から頭の上へ持ち上げられて動けない
    if (this.heldT > 0) {
      this.heldT -= dt; const H = this.heldBy;
      if (H && H.alive && this.heldT > 0) {
        const k = ease(clamp((this.heldT0 - this.heldT) / .3, 0, 1)), fw = H.fwd(), F = 1.05 + xr(this) - .6 * k;
        this.pos.set(H.pos.x + fw.x * F, H.pos.y + .25 + 1.25 * k, H.pos.z + fw.z * F); pushOut(this.pos, .3, this.pos.y);
        this.yaw = H.yaw + Math.PI; this.kb.set(0, 0, 0); this.vy = 0; this.ground = false; this.stun = Math.max(this.stun, .1);
        this.lean0 *= .8; this.sync(); return;
      }
      this.heldT = 0;
    }
    // solo.js の考える所（毎フレーム。エラーが出たら、この敵はもう呼ばない）
    if (this.update && this.upd) { if (!soloCall(() => this.update(dt, this, PenGame))) this.upd = false; if (!this.alive || !this.g) return; }
    // 動く：歩き（vel。ひるみ・ダウン中は使わない。氷で遅くなる）＋ふっとび（kb）。地形に押し出され、ぶつかった壁を wall に残す
    const free = this.stun <= 0, sl = this.slowT > 0 ? FOE.slow : 1;
    const vx = (free ? this.vel.x * sl : 0) + this.kb.x, vz = (free ? this.vel.z * sl : 0) + this.kb.z;
    this.kb.multiplyScalar(Math.exp(-FOE.fric * dt));
    this.pos.x += vx * dt; this.pos.z += vz * dt;
    if (!this.ground && !this.fly) { this.pos.x += this.cv.x * dt; this.pos.z += this.cv.z * dt; }
    pushOut(this.pos, this.r, this.pos.y, this.h);
    this.wall = pushC ? { x: pushNx, z: pushNz } : null;
    const g = groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.fly) { this.pos.y += this.vy * dt; if (this.pos.y < g) { this.pos.y = g; this.vy = Math.max(0, this.vy); } this.ground = this.pos.y <= g + 1e-3; }
    else {
      this.vy -= G * dt; this.pos.y += this.vy * dt;
      if (this.pos.y <= g) { this.pos.y = g; this.vy = 0; this.ground = true; }
      else if (this.ground && this.vy <= 0 && this.pos.y - g < .45) { this.pos.y = g; this.vy = 0; }   // 坂・小さい段差を下りるときは足もとについていく
      else this.ground = false;
      if (this.ground && clock - this.cvT > MOVER.stale) this.cv.set(0, 0, 0);
    }
    // 体の傾き：ひるむとうしろへ少し、ダウンで大きく（pose: false なら傾けない）
    const lt = !this.pose ? 0 : this.knock ? -FOE.knock : this.stun > 0 && !this.armor ? -FOE.lean : 0;
    this.lean0 += (lt - this.lean0) * (1 - Math.exp(-(lt ? 16 : 8) * dt));
    this.sync();
  }
  sync() {
    const g = this.g; if (!g) return;
    const k = this.sq, s = this.dsc;
    g.position.copy(this.pos); g.rotation.set(this.lean0, this.yaw, 0);
    g.scale.set((1 + .08 * k) * s, (1 - .12 * k) * s, (1 + .08 * k) * s);
  }
}
function foeAdd(o) { const e = new Foe(o && typeof o === 'object' ? o : {}); foes.push(e); return e; }
function foeClear() {
  for (const e of foes.slice()) e.remove();
  for (const s of foeShots.slice()) foeShotEnd(s, 'clear');
}
function updateFoes(dt) {
  for (const e of foes.slice()) e.tick(dt);
  updateFoeShots(dt);
}
// 体の押し合い：敵（solid）とペンペン、敵どうし。重い（weight）ほど押されない
function foeSeparate() {
  for (const e of foes) {
    if (!e.alive || !e.solid || e.heldT > 0) continue;
    for (const f of fighters) {
      if (!f.alive || !f.owned || f.heldT > 0 || f.hng) continue;
      const dx = f.pos.x - e.pos.x, dz = f.pos.z - e.pos.z, R = e.r + .5;
      if (Math.abs(dx) >= R || Math.abs(dz) >= R || f.pos.y > e.pos.y + e.h - .2 || f.pos.y + 1.4 < e.pos.y) continue;
      const d = Math.hypot(dx, dz); if (d >= R) continue;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0, o = R - d, k = e.weight / (e.weight + 1);
      f.pos.x += nx * o * k; f.pos.z += nz * o * k; e.pos.x -= nx * o * (1 - k); e.pos.z -= nz * o * (1 - k);
    }
  }
  for (let i = 0; i < foes.length; i++) {
    const a = foes[i]; if (!a.alive || !a.solid || a.heldT > 0) continue;
    for (let j = i + 1; j < foes.length; j++) {
      const b = foes[j]; if (!b.alive || !b.solid || b.heldT > 0) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, R = a.r + b.r;
      if (Math.abs(dx) >= R || Math.abs(dz) >= R || a.pos.y >= b.pos.y + b.h - .1 || b.pos.y >= a.pos.y + a.h - .1) continue;
      const d = Math.hypot(dx, dz); if (d >= R) continue;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0, o = R - d, k = b.weight / (a.weight + b.weight);
      a.pos.x -= nx * o * k; a.pos.z -= nz * o * k; b.pos.x += nx * o * (1 - k); b.pos.z += nz * o * (1 - k);
    }
  }
}
// 頭の上の札（名前とHP）：当ててから FOE.bar 秒と、ロックしている間だけ出す
function foeTags() {
  for (const e of foes) {
    const t = e.tag; if (!t) continue;
    const show = e !== BOSS.e && !isMenu() && (e.alive || e.deadT < .4) && (clock - e.hitT < FOE.bar || e === lockT);
    const s = show && toScreen(e.pos.clone().setY(e.pos.y + e.h * e.dsc + .3));
    if (!s || !s.ok) { if (t.style.display !== 'none') t.style.display = 'none'; continue; }
    t.style.display = ''; t.style.left = s.x + 'px'; t.style.top = s.y + 'px';
    t.lastChild.firstChild.style.width = (e.hp / e.max * 100) + '%';
  }
}
// ---------- 敵の攻撃（ペンペンに当てる） ----------
// o：{ dmg 威力, kb ふっとばし（7より大きいとダウン）, stg のけぞる秒, up 打ち上げる速さ, ub ガードできない, gbk ガードのスタミナを何倍けずるか, brk 一撃でガードを崩す,
//      effect 'burn' やけど・'slow' 遅くなる・'shock' しびれる・'blind' ロックが外れる, nf ひるませない }
const FOE_EF = ['burn', 'slow', 'shock', 'blind'];
function foeX(o) {
  const x = {}; let n = 0;
  if (o.stg > 0) { x.stg = clamp(+o.stg, 0, 2); n++; } if (o.up > 0) { x.up = clamp(+o.up, 0, 14); n++; } if (o.ub) { x.ub = 1; n++; }
  if (o.gbk > 0) { x.gbk = clamp(+o.gbk, 0, 5); n++; } if (o.brk) { x.brk = 1; n++; }
  return n ? x : null;
}
function foeHitOne(f, e, dmg, kbv, o) { return applyHit(f, dmg, e && e.foe ? e : null, kbv, FOE_EF.includes(o.effect) ? o.effect : null, 1, !!o.nf, foeX(o)); }
// 近接：敵の前（arc 度の扇）の reach（敵のまん中から。ペンペンの太さは足す）までのペンペンに当てる。同じ相手には cd 秒たつまで当たらない（毎フレーム呼んでよい）。当たった数を返す
function foeStrike(e, o) {
  if (!e || !e.foe || !e.alive || e.busy || gs !== 'play') return 0;
  const reach = fnum(o.r, e.r + 1, 0, 40), arc = fnum(o.arc, 120, 0, 360), dmg = fnum(o.dmg, 8, 0, 999), kb = fnum(o.kb, 4, 0, 40), cd = fnum(o.cd, FOE.cd, 0, 10), f0 = e.fwd();
  let n = 0;
  for (const f of fighters) {
    if (!f.alive || ally(f, e)) continue;
    const d = V3(f.pos.x - e.pos.x, 0, f.pos.z - e.pos.z), L = d.length();
    if (L > reach + .45 || f.pos.y < e.pos.y - 1.2 || f.pos.y > e.pos.y + Math.max(e.h, 1.2) - .2) continue;
    if (arc < 360 && L > .3 && (Math.acos(clamp(f0.dot(d) / L, -1, 1)) - Math.atan(.45 / L)) * 180 / Math.PI > arc / 2) continue;
    if ((e.cdMap.get(f) || -9) > clock) continue;
    e.cdMap.set(f, clock + cd);
    if (foeHitOne(f, e, dmg, (L > .01 ? d.normalize() : f0.clone()).multiplyScalar(kb), o)) n++;
  }
  return n;
}
// まわり：点 p から半径 r（ペンペンの太さは足す）、上下は p.y ± hgt のペンペンに当てる（たたきつけ・爆発）。外向きにふっとばす。o.from：攻撃した敵（いなくてもよい）
function foeArea(p, r, o) {
  if (!p || gs !== 'play') return 0;
  const c = fv3(p), R = fnum(r, 2, 0, 80), hg = fnum(o.hgt, 1.2, 0, 80), dmg = fnum(o.dmg, 10, 0, 999), kb = fnum(o.kb, 8, 0, 40), src = o.from && o.from.foe ? o.from : null;
  let n = 0;
  for (const f of fighters) {
    if (!f.alive || (src && ally(f, src))) continue;
    const d = V3(f.pos.x - c.x, 0, f.pos.z - c.z), L = d.length();
    if (L > R + .45 || f.pos.y > c.y + hg || f.pos.y + 1.6 < c.y - hg) continue;
    if (foeHitOne(f, src, dmg, (L > .01 ? d.normalize() : V3(1, 0, 0)).multiplyScalar(kb), o)) n++;
  }
  return n;
}
// 弾：o { from 出る所（なければ敵の前）, dir 向き（なければ自分の体のまん中へ）, spd 速さ, r 当たりの大きさ, life 飛ぶ秒, grav 下へ引く力（山なり）, mesh 見た目（なければ丸い弾。col 色）,
//   spin 1秒に回る角度（z のまわり）, onEnd(why, 位置, G) why：'hit' 当たった・'wall' 地形・'time' 飛びきった・'clear' 片づけ・'cancel' s.end()、と上の当たりの中身 }
// 返す s：{ pos, vel, alive, end() }。弾は地形で止まる。ペンペンの攻撃では消えない
function foeShot(e, o) {
  const src = e && e.foe ? e : null;
  const from = fv3(o.from, src ? src.pos.clone().setY(midOf(src)).addScaledVector(src.fwd(), src.r + .2) : null); if (!from) return null;
  let dir = fv3(o.dir, null);
  if (!dir || dir.lengthSq() < 1e-8) dir = player && player.alive ? player.pos.clone().setY(player.pos.y + .85).sub(from) : src ? src.fwd() : V3(0, 0, 1);
  dir.normalize();
  const s = { e: src, pos: from.clone(), vel: dir.multiplyScalar(fnum(o.spd, 10, .1, 80)), r: fnum(o.r, .3, .05, 5), dmg: fnum(o.dmg, 6, 0, 999), kb: fnum(o.kb, 3, 0, 40),
    life: fnum(o.life, 2.5, .05, 20), grav: fnum(o.grav, 0, -80, 80), spin: fnum(o.spin, 0, -60, 60), ang: 0, o, alive: true, col: o.col != null ? +o.col || 0 : 0xff6a3a };
  s.end = () => { if (s.alive) foeShotEnd(s, 'cancel'); };
  if (o.mesh && o.mesh.isObject3D) s.g = o.mesh;
  else {
    // 丸い弾（銃の弾と同じ形と材質を使い回す）：色の玉＋紺のふちどり
    const [mg] = bulMats(s.col), g = new THREE.Group(), b = new THREE.Mesh(BG.geo, mg), ink = new THREE.Mesh(BG.geo, BG.ink);
    b.scale.setScalar(s.r * .8); ink.scale.setScalar(s.r * .97); g.add(ink, b); s.g = g;
  }
  s.g.position.copy(s.pos); (SOLO.root || scene).add(s.g); foeShotFace(s);
  foeShots.push(s); return s;
}
function foeShotFace(s) {
  if (s.o.face === false) return;
  const L = s.vel.length(); if (L > 1e-6) s.g.quaternion.setFromUnitVectors(V3(0, 0, 1), s.vel.clone().divideScalar(L));
  if (s.spin) s.g.rotateZ(s.ang);
}
function foeShotEnd(s, why) {
  s.alive = false; if (s.g && s.g.parent) s.g.parent.remove(s.g);
  const i = foeShots.indexOf(s); if (i >= 0) foeShots.splice(i, 1);
  if (why === 'wall' || why === 'hit') sparks(s.pos, s.o.mesh ? 0xffffff : s.col, 6, 3);
  if (typeof s.o.onEnd === 'function') soloCall(() => s.o.onEnd(why, s.pos.clone(), PenGame));
}
function updateFoeShots(dt) {
  for (const s of foeShots.slice()) {
    if (!s.alive) continue;
    s.life -= dt; const p0 = s.pos.clone(); s.vel.y -= s.grav * dt; s.pos.addScaledVector(s.vel, dt); s.ang += s.spin * dt;
    let why = null;
    // ペンペン：この1コマで動いた線の上のいちばん近い所で見る（速い弾がすりぬけないように）
    const sx = s.pos.x - p0.x, sz = s.pos.z - p0.z, sl = sx * sx + sz * sz;
    for (const f of fighters) {
      if (!f.alive || (s.e && ally(f, s.e))) continue;
      const u = sl > 1e-8 ? clamp(((f.pos.x - p0.x) * sx + (f.pos.z - p0.z) * sz) / sl, 0, 1) : 1, qy = p0.y + (s.pos.y - p0.y) * u;
      if (Math.hypot(f.pos.x - p0.x - sx * u, f.pos.z - p0.z - sz * u) < s.r + .45 && qy > f.pos.y - s.r && qy < f.pos.y + 1.6 + s.r) {
        s.pos.lerpVectors(p0, s.pos.clone(), u);
        foeHitOne(f, s.e, s.dmg, s.vel.clone().setY(0).setLength(s.kb), s.o); why = 'hit'; break;
      }
    }
    // 地形：線が当たりにぶつかる（低い物は足もとで見る）
    if (!why) {
      const d = s.pos.clone().sub(p0), L = d.length();
      if (L > 1e-6) { const t = segHit(p0, d.divideScalar(L), L); if (t < L) { s.pos.copy(p0).addScaledVector(d, Math.max(0, t - .05)); why = 'wall'; } }
      if (!why && (insideSolid(s.pos) || s.pos.y < groundAt(s.pos.x, s.pos.z, s.pos.y) + .02)) why = 'wall';
    }
    if (!why && s.life <= 0) why = 'time';
    if (why) { foeShotEnd(s, why); continue; }
    s.g.position.copy(s.pos); foeShotFace(s);
  }
}
// 予告の光（「来るぞ」）：敵（頭の上）か点に、白い星と赤い輪。big で大きく
function foeTell(p, big) {
  const q = p && p.foe ? p.pos.clone().setY(p.pos.y + p.h + .2) : fv3(p, null); if (!q) return;
  const k = big ? 1.8 : 1;
  fxBill(IMP.star, q, 0xffffff, .22, 1.1 * k, false); fxBill(IMP.ring, q, 0xff4a2a, .3, .9 * k, true);
}
// 見えるか：敵（の目の高さ）か点から、ペンペン・敵（体のまん中）か点まで、地形にさえぎられないか（高さ1より低い物は見ない）
function foeSees(a, b) {
  const o = a && a.foe ? a.pos.clone().setY(a.pos.y + a.h * .7) : fv3(a, null), t = b && b.pos ? b.pos.clone().setY(midOf(b, .9)) : fv3(b, null);
  if (!o || !t) return false;
  const d = t.sub(o), L = d.length(); if (L < 1e-4) return true;
  return segHit(o, d.divideScalar(L), L) >= L - .05;
}

// ---------- 1人用の接続口（2026-12-18。企画書「6. モード」の「1人用モードとGPTの分担」・docs/solo.md） ----------
// game.js は全体が1つの { } に閉じているので、1人用（GPT が作る js/solo.js）からは window.PenGame だけを使う。
// solo.js はここの中身を書きかえない。足りない窓口は docs/solo-requests.md に書いて、Claude が足す。
// 名前を変えたり消したりしない（solo.js がこわれる）。足したら v を上げて docs/solo.md に書く
// solo.js のまちがいでゲーム全体が止まらないように、solo.js の関数は soloCall で呼ぶ（エラーはコンソールに出す。テストが拾う）
function soloCall(f, quietOk) { try { f(); return true; } catch (e) { console.error('[solo.js]', e); if (!quietOk) toast('1人用でエラーが出ました'); return false; } }
const soloOnly = (f, w = '地形を足せません') => (...a) => { if (!SOLO.run) { console.error('[solo.js] 1人用の回の外では' + w); return null; } return f(...a); };
// 1人用の回を始める。run：{ build(G) 世界を作る, spawn: { x, z, y, yaw } 出る場所, update(dt, G) 毎フレーム, onDown(G) 自分が倒れた, onEnd(why, G) 終わり（片づけ）,
//   sky 空と霧の色, fog: [近, 遠], map ミニマップの広さ, items: { potion, bomb } 最初の持ち物 }
function soloStart(run) {
  if (online || !run || gs === 'play') return false;
  const ev = window.event, from = ev && ev.target && ev.target.closest && ev.target.closest('#h-cb button');
  SOLO.btn = from ? from.id : '';   // 始めたときに押したカードのボタン（ポーズの「やりなおす」で使う）
  if (SOLO.run) soloTeardown();
  online = false; match = null; mode = 'solo'; rule = RULES.surv; GD.use();
  Object.assign(SOLO, { run, top: '', downAt: null, why: '', sky: run.sky != null ? run.sky : SKY, fog: run.fog || [48, 100], map: run.map || 18 });
  STG.use(0); SOLO.arena = [colliders.slice(), ladders.slice()]; setCols([], []); foeClear();
  Object.assign(SOLO, { buffs: [], staT: 0, onFoe: null, loot: null, at: null, tries: run.tries | 0, back: 0, clockUsed: false, pack: null }); if (run.loot) COOL.runStart();   // loot：冷凍アイテムとペソを拾う回（子供部屋）
  SOLO.pw = powZero(); SOLO.pwRaw = powZero(); powSet({}, false);   // 強さの倍率は回ごとに入れる（build の中か回の途中）
  SOLO.root = new THREE.Group(); SOLO.root.name = 'solo'; scene.add(SOLO.root);
  if (run.build && !soloCall(() => run.build(PenGame))) { soloTeardown(); goHome('1人用の世界を作れませんでした', 'solo'); return false; }
  // 冒険（子供部屋）：持っている物だけ もっていける。回復薬と爆弾は、ショップで買った分から出す
  const sp = run.spawn || {}, it = run.loot ? SOLO.pack = SHOP.pack() : run.items || {}, wear = run.loot ? SHOP.loadout(save.eq) : { eq: {}, sw: [] };
  spawnRoster([Object.assign(offlineRoster()[0], wear.eq, { x: sp.x || 0, z: sp.z || 0, y: sp.y || 0, yaw: sp.yaw || 0, potion: it.potion || 0, bomb: it.bomb || 0 })]);
  powApply();   // build の中で入れた強さの倍率（最大HP・スタミナは満タンで始まる）
  SEE.list = []; seeAdd(SOLO.root, SEE.list); seeWarm(); cullAll(SOLO.root);
  camera.near = .16; camera.updateProjectionMatrix();   // 広い部屋なので、奥行きの細かさを上げる（遠くの重なった面がちらつかないように。終わると .1 にもどす）
  beginCam(); resStart(); gs = 'play'; timeLeft = Infinity; SOLO.t0 = clock; closeCard();
  syncGs(); soloSun(); sfx('go'); cv.focus?.();
  if (wear.sw.length && !CINE.on) toast(`「${SHOP.nameOf(wear.sw[0][0], wear.sw[0][1])}」${wear.sw.length > 1 ? 'など' : ''}は まだ もっていない（ショップで買える）`);
  return true;
}
// 終わる（why：'clear' クリア・'down' 倒された・'quit' やめた など、solo.js が決めてよい）。ホームの「ひとりで」のカードを開く
function soloEnd(why, msg) {
  if (!SOLO.run) return; SOLO.why = why || 'end';
  const r = SOLO.btn === 'solo-go' && (why === 'clear' || why === 'down') && player ? { win: why === 'clear', sec: clock - SOLO.t0, kills: player.kills, again: (SOLO.back | 0) + (SOLO.clockUsed ? 1 : 0) } : null;
  goHome(null, 'solo'); if (msg) { setMsg(msg); if (!$('#msg')) toast(msg); }   // 文字：カードに #msg があればそこ、なければまん中に少し出す
  if (r) soloResult(Object.assign(r, { loot: SOLO.loot, box: SOLO.box }));
  else if (SOLO.loot && (SOLO.loot.gained || SOLO.loot.kept.length)) setMsg(`ペソ +${SOLO.loot.keep}${SOLO.loot.kept.length ? '・' + COOL.ITEMS[SOLO.loot.kept[0]].n + ' を もちかえった' : ''}（とちゅうで やめると、ペソは半分・アイテムは1つだけ）`);
}
// 1人用の結果（スーパーUI。2026-12-24。お手本 08.jpg）：左は台の上の自分（勝利画面と同じ動き）、右に タイム・たおした数・ベスト。子供部屋をクリアしたとき・倒れたときだけ
// 星・コイン・宝箱は、しくみがまだないので出さない
// ひろったペソと冷凍アイテムの行。倒れたときは、ペソは半分・アイテムは1つだけ（js/cooler.js の runEnd）
function lootRows(r) {
  const L = r.loot; if (!L) return ''; const pic = id => `<span class="lt">${COOL.iceSvg(id)}</span>`, all = L.kept.concat(L.lost);
  return `<div class="srw"><img src="img/ui/ice/peso-100.webp" alt=""><span>ペソ</span><b>+${L.keep}</b></div>${r.win || !L.gained ? '' : `<p class="note">たおれたので 半分に…（ひろったのは ${L.gained}）</p>`}
    <div class="srw ltr"><img src="img/ui/ice/bear.webp" alt=""><span>冷凍アイテム</span><b>${all.length ? L.kept.map(pic).join('') + L.lost.map(id => `<span class="lt no">${COOL.iceSvg(id)}</span>`).join('') : '--'}</b></div>${r.win || !L.lost.length ? '' : '<p class="note">いちばん めずらしい 1つだけ もちかえった</p>'}`;
}
function soloResult(r) {
  const S = save.solo, old = S.best, fresh = r.win && (!old || r.sec < old);
  if (r.win) { S.n++; if (fresh) S.best = r.sec; writeSave(); }
  const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`, bt = (id, c, t, p) => `<button class="pbt ${c}" id="${id}">${ic(p)}${t}</button>`, tx = r.win ? 'クリア！' : 'ざんねん…';
  const row = (p, n, v, x = '') => `<div class="srw">${ic(p)}<span>${n}</span><b>${v}</b>${x}</div>`;
  $('#s-res').classList.toggle('lo', !!r.loot); $('#s-res').innerHTML = `<div class="rhd"><div class="res ${r.win ? 'win' : 'lose'}" data-t="${tx}">${tx}</div><div>${r.box ? `<p class="rchip bx" aria-label="たからばこ ${r.box[0]} / ${r.box[1]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 10c0-5 4-7 10-7s10 2 10 7v11H2z" fill="#d48d3a"/><path d="M2 11h20v10H2z" fill="#b8742c"/><path d="M2 10c0-5 4-7 10-7s10 2 10 7v11H2zM2 11h20" fill="none" stroke="#101c38" stroke-width="2"/><rect x="9" y="8" width="6" height="7" rx="1.500" fill="#ffc928" stroke="#101c38" stroke-width="1.600"/></svg>${r.box[0]} / ${r.box[1]}</p>` : '<p class="rchip">子供部屋</p>'}${r.again || r.win ? `<br><p class="rchip ${r.again ? 'low' : 'gold'}">${r.again ? `つづけた ${r.again}回` : 'ノーミス！'}</p>` : ''}</div></div>
    <div class="srows"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i>${row('<circle cx="12" cy="13.500" r="8.500"/><path d="M12 9v5l3 2M9.500 1.500h5M12 2v3"/>', 'タイム', mmss(r.sec), fresh ? '<em>NEW!</em>' : '')}${row('<path d="M4 3l13 13M20 3L7 16M3 14l7 7M21 14l-7 7"/>', 'たおした数', r.kills)}${row('<path class="f" d="M12 1.500l3.200 6.800 7.300 1-5.300 5.200 1.300 7.400L12 18.300l-6.500 3.600 1.300-7.400L1.500 9.300l7.300-1z"/>', 'ベスト', S.best ? mmss(S.best) : '--:--')}${lootRows(r)}</div>
    <div class="rbt">${bt('s-home', '', 'ホームへ', '<path class="f" d="M12 3L2.500 11.500H5V20h5v-5.500h4V20h5v-8.500h2.500z"/>')}${bt('s-st', '', 'ステージ', '<path d="M5 22V3"/><path class="f" d="M5 3h14l-4 5 4 5H5z"/>')}${bt('s-re', 'go1', 'もう一度', '<path d="M20 12a8 8 0 1 1-2.500-5.800"/><path class="f" d="M21 2v6h-6z"/>')}</div>`;
  $('#s-home').addEventListener('click', () => goHome()); $('#s-st').addEventListener('click', () => goHome(null, 'solo'));
  $('#s-re').addEventListener('click', () => { goHome(null, 'solo'); const b = $('#solo-go'); if (b) b.click(); });
  Object.assign(lob, { a: 0, p: .1, zoom: 1, idle: 0 });
  const f = player, K = cerPick(); f.stow(); f[r.win ? 'winT' : 'loseT'] = 1; f.cerA = { k: r.win ? K.w : K.l[0], t: -.2, sd: 1 };
  toastT = 0; toastEl.style.opacity = 0;   // 戦いの間の帯を、結果に残さない
  gs = 'sres'; syncGs(); Snd.jingle(r.win ? 'win' : 'lose');
}
// 片づけ：1人用の世界の形を消し、試合の舞台の当たりと光を戻す（goHome から）
function soloTeardown() {
  for (const e of [topEl, toastEl, $('#boss'), $('#notes'), placeEl]) e.style.top = e.style.transform = e.style.fontSize = e.style.width = e.style.visibility = ''; topW = 0; midKey = ''; bossEl.classList.remove('say');
  camera.near = .1; camera.updateProjectionMatrix();
  const R = SOLO.run, why = SOLO.why || 'home'; if (COOL.open) COOL.close(); if (SHOP.open) SHOP.close(); if (SOLO.pack) { SHOP.unpack(player ? player.inv : SOLO.pack); SOLO.pack = null; } SOLO.box = null; if (R.tally && COOL.run) soloCall(() => { const q = R.tally(), S = save.solo; SOLO.box = [q[0], q[1], q[0] > S.box && S.box > 0]; S.box = Math.max(S.box, q[0]); S.of = q[1]; }, true);   // 見つけた宝箱の数
  SOLO.loot = COOL.runEnd(why === 'clear'); SOLO.run = null; SOLO.onFoe = null; SOLO.buffs = []; SOLO.staT = 0; RADAR.length = 0;
  if (SOLO.quiet || SOLO.song) { SOLO.quiet = false; pickBgm(); } SOLO.song = null; SOLO.pace = 1; SOLO.pw = SOLO.pwRaw = null; if (player) player.pw = null;   // 強さの倍率は回の外では効かない（ホームでは羽を作りなおす）
  cineStop(false, true); CINE.back = null; SOLO.eye = null; cam.ek = 0; bossHide(); PenGame.notes(null); placeEl.innerHTML = '';
  if (R && R.onEnd) soloCall(() => R.onEnd(why, PenGame), true);
  seeSet(false); SEE.k = 0; SEE.list = [];
  foeClear(); moverClear();
  if (SOLO.view) { scene.remove(SOLO.view); disposeTree(SOLO.view); SOLO.view = null; }
  for (const m of movers) m.vg = null;
  if (SOLO.root) { scene.remove(SOLO.root); disposeTree(SOLO.root); SOLO.root = null; }
  if (SOLO.arena) { setCols(SOLO.arena[0], SOLO.arena[1]); SOLO.arena = null; }
  Object.assign(SOLO, { top: '', downAt: null, why: '' });
  sun.position.set(16, 30, 10); sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld();
  scene.fog.color.set(SKY);
}
// 強さの倍率（2026-12-18。クーラーボックスの効果。企画書「1人用モードとGPTの分担」・docs/solo.md「6. 強さの倍率」）
// 1人用の回の中の自分だけに効く（対戦・CPU・敵には効かない）。solo.js が G.power.set/add で「足す量」を入れる（いくつも入れると足し算）。
// 名前：[いちばん下, いちばん上, 中身]。割合は 0.1 で +10%（hp・sta は数）。範囲は Claude が決めた仮の数字（強くなりすぎてこわれないように）
const POW = {
  hp: [-50, 200, '最大HP（+数。ペンペンは 100）'],
  guard: [-.5, .6, '受けるダメージを減らす（0.1 で -10%）'],
  atk: [-.5, 2, '全部の攻撃の威力'],
  melee: [-.5, 2, '近い武器（素手・片手剣・大剣・双剣・グローブ）の威力'],
  ranged: [-.5, 2, '遠い武器（銃・スナイパー・ロケラン）の威力'],
  skill: [-.5, 2, 'スキルの威力'],
  special: [-.5, 2, '必殺技の威力'],
  knock: [-.5, 1, 'ふっとばす強さ'],
  speed: [-.5, .5, '歩く・走る速さ'],
  sta: [-50, 100, 'スタミナの最大（+数。ペンペンは 100）'],
  staRegen: [-.5, 1, 'スタミナの戻る速さ'],
  gauge: [-.5, 1, '技ゲージのたまる速さ'],
  potion: [-.5, 1, '回復薬の回復量'],
};
const POW_DMG = [.25, 3];   // 威力の倍率（1 + atk + melee か ranged + skill か special）の下と上
const PEN_HP = 100;         // ペンペンの最大HP（Fighter の hp・max と同じ）
const powZero = () => { const o = {}; for (const k in POW) o[k] = 0; return o; };
// 入れた量（raw：足し算のまま）と、効く量（pw：範囲で丸めたあと）
function powSet(o, add, box) {
  if (!o || typeof o !== 'object') { console.error('[solo.js] 強さの倍率は { atk: .2 } のような形で入れます'); return null; }
  const raw = add ? SOLO.pwRaw : powZero();
  for (const k in o) {
    if (!Object.prototype.hasOwnProperty.call(POW, k)) { console.error(`[solo.js] 強さの倍率に「${k}」はありません（使える名前：${Object.keys(POW).join('・')}）`); continue; }
    const v = o[k]; if (typeof v !== 'number' || !isFinite(v)) { console.error(`[solo.js] 強さの倍率「${k}」は数で入れます`); continue; }
    raw[k] += v;
  }
  SOLO.pwRaw = raw; SOLO.pw = {};
  const cool = COOL.power(); for (const k in POW) SOLO.pw[k] = clamp(raw[k] + (cool[k] || 0) + SOLO.buffs.reduce((a, b) => a + (b.o[k] || 0), 0), POW[k][0], POW[k][1]);   // 箱の効き目と、時間つきの強化も足す
  powApply(box); return Object.assign({}, SOLO.pw);
}
// もう一度数えなおす（箱の中身が変わった・時間つきの強化が始まった／切れた）
const powAgain = box => { if (SOLO.run && SOLO.pwRaw) powSet(Object.assign({}, SOLO.pwRaw), false, box); };
// 時間つきの強化（コインと同じ、落ちている物。js/loot.js）：o は倍率（staFree はスタミナが減らない）、sec 秒、label 画面の文字。同じ名前は、のこりを長いほうに
function powBuff(o, sec, label) {
  const b = SOLO.buffs.find(q => q.label === label); if (b) b.t = Math.max(b.t, sec); else SOLO.buffs.push({ o, t: sec, label });
  if (o.staFree) SOLO.staT = Math.max(SOLO.staT, sec); powAgain(); return true;
}
function buffTick(dt) {
  if (SOLO.staT > 0) SOLO.staT -= dt; if (!SOLO.buffs.length) return; const n = SOLO.buffs.length;
  SOLO.buffs = SOLO.buffs.filter(b => (b.t -= dt) > 0); if (SOLO.buffs.length !== n) powAgain();
}
// 自分のペンペンに当てる（回の途中で変わったら、最大HP・スタミナがふえた分は今の量にも足す。へったら最大までにする）
function powApply(box) {
  const P = player; if (!P || !SOLO.run) return;
  const s0 = P.staMax; P.pw = SOLO.pw;
  // box：クーラーボックスの出し入れ。足すのは、この回でいちばん大きかった最大をこえた分だけ（出して入れなおすたびに回復しないように）
  const mx = PEN_HP + P.pw.hp, h0 = Math.max(P.max, box && P.topHp || 0), st0 = Math.max(s0, box && P.topSta || 0); P.max = mx; P.topHp = Math.max(P.topHp || 0, h0, mx); P.topSta = Math.max(P.topSta || 0, st0, P.staMax);
  if (P.alive) P.hp = clamp(P.hp + Math.max(0, mx - h0), 0, mx);
  P.sta = clamp(P.sta + Math.max(0, P.staMax - st0), 0, P.staMax);
}
// 攻撃の種類（弾・罠・爆弾は出した時に決めて持っておく）。s：1 スキル・2 必殺技、r：遠い武器、i：アイテム（爆弾。全部の攻撃の威力だけ効く）
const powTag = (f, item) => f && f.pw ? { s: f.state === 'skill' ? 1 : f.state === 'special' ? 2 : 0, r: !!WT[f.wt].ranged, i: !!item } : null;
function powMul(f, t) {
  const P = f.pw; t = t || powTag(f);
  const m = 1 + P.atk + (t.i ? 0 : t.r ? P.ranged : P.melee) + (t.s === 1 ? P.skill : t.s === 2 ? P.special : 0);
  return clamp(m, POW_DMG[0], POW_DMG[1]);
}
// 大きいマップでも影が出るように、日の光（影をつくる広さ ±30m）を自分について動かす
function soloSun() {
  if (!player) return; const p = player.pos;
  sun.position.set(p.x + 16, p.y + 30, p.z + 10); sun.target.position.set(p.x, p.y, p.z); sun.target.updateMatrixWorld();
}
function soloTick(dt) {
  const R = SOLO.run; if (!R || gs !== 'play') return;
  soloSun(); if (!CINE.on) buffTick(dt);
  if (!player.alive && SOLO.downAt === null) { SOLO.downAt = clock; if (R.onDown) soloCall(() => R.onDown(PenGame)); }
  if (!player.alive && R.won && clock - SOLO.downAt > .8 && R.won()) soloRise('win');   // 大ボスと相打ち：勝ち。何も へらさずに起きる
  if (!player.alive && !R.onDown && SOLO.at && !CINE.on && clock - SOLO.downAt > 1.5) {   // 中間地点のある回：起き方をえらぶ（この間は時計も止まる）
    const o = { used: SOLO.clockUsed, clock: !!COOL.run && !SOLO.clockUsed && SHOP.item.clock > 0, tries: SOLO.tries, lose: soloLose(), at: SOLO.at.name, loot: !!COOL.run };
    if (o.clock || o.tries > 0) { SHOP.down(Object.assign(o, { pick: soloRise })); return; }
  }
  if (!player.alive && !R.onDown && clock - SOLO.downAt > 2.5) { soloEnd('down', 'たおれてしまった…'); return; }   // onDown がなければ、少ししてホームへ
  if (R.update && !soloCall(() => R.update(dt, PenGame))) R.update = null;   // エラーが出たら、その回はもう呼ばない
}
// 倒れたとき（2026-12-31 作者：中間地点＋生き返るアイテム）。clock：その場で体力はんぶん（1回の冒険で1つ）・point：記録した所から（ペソを3割落とす）・end：おわる
const DOWN = { lose: .3, half: .5, safe: 2.6 };
const soloLose = () => COOL.run ? Math.floor(Math.max(0, save.peso - COOL.run.peso) * DOWN.lose) : 0;   // 落とすのは、この冒険でひろった分から（貯金はへらない）
function soloRise(how) {
  const R = SOLO.run; if (!R || !player || player.alive) return; if (how === 'end') { soloEnd('down', 'たおれてしまった…'); return; }
  const a = SOLO.at, here = how !== 'point'; pressed.clear();   // えらぶ画面で押したキーを、起きたあとに出さない
  if (how === 'win') {} else if (here) { SHOP.item.clock--; SOLO.clockUsed = true; writeSave(); } else { SOLO.tries--; SOLO.back++; save.peso -= soloLose(); if (R.back) soloCall(() => R.back(PenGame)); if (CINE.on) cineStop(false, true); }
  if (here) { player.home.copy(player.pos); player.homeYaw = player.yaw; } else { player.home.set(a.x, a.y, a.z); player.homeYaw = a.yaw; }
  setLock(null); player.revive(); player.spawnT = DOWN.safe; if (here) player.hp = Math.ceil(player.max * DOWN.half); SOLO.downAt = null;
  fxBill(IMP.star, player.pos.clone().add(V3(0, 1, 0)), 0xfff2b0, .5, 1.2, false); sparks(player.pos.clone().add(V3(0, .9, 0)), 0xffe27a, 26, 6);
  if (here) for (const e of foes) if (e.alive && !e.armor && Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 4.5 && Math.abs(e.pos.y - player.pos.y) < 2.5) { const d = e.pos.clone().sub(player.pos).setY(0); if (d.lengthSq() < .01) d.set(0, 0, 1); e.kb && e.kb.copy(d.normalize().multiplyScalar(11)); }   // 囲まれて起きても、すぐやられないように押しのける
  toast(how === 'win' ? 'あいうち！ でも かちは かち！' : here ? 'ジリリリ！ 目が さめた！' : `「${a.name}」から もういちど！`);
}
// 当たりを目で見る（作るときの確かめ用）：箱は青・坂は緑（滑る坂は橙）・よじ登れる縁は黄・跳ね台は桃・はしごは紫
function colShape(c) {
  const P = [], top = [c.ta, c.tb], bot = [c.ba, c.bb];
  for (const yi of [0, 1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const lx = a * c.hw, lz = b * c.hd, y = (yi ? top : bot)[b < 0 ? 0 : 1];
    P.push(c.cx + lx * c.c + lz * c.s, y, c.cz - lx * c.s + lz * c.c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
  return g;
}
// ---------- 乗って動く床（2026-12-19。1人用の列車・おもちゃ箱リフト。docs/solo.md「4. 地形の当たり」の「乗って動く床」） ----------
// 床の形（parts）は今の箱・坂と同じ書き方で、床の中心（x, y, z）と向き（yaw）からの位置で書く。solo.js が毎コマ set で置き場所を決めると、
// 本体は ①上に乗っている者（ペンペン・敵）を床と同じだけ運ぶ（平行に動く分と回る分。向きも回す）②形と当たりを動かす ③横からぶつかった者を押し出す。
// 跳んだ・落ちたときは床の速さを空中で引きつぐ（cv）。数字は Claude が決めた：
// stale 床に運ばれなくなってから受けついだ速さを消すまでの秒・vmax 受けつぐ速さの上限・on 乗っているとみなす足もとと床の上の面の差・edge 床の四角の外へのゆとり
const MOVER = { stale: .06, vmax: 25, on: .08, edge: .15 };
const movers = [];
function moverPart(o) {
  if (!o || typeof o !== 'object') throw new Error('mover：parts の形は { shape, x, z, w, d, h … } です');
  const k = o.shape === 'ramp' || o.h1 != null ? 1 : 0, n = v => typeof v === 'number' && isFinite(v) ? v : 0;
  if (!(o.w > 0) || !(o.d > 0) || !numOk(o.h)) throw new Error('mover：parts には w・d（0 より大きい）と h がいります');
  return { k, o: Object.assign({}, o, { x: n(o.x), z: n(o.z), yaw: n(o.yaw), y0: n(o.y0), h: o.h, h1: k ? (numOk(o.h1) ? o.h1 : o.h) : undefined }) };
}
// 当たりの記録 c を、同じ記録のまま（ペンペンの gc が指している）新しい所へ置きなおす
function colPlace(c, o, k) {
  for (let i = Math.floor(c.x0 / COL_CELL); i <= Math.floor(c.x1 / COL_CELL); i++) for (let j = Math.floor(c.z0 / COL_CELL); j <= Math.floor(c.z1 / COL_CELL); j++) {
    const a = colGrid.get(cellKey(i, j)), n = a ? a.indexOf(c) : -1; if (n >= 0) a.splice(n, 1);
  }
  const q = c.q; Object.assign(c, makeCol(o, k)); c.q = q; colGridAdd(c);
}
// 足もと（x, y, z）がこの当たりの上の面に乗っているか
function onTop(c, x, y, z) {
  toLocal(c, x, z); if (Math.abs(LX) > c.hw + MOVER.edge || Math.abs(LZ) > c.hd + MOVER.edge) return false;
  return Math.abs(topAt(c, clamp(LZ, -c.hd, c.hd)) - y) < MOVER.on;
}
class Mover {
  constructor(o) {
    const parts = Array.isArray(o.parts) ? o.parts : [Object.assign({}, o, { x: 0, z: 0, yaw: 0, y0: 0 })];   // parts がなければ o そのものを1つの形にする
    if (!parts.length) throw new Error('mover：parts が空です');
    this.parts = parts.map(moverPart);
    this.x = numOk(o.x) ? o.x : 0; this.y = numOk(o.y) ? o.y : 0; this.z = numOk(o.z) ? o.z : 0; this.yaw = numOk(o.yaw) ? o.yaw : 0;
    this.t = clock; this.riders = []; this.mesh = o.mesh || null; this.vg = null;
    this.cols = this.parts.map(P => { const c = makeCol(this.world(P), P.k); c.mv = this; colliders.push(c); colGridAdd(c); return c; });
    if (this.mesh && !this.mesh.parent && SOLO.root) SOLO.root.add(this.mesh);
    this.sync();
  }
  // 床の中の位置（部品 P）→ 世界の当たりの o
  world(P) {
    const o = P.o, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return Object.assign({}, o, { x: this.x + o.x * c + o.z * s, z: this.z - o.x * s + o.z * c, yaw: this.yaw + o.yaw, h: o.h + this.y, h1: o.h1 == null ? undefined : o.h1 + this.y, y0: o.y0 + this.y });
  }
  sync() {
    if (this.mesh) { this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.yaw; }
    if (this.vg) { this.vg.position.set(this.x, this.y, this.z); this.vg.rotation.y = this.yaw; }
  }
  // 乗っている者：足もとが床の上の面にあって、上へ跳んでいない（ペンペンは立っている当たりがこの床でもよい）
  ride(b, gc) {
    if (gc && gc.mv === this) return true;
    if (b.vy > .01) return false;
    for (const c of this.cols) if (onTop(c, b.pos.x, b.pos.y, b.pos.z)) return true;
    return false;
  }
  set(x, y, z, yaw, warp) {
    if (![x, y, z].every(numOk)) return this;
    if (!numOk(yaw)) yaw = this.yaw;
    const x0 = this.x, y0 = this.y, z0 = this.z, da = yaw - this.yaw, dt = clock - this.t;
    // ① 乗っている者を集める（動かす前の床で調べる）
    const R = this.riders; R.length = 0;
    const live = SOLO.run || this.live;   // live：対戦の舞台の動く床（1人用のほか）
    if (!warp && live) {
      for (const f of fighters) if (f.owned && !f.clb && !f.lad && !f.hng && !(f.heldT > 0) && (f.ground || f.vy <= 0) && this.ride(f, f.ground ? f.gc : null)) R.push(f);
      for (const e of foes) if (e.g && !e.fly && !(e.heldT > 0) && this.ride(e, null)) R.push(e);
    }
    // よじ登っている途中で、登る先がこの床の上（動いている列車に登る）：始めと登る先も床といっしょに動かす
    const CL = [];
    if (!warp && live) for (const f of fighters) if (f.clb && !f.clb.rev && this.cols.some(c => onTop(c, f.clb.x1, f.clb.y1, f.clb.z1))) CL.push(f);
    // ② 床を動かす
    this.x = x; this.y = y; this.z = z; this.yaw = yaw;
    this.parts.forEach((P, i) => colPlace(this.cols[i], this.world(P), P.k));
    this.sync();
    // ③ 運ぶ：床の中の同じ所へ（回る分も）。速さを残す（跳んだら引きつぐ）
    const c = Math.cos(da), s = Math.sin(da);
    for (const b of R) {
      const dx = b.pos.x - x0, dz = b.pos.z - z0, nx = x + dx * c + dz * s, nz = z - dx * s + dz * c, ny = b.pos.y + (y - y0);
      if (dt > 1e-4) { b.cv.set((nx - b.pos.x) / dt, 0, (nz - b.pos.z) / dt); if (b.cv.length() > MOVER.vmax) b.cv.setLength(MOVER.vmax); }
      b.cvT = clock;
      b.pos.set(nx, ny, nz); b.yaw += da;
      b.vy = Math.min(b.vy, 0);
      if (b.sync) b.sync();
    }
    for (const f of CL) {
      const C = f.clb, mv = (px, pz) => { const dx = px - x0, dz = pz - z0; return [x + dx * c + dz * s, z - dx * s + dz * c]; };
      [C.x0, C.z0] = mv(C.x0, C.z0); [C.x1, C.z1] = mv(C.x1, C.z1); C.y0 += y - y0; C.y1 += y - y0;
      const q = mv(f.pos.x, f.pos.z); f.pos.set(q[0], f.pos.y + y - y0, q[1]); f.yaw += da; C.fy += da;
      if (dt > 1e-4) f.cv.set(0, 0, 0); f.cvT = clock; f.sync();
    }
    // ④ 横からぶつかった者を押し出す（乗っている者は動かさない）
    if (!warp && live) {
      let x0b = Infinity, z0b = Infinity, x1b = -Infinity, z1b = -Infinity;
      for (const k of this.cols) { x0b = Math.min(x0b, k.x0); z0b = Math.min(z0b, k.z0); x1b = Math.max(x1b, k.x1); z1b = Math.max(z1b, k.z1); }
      const near = (p, r) => p.x > x0b - r && p.x < x1b + r && p.z > z0b - r && p.z < z1b + r;
      for (const f of fighters) if (f.owned && !R.includes(f) && !CL.includes(f) && !f.clb && !f.lad && !f.hng && near(f.pos, .5)) { pushOut(f.pos, .5, f.pos.y); f.sync(); }
      for (const e of foes) if (e.g && !R.includes(e) && !(e.heldT > 0) && near(e.pos, e.r)) { pushOut(e.pos, e.r, e.pos.y, e.h); e.sync(); }
    }
    if (dt > 1e-4) this.t = clock;
    return this;
  }
  remove() {
    for (const c of this.cols) removeCol(c);
    this.cols.length = 0; this.riders.length = 0;
    const i = movers.indexOf(this); if (i >= 0) movers.splice(i, 1);
    if (this.mesh && this.mesh.parent) this.mesh.parent.remove(this.mesh);
    if (this.vg && this.vg.parent) this.vg.parent.remove(this.vg);
  }
}
function moverAdd(o) {
  const m = new Mover(o && typeof o === 'object' ? o : {}); movers.push(m);
  if (SOLO.view) colView(true);   // 当たりを見せている間に足したら、見せなおす
  // solo.js に渡す形（中身は書きかえさせない）
  return { set: (x, y, z, yaw, warp) => { m.set(x, y, z, yaw, warp); }, remove: () => m.remove(),
    get x() { return m.x; }, get y() { return m.y; }, get z() { return m.z; }, get yaw() { return m.yaw; },
    get riders() { return m.riders.slice(); }, get cols() { return m.cols.slice(); }, get mesh() { return m.mesh; },
    has: b => !!b && m.ride(b, b.ground ? b.gc : null) };
}
function moverClear() { for (const m of movers.slice()) m.remove(); movers.length = 0; }

// ---------- 道（なめらかな曲線）：列車の線路・滑り台の道 ----------
// pts：[[x, y, z], …]（{x, y, z} でもよい）。loop：輪にする。点と点の間をなめらかにつなぐ（Catmull-Rom）
// 返す物：len 長さ・at(距離) → { x, y, z, yaw（進む向き）, dy（1m あたりの高さの変化） }。輪なら距離はぐるぐる回る
function pathMake(pts, opt) {
  const loop = !!(opt && opt.loop);
  const P = (Array.isArray(pts) ? pts : []).map(p => Array.isArray(p) ? { x: p[0], y: p[1], z: p[2] } : p).filter(vOk).map(p => V3(p.x, p.y, p.z));
  if (P.length < 2) throw new Error('path：点が2つ以上いります');
  const n = P.length, get = i => loop ? P[((i % n) + n) % n] : P[clamp(i, 0, n - 1)], spans = loop ? n : n - 1, SUB = 12;
  const S = [];
  for (let i = 0; i < spans; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    for (let k = 0; k < SUB; k++) {
      const t = k / SUB, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      S.push(V3(f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y), f(p0.z, p1.z, p2.z, p3.z)));
    }
  }
  S.push(loop ? S[0].clone() : P[n - 1].clone());
  const L = [0]; for (let i = 1; i < S.length; i++) L.push(L[i - 1] + Math.hypot(S[i].x - S[i - 1].x, S[i].z - S[i - 1].z, S[i].y - S[i - 1].y));
  const len = L[L.length - 1];
  return {
    len, loop,
    at(d) {
      d = numOk(d) ? d : 0; d = loop ? ((d % len) + len) % len : clamp(d, 0, len);
      let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= d) lo = m; else hi = m; }
      const a = S[lo], b = S[hi], k = L[hi] > L[lo] ? (d - L[lo]) / (L[hi] - L[lo]) : 0, h = Math.hypot(b.x - a.x, b.z - a.z);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z), dy: h > 1e-6 ? (b.y - a.y) / h : 0 };
    },
  };
}
// らせんの点（上から下へ）：中心 x, z・半径 r・高さ y1（上）→ y0（下）・turns 回る数・a0 始めの角（0 で中心の +z の所。ラジアン）・cw 上から見て時計回り
function spiralPts(o) {
  o = o && typeof o === 'object' ? o : {};
  const r = o.r > 0 ? o.r : 3, turns = o.turns > 0 ? o.turns : 2, y1 = numOk(o.y1) ? o.y1 : 6, y0 = numOk(o.y0) ? o.y0 : 0, a0 = numOk(o.a0) ? o.a0 : 0, dir = o.cw === false ? -1 : 1;
  const n = Math.max(8, Math.round(turns * 16)), out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + dir * t * turns * 2 * Math.PI; out.push([(o.x || 0) + Math.sin(a) * r, y1 + (y0 - y1) * t, (o.z || 0) + Math.cos(a) * r]); }
  return out;
}
// ---------- 道にそった滑り台（2026-12-19。らせんスライダー） ----------
// 道を短い「滑る坂」（slide）の板に分け、両がわに ふちの壁をつける。曲がる所は板を少しのばして、外がわのすき間をふさぐ。
// 滑る向きは板ごと（短いので、なめらかに曲がる）。数字は Claude が決めた：seg 板の長さの目安・ww ふちの壁の厚み・pad 板のつなぎ目の重ね
const SLIDER = { seg: .7, ww: .25, pad: .05 };
function sliderMake(o) {
  o = o && typeof o === 'object' ? o : {};
  const path = pathMake(o.pts, {}), w = o.w > 0 ? o.w : 2.2, wall = numOk(o.wall) ? Math.max(0, o.wall) : .8, thick = o.thick > 0 ? o.thick : .3, hw = w / 2, WW = SLIDER.ww;
  const n = Math.max(1, Math.round(path.len / (o.seg > 0 ? o.seg : SLIDER.seg))), Q = [], gaps = (Array.isArray(o.gaps) ? o.gaps : []).map(k => k.map(d => Math.round(d / path.len * n) * path.len / n));
  for (let i = 0; i <= n; i++) Q.push(path.at(path.len * i / n));
  // 点ごとの「右」（板の進む向きの右。曲がる所は前後の向きの間）とその広げ方
  const segYaw = i => Math.atan2(Q[i + 1].x - Q[i].x, Q[i + 1].z - Q[i].z);
  const turnAt = i => i <= 0 || i >= n ? 0 : angDiff(segYaw(i - 1), segYaw(i));
  const cols = [], S = { path, w, wall, thick, cols, guide: !!o.guide, gaps, onFly: typeof o.onFly === 'function' ? o.onFly : null }, hole = i => gaps.some(k => path.len * (i + .5) / n > k[0] && path.len * (i + .5) / n < k[1]); S.hole = hole;
  const plank = (A, B, ta, tb, ww, th, lat, slide) => {   // A→B の板（lat：道の中心からよこへずらす量。右が +）
    const yA = segYaw(A), L0 = Math.hypot(Q[B].x - Q[A].x, Q[B].z - Q[A].z); if (L0 < 1e-4) return;
    // よこへずらした所の長さ：曲がる所では外がわほど長い。のばす量 = (|lat| + ww/2) × tan(曲がる角/2)
    const eA = (Math.abs(lat) + ww / 2) * Math.tan(Math.abs(turnAt(A)) / 2) + SLIDER.pad, eB = (Math.abs(lat) + ww / 2) * Math.tan(Math.abs(turnAt(B)) / 2) + SLIDER.pad;
    const k = (tb - ta) / L0, c = Math.cos(yA), s = Math.sin(yA), mx = (Q[A].x + Q[B].x) / 2, mz = (Q[A].z + Q[B].z) / 2, sh = (eB - eA) / 2;
    // 右（+x がよこ。toLocal の lx）＝ 世界で (c, -s)
    const x = mx + c * lat + s * sh, z = mz - s * lat + c * sh;
    const r = { x, z, w: ww, d: L0 + eA + eB, yaw: yA, h: ta - k * eA, h1: tb + k * eB, thick: th, slide };
    const cc = makeCol(r, 1); cc.sl = S; cc.sd0 = path.len * A / n + L0 / 2 + sh; if (o.add !== false) { colliders.push(cc); colGridAdd(cc); } cols.push(cc);
  };
  for (let i = 0; i < n; i++) {
    if (hole(i)) continue;   // 切れ目（guide の滑り台だけ。飛びこえる）
    plank(i, i + 1, Q[i].y, Q[i + 1].y, w, thick, 0, true);
    if (wall > 0) for (const sd of [-1, 1]) plank(i, i + 1, Q[i].y + wall, Q[i + 1].y + wall, WW, wall + thick, sd * (hw + WW / 2), false);
  }
  S.pts = Q.map(q => [q.x, q.y, q.z]);
  return {
    get len() { return path.len; }, get pts() { return S.pts.map(p => p.slice()); }, get cols() { return cols.slice(); }, get gaps() { return gaps.map(k => k.slice()); }, hole, at: d => path.at(d),
    remove() { for (const c of cols) removeCol(c); cols.length = 0; },
    mesh: mat => sliderMesh(S, Q, mat),
  };
}
// 滑り台の見た目：道にそった半分の筒（底の板と両がわの壁。断面は角ばった U 字）。mat を省くとオレンジのプラスチック
function sliderMesh(S, Q, mat) {
  const hw = S.w / 2, W = S.wall, T = S.thick, WW = SLIDER.ww, n = Q.length - 1;
  // 断面（u：右へ・v：上へ）。輪になった点の列。辺ごとに点を分けて、角をくっきりさせる
  const F = W > 0 ? [[-hw - WW, W], [-hw - WW, -T], [hw + WW, -T], [hw + WW, W], [hw, W], [hw, 0], [-hw, 0], [-hw, W]] : [[-hw, 0], [-hw, -T], [hw, -T], [hw, 0]];
  const pos = [], idx = [];
  const frame = i => {   // 点 i の右向き（曲がる所は前後の間）と、角での広げ方
    const a = i < n ? Math.atan2(Q[i + 1].x - Q[i].x, Q[i + 1].z - Q[i].z) : Math.atan2(Q[i].x - Q[i - 1].x, Q[i].z - Q[i - 1].z);
    const b = i > 0 ? Math.atan2(Q[i].x - Q[i - 1].x, Q[i].z - Q[i - 1].z) : a, m = b + angDiff(b, a) / 2, k = 1 / Math.max(.3, Math.cos(angDiff(b, a) / 2));
    return [Math.cos(m) * k, -Math.sin(m) * k];
  };
  const R = Q.map((q, i) => frame(i));
  for (let e = 0; e < F.length; e++) {
    const f0 = F[e], f1 = F[(e + 1) % F.length], base = pos.length / 3;
    for (let i = 0; i <= n; i++) for (const f of [f0, f1]) pos.push(Q[i].x + R[i][0] * f[0], Q[i].y + f[1], Q[i].z + R[i][1] * f[0]);
    for (let i = 0; i < n; i++) { if (S.hole(i)) continue; const a = base + i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = mat || M(0xf29a2e); m.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true;
  if (SOLO.root) SOLO.root.add(mesh);
  return mesh;
}
function colView(on) {
  if (SOLO.view) { scene.remove(SOLO.view); disposeTree(SOLO.view); SOLO.view = null; }
  if (!on) return;
  const G = SOLO.view = new THREE.Group(); G.name = 'colview'; scene.add(G);
  const one = (c, P) => {
    const col = c.mvv ? 0x2fd8e8 : c.k === 2 ? 0xb04cff : c.bounce ? 0xff5fae : c.ledge ? 0xffd21a : c.k === 1 ? (c.slide ? 0xff8a1a : 0x2fbf4f) : 0x2f7dff, geo = colShape(c);
    P.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .28, depthWrite: false })));
    P.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: col })));
  };
  for (const c of colliders.concat(ladders)) if (!c.mv) one(c, G);
  // 乗って動く床：床の中の形で作って、床といっしょに動かす（水色）
  for (const m of movers) { const g = m.vg = new THREE.Group(); G.add(g); for (const P of m.parts) { const c = makeCol(P.o, P.k); c.mvv = true; one(c, g); } m.sync(); }
}
// ---------- 1人用のムービー（2026-12-19。ボス戦の紹介ムービーの窓口。企画書「1人用モードとGPTの分担」の「ボス戦の流れ」・docs/solo.md「6.5 ムービー」） ----------
// ムービーの間：カメラは solo.js が決めたカット（shot）どおりに動く・自分のペンペンは操作できない（入力は全部 0。ロックも外す）・無敵・
// HUD とボタンと札を隠して上下に黒い帯。敵と solo.js の update はそのまま動く（ボスの登場の動きは solo.js が作る）。
// 終わるとカメラは CINE_BACK 秒でペンペンのうしろへなめらかにもどる。回が終わる・倒れる・試合の画面でなくなると、ひとりでに終わる
const CINE_BACK = .6, CINE_T = [.05, 30];   // もどる秒・1カットの秒の範囲
const CINE = { on: false, o: null, q: [], cur: null, t: 0, ttl: 0, back: null, p: V3(), l: V3(), fov: 55 };
const cineT = $('#cine-t'), cineSkip = $('#cine-skip');
cineSkip.addEventListener('click', () => { if (CINE.on) cineStop(true); });
const vOk = v => !!v && typeof v === 'object' && [v.x, v.y, v.z].every(n => typeof n === 'number' && isFinite(n));
const numOk = n => typeof n === 'number' && isFinite(n);
// ボタンの長押しの途中のままにしない（ムービーの前に押していた攻撃が、終わったとたんに「ため」にならないように）
function resetHold() { for (const k in HOLD) HOLD[k] = k === 'sp' ? false : -1; runOff(); joyOff(); }
// o：{ skip: false でスキップのボタンを出さない, auto: false でカットが終わっても続ける（end で終わる）, face: {x, z} 終わったらそちらを向く, onEnd(skipped, G) }
function cineStart(o) {
  if (!SOLO.run || gs !== 'play' || !player || !player.alive) { console.error('[solo.js] ムービーは1人用の回の試合中だけ始められます'); return false; }
  o = o && typeof o === 'object' ? o : {};
  if (CINE.on) cineStop(false, true);
  Object.assign(CINE, { on: true, o, q: [], cur: null, t: 0, ttl: 0, back: null, fov: camera.fov });
  CINE.p.copy(camera.position); camera.getWorldDirection(CINE.l); CINE.l.multiplyScalar(10).add(camera.position);   // カットを足すまでは今のカメラのまま
  setLock(null); resetHold();
  document.body.setAttribute('data-cine', ''); cineSkip.hidden = o.skip === false; cineT.classList.remove('on');
  return true;
}
// カメラの1カット：{ from, to カメラの位置（to がなければ動かない）, look, lookTo 見る点, t 秒, fov, fovTo 画角, ease: false で一定の速さ }。
// 続けて呼ぶと順に流れる。from・look・fov を省くと、前のカットの終わり（なければ今のカメラ）から
function cineShot(o) {
  if (!CINE.on) { console.error('[solo.js] ムービーを始めて（G.cine.start）からカットを足します'); return false; }
  o = o && typeof o === 'object' ? o : {};
  const L = CINE.q.length ? CINE.q[CINE.q.length - 1] : CINE.cur;
  const from = vOk(o.from) ? V3(o.from.x, o.from.y, o.from.z) : L ? L.to.clone() : CINE.p.clone();
  const look = vOk(o.look) ? V3(o.look.x, o.look.y, o.look.z) : L ? L.lookTo.clone() : CINE.l.clone();
  const fov = numOk(o.fov) ? clamp(o.fov, 20, 90) : L ? L.fovTo : CINE.fov;
  CINE.q.push({ from, look, fov, to: vOk(o.to) ? V3(o.to.x, o.to.y, o.to.z) : from.clone(), lookTo: vOk(o.lookTo) ? V3(o.lookTo.x, o.lookTo.y, o.lookTo.z) : look.clone(),
    fovTo: numOk(o.fovTo) ? clamp(o.fovTo, 20, 90) : fov, t: numOk(o.t) ? clamp(o.t, CINE_T[0], CINE_T[1]) : 2, ease: o.ease !== false });
  return true;
}
// 名前を大きく出す（ボスの名前など）。sub は上の小さい文字。t 秒で消える
function cineTitle(name, sub, t) {
  if (!CINE.on) { console.error('[solo.js] 名前はムービーの間だけ出せます'); return false; }
  cineT.querySelector('b').textContent = String(name == null ? '' : name); cineT.querySelector('small').textContent = String(sub == null ? '' : sub);
  // 長い名前は、画面とスキップのボタンに重ならない大きさまで縮める（小さい画面）
  const q = cineT.querySelector('b'); q.style.fontSize = ''; const full = q.offsetWidth, W = cineT.offsetWidth, room = Math.min(W - 28, cineSkip.hidden || !cineSkip.offsetWidth ? W : W - 2 * (cineSkip.offsetWidth + 30)); if (full > room) q.style.fontSize = Math.max(18, Math.floor(40 * room / full)) + 'px';
  CINE.ttl = numOk(t) ? clamp(t, .3, 10) : 2.5; cineT.style.animationDuration = CINE.ttl + 's';
  cineT.classList.remove('on'); void cineT.offsetWidth; cineT.classList.add('on');   // もう一度出すときも始めから
  return true;
}
// 終わる。skipped：スキップのボタンで終わったか。quiet：回の片づけ（カメラをもどさない・onEnd を呼ばない）
function cineStop(skipped, quiet) {
  if (!CINE.on) return false;
  const o = CINE.o || {}; Object.assign(CINE, { on: false, q: [], cur: null, ttl: 0, back: null });
  document.body.removeAttribute('data-cine'); cineT.classList.remove('on'); resetHold();
  if (quiet || !player) return true;
  const f = o.face, P = player;
  if (f && numOk(f.x) && numOk(f.z)) {
    const a = Math.atan2(f.x - P.pos.x, f.z - P.pos.z); cam.yaw = a;
    if (P.alive && P.state === 'idle' && !P.crawl && !P.clb && !P.lad && !P.hng && !P.sld) P.yaw = a;   // 地形の動きの途中は向きを変えない
  }
  cam.look.copy(P.pos).add(V3(0, 1.5, 0));
  CINE.back = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov, t: 0 };
  if (typeof o.onEnd === 'function') soloCall(() => o.onEnd(!!skipped, PenGame));
  return true;
}
function cineTick(dt) {
  if (!CINE.on) return;
  if (!SOLO.run || gs !== 'play' || !player || !player.alive) { cineStop(false); return; }
  if (CINE.ttl > 0 && (CINE.ttl -= dt) <= 0) cineT.classList.remove('on');
  if (!CINE.cur && CINE.q.length) { CINE.cur = CINE.q.shift(); CINE.t = 0; }
  const s = CINE.cur;
  if (s) {
    CINE.t += dt; const k0 = clamp(CINE.t / s.t, 0, 1), k = s.ease ? ease(k0) : k0;
    CINE.p.lerpVectors(s.from, s.to, k); CINE.l.lerpVectors(s.look, s.lookTo, k); CINE.fov = s.fov + (s.fovTo - s.fov) * k;
    if (k0 >= 1) CINE.cur = null;
  } else if (CINE.o.auto !== false && CINE.ttl <= 0) cineStop(false);   // カットも名前も終わったら、ひとりでに終わる
}
// ムービーの間のカメラ（updateCamera から）
function cineCamera(dt) {
  if (!CINE.on) return false;
  setFov(CINE.fov); setFog(SOLO.fog[0], SOLO.fog[1]);
  camera.position.copy(CINE.p);
  if (shakeT > 0) { shakeT -= dt; if (!reduce && save.opt.shk) { camera.position.x += rnd(-1, 1) * shakeT * .7; camera.position.y += rnd(-1, 1) * shakeT * .7; } }
  camera.lookAt(CINE.l);
  return true;
}
// 終わったあと、ムービーの最後のカメラから、ふつうのカメラへなめらかにもどす（updateCamera の最後から）
function cineBack(dt) {
  const B = CINE.back; if (!B) return;
  B.t += dt; const k = ease(clamp(B.t / CINE_BACK, 0, 1));
  camera.position.lerpVectors(B.p, camera.position.clone(), k); camera.quaternion.copy(B.q.clone().slerp(camera.quaternion, k));
  setFov(B.fov + (CAM.fov - B.fov) * k);
  if (k >= 1) CINE.back = null;
}
// ---------- 1人用のボスの体力の棒（2026-12-19。企画書「1人用モードとGPTの分担」の「ボス戦の流れ」・docs/solo.md「6.6 ボスの体力の棒」） ----------
// 大ボスの体力は頭の上に出さず、画面の上のまん中に名前と一緒に出す（作者）。出している間、そのボスの頭の上の札は出さない。
// 減った分は白く残って、少しおくれて減る（どれだけ減ったか分かるように）。倒れると 0 のまま少し見せて消える。ムービーの間は隠れる
// BOSS_BAR：Claude が決めた数字（仮）。hold 白い残りが減り始めるまでの秒・rate 白い残りが1秒に減る割合・fade 倒れてから消えるまでの秒
const BOSS_BAR = { hold: .55, rate: .5, fade: 1.6 };
const BOSS = { e: null, k: 1, trail: 1, hold: 0, deadT: 0, out: 0 };
const bossEl = $('#boss'), bossSay = bossEl.querySelector('.bs'), bossFill = bossEl.querySelector('.bf'), bossTrail = bossEl.querySelector('.bt');
// e：G.enemy.add で出した敵。o：{ name 名前（なければ e.name）, sub 名前の横の小さい金色の文字, marks: [.5] 棒に入れる区切りの線（体力の割合。形が変わる所など） }
function bossShow(e, o) {
  if (!SOLO.run) { console.error('[solo.js] ボスの体力の棒は1人用の回の中だけ出せます'); return false; }
  if (!e || !e.foe || foes.indexOf(e) < 0 || !e.alive) { console.error('[solo.js] ボスの体力の棒には、G.enemy.add で出した生きている敵を渡します'); return false; }
  o = o && typeof o === 'object' ? o : {};
  const k = clamp(e.hp / e.max, 0, 1);
  Object.assign(BOSS, { e, k, trail: k, hold: 0, deadT: 0, out: 0 });
  bossEl.querySelector('b').textContent = String(o.name != null ? o.name : e.name);
  bossEl.querySelector('small').textContent = o.sub != null ? String(o.sub) : '';
  const bb = bossEl.querySelector('.bb'); for (const m of bb.querySelectorAll('.bm')) m.remove();
  for (const v of Array.isArray(o.marks) ? o.marks.slice(0, 8) : []) {
    if (!numOk(v) || v <= 0 || v >= 1) continue;
    const m = document.createElement('span'); m.className = 'bm'; m.style.left = (v * 100) + '%'; bb.appendChild(m);
  }
  if (e.tag) e.tag.style.display = 'none';
  SOLO.song = o.bgm || 'battle'; SOLO.pace = 1; pickBgm();
  bossEl.classList.remove('out', 'hit', 'time', 'warn', 'open'); bossDraw();
  document.body.removeAttribute('data-boss'); void bossEl.offsetWidth; document.body.setAttribute('data-boss', '');   // もう一度出すときも始めから
  return true;
}
function bossHide() {
  if (!BOSS.e) return false;
  BOSS.e = null; document.body.removeAttribute('data-boss'); bossEl.classList.remove('out', 'hit', 'open'); if (SOLO.song) { SOLO.song = null; SOLO.pace = 1; pickBgm(); }
  return true;
}
// ゲージ（v12。2026-12-28。ドールハウスの「ぜんまい」＝残り時間）：ボスの棒と同じ場所と形で、金色。1つだけ出せる（ボスの棒とは入れかわる）
// o：{ name 名前, get() 0〜1 の量, text() 名前の横の小さい文字, warn この割合より少なくなると赤く点めつ }
const placeEl = $('#place'), noteEl = $('#notes'), NOTE = ['<circle r="7"/>', '<path d="M0-8 8 6H-8z"/>', '<rect x="-6.4" y="-6.4" width="12.8" height="12.8"/>', '<path d="M0-9 2.6-3 9-2.6 4 1.6 5.6 8 0 4.4-5.6 8-4 1.6-9-2.6-2.6-3z"/>']; let noteKey = '';   // 順番のしるし（PenGame.notes）
function meterShow(o) {
  if (!SOLO.run) { console.error('[solo.js] ゲージは1人用の回の中だけ出せます'); return false; }
  if (!o || typeof o.get !== 'function') { console.error('[solo.js] ゲージには get（0〜1 を返す関数）がいります'); return false; }
  Object.assign(BOSS, { e: { alive: true, max: 1, hp: 1, meter: o }, k: 1, trail: 1, hold: 0, deadT: 0, out: 0 });
  bossEl.querySelector('b').textContent = String(o.name || ''); bossEl.querySelector('small').textContent = '';
  for (const m of bossEl.querySelectorAll('.bm')) m.remove();
  bossEl.classList.remove('out', 'hit', 'warn', 'open'); bossEl.classList.add('time'); meterTick(BOSS.e.meter);
  document.body.setAttribute('data-boss', ''); return true;
}
function meterTick(o) {
  const k = +o.get(); BOSS.k = BOSS.trail = clamp(isFinite(k) ? k : 0, 0, 1); bossDraw();
  const el = bossEl.querySelector('small'), t = o.text ? String(o.text()) : ''; if (el.textContent !== t) el.textContent = t;
  bossEl.classList.toggle('warn', BOSS.k < (o.warn || 0));
}
function meterHide() { return !!BOSS.e && !!BOSS.e.meter && bossHide(); }
function bossDraw() { bossFill.style.width = (BOSS.k * 100) + '%'; bossTrail.style.width = (BOSS.trail * 100) + '%'; }
// 毎コマ（updateLabels から）
function bossTick(dt) {
  const e = BOSS.e; if (!e) return;
  if (e.meter) { meterTick(e.meter); return; }
  if (!e.alive && e.hp > 0) { bossHide(); return; }   // 倒れずに消えた（e.remove()）
  const k = clamp(e.hp / e.max, 0, 1);
  if (k < BOSS.k - 1e-6) { BOSS.hold = BOSS_BAR.hold; bossEl.classList.remove('hit'); void bossEl.offsetWidth; bossEl.classList.add('hit'); }
  BOSS.k = k;
  if (k >= BOSS.trail) BOSS.trail = k;   // 回復した
  else if (BOSS.hold > 0) BOSS.hold -= dt;
  else BOSS.trail = Math.max(k, BOSS.trail - BOSS_BAR.rate * dt);
  bossDraw();
  if (!e.alive) {
    BOSS.deadT += dt;
    if (BOSS.deadT > BOSS_BAR.fade - .6 && !bossEl.classList.contains('out')) bossEl.classList.add('out');
    if (BOSS.deadT > BOSS_BAR.fade) bossHide();
  }
}
// ---------- つるす（v9。2026-12-28）：自分のペンペンをアームなどでつかんで運ぶ ----------
// take で つるす → 毎コマ set で場所とかたむきを決める → drop で はなす（速さを引きつぐ）。敵の攻撃が当たると、ひとりでに外れる（active が false になる）
const CARRY = {
  take(o) {
    const P = player; if (!P || !P.alive || CINE.on || P.hng) return false;
    Object.assign(P, { state: 'idle', st: 0, clb: null, lad: null, sld: null, sldT: 0, heldT: 0, dash: false, stepK: false, chargeFull: false, held: null, rushTo: null }); P.kb.set(0, 0, 0); P.vy = 0; P.ground = false; if (lockT) setLock(null);
    P.hng = { t: 0, mx: 0, mz: 0, jump: false, ax: 0, az: 0, view: o && numOk(o.view) ? o.view : null }; return true;
  },
  set(o) {
    const P = player, H = P && P.hng; if (!H || !o || ![o.x, o.y, o.z].every(numOk)) return false;
    P.pos.set(o.x, o.y, o.z); if (numOk(o.yaw)) P.yaw = o.yaw; H.ax = numOk(o.ax) ? clamp(o.ax, -1.2, 1.2) : 0; H.az = numOk(o.az) ? clamp(o.az, -1.2, 1.2) : 0; if (o.view !== undefined) H.view = numOk(o.view) ? o.view : null; P.sync(); return true;
  },
  drop(v) {
    const P = player; if (!P || !P.hng) return false; P.hng = null; v = v || {}; const n = q => numOk(q) ? clamp(q, -MOVER.vmax, MOVER.vmax) : 0;
    P.vy = n(v.y); P.cv.set(n(v.x), 0, n(v.z)); P.cvT = clock; P.ground = false; if (P.vy > 3) { P.sqv += 2.2; sfx('jump', P, .8); } return true;
  },
};
const PenGame = {
  v: 18,
  THREE, scene, camera, renderer,
  // 形と色を作る道具（試合の舞台と同じ作り方）。M(色, {map, roughness…}) 舞台の材質・toonMat/addOutline ペンペンと同じ塗りと輪郭・canvasTex 絵を描いた模様
  util: { M, BX, add, shadowAll, canvasTex, toonMat, addOutline, disposeTree, rnd, clamp, pick, ease, angDiff, V3 },
  // 地形の当たり（1人用の回の中だけ。終わると消える）。返す当たりは remove で消せる（扉・ボス戦の囲いなど）。o の中身は docs/solo.md
  col: {
    box: soloOnly(o => addShape(o, 0)), ramp: soloOnly(o => addShape(o, 1)), ladder: soloOnly(o => addLadder(o)), remove: soloOnly(c => removeCol(c)),
    groundAt: (x, z, y) => groundAt(x, z, y == null ? 1e9 : y), ceilAt, segHit, view: colView,
    drop: dropAt,   // ふちの先がどれだけ低いか（v8）：drop(x, z, y) → m。壁の中は 0
    get list() { return colliders.concat(ladders); }, CELL: COL_CELL, BODY_H, CRAWL_H, TERR,
    // 乗って動く床（列車・リフト。v6）：mover({ x, y, z, yaw, parts: [箱や坂の o（床の中心からの位置）], mesh }) → set(x, y, z, yaw) で動かす・riders 乗っている者・remove()
    mover: soloOnly(o => moverAdd(o), '動く床を作れません'),
    // なめらかな道（v6）：path(点の列, { loop }) → { len, at(距離) → {x, y, z, yaw, dy} }・spiral(o) らせんの点
    path: (pts, o) => pathMake(pts, o), spiral: o => spiralPts(o),
    // 道にそった滑り台（v6）：slider({ pts, w, wall, thick, guide まん中に吸いつく・gaps [[始め, 終わり]] 飛びこえる切れ目・seg 板の長さ（v13） }) → { len, pts, at, cols, remove(), mesh(材質) }
    slider: soloOnly(o => sliderMake(o), '滑り台を作れません'),
  },
  // 効果と音：sfx(名前, 位置〔{pos} か null〕, 大きさ)・toast(文字)・shake(秒)・puff/sparks(位置, 色, 数)・impact(位置, 色, 大きいか)
  // quiet(true) で BGM を止める（1人用の回の中だけ。終わるともどる。v11。音楽そのものが合図になる仕掛けのため）
  // place(名前, ひとこと)（v15）：場所の名前を大きく出す。操作は止めない（2.6秒で消える）
  fx: { sfx, toast, slow: (k, sec) => slowMo(fnum(k, .3, .1, 1), fnum(sec, .3, 0, 1.2)), place: (name, sub = '') => { placeEl.innerHTML = ''; if (!SOLO.run || !name) return; const s = document.createElement('small'), b = document.createElement('b'), d = document.createElement('div'); s.textContent = sub; b.textContent = name; d.append(b, s); placeEl.append(d); }, shake, puff, sparks, impact, particle, jingle: name => { if (SOLO.run) { Snd.jingle(name); setTimeout(() => pickBgm(), 2600); } },   // 勝ちの短い曲（'win'・'lose'）。2.6秒後に元の曲へ
    pace: k => { SOLO.pace = fnum(k, 1, .8, 1.4); pickBgm(); },   // 戦いの曲の速さ（ボスの棒が出ている間。1＝ふつう）
    quiet: on => { const q = !!on && !!SOLO.run; if (q !== SOLO.quiet) { SOLO.quiet = q; pickBgm(); } } },
  // 敵（1人用の回の中だけ。終わると消える。v2）：add(o) で作る（返す敵の中身は docs/solo.md「5. 敵」）・list いまの敵・敵の攻撃 strike/area/shot・予告の光 tell・見えるか sees・clear 全部消す・FOE 数字
  enemy: {
    add: soloOnly(o => foeAdd(o), '敵を出せません'), get list() { return foes.slice(); },
    strike: (e, o) => foeStrike(e, o && typeof o === 'object' ? o : {}), area: (p, r, o) => foeArea(p, r, o && typeof o === 'object' ? o : {}),
    shot: soloOnly((e, o) => foeShot(e, o && typeof o === 'object' ? o : {}), '弾を出せません'), tell: foeTell, sees: foeSees, clear: () => foeClear(), FOE,
  },
  solo: {
    // mod：{ card(el, G) ホームの「ひとりで」のカードの中身を el に作る }
    register(mod) { SOLO.mod = mod || null; if (cardK === 'solo') openCard('solo'); },
    start: soloStart, end: soloEnd,
    // 中間地点（v16）：point({ x, y, z, yaw, name }) 倒れたときに つづけられる所。run.tries が つづけられる回数・run.back(G) は もどる直前に呼ぶ（戦いを始めにもどす）
    point: soloOnly(p => { SOLO.at = p ? { x: +p.x, y: +p.y || 0, z: +p.z, yaw: +p.yaw || 0, name: String(p.name || 'はじめ') } : null; if (SOLO.pack) saveRun(); }, '中間地点を決められません'),
    get tries() { return SOLO.run ? SOLO.tries : 0; }, get at() { return SOLO.at; },
    get running() { return !!SOLO.run; }, get root() { return SOLO.root; },
    get top() { return SOLO.top; }, set top(t) { SOLO.top = String(t || ''); },   // 上の帯の文字
  },
  // 強さの倍率（1人用の回の中の自分だけ。クーラーボックスの効果。v3）：set(o) 入れかえ・add(o) 足す・clear() 0 に・get() いま効いている量・KEYS 名前と範囲（POW）・DMG 威力の倍率の範囲
  // o は「足す量」：{ atk: .2, hp: 45, speed: .08 }（割合は 0.1 で +10%。hp・sta は数）。回が終わると 0 にもどる
  power: {
    set: soloOnly(o => powSet(o, false), '強さの倍率を変えられません'), add: soloOnly(o => powSet(o, true), '強さの倍率を変えられません'),
    clear: soloOnly(() => powSet({}, false), '強さの倍率を変えられません'), get: () => Object.assign(powZero(), SOLO.pw),
    buff: soloOnly((o, sec, label) => powBuff(o && typeof o === 'object' ? o : {}, clamp(+sec || 1, .5, 120), String(label || '')), '強化できません'),   // 時間つき（v13）。o の staFree はスタミナが減らない
    KEYS: JSON.parse(JSON.stringify(POW)), DMG: POW_DMG.slice(),
  },
  // 冷凍アイテムとペソ（v13。js/cooler.js・js/loot.js）：peso いまのペソ・pay(n) 足す・gain(id) 冷凍アイテムを拾う（★3 で もう上がらないときは false）・roll(min) 宝箱の中身を決める・grow(1か2) 箱を広げる・fx 効き目の合計・onFoe(f) 敵が倒れたとき
  loot: {
    get on() { return !!COOL.run; }, get peso() { return save.peso; }, pay: n => { if (COOL.run && n > 0) save.peso = Math.min(9999999, save.peso + Math.round(n)); return save.peso; },
    gain: id => !!(COOL.run && COOL.ITEMS[id] && COOL.gain(id)), roll: (min, rand) => COOL.roll(min, rand), grow: (n, quiet) => !!(COOL.run && COOL.grow(n, quiet)), grown: () => { if (COOL.run) COOL.grown(); }, get size() { return COOL.size; }, get fx() { return COOL.total(); }, get found() { return COOL.run ? COOL.run.got.length : 0; },
    onFoe: soloOnly(f => { SOLO.onFoe = typeof f === 'function' ? f : null; }, 'おとし物を決められません'), ITEMS: COOL.ITEMS, RARE: COOL.RARE, img: COOL.img, have: id => save.ice.own[id] || 0, get busy() { return COOL.open; },
  },
  // つるす（クレーンのアームなど。v9）：take({ view }) 自分をつるす・set({ x, y, z, yaw, ax, az, view }) 毎コマの場所とかたむき・drop({ x, y, z }) はなす（その速さで飛ぶ）・active・input スティック { x, z } と jump（押したか。読むと消える）
  // 部屋のカメラ（v14）：roomCam({ at: [x, y, z], look: [x, y, z], yaw, tan }) の間、カメラをそこに置く（毎コマ呼んで動かしてよい）。roomCam(null) でもどす
  // 順番のしるし（v15）：notes([{ shape: 0〜3, color, state }]) を画面の上（ボスの棒の場所）に出す。notes(null) で消す。shape 0 まる・1 さんかく・2 しかく・3 ほし。state：hide「？」・now いま・on 見えている・next つぎ・miss まちがい
  notes: list => { const l = SOLO.run && Array.isArray(list) ? list : [], key = l.map(q => q.shape + q.state).join(); if (noteKey === key) return; noteKey = key;
    noteEl.innerHTML = l.map(q => `<i class="${['hide', 'now', 'on', 'next', 'miss'].includes(q.state) ? q.state : 'hide'}" style="--c:#${new THREE.Color(q.color).getHexString()}">${q.state === 'hide' || q.state === 'next' ? '？' : `<svg viewBox="-10 -10 20 20">${NOTE[q.shape | 0] || NOTE[0]}</svg>`}</i>`).join(''); },
  roomCam: o => { const n = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite); if (!SOLO.run || !o) { SOLO.eye = null; return; } if (!n(o.at) || !n(o.look)) { console.error('[solo.js] roomCam は { at: [x, y, z], look: [x, y, z], yaw } で呼びます'); return; } SOLO.eye = { at: V3(...o.at), look: V3(...o.look), yaw: +o.yaw || 0, tan: o.tan > 0 ? +o.tan : 1.1 }; },
  carry: {
    take: soloOnly(o => CARRY.take(o), 'つるせません'), set: o => CARRY.set(o), drop: v => CARRY.drop(v), get active() { return !!(player && player.hng); },
    get input() { const H = player && player.hng; if (!H) return { x: 0, z: 0, jump: false }; const j = H.jump; H.jump = false; return { x: H.mx, z: H.mz, jump: j }; },
  },
  // ムービー（ボス戦の紹介など。1人用の回の中だけ。v4）：start(o) 始める（操作を止める・無敵・HUD を隠す）・shot(o) カメラのカット・title(名前, 上の文字, 秒)・end() 終わる・active ムービー中か
  cine: {
    start: cineStart, shot: cineShot, title: cineTitle, end: () => cineStop(false),
    get active() { return CINE.on; }, get left() { return CINE.on ? CINE.q.reduce((a, s) => a + s.t, CINE.cur ? Math.max(0, CINE.cur.t - CINE.t) : 0) : 0; },
  },
  // ボスの体力の棒（画面の上に名前と体力。1人用の回の中だけ。v5）：show(e, o) 出す・hide() 消す・enemy 出しているボス（なければ null）
  boss: { show: soloOnly((e, o) => bossShow(e, o), 'ボスの体力の棒を出せません'), hide: () => bossHide(), open: (on, text = '2ばい！') => { if (BOSS.e && !BOSS.e.meter) { bossEl.classList.toggle('open', !!on); if (on) bossEl.dataset.x = text; } }, get enemy() { return BOSS.e && !BOSS.e.meter ? BOSS.e : null; } },
  // ゲージ（残り時間など。ボスの棒と同じ場所。1人用の回の中だけ。v12）：show({ name, get() 0〜1, text() 横の文字, warn 赤くなる割合 })・hide()
  meter: { show: soloOnly(o => meterShow(o), 'ゲージを出せません'), hide: () => meterHide() },
  // レーダーヘルメットがさがす物（鍵・宝箱など。v7）：add(mesh か {x, y, z})・remove(物)・clear()。visible が false の間はさがさない。root の子で名前が key で終わる物は、足さなくてもさがす
  radar: { add: soloOnly(o => { if (o && !RADAR.includes(o)) RADAR.push(o); return o; }, 'さがす物を足せません'), remove: o => { const i = RADAR.indexOf(o); if (i >= 0) RADAR.splice(i, 1); }, clear: () => { RADAR.length = 0; } },
  // 自分の HP を n 回復する（最大HPまで。紫の数字が出る。倒れているときは何もしない）。回復した量を返す（v3）
  heal: soloOnly(n => { const P = player, h0 = P.hp; if (typeof n === 'number' && isFinite(n) && n > 0) { P.heal(n * GIM.potion(P)); GIM.ate(P); } return P.hp - h0; }, '回復できません'),
  // 1人用の保存（クーラーボックスの広さなど）：data は保存に入る（ふつうの JSON にできる物だけ）。write で書きこむ
  save: { get data() { if (!save.solo || typeof save.solo !== 'object') save.solo = {}; return save.solo; }, write: writeSave },
  get player() { return player; }, get fighters() { return fighters; }, get gs() { return gs; }, get mode() { return mode; }, get clock() { return clock; },
};
window.PenGame = PenGame;

// ---------- loop ----------
let last = performance.now(), clock = 0;
let warm = 0;
// 一瞬ゆっくり（1人用のボス戦の大事な所。k 速さの割合・sec 本当の秒）
const SLOW = { t: 0, k: 1 }, slowMo = (k, sec) => { if (SOLO.run) Object.assign(SLOW, { k: clamp(k, .1, 1), t: Math.min(1.2, sec) }); };
function frame(now) {
  requestAnimationFrame(frame);
  if (!save.opt.fps && now - last < 30) return;   // せってい：30コマ（電池がもつ）
  if (dbgFreeze) { last = now; GIM.draw(() => renderer.render(scene, camera)); return; }   // テスト用：時間を止めて、その瞬間を撮る
  if (paused || ((COOL.open || SHOP.open) && gs === 'play')) { last = now; GIM.draw(() => renderer.render(scene, camera)); return; }   // ポーズ：試合もゲームの時計も止める
  if (gs === 'play') resTick(now - last);
  let dt = Math.min(.05, (now - last) / 1000); last = now; if (SLOW.t > 0) { SLOW.t -= dt; dt *= SLOW.k; }
  tick(dt); if (gs !== 'home' && gs !== 'title' && gs !== 'room' || PREV !== null) GIM.draw(() => renderer.render(scene, camera));   // draw：姿を消している羽を、描く間だけ影の色にする。タイトル・ホーム・部屋は2Dの絵だけ（3Dは描かないので軽い。電池ももつ）
}
// 1コマ分すすめる（描かない）。frame が毎コマ、テスト（monkey.js）が続けて呼ぶ
function tick(dt) {
  clock += dt;
  if (gs === 'count') {
    const n = Math.ceil((match.startAt - Net.now()) / 1000);
    if (n <= 0) beginPlay();
    else if (n !== countN) { countN = n; toast(n <= 3 ? String(n) : 'まもなく開始'); if (n <= 3) sfx('tick'); }
  }
  if (gs === 'play' || gs === 'ending' || gs === 'count') {
    const act = gs === 'play';
    const pin = act && player.alive && !CINE.on ? playerInput(dt) : { move: { x: 0, z: 0 } };   // ムービーの間は操作できない
    if (pin.unlock) { setLock(null); toast('ロックを外しました'); sfx('tap'); } else if (pin.lock) cycleLock();
    lockTick(dt);
    pin.face = lockT;
    player.update(dt, pin);
    const atk = act && mode === 'practice' && PRAC.atk && player.alive ? pracFoe() : null;   // れんしゅう：攻撃してくる1羽（「相手が攻撃する」のとき）
    for (const f of fighters) {
      if (f === player) continue;
      if (!f.owned && !(cer && cer.set)) f.updateRemote(dt);   // 表彰が始まったら、ほかの端末の羽もこの端末で動かす
      else if (f.dummy && f !== atk) f.update(dt, act ? homeInput(f, dt, Math.atan2(player.pos.x - f.pos.x, player.pos.z - f.pos.z)) : still);
      else f.update(dt, f.alive && act && f.cpu ? aiInput(f, dt) : still);
    }
    if (act && (foes.length || foeShots.length)) updateFoes(dt);   // 1人用の敵
    separate(); updateProjs(dt); SPK.tick(dt); updateBombs(dt); if (mode !== 'solo') updateChests(dt); updateTraps(dt); GIM.tick(dt);   // 宝箱は試合の舞台のもの
    if (mode === 'solo') { soloTick(dt); cineTick(dt); } else STG.tick(dt);
    if (online && !(cer && cer.set)) for (const f of fighters) if (f.owned) sendState(f);
    if (mode === 'practice') { for (const f of fighters) if (!f.alive && f.st > 2.4) f.revive(); }
    else if (gs === 'play' && mode !== 'solo') {
      if (!online && rule.re) for (const f of fighters) if (!f.alive && f.st >= RULE_N.revive) f.revive();   // 撃破数のルール：倒されてから少したったら復活
      const s0 = Math.ceil(timeLeft); timeLeft -= dt;
      if (Math.ceil(timeLeft) !== s0 && s0 <= 6 && s0 > 1) sfx('tick');   // 残り5秒からカウント
      if (timeLeft <= 0) timeUp();
    }
    if (cer && !cer.set && (cer.t += dt) > CER_WAIT) placeCeremony();   // タイムアップの少しあとで、勝利画面に並べる
    if (gs === 'ending' && (endT -= dt) <= 0) { if (roundBrk) nextRound(); else showResult(); }
  } else if (isMenu()) lobbyTick(dt);
  else if (gs === 'end') { STG.tick(dt); for (const f of fighters) if (f.alive && (f.winT || f.loseT)) { f.anim(dt, 0); f.sync(); } }   // 結果画面の後ろで勝者が喜び続ける（負けた羽はしょんぼり）
  const draw3d = (gs !== 'home' && gs !== 'title' && gs !== 'room') || PREV !== null;
  if (draw3d) for (const f of fighters) f.gearTick(dt);
  syncGs();
  outlineM.uniforms.uK.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, GH);
  updateFx(dt); updateTrails(dt); TF.tick(dt); if (dbgCam) dbgCam(camera, dt); else updateCamera(dt); updateLabels(dt); updateHud();
  pressed.clear(); camDX = camDY = 0; aimDX = aimDY = 0;
  if (gs === 'title' && ++warm === 20) { seeWarm(); renderer.compile(scene, camera); }   // 絵が出たあとに裏で3Dの準備を1回だけ（最初の試合で止まりにくくする）
}

// テスト用（?mock のときだけ）：外から試合の中身を見られるようにする
let dbgCam = null, dbgFreeze = false;
if (Net.mock) window.__dbg = { BL, AIM, CHEST, scene, projTick: d => updateProjs(d), chestTick: d => updateChests(d), openChest, dropChest, updCam: d => updateCamera(d), FL, insideSolid, get cam3() { return camera; }, tick, setPause, spawnRocket, get projs() { return projs; }, get paused() { return paused; }, STG, STK, groundAt, insideSolid, colliders, goHome, ARMS, spawnBullet, dropTrap, toast, bossShow, SHOP, soloTick, COOL, SOLO, save, powAgain, buffTick, RES, resTick, resStart, SEE, CAMW, cineTick, updateHud, updateLabels, get camS() { return cam; }, LOCK, lockTick, lockSees, layWeapon, tightBox, WEAPONS, GIM, aimOk, aiInput, thumbs: () => Object.assign({}, ...['head', 'body'].map(k => Object.fromEntries(Object.keys(KIND[k].list).map(id => [k + '-' + id, gearThumb(k, id)]))), Object.fromEntries(WLIST.map(id => ['weapon-' + id, weaponThumb(id)]))), get fighters() { return fighters; }, get player() { return player; }, get gs() { return gs; }, get mode() { return mode; }, lob, zk, save, camera, scene, renderer, setCam(f) { dbgCam = f; }, timeUp() { timeUp(); }, get won() { return won; }, WK, buildWeapon, GUARD, G2, DUAL, STEP, GUN, RL, GK, shieldPose, STA, GAUGE, MOVES, ELEM, SKILLS, SPECIALS, WEAPONS, WS, rollElem, applyHit, setLock, projs, BUL, BOOM, get lockT() { return lockT; }, HOLD, get clock() { return clock; }, CER, buildGear, clearGear, freeze(v) { dbgFreeze = v; }, RULES, RULE_N, get rule() { return rule; }, get cer() { return cer; }, setTime(t) { timeLeft = t; }, score, SN, SCOPE, traps, scopeFov, RK, RKT, WT, GLOVE, glWrist, get chests() { return chests; }, foes, foeShots, FOE, cycleLock, BCAM, LCAM, camSpd, setCamYaw(y) { cam.yaw = y; }, setCamPitch(v) { cam.pitch = clamp(v, CAM.pmin, CAM.pmax); }, camTick(n) { for (let i = 0; i < n; i++) updateCamera(1 / 60); }, get camPitch() { return cam.pitch; }, get bcam() { return { k: cam.bk || 0, d: cam.d, fov: camera.fov }; },
  // 時計を止めたまま n コマ（1/60 秒）すすめる（ゲームの時計 clock も進む。試合の1コマと同じ順：自分 → 敵 → 押し合い → 弾・爆弾・罠）。inp：自分の入力（最初のコマだけ。move はずっと）
  cam(dt) { updateCamera(dt); }, fx(dt) { updateFx(dt); updateTrails(dt); TF.tick(dt); }, TF, SPK, SHOT, SLD, CRW, slideLow, CLB, BONE, bendBody, bendFlip, unbend, bodyW, flipExt,
  // solo：1人用の update（soloTick。動く床など）も呼ぶ
  shLite: liteOf,   // 影の間に使う かるい形（weight.js）
  // sim：描かずに、全員を CPU の頭で n コマ動かす（強さ・バランスを測るテスト balance.js 用）
  sim(n, dt = 1 / 60) { for (let i = 0; i < n && gs === 'play'; i++) { clock += dt; for (const f of fighters) f.update(dt, f.alive ? aiInput(f, dt) : still); STG.tick(dt); separate(); updateProjs(dt); SPK.tick(dt); updateBombs(dt); if (mode !== 'solo') updateChests(dt); updateTraps(dt); GIM.tick(dt); timeLeft -= dt; if (i % 6 === 0) { updateFx(dt * 6); updateTrails(dt * 6); TF.tick(dt * 6); updateLabels(dt * 6); } } return clock; }, AI, get timeLeft() { return timeLeft; }, set timeLeft(v) { timeLeft = v; }, seatCpu, startLocal, spawnRoster,
  step(n, inp, solo) { inp = inp || {}; for (let i = 0; i < n; i++) { clock += 1 / 60; player.update(1 / 60, Object.assign({ move: inp.move || { x: 0, z: 0 }, face: lockT }, i === 0 ? inp : {})); updateFoes(1 / 60); separate(); updateProjs(1 / 60); SPK.tick(1 / 60); updateBombs(1 / 60); updateTraps(1 / 60); GIM.tick(1 / 60); if (solo && mode === 'solo') soloTick(1 / 60); else if (mode !== 'solo') STG.tick(1 / 60); player.gearTick(1 / 60); } } };
function init() { const had = new Set(scene.children); buildWorld(); bakeWorld(had); for (const o of scene.children) if (!had.has(o)) seeAdd(o, SEE.base); captureStage(); renderTitle(); upDone(); if (PREV !== null) startPrev(); requestAnimationFrame(frame); dispatchEvent(new Event('penpen-ready')); }   // 1人用（solo.js）に知らせる
// 工房（admin.html）が読む：元の数字（GD.base）・元の色（GD.lookBase）・装備の名前
window.PP = { GD, WK, HEADS, BODIES, WLIST, GIML: GIM.LABEL };
function startPrev() {
  document.body.classList.add('prev');
  Object.assign(save.eq, { weapon: okWeapon(PREV), head: 'none', body: 'none' }); goHome(); goEquip();   // 武器が見えるように頭と体は外す（保存はしない）
  // カメラはペンペンに寄せる（a：ペンペンのまわりを回る角度〔0 が前、3.14 がうしろ〕、d：距離）。工房のボタンで変える（postMessage の pv）
  const V = { a: -.6, d: 3 };
  dbgCam = cam => {
    const f = player; if (!f) return; const c = f.pos.clone(); c.y += .75; const y = f.p.root.rotation.y + V.a;
    cam.clearViewOffset(); cam.fov = 40; cam.aspect = innerWidth / Math.max(1, innerHeight); cam.updateProjectionMatrix();
    cam.position.set(c.x + Math.sin(y) * V.d, c.y + .35, c.z + Math.cos(y) * V.d); cam.lookAt(c);
  };
  addEventListener('message', e => { const m = e.origin === location.origin && e.data && e.data.pv; if (m) for (const k of ['a', 'd']) if (typeof m[k] === 'number') V[k] = m[k]; });
}
Promise.race([document.fonts ? document.fonts.load('800 64px "M PLUS Rounded 1c"', '東南西北中發萬一五九') : Promise.resolve(), new Promise(r => setTimeout(r, 2500))]).then(init, init);
}
