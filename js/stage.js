// ペンペン ジオラマバトルアリーナ：対戦の舞台（2026-12-31。docs/battle.md の 9）
// game.js の STG から使う。0 番「つくえの上」は今までの舞台（game.js の buildWorld）。ここで作るのは 1 番から。
//   LIST：舞台の表（末尾に足すだけ。通信で番号を送るため、順番を変えない）
//   make(id)：形と当たりを作って返す { root 形の組, cols 当たりの一覧, tick(dt, 秒), enter(), leave() }
// 形は点ごとの色を付けて材質ごとに1つにまとめる（描く回数を増やさない）。床は うすすぎる色・白を使わない（白いペンペンと、技の光が見えなくなる）
window.StageKit = K => {
  const { THREE: T, V3, makeCol, canvasTex, A, clamp } = K, PI = Math.PI;
  const C = { red: 0xd8483c, org: 0xec8b3c, yel: 0xf0b930, grn: 0x58a95c, teal: 0x3f9f9a, blu: 0x3d7cc9, pur: 0x8763b6, pnk: 0xe283a0, wood: 0xd6a468, woodD: 0xa9743f, crm: 0xefd9a8, gold: 0xe6ae3a, navy: 0x2b3f78, brn: 0x9a6236 }, HUE = [C.red, C.org, C.yel, C.grn, C.teal, C.blu, C.pur, C.pnk];
  let sd = 7; const R = (a, b) => { sd = sd * 16807 % 2147483647; return a + (b - a) * sd / 2147483647; };
  const mix = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k).getHex();
  // lit：上を向いた面は、太陽と空の光で約1.6倍に明るくなって白くとぶ。画面で見せたい色から、もとの色を逆算する
  const lit = c => { const q = new T.Color(c); return q.setRGB(q.r / 1.6, q.g / 1.49, q.b / 1.27).getHex(); };

  // ----- 形の道具：どれも下の面が y=0 -----
  // rbox：角の丸い箱（q：丸みの細かさ）
  const GEO = {};
  function rbox(w, h, d, r = .06, q = 1) {
    const k = [w, h, d, r, q].map(v => +v.toFixed(3)).join(); if (GEO[k]) return GEO[k];
    const n = 2 * q + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n), P = g.attributes.position, N = g.attributes.normal, S = [w / 2, h / 2, d / 2], v = [0, 0, 0], o = [0, 0, 0];
    r = Math.min(r, w / 2, h / 2, d / 2);
    for (let i = 0; i < P.count; i++) {
      for (let a = 0; a < 3; a++) { const j = Math.round((P.getComponent ? P.getComponent(i, a) : P.array[i * 3 + a]) * n + n / 2); v[a] = j <= q ? -S[a] + r * j / q : S[a] - r * (n - j) / q; o[a] = v[a] - clamp(v[a], -(S[a] - r), S[a] - r); }
      const l = Math.hypot(...o) || 1; for (let a = 0; a < 3; a++) { const e = o[a] / l; P.array[i * 3 + a] = v[a] - o[a] + e * r; N.array[i * 3 + a] = e; }
    }
    g.userData.box = new T.BoxGeometry(w, h, d).translate(0, h / 2, 0); return GEO[k] = g.translate(0, h / 2, 0);   // box：影のときの かるい形
  }
  const low = (f, a, b) => { const g = f(...a); g.userData.box = f(...b); return g; };   // 影のときは あらい形
  const cyl = (r0, r1, h, n = 16, open) => low((n, op) => new T.CylinderGeometry(r1, r0, h, n, 1, op).translate(0, h / 2, 0), [n, !!open], [Math.min(n, 8), false]), ball = (r, n = 10, m = 7) => low((n, m) => new T.SphereGeometry(r, n, m), [n, m], [Math.min(n, 6), Math.min(m, 4)]);
  const tor = (r, t, n = 24, m = 7) => low((n, m) => new T.TorusGeometry(r, t, m, n).rotateX(PI / 2), [n, m], [Math.min(n, 10), 3]), lathe = (pts, n = 24) => low(n => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n), [n], [8]);
  const starS = (a, b) => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const t = i * PI / 5, q = i % 2 ? b : a; s[i ? 'lineTo' : 'moveTo'](Math.sin(t) * q, Math.cos(t) * q); } return s; };
  const starG = (a, b, d) => new T.ExtrudeGeometry(starS(a, b), { depth: d, bevelEnabled: true, bevelSize: d * .3, bevelThickness: d * .3, bevelSegments: 1 }).translate(0, 0, -d / 2);

  // ----- まとめる入れ物。W：今の置き場所・WY：その向き（当たりにも使う） -----
  const bag = sh => ({ p: [], n: [], u: [], c: [], sh: sh ? [] : null }); let W = new T.Matrix4(), WY = 0;
  const m4 = new T.Matrix4(), n3 = new T.Matrix3(), qt = new T.Quaternion(), eu = new T.Euler(), v3 = V3(), ONE = V3(1, 1, 1), tc = new T.Color();
  // o：rx ry rz 向き・s 大きさ（数か [x,y,z]）・lo 下の暗さ（1 で影なし）・uv [u0,v0,u1,v1]
  function put(b, geo, col, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, S = o.s == null ? ONE : Array.isArray(o.s) ? V3(...o.s) : V3(o.s, o.s, o.s);
    m4.compose(V3(x, y, z), qt.setFromEuler(eu.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), S).premultiply(W); n3.getNormalMatrix(m4);
    if (b.sh && o.sh !== false) { const q = (geo.userData.box || g), s = q.index ? q.toNonIndexed() : q, Q = s.attributes.position; for (let i = 0; i < Q.count; i++) { v3.fromBufferAttribute(Q, i).applyMatrix4(m4); b.sh.push(v3.x, v3.y, v3.z); } }
    if (!g.boundingBox) g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = Math.max(.001, g.boundingBox.max.y - y0), lo = o.lo == null ? .8 : o.lo, fn = typeof col === 'function'; if (!fn) tc.set(col);
    for (let i = 0; i < P.count; i++) {
      v3.fromBufferAttribute(P, i); if (fn) tc.set(col(v3, Math.floor(i / 3), g)); const k = lo + (1 - lo) * (v3.y - y0) / yh; v3.applyMatrix4(m4); b.p.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); b.n.push(v3.x, v3.y, v3.z);
      const u = U ? U.getX(i) : 0, w = U ? U.getY(i) : 0, q = o.uv; b.u.push(q ? q[0] + (q[2] - q[0]) * u : u, q ? q[1] + (q[3] - q[1]) * w : w); b.c.push(tc.r * k, tc.g * k, tc.b * k);
    }
  }
  function mesh(b, mat, o = {}) {
    if (!b.p.length) return null; const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
    const m = new T.Mesh(g, mat); m.castShadow = !!b.sh; m.receiveShadow = o.recv !== false;
    if (b.sh) { const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute(b.sh, 3)); Object.defineProperty(m, 'geometry', { get: () => K.shd() ? s : g, configurable: true, enumerable: true }); }   // 影の間は かるい形
    return m;
  }
  // 四すみに分ける（画面の外のすみは描かれない）
  function split(b) {
    const L = [0, 1, 2, 3].map(() => bag(!!b.sh)), side = (a, i) => (a[i] + a[i + 3] + a[i + 6] > 0 ? 1 : 0) + (a[i + 2] + a[i + 5] + a[i + 8] > 0 ? 2 : 0);
    for (let i = 0; i < b.p.length; i += 9) { const q = L[side(b.p, i)]; for (let j = i; j < i + 9; j++) { q.p.push(b.p[j]); q.n.push(b.n[j]); q.c.push(b.c[j]); } for (let j = i / 3 * 2; j < i / 3 * 2 + 6; j++) q.u.push(b.u[j]); }
    if (b.sh) for (let i = 0; i < b.sh.length; i += 9) L[side(b.sh, i)].sh.push(...b.sh.slice(i, i + 9)); return L;
  }
  function at(x, y, z, yaw, fn) { const w = W, wy = WY; W = w.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z)); WY = wy + yaw; fn(); W = w; WY = wy; }
  const STD = (o) => new T.MeshStandardMaterial(Object.assign({ color: 0xffffff, vertexColors: true, roughness: .5, metalness: 0 }, o));

  // ===== どの舞台でも使う道具（入れ物 B・当たり cols・印の絵 dec・積み木 cube） =====
  let decT0 = null, woodT0 = null, feltT0 = null;
  function tools(name) {
    const B = { shiny: bag(true), matte: bag(true), wood: bag(true), dec: bag(), floor: bag(), far: bag(), lid: bag() }, cols = [], root = new T.Group(); root.name = name;
    const solid = (o, k = 0) => { const p = V3(o.x || 0, 0, o.z || 0).applyMatrix4(W), c = makeCol(Object.assign({}, o, { x: p.x, z: p.z, yaw: WY + (o.yaw || 0) }), k); cols.push(c); return c; };
    const round = (x, z, r, h, o) => { for (let i = 0; i < 4; i++) solid(Object.assign({ x, z, w: 2 * r * Math.cos(PI / 8), d: 2 * r * Math.sin(PI / 8), yaw: i * PI / 4, h }, o)); };   // 丸い物：8角形

    // ----- 絵（文字と印）：1枚の絵にまとめて、色は点の色で付ける。8×8 のマス。上の2段は箱のふたの字 -----
    const CELL = ['ぺ', 'ん', 'あ', 'い', 'う', 'え', 'お', 'か', '1', '2', '3', '4', 'A', 'B', 'C', 'ツ', '*star', '*heart', '*note', '*dot', '*ring', '*tri', '*moon', '*cloud', '*face', '*door', '*pips', '*swirl'];
    const FONT = '"M PLUS Rounded 1c","Noto Sans JP",sans-serif';
    const decT = decT0 || (decT0 = canvasTex(1024, 1024, (x, w, h) => {
      x.clearRect(0, 0, w, h); x.fillStyle = x.strokeStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = x.lineCap = 'round';
      x.font = `900 190px ${FONT}`; [...'おもちゃばこ'].forEach((c, i) => { x.lineWidth = 16; const px = 92 + i * 168, py = 128 + (i % 2 ? 8 : -6); x.strokeText(c, px, py); x.fillText(c, px, py); });
      const S = 128, star = (a, b, f = true) => { x.beginPath(); for (let i = 0; i < 10; i++) { const t = i * PI / 5, q = i % 2 ? b : a; x.lineTo(Math.sin(t) * q, -Math.cos(t) * q); } x.closePath(); f ? x.fill() : x.stroke(); };
      CELL.forEach((c, i) => {
        x.save(); x.translate((i % 8 + .5) * S, (2 + (i >> 3) + .5) * S); x.lineWidth = 9; const go = {
          star: () => { x.lineWidth = 12; star(46, 22); star(46, 22, false); }, heart: () => { x.beginPath(); x.moveTo(0, 44); x.bezierCurveTo(-70, -6, -44, -58, 0, -22); x.bezierCurveTo(44, -58, 70, -6, 0, 44); x.fill(); },
          note: () => { x.lineWidth = 11; x.beginPath(); x.moveTo(-16, 30); x.lineTo(-16, -40); x.lineTo(32, -48); x.lineTo(32, 20); x.stroke(); for (const [a, b] of [[-29, 32], [19, 22]]) { x.beginPath(); x.ellipse(a, b, 17, 13, -.4, 0, 7); x.fill(); } },
          dot: () => { x.beginPath(); x.arc(0, 0, 48, 0, 7); x.fill(); }, ring: () => { x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 48, 0, 7); x.stroke(); }, tri: () => { x.beginPath(); x.moveTo(0, -44); x.lineTo(48, 38); x.lineTo(-48, 38); x.fill(); },
          moon: () => { x.beginPath(); x.arc(0, 0, 48, -1.1, 3.6); x.bezierCurveTo(-10, 30, 40, 10, 22, -43); x.fill(); }, cloud: () => { for (const [a, b, r] of [[-28, 10, 24], [0, -8, 32], [30, 8, 26], [0, 18, 24]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } },
          face: () => { for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 22, -10, 8, 13, 0, 0, 7); x.fill(); } x.lineWidth = 9; x.beginPath(); x.arc(0, 2, 28, .5, PI - .5); x.stroke(); },
          door: () => { x.beginPath(); x.moveTo(-34, 60); x.lineTo(-34, -8); x.arc(0, -8, 34, PI, 0); x.lineTo(34, 60); x.fill(); }, pips: () => { for (const a of [-26, 26]) for (const b of [-32, 0, 32]) { x.beginPath(); x.arc(a, b, 12, 0, 7); x.fill(); } },
          swirl: () => { x.lineWidth = 12; x.beginPath(); for (let t = 0; t < 15; t += .2) x.lineTo(Math.cos(t) * t * 3.2, Math.sin(t) * t * 3.2); x.stroke(); },
        }[c.slice(1)]; if (c[0] === '*') go(); else { x.font = `900 100px ${FONT}`; x.fillText(c, 0, 6); } x.restore();
      });
    }));
    const plane = new T.PlaneGeometry(1, 1), cell = c => { const i = CELL.indexOf(c), a = (i % 8) / 8, b = 1 - (2 + (i >> 3) + 1) / 8, e = .004; return [a + e, b + e, a + .125 - e, b + .125 - e]; };
    const dec = (c, w, h, col, x, y, z, o = {}) => put(B.dec, plane, col, x, y, z, Object.assign({ lo: 1, uv: cell(c), s: [w, h, 1] }, o));
    // 前後左右の4面に同じ印
    const around = (w, d, f) => { for (let i = 0; i < 4; i++) { const a = i * PI / 2, q = i % 2 ? w / 2 : d / 2; f(Math.sin(a) * (q + .012), Math.cos(a) * (q + .012), a, i, i % 2 ? d : w); } };

    // ----- 積み木1つ：色の角ばった枠・明るい面・大きい文字 -----
    function cube(w, h, d, col, ch, o = {}) {
      const pale = mix(col, C.crm, .74), y = o.y || 0; put(B.shiny, rbox(w, h, d, .09), col, 0, y, 0);
      around(w, d, (x, z, a, i, len) => { const pw = len - .34, ph = h - .3, s = Math.min(pw, ph) * .92; put(B.matte, plane, pale, x, y + h / 2, z, { ry: a, s: [pw, ph, 1], lo: 1, sh: false }); dec(ch[i % ch.length], s, s, mix(col, 0x20140a, .18), x + Math.sin(a) * .008, y + h / 2, z + Math.cos(a) * .008, { ry: a }); });
      if (o.top !== false) { put(B.matte, plane, lit(pale), 0, y + h + .008, 0, { rx: -PI / 2, s: [w - .34, d - .34, 1], lo: 1, sh: false }); dec(o.top || ch[0], Math.min(w, d) * .62, Math.min(w, d) * .62, mix(col, 0x20140a, .3), 0, y + h + .016, 0, { rx: -PI / 2 }); }
    }
    return { B, cols, root, solid, round, decT, plane, cell, dec, around, cube };
  }

  const woodMap = () => woodT0 || (woodT0 = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { x.strokeStyle = `rgba(${Math.random() < .6 ? '96,54,20' : '255,240,210'},${.06 + Math.random() * .16})`; x.lineWidth = 1 + Math.random() * 3; const y = Math.random() * h; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + Math.random() * 14 - 7, w * .7, y + Math.random() * 14 - 7, w, y); x.stroke(); } x.fillStyle = 'rgba(70,36,12,.55)'; for (const y of [0, 128]) x.fillRect(0, y, w, 4); }, [1, 1]));

  // ===== 舞台のまわり：子供部屋（大きいおもちゃ）。遠いので、あらい形。FY：部屋の床の高さ =====
  function room({ B, plane, around }, FY) {
    put(B.far, new T.PlaneGeometry(170, 170).rotateX(-PI / 2), lit(0xbd8f60), 0, FY, 0, { lo: 1 }); put(B.far, new T.CircleGeometry(47, 40).rotateX(-PI / 2), lit(0x5f9f9c), 0, FY + .04, 0, { lo: 1 }); put(B.far, new T.RingGeometry(43.5, 45, 40).rotateX(-PI / 2), lit(0xe8cf98), 0, FY + .08, 0, { lo: 1 });
    // 部屋の壁の下半分：たての板と、クリーム色のふち（上半分は空の色＝かべ紙）
    for (let i = 0; i < 4; i++) at(0, FY, 0, i * PI / 2, () => { for (let j = 0; j < 17; j++) put(B.far, new T.PlaneGeometry(10, 11), j % 2 ? 0x7fb3b0 : 0x8abdb8, (j - 8) * 10, 5.5, -84, { lo: .9 }); put(B.far, new T.BoxGeometry(170, 1.6, 1.4), 0xe2cb9a, 0, 11.6, -83.6, { lo: 1 }); put(B.far, new T.BoxGeometry(170, 2.2, 1.2), 0xe2cb9a, 0, 1.1, -83.6, { lo: 1 }); });
    // ビーチボール
    put(B.far, new T.SphereGeometry(6.4, 24, 12), (p, i, g) => { const a = Math.atan2(p.x, p.z); return Math.abs(p.y) > 6 ? 0xefe0c0 : [C.red, C.crm, C.blu, C.crm, C.yel, C.crm][Math.min(5, Math.floor((faceAng(g, i) + PI) / (PI / 3)))]; }, 37, FY + 6.4, -10, { rx: .5, rz: .4, lo: .8 });
    function faceAng(g, i) { const P = g.attributes.position; return Math.atan2(P.getX(i * 3) + P.getX(i * 3 + 1) + P.getX(i * 3 + 2), P.getZ(i * 3) + P.getZ(i * 3 + 1) + P.getZ(i * 3 + 2)); }
    // くまのぬいぐるみ（西にすわって、こちらを見ている）
    at(-37, FY, -7, PI / 2 - .15, () => {
      const f = 0xb07a48, l = 0xe3bf8c, e = (r, x, y, z, s, c = f, o) => put(B.far, r > 3 ? ball(r, 16, 10) : ball(r, 11, 7), c, x, y, z, Object.assign({ s, lo: .8 }, o));
      e(6, 0, 5.4, 0, [1, 1.02, .9]); put(B.far, new T.SphereGeometry(6.08, 22, 5, 0, 2 * PI, 0, .64).rotateX(PI / 2), l, 0, 5.4, 0, { s: [1, 1.02, .9], rx: .05, lo: .86 }); e(4.7, 0, 13.6, .6, [1.06, .94, .95]); for (const q of [-1, 1]) { e(1.7, q * 3.7, 17.2, .3, [1, 1, .6]); e(1.05, q * 3.7, 17.2, 1, [1, 1, .5], l); e(2, q * 5.6, 7.6, 2.4, [.95, 1.8, .95], f, { rz: q * .75, rx: -.5 }); e(2.4, q * 3.6, 2, 5.6, [1, .95, 1.6], f, { ry: q * .3 }); e(1.7, q * 4.5, 2.1, 9.1, [1, 1, .35], l, { ry: q * .3 }); e(.52, q * 1.7, 14.4, 4.75, 1, 0x2a1a14); }
      e(1.95, 0, 12.4, 4.2, [1.1, .82, .8], l); e(.72, 0, 13, 5.7, [1.2, .8, .7], 0x2a1a14); put(B.far, tor(3.1, .5, 20, 6), C.red, 0, 10.1, .5, { s: [1, 1.2, .95], rx: .1 }); for (const q of [-1, 1]) e(1.25, q * 1.5, 9.8, 3.5, [1.25, .85, .5], C.red, { rz: q * .3 }); e(.6, 0, 9.8, 3.8, 1, mix(C.red, 0, .15));
    });
    // 大きい積み木（南東）と 絵本の山（南西）と 色えんぴつ立て（北東）
    const big = (x, y, z, s, c, ry) => at(x, FY + y, z, ry, () => { put(B.far, rbox(s, s, s, .5), c, 0, 0, 0); around(s, s, (px, pz, a) => put(B.far, plane, mix(c, C.crm, .7), px, s / 2, pz, { ry: a, s: [s - 1.8, s - 1.8, 1], lo: 1 })); });
    big(33, 0, 27, 8, C.yel, .3); big(42, 0, 21, 7.4, C.blu, -.25); big(37.5, 8, 25, 7, C.red, .7);
    [[C.navy, 15, 0], [C.red, 13.6, .12], [C.grn, 14.4, -.1], [C.org, 12, .2]].forEach(([c, w, ry], i) => at(-35, FY + i * 2.1, 29, .5 + ry, () => { put(B.far, rbox(w, 2.05, w * .74, .3), c); put(B.far, new T.BoxGeometry(w - .5, 1.5, w * .74 - .3), 0xe9dcc0, .5, 1.02, .3, { lo: 1 }); }));
    at(38, FY, -34, 0, () => { put(B.far, cyl(4.6, 5, 10, 24, true), C.teal); put(B.far, tor(5, .35, 24, 6), mix(C.teal, 0xffffff, .2), 0, 10, 0); for (let i = 0; i < 6; i++) { const c = HUE[i], a = i * 1.05; at(Math.sin(a) * 2.6, 3, Math.cos(a) * 2.6, 0, () => { put(B.far, cyl(.7, .7, 13, 6), c, 0, 0, 0, { rx: Math.cos(a) * .13, rz: -Math.sin(a) * .13, lo: 1 }); put(B.far, cyl(.7, .06, 1.9, 6), C.crm, Math.sin(a) * 1.68, 12.86, Math.cos(a) * 1.68, { rx: Math.cos(a) * .13, rz: -Math.sin(a) * .13, lo: 1 }); }); } });
  }

  // ===== 1 番：おもちゃ箱 =====
  function toybox() {
    sd = 7; const { B, cols, root, solid, round, decT, plane, cell, dec, around, cube } = tools('stage-toy');

    // ===== 床：パズルマット。すみごとに色を変える（今どこにいるか分かるように） =====
    const matT = canvasTex(512, 512, (x, w, h) => {
      const t = 256; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#e3e3e3'; x.fillRect(i * t, j * t, t, t); }
      for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .05})`; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
      // つなぎ目：出っぱりと引っこみ（端で切れないように、となりの絵にもはみ出して描く）
      const seam = (vert, k) => { x.beginPath(); for (let n = -1; n < 3; n++) { const p0 = n * t; for (const [a, b, c, q, r, s] of [[0, 0, 86, 0, 104, 0], [104, 0, 96, -36, 128, -36], [128, -36, 160, -36, 152, 0], [152, 0, 170, 0, 256, 0]]) { const sg = (n + k) % 2 ? 1 : -1, X = u => p0 + u, Y = v => k * t + v * sg; const go = (m, u, v) => vert ? [Y(v), X(u)] : [X(u), Y(v)]; if (a === 0) x.moveTo(...go(0, a, b)); x.quadraticCurveTo(...go(0, c, q), ...go(0, r, s)); } } x.stroke(); };
      for (const [c, l, o] of [['rgba(255,255,255,.55)', 7, 1.5], ['rgba(60,40,30,.5)', 4, 0]]) { x.strokeStyle = c; x.lineWidth = l; x.save(); x.translate(o, o); for (let k = 0; k < 3; k++) { seam(false, k); seam(true, k); } x.restore(); }
    }, [1, 1]);
    const QUAD = [[1, -1, lit(0xeba285)], [-1, -1, lit(0x90caa1)], [1, 1, lit(0x86b8e4)], [-1, 1, lit(0xeac768)]], qg = new T.PlaneGeometry(A, A).rotateX(-PI / 2);
    for (const [sx, sz, c] of QUAD) put(B.floor, qg, c, sx * A / 2, 0, sz * A / 2, { lo: 1, uv: [0, 0, 2.5, 2.5] });
    // 床の大きい印（すみの色を少しこくした物）
    for (const [sx, sz, c, k, x, z] of [[1, -1, QUAD[0][2], '*star', 5.6, 17.4], [-1, -1, QUAD[1][2], '*heart', 17.6, 12.2], [1, 1, QUAD[2][2], '*cloud', 17.6, 12.2], [-1, 1, QUAD[3][2], '*moon', 5.6, 17.4]]) { dec('*ring', 4.4, 4.4, mix(c, 0x3a2418, .2), sx * x, .012, sz * z, { rx: -PI / 2 }); dec(k, 2.7, 2.7, mix(c, 0x3a2418, .2), sx * x, .012, sz * z, { rx: -PI / 2 }); }
    // まん中の丸いマット（回る台のまわり）
    put(B.matte, new T.RingGeometry(4.9, 7.1, 48).rotateX(-PI / 2), lit(0x7a78bd), 0, .01, 0, { lo: 1, sh: false }); put(B.matte, new T.RingGeometry(7.1, 7.35, 48).rotateX(-PI / 2), lit(0xf0b83c), 0, .012, 0, { lo: 1, sh: false });
    for (let i = 0; i < 12; i++) { const a = i * PI / 6 + PI / 12; dec(i % 2 ? '*note' : '*star', .95, .95, lit(0xf2c854), Math.sin(a) * 6.1, .02, Math.cos(a) * 6.1, { rx: -PI / 2, ry: 0, rz: a + PI }); }

    // ===== 箱の壁（高さ 1.8）：板・色のふち・星のかざり・すみの柱 =====
    const woodT = woodMap();
    const RIM = [C.red, C.blu, C.yel, C.grn];   // 北・東・南・西
    for (let i = 0; i < 4; i++) at(0, 0, 0, -i * PI / 2, () => at(0, 0, -A - .4, 0, () => {
      const L = 2 * A + (i % 2 ? 0 : 1.6), col = RIM[i]; put(B.wood, new T.BoxGeometry(L, 1.7, .8).translate(0, .85, 0), 0xdcab6e, 0, 0, 0, { lo: .72, uv: [0, 0, 8, 1] });
      put(B.shiny, rbox(L + .1, .3, 1.04, .13, 1), col, 0, 1.56, 0, { lo: .9 }); put(B.shiny, rbox(L, .22, .14, .05), mix(col, 0x2a1408, .12), 0, 0, .44, { lo: .85 });
      for (let j = -3; j <= 3; j++) { const k = ['*star', '*heart', '*note', '*moon'][(j + 7 + i) % 4], c = HUE[(j + 9 + i * 3) % 8]; dec('*dot', 1.16, 1.16, C.crm, j * 6.1, .9, .412, { lo: 1 }); dec(k, .92, .92, c, j * 6.1, .9, .42, { lo: 1 }); }
      solid({ x: 0, z: 0, w: 2 * A + 1.6, d: .8, h: 1.8 });
    }));
    for (const [sx, sz, c] of [[1, -1, C.red], [-1, -1, C.grn], [1, 1, C.blu], [-1, 1, C.yel]]) at(sx * (A + .4), 0, sz * (A + .4), 0, () => { put(B.shiny, cyl(.72, .72, 2.1, 18), c); put(B.shiny, tor(.74, .1, 16, 5), C.gold, 0, 1.86, 0); put(B.shiny, ball(.66, 14, 8), mix(c, 0xffffff, .12), 0, 2.55, 0, { lo: .85 }); });

    // ===== 点対称に2つずつ（どの席から始めても同じになる） =====
    for (const s of [0, 1]) at(0, 0, 0, s * PI, () => {
      const D = s ? { t1: C.teal, t2: C.org, e1: C.pur, e2: C.yel, st: C.grn, ld: C.pnk, dom: [C.blu, C.pur, C.teal], cr: C.org } : { t1: C.blu, t2: C.red, e1: C.grn, e2: C.pnk, st: C.org, ld: C.pur, dom: [C.red, C.org, C.yel], cr: C.teal };
      // --- 高い所（2.4m）：積み木の塔2つと、せまい橋。柵はない ---
      at(8, 0, -12.5, 0, () => { cube(2.4, 1.2, 2.4, D.t1, ['い', 'ぺ', 'ツ', '3'], { top: false }); cube(2.4, 1.2, 2.4, D.t2, s ? ['え', 'お', 'か', 'A'] : ['あ', 'う', 'ん', 'B'], { y: 1.2, top: '*swirl' }); solid({ w: 2.4, d: 2.4, h: 2.4 }); });
      at(15.5, 0, -12.5, 0, () => {
        put(B.shiny, rbox(2.8, 1.25, 2.8, .1), D.e1); put(B.shiny, rbox(2.8, 1.15, 2.8, .1), D.e2, 0, 1.25, 0); put(B.matte, plane, lit(mix(D.e2, C.crm, .7)), 0, 2.408, 0, { rx: -PI / 2, s: [2.44, 2.44, 1], lo: 1, sh: false }); dec('*star', 1.7, 1.7, mix(D.e2, 0x20140a, .15), 0, 2.416, 0, { rx: -PI / 2 });
        around(2.8, 2.8, (x, z, a, i) => { if (i === 0) return; dec('*door', 1.24, 1.24, mix(D.e1, 0x140c20, .5), x, .6, z, { ry: a }); for (const q of [-.72, .72]) dec('*dot', .5, .5, C.crm, x + Math.cos(a) * q, 1.82, z - Math.sin(a) * q, { ry: a }); });
        solid({ w: 2.8, d: 2.8, h: 2.4 });
        // 旗：登れる所の目じるし（細いので当たりはない）
        put(B.shiny, cyl(.05, .05, 2.1, 8), C.gold, 1.26, 2.4, -1.26, { lo: 1 }); put(B.shiny, ball(.11, 10, 8), C.gold, 1.26, 4.55, -1.26); const fl = new T.Shape(); fl.moveTo(0, 0); fl.lineTo(1.15, .38); fl.lineTo(0, .76); put(B.shiny, new T.ExtrudeGeometry(fl, { depth: .04, bevelEnabled: false }), RIM[s ? 2 : 0], 1.26, 3.66, -1.28, { ry: PI * .8, lo: 1 });
      });
      // 橋：しま模様の板。下はくぐれる（2.1m）
      at(11.65, 0, -12.5, 0, () => {
        for (let i = 0; i < 10; i++) put(B.shiny, new T.BoxGeometry(.47, .14, 1.62).translate(0, .07, 0), i % 2 ? lit(C.crm) : lit(C.red), -2.21 + i * .491, 2.26, 0, { lo: .9 });
        for (const q of [-.72, .72]) { put(B.wood, rbox(4.9, .18, .16, .03), 0xc08a4c, 0, 2.09, q, { lo: .8 }); for (const e of [-1, 1]) put(B.wood, new T.BoxGeometry(.9, .12, .14), 0xb57e42, e * 2.13, 1.86, q, { rz: e * -.7, lo: 1 }); }
        solid({ w: 4.9, d: 1.6, y0: 2.1, h: 2.4, see: true });
      });
      // 道1：もっきんの坂（乗ると音が鳴る。game.js から離れていても、だれかが登ってくるのが聞こえる）
      const LEN = 6.6, SL = Math.atan2(2.4, LEN), BL = Math.hypot(2.4, LEN);
      at(15.5, 0, -11.1 + LEN / 2, 0, () => {
        const sh = new T.Shape(); sh.moveTo(-LEN / 2, 0); sh.lineTo(LEN / 2, 0); sh.lineTo(-LEN / 2, 2.32); const side = new T.ExtrudeGeometry(sh, { depth: .16, bevelEnabled: false }).rotateY(-PI / 2);
        for (const q of [-1.04, 1.2]) put(B.wood, side, 0xc48d4e, q, 0, 0, { lo: .8 }); put(B.wood, new T.ExtrudeGeometry(sh, { depth: 1.9, bevelEnabled: false }).rotateY(-PI / 2), 0x9c6a38, .95, -.05, 0, { lo: .7 });
        for (let i = 0; i < 9; i++) { const t = (i + .5) / 9, w = 2.44 - .3 * (1 - t), z = LEN / 2 - LEN * t, y = 2.4 * t, col = HUE[[0, 1, 2, 3, 4, 5, 6, 7, 0][i]]; put(B.shiny, rbox(w, .1, BL / 9 - .1, .04), col, 0, y - .1, z, { rx: SL, lo: .92 }); for (const e of [-1, 1]) put(B.shiny, cyl(.08, .05, .05, 6), C.gold, e * (w / 2 - .2), y - .01, z, { rx: SL, lo: 1, sh: false }); }
        const c = solid({ w: 2.4, d: LEN, h: 2.4, h1: 0 }, 1); c.xylo = 9;
      });
      // 道2：1.2m の積み木 → 塔へもう1回ジャンプ
      at(8, 0, -10.25, 0, () => { cube(2, 1.2, 2, D.st, ['1', '2', '3', '4'], { top: '*tri' }); solid({ w: 2, d: 2, h: 1.2 }); });
      // 道3：すみの はね台（トランポリン）
      at(18.5, 0, -16.9, 0, () => {
        put(B.shiny, tor(1.34, .13, 24, 6), C.blu, 0, .3, 0, { lo: .85 }); for (let i = 0; i < 8; i++) { const a = i * PI / 4 + .2; put(B.shiny, cyl(.075, .06, .3, 8), 0x8a92a8, Math.sin(a) * 1.34, 0, Math.cos(a) * 1.34); put(B.shiny, new T.BoxGeometry(.3, .15, .34).translate(0, .075, 0), C.yel, Math.sin(a) * 1.34, .28, Math.cos(a) * 1.34, { ry: a }); }
        put(B.matte, new T.CircleGeometry(1.3, 24).rotateX(-PI / 2), 0x3a3350, 0, .02, 0, { lo: 1, sh: false });
        const p = V3(0, 0, 0).applyMatrix4(W); pads.push({ x: p.x, z: p.z, k: 0, v: 0 }); round(0, 0, 1.42, .35, { bounce: 14 });
      });

      // --- 隠れる所（北西と南東のすみ。背の高い壁・1.2m の台・柱） ---
      at(-13.4, 0, -8.8, 0, () => {
        if (!s) for (let r = 0; r < 4; r++) for (let i = 0, x = -2.65; x < 2.6; i++) { const w = i === 0 && r % 2 ? .88 : Math.min(1.77, 2.65 - x), c = [C.red, C.yel, C.blu, C.grn][Math.floor(R(0, 4))]; put(B.shiny, rbox(w - .02, .55, .9, .035), c, x + w / 2, r * .55, 0, { lo: .86 }); if (r === 3) for (let k = 0; k < Math.round(w / .44); k++) for (const q of [-.22, .22]) put(B.shiny, cyl(.13, .13, .1, 9), c, x + .22 + k * .44, 2.2, q, { lo: 1 }); x += w; }   // ブロックの壁
        else for (let i = 0; i < 6; i++) { const c = HUE[[0, 2, 3, 5, 6, 1][i]], x = -2.2 + i * .88; put(B.matte, cyl(.43, .43, 1.72, 14), c, x, 0, 0, { lo: .78 }); put(B.matte, lathe([[.43, 1.72], [.36, 1.76], [.15, 2.24], [.1, 2.3], [0, 2.31]], 14), mix(c, 0x201010, .06), x, 0, 0, { lo: .9 }); for (const y of [.2, 1.42]) put(B.matte, cyl(.437, .437, .1, 14, true), mix(c, 0x140c10, .45), x, y, 0, { lo: 1 }); dec('*face', .56, .56, mix(c, 0x140c10, .6), x, .84, .436); dec('*face', .56, .56, mix(c, 0x140c10, .6), x, .84, -.436, { ry: PI }); }   // クレヨンの列
        solid({ w: 5.3, d: .9, h: 2.3 });
      });
      at(-9.2, 0, -16, s ? 0 : 0, () => {
        if (!s) {   // おもちゃの たいこ
          put(B.shiny, cyl(1.44, 1.44, 1.06, 28, true), C.red, 0, .07, 0, { lo: .82 }); put(B.matte, new T.CircleGeometry(1.42, 28).rotateX(-PI / 2), lit(0xe6cb92), 0, 1.19, 0, { lo: 1 }); dec('*star', 1.5, 1.5, 0xd8b878, 0, 1.2, 0, { rx: -PI / 2 });
          for (const y of [.1, 1.12]) put(B.shiny, tor(1.46, .1, 24, 5), C.gold, 0, y, 0, { lo: .9 }); for (let i = 0; i < 12; i++) { const a = i * PI / 6, e = i % 2 ? .27 : -.27; put(B.shiny, cyl(.035, .035, 1.08, 6), C.crm, Math.sin(a) * 1.47, .1, Math.cos(a) * 1.47, { ry: a, rz: e * 1.3, lo: 1 }); }
          round(0, 0, 1.5, 1.2);
        } else {   // 木の車
          put(B.shiny, rbox(3, .55, 1.5, .16, 2), C.blu, 0, .3, 0); put(B.shiny, rbox(1.9, .42, 1.36, .14, 2), lit(0xf6c63e), .05, .8, 0); for (const q of [-.69, .69]) for (const u of [-.42, .5]) put(B.matte, rbox(.68, .24, .03, .01), 0x6f8fae, u, .88, q); put(B.shiny, ball(.17, 10, 8), C.crm, -1.48, .56, -.45); put(B.shiny, ball(.17, 10, 8), C.crm, -1.48, .56, .45);
          for (const u of [-.92, .92]) for (const q of [-.8, .8]) { put(B.matte, cyl(.4, .4, .24, 18), 0x4a3a3a, u, .4, q - .12 * Math.sign(q) * 0, { rx: PI / 2, lo: 1 }); put(B.shiny, cyl(.2, .2, .28, 12), C.red, u, .4, q, { rx: PI / 2, lo: 1 }); } solid({ w: 3, d: 1.7, h: .86 }); solid({ x: .05, w: 1.8, d: 1.36, h: 1.22 });
        }
      });
      at(-17.4, 0, -15.6, 0, () => {
        if (!s) {   // わっかの塔
          put(B.shiny, lathe([[0, 0], [1.1, 0], [1.16, .1], [1.1, .22], [0, .24]], 24), C.crm); [[C.red, 1.1], [C.org, 1.0], [C.yel, .9], [C.grn, .79], [C.blu, .68]].forEach(([c, r], i) => put(B.shiny, tor(r - .24, .24, 20, 7), c, 0, .44 + i * .42, 0, { s: [1, .92, 1], lo: .8 })); put(B.shiny, cyl(.18, .18, 2.3, 12), C.wood, 0, .2, 0); put(B.shiny, ball(.36, 14, 10), C.pur, 0, 2.62, 0); round(0, 0, 1.05, .9); round(0, 0, .84, 1.75); round(0, 0, .5, 2.7);
        } else { cube(1.5, 1.3, 1.5, C.red, ['A', 'B', 'C', '*heart'], { top: false }); at(0, 1.3, 0, .32, () => cube(1.36, 1.3, 1.36, C.yel, ['*star', '1', '*note', 'ん'])); solid({ w: 1.6, d: 1.6, h: 2.6 }); }
      });
      // --- まん中のまわり：1.2m の積み木・ドミノ・ねかせたクレヨン（低い。撃ち合いのかくれ場所） ---
      at(6.9, 0, 6, .38, () => { cube(1.7, 1.2, 1.7, s ? C.pnk : C.teal, s ? ['ぺ', 'ん', 'ぺ', 'ん'] : ['ツ', 'お', '2', 'C']); solid({ w: 1.7, d: 1.7, h: 1.2 }); });
      at(3.6, 0, 9.2, 0, () => { for (let i = 0; i < 6; i++) { const x = -1.55 + i * .62, c = D.dom[i % 3]; put(B.shiny, rbox(.5, 1.2, .9, .07), c, x, 0, 0); for (const q of [-1, 1]) dec('*pips', .3, .96, C.crm, x, .6, q * .456, { ry: q > 0 ? 0 : PI }); } solid({ w: 3.6, d: .9, h: 1.2 }); });
      at(10.7, 0, 1.5, 0, () => { put(B.matte, cyl(.42, .42, 3.7, 16).rotateX(PI / 2), D.cr, 0, .42, -2.2, { lo: .8 }); put(B.matte, lathe([[.42, 0], [.34, .05], [.14, .5], [.09, .56], [0, .57]], 16).rotateX(PI / 2), mix(D.cr, 0x201010, .06), 0, .42, 1.5, { lo: .8 }); for (const z of [-1.9, 1.05]) put(B.matte, cyl(.428, .428, .16, 16, true).rotateX(PI / 2), mix(D.cr, 0x140c10, .45), 0, .42, z, { lo: 1 }); solid({ x: 0, z: -.1, w: .84, d: 4.2, h: .84 }); });
    });

    // ===== 箱の外：子供部屋（大きいおもちゃ）。遠いので、あらい形 =====
    room({ B, plane, around }, -2.4);
    // ふた：北のうしろに開いて立っている
    at(0, 1.2, -A - 1.6, 0, () => {
      const tilt = { rx: -.16 }, on = (b, g, c, x, y, z, o) => { const q = V3(0, y, z).applyAxisAngle(V3(1, 0, 0), -.16); put(b, g, c, x, q.y, q.z, Object.assign({ rx: -.16 }, o)); };
      put(B.lid, new T.BoxGeometry(45, 15, .8).translate(0, 7.5, 0), 0xdca968, 0, 0, 0, Object.assign({ lo: .9, uv: [0, 0, 6, 5] }, tilt)); for (const [w, h, x, y] of [[46.4, 1.1, 0, 0], [46.4, 1.1, 0, 14.2]]) on(B.far, rbox(w, h, 1.3, .2), C.red, x, y, 0, { lo: .95 }); for (const x of [-22.7, 22.7]) on(B.far, rbox(1.1, 15, 1.3, .2), C.red, x, .1, 0, { lo: .95 });
      for (let i = 0; i < 6; i++) { const col = [C.red, C.org, C.yel, C.grn, C.blu, C.pur][i], x = (i - 2.5) * 5.7; for (const [k, c, z, sc] of [[0, mix(col, 0x2a1408, .72), .44, 1.0], [1, col, .47, 1]]) on(B.dec, plane, c, x + (k ? 0 : .22), 7.9 - (k ? 0 : .22), z, { s: [6.4 * sc, 9.6 * sc, 1], lo: 1, uv: [(92 + i * 168 - 84) / 1024 + .002, .752, (92 + i * 168 + 84) / 1024 - .002, .998] }); }
      for (const [x, y, c, k, q] of [[-19.6, 11.6, C.yel, '*star', 3.4], [19.6, 11.6, C.pnk, '*heart', 3.2], [-19.4, 4, C.blu, '*moon', 3], [19.4, 4, C.teal, '*note', 3.2]]) on(B.dec, plane, c, x, y, .45, { s: [q, q, 1], lo: 1, uv: cell(k) });
    });

    // ===== まとめる =====
    const mats = { shiny: STD({ roughness: .42 }), matte: STD({ roughness: .86 }), wood: STD({ roughness: .72, map: woodT }), dec: STD({ roughness: .7, map: decT, transparent: true, depthWrite: false, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), floor: STD({ roughness: .95, map: matT }), far: STD({ roughness: .8 }) }; mats.lid = mats.wood;
    for (const k of ['floor', 'shiny', 'matte', 'wood', 'lid', 'far', 'dec']) for (const b of k === 'shiny' ? split(B[k]) : [B[k]]) { const m = mesh(b, mats[k], { recv: k !== 'far' && k !== 'lid' }); if (m) { m.name = 'toy-' + k; root.add(m); } }

    // ===== まん中：ゆっくり回るオルゴールの台 =====
    const q = bag(true), disc = new T.Group(); disc.name = 'toy-disc'; root.add(disc); const RD = 4.8, HD = .35;
    for (let i = 0; i < 16; i++) put(q, new T.CircleGeometry(RD - .16, 3, i * PI / 8, PI / 8).rotateX(-PI / 2), lit(i % 2 ? 0xae94d6 : 0xe6ca8e), 0, HD, 0, { lo: 1 });
    put(q, new T.RingGeometry(1.42, 1.62, 32).rotateX(-PI / 2), lit(0xf0b83c), 0, HD + .008, 0, { lo: 1, sh: false }); put(q, cyl(RD, RD, HD - .06, 48, true), C.pur, 0, 0, 0, { lo: .7 }); put(q, tor(RD - .07, .09, 48, 5), C.gold, 0, HD - .06, 0, { lo: .85 }); for (let i = 0; i < 24; i++) { const a = i * PI / 12; put(q, ball(.085, 6, 4), i % 2 ? C.crm : C.gold, Math.sin(a) * RD, .16, Math.cos(a) * RD, { lo: 1, sh: false }); }
    // まん中の柱：段のついた台・しまのねじり棒・大きい星
    put(q, lathe([[.98, 0], [.98, .16], [.84, .22], [.84, .5], [.7, .58], [.42, .66], [.3, .8], [0, .8]], 24), C.navy, 0, HD, 0, { lo: .85 }); for (const [r, y] of [[.95, .19], [.8, .53]]) put(q, tor(r, .05, 24, 6), C.gold, 0, HD + y, 0, { lo: 1 }); for (let i = 0; i < 8; i++) { const a = i * PI / 4; put(q, new T.ShapeGeometry(starS(.14, .065)), C.gold, Math.sin(a) * .85, HD + .36, Math.cos(a) * .85, { ry: a, lo: 1, sh: false }); }
    { const g = new T.CylinderGeometry(.27, .27, 1.7, 14, 16, true).translate(0, .85, 0).toNonIndexed(), P = g.attributes.position; put(q, g, (p, i) => { const k = Math.floor(i / 2) * 6, y = (P.getY(k) + P.getY(k + 1) + P.getY(k + 2)) / 3, a = Math.atan2((P.getX(k) + P.getX(k + 1) + P.getX(k + 2)), (P.getZ(k) + P.getZ(k + 1) + P.getZ(k + 2))); const t = ((a / (2 * PI) * 2 + y * 1.5) % 1 + 1) % 1; return t < .5 ? C.red : C.crm; }, 0, HD + .72, 0, { lo: .92 }); }
    put(q, lathe([[0, 0], [.36, .02], [.4, .12], [.3, .22], [.14, .28], [0, .28]], 18), C.gold, 0, HD + 2.36, 0, { lo: .9 }); put(q, starG(.72, .34, .2), 0xf3bd34, 0, HD + 3.2, 0, { lo: .84 }); put(q, ball(.16, 10, 8), C.red, 0, HD + 3.2, .14, { lo: 1 }); put(q, ball(.16, 10, 8), C.red, 0, HD + 3.2, -.14, { lo: 1 });
    // 木馬3つ：いっしょに回る、低いかくれ場所（乗れる）
    const parts = [0, 1, 2, 3].map(i => ({ x: 0, z: 0, w: 2 * RD * Math.cos(PI / 8), d: 2 * RD * Math.sin(PI / 8), yaw: i * PI / 4, h: HD, y0: 0 })); parts.push({ x: 0, z: 0, w: 1.5, d: 1.5, h: .9, y0: 0 }, { x: 0, z: 0, w: .8, d: .8, h: 4.3, y0: 0, see: true });
    [[C.pnk, C.pur], [0x7fb0de, C.navy], [C.yel, C.brn]].forEach(([c, d], i) => {
      const a = i * 2 * PI / 3, x = Math.sin(a) * 3.3, z = Math.cos(a) * 3.3, w = W; W = new T.Matrix4().makeRotationY(a + PI / 2).setPosition(x, HD, z);   // 頭は進む向き（+z）
      const e = (r, px, py, pz, s, k = c, o) => put(q, r < .06 ? ball(r, 6, 4) : r < .2 ? ball(r, 8, 5) : ball(r, 10, 7), k, px, py, pz, Object.assign({ s, lo: .82, sh: r > .2 }, o));
      put(q, rbox(.86, .1, 1.86, .05), C.gold); e(.5, 0, .66, -.02, [.8, .7, 1.45], c, { geo: 1 }); put(q, rbox(.66, .1, .74, .05, 2), C.red, 0, .93, -.08); put(q, tor(.33, .05, 14, 5), C.gold, 0, .97, -.08, { s: [1, 1, 1.12], lo: 1 });
      e(.3, 0, 1, .66, [.72, 1.35, .82], c, { rx: .5 }); e(.27, 0, 1.3, .93, [.72, .72, 1.3], c, { rx: .35 }); for (const s of [-1, 1]) { e(.045, s * .175, 1.36, .98, 1, 0x2a1a24); put(q, cyl(.07, .01, .2, 6), c, s * .1, 1.45, .74, { lo: 1 }); for (const [pz, r] of [[.5, .35], [-.55, -.35]]) { put(q, cyl(.085, .11, .52, 8), c, s * .24, .12, pz + r * .55, { rx: -r, lo: .85 }); put(q, cyl(.105, .105, .1, 8), d, s * .24, .09, pz + r * .6, { lo: 1 }); } }
      for (let j = 0; j < 5; j++) e(.13, 0, 1.5 - j * .13, .66 - j * .09, [.6, 1, 1], d); e(.17, 0, .72, -.86, [.7, 1.7, .8], d, { rx: -.6 });
      W = w; parts.push({ x, z, w: .84, d: 1.86, yaw: a + PI / 2, h: 1.32, y0: 0, see: true });
    });
    const dm = mesh(q, mats.shiny); disc.add(dm);

    // はね台の布：ふむと へこんで、はね返る（1つずつ動く）
    const pg = (() => { const b = bag(), g = new T.CircleGeometry(1.24, 24, 0, 2 * PI).rotateX(-PI / 2); put(b, g, lit(0x3f86d8), 0, 0, 0, { lo: 1 }); put(b, new T.RingGeometry(.98, 1.08, 24).rotateX(-PI / 2), lit(C.crm), 0, .008, 0, { lo: 1 }); put(b, new T.ShapeGeometry(starS(.74, .33)).rotateX(-PI / 2), lit(0xf6c63e), 0, .012, 0, { lo: 1 }); return b; })();
    for (const p of pads) { p.m = mesh(pg, mats.matte); p.m.position.set(p.x, .345, p.z); root.add(p.m); }
    const ramps = cols.filter(c => c.xylo), on = new Map(); let mv = null;
    return { root, cols, pads, disc,
      enter() { mv = K.mover({ x: 0, y: 0, z: 0, yaw: 0, parts, mesh: disc }); on.clear(); }, leave() { if (mv) mv.remove(); mv = null; root.add(disc); },
      // t：試合の始めからの秒（通信では、みんな同じ時計）。回る台の角度は t だけで決める
      tick(dt, t) {
        if (mv) { const a = (t * K.spin) % (2 * PI), d = ((a - mv.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; mv.set(0, 0, 0, mv.yaw + d, Math.abs(d) > .25); }
        for (const f of K.fighters()) {
          const s = on.get(f) || { y: f.pos.y, i: -1 }, y = f.pos.y; on.set(f, s); if (!f.alive) { s.i = -1; continue; }
          for (const p of pads) if (Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < 1.5 && s.y < .7 && y - s.y > .08) { p.v = -7; K.sfx('hane', f, .9); }
          let i = -1; for (const c of ramps) { const dx = f.pos.x - c.cx, dz = f.pos.z - c.cz, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c; if (Math.abs(lx) > c.hw || Math.abs(lz) > c.hd) continue; const k = clamp((c.hd - lz) / (2 * c.hd), 0, .999); if (y - 2.4 * k < .25) i = Math.floor(k * c.xylo); }
          if (i >= 0 && i !== s.i) K.sfx('xylo' + i, f, .7); s.i = i; s.y = y;
        }
        for (const p of pads) { p.v += (-p.k * 240 - p.v * 7) * dt; p.k += p.v * dt; p.m.position.y = .345 + Math.max(-.26, p.k * .8); p.m.scale.y = 1; }
      } };
  }
  const pads = [];

  // ===== 2 番：おもちゃの山（形は js/stage2.js） =====
  const feltMap = () => feltT0 || (feltT0 = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#f4f4f4'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const k = Math.random(); x.strokeStyle = k < .5 ? `rgba(0,0,0,${.02 + Math.random() * .035})` : `rgba(255,255,255,${.1 + Math.random() * .2})`; const a = Math.random() * 7, l = 3 + Math.random() * 6, u = Math.random() * w, v = Math.random() * h; x.beginPath(); x.moveTo(u, v); x.lineTo(u + Math.cos(a) * l, v + Math.sin(a) * l); x.stroke(); } }, [1, 1]));
  const MT = window.StageKit2({ T, V3, K, C, HUE, mix, lit, rbox, cyl, ball, lathe, tor, starS, bag, put, mesh, split, at, STD, tools, room, woodMap, feltMap, clamp });
  // 舞台の表（末尾に足すだけ）。at：始まりの場所（なければ今までと同じ）・cer：表彰の場所・up：高い所と、そこへ上がる道（CPU 用）
  const LIST = [
    { id: 'desk', n: 'つくえの上', note: '麻雀牌・えんぴつ・積み木がならぶ、いつもの舞台', sky: 0xf1dfc2, map: '#c99f68', chests: [[-12, 2], [11, -1], [1, -6], [-5, 18], [17, -18], [-17, -13], [14, -8], [-10, 11], [6, -12], [13, 11]] },
    { id: 'toy', n: 'おもちゃ箱', note: 'まん中が ゆっくり回る。坂・積み木・はね台で 高い橋へ', sky: 0xbfe0ea, map: '#b9b48c', chests: [[11.65, -12.5], [-11.65, 12.5], [-13.6, -13.2], [13.6, 13.2], [19.6, -2.5], [-19.6, 2.5], [2, -14], [-2, 14]], cer: [0, 13], make: toybox,
      // up：[場所の四角 x0,z0,x1,z1]・ways：上がる道（順に通る点。jump：そこで跳ぶ）
      up: [0, 1].map(s => { const k = s ? -1 : 1, r = [6.8, -13.9, 16.9, -11.1].map(v => v * k); return { box: [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])], ways: [[[15.5, -3.6], [15.5, -12.2]], [[8, -8.4], [8, -10.2, 1], [8, -12.4, 1]], [[18.5, -16.9], [16, -13]]].map(w => w.map(p => [p[0] * k, p[1] * k, p[2]])) }; }) },
    // cer：表彰の場所 [x, z, 床の高さ, 立つ所]・seats：始まりの場所（席ごと）・bound：柵（四角でない）・chests の3つ目は高さ、4つ目は出やすさ
    { id: 'mount', n: 'おもちゃの山', note: '高さ8mの山。頂上に立つと 技ゲージが はやくたまる', sky: 0xbfe0ea, map: '#5d9c98', hue: [[0, 0x4f9fcb], [.6, 0x4f9fcb], [1.3, 0x86bf68], [3.6, 0xe99a4e], [5.9, 0xf0c64c], [8.3, 0xd8503f], [9.8, 0xf7e7a0]], make: MT.mount, nav: true, king: { x: 0, z: 0, y: 8.65, r: 1.8 }, bound: MT.bound, seats: MT.seats, cer: [0, 0, 8.3, { 1: [[0, 0]], 2: [[-.72, 0], [.72, 0]], L: [[-2.5, -.9], [2.5, -.9], [-3.9, -1.5], [3.9, -1.5]], z: 4.6 }], chests: [[0, 0, 8.65, 3], ...MT.two(141, 10, 3.6), ...MT.two(218.5, 5.15, 5.9), ...MT.two(33, 14.9, 0), ...MT.two(68, 18.6, 1.3), [0, 0, 0, 1.5]] },
  ];
  return { LIST, mt: MT, make: i => { pads.length = 0; return LIST[i].make(); } };
};
