// ペンペン ジオラマバトルアリーナ：武器のひな形（部品キット）
// 武器は部品（刃・つば・柄・柄頭・盾）の組み合わせで作る。部品の形・飾り・色を「レシピ」で変えると、別の武器になる
// ペンペンマーク（お腹のチューリップ）は、片手剣はつばの真ん中、盾は真ん中、大剣は刃の根元のメダル（宝石）、双剣は刃の根元の金の王冠に入れて「ペンペンの武器」だとわかるようにする
// 座標：武器は z が刃の向き（手で持つところが 0 付近）、y が刃の幅の向き、x が刃の面の向き。盾は x 横・y 上・z 前
window.WeaponKit = function (L) {
  const { THREE, toonMat, outlineM, SHARED, TULIP, shadowOf, shadowMesh } = L;
  const K2 = window.WeaponKit2 ? window.WeaponKit2(L) : null;   // 作り直した武器の形（js/weapons2.js）。レシピの kit に作り方の名前を書く

  // ----- 材質：c 色、sh 影の色（掛け算）、gl つや、sp つやの色、glow 自分で光る（影でも暗くならない） -----
  const MC = {};
  function mat(m) {
    const k = JSON.stringify(m);
    if (!MC[k]) { MC[k] = toonMat(m.c, { shade: m.sh, gloss: m.gl, spec: m.sp, tint: m.glow ? m.c : 0, opacity: m.op }); SHARED.add(MC[k]); }
    return MC[k];
  }
  const MAT = {
    steel: { c: 0xd5dde8, sh: 0x8c99b6, gl: 1 },
    gunmetal: { c: 0xaab6c9, sh: 0x7d89a8, gl: 1 },
    ink: { c: 0x2a2430, sh: 0xffffff },   // 輪郭線と同じくらいの黒（平らな部品のふちに使う）
    edge: { c: 0xf8fbff, sh: 0xaab6d0, gl: 1 },
    groove: { c: 0x76839c, sh: 0x9aa4c0, gl: .5 },
    dark: { c: 0x4e5568, sh: 0x9aa2c2, gl: .8 },
    silver: { c: 0xe9eef6, sh: 0x9fb0cc, gl: 1 },
    bsteel: { c: 0x8fb0d8, sh: 0x93a6cc, gl: 1, sp: 0xf4fbff },
    gold: { c: 0xf5c330, sh: 0xd99a5a, gl: .9, sp: 0xfff4c8 },
    goldL: { c: 0xffdc5a, sh: 0xe0a860, gl: .9, sp: 0xfffbe0 },
    goldD: { c: 0xd9a21e, sh: 0xc98a4a, gl: .9, sp: 0xfff0b0 },
    leather: { c: 0x6a3d22, sh: 0xb39a8a },
    strap: { c: 0x3a2418, sh: 0xb0a098 },
    sapphire: { c: 0x3f8cff, sh: 0x6a78c8, gl: 1, sp: 0xeaf6ff },
    navy: { c: 0x2c4f90, sh: 0xa8b4d8, gl: .3 },
    // 炎
    ember: { c: 0x8e2a1c, sh: 0xb07a7a, gl: .6, sp: 0xffc890 },
    fire: { c: 0xf2501e, sp: 0xffb070, glow: 1 },
    blaze: { c: 0xffa23a, glow: 1 },
    lava: { c: 0xffdc6a, glow: 1 },
    iron: { c: 0x3c3438, sh: 0xa89aa8, gl: .7, sp: 0xffd0a0 },
    ruby: { c: 0xf0352c, sh: 0xa05a6a, gl: 1, sp: 0xffe2d8 },
    crimson: { c: 0xa3261b, sh: 0xb28a90, gl: .35 },
    wrapR: { c: 0x2e1a1c, sh: 0xb0a0a8 },
    // 氷
    frost: { c: 0xc4ecff, sh: 0x93b8e6, gl: 1 },
    rime: { c: 0xffffff, sh: 0xb9d2f0, gl: 1 },
    rune: { c: 0x3a8ff0, glow: 1 },
    ice: { c: 0xa6e2ff, sh: 0x86b4e4, gl: 1, sp: 0xffffff },
    aqua: { c: 0x47d0ff, sh: 0x6aa0d8, gl: 1, sp: 0xf0fdff },
    glacier: { c: 0x3f9bd8, sh: 0xa6bfe0, gl: .4 },
    wrapB: { c: 0x22355a, sh: 0xa8b0cc },
    // 雷
    storm: { c: 0x34303f, sh: 0xa49cbc, gl: .8, sp: 0xfff2a8 },
    volt: { c: 0xffe12e, glow: 1 },
    voltL: { c: 0xfff7b0, glow: 1 },
    amethyst: { c: 0x9a5cff, sh: 0x8a6ac8, gl: 1, sp: 0xf4eaff },
    wrapV: { c: 0x2c2440, sh: 0xaaa0c4 },
    violet: { c: 0x5b3aa6, sh: 0xa49ac8, gl: .4 },
    // 風
    plume: { c: 0xeefaf4, sh: 0xa6cdbf, gl: 1 },
    mint: { c: 0x8ee8c2, sh: 0x86c4ae, gl: 1, sp: 0xf0fff8 },
    gust: { c: 0xc4ffe2, glow: 1 },
    gale: { c: 0x6fefb4, glow: 1 },
    emerald: { c: 0x22c47a, sh: 0x5aa08a, gl: 1, sp: 0xe8fff4 },
    wrapG: { c: 0x1f4a3e, sh: 0xa8c0b8 },
    // 銃（光の弾。なし＝水色）
    plasma: { c: 0x6fd8ff, glow: 1 },
    scopeN: { c: 0x1f2f52, sh: 0xa0acd0, gl: .8, sp: 0xdfe8ff },   // スナイパーのスコープの筒（こい紺）
    bore: { c: 0x262c3e, sh: 0xa8b0cc, gl: .4 },                   // ロケットランチャーの噴射口の中（暗い）
    // 闇（2027-01-01）
    moon: { c: 0xeee6ff, sh: 0x9a86d0, gl: 1, sp: 0xffffff },
    night: { c: 0x3b2b66, sh: 0xa89cc8, gl: .7, sp: 0xd8c4ff },
    abyss: { c: 0x6a35cc, sh: 0x7a5ac0, gl: 1, sp: 0xecdcff },
    gloom: { c: 0xb45cff, glow: 1 },
    // 光
    pearl: { c: 0xfbf7ec, sh: 0xc9bea4, gl: 1, sp: 0xffffff },
    lumen: { c: 0xffe98a, glow: 1 },
    lumenW: { c: 0xfffbe0, glow: 1 },
    topaz: { c: 0xffb21e, sh: 0xc88a4a, gl: 1, sp: 0xfff6d8 },
    wrapL: { c: 0x5a4220, sh: 0xc0b098 },
  };

  // ----- 形を作る道具 -----
  const T = THREE, V2 = (x, y) => new T.Vector2(x, y);
  // 縦横に並んだ点（rows[i][j] = [x, y, z]）から面を作る。長さ方向はなめらか、列の境目はかどになる
  function grid(rows, flip) {
    const nJ = rows[0].length, pos = [], idx = [];
    for (const r of rows) for (const q of r) pos.push(q[0], q[1], q[2]);
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < nJ - 1; j++) {
      const a = i * nJ + j, b = a + 1, c = a + nJ + 1, d = a + nJ;
      if (flip) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g.toNonIndexed();
  }
  function tris(list) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flat(), 3)); g.computeVertexNormals(); return g; }
  // 2D の道（M・L・Q・C の命令）を点の列にする
  function path(cmds, div = 8) {
    const p = new T.Path();
    for (const [k, ...a] of cmds) {
      if (k === 'M') p.moveTo(a[0], a[1]); else if (k === 'L') p.lineTo(a[0], a[1]);
      else if (k === 'Q') p.quadraticCurveTo(a[0], a[1], a[2], a[3]); else if (k === 'C') p.bezierCurveTo(a[0], a[1], a[2], a[3], a[4], a[5]);
    }
    return clean(p.getPoints(div).map(v => [v.x, v.y]));
  }
  function clean(pts) { const o = []; for (const q of pts) { const l = o[o.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-5) o.push(q); } const f = o[0], e = o[o.length - 1]; if (o.length > 2 && Math.hypot(f[0] - e[0], f[1] - e[1]) < 1e-5) o.pop(); return o; }
  // 右半分（下の真ん中 → 右 → 上の真ん中）を左右対称にする
  function sym(half) { return clean(half.concat(half.slice(1, -1).reverse().map(([x, y]) => [-x, y]))); }
  const mirror = pts => pts.map(([x, y]) => [-x, y]);
  const shape = (pts, holes) => { const s = new T.Shape(pts.map(([x, y]) => V2(x, y))); if (holes) for (const h of holes) s.holes.push(new T.Path(h.map(([x, y]) => V2(x, y)))); return s; };
  const xf = (pts, sx, sy, ox = 0, oy = 0) => pts.map(([x, y]) => [x * sx + ox, y * sy + oy]);
  // 形を内側へ d だけ縮める（盾のふち取り用）
  function inset(pts, d) {
    const n = pts.length; let A = 0;
    for (let i = 0; i < n; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n]; A += x1 * y2 - x2 * y1; }
    const sg = A > 0 ? 1 : -1;
    const out = pts.map((p, i) => {
      const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      const e1 = [p[0] - a[0], p[1] - a[1]], e2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
      const n1 = [-e1[1] / l1 * sg, e1[0] / l1 * sg], n2 = [-e2[1] / l2 * sg, e2[0] / l2 * sg];
      let m = [n1[0] + n2[0], n1[1] + n2[1]]; const lm = Math.hypot(...m) || 1; m = [m[0] / lm, m[1] / lm];
      const k = d / Math.max(.45, m[0] * n1[0] + m[1] * n1[1]);
      return [p[0] + m[0] * k, p[1] + m[1] * k];
    });
    return untangle(out);
  }
  // 縮めたときにできる小さな輪（線の交差）を切り取る
  function untangle(p) {
    const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let it = 0; it < 40; it++) {
      const n = p.length; let hit = null;
      for (let i = 0; i < n && !hit; i++) for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const a = p[i], b = p[(i + 1) % n], c = p[j], e = p[(j + 1) % n];
        const d1 = cr(a, b, c), d2 = cr(a, b, e), d3 = cr(c, e, a), d4 = cr(c, e, b);
        if (d1 * d2 < 0 && d3 * d4 < 0) { const t = d3 / (d3 - d4); hit = [i, j, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]]; break; }
      }
      if (!hit) break;
      const [i, j, X] = hit;
      p = j - i <= n / 2 ? p.slice(0, i + 1).concat([X], p.slice(j + 1)) : [X].concat(p.slice(i + 1, j + 1));
    }
    return p;
  }
  // 押し出し。extYZ：横から見た形を刃の面の向き（x）に厚み d で押し出す（中心が x=0）。extXY：盾用（z の z0 から前へ d）
  // ふた（表と裏の平らな面）の頂点に印 cap=1 をつけておく。輪郭線を太らせるとき、ふたは面の向きにだけ動かす
  // （ふたの三角形には極細のものがあり、横に動かすと裏返って黒い線が出るため）
  const EXT = (s, d, bev, curve) => {
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev * .8, bevelSegments: 1, curveSegments: curve || 6 });
    const n = g.attributes.position.count, c = new Float32Array(n), lid = g.groups[0];
    c.fill(1, lid.start, lid.start + lid.count); g.setAttribute('cap', new T.BufferAttribute(c, 1)); return g;
  };
  const YZ = new T.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
  function extYZ(pts, d, bev = .007, holes) { const g = EXT(shape(pts, holes), d, bev); g.translate(0, 0, -d / 2); g.applyMatrix4(YZ); return g; }
  function extXY(pts, z0, d, bev = .006, holes) { const g = EXT(shape(pts, holes), d, bev); g.translate(0, 0, z0); return g; }
  // ろくろ（回転体）：prof = [[半径, 高さ], ...]。高さが武器の z になる
  function lathe(prof, seg = 14) {
    if (prof[prof.length - 1][1] < prof[0][1]) prof = prof.slice().reverse();   // 下から上へ並べる（面が外を向くように）
    const g = new T.LatheGeometry(prof.map(([r, h]) => V2(Math.max(1e-4, r), h)), seg); g.rotateX(Math.PI / 2); return g;
  }
  // 六角の結晶。根元 (0,0,0) から +z へ長さ len
  function crystal(len, r) { const g = new T.LatheGeometry([V2(1e-4, 0), V2(r, r * 1.2), V2(r, len - r * 2.2), V2(1e-4, len)], 6).toNonIndexed(); g.rotateX(Math.PI / 2); g.deleteAttribute('normal'); g.computeVertexNormals(); return g; }
  // 角：3点（根元・曲がり・先）を通る曲線に沿って、だんだん細くなる丸い棒（ペンペンの角と同じ形の考え方）
  function hornGeo(a, b, c, r0, r1 = .002, seg = 10, rad = 8) {
    const P = (t, k) => (1 - t) * (1 - t) * a[k] + 2 * (1 - t) * t * b[k] + t * t * c[k];
    const D = (t, k) => 2 * (1 - t) * (b[k] - a[k]) + 2 * t * (c[k] - b[k]);
    const rows = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, p = [0, 1, 2].map(k => P(t, k)), tg = new T.Vector3(...[0, 1, 2].map(k => D(t, k))).normalize();
      const n1 = new T.Vector3(1, 0, 0).cross(tg).normalize(), n2 = tg.clone().cross(n1).normalize(), r = r0 + (r1 - r0) * Math.pow(t, 1.15), row = [];
      for (let j = 0; j <= rad; j++) { const q = j / rad * Math.PI * 2, cx = Math.cos(q) * r, sy = Math.sin(q) * r; row.push([p[0] + n1.x * cx + n2.x * sy, p[1] + n1.y * cx + n2.y * sy, p[2] + n1.z * cx + n2.z * sy]); }
      rows.push(row);
    }
    const cap = [], r0w = rows[0]; for (let j = 1; j < rad - 1; j++) cap.push(r0w[0], r0w[j + 1], r0w[j]);
    return [grid(rows, true), tris(cap)];
  }
  // 向きをそろえて置く：dir の向きへ、pos の位置に
  function place(g, pos, dir, spin = 0) {
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...dir).normalize());
    const m = new T.Matrix4().compose(new T.Vector3(...pos), q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), spin)), new T.Vector3(1, 1, 1));
    return g.applyMatrix4(m);
  }
  const ball = (r, sx = 1, sy = 1, sz = 1, seg = 10) => { const g = new T.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)); g.scale(sx, sy, sz); return g; };
  const at = (g, x, y, z) => { g.translate(x, y, z); return g; };

  // ペンペンマーク（チューリップ）の輪郭。高さ1・中心が原点、上に3つのとがり
  const MARK = (() => {
    const c = .3798, h = .2772, all = TULIP.map(([x, y]) => [x / h, (y - c) / h]);
    // 点を間引く（とがりと谷は残す）。軽くするため
    const right = all.filter((p, i) => i === 0 || i === all.length - 1 || i % 2 === 0 || (all[i - 1] && all[i + 1] && (p[1] - all[i - 1][1]) * (all[i + 1][1] - p[1]) < 0));
    return clean(right.concat(right.slice(1, -1).reverse().map(([x, y]) => [-x, y])));
  })();

  // ----- 部品 -----
  // 刃：根元(s=0)から先(s=1)へ、断面（中央のしのぎ＋刃先の面取り）を並べる。w(s, 上=1/下=-1)：半分の幅、th(s)：半分の厚み
  function blade(p) {
    const N = p.seg || 40, R = [];
    const A = s => { const wT = Math.max(0, p.w(s, 1)), wB = Math.max(0, p.w(s, -1)), tr = Math.max(0, p.th(s)); return { z: p.z0 + s * p.len, wT, wB, tr, tb: tr * .42, bT: Math.min(p.bev, wT * .5), bB: Math.min(p.bev, wB * .5) }; };
    for (let i = 0; i <= N; i++) { const a = A(i / N); R.push([[0, a.wT, a.z], [a.tb, a.wT - a.bT, a.z], [a.tr, 0, a.z], [a.tb, a.bB - a.wB, a.z], [0, -a.wB, a.z], [-a.tb, a.bB - a.wB, a.z], [-a.tr, 0, a.z], [-a.tb, a.wT - a.bT, a.z]]); }
    const flat = [], edge = [];
    for (let k = 0; k < 8; k++) (k === 0 || k === 3 || k === 4 || k === 7 ? edge : flat).push(grid(R.map(r => [r[k], r[(k + 1) % 8]])));
    const cap = [], r0 = R[0]; for (let k = 1; k < 7; k++) cap.push(r0[0], r0[k], r0[k + 1]); flat.push(tris(cap));
    return { flat, edge, at: A };
  }
  // 刃の面に沿って貼る細い帯（樋・光る線）。f(s)：半分の幅
  function inlay(B, s0, s1, f, n = 40) {
    const out = [];
    for (const side of [1, -1]) {
      const rows = [];
      for (let i = 0; i <= n; i++) {
        const s = s0 + (s1 - s0) * i / n, a = B.at(s), h = Math.max(0, Math.min(f(s), a.wT - a.bT - .003, a.wB - a.bB - .003));
        const X = y => side * (a.tr - (a.tr - a.tb) * Math.abs(y) / Math.max(1e-4, y >= 0 ? a.wT - a.bT : a.wB - a.bB) + .0022);
        rows.push([[X(h), h, a.z], [X(0), 0, a.z], [X(-h), -h, a.z]]);
      }
      out.push(grid(rows, side < 0));
    }
    return out;
  }
  // 刃の形（幅の変わり方）
  const ogive = (s, from) => s < from ? 1 : Math.pow(Math.max(0, Math.cos((s - from) / (1 - from) * Math.PI / 2)), .85);
  const PROF = {
    // まっすぐ：根元から少しずつ細く、先は丸みのある三角
    straight: o => (s, side) => o.w * (1 - .14 * s) * ogive(s, 1 - o.tip),
    // 炎：上と下で半拍ずらした波。波の山は先へ向かってとがる（火の舌のように）
    flame: o => (s, side) => {
      // 1つの波：ゆっくりふくらんで、先でとがり、すっと引く（0〜1）
      const u = s * o.waves + (side > 0 ? .1 : .6), f = u - Math.floor(u);
      const wave = f < .7 ? Math.pow(f / .7, 1.7) : 1 - Math.pow((f - .7) / .3, .55);
      const k = Math.min(1, s / .1) * (1 - Math.max(0, (s - .74) / .26));
      return o.w * (1 - .12 * s) * (1 + o.amp * (wave - .4) * k) * ogive(s, 1 - o.tip);
    },
    // 結晶：ところどころ段のついた角ばった幅、先は長くまっすぐにとがる
    crystal: o => (s, side) => {
      const st = o.steps || (side > 0 ? [[.16, .3], [.46, .2]] : [[.28, .25], [.58, .16]]);
      let w = o.w * (1 - .1 * s);
      for (const [a, h] of (o.steps ? st[side > 0 ? 0 : 1] : st)) if (s > a && s < a + .07) w *= 1 + h * (1 - (s - a) / .07);
      const t0 = 1 - o.tip; return s < t0 ? w : w * Math.max(0, 1 - (s - t0) / o.tip);
    },
  };
  // 刃の面に貼る細い線（溶岩のひびなど）。lines：[[s, f], ...] の折れ線（s：根元0→先1、f：幅の中の位置 -1〜1）。w：線の太さ
  function veins(B, len, lines, w) {
    const out = [];
    const surf = (s, y, side) => {
      const a = B.at(Math.max(0, Math.min(1, s))), W = y >= 0 ? a.wT - a.bT : a.wB - a.bB, yy = Math.max(-W + .003, Math.min(W - .003, y));
      return [side * (a.tr - (a.tr - a.tb) * Math.abs(yy) / Math.max(1e-4, W) + .0024), yy, a.z];
    };
    for (let line of lines) {
      if (line[line.length - 1][0] < line[0][0]) line = line.slice().reverse();
      const pts = line.map(([s, f]) => { const a = B.at(s); return [s, f * (f >= 0 ? a.wT - a.bT : a.wB - a.bB)]; }), n = pts.length;
      for (const side of [1, -1]) {
        const rows = pts.map((p, i) => {
          const q = pts[Math.min(i + 1, n - 1)], o = pts[Math.max(i - 1, 0)], dz = (q[0] - o[0]) * len, dy = q[1] - o[1], l = Math.hypot(dz, dy) || 1;
          const h = w / 2 * (1 - .55 * i / (n - 1)), ny = dz / l, nz = -dy / l;
          return [surf(p[0] + nz * h / len, p[1] + ny * h, side), surf(p[0] - nz * h / len, p[1] - ny * h, side)];
        });
        out.push(grid(rows, side < 0));
      }
    }
    return out;
  }

  // ----- 剣と盾を組み立てる -----
  // 部品をためる箱：材質ごとにまとめて1つの形にする（描く回数を減らして、スマホを軽くする）
  function Kit() {
    const parts = new Map();
    return {
      // tag：その部品の名前（今は片刃の刃の帯 'edge' だけ。監修の絵で刃を赤くするのに使う）
      add(m, geos, ol = true, tag) { const k = JSON.stringify(m) + ol + (tag || ''); if (!parts.has(k)) parts.set(k, { m, ol, tag, geos: [] }); for (const g of [].concat(geos)) parts.get(k).geos.push(g); },
      // flip：z（刃の向き）のまわりに半回転させてから合わせる（大剣は刃の側を手の向きに合わせるのに使う）
      done(flip = false) {
        const out = [];
        for (const { m, ol, tag, geos } of parts.values()) {
          const list = geos.map(g => g.index ? g.toNonIndexed() : g);
          let n = 0; for (const g of list) n += g.attributes.position.count;
          const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cap = new Uint8Array(n); let o = 0;
          for (const g of list) {
            if (!g.attributes.normal) g.computeVertexNormals();
            pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
            if (g.attributes.cap) cap.set(g.attributes.cap.array, o);
            o += g.attributes.position.count;
          }
          if (flip) for (let i = 0; i < n * 3; i += 3) { pos[i] = -pos[i]; pos[i + 1] = -pos[i + 1]; nor[i] = -nor[i]; nor[i + 1] = -nor[i + 1]; }
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
          geo.computeBoundingSphere(); if (ol) olNormals(geo, cap); SHARED.add(geo);
          out.push({ geo, mat: mat(m), ol, tag });
        }
        return out;
      },
    };
  }
  // 輪郭線用の法線：同じ位置の頂点どうしで平均（角がつながる）。ただし押し出しの「ふた」は自分の面の向きのまま
  function olNormals(geo, cap) {
    const p = geo.attributes.position.array, nr = geo.attributes.normal.array, n = p.length / 3, acc = new Map(), keys = new Array(n);
    for (let i = 0; i < n; i++) {
      const k = keys[i] = Math.round(p[i * 3] * 1e4) + ',' + Math.round(p[i * 3 + 1] * 1e4) + ',' + Math.round(p[i * 3 + 2] * 1e4);
      if (cap[i]) continue;
      const a = acc.get(k) || [0, 0, 0]; a[0] += nr[i * 3]; a[1] += nr[i * 3 + 1]; a[2] += nr[i * 3 + 2]; acc.set(k, a);
    }
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = (!cap[i] && acc.get(keys[i])) || [nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]], l = Math.hypot(a[0], a[1], a[2]) || 1;
      out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l;
    }
    geo.setAttribute('onrm', new T.BufferAttribute(out, 3));
  }
  function join(geos) {
    if (!geos.length) return null; const g = new T.BufferGeometry(), n = geos.reduce((s, q) => s + q.attributes.position.count, 0);
    for (const k of ['position', 'onrm']) { const a = new Float32Array(n * 3); let o = 0; for (const q of geos) { a.set(q.attributes[k].array, o); o += q.attributes.position.count * 3; } g.setAttribute(k, new T.BufferAttribute(a, 3)); }
    g.computeBoundingSphere(); SHARED.add(g); return g;
  }
  function meshes(list) {
    const g = new T.Group();
    for (const { geo, mat: m, ol, tag } of list) {
      const me = new T.Mesh(geo, m); g.add(me); if (tag) me.userData.tag = tag;
    }
    // 輪郭線と影は、部品ごとに描かずに1つにまとめる（見た目は同じ。描く回数が 約半分になる）
    if (!list.one) list.one = { ol: join(list.filter(p => p.ol).map(p => p.geo)), sh: shadowOf(list.filter(p => p.geo.boundingSphere.radius > .12).map(p => p.geo)) };
    if (list.one.ol) { const o = new T.Mesh(list.one.ol, outlineM); o.userData.ol = true; g.add(o); }
    if (list.one.sh.attributes.position.count) g.add(shadowMesh(list.one.sh));
    return g;
  }

  // つばの形（右半分。y：外向き、z：刃の向き。つばの中心が 0）
  const GUARD = {
    // 騎士：まっすぐな腕の先に、ペンペンの角のような金の飾り
    horn: r => {
      const arm = sym(path([['M', 0, -.03], ['L', .07, -.029], ['Q', .15, -.028, .2, -.016], ['L', .2, .018], ['Q', .15, .024, .07, .027], ['L', 0, .028]]));
      // 腕のまわりの金のふち（腕より薄く、上下に少しはみ出す）
      const rim = sym(path([['M', 0, -.042], ['L', .07, -.041], ['Q', .15, -.04, .208, -.026], ['L', .208, .028], ['Q', .15, .036, .07, .039], ['L', 0, .04]]));
      const acc = [extYZ(rim, .03, .005)];
      for (const s of [1, -1]) {
        acc.push(...hornGeo([0, .19 * s, -.004], [0, .285 * s, -.012], [0, .268 * s, .15], .03, .003));
        acc.push(at(ball(.026, 1.25, 1, 1), 0, .19 * s, -.002));   // 腕と角のつなぎ目の玉
      }
      return [[r.arm, extYZ(arm, .046)], [r.accent, acc]];
    },
    // 炎：黒い鉄の腕から、光る炎の舌が刃の方へ巻き上がる
    flame: r => {
      const arm = sym(path([['M', 0, -.032], ['L', .08, -.031], ['Q', .16, -.03, .19, -.006], ['Q', .2, .022, .168, .03], ['L', .08, .03], ['L', 0, .03]]));
      // 炎の舌（外はオレンジ、内側に黄色をもう1枚重ねる）
      const fl = path([['M', .06, -.02], ['Q', .1, .0, .108, .1], ['Q', .13, .05, .16, .04], ['Q', .235, .07, .262, .215], ['Q', .272, .1, .232, .025], ['Q', .28, .028, .318, -.012],
        ['Q', .268, -.03, .244, -.05], ['Q', .27, -.07, .282, -.115], ['Q', .2, -.08, .14, -.046], ['Q', .09, -.036, .06, -.02]], 6);
      const inner = xf(fl, .58, .58, .17 * .42, .01 * .42);
      return [[r.arm, extYZ(arm, .05)], [r.accent, [extYZ(fl, .032, .006), extYZ(mirror(fl), .032, .006)]], [r.accent2 || r.accent, [extYZ(inner, .044, .004), extYZ(mirror(inner), .044, .004)]]];
    },
    // 結晶：角ばった銀の腕に、氷の結晶が生えている
    crystal: r => {
      const arm = sym([[0, -.03], [.1, -.03], [.15, -.052], [.19, -.036], [.218, 0], [.19, .036], [.15, .052], [.1, .03], [0, .03]]);
      const cr = [], gem = [];
      for (const s of [1, -1]) {
        gem.push(at(ball(.02, 2.1, 1, 1), 0, .15 * s, 0));   // 腕の宝石
        cr.push(place(crystal(.17, .02), [0, .2 * s, .012], [0, .95 * s, .62], .3));
        cr.push(place(crystal(.11, .016), [0, .16 * s, .04], [0, .32 * s, 1], .1));
        cr.push(place(crystal(.08, .013), [0, .18 * s, -.03], [0, .9 * s, -.45], .5));
      }
      return [[r.arm, extYZ(arm, .048)], [r.accent, cr], [r.gem, gem]];
    },
  };
  // 柄頭（柄の下のはし）
  const POMMEL = {
    orb: (r, z) => [[r.metal, [lathe([[0, z], [.03, z - .004], [.046, z - .02], [.04, z - .038], [.026, z - .046], [0, z - .047]])]], [r.gem, at(ball(.032), 0, 0, z - .066)], [r.metal, lathe([[0, z - .09], [.014, z - .094], [0, z - .118]], 8)]],
    flame: (r, z) => {
      const fl = path([['M', -.03, 0], ['Q', -.05, -.06, -.012, -.105], ['Q', -.016, -.06, 0, -.05], ['Q', .02, -.07, .006, -.13], ['Q', .056, -.07, .03, 0]], 8);
      return [[r.metal, lathe([[0, z], [.03, z - .004], [.044, z - .02], [.036, z - .036], [0, z - .04]])], [r.gem, at(ball(.03), 0, 0, z - .058)], [r.accent, at(extYZ(fl, .03, .005), 0, 0, z - .07)]];
    },
    crystal: (r, z) => [[r.metal, lathe([[0, z], [.03, z - .004], [.044, z - .02], [.036, z - .036], [0, z - .04]])], [r.gem, at(ball(.028), 0, 0, z - .056)],
      [r.accent, [place(crystal(.1, .018), [0, 0, z - .07], [0, 0, -1]), place(crystal(.06, .012), [0, .012, z - .07], [0, .6, -1], .4), place(crystal(.06, .012), [0, -.012, z - .07], [0, -.6, -1], .4)]]],
  };

  // 片手剣（大剣は下の great で別に作る）。gs（つば・マークの大きさ）、gripLen（柄の長さ）、ps（柄頭の大きさ）でひな形の大きさを変えられる
  function sword(R) {
    const K = Kit(), b = R.blade, gs = R.gs || 1, zg = .1 + (gs - 1) * .05, z0 = zg - .025 - (gs - 1) * .01;
    // 刃
    const B = blade({ z0, len: b.len, w: PROF[b.prof](b), th: s => b.th * (1 - .35 * s) * (s > 1 - b.tip ? Math.max(0, 1 - (s - 1 + b.tip) / b.tip * .8) : 1), bev: b.bev, seg: b.seg });
    K.add(b.flat, B.flat); K.add(b.edge, B.edge);
    if (b.inlay) K.add(b.inlay.m, inlay(B, b.inlay.s0, b.inlay.s1, s => b.inlay.w * (b.inlay.taper ? 1 - .6 * (s - b.inlay.s0) / (b.inlay.s1 - b.inlay.s0) : 1)), false);
    if (b.veins) K.add(b.veins.m, veins(B, b.len, b.veins.lines, b.veins.w), false);
    // つば（腕・飾り）。gs で大きくできる（厚みは少しだけ）
    const big = g => { if (gs !== 1) g.scale(1 + (gs - 1) * .55, gs, gs); return at(g, 0, 0, zg); };
    for (const [m, g] of GUARD[R.guard](R)) K.add(m, [].concat(g).map(big));
    // 真ん中のペンペンマーク（宝石つき）。刃の根元にかぶさり、3つのとがりが刃先を向く
    const mh = R.markH || .168, mz = zg + mh * .22, mt = R.markT || .064;
    // 刃の根元から生える氷の結晶
    if (R.bladeCrystals) {
      const c = [], k = R.bladeCrystals;
      for (const s of [1, -1]) { c.push(place(crystal(.13 * k, .017 * k), [0, .07 * k * s, mz + .06 * k], [0, .42 * s, 1], .2)); c.push(place(crystal(.08 * k, .012 * k), [0, .085 * k * s, mz + .02 * k], [0, .9 * s, .8], .6)); }
      K.add(R.accent, c);
    }
    K.add(R.mark, extYZ(xf(MARK, mh, mh, 0, mz), mt, .008 * Math.sqrt(gs)));
    K.add(R.mark2 || MAT.goldL, extYZ(xf(MARK, mh * .74, mh * .74, 0, mz + mh * .02), mt * 1.22, .005 * Math.sqrt(gs)));   // 一段高い内側（彫りの段）
    K.add(R.gem, at(ball(.036 * Math.pow(gs, .9), 1.5, 1, 1.05), 0, 0, mz - mh * .05));
    // 柄（巻いた革の段）と金具
    const gr = .03 * (R.gripR || 1), gz1 = zg - .04, gz0 = gz1 - (R.gripLen || .26), nb = Math.round((gz1 - gz0) / .26 * 6), rows = Math.round(nb * 4), prof = [];
    for (let i = 0; i <= rows; i++) { const t = i / rows, z = gz0 + (gz1 - gz0) * t; prof.push([gr + gr * .18 * Math.pow(Math.abs(Math.sin(t * Math.PI * nb)), .6), z]); }
    K.add(R.grip, lathe(prof, 10));
    const fr = gr * 1.33;
    K.add(R.metal, [lathe([[0, gz1 - .012], [fr, gz1 - .012], [fr * 1.07, gz1 + .002], [fr, gz1 + .018], [0, gz1 + .018]]), lathe([[0, gz0 + .012], [fr, gz0 + .012], [fr * 1.07, gz0 - .002], [fr * .95, gz0 - .012], [0, gz0 - .012]])]);
    // 柄頭
    const ps = R.ps || 1;
    for (const [m, g] of POMMEL[R.pommel](R, 0)) K.add(m, [].concat(g).map(x => { if (ps !== 1) x.scale(ps, ps, ps); return at(x, 0, 0, gz0 - .012); }));
    return { parts: K.done(), tipZ: z0 + b.len * .86, len: b.len + z0 + (gz1 - gz0) + .045 + .1 * ps };
  }

  // 盾：ペンペンマークのように上に3つのとがりがある形。とがりの部分は金属のふち（王冠のよう）、内側はなめらかな形の色の面
  function shield(S) {
    const K = Kit(), H = S.h || .56, W = S.w || .42;
    const out = sym(path([['M', 0, -.5 * H], ['Q', .3 * W, -.43 * H, .47 * W, -.06 * H], ['Q', .53 * W, .2 * H, .44 * W, .47 * H], ['Q', .3 * W, .4 * H, .17 * W, .33 * H], ['Q', .07 * W, .44 * H, 0, .53 * H]], 8));
    const body = sym(path([['M', 0, -.5 * H], ['Q', .3 * W, -.43 * H, .47 * W, -.06 * H], ['Q', .5 * W, .13 * H, .43 * W, .27 * H], ['Q', .24 * W, .3 * H, 0, .3 * H]], 8));
    K.add(S.rim, extXY(out, -.045, .036, .01));
    K.add(S.field, extXY(inset(body, .028), -.012, .022, .006));
    K.add(S.trim, extXY(inset(body, .048), .0, .018, .004, [inset(body, .06)]));
    // 真ん中のペンペンマークと宝石
    const mh = S.markH || .2, my = -.02 * H;
    K.add(S.mark, extXY(xf(MARK, mh, mh, 0, my), .004, .028, .007));
    K.add(S.mark2 || MAT.goldL, extXY(xf(MARK, mh * .74, mh * .74, 0, my + mh * .02), .012, .028, .005));
    K.add(S.gem, at(ball(.04, 1, 1, .6), 0, my - mh * .05, .05));
    // ふちの鋲
    const rv = inset(body, .014), rs = [];
    for (let i = 0; i < 8; i++) { const p = rv[Math.floor((i + .5) / 8 * rv.length)]; rs.push(at(ball(.012, 1, 1, .8, 8), p[0], p[1], .0)); }
    K.add(S.rivet, rs, false);
    // 上の3つのとがりの飾り（炎・結晶）
    const tops = [[0, .53 * H], [.44 * W, .47 * H], [-.44 * W, .47 * H]];
    if (S.deco === 'flame') {
      const fl = path([['M', -.035, 0], ['Q', -.05, .05, -.012, .12], ['Q', -.008, .06, .008, .05], ['Q', .03, .07, .02, .16], ['Q', .07, .08, .035, 0], ['Q', 0, -.02, -.035, 0]], 5);
      K.add(S.decoM, tops.map(([x, y], i) => extXY(xf(fl, i ? .8 : 1, i ? .8 : 1, x - .002, y - .05), -.04, .026, .005)));
      if (S.decoM2) K.add(S.decoM2, tops.map(([x, y], i) => extXY(xf(fl, (i ? .8 : 1) * .55, (i ? .8 : 1) * .55, x, y - .045), -.036, .03, .003)));
    } else if (S.deco === 'crystal') {
      const cr = [];
      tops.forEach(([x, y], i) => { const s = i ? .75 : 1; cr.push(place(crystal(.17 * s, .022 * s), [x, y - .04, -.022], [x * 1.4, 1, .08])); cr.push(place(crystal(.09 * s, .014 * s), [x + (i === 2 ? .02 : -.02), y - .05, -.022], [x * 1.4 + (i === 2 ? .7 : -.7), 1, .1])); });
      K.add(S.decoM, cr);
    }
    // 裏：革の当て布と、腕を通す2本のベルト・持ち手（試合中は後ろから見えるので）
    K.add(S.back || MAT.leather, extXY(inset(body, .03), -.066, .008, .003));
    K.add(S.strap || MAT.strap, [at(new T.BoxGeometry(.3, .045, .014), 0, .07, -.075), at(new T.BoxGeometry(.3, .045, .014), 0, -.1, -.075), at(new T.BoxGeometry(.05, .22, .03), 0, -.015, -.09)]);
    K.add(S.rivet, [-.13, .13].flatMap(x => [at(ball(.012, 1, 1, .7, 8), x, .07, -.083), at(ball(.012, 1, 1, .7, 8), x, -.1, -.083)]));
    return { parts: K.done(), h: H };
  }

  // ----- 大剣のひな形（2026-12-15 新しくデザイン。片手剣の部品は使わない） -----
  // 片刃の幅広い刃：+y が刃（光る刃先の帯）、-y が峰（厚い背の金具と、武器ごとの飾り）。先は峰の側を斜めに落とした形（クリップポイント）
  // ペンペンマークは、刃の根元の金のメダル（ひし形）にはめこんだマークの形の宝石。つばは刃の根元を包む金具のかたまりと、そこから下へ広がる2枚のヒレ（ペンペンのヒレ）
  // 柄は両手で持てる長さで、革をらせんに巻く。柄頭は円盤
  const nz = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  // 線 C（[y, z] の列）の外向き（進む向きの右側）の向き。かどでは2本の線の間を向き、少し長くなる（とがりを保つ）
  function normalsR(C) {
    return C.map((p, i) => {
      const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)];
      const t1 = nz(i > 0 ? [p[0] - a[0], p[1] - a[1]] : [b[0] - p[0], b[1] - p[1]]), t2 = nz(i < C.length - 1 ? [b[0] - p[0], b[1] - p[1]] : [p[0] - a[0], p[1] - a[1]]);
      const n1 = [t1[1], -t1[0]], n2 = [t2[1], -t2[0]], m = nz([n1[0] + n2[0], n1[1] + n2[1]]), c = Math.max(.35, m[0] * n1[0] + m[1] * n1[1]);
      return [m[0] / c, m[1] / c];
    });
  }
  // 折れ線を太さ w の帯の輪郭にする（taper：終わりの太さの割合）
  function strip(line, w, taper = 1) {
    const n = line.length, A = [], B = [];
    for (let i = 0; i < n; i++) {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], t = nz([b[0] - a[0], b[1] - a[1]]), h = w / 2 * (1 - (1 - taper) * i / Math.max(1, n - 1));
      A.push([line[i][0] - t[1] * h, line[i][1] + t[0] * h]); B.push([line[i][0] + t[1] * h, line[i][1] - t[0] * h]);
    }
    return A.concat(B.reverse());
  }
  // 2次の曲線（a → 制御点 c → b）を n 個に分けた点（a はふくまない）
  const quad = (a, c, b, n) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
  // 刃先の帯：内側の線 C から外へ幅 W[i] の帯を、刃の面（厚み tb）から刃先（厚み te）へ細くしながら作る
  function edgeBand(C, W, tb, te) {
    const N = normalsR(C);
    return grid(C.map((p, i) => { const o = [p[0] + N[i][0] * W[i], p[1] + N[i][1] * W[i]]; return [[tb, p[0], p[1]], [te, o[0], o[1]], [-te, o[0], o[1]], [-tb, p[0], p[1]]]; }), true);
  }
  // 革をらせんに巻いた柄（z0 → z1、半径 r、ひと巻きの長さ P）
  function wrapGrip(z0, z1, r, P, seg = 12) {
    const rows = [], n = Math.ceil(Math.abs(z1 - z0) / P * 7);
    for (let i = 0; i <= n; i++) {
      const z = z0 + (z1 - z0) * i / n, row = [];
      for (let j = 0; j <= seg; j++) { const q = j / seg, f = ((q + (z - z0) / P) % 1 + 1) % 1, rr = r * (1 + .17 * Math.pow(f, .45)); row.push([Math.cos(q * Math.PI * 2) * rr, Math.sin(q * Math.PI * 2) * rr, z]); }
      rows.push(row);
    }
    return grid(rows, z1 > z0);
  }
  // ヒレの輪郭（根元が原点、+x へ長さ len）。kind：'fin'（なめらか）・'flame'（上のふちに炎の舌）・'crystal'（角ばった結晶）
  function finPts(len, wid, bend, kind) {
    const n = kind === 'crystal' ? 5 : 12, up = [], dn = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, c = bend * u * u, h = wid * (.45 + .55 * Math.sin(Math.PI * Math.pow(u, .75))) * (1 - Math.pow(u, 5));
      let hu = h * 1.15, hd = h * .85;
      if (kind === 'flame' && u > .2 && u < .95) hu *= 1 + .55 * Math.max(0, Math.sin((u - .2) * Math.PI * 4.2));
      if (kind === 'crystal' && i % 2) { hu *= 1.25; hd *= 1.2; }
      up.push([u * len, c + hu]); dn.push([u * len, c - hd]);
    }
    return clean(dn.concat(up.reverse()));
  }
  const rot2 = (pts, a, ox, oy, sy = 1) => pts.map(([x, y]) => [(x * Math.cos(a) - y * Math.sin(a)) * sy + ox, x * Math.sin(a) + y * Math.cos(a) + oy]);
  // 柄頭（円盤）の輪郭。kind：'disc'・'rock'（ごつごつ）・'snow'（雪の結晶の星）
  function pommelPts(kind, r) {
    const n = kind === 'snow' ? 12 : kind === 'rock' ? 9 : 18;
    return Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + i / n * Math.PI * 2, k = kind === 'snow' ? (i % 2 ? .62 : 1.12) : kind === 'rock' ? 1 + .2 * Math.sin(i * 2.4) : 1;
      return [Math.cos(a) * r * k, Math.sin(a) * r * k];
    });
  }

  const M_INK = MAT.ink;
  function great(R) {
    const K = Kit(), b = R.blade, zb = .13, L = b.len, S = b.spine, E0 = b.e0, tb = .024, zT = zb + L, zc = zb + L * (b.clip || .74);
    // 刃の内側の線（光る帯の内側のふち）：刃の始まり → 刃（先へ少し広がる）→ 先 → 峰の側の斜めの線 → 峰のかど
    const zs = zb + .19, zt = zb + L * .86, ey = z => E0 + b.flare * (z - zs) / (zt - zs) + b.belly * Math.sin(Math.PI * (z - zs) / (zt - zs));
    const C = [];
    for (let i = 0; i <= 30; i++) { const z = zs + (zt - zs) * i / 30; C.push([ey(z), z]); }
    C.push(...quad(C[C.length - 1], [ey(zt) + .004, zt + (zT - zt) * .55], [b.tipY, zT], 6));
    const nTip = C.length - 1;
    C.push(...quad([b.tipY, zT], [(b.tipY - S) / 2 + b.clipBow, (zT + zc) / 2 - b.clipBow * .6], [-S, zc], 10));
    // 帯の幅：刃の始まりで 0 から広がり、先の斜めの線（にせの刃）は細い。jag：溶岩のぎざぎざ、steps：氷の段
    const len = [0]; for (let i = 1; i < C.length; i++) len.push(len[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]));
    const W = C.map((p, i) => {
      let w = i <= nTip ? b.edge : b.edge + (b.edge * .62 - b.edge) * Math.min(1, (i - nTip) / 3);
      w *= Math.min(1, len[i] / .07);
      if (b.jag) { const u = len[i] / b.jag.p + (i > nTip ? .5 : 0), f = u - Math.floor(u), big = 1 + .4 * Math.sin(Math.floor(u) * 2.7); w *= 1 + b.jag.amp * big * ((f < .7 ? f / .7 : 1 - (f - .7) / .3) - .35) * Math.min(1, len[i] / .12); }
      if (b.steps) for (const [a, h] of b.steps) { const d = (p[1] - zb) / L - a; if (d > 0 && d < .06) w *= 1 + h * (1 - d / .06); }
      return Math.max(0, w);
    });
    // 刃の身。平らな面に乗る部品は、輪郭線（ふくらませた黒い殻）を付けない（殻が面から浮いて細い線に見えるため）。
    // 外側の輪郭は、刃先の帯・峰の金具・かぎが受け持つ
    const body = [[-S, zb], [E0 - .022, zb], [E0 - .022, zs - .05], [E0 - .004, zs - .004], ...C];
    K.add(b.flat, extYZ(clean(body), tb * 2 - .012, .006), false);
    K.add(b.edgeM, edgeBand(C, W, tb, .003), true, 'edge');
    // 刃の始まりの下の「かぎ」（受け止め用の突起）：刃の線より外へ出て、ペンペンの角のように先の方へ反ってとがる。刃より厚い別の部品
    const hk = b.hook || [.1, .08], hz = zs - .085, hx = E0 - .02;
    const hook = [[hx, hz - .03], [hx + .05, hz - .03], ...quad([hx + .05, hz - .03], [hx + hk[0] * 1.05, hz - .02], [hx + hk[0] + .02, hz + hk[1]], 6),
      ...quad([hx + hk[0] + .02, hz + hk[1]], [hx + hk[0] * .55, hz + .01], [hx + .02, hz + .045], 6), [hx, hz + .045]];
    K.add(R.hookM || R.spineM, extYZ(hook, tb * 2 + .012, .005));
    // 刃の根元のメダル（ひし形）と、はめこんだペンペンマークの形の宝石。ふちは黒い帯（形で作った輪郭）
    const mc = [(E0 - S) / 2, zb + .21], mw = Math.min(.1, (E0 + S) / 2 - .022);
    const medal = [[mc[0], mc[1] - .135], [mc[0] + mw, mc[1] - .03], [mc[0] + mw * .82, mc[1] + .07], [mc[0], mc[1] + .13], [mc[0] - mw * .82, mc[1] + .07], [mc[0] - mw, mc[1] - .03]];
    K.add(M_INK, [extYZ(inset(medal, -.008), tb * 2 + .002, .002), extYZ(inset(xf(MARK, .12, .12, mc[0], mc[1] - .004), -.006), tb * 2 + .016, .002)], false);
    K.add(R.frame, extYZ(medal, tb * 2 + .006, .006), false);
    K.add(R.gem, extYZ(xf(MARK, .12, .12, mc[0], mc[1] - .004), tb * 2 + .022, .005), false);
    // 刃の面の飾り（樋・溶岩のひび・ルーン。面の外へ少しだけ出す）
    for (const d of b.decals || []) K.add(d.m, d.lines.map(l => extYZ(strip(l, d.w, d.taper), tb * 2 + .004, 0)), false);
    // 峰：背の金具（刃より厚い）と、武器ごとの飾り
    K.add(R.spineM, extYZ([[-S + .012, zb], [-S - .022, zb], [-S - .022, zc - .02], [-S + .004, zc + .014], [-S + .03, zc - .01]], .076, .006));
    const sp = R.spine || {};
    if (sp.studs) K.add(sp.studM || R.frame, sp.studs.flatMap(z => [1, -1].map(sd => at(ball(.014, .7, 1, 1, 8), sd * .044, -S - .005, z))), false);
    if (sp.teeth) K.add(sp.teethM || R.spineM, sp.teeth.map(z => extYZ([[-S - .015, z], [-S - .058, z + .014], [-S - .058, z + .046], [-S - .015, z + .06]], .056, .004)));
    if (sp.horn) K.add(sp.horn, hornGeo([0, -S - .012, zc - .045], [0, -S - .1, zc - .01], [0, -S - .085, zc + .12], .024, .003));
    if (sp.rocks) {
      const rk = [], gl = [];
      sp.rocks.forEach(([z, h, w], i) => {
        const pts = Array.from({ length: 7 }, (_, k) => { const a = Math.PI * (k / 6), rr = 1 + .25 * Math.sin(k * 2.1 + i); return [-S - .012 - Math.sin(a) * h * rr, z + w / 2 - Math.cos(a) * w / 2 * rr]; });
        rk.push(extYZ(pts, .07 - (i % 2) * .012, .006));
        gl.push(extYZ([[-S - .01, z - w * .62], [-S - .03 - h * .35, z - w * .55], [-S - .03 - h * .35, z - w * .45], [-S - .01, z - w * .4]], .05, 0));
      });
      K.add(sp.rockM, rk); K.add(sp.glowM, gl, false);
    }
    if (sp.crystals) K.add(sp.crystalM, sp.crystals.map(([z, l, ang]) => place(crystal(l, l * .17), [0, -S - .012, z], [0, -Math.cos(ang), Math.sin(ang)], .4)));
    // 鍔元の金具：刃の根元を包むかたまり（外のわく＋内の板＋宝石）
    const blk = sym([[0, .012], [.1, .012], [.165, .058], [.205, .112], [.172, .166], [.07, .176], [0, .19]]);
    K.add(R.block, extYZ(blk, .09, .008));
    K.add(R.plate, extYZ(inset(blk, .026), .104, .004));
    // 宝石は表と裏の面にひとつずつ（金具の厚みに埋もれないように面の上に置く）
    const gx = .053, gems = [];
    for (const sd of [1, -1]) {
      gems.push(at(ball(.034, .5, 1.15, 1.05), sd * gx, 0, .09));
      if (R.blockGem2) for (const y of [.125, -.125]) gems.push(at(ball(.016, .5, 1, 1), sd * gx, y, .1));
    }
    K.add(R.gem, gems);
    // ヒレ：金具の横から下へ広がる2枚。ふち（ひとまわり大きく薄い）と本体
    const f = R.fin, fp = finPts(f.len, f.wid, f.bend, f.kind), fa = f.ang * Math.PI / 180, fins = [], rims = [];
    for (const sd of [1, -1]) {
      fins.push(extYZ(rot2(fp, fa, .15 * sd, .085, sd), .042, .006));
      rims.push(extYZ(rot2(inset(fp, -.014), fa, .15 * sd, .085, sd), .026, .004));
    }
    K.add(f.m, fins); K.add(f.rim, rims);
    if (f.crystals) {
      const cr = [];
      for (const sd of [1, -1]) for (const [u, l, d] of f.crystals) {
        const q = rot2([[u * f.len, 0], [u * f.len + Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)]], fa, .15 * sd, .085, sd);
        cr.push(place(crystal(l, l * .18), [0, q[0][0], q[0][1]], [0, q[1][0] - q[0][0], q[1][1] - q[0][1]], .3));
      }
      K.add(f.crystalM || f.m, cr);
    }
    // 柄：上の金具 → らせん巻きの革（2つに分け、間に輪）→ 下の金具 → 首 → 円盤の柄頭
    const gr = .034, z1 = .014, zr0 = -.2, zr1 = -.236, z0 = -.45, fr = gr * 1.36;
    K.add(R.grip, [wrapGrip(z1 - .012, zr0, gr, .062), wrapGrip(zr1, z0, gr, .062)]);
    const ring = (za, zb2, r) => lathe([[0, za], [r * .94, za], [r * 1.06, (za + zb2) / 2], [r * .94, zb2], [0, zb2]]);
    K.add(R.metal, [ring(z1 + .004, z1 - .024, fr), ring(zr0 + .004, zr1 - .004, fr * 1.04), ring(z0 + .006, z0 - .026, fr), lathe([[0, z0 - .02], [gr * 1.05, z0 - .02], [gr * .8, z0 - .05], [0, z0 - .05]], 10)]);
    const pz = z0 - .112, pr = .072, pp = pommelPts(R.pommel, pr);
    K.add(R.pommelM || R.metal, extYZ(xf(pp, 1, 1, 0, pz), .056, .006));
    K.add(R.plate, extYZ(xf(pommelPts(R.pommel === 'snow' ? 'disc' : R.pommel, pr * .62), 1, 1, 0, pz), .068, .004));
    K.add(R.gem, [1, -1].map(sd => at(ball(.028, .55, 1, 1), sd * .036, 0, pz)));
    if (R.pommel === 'snow') K.add(R.fin.crystalM || R.metal, [0, 1, 2, 3, 4, 5].map(i => { const a = -Math.PI / 2 + i / 6 * Math.PI * 2; return place(crystal(.05, .009), [0, Math.cos(a) * pr * .95, pz + Math.sin(a) * pr * .95], [0, Math.cos(a), Math.sin(a)]); }));
    if (R.pommel === 'rock') {
      const fl = path([['M', -.03, 0], ['Q', -.05, -.06, -.012, -.105], ['Q', -.016, -.06, 0, -.05], ['Q', .02, -.07, .006, -.13], ['Q', .056, -.07, .03, 0]], 8);
      K.add(R.fin.rim, extYZ(xf(fl, 1.1, 1.1, 0, pz - pr * .8), .034, .005));
    } else K.add(R.metal, lathe([[0, pz - pr - .004], [.018, pz - pr - .012], [0, pz - pr - .05]], 8));
    // ここまでは刃を +y に描いた。手に持つと +y は峰の側になる（片手剣と同じ動きで、振り下ろしたときに進む側は -y）。
    // だから最後に半回転させて、刃を -y に置く（構えで刃が相手を向き、斬るときに刃から当たる）
    return { parts: K.done(true), tipZ: zb + L * .8, len: L + zb - (pz - pr - .05), edge: -1 };
  }

  // ----- 双剣のひな形（2026-12-16 新しくデザイン。片手剣・大剣の部品は使わない） -----
  // 牙のように反った短い片刃。外のふくらんだ側が刃（光る帯）、内のへこんだ側が峰で、根元の近くにぎざぎざの切れこみと前を向くとげ。
  // 刃の根元に金の王冠（ペンペンマーク）と宝石。柄は交差に巻いた革、峰の側に拳を守る弓（ナックルガード）ととげ、柄頭は輪（作者が Gemini でもらった絵が元）。
  // 2本で1組（左手も同じ形を持つ）。ここでは刃を +y に描き、最後に半回転させて刃を -y に置く（大剣と同じ）
  function dual(R) {
    const K = Kit(), b = R.blade, zb = .09, L = b.len, cv = b.curve;
    // 刃の中心の線（先へいくほど峰の側へ反る）と、刃・峰までの幅
    const cy = s => -cv * s * s, wE = s => b.w * (.6 + .55 * Math.sin(Math.PI * s)) * (1 - Math.pow(s, 4)), wS = s => b.ws * (1 - .6 * s);
    // zig：稲妻の刃。[s0, s1] の間の刃の線を n 段のジグザグにする。1段は外の先へ amp だけ広がり、内の根元の側へ折れ返る（back：折れ返りの深さ〔1段の長さの割合〕）
    const zg = b.zig, N = 26, C = [], Sp = [], eAt = s => [cy(s) + wE(s), zb + s * L];
    let zz = !zg;
    for (let i = 0; i <= N; i++) {
      const s = i / N * .97;
      if (zz ? !zg || s >= zg.s1 : s <= zg.s0) { C.push(eAt(s)); continue; }
      if (zz) continue;
      zz = true; const D = (zg.s1 - zg.s0) / zg.n;
      for (let k = 0; k < zg.n; k++) {
        const a = zg.s0 + k * D - (k ? zg.back * D : 0), e = zg.s0 + (k + 1) * D, amp = zg.amp * (1 - .25 * k / zg.n);
        for (let j = k ? 1 : 0; j <= 6; j++) { const q = eAt(a + (e - a) * j / 6); C.push([q[0] + amp * j / 6, q[1]]); }
        C.push(eAt(e - zg.back * D));
      }
    }
    const tip = [cy(1.02) - .006, zb + L * 1.03];
    C.push(...quad(C[C.length - 1], [cy(.99) + wE(.97) * .5, zb + L], tip, 4));
    // 峰の線：先から根元へ。根元の近くに V の切れこみ（notches：[s, 深さ]）
    for (let i = N; i >= 0; i--) {
      const s = i / N * .97, z = zb + s * L; let y = cy(s) - wS(s);
      for (const [a, d] of b.notches) { const u = (s - a) / .06; if (u > 0 && u < 1) y += d * (u < .6 ? u / .6 : (1 - u) / .4); }
      Sp.push([y, z]);
    }
    // 刃の身（平らな面）：峰の線 → 根元 → 刃の内側の線
    K.add(b.flat, extYZ(clean([...Sp, [cy(0) - wS(0), zb - .02], [cy(0) + wE(0) - .02, zb - .02], ...C]), .03, .005), false);
    // 刃先の帯（根元で 0 から広がる）
    const len = [0]; for (let i = 1; i < C.length; i++) len.push(len[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]));
    const tot = len[len.length - 1];
    K.add(b.edgeM, edgeBand(C, C.map((p, i) => b.edge * Math.min(1, len[i] / .06, .15 + (tot - len[i]) / .07)), .015, .0025), true, 'edge');
    // 峰の帯（暗い金属。切れこみに沿う。刃より少し厚い）
    K.add(R.spineM, extYZ(strip(Sp.slice(1, Sp.length - 1).reverse(), .022, .12), .036, .004));
    // 峰の金の鋲（根元の近く。ぎざぎざより下）
    K.add(R.mark, [.12, .21].flatMap(sv => { const k = Math.round((1 - sv / .97) * N); return [1, -1].map(sd => at(ball(.012, .6, 1, 1, 8), sd * .021, Sp[k][0] - .001, Sp[k][1])); }), false);
    // 樋：峰に沿って細い溝の線
    if (b.groove) K.add(b.groove, extYZ(strip(Array.from({ length: 14 }, (_, i) => { const s = .1 + i / 13 * .62; return [cy(s) + wE(s) * .18, zb + s * L]; }), .016, .3), .044, 0), false);
    // 刃の面の飾り（稲妻・羽のすじ）。点は [s（根元0〜先1）, f（刃の側へ +1、峰の側へ -1 の割合）]
    const bp2 = ([s, f]) => [cy(s) + (f >= 0 ? f * wE(s) : f * wS(s)), zb + s * L];
    for (const d of b.decals || []) K.add(d.m, d.lines.map(l => extYZ(strip(l.map(bp2), d.w, d.taper), .046, 0)), false);
    // 峰の根元から前（刃先の向き）へ反るとげ
    K.add(R.spikeM, hornGeo([0, cy(.05) - wS(.05) + .01, zb + .02], [0, cy(.05) - wS(.05) - .05, zb + .03], [0, cy(.05) - wS(.05) - .07, zb + .1], .016, .002, 8, 6));
    // 刃の根元の金の王冠（ペンペンマーク）と宝石。ふちは黒い帯
    const mh = R.markH || .115, mz = zb + .02, mc = (cy(0) + wE(0) - wS(0)) / 2 - .005;
    K.add(M_INK, extYZ(inset(xf(MARK, mh, mh, mc, mz + mh * .2), -.007), .05, .002), false);
    K.add(R.mark, extYZ(xf(MARK, mh, mh, mc, mz + mh * .2), .056, .006));
    K.add(R.gem, at(ball(.03, 1.5, 1, 1.05), 0, mc, mz + mh * .12));
    // つば：短い横棒（刃の側と峰の側へ少し出る。先は丸い玉）
    const gd = sym(path([['M', 0, -.018], ['L', .06, -.016], ['Q', .085, -.012, .088, .0], ['Q', .085, .014, .06, .016], ['L', 0, .018]]));
    K.add(R.guardM, at(extYZ(gd, .05, .006), 0, mc, zb - .015));
    K.add(R.guardM, [1, -1].map(sd => at(ball(.018), 0, mc + sd * .092, zb - .015)));
    // 柄：交差に巻いた革（2本のらせんを重ねる）と金の輪
    const gr = .024, g1 = zb - .04, g0 = g1 - (R.gripLen || .19);
    K.add(R.grip, [wrapGrip(g1, g0, gr, .05, 10), wrapGrip(g0, g1, gr * .98, .05, 10)]);
    const ring = (za, zb2, r) => lathe([[0, za], [r * .94, za], [r * 1.08, (za + zb2) / 2], [r * .94, zb2], [0, zb2]], 12);
    K.add(R.metal, [ring(g1 + .01, g1 - .012, gr * 1.4), ring(g0 + .012, g0 - .01, gr * 1.4)]);
    // 柄頭の輪（刃と同じ面に立つ）
    const pr = .036, pz = g0 - .05, tor = new T.TorusGeometry(pr, .0105, 8, 18); tor.rotateY(Math.PI / 2);
    K.add(R.bowM, at(tor, 0, mc, pz));
    K.add(R.metal, lathe([[0, g0 - .008], [gr * .9, g0 - .008], [gr * .6, g0 - .016], [0, g0 - .016]], 10));
    // 拳を守る弓：つばのはしから外へふくらんで柄頭の輪へ。外へとげ。bowSide：-1 は峰（ぎざぎざ）の側（作者の参考の絵に合わせた）、1 は刃の側
    const bs = R.bowSide || -1, ba = [0, mc + bs * .088, zb - .015], bc = [0, mc + bs * .19, (zb + pz) / 2 - .02], be = [0, mc + bs * .02, pz - .03];
    K.add(R.bowM, hornGeo(ba, bc, be, .011, .0095, 12, 6));
    const bp = t => [0, 1, 2].map(k => (1 - t) * (1 - t) * ba[k] + 2 * (1 - t) * t * bc[k] + t * t * be[k]);
    K.add(R.spikeM, [.2, .35, .5, .65, .8].flatMap(t => { const q = bp(t), dq = bp(t + .01), ty = dq[2] - q[2], tz = -(dq[1] - q[1]), tl = Math.hypot(ty, tz) || 1, ny = -bs * ty / tl, nz2 = -bs * tz / tl;
      return hornGeo(q, [0, q[1] + ny * .03, q[2] + nz2 * .03], [0, q[1] + ny * .058, q[2] + nz2 * .058], .011, .002, 5, 6); }));   // 弓の外向きへ
    // 風の渦：つばの両はしから外へ出て、上へ巻きこむ渦（curl：m 材質、r 大きさ、turns 巻く数、w 太さ）
    if (R.curl) {
      const c = R.curl;
      K.add(c.m, [1, -1].map(sd => {
        const cx = mc + sd * .095, cz = zb - .015 + c.r, n = 34, line = [];
        for (let i = 0; i <= n; i++) { const t = i / n, ph = -Math.PI / 2 + t * c.turns * Math.PI * 2, r = c.r * (1 - .78 * t); line.push([cx + sd * Math.cos(ph) * r, cz + Math.sin(ph) * r]); }
        return extYZ(strip(line, c.w, .35), .03, .004);
      }));
    }
    return { parts: K.done(true), tipZ: zb + L * .82, len: L + zb - (pz - pr), edge: -1, pair: true };
  }

  // ----- 銃（gun のひな形）：片手で持つ光線銃（ブラスター） -----
  // 座標（ここだけ）：z が銃口の向き、y が上、x が横（厚み）。にぎり（手）が原点。build で腕の向きに銃口を合わせて回す
  // body 胴のふち（金）、panel 胴の面、barrel 筒、ring 筒の輪、glow 光る所（弾の色）、grip にぎり、gem 横の宝石、mark 照門の王冠
  // halo：筒のまわりの光の輪と光線（光）、fan：筒のまわりの羽根車（風）、swirl：胴の横の渦（風）、muzzle：'star' で銃口が星形
  const GUN_S = 1.25;   // 銃の大きさ（ペンペンに持たせて大きめに。デザインシートのブラスターに合わせて）
  function gun(R) {
    const K = Kit(), by = .115;
    // 胴：横から見た形 [y, z]。うしろは丸く、前は低くなって筒が出る
    const body = path([['M', .035, -.1], ['Q', .03, -.168, .1, -.17], ['Q', .19, -.172, .2, -.09], ['L', .19, .12], ['Q', .185, .2, .14, .218], ['L', .06, .222], ['Q', .03, .22, .03, .17], ['L', .035, -.1]]);
    K.add(R.body, extYZ(body, .1, .01));
    K.add(R.panel, extYZ(inset(body, .024), .118, .004));
    // にぎり：うしろへ少し傾いて、下で丸くなる（手の中を通る）
    const grip = path([['M', .05, -.058], ['L', -.14, -.1], ['Q', -.182, -.106, -.176, -.06], ['L', -.162, -.026], ['L', .045, .034]]);
    K.add(R.grip, extYZ(grip, .074, .008));
    K.add(R.body, at(ball(.032, 1.25, .7, 1.4), 0, -.168, -.072));
    // にぎりの飾り（2026-12-16 作者「にぎりと胴のうしろがシンプルで遊びが少ない」）：横に光る弾倉の窓（リロードで込めるエネルギー。2つの仕切り）と、上と下の金の帯
    const gF = t => [.045 + (-.162 - .045) * t, .034 + (-.026 - .034) * t], gB = t => [.05 + (-.14 - .05) * t, -.058 + (-.1 + .058) * t];
    const gQ = (t0, t1, k) => { const q = []; for (const [t, sd] of [[t0, 1], [t1, 1], [t1, -1], [t0, -1]]) { const f = gF(t), b2 = gB(t), c = [(f[0] + b2[0]) / 2, (f[1] + b2[1]) / 2]; q.push([c[0] + (f[0] - b2[0]) / 2 * k * sd, c[1] + (f[1] - b2[1]) / 2 * k * sd]); } return q; };
    K.add(M_INK, extYZ(gQ(.2, .74, .66), .094, .002), false);
    K.add(R.glow, extYZ(gQ(.23, .71, .5), .1, .002));
    K.add(M_INK, [.39, .55].map(t => extYZ(gQ(t - .012, t + .012, .5), .104, 0)), false);
    K.add(R.ring, [[.13, .19], [.8, .87]].map(([t0, t1]) => extYZ(gQ(t0, t1, 1.12), .09, .004)));
    // 胴のうしろ：下から後ろへのびる金のヒレ（にぎりと胴の間のかどを埋めて、形に変化をつける）
    K.add(R.body, extYZ(path([['M', .07, -.11], ['Q', .02, -.15, -.03, -.222], ['Q', .03, -.212, .07, -.19], ['Q', .1, -.17, .11, -.14]]), .05, .006));
    K.add(R.ring, at(ball(.016, 1.6, 1, 1), 0, -.022, -.214));
    // 引き金の守り（金の輪）と引き金
    K.add(R.body, extYZ(strip(path([['M', .035, .1], ['L', -.03, .1], ['Q', -.072, .098, -.07, .05], ['L', -.06, .012]], 6), .018), .03, .003));
    K.add(M_INK, extYZ(strip(path([['M', .036, .062], ['Q', .0, .062, -.028, .04]], 5), .016, .6), .02, .002));
    // 筒：銀の筒に金の輪。銃口は広がって、中が光る
    K.add(R.barrel, at(lathe([[.05, .2], [.046, .26], [.043, .44]], 14), 0, by, 0));
    const ring = (za, zb2, r) => lathe([[r * .94, za], [r * 1.06, (za + zb2) / 2], [r * .94, zb2]], 14);
    K.add(R.ring, [ring(.255, .285, .055), ring(.375, .405, .052)].map(g => at(g, 0, by, 0)));
    K.add(R.glow, [at(lathe([[.047, .3], [.05, .33], [.047, .36]], 14), 0, by, 0), at(ball(.034, 1, 1, .45), 0, by, .474)]);
    if (R.muzzle === 'star') {
      const st = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? .04 : .078; st.push([Math.cos(a) * r, by + Math.sin(a) * r]); }
      K.add(R.ring, extXY(st, .44, .03, .004));
    } else K.add(R.ring, at(lathe([[.042, .43], [.064, .455], [.064, .472], [.05, .48]], 14), 0, by, 0));
    // 上の光る筒（エネルギー）と、金の留め具
    K.add(R.glow, at(ball(.03, 1, 1, 2.9), 0, .2, .07));
    K.add(R.ring, [ring(-.012, .012, .036), ring(.142, .166, .036)].map(g => at(g, 0, .2, 0)));
    // 照門：うしろの上に立つ金の王冠（ペンペンマーク）。うしろ（試合のカメラ）から見える。ふちは黒い帯
    const mh = .09, mk = xf(MARK, mh, mh, 0, .205 + mh * .32);
    K.add(M_INK, extXY(inset(mk, -.007), -.118, .024, .002), false);
    K.add(R.mark, extXY(mk, -.12, .03));
    // 横の宝石（左右）
    K.add(R.gem, [1, -1].map(sd => at(ball(.03, .42, 1, 1), sd * .062, .112, -.075)));
    // 宝石の金のふち
    K.add(R.ring, [1, -1].map(sd => { const g = new T.TorusGeometry(.036, .007, 5, 16); g.rotateY(Math.PI / 2); g.translate(sd * .061, .112, -.075); return g; }));
    // 光：筒のまわりの光の輪と、外へのびる光線
    if (R.halo) {
      const h = R.halo, tor = new T.TorusGeometry(h.r, .011, 6, 24); tor.translate(0, by, .335);
      K.add(R.ring, tor);
      const cone = (r, hh) => { const g = new T.ConeGeometry(r, hh, 6); g.rotateX(Math.PI / 2); g.translate(0, 0, hh / 2); return g; };
      K.add(h.m, Array.from({ length: h.n }, (_, i) => { const a = i / h.n * Math.PI * 2 + Math.PI / 2, c = Math.cos(a), s2 = Math.sin(a);
        return place(cone(.016, i % 2 ? .045 : .075), [c * h.r, by + s2 * h.r, .335], [c, s2, 0]); }));
    }
    // 風：筒のまわりの羽根車（ねじれた羽根）と、外の輪
    if (R.fan) {
      const f = R.fan, bl = [[.044, -.014], [.098, -.024], [.104, .006], [.046, .014]];
      K.add(f.m, Array.from({ length: f.n }, (_, i) => { const g = extXY(bl, -.007, .014, .002); g.rotateX(.55); g.rotateZ(i / f.n * Math.PI * 2); g.translate(0, by, .335); return g; }));
      const tor = new T.TorusGeometry(.104, .012, 6, 26); tor.translate(0, by, .335); K.add(R.ring, tor);
    }
    // 風：胴の横に光る渦（左右に出るように、胴より少し厚く押し出す）
    if (R.swirl) {
      const c = R.swirl, line = [];
      for (let i = 0; i <= 30; i++) { const t = i / 30, ph = t * 1.6 * Math.PI * 2, r = .062 * (1 - .8 * t); line.push([.112 + Math.sin(ph) * r, -.03 - Math.cos(ph) * r]); }
      K.add(c.m, extYZ(strip(line, .016, .4), .126, .002), false);
    }
    return { parts: K.done(), tipZ: .5, tipY: by, len: .72, gun: true };
  }

  // ----- スナイパー（snipe のひな形）：両手で持つ長い銃（ライフル） -----
  // 座標（ここだけ）：z が銃口の向き、y が上、x が横（-x が右。ペンペンの右手の側）。右手でにぎる所の上（機関部の下のはし）が原点。両手持ちの柄（grip）にそのまま置く
  // ヒレが短いので、台じり（うしろ）は短く、左手は機関部のすぐ前（右手から 0.24）をにぎる。弾は左の横の口から込める（左手が届きやすい）
  // body ふち・金具（金）、panel 胴と台じりの面（紺）、barrel 筒（銀）、ring 輪、glow 光る所（弾の色）、grip にぎり、gem 宝石、mark ペンペンマーク、scope スコープの筒、lens レンズ
  // 動く部品：bolt 右の横のボルト（撃つたびに引いて弾を込める）、clip 左手で込める光る弾の束（リロードの間だけ見せる）
  const SNP_S = 1;
  function snipe(R) {
    const K = Kit(), KB = Kit(), by = .03, sy = .158;   // by：筒の高さ、sy：スコープの高さ
    // 機関部：横から見た形 [y, z]
    const recv = path([['M', -.035, -.1], ['L', .06, -.1], ['Q', .084, -.1, .084, -.078], ['L', .084, .24], ['Q', .084, .272, .058, .276], ['L', -.016, .276], ['Q', -.04, .274, -.04, .25], ['L', -.035, -.1]]);
    K.add(R.body, extYZ(recv, .104, .008));
    K.add(R.panel, extYZ(inset(recv, .02), .12, .004));
    // 台じり：うしろへ短く、下へ太くなる。うしろのはしは金の板（ヒレが短いので、構えたときに体にささらない長さ）
    const stock = path([['M', .072, -.096], ['L', .068, -.172], ['Q', .066, -.186, .05, -.188], ['L', -.118, -.192], ['Q', -.15, -.19, -.146, -.162], ['Q', -.1, -.122, -.032, -.1]]);
    K.add(R.panel, extYZ(stock, .09, .01));
    K.add(R.body, extYZ(path([['M', .08, -.184], ['L', -.152, -.19], ['Q', -.168, -.192, -.166, -.206], ['L', .072, -.206], ['Q', .088, -.206, .086, -.192]]), .1, .006));
    K.add(R.ring, extYZ(strip([[.06, -.112], [.057, -.17]], .016), .096, .003));   // 台じりの上の金の帯
    // ペンペンマーク：台じりの横（金。両側に見える）
    const mh = .08, mk = MARK.map(([x, y]) => [y * mh - .03, x * mh - .142]);
    K.add(M_INK, extYZ(inset(mk, -.006), .098, .002), false);
    K.add(R.mark, extYZ(mk, .104, .003));
    // にぎり：うしろへ傾いて下へ（右手の中を通る）
    K.add(R.grip, extYZ(path([['M', -.03, -.062], ['L', -.168, -.104], ['Q', -.19, -.108, -.188, -.082], ['L', -.176, -.036], ['L', -.03, .028]]), .072, .008));
    K.add(R.body, at(ball(.03, 1.25, .6, 1.4), 0, -.18, -.09));   // にぎりの底の金
    // 引き金の守り（金の輪）と引き金
    K.add(R.body, extYZ(strip(path([['M', -.036, .1], ['L', -.088, .1], ['Q', -.112, .096, -.108, .062], ['L', -.092, .03]], 6), .016), .03, .003));
    K.add(M_INK, extYZ(strip(path([['M', -.036, .064], ['Q', -.06, .062, -.078, .046]], 5), .014, .6), .02, .002));
    // 先台（筒の下）：左手でにぎる所。前のはしは金
    const fore = path([['M', -.036, .2], ['L', -.058, .23], ['L', -.06, .5], ['Q', -.06, .53, -.034, .534], ['L', .028, .534], ['L', .028, .2]]);
    K.add(R.panel, extYZ(fore, .084, .008));
    K.add(R.ring, extYZ(strip([[-.056, .505], [.024, .505]], .026), .092, .003));
    K.add(M_INK, [.3, .36, .42].map(z => extYZ(strip([[-.052, z], [-.02, z]], .012), .09, 0)), false);   // すべり止めの溝
    // 筒：銀の長い筒に金の輪。先は金の制退器（横に黒い穴）、中が光る
    K.add(R.barrel, at(lathe([[.036, .27], [.033, .42], [.03, .98]], 14), 0, by, 0));
    const ring = (za, zb, r) => lathe([[r * .94, za], [r * 1.06, (za + zb) / 2], [r * .94, zb]], 14);
    K.add(R.ring, [ring(.6, .63, .04), ring(.8, .83, .038)].map(g => at(g, 0, by, 0)));
    K.add(R.body, at(lathe([[.034, .96], [.05, .975], [.05, 1.075], [.042, 1.085]], 14), 0, by, 0));
    K.add(M_INK, [1.0, 1.04].map(z => at(new T.BoxGeometry(.106, .022, .02), 0, by, z)), false);
    K.add(R.glow, at(ball(.026, 1, 1, .45), 0, by, 1.08));
    // スコープ：太い筒の前後がふくらむ。前のレンズは光る（ねらわれた相手からきらっと見える）。金の台で機関部にのせる
    K.add(R.scope, at(lathe([[.04, -.13], [.05, -.12], [.05, -.085], [.036, -.06], [.036, .26], [.06, .32], [.062, .39], [.054, .4]], 16), 0, sy, 0));
    K.add(R.lens, at(ball(.052, 1, 1, .3), 0, sy, .398));
    K.add(M_INK, at(ball(.042, 1, 1, .2), 0, sy, -.13), false);
    K.add(R.ring, [ring(-.105, -.09, .052), ring(.3, .315, .062), ring(.005, .045, .041), ring(.18, .22, .041)].map(g => at(g, 0, sy, 0)));
    K.add(R.body, [.025, .2].map(z => at(new T.BoxGeometry(.04, .07, .03), 0, .1, z)));
    K.add(R.body, lathe([[.018, sy + .03], [.022, sy + .058], [.018, sy + .064]], 10).rotateX(-Math.PI / 2).translate(0, 0, .1));   // 上のつまみ（lathe の z を上へ）
    // 横の宝石（左右）と金のふち、左の横の光る弾の口
    K.add(R.gem, [1, -1].map(sd => at(ball(.026, .42, 1, 1), sd * .061, .022, .18)));
    K.add(R.ring, [1, -1].map(sd => { const g = new T.TorusGeometry(.031, .006, 5, 16); g.rotateY(Math.PI / 2); g.translate(sd * .06, .022, .18); return g; }));
    K.add(M_INK, at(new T.BoxGeometry(.012, .046, .12), .056, .03, .05), false);
    K.add(R.glow, at(new T.BoxGeometry(.012, .03, .1), .06, .03, .05));
    // ボルト：右の横の取っ手（金の玉）。撃つたびに引いて戻す
    const ba = [-.03, .064, -.04], bb = [-.08, .066, -.05], bc = [-.1, .04, -.06];
    KB.add(R.body, hornGeo(ba, bb, bc, .012, .011, 6, 6));
    KB.add(R.body, at(ball(.024), bc[0], bc[1], bc[2]));
    KB.add(R.barrel, at(new T.CylinderGeometry(.018, .018, .1, 10).rotateX(Math.PI / 2), -.03, .062, -.05));
    // 弾の束（リロードで左手に持つ）：光る弾が5つならぶ
    const KC = Kit();
    KC.add(R.body, at(new T.BoxGeometry(.03, .022, .14), 0, -.02, 0));
    KC.add(R.glow, [-.05, -.025, 0, .025, .05].map(z => at(lathe([[.009, -.03], [.011, 0], [.006, .03], [.001, .036]], 8).rotateX(-Math.PI / 2), 0, .01, z)));
    // 手の位置（grip の座標）：右手はにぎりの真ん中、左手は先台の根元の下
    return { parts: K.done(), bolt: KB.done(), clip: KC.done(), tipZ: 1.085, tipY: by, len: 1.31, snipe: true, hands: [[0, -.1, -.052], [0, -.064, .235]], boltK: bc, port: [.11, .03, .06] };
  }

  // ----- ロケットランチャー（rocket のひな形）：右の肩にかつぐ太い筒（宝箱の武器。弾は3発） -----
  // 座標（ここだけ）：z が筒の口の向き、y が上、x が横（-x が右＝外の側、+x が左＝頭の側）。右手でにぎる所の上（にぎりと筒の間）が原点。両手持ちの柄（grip）にそのまま置く
  // ヒレが短いので、左手の持ち手は筒の左下（頭の側）へ腕で出す（筒の真下だと、右の肩の筒まで左のヒレが届かない）
  // 試合のカメラはうしろから見るので、うしろ（噴射口の羽根と光る芯・上の残りの弾のランプ）をいちばん作りこむ
  // body 金具（金）、panel 筒の面（紺）、metal 噴射口とロケットの胴、inner 噴射口の中、ring 輪、glow 光る所、grip にぎり、gem 宝石、mark ペンペンマーク、pad 肩当て、lens 照準のレンズ、nose ロケットの先、fin ロケットの羽
  // 動く部品：shell 筒に入っているロケット（先が口から見える。撃つと消え、次が込められると出る。飛ぶ弾にも同じ形を使う）、lamps 残りの弾のランプ3つ（撃つたびに1つ消える）
  const RKT_S = 1;
  function rocket(R) {
    const K = Kit(), ty = .14, r = .1, Y = g => at(g, 0, ty, 0);   // ty：筒の中心の高さ、r：筒の太さ（半径）
    const ring = (za, zb, rr) => lathe([[rr * .94, za], [rr * 1.06, (za + zb) / 2], [rr * .94, zb]], 20);
    const cone = (rr, hh, n = 6) => { const g = new T.ConeGeometry(rr, hh, n); g.rotateX(Math.PI / 2); g.translate(0, 0, hh / 2); return g; };
    const rbox = (y0, y1, z0, z1, c) => path([['M', y0 + c, z0], ['L', y1 - c, z0], ['Q', y1, z0, y1, z0 + c], ['L', y1, z1 - c], ['Q', y1, z1, y1 - c, z1], ['L', y0 + c, z1], ['Q', y0, z1, y0, z1 - c], ['L', y0, z0 + c], ['Q', y0, z0, y0 + c, z0]], 4);
    // 筒：紺の太い筒（まん中が少しふくらむ）に金の帯
    K.add(R.panel, Y(lathe([[r, -.45], [r * 1.025, -.1], [r * 1.025, .2], [r, .45]], 20)));
    K.add(R.ring, [ring(-.45, -.39, .106), ring(.23, .27, .107), ring(.4, .45, .106)].map(Y));
    K.add(R.body, at(new T.BoxGeometry(.034, .02, .42), 0, ty + r + .006, .02));   // 上の金の背骨
    // 筒の口：金のラッパ。ふちに王冠のとげ6本（先に玉）。中は暗く、ロケットの先がのぞく
    K.add(R.body, Y(lathe([[.1, .44], [.104, .5], [.122, .565], [.132, .6], [.12, .604], [.09, .53]], 20)));
    K.add(M_INK, Y(new T.CircleGeometry(.092, 20).translate(0, 0, .53)), false);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), d = [c * .3, s * .3, 1], e = .07 / Math.hypot(...d), p = [c * .126, ty + s * .126, .595];
      K.add(R.body, [place(cone(.024, .07), p, d), at(ball(.014, 1, 1, 1, 8), p[0] + d[0] * e, p[1] + d[1] * e, p[2] + d[2] * e)]);
    }
    // うしろの噴射口：銀のラッパ（金のふち。中は暗い）。中に金の羽根（X の形）と、光る芯と輪
    // 内側（暗い）は面を筒の中心へ向けるので、ろくろの向きをそのまま使う（lathe は下から上へ並べかえるため使わない）
    const inner = (prof, seg = 20) => new T.LatheGeometry(prof.map(([a, h]) => V2(a, h)), seg).rotateX(Math.PI / 2);
    K.add(R.metal, Y(lathe([[.156, -.602], [.152, -.585], [.116, -.5], [.1, -.44]], 20)));
    K.add(R.inner, Y(inner([[.07, -.47], [.142, -.592], [.156, -.602]])));
    K.add(R.ring, Y(new T.TorusGeometry(.152, .011, 6, 24).translate(0, 0, -.598)));
    K.add(M_INK, Y(new T.CircleGeometry(.072, 20).rotateY(Math.PI).translate(0, 0, -.47)), false);
    K.add(R.glow, [Y(ball(.05, 1, 1, .4).translate(0, 0, -.48)), Y(new T.TorusGeometry(.083, .009, 5, 22).translate(0, 0, -.505))]);
    K.add(R.body, [Math.PI / 4, -Math.PI / 4].map(q => Y(extYZ([[-.06, -.53], [.06, -.53], [.12, -.578], [-.12, -.578]], .01, .002).rotateZ(q))));
    K.add(R.body, Y(ball(.022, 1, 1, .8).translate(0, 0, -.555)));
    // 上のうしろ：残りの弾のランプ台（金。上の面をうしろ上へ向けて、試合のカメラから3つのランプが見える）
    const pTop = [.262, -.38], pFr = [.3, -.22], th = Math.atan2(pFr[0] - pTop[0], pFr[1] - pTop[1]);
    K.add(R.body, extYZ([[.225, -.385], pTop, pFr, [.225, -.2]], .14, .006));
    const onTop = (z, up) => { const k = (z - pTop[1]) / (pFr[1] - pTop[1]); return [pTop[0] + (pFr[0] - pTop[0]) * k + Math.cos(th) * up, z - Math.sin(th) * up]; };
    const [ly, lz] = onTop(-.3, .004), LX = [-.042, 0, .042];
    K.add(M_INK, at(new T.BoxGeometry(.124, .006, .12).rotateX(-th), 0, ly - .002, lz), false);
    K.add(M_INK, LX.map(x => at(ball(.025, 1, .3, 1).rotateX(-th), x, ly, lz)), false);
    const KL = LX.map(x => { const k = Kit(); k.add(R.glow, at(ball(.018, 1, .62, 1).rotateX(-th), x, ly + .002, lz)); return k; });
    // 前の上：照準（金の輪と台。中に光るレンズ）
    K.add(R.body, at(new T.BoxGeometry(.046, .056, .05), 0, .268, .32));
    const circ = (rr, n = 20) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * rr, Math.sin(a) * rr]; });
    K.add(R.body, extXY(circ(.052).map(([x, y]) => [x, y + .345]), .312, .016, .004, [circ(.036).map(([x, y]) => [x, y + .345]).reverse()]));
    K.add(R.lens, at(ball(.037, 1, 1, .16), 0, .345, .32));
    // 横の箱（左右。金のわくに紺の板）：ペンペンマーク（金）と青い宝石
    const bx = rbox(ty - .06, ty + .06, -.02, .2, .022);
    K.add(R.body, extYZ(bx, .226, .006));
    K.add(R.panel, extYZ(inset(bx, .016), .234, .003));
    const mh = .072, mk = MARK.map(([x, y]) => [y * mh + ty, x * mh + .058]);
    K.add(M_INK, extYZ(inset(mk, -.006), .238, .002), false);
    K.add(R.mark, extYZ(mk, .244, .003));
    K.add(R.gem, [1, -1].map(sd => at(ball(.022, .42, 1, 1), sd * .121, ty, .152)));
    K.add(R.ring, [1, -1].map(sd => new T.TorusGeometry(.027, .006, 5, 16).rotateY(Math.PI / 2).translate(sd * .12, ty, .152)));
    // 下のうしろ：肩当て（革。筒の下半分をつつむ）。ぬい目は暗い線
    K.add(R.pad, Y(new T.CylinderGeometry(.119, .119, .26, 18, 1, false, -Math.PI * .62, Math.PI * 1.24).rotateX(Math.PI / 2).translate(0, 0, -.2)));
    K.add(M_INK, [-.27, -.13].map(z => Y(new T.CylinderGeometry(.1205, .1205, .008, 18, 1, true, -Math.PI * .6, Math.PI * 1.2).rotateX(Math.PI / 2).translate(0, 0, z))), false);
    // 右手のにぎり（うしろへ傾いて下へ）と金の台、引き金の守りと引き金
    K.add(R.grip, extYZ(path([['M', .06, -.075], ['L', -.14, -.115], ['Q', -.165, -.12, -.163, -.092], ['L', -.152, -.045], ['L', .06, .015]]), .072, .008));
    K.add(R.body, [at(ball(.03, 1.25, .6, 1.4), 0, -.157, -.1), at(new T.BoxGeometry(.085, .05, .16), 0, .045, -.03)]);
    K.add(R.ring, extYZ(strip([[.012, -.082], [.012, .012]], .018), .08, .003));   // にぎりの上の金の帯
    K.add(R.body, extYZ(strip(path([['M', .04, .11], ['L', -.035, .11], ['Q', -.065, .106, -.062, .066], ['L', -.046, .02]], 6), .018), .03, .003));
    K.add(M_INK, extYZ(strip(path([['M', .03, .072], ['Q', .0, .07, -.028, .05]], 5), .016, .6), .02, .002), false);
    // 左手の持ち手：筒の前の左下から、少し下へ曲がった金の腕で頭の側へ出す（つけ根に青い宝石、腕の両はしに金の輪）。前の面にすべり止めの溝
    // 位置 fx・fz（2026-12-18 作者「手が横になってる感じがロケランっぽくていい」）：筒はほっぺの横（体の中心から 0.57 外・高さ 1.08。これより内だと卵形の体にめりこむ）。
    // 左のヒレ（付け根は体の前の左）が、くちばしの前を横切って届く所（1.36倍の伸び）
    const fx = .38, fz = .46;
    K.add(R.body, hornGeo([0, .06, fz], [fx * .55, .03, fz], [fx, .07, fz], .021, .021, 10, 8));
    K.add(R.ring, [.13, fx - .06].map(x => new T.TorusGeometry(.026, .008, 5, 14).rotateY(Math.PI / 2).translate(x, x < .2 ? .05 : .055, fz)));
    K.add(R.body, at(new T.BoxGeometry(.05, .05, .074), fx, .07, fz));   // 腕の先の金具（持ち手のつけ根）
    K.add(R.gem, at(ball(.024, 1, 1, .42), .085, .062, fz + .034));
    K.add(R.ring, new T.TorusGeometry(.029, .006, 5, 16).translate(.085, .062, fz + .032));
    K.add(R.grip, at(extYZ(path([['M', .07, -.032], ['L', -.1, -.042], ['Q', -.125, -.042, -.125, -.018], ['L', -.122, .028], ['Q', -.12, .048, -.1, .048], ['L', .07, .042]]), .062, .008), fx, 0, fz));
    K.add(R.body, at(ball(.03, .95, .5, 1.25), fx, -.128, fz + .003));
    K.add(M_INK, [-.02, -.05, -.08].map(y => at(new T.BoxGeometry(.064, .011, .012), fx, y, fz + .046)), false);
    // ロケット（筒の y の高さに置く。先が筒の口から出る）：赤い先に金の帯、銀の胴、紺の羽、うしろに光
    const KS = Kit();
    KS.add(R.nose, lathe([[.064, .53], [.062, .58], [.05, .64], [.03, .686], [.006, .712]], 16));
    KS.add(R.body, [lathe([[.062, .515], [.069, .53], [.062, .546]], 16), at(ball(.011, 1, 1, 1, 8), 0, 0, .71)]);
    KS.add(R.metal, lathe([[.05, .29], [.058, .31], [.058, .52]], 14));
    KS.add(R.fin, [0, 1, 2, 3].map(i => extYZ([[.05, .3], [.092, .29], [.092, .33], [.05, .4]], .012, .002).rotateZ(i * Math.PI / 2 + Math.PI / 4)));
    KS.add(R.glow, at(ball(.034, 1, 1, .5), 0, 0, .288));
    return { parts: K.done(), shell: KS.done(), lamps: KL.map(k => k.done()), ty, tipZ: .712, tipY: ty, len: 1.31, rocket: true, hands: [[0, -.06, -.06], [fx, -.03, fz + .005]] };
  }

  // ----- グローブ（glove のひな形）：ヒレの先にかぶせる大きな拳と手甲。左右で1組 -----
  // 座標（ここだけ）：手（ヒレの先）が原点。-y が拳の先（なぐる面）、+x が手の甲（外の側）、+z が親指の側（ヒレを下ろしたときの前）。左手の形で作り、右手は x の鏡うつし
  // ペンペンのヒレは短く指がないので、拳はヒレの先より大きくする（作者「結構ゴツ目に。体に多少かぶるのはいい」）。手甲はヒレの先の半分をつつむ（ヒレの断面：厚み ±0.04・幅 ±0.125）
  // 試合のカメラはうしろから見る。ヒレは外の側をうしろへ向けてねじってあるので、手の甲（金のペンペンマークと宝石）と手甲の外の側がよく見える
  // metal 指と手の甲の板、plate 指の関節の板、palm 手のひら、body 金具（金）、panel 手首の帯（紺）、strap 革のベルト、gem 宝石、mark ペンペンマーク、cuff 手甲の外、inner 手甲の中、stud こぶしの鋲
  const GLV_S = 1.12;
  function glove(R) {
    const K = Kit(), KC = Kit();   // K 拳（手首で曲がる）、KC 手首の帯と手甲（ヒレにそったまま）
    const sq = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    // 角の丸い箱：球の点を箱の面へ寄せる（e が小さいほど角ばる）
    const rbox = (rx, ry, rz, e = .5, seg = 14) => {
      const g = new T.SphereGeometry(1, seg, Math.max(8, seg * .75 | 0)), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, sq(p.getX(i), e) * rx, sq(p.getY(i), e) * ry, sq(p.getZ(i), e) * rz);
      g.computeVertexNormals(); return g;
    };
    const rz = (g, a) => { g.rotateZ(a); return g; };
    // 手首から上の回転体（y が軸。点は下から上へ並べると面が外を向く）
    const ly = (prof, seg = 22) => new T.LatheGeometry(prof.map(([r, h]) => V2(Math.max(1e-4, r), h)), seg);
    // 拳：手のひらのかたまり（紺）に、手の甲の鎧（金のふちの銀の板）をかぶせる。ヒレの先（原点の少し下）をつつむ
    K.add(R.palm, at(rbox(.118, .118, .158, .5), -.012, -.1, 0));
    K.add(R.body, at(rbox(.05, .122, .172, .42), .068, -.1, 0));
    K.add(R.metal, at(rbox(.054, .114, .166, .42), .08, -.1, 0));
    // 指：4本（+z が人さし指）。なぐる面の太い関節（銀）、手のひらへ巻きこむ2段。小指の側は少し小さい
    const FZ = [.123, .041, -.041, -.121], FS = [1, 1, .96, .88];
    FZ.forEach((z, i) => {
      const s = FS[i];
      K.add(R.plate, at(rz(rbox(.066 * s, .05, .039, .5, 12), -.12), .045, -.243, z));
      K.add(R.metal, at(rz(rbox(.044 * s, .046, .036, .55, 12), .62), -.068, -.232, z));
      K.add(R.metal, at(rz(rbox(.034 * s, .036, .033, .6, 10), 1.3), -.122, -.17, z));
    });
    // こぶしの金の板と、とげ4本（なぐる武器だとわかるように）
    K.add(R.body, at(rz(rbox(.024, .026, .158, .45, 12), -.5), .082, -.27, 0));
    K.add(R.stud, FZ.map((z, i) => place(new T.ConeGeometry(.02 * FS[i], .045, 4).rotateZ(Math.PI / 4).rotateX(Math.PI / 2), [.094, -.288, z * .95], [.6, -1, 0])));
    // 親指：+z の側のつけ根から、手のひらの前を横切って人さし指と中指の上へ
    K.add(R.metal, at(rz(rbox(.058, .07, .048, .55, 12), .35), -.04, -.085, .168));
    K.add(R.plate, at(rbox(.045, .042, .07, .55, 12), -.13, -.2, .085));
    // 手の甲：金のペンペンマーク（王冠のとがりを拳の先へ）と大きな青い宝石。ふちは黒い帯
    const mh = .19, my = -.11, mk = MARK.map(([x, y]) => [-y * mh + my, x * mh]);
    K.add(M_INK, at(extYZ(inset(mk, -.008), .02, .002), .128, 0, 0), false);
    K.add(R.mark, at(extYZ(mk, .03, .006), .134, 0, 0));
    K.add(R.gem, at(ball(.046, .55, 1, 1, 12), .152, my + .02 * mh, 0));
    K.add(R.body, at(new T.TorusGeometry(.046, .009, 6, 18).rotateY(Math.PI / 2), .15, my + .02 * mh, 0));
    // 手首：紺の帯と革のベルト（外の側に金の留め金）
    KC.add(R.panel, ly([[.132, -.015], [.143, 0], [.143, .06], [.135, .072]]));
    KC.add(R.strap, ly([[.146, .014], [.151, .02], [.151, .046], [.146, .052]]));
    KC.add(R.body, [at(new T.BoxGeometry(.024, .048, .058), .155, .033, 0), at(new T.BoxGeometry(.03, .016, .02), .16, .033, 0)]);
    // 手甲：手首から上へ少し広がる銀の筒（中は紺）。上のふちは金
    KC.add(R.cuff, ly([[.148, .066], [.153, .13], [.163, .19], [.176, .235]]));
    KC.add(R.inner, ly([[.168, .235], [.152, .18], [.14, .08]]));
    KC.add(R.body, ly([[.168, .222], [.186, .23], [.188, .242], [.172, .248]]));
    // 王冠のふち：手甲の下のふちに金のとがり8つ（拳の向きへ）。先に金の玉
    const tri = extXY([[-.034, 0], [.034, 0], [.009, -.058], [0, -.072], [-.009, -.058]], -.006, .012, .003);
    for (let i = 0; i < 8; i++) {
      const a = (i + .5) / 8 * Math.PI * 2, rr = .153;
      KC.add(R.body, [tri.clone().rotateX(-.12).rotateY(a).translate(Math.sin(a) * rr, .1, Math.cos(a) * rr), at(ball(.011, 1, 1, 1, 8), Math.sin(a) * (rr + .002), .03, Math.cos(a) * (rr + .002))]);
    }
    KC.add(R.body, ly([[.15, .088], [.158, .095], [.158, .118], [.15, .124]]));   // とがりの根元の金の帯
    // 手甲の外の側：金の鋲2つ
    KC.add(R.body, [.15, .2].map(y => at(ball(.016, .6, 1, 1, 8), .16 + (y - .15) * .2, y, 0)));
    // 手甲の前とうしろ（±z）：金の羽（平たい刃の形）。根元から外へ出て、ひじの向きへ反る。外の側に紺の筋
    const fin = path([['M', .1, .15], ['Q', .13, .26, .27, .265], ['Q', .21, .225, .19, .185], ['Q', .18, .165, .18, .152]], 7);
    const vein = path([['M', .13, .17], ['Q', .16, .225, .235, .25]], 6);
    for (const sd of [1, -1]) {
      const f = sd > 0 ? fin : fin.map(([y, z]) => [y, -z]), v = sd > 0 ? vein : vein.map(([y, z]) => [y, -z]);
      KC.add(R.body, extYZ(f, .026, .006));
      KC.add(R.panel, [1, -1].map(sx => at(extYZ(strip(v, .012, .5), .004, 0), sx * .021, 0, 0)), false);
    }
    return { parts: K.done(), cuff: KC.done(), tipY: -.3, len: .62, glove: true };
  }

  // ----- レシピ（名前はすべて仮）。2026-12-27 に15本とも作り直した：形は js/weapons2.js（kit が作り方の名前）、ここは材質だけ。上のひな形（前の形）は、レシピに kit がないときだけ使う -----
  const M = MAT;
  const RECIPES = {
    // アイアンソード（2026-12-27 作り直した。形は js/weapons2.js）：鋼の木の葉の刃と彫った樋。ペンペンのツノのつば、紺の台にのせた金のマーク、王冠のツメの柄頭。盾は鉄のふちと紺の面に、金の王冠
    iron_sword: {
      sword: { kit: 'knight', blade: { flat: M.steel, edge: M.edge, inlay: { m: M.groove } }, arm: M.dark, accent: M.gold, mark: M.gold, panel: M.navy, gem: M.sapphire, grip: M.leather, metal: M.gold },
      shield: { kit: 'crown', rim: M.steel, field: M.navy, trim: M.gold, mark: M.gold, gem: M.sapphire, rivet: M.gold, back: M.leather, strap: M.strap },
    },
    // バーニングソード：炎の波打つ刃（焼けた鉄の色に、光る刃先と溶岩の筋）。黒鉄のつばから炎の舌。盾は深紅で上に炎
    burning_sword: {
      sword: { kit: 'burn', blade: { flat: M.ember }, fire: M.fire, blaze: M.blaze, lava: M.lava, arm: M.iron, metal: M.goldD, gem: M.ruby, grip: M.wrapR, band: M.crimson },
      shield: { kit: 'burn', rim: M.iron, field: M.crimson, trim: M.goldD, fire: M.fire, blaze: M.blaze, lava: M.lava, mark: M.gold, markIn: M.goldL, gem: M.ruby, rivet: M.gold, back: M.leather, strap: M.strap },
    },
    // フロストソード：氷の刃（段のついた結晶の形・白い刃先・青く光るルーン）。銀のつばに氷の結晶。盾は氷の青で上に結晶
    frost_sword: {
      sword: { kit: 'frost', blade: { flat: M.frost, edge: M.rime }, rune: M.rune, ice: M.ice, arm: M.bsteel, metal: M.silver, panel: M.glacier, gem: M.aqua, grip: M.wrapB },
      shield: { kit: 'frost', rim: M.silver, brace: M.bsteel, field: M.glacier, snow: M.rime, ice: M.ice, mark: M.aqua, gem: M.sapphire, rivet: M.silver, back: M.leather, strap: M.strap },
    },
    // ----- 大剣 -----
    // ヘビーブレード：鋼の刃に暗い樋。峰はのこぎりの歯と、斜めの線のかどにペンペンの角（金）。暗い鉄のヒレに金のふち、円盤の柄頭
    heavy_blade: {
      great: { kit: 'heavy', blade: { flat: M.gunmetal, edgeM: M.edge }, edge2: M.steel, groove: M.groove, spineM: M.dark, frame: M.gold, panel: M.navy, plate: M.dark, gem: M.sapphire, grip: M.leather },
    },
    // ボルケーノブレード：黒い溶岩の刃。刃先はぎざぎざに光り、面に溶岩のひび。峰は岩のこぶの間から溶岩がのぞく。ヒレは炎の舌
    volcano_blade: {
      great: { kit: 'volcano', rock: M.iron, step: M.ember, fire: M.fire, blaze: M.blaze, lava: M.lava, frame: M.goldD, gem: M.ruby, grip: M.wrapR, band: M.crimson },
    },
    // ブリザードブレード：氷の刃。刃先は段のついた白い霜、面に青く光るルーン。峰から氷の結晶がならんで生え、ヒレも結晶。柄頭は雪の結晶
    blizzard_blade: {
      great: { kit: 'blizzard', blade: { flat: M.frost, edge: M.rime }, rune: M.rune, ice: M.ice, arm: M.bsteel, frame: M.silver, panel: M.glacier, gem: M.aqua, grip: M.wrapB },
    },
    // ----- 双剣。2本で1組（左手も同じ形） -----
    // ツインファング：鋼の牙の刃に光る刃先、暗い峰とぎざぎざ。金の王冠と青い宝石、紺の交差巻き、暗い鉄の弓と輪に銀のとげ
    twin_fang: {
      dual: { kit: 'twin', blade: { flat: M.silver, edge: M.plasma }, edge2: M.rune, groove: M.gunmetal, spineM: M.dark, frame: M.gold, gem: M.sapphire, spike: M.silver, grip: M.wrapB, band: M.navy },
    },
    // ボルトファング：黒い刃に、稲妻の形に折れて光る黄色の刃先と、刃の面を走る稲妻。紫の宝石、黒紫の巻き、黄色いとげ
    bolt_fang: {
      dual: { kit: 'bolt', blade: { flat: M.storm, edge: M.volt }, glow: M.voltL, spineM: M.dark, frame: M.gold, gem: M.amethyst, grip: M.wrapV, band: M.violet },
    },
    // ゲイルファング：白い羽を6枚重ねた刃（ふちは緑に光る）と、濃い緑の峰。つばに風の輪が1つ、マークは花びらを羽に割って緑の石。銀の弓に流れる羽
    gale_fang: {
      dual: { kit: 'gale', blade: { flat: M.plume, edge: M.gale }, mint: M.mint, leaf: M.emerald, dark: M.wrapG, frame: M.silver, gem: M.emerald, grip: M.wrapG },
    },
    // ----- 銃。ブラスター：片手で持つ光線銃。glow が弾の色 -----
    // ブルーブラスター：紺の胴に金のふち、銀の筒に金の輪。照門は金の王冠、横に青い宝石。光る所は水色
    blue_blaster: {
      gun: { kit: 'blue', frame: M.gold, trim: M.gold, panel: M.navy, barrel: M.steel, dark: M.dark, glow: M.plasma, grip: M.wrapB, gem: M.sapphire },
    },
    // フラッシュブラスター：真珠色の胴に、金の太陽の円盤（うしろへ光線のとげ、前へ光線3本）。筒のまわりに太陽の輪、銃口は八つの星形。光る所は金色、黄色い宝石
    flash_blaster: {
      gun: { kit: 'sun', frame: M.gold, trim: M.gold, panel: M.pearl, dark: M.dark, glow: M.lumen, ray: M.lumenW, grip: M.wrapL, gem: M.topaz },
    },
    // サイクロンブラスター：しずくの形の白い胴に、流れる緑の羽。横のくぼみに台風の渦、筒のまわりに羽根車、銃口は竜巻。マークは銀のふちに緑の石
    cyclone_blaster: {
      gun: { kit: 'wind', frame: M.silver, trim: M.silver, panel: M.plume, mint: M.mint, deep: M.wrapG, dark: M.dark, glow: M.gale, grip: M.wrapG, gem: M.emerald },
    },
    // ----- スナイパー。両手で持つ長い銃。glow が弾の色とスコープのレンズ -----
    // ブルースナイパー：紺の機関部と台じりに金のふち、銀の長い筒に金の輪と金の制退器。こい紺のスコープに水色に光るレンズ。台じりの横に金のペンペンマーク、横に青い宝石
    blue_sniper: {
      snipe: { kit: 'crown', frame: M.gold, panel: M.navy, barrel: M.steel, dark: M.dark, glow: M.plasma, grip: M.wrapB, gem: M.sapphire, scope: M.scopeN },
    },
    // ----- ロケットランチャー。右の肩にかつぐ太い筒。宝箱の武器（1本だけ・属性なし） -----
    // クラウンバズーカ：紺の筒に金の帯と金の背骨、口は王冠のとげのある金のラッパ、うしろは銀の噴射口に金の羽根と水色の光。横の箱に金のペンペンマークと青い宝石、上に残りの弾のランプ3つ。ロケットの先は赤
    crown_bazooka: {
      rocket: { kit: 'crown', frame: M.gold, panel: M.navy, metal: M.gunmetal, inner: M.bore, dark: M.dark, glow: M.plasma, grip: M.wrapB, gem: M.sapphire, pad: M.leather, nose: M.ruby },
    },
    // ----- グローブ。ヒレの先にかぶせる大きな拳と手甲。左右で1組 -----
    // アイアンナックル：紺の手に銀の鎧の板、こぶしに金の板ととげ。手の甲に金のペンペンマークと大きな青い宝石。紺の手首に革のベルト、銀の手甲に王冠のふちと金の羽
    iron_knuckle: {
      glove: { kit: 'crown', frame: M.gold, metal: M.steel, plate: M.silver, palm: M.navy, strap: M.leather, gem: M.sapphire },
    },
    // ===== 新しい4種（2026-12-31。形は js/weapons3.js） =====
    // アイアンスピア：穂先ぜんたいが大きなペンペンマーク（まん中は鋼の刃、左右は金のツノ）。金の王冠が刃をつかむ。こい紺の柄
    iron_spear: {
      spear: { kit: 'iron', blade: { flat: M.steel, edge: M.edge, inlay: M.groove }, arm: M.dark, frame: M.gold, panel: M.navy, gem: M.sapphire, grip: M.leather, shaft: M.scopeN },
    },
    // ヘビーハンマー：八角の太い頭（打つ面に大きな金のペンペンマーク）・金の帯・横に紺の台と青い石・上に王冠。頭は別の組（ためると大きくなる）
    heavy_hammer: {
      hammer: { kit: 'heavy', flat: M.gunmetal, steel: M.steel, plate: M.dark, frame: M.gold, panel: M.navy, gem: M.sapphire, grip: M.leather, shaft: M.scopeN },
    },
    // ブルーロッド：中が光る大きな青い結晶を、ツノの形の金の腕2本が抱く（先ぜんたいがペンペンマーク）。紺の羽・金の王冠・金のらせんの柄
    blue_rod: {
      staff: { kit: 'blue', frame: M.gold, panel: M.navy, arm: M.dark, gem: M.sapphire, glow: M.plasma, grip: M.leather, shaft: M.scopeN },
    },
    // ツノスリング：左右の叉がペンペンの金のツノ。赤いゴムと革の玉受け（毎コマ形が変わる）・まん中に大きな金のマークと小さい王冠・紺の羽
    horn_sling: {
      sling: { kit: 'horn', frame: M.gold, panel: M.navy, arm: M.dark, gem: M.sapphire, grip: M.leather, shaft: M.scopeN },
    },
    // ギアヨーヨー：紺のほうろうの円盤2枚に、はがねの歯先の金の歯車。面に大きな金のペンペンマーク。赤い糸と金の指輪（2027-01-01。js/yoyo.js）
    gear_yoyo: {
      yoyo: { kit: 'gear', frame: M.gold, panel: M.navy, steel: M.steel, arm: M.dark, gem: M.sapphire, cord: { c: 0xe23a35, sh: 0xa8688e, gl: .6 } },
    },
    // ===== 新しい4種の属性の1本（2027-01-01。形は js/weapons4.js） =====
    // フレイムランス：黒鉄のかがり火のかごから、波打つ炎の刃が立ちのぼる。赤い吹き流し・溶岩をはめこんだマーク
    flame_spear: {
      spear: { kit: 'flame', blade: { flat: M.ember }, fire: M.fire, blaze: M.blaze, lava: M.lava, arm: M.iron, frame: M.goldD, gem: M.ruby, grip: M.wrapR, band: M.crimson, shaft: M.iron },
    },
    // フロストハンマー：大きな氷のかたまりを銀のわくが抱く。上に結晶の山・下につらら・打つ面に雪の結晶。頭は別の組（ためると大きくなる）
    frost_hammer: {
      hammer: { kit: 'frost', frost: M.frost, rime: M.rime, ice: M.ice, glow: M.rune, frame: M.silver, arm: M.bsteel, panel: M.glacier, gem: M.aqua, grip: M.wrapB, shaft: M.scopeN },
    },
    // クレセントロッド：大きな三日月が、宙にうく闇の玉をだく。コウモリの翼・月の銀のマーク・夜の色の柄
    moon_rod: {
      staff: { kit: 'moon', frame: M.moon, panel: M.violet, arm: M.night, gem: M.abyss, glow: M.gloom, grip: M.wrapV, shaft: M.night },
    },
    // ウイングスリング：左右の叉が、広げた白いつばさ。銀の骨と緑の石・緑のゴム
    wing_sling: {
      sling: { kit: 'wing', frame: M.silver, plume: M.plume, edge: M.gale, mint: M.mint, arm: M.wrapG, gem: M.emerald, grip: M.wrapG, shaft: M.wrapG, rubber: M.emerald },
    },
  };


  const cache = {}, PC = {}, OLD = { sword, great, dual, gun, snipe, rocket, glove, shield };
  // 1本ぶんの形：レシピに kit があれば作り直した形（js/weapons2.js）、なければ上のひな形
  const mkW = R => { const mk = k => (R[k].kit ? K2[k][R[k].kit] : OLD[k])(R[k]); return { sw: mk(['great', 'dual', 'gun', 'snipe', 'rocket', 'glove', 'spear', 'hammer', 'staff', 'sling', 'yoyo', 'sword'].find(k => R[k])), sh: R.shield ? mk('shield') : null }; };
  return {
    K2, meshes,   // 見本のシート用
    has: id => !!RECIPES[id],
    // 武器を作る。g：手に持つ形、off：もう片方の手に持つ物（盾・双剣のもう1本）、tip：刃先、len：長さ、edge：片刃の刃の側（-1 なら -y。0 は両刃）
    build(id) {
      const R = RECIPES[id]; if (!R) return null;
      const c = cache[id] || (cache[id] = mkW(R));
      if (c.sw.glove) {
        // グローブ：右手（g）は左手の形を x で鏡うつし、左手（off）はそのまま。どちらもヒレの先（hand）に置く。tip は右の拳の先
        // 手首（userData.wrist）：拳だけが入る。手首を曲げても、手甲はヒレにそったまま（手甲の口がうしろへ向かない）
        const side = sx => { const o = new T.Group(), cf = meshes(c.sw.cuff), wr = new T.Group(), fs = meshes(c.sw.parts);
          cf.scale.set(sx * GLV_S, GLV_S, GLV_S); fs.scale.set(sx * GLV_S, GLV_S, GLV_S); wr.add(fs); o.add(cf, wr); o.userData.wrist = wr; return o; };
        const g = side(-1), off = side(1), tip = new T.Object3D(); tip.position.y = c.sw.tipY * GLV_S; g.userData.wrist.add(tip);
        return { g, off, tip, len: c.sw.len * GLV_S, shieldH: 0, edge: 0, pair: false, glove: true };
      }
      if (c.sw.rocket) {
        // ロケットランチャー：両手持ちの柄（grip）にそのまま置く（z が筒の口）。筒の中のロケット（shell）と残りの弾のランプ（lamps）は、弾の数で見せる・隠す
        const g = new T.Group(), body = meshes(c.sw.parts), shell = meshes(c.sw.shell), lamps = c.sw.lamps.map(meshes), tip = new T.Object3D();
        shell.position.y = c.sw.ty; g.add(body, shell, ...lamps); g.scale.setScalar(RKT_S); tip.position.set(0, c.sw.tipY, c.sw.tipZ); g.add(tip);
        return { g, off: null, tip, len: c.sw.len * RKT_S, shieldH: 0, edge: 0, pair: false, rocket: true, shell, lamps, hands: c.sw.hands.map(h => h.map(v => v * RKT_S)) };
      }
      if (c.sw.snipe) {
        // スナイパー：両手持ちの柄（grip）にそのまま置く（z が銃口）。ボルトと弾の束は別に動かす
        const g = new T.Group(), body = meshes(c.sw.parts), bolt = meshes(c.sw.bolt), clip = meshes(c.sw.clip), tip = new T.Object3D(); g.add(body, bolt); g.scale.setScalar(SNP_S);
        tip.position.set(0, c.sw.tipY, c.sw.tipZ); g.add(tip); clip.scale.setScalar(SNP_S);
        return { g, off: null, tip, len: c.sw.len * SNP_S, shieldH: 0, edge: 0, pair: false, snipe: true, bolt, clip, hands: c.sw.hands.map(h => h.map(v => v * SNP_S)), boltK: c.sw.boltK.map(v => v * SNP_S), port: c.sw.port.map(v => v * SNP_S) };
      }
      if (c.sw.gun) {
        // 銃：銃口（銃の z）を腕の向き（手の -y）に、銃の上（y）を手の z に合わせる。腕を前へ上げると、銃口が前・銃の上が上を向く
        const g = new T.Group(), inner = meshes(c.sw.parts), tip = new T.Object3D(); inner.rotation.x = Math.PI / 2; inner.scale.setScalar(GUN_S); g.add(inner);
        tip.position.set(0, c.sw.tipY, c.sw.tipZ); inner.add(tip);
        return { g, off: null, tip, len: c.sw.len * GUN_S, shieldH: 0, edge: 0, pair: false, gun: true };
      }
      const g = meshes(c.sw.parts), tip = new T.Object3D(); tip.position.z = c.sw.tipZ; g.add(tip);
      if (c.sw.sling) {
        // パチンコ：ゴムと玉受けは、持っている1つごとに形を持つ（引いた長さで毎コマ変わる。band.set）
        const band = K2.slingBand(R.sling), m = new T.Mesh(band.geo, c.sw.parts[0].mat), o = new T.Mesh(band.geo, outlineM); o.userData.ol = true; g.add(m, o); band.mesh = m;
        return { g, off: null, tip, len: c.sw.len, shieldH: 0, edge: 0, pair: false, hands: c.sw.hands.map(h => h.slice()), sling: true, band, hold: 0 };
      }
      if (c.sw.yoyo) {
        // ヨーヨー：糸と指輪は、持っている1つごとに形を持つ（手と円盤をつなぐ。毎コマ js/yoyo.js の place が決める）
        const q = K2.yoCord(R.yoyo), m = new T.Mesh(q.geo, c.sw.parts[0].mat), o = new T.Mesh(q.geo, outlineM), h = new T.Group(); o.userData.ol = true; h.add(m, o); g.add(h); q.g = h;
        return { g, off: null, tip, len: c.sw.len, shieldH: 0, edge: 0, pair: false, hands: c.sw.hands.map(h => h.slice()), yoyo: true, cord: q, hold: 0 };
      }
      const head = c.sw.head ? meshes(c.sw.head) : null; if (head) { head.position.z = c.sw.hz; g.add(head); }   // ハンマーの頭：柄と別に大きくできる
      const off = c.sh ? meshes(c.sh.parts) : c.sw.pair ? meshes(c.sw.parts) : null;   // 双剣は左手にも同じ形
      return { g, off, tip, len: c.sw.len, shieldH: c.sh ? c.sh.h : 0, edge: c.sw.edge || 0, pair: !!c.sw.pair, hands: c.sw.hands, head, polearm: !!c.sw.polearm, hold: c.sw.hold };
    },
    // 技で使う小物（積み木など。js/weapons3.js の props）。形と材質は使い回すので、こわさない
    prop(k) { return meshes(PC[k] || (PC[k] = K2.props[k]())); },
    // ロケットランチャーの筒の中のロケットと同じ形（飛ぶロケットに使う。形と材質は武器と使い回すので、こわさない）。z がロケットの先
    shell(id) {
      const R = RECIPES[id]; if (!R || !R.rocket) return null;
      const c = cache[id] || (cache[id] = mkW(R)), g = meshes(c.sw.shell); g.scale.setScalar(RKT_S); return g;
    },
    RECIPES, MAT,
  };
};
