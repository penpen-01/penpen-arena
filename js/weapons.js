// ペンペン ジオラマバトルアリーナ：武器のひな形（部品キット）
// 武器は部品（刃・つば・柄・柄頭・盾）の組み合わせで作る。部品の形・飾り・色を「レシピ」で変えると、別の武器になる
// ペンペンマーク（お腹のチューリップ）は、つばの真ん中（刃の根元）と盾に入れて「ペンペンの武器」だとわかるようにする
// 座標：武器は z が刃の向き（手で持つところが 0 付近）、y が刃の幅の向き、x が刃の面の向き。盾は x 横・y 上・z 前
window.WeaponKit = function (L) {
  const { THREE, toonMat, outlineM, SHARED, TULIP } = L;

  // ----- 材質：c 色、sh 影の色（掛け算）、gl つや、sp つやの色、glow 自分で光る（影でも暗くならない） -----
  const MC = {};
  function mat(m) {
    const k = JSON.stringify(m);
    if (!MC[k]) { MC[k] = toonMat(m.c, { shade: m.sh, gloss: m.gl, spec: m.sp, tint: m.glow ? m.c : 0, opacity: m.op }); SHARED.add(MC[k]); }
    return MC[k];
  }
  const MAT = {
    steel: { c: 0xd5dde8, sh: 0x8c99b6, gl: 1 },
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
      let w = o.w * (1 - .1 * s) * rcW(o, s);
      for (const [a, h] of (o.steps ? st[side > 0 ? 0 : 1] : st)) if (s > a && s < a + .07) w *= 1 + h * (1 - (s - a) / .07);
      const t0 = 1 - o.tip; return s < t0 ? w : w * Math.max(0, 1 - (s - t0) / o.tip);
    },
    // 大剣：幅の広い刃。根元は刃のない細い部分（リカッソ）、先はまっすぐな三角
    broad: o => (s, side) => {
      const w = o.w * (1 - .12 * s) * rcW(o, s), t0 = 1 - o.tip;
      return s < t0 ? w : w * Math.pow(Math.max(0, 1 - (s - t0) / o.tip), .92);
    },
    // 溶岩の岩：不ぞろいなぎざぎざ（ゆっくり出て、すっと戻る）。上と下でずらす
    jagged: o => (s, side) => {
      const rc = o.ricasso || 0, u = (s - rc) * o.teeth + (side > 0 ? 0 : .5), f = u - Math.floor(u), n = Math.floor(u);
      const tooth = f < .72 ? f / .72 : 1 - (f - .72) / .28, big = 1 + .35 * Math.sin(n * 2.7 + (side > 0 ? 0 : 1.3));   // 歯の大きさを少しずつ変える
      const k = Math.min(1, Math.max(0, (s - rc - .03) / .05)) * (1 - Math.max(0, (s - .78) / .22));
      const w = o.w * (1 - .12 * s) * rcW(o, s) * (1 + o.amp * big * (tooth - .45) * k), t0 = 1 - o.tip;
      return s < t0 ? w : w * Math.pow(Math.max(0, 1 - (s - t0) / o.tip), .92);
    },
  };
  // リカッソ（根元の刃のない部分）：o.ricasso までは幅を 0.74 倍にして、少しずつ広がる
  function rcW(o, s) { const rc = o.ricasso || 0; if (!rc) return 1; return s < rc ? .74 : s < rc + .03 ? .74 + .26 * (s - rc) / .03 : 1; }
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
      add(m, geos, ol = true) { const k = JSON.stringify(m) + ol; if (!parts.has(k)) parts.set(k, { m, ol, geos: [] }); for (const g of [].concat(geos)) parts.get(k).geos.push(g); },
      done() {
        const out = [];
        for (const { m, ol, geos } of parts.values()) {
          const list = geos.map(g => g.index ? g.toNonIndexed() : g);
          let n = 0; for (const g of list) n += g.attributes.position.count;
          const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cap = new Uint8Array(n); let o = 0;
          for (const g of list) {
            if (!g.attributes.normal) g.computeVertexNormals();
            pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
            if (g.attributes.cap) cap.set(g.attributes.cap.array, o);
            o += g.attributes.position.count;
          }
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
          geo.computeBoundingSphere(); if (ol) olNormals(geo, cap); SHARED.add(geo);
          out.push({ geo, mat: mat(m), ol });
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
  function meshes(list) {
    const g = new T.Group();
    for (const { geo, mat: m, ol } of list) {
      const me = new T.Mesh(geo, m); me.castShadow = geo.boundingSphere.radius > .12; g.add(me);
      if (ol) { const o = new T.Mesh(geo, outlineM); o.userData.ol = true; me.add(o); }
    }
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

  // 剣（片手剣・大剣）。大剣は gs（つば・マークの大きさ）、gripLen（柄の長さ）などを大きくする
  function sword(R) {
    const K = Kit(), b = R.blade, gs = R.gs || 1, zg = .1 + (gs - 1) * .05, z0 = zg - .025 - (gs - 1) * .01;
    // 刃
    const B = blade({ z0, len: b.len, w: PROF[b.prof](b), th: s => b.th * (1 - .35 * s) * (s > 1 - b.tip ? Math.max(0, 1 - (s - 1 + b.tip) / b.tip * .8) : 1), bev: b.bev, seg: b.seg });
    K.add(b.flat, B.flat); K.add(b.edge, B.edge);
    if (b.inlay) K.add(b.inlay.m, inlay(B, b.inlay.s0, b.inlay.s1, s => b.inlay.w * (b.inlay.taper ? 1 - .6 * (s - b.inlay.s0) / (b.inlay.s1 - b.inlay.s0) : 1)), false);
    if (b.veins) K.add(b.veins.m, veins(B, b.len, b.veins.lines, b.veins.w), false);
    // つば（腕・飾り）。大剣は大きくする（厚みは少しだけ）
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
    // 刃のふちから生える結晶（大剣の氷）：[s, 上=1/下=-1, 長さ]
    if (R.edgeCrystals) K.add(R.accent, R.edgeCrystals.flatMap(([s, sd, l]) => { const a = B.at(s), y = sd > 0 ? a.wT : -a.wB; return [place(crystal(l, l * .2), [0, y * .6, a.z], [0, sd * .8, .6], .3), place(crystal(l * .55, l * .13), [0, y * .75, a.z - .03], [0, sd, .15], .8)]; }));
    // リカッソの先の小さな突起（ラグ）：ペンペンの角の形・炎・氷
    if (R.lugs && b.ricasso) {
      const a = B.at(b.ricasso), m = R.lugs.m, g = [];
      for (const sd of [1, -1]) {
        const y = sd * a.wT * .74, z = a.z + .01, L = R.lugs.len || .07;
        if (R.lugs.kind === 'crystal') g.push(place(crystal(L * 1.2, L * .2), [0, y, z], [0, sd, -.25], .3));
        else g.push(...hornGeo([0, y * .96, z], [0, y + sd * L * .8, z + L * .05], [0, y + sd * L * .95, z - L * .75], L * .3, .003));
      }
      K.add(m, g);
    }
    // リカッソを包む金具（大剣）：上のふちは王冠のような3つの山（盾・マークと同じ形の考え方）
    if (R.collar && b.ricasso) {
      const hw = B.at(b.ricasso * .5).wT + .014, zr = B.at(b.ricasso).z + .012, zb = z0 - .006;
      K.add(R.collar, extYZ(sym([[0, zb], [hw, zb], [hw, zr + .012], [hw * .5, zr - .028], [0, zr + .036]]), b.th * 2 + .014, .005));
    }
    K.add(R.mark, extYZ(xf(MARK, mh, mh, 0, mz), mt, .008 * Math.sqrt(gs)));
    K.add(R.mark2 || MAT.goldL, extYZ(xf(MARK, mh * .74, mh * .74, 0, mz + mh * .02), mt * 1.22, .005 * Math.sqrt(gs)));   // 一段高い内側（彫りの段）
    K.add(R.gem, at(ball(.036 * Math.pow(gs, .9), 1.5, 1, 1.05), 0, 0, mz - mh * .05));
    // 柄（巻いた革の段）と金具。大剣は長い柄の真ん中に金の輪
    const gr = .03 * (R.gripR || 1), gz1 = zg - .04, gz0 = gz1 - (R.gripLen || .26), nb = Math.round((gz1 - gz0) / .26 * 6), rows = Math.round(nb * 4), prof = [];
    for (let i = 0; i <= rows; i++) { const t = i / rows, z = gz0 + (gz1 - gz0) * t; prof.push([gr + gr * .18 * Math.pow(Math.abs(Math.sin(t * Math.PI * nb)), .6), z]); }
    K.add(R.grip, lathe(prof, 10));
    const fr = gr * 1.33;
    K.add(R.metal, [lathe([[0, gz1 - .012], [fr, gz1 - .012], [fr * 1.07, gz1 + .002], [fr, gz1 + .018], [0, gz1 + .018]]), lathe([[0, gz0 + .012], [fr, gz0 + .012], [fr * 1.07, gz0 - .002], [fr * .95, gz0 - .012], [0, gz0 - .012]])]);
    if (R.gripRing) { const zc = (gz0 + gz1) / 2; K.add(R.metal, lathe([[0, zc - .016], [fr * .95, zc - .016], [fr * 1.08, zc], [fr * .95, zc + .016], [0, zc + .016]])); }
    // 柄頭：大剣は大きく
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

  // ----- レシピ（名前はすべて仮） -----
  const M = MAT;
  const RECIPES = {
    // アイアンソード：騎士の基本形。鋼の刃・暗い樋・角の金飾り・青い宝石。盾は紺地に金のマーク
    iron_sword: {
      sword: { blade: { prof: 'straight', len: 1, w: .088, tip: .2, th: .026, bev: .02, flat: M.steel, edge: M.edge, inlay: { m: M.groove, s0: .1, s1: .66, w: .017 } },
        guard: 'horn', arm: M.dark, accent: M.gold, mark: M.gold, gem: M.sapphire, grip: M.leather, metal: M.gold, pommel: 'orb' },
      shield: { rim: M.steel, field: M.navy, trim: M.gold, mark: M.gold, gem: M.sapphire, rivet: M.gold, deco: 'none' },
    },
    // バーニングソード：炎の波打つ刃（焼けた鉄の色に、光る刃先と溶岩の筋）。黒鉄のつばから炎の舌。盾は深紅で上に炎
    burning_sword: {
      sword: { blade: { prof: 'flame', len: 1, w: .088, tip: .2, th: .026, bev: .024, waves: 4, amp: .42, seg: 96, flat: M.ember, edge: M.blaze, inlay: { m: M.lava, s0: .1, s1: .7, w: .012, taper: 1 } },
        guard: 'flame', arm: M.iron, accent: M.blaze, accent2: M.lava, mark: M.gold, gem: M.ruby, grip: M.wrapR, metal: M.goldD, pommel: 'flame' },
      shield: { rim: M.iron, field: M.crimson, trim: M.goldD, mark: M.gold, gem: M.ruby, rivet: M.goldD, deco: 'flame', decoM: M.blaze, decoM2: M.lava },
    },
    // フロストソード：氷の刃（段のついた結晶の形・白い刃先・青く光るルーン）。銀のつばに氷の結晶。盾は氷の青で上に結晶
    frost_sword: {
      sword: { blade: { prof: 'crystal', len: 1.02, w: .084, tip: .3, th: .028, bev: .022, seg: 64, flat: M.frost, edge: M.rime, inlay: { m: M.rune, s0: .08, s1: .6, w: .01 } },
        guard: 'crystal', arm: M.bsteel, accent: M.ice, mark: M.gold, gem: M.aqua, grip: M.wrapB, metal: M.silver, pommel: 'crystal', bladeCrystals: 1 },
      shield: { rim: M.silver, field: M.glacier, trim: M.silver, mark: M.gold, gem: M.aqua, rivet: M.silver, deco: 'crystal', decoM: M.ice },
    },
    // ----- 大剣：片手剣と同じ部品を大きくして、幅広の刃・刃のない根元（リカッソ）・小さな角の突起・長い柄を足す -----
    // ヘビーブレード：鋼の幅広の刃に暗い樋。大きな角の金のつば、リカッソの先に金の小さな角
    heavy_blade: {
      sword: { blade: { prof: 'broad', len: 1.55, w: .14, tip: .16, th: .036, bev: .03, ricasso: .2, seg: 48, flat: M.steel, edge: M.edge, inlay: { m: M.groove, s0: .24, s1: .76, w: .026 } },
        guard: 'horn', gs: 1.6, arm: M.dark, accent: M.gold, mark: M.gold, markH: .27, markT: .09, gem: M.sapphire, grip: M.leather, metal: M.gold, pommel: 'orb', ps: 1.45,
        gripLen: .42, gripR: 1.15, gripRing: 1, collar: M.dark, lugs: { m: M.gold, kind: 'horn', len: .1 } },
    },
    // ボルケーノブレード：黒い溶岩の岩のような、ぎざぎざの刃。刃先と、中央の筋・ひびが溶岩の色に光る
    volcano_blade: {
      sword: { blade: { prof: 'jagged', len: 1.52, w: .14, tip: .16, th: .036, bev: .034, ricasso: .2, teeth: 5, amp: .3, seg: 120, flat: M.iron, edge: M.blaze,
          // 溶岩のひび：ジグザグの太い筋と、そこから枝分かれする細いひび
          veins: { m: M.lava, w: .02, lines: [[[.22, 0], [.29, .14], [.36, -.08], [.44, .12], [.52, -.1], [.6, .08], [.68, -.05], [.76, .02]],
            [[.29, .14], [.33, .4], [.37, .5]], [[.36, -.08], [.41, -.42], [.44, -.48]], [[.44, .12], [.49, .38]], [[.52, -.1], [.57, -.4], [.6, -.44]], [[.6, .08], [.64, .3]], [[.41, -.42], [.46, -.3]]] } },
        guard: 'flame', gs: 1.6, arm: M.iron, accent: M.blaze, accent2: M.lava, mark: M.gold, markH: .27, markT: .09, gem: M.ruby, grip: M.wrapR, metal: M.goldD, pommel: 'flame', ps: 1.45,
        gripLen: .42, gripR: 1.15, gripRing: 1, collar: M.ember, lugs: { m: M.blaze, kind: 'horn', len: .1 } },
    },
    // ブリザードブレード：段のついた大きな氷の刃に青いルーン。刃の根元とふちから氷の結晶が生える
    blizzard_blade: {
      sword: { blade: { prof: 'crystal', len: 1.55, w: .135, tip: .28, th: .038, bev: .03, ricasso: .2, seg: 72, steps: [[[.3, .22], [.48, .18], [.64, .14]], [[.38, .2], [.56, .16]]], flat: M.frost, edge: M.rime,
          inlay: { m: M.rune, s0: .24, s1: .66, w: .013 } },
        guard: 'crystal', gs: 1.6, arm: M.bsteel, accent: M.ice, mark: M.gold, markH: .27, markT: .09, gem: M.aqua, grip: M.wrapB, metal: M.silver, pommel: 'crystal', ps: 1.45,
        gripLen: .42, gripR: 1.15, gripRing: 1, bladeCrystals: 1.5, edgeCrystals: [[.4, 1, .16], [.55, -1, .14], [.71, 1, .12]], collar: M.silver, lugs: { m: M.ice, kind: 'crystal', len: .09 } },
    },
  };

  const cache = {};
  return {
    has: id => !!RECIPES[id],
    // 武器を作る。g：手に持つ形、off：もう片方の手に持つ物（盾）、tip：刃先、len：長さ
    build(id) {
      const R = RECIPES[id]; if (!R) return null;
      const c = cache[id] || (cache[id] = { sw: sword(R.sword), sh: R.shield ? shield(R.shield) : null });
      const g = meshes(c.sw.parts), tip = new T.Object3D(); tip.position.z = c.sw.tipZ; g.add(tip);
      const off = c.sh ? meshes(c.sh.parts) : null;
      return { g, off, tip, len: c.sw.len, shieldH: c.sh ? c.sh.h : 0 };
    },
    RECIPES, MAT,
  };
};
