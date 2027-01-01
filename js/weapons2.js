// ペンペン ジオラマバトルアリーナ：作り直した武器の形（2026-12-27〜。目標は頭と体の装備に負けない見た目。決まりは docs/design.md「武器の作り直し」）
// 部品の道具（Tris・place・rivet など）は js/gear.js の物を使う。weapons.js の WeaponKit が WeaponKit2(道具) を呼び、レシピに kit のある武器だけここで作る
// 座標は weapons.js と同じ：武器は z が刃の向き（手で持つところが 0 付近）・y が刃の幅・x が刃の面。盾は x 横・y 上・z 前
// 塗り：面ごとに色を決める（光の当たる面・ふつう・暗い面）。材質は1つで、影の色とつやも点ごとに持つ（MT）→ 1つの手に 形・輪郭線・影の3回で描ける
window.WeaponKit2 = function (L) {
  const { THREE: T, toonMat, SHARED, shadowOf, tools: G } = L; if (!G) return null;
  const { Tris, place, around, rivet, C, clamp, mix, lin, hex3, outlineNormals, MARK } = G;
  const { sin, cos, PI, abs, hypot, max, min } = Math;
  const MT = toonMat(0xffffff, { vcol: true, vsh: true }); SHARED.add(MT);

  // 色：レシピの材質 m（c 色・sh 影の色）を、t だけ明るく（+。つや色へ）・暗く（-。影の色へ）する。工房で色を変えても、明暗はいっしょに変わる
  const tone = (m, t) => { const c = new T.Color(m.c); return (t >= 0 ? c.lerp(new T.Color(m.sp || 0xffffff), t) : m.glow ? c.lerp(c.clone().multiply(c), -t) : c.multiply(new T.Color(1, 1, 1).lerp(new T.Color(m.sh === undefined ? 0xc9d0e6 : m.sh), -t))).getHex(); };   // 光る色を暗くするときは、にごらないように同じ色みのまま濃くする

  // ----- 形をまとめる入れ物。on(材質) のあとに足した部品は、その材質の影の色とつやになる -----
  //   add(形, 色, 置き方)：輪郭線つき。ふち線（gear.js の inkLine）は輪郭線だけに入れる。flat(形)：面にはった薄い物（輪郭線なし）
  function Bag() {
    const pos = [], nor = [], col = [], tsh = [], op = [], on = []; let S = [1, 1, 1, 0];
    const B = {
      on(m) { S = m.glow ? [1, 1, 1, -1] : [...hex3(m.sh === undefined ? 0xc9d0e6 : m.sh), m.gl || 0]; return B; },   // glow：光る所（影もつやも付かない）
      add(g, c, m, line = true) {
        if (g.index) g = g.toNonIndexed(); if (m) g.applyMatrix4(m);
        const ink = c === C.ink && !!g.attributes.onrm; if (!g.attributes.onrm) outlineNormals(g);
        const p = g.attributes.position.array, n = g.attributes.normal.array, o = g.attributes.onrm.array, k = g.attributes.tcol, c3 = hex3(c === undefined ? 0xffffff : c);
        if (!ink) for (let i = 0; i < p.length; i += 3) { for (let e = 0; e < 3; e++) { pos.push(p[i + e]); nor.push(n[i + e]); col.push(k ? k.array[i + e] : c3[e]); } tsh.push(...S); }
        if (line) for (let i = 0; i < p.length; i++) { op.push(p[i]); on.push(o[i]); }
        return B;
      },
      flat: g => B.add(g, undefined, undefined, false),
      // weapons.js の meshes() に渡す並び（形1つ・まとめた輪郭線・影）
      done() {
        const geo = new T.BufferGeometry(), ol = new T.BufferGeometry();
        for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['tcol', col, 3], ['tsh', tsh, 4], ['uv', new Float32Array(pos.length / 3 * 2), 2]]) geo.setAttribute(k, new T.Float32BufferAttribute(a, n));
        ol.setAttribute('position', new T.Float32BufferAttribute(op, 3)); ol.setAttribute('onrm', new T.Float32BufferAttribute(on, 3));
        for (const g of [geo, ol]) { g.computeBoundingSphere(); SHARED.add(g); }
        const list = [{ geo, mat: MT, ol: true }]; list.one = { ol, sh: shadowOf([geo]) }; return list;
      },
    };
    return B;
  }
  // 四角の面：外の向き o（だいたいでよい）を向くように、並びを自分で直す
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = v => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  function Q(X, p, q, r, s, c, o) { const n = crs(sub(r, p), sub(s, q)); return dot(n, o) < 0 ? X.quad(s, r, q, p, c) : X.quad(p, q, r, s, c); }
  // 面の向きで色を選ぶ：左上から光が当たる絵の塗り方。cs = [明るい, ふつう, 暗い]。u 上の向き・w 左の向き
  const shade = (n, u, w, cs) => { const t = dot(n, u) * .8 + dot(n, w) * .5; return t > .22 ? cs[0] : t < -.22 ? cs[2] : cs[1]; };

  // ----- 2D の輪（前から見て左回りの点の並び）を何段も重ねて、面取りのある板を作る -----
  // 輪を内がわへ d だけ縮める（点の数は同じ）
  function ins(P, d, lim = .5) {
    const n = P.length;
    return P.map((p, i) => {
      const a = P[(i + n - 1) % n], b = P[(i + 1) % n], e = [p[0] - a[0], p[1] - a[1]], g = [b[0] - p[0], b[1] - p[1]], le = hypot(...e) || 1, lg = hypot(...g) || 1;
      const n1 = [-e[1] / le, e[0] / le], n2 = [-g[1] / lg, g[0] / lg], m = [n1[0] + n2[0], n1[1] + n2[1]], l = hypot(...m) || 1, k = d / max(lim, (m[0] * n1[0] + m[1] * n1[1]) / l);
      return [p[0] + m[0] / l * k, p[1] + m[1] / l * k];
    });
  }
  // とがった先・深い谷でも裏返らない縮め方：縮めすぎて元の線に近づいた点は、両どなりの線の交わる所へ寄せる（点の数は同じ）
  function insT(P, d) {
    const n = P.length, L = ins(P, d), near = q => { let r = 9; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], u = b[0] - a[0], v = b[1] - a[1], t = clamp(((q[0] - a[0]) * u + (q[1] - a[1]) * v) / (u * u + v * v || 1), 0, 1); r = min(r, hypot(q[0] - a[0] - u * t, q[1] - a[1] - v * t)); } return r; };
    const ok = L.map(q => near(q) > d * .93), s0 = ok.indexOf(true); if (s0 < 0) return L;
    for (let k = 1; k <= n; k++) { let i = (s0 + k) % n; if (ok[i]) continue; const run = []; let a = (i + n - 1) % n; while (!ok[i]) { run.push(i); i = (i + 1) % n; k++; }
      const a0 = P[(a + n - 1) % n], a1 = P[a], b0 = P[i], b1 = P[(i + 1) % n], u = [a1[0] - a0[0], a1[1] - a0[1]], v = [b1[0] - b0[0], b1[1] - b0[1]], c = u[0] * v[1] - u[1] * v[0], w = [L[i][0] - L[a][0], L[i][1] - L[a][1]];
      let t = abs(c) > 1e-9 ? (w[0] * v[1] - w[1] * v[0]) / c : 0; const q = [L[a][0] + u[0] * t, L[a][1] + u[1] * t], m = [(L[a][0] + L[i][0]) / 2, (L[a][1] + L[i][1]) / 2], g = hypot(q[0] - m[0], q[1] - m[1]) < hypot(...w) * 3 ? q : m; for (const j of run) L[j] = g; }
    return L;
  }
  // 段：steps = [[輪, 奥行き, 色か色の選び方], ...]。となりの段どうしを面でつなぐ（先に書いた方が外・奥）。色は つなぐ面ごと（後の段に書く）
  function rings(X, m, steps, U, W) {
    for (let k = 1; k < steps.length; k++) {
      const [A, da] = steps[k - 1], [D, dd, c] = steps[k], n = A.length;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = m(...A[i], da), b = m(...A[j], da), e = m(...D[j], dd), f = m(...D[i], dd); X.quad(a, b, e, f, Array.isArray(c) ? shade(nrm(crs(sub(e, a), sub(f, b))), U, W, c) : typeof c === 'function' ? c(i, A) : c); }
    }
    return X;
  }
  const scale = (P, k, cy = 0) => P.map(([x, y]) => [x * k, (y - cy) * k + cy]);

  // ----- ペンペンマーク（お腹のチューリップと同じ線 MARK の点を間引く。とがりと谷は残す） -----
  const thinMark = step => MARK.filter((p, i, A) => { const n = A.length, a = A[(i + n - 1) % n][1], b = A[(i + 1) % n][1]; return (p[1] - a) * (b - p[1]) <= 0 || abs(p[0]) < 1e-6 || i % step === 0; });
  const TUL = thinMark(3), TUM = thinMark(2), TUS = thinMark(4);   // 細かさ：TUM（盾）・TUL（剣）・TUS（小さいマーク・台）
  // ペンペンマーク（1枚の形）：お腹のマークと同じ、3つとがった形。ふちの面取り・厚み・はめこむ素材・つやを付ける。花びらに割る形は下の tulip。どちらを使うか・石や色や形をどうするかは、武器ごとにかっこいい方を選ぶ（docs/weapons.md「ペンペンマークの考え方」）
  //   m 置き方・h 高さ・mt ふちの材質・o { face まん中にはめこむ材質（なしは1枚板）, core さらに中の色 [[材質, 大きさの割合, 明るさ]…], cut はめこんだ石の面を割る, d 厚み, fold まん中で折る（左右の明るさだけ変える）, line 輪郭線, U, W }
  function mark(B, m, h, mt, o = {}) {
    const d = o.d || h * .16, U = o.U || [0, 1, 0], W = o.W || [-1, 0, 0], S = scale(o.P || TUM, h), X = Tris(), Y = Tris(), cy = -.12 * h, fm = o.face || mt, bev = h * .035;
    const I = insT(S, bev), cs = [tone(mt, .75), tone(mt, .2), tone(mt, -.6)], steps = [[S, 0], [S, d - bev, [tone(mt, -.35), tone(mt, -.6), tone(mt, -.85)]], [I, d, cs]];
    let F = I, z = d;
    if (o.face) { F = insT(S, h * .088); const G2 = insT(S, h * .078), V = Tris(); z = d - h * .055; rings(V, m, [[I, d], [G2, d, tone(mt, .22)], [F, z, [tone(mt, -.75), tone(mt, -.5), tone(mt, .3)]]], U, W); B.on(mt).add(V.geo(), undefined, undefined, false); }   // ふちを1段残して、中をへこませる
    rings(X, m, steps, U, W); B.on(mt).add(X.geo()); if (o.line !== false) around(B, S, m, d * .35);
    const CO = [[fm, 1, .1], ...(o.core || o.cut && [[fm, .5, .55]] || [])], CT = [-.5, .15, -.2, .5, -.05, .7, .35, .6, .1, -.35, .3, -.55];   // core：中へ向かって色が変わる（溶岩：赤 → 橙 → 黄。重ねずに、輪でつなぐ）
    //   とがりの間の谷が深いので、輪でつなぐと折り返して同じ高さに重なる（チカチカする）→ 1段ごとに形を丸ごとぬって、.002 ずつうかせて重ねる。cut の下の段は、まん中から12に切り分ける
    const wedge = i => { const a = (i / 6 - 1) * PI, b = a + PI / 6; return cut(cut(F, -sin(a), cos(a), cos(a) * cy), sin(b), -cos(b), -cos(b) * cy); };
    CO.forEach(([cm, k, t], j) => { const V = j ? Tris() : Y, A = scale(F, k, cy);
      if (o.cut && !j) CT.forEach((c, i) => fill(V, m, wedge(i), z, tone(cm, c)));
      else if (CO[1]) fill(V, m, A, z + j * .002, [[1, 0], [0], [tone(cm, t + .08), tone(cm, t - .08)]]);
      else A.forEach((p, i) => { const q = A[(i + 1) % A.length], mx = p[0] + q[0]; V.tri(m(0, cy, z + (o.fold ? h * .045 : 0)), m(...p, z), m(...q, z), tone(cm, o.fold ? (mx < 0 ? .3 : -.3) : o.core ? t + (mx < 0 ? .08 : -.08) : t)); });
      if (j) B.on(cm).flat(V.geo()); });
    // つや：ななめの帯を1本と細いのを1本（形の中におさまる所だけ）
    if (!o.fold && !o.core && !o.cut) for (const [x0, w] of [[-.2, .11], [-.045, .035]]) Y.quad(m((x0 - .1) * h, -.3 * h, z + .0012), m((x0 - .1 + w) * h, -.3 * h, z + .0012), m((x0 + .1 + w) * h, .02 * h, z + .0012), m((x0 + .1) * h, .02 * h, z + .0012), tone(fm, .62));
    B.on(fm).add(Y.geo(), undefined, undefined, false);
  }
  // 花びらに面を割ったマーク（アイアンソード＋盾）：外の輪 → 面取り → まん中（石の下）へ高くなる面。3枚の花びらそれぞれの左を明るく・右を暗く
  function tulip(B, m, P, h, d0, d1, d2, mt, U, W, cy = -.13) {
    const S = scale(P, h), I = ins(S, h * .035), X = Tris(), cs = [tone(mt, .62), tone(mt, .12), tone(mt, -.62)], n = I.length, c = [0, cy * h];
    rings(X, m, [[S, d0], [S, d1 - h * .03, tone(mt, -.75)], [I, d1, cs]], U, W);
    I.forEach((p, i) => { const q = I[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, up = my > c[1] + h * .16;
      const pet = abs(mx) < h * .215 ? mx : abs(mx) - h * .42 * 1, side = abs(mx) < h * .215 ? mx < 0 : (mx < 0 ? pet > 0 : pet < 0);
      X.tri(m(...c, d2), m(...p, d1), m(...q, d1), up ? (side ? cs[0] : tone(mt, -.28)) : mx < -h * .1 ? tone(mt, .3) : my < c[1] - h * .24 ? tone(mt, -.5) : mx > h * .3 ? tone(mt, -.5) : cs[1]); });
    B.on(mt).add(X.geo()); around(B, S, m, d0 + (d1 - d0) * .3);
  }
  // ----- 宝石：金の輪（台）に、面を割った石。r 石の半径・h 高さ -----
  function jewel(B, m, r, h, mt, ring, n = 8) {
    const c = (R, k = 0) => Array.from({ length: n }, (_, i) => { const a = (i + .5 + k) / n * PI * 2; return [cos(a) * R, sin(a) * R]; }), X = Tris(), Y = Tris(), U = m(0, 1, 0).map((v, i) => v - m(0, 0, 0)[i]), W = m(-1, 0, 0).map((v, i) => v - m(0, 0, 0)[i]);
    if (ring) { const rw = r * .36; rings(Y, m, [[c(r + rw), -.01], [c(r + rw), h * .34, tone(ring, -.8)], [c(r + rw * .55), h * .56, [tone(ring, .7), tone(ring, .2), tone(ring, -.45)]], [c(r * .97), h * .36, [tone(ring, .3), tone(ring, -.3), tone(ring, -.8)]]], U, W); B.on(ring).add(Y.geo()); around(B, c(r + rw), m, h * .2); }
    // 石：ふちの面と、上の平らな面。左上から右下へ だんだん暗く
    const lo = c(r), hi = c(r * .56), f = i => { const a = (i + 1) / n * PI * 2, t = cos(a - PI * .7); return tone(mt, t > .75 ? .62 : t > .2 ? .22 : t > -.5 ? -.15 : -.75); };
    lo.forEach((p, i) => { const j = (i + 1) % n; X.quad(m(...p, h * .3), m(...lo[j], h * .3), m(...hi[j], h), m(...hi[i], h), f(i)); X.tri(m(0, 0, h), m(...hi[i], h), m(...hi[j], h), tone(mt, .08)); });
    B.on(mt).add(X.geo(), undefined, undefined, !ring);
    const Z = Tris(), g = r * .56; Z.quad(m(-g * .62, g * .1, h + .0015), m(-g * .1, g * .1, h + .0015), m(g * .12, g * .62, h + .0015), m(-g * .4, g * .62, h + .0015), tone(mt, .82)); B.flat(Z.geo());
  }
  // ろくろ（z が軸）：prof [[半径, z], ...] を順につなぐ。色は段ごと。n 角。先へ向かって（z が増える向き）並べる
  function turn(B, mt, prof, n, cols, line) {
    const X = Tris(), p = (i, r, z) => [cos(i / n * PI * 2) * r, sin(i / n * PI * 2) * r, z];
    for (let k = 1; k < prof.length; k++) { const [r0, z0] = prof[k - 1], [r1, z1] = prof[k], sl = r0 - r1, dz = z1 - z0, l = hypot(sl, dz) || 1;
      for (let i = 0; i < n; i++) { const N = q => [cos(q / n * PI * 2) * dz / l, sin(q / n * PI * 2) * dz / l, sl / l]; X.quad(p(i, r0, z0), p(i + 1, r0, z0), p(i + 1, r1, z1), p(i, r1, z1), cols[k - 1], [N(i), N(i + 1), N(i + 1), N(i)]); } }
    B.on(mt).add(X.geo(), undefined, undefined, line);
  }

  // ===== 片手剣（騎士の剣） =====
  // 刃：先でふくらむ木の葉の形。まん中に彫った樋（先はとがる）、まわりに白い刃先の面。右と左で明るさを変え、ななめのつやを2本
  // つば：ペンペンのツノ（面を割った、とがった角）を左右に。根元は暗い鉄の袖と金の帯。まん中は、紺の台にのせた金のペンペンマーク（面を割る）と青い石
  // 柄：革を6段に巻く。柄頭：金の王冠のツメが、面を割った青い石をつかむ
  const BL = [   // [z, 半分の幅, 樋の半分の幅, 半分の厚み]
    [.07, .066, .0195, .031], [.232, .066, .0195, .031], [.262, .083, .0195, .031], [.38, .084, .019, .031], [.5, .088, .018, .03], [.6, .094, .0165, .029], [.69, .1, 0, .028], [.78, .1035, 0, .027], [.838, .101, 0, .025],
    [.915, .076, 0, .02], [.98, .047, 0, .014], [1.026, .0235, 0, .0095], [1.075, 0, 0, 0]];
  const BEV = .0235;
  function sword(R) {
    const B = Bag(), b = R.blade, fl = b.flat, ed = b.edge, gv = b.inlay.m;
    { const X = Tris(), Y = Tris(), H = Tris(), S = BL.map(([z, w, f, t]) => { const e = max(0, w - BEV); return { z, w, f: min(f, e), e, tr: t, tb: e > 0 ? t * .6 : t }; });
      for (let i = 1; i < S.length; i++) { const a = S[i - 1], d = S[i]; for (const x of [1, -1]) { for (const y of [1, -1]) {
        Q(X, [0, y * a.w, a.z], [0, y * d.w, d.z], [x * d.tb, y * d.e, d.z], [x * a.tb, y * a.e, a.z], y > 0 ? ed.c : tone(ed, -.55), [x, y, 0]);
        Q(Y, [x * a.tb, y * a.e, a.z], [x * d.tb, y * d.e, d.z], [x * d.tr, y * d.f, d.z], [x * a.tr, y * a.f, a.z], y > 0 ? tone(fl, .12) : tone(fl, -.42), [x, 0, 0]);
        if (a.f) Q(H, [x * a.tr, y * a.f, a.z], [x * d.tr, y * d.f, d.z], [x * (d.tr - (d.f ? .013 : 0)), y * d.f * .5, d.z], [x * (a.tr - .013), y * a.f * .5, a.z], y > 0 ? tone(gv, -.75) : tone(gv, .45), [x, -y * .5, 0]);
      } if (a.f) Q(H, [x * (a.tr - .013), a.f * .5, a.z], [x * (d.tr - (d.f ? .013 : 0)), d.f * .5, d.z], [x * (d.tr - (d.f ? .013 : 0)), -d.f * .5, d.z], [x * (a.tr - .013), -a.f * .5, a.z], gv.c, [x, 0, 0]); } }
      B.on(ed).add(X.geo()); B.on(fl).add(Y.geo()); B.on(gv).add(H.geo(), undefined, undefined, false);
      // つや：刃の面をななめに横切る明るい帯（太い1本と細い1本）。刃の面の高さにそわせる
      const at = (y, z) => { let k = 1; while (k < S.length - 1 && S[k].z < z) k++; const a = S[k - 1], d = S[k], t = clamp((z - a.z) / (d.z - a.z), 0, 1), M = q => mix(a[q], d[q], t), e = M('e'), f = M('f'); return { e, f, x: mix(M('tr'), M('tb'), clamp((abs(y) - f) / max(1e-4, e - f), 0, 1)) }; };
      const Z = Tris(); for (const x of [1, -1]) for (const y of [1, -1]) for (const [z0, z1] of [[.45, .545], [.572, .594]]) { const v = (z, k) => { let y1 = 0; for (let n = 0; n < 4; n++) { const s = at(0, z + y1 * .75); y1 = y * mix(s.f + .0005, s.e - .0005, k); } const zz = z + y1 * .75; return [x * (at(y1, zz).x + .0016), y1, zz]; }; Q(Z, v(z0, 0), v(z1, 0), v(z1, 1), v(z0, 1), y > 0 ? tone(fl, .85) : tone(fl, .3), [x, 0, 0]); }
      B.on(fl).flat(Z.geo()); }
    // つばの左右
    const zg = .1, ar = R.arm, ac = R.accent;
    for (const s of [1, -1]) {
      // ツノ：[外へ, 刃の向きへ, 半分の太さ, 半分の厚み]。刃の側の面は明るい金、反対の面は暗い金
      const K = [[.13, -.012, .038, .04], [.18, -.012, .043, .043], [.23, .01, .042, .038], [.266, .056, .033, .029], [.286, .112, .02, .017], [.295, .178, 0, 0]], X = Tris();
      const P = K.map(([y, z, h, t], i) => { const a = K[max(0, i - 1)], d = K[min(K.length - 1, i + 1)], l = hypot(d[0] - a[0], d[1] - a[1]), n = [-(d[1] - a[1]) / l, (d[0] - a[0]) / l]; return { f: x => [x * t, s * y, zg + z], u: [0, s * (y + n[0] * h), zg + z + n[1] * h], d: [0, s * (y - n[0] * h), zg + z - n[1] * h], o: [0, s * n[0], n[1]] }; });
      for (let i = 1; i < P.length; i++) { const a = P[i - 1], d = P[i]; for (const x of [1, -1]) { Q(X, a.u, d.u, d.f(x), a.f(x), tone(ac, i > 1 ? .55 : .3), [x, a.o[1], a.o[2]]); Q(X, a.f(x), d.f(x), d.d, a.d, tone(ac, -.55), [x, -a.o[1], -a.o[2]]); } }
      B.on(ac).add(X.geo());
      // 袖：八角の筒を外へ。まん中が少し細い
      const oct = (hx, hz, c) => [[hx, -hz + c], [hx, hz - c], [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c], [-hx + c, -hz], [hx - c, -hz]];
      const tube = (mt, L0, cs) => { const Y = Tris(); for (let k = 1; k < L0.length; k++) { const [ya, A] = L0[k - 1], [yb, D] = L0[k]; for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, p = (q, y) => [q[0], s * y, zg - .008 + q[1]], m = [(A[i][0] + A[j][0]) / 2, 0, (A[i][1] + A[j][1]) / 2]; Q(Y, p(A[i], ya), p(A[j], ya), p(D[j], yb), p(D[i], yb), cs[i], [m[0], 0, m[2]]); } }
        const [ye, E] = L0[L0.length - 1], Yc = [0, s * ye, zg - .008]; for (let i = 0; i < 8; i++) { const a = [E[i][0], s * ye, zg - .008 + E[i][1]], d = [E[(i + 1) % 8][0], s * ye, zg - .008 + E[(i + 1) % 8][1]]; s > 0 ? Y.tri(Yc, d, a, cs[2]) : Y.tri(Yc, a, d, cs[2]); } B.on(mt).add(Y.geo()); };
      const tn = (m, a, c, d) => [c, a, a, a, c, d, d, d].map(v => tone(m, v));   // 面ごとの色：[横, 上のかど, 上, 上のかど, 横, 下のかど, 下, 下のかど]
      tube(ar, [[.04, oct(.046, .043, .014)], [.1, oct(.042, .038, .013)], [.16, oct(.046, .043, .014)]], tn(ar, .42, .05, -.6));
      for (const [y0, y1, k] of [[.146, .168, 1.15]]) tube(ac, [[y0, oct(.046 * k, .043 * k, .016)], [y1, oct(.046 * k, .043 * k, .016)]], tn(ac, .7, .15, -.6));
      for (const x of [1, -1]) { const m = place([x * .042, s * .118, zg - .008], [x, 0, 0], [0, 0, 1]); rivet(B.on(ac), m, .013, tone(ac, .35), 6); }
    }
    // まん中のマーク：紺の台（面取りつき）→ 面を割った金のマーク → 石
    const mh = .212, mz = .138, pn = R.panel, S0 = scale(TUL, mh), S1 = ins(S0, .009);
    for (const x of [1, -1]) {
      const m = place([0, 0, mz], [x, 0, 0], [0, 0, 1]), U = [0, 0, 1], W = [0, 1, 0], X = Tris();
      rings(X, m, [[S0, 0], [S0, .04, tone(pn, -.6)], [S1, .048, [tone(pn, .34), tone(pn, .16), tone(pn, -.35)]], [scale(TUL, mh * .6), .048, pn.c]], U, W); B.on(pn).add(X.geo());
      tulip(B, Object.assign((a, c, d) => m(a, c - .002, d), { f: m.f }), TUL, mh * .82, .046, .06, .071, R.mark, U, W);
      jewel(B, place([x * .0665, 0, mz - .027], [x, 0, 0], [0, 0, 1]), .031, .027, R.gem, R.metal);
    }
    // 柄：革の巻き（少しななめ）6段と、上の金の輪
    const g0 = -.2, g1 = .062, lea = R.grip, gd = R.metal, n = 10, X = Tris();
    for (let k = 0; k < 6; k++) { const za = mix(g0, g1, k / 6), zb = mix(g0, g1, (k + 1) / 6) + .004, r = .0325 + .0035 * abs(k - 2.5) / 2.5, p = (i, q, z) => { const a = i / n * PI * 2; return [cos(a) * q, sin(a) * q, z + .26 * q * sin(a)]; }, N = i => [cos(i / n * PI * 2), sin(i / n * PI * 2), 0];
      for (let i = 0; i < n; i++) { X.quad(p(i, r + .0065, za + .008), p(i + 1, r + .0065, za + .008), p(i + 1, r, zb), p(i, r, zb), tone(lea, .02), [N(i), N(i + 1), N(i + 1), N(i)]); X.quad(p(i, r - .002, za), p(i + 1, r - .002, za), p(i + 1, r + .0065, za + .008), p(i, r + .0065, za + .008), tone(lea, .3), [N(i), N(i + 1), N(i + 1), N(i)]); } }
    B.on(lea).add(X.geo());
    turn(B, gd, [[.03, .036], [.045, .04], [.05, .05], [.047, .062], [.036, .068]], 12, [tone(gd, -.75), tone(gd, -.3), tone(gd, .1), tone(gd, .55)]);
    // 柄頭：金の輪と、下向きの王冠のツメ6つ
    turn(B, gd, [[.046, -.222], [.05, -.212], [.046, -.2], [.032, -.192]], 12, [tone(gd, -.4), tone(gd, .1), tone(gd, .55)]);
    { const Y = Tris(), m = 12, c = i => ({ a: i / m * PI * 2, z: i % 2 ? -.246 : -.286, r: i % 2 ? .0455 : .046 }), p = (q, r, z) => [cos(q.a) * r, sin(q.a) * r, z];
      for (let i = 0; i < m; i++) { const q = c(i), e = c(i + 1), o = [cos((q.a + e.a) / 2), sin((q.a + e.a) / 2), 0]; Q(Y, p(q, .043, -.22), p(e, .043, -.22), p(e, e.r, e.z), p(q, q.r, q.z), i % 2 ? tone(gd, .5) : tone(gd, -.35), o); Q(Y, p(q, q.r, q.z), p(e, e.r, e.z), p(e, e.r - .011, e.z), p(q, q.r - .011, q.z), tone(gd, -.8), [0, 0, -1]); }
      B.on(gd).add(Y.geo()); }
    { const Y = Tris(), m = 8, Z0 = [[.03, -.235], [.039, -.268], [.036, -.292], [.017, -.322], [0, -.33]], p = (i, k) => { const a = (i + (k === 1 ? .5 : 0)) / m * PI * 2, [r, z] = Z0[k]; return [cos(a) * r, sin(a) * r, z]; }, jm = R.gem;
      for (let i = 0; i < m; i++) { const t = (k, d) => tone(jm, [.55, .05, -.35, -.7, -.2, .25, -.55, 0][(i * 3 + k * 5 + d) % 8]), F = (a, c, d, col) => Y.tri(d, c, a, col);   // 下へ向かって並べるので、回る向きを逆に
        F(p(i, 1), p(i, 0), p(i + 1, 0), t(0, 0)); F(p(i, 1), p(i + 1, 0), p(i + 1, 1), t(0, 1)); F(p(i, 1), p(i + 1, 1), p(i + 1, 2), t(1, 0)); F(p(i, 1), p(i + 1, 2), p(i, 2), t(1, 1)); Y.quad(p(i, 3), p(i + 1, 3), p(i + 1, 2), p(i, 2), t(2, 0)); F(p(i, 3), p(i + 1, 3), p(0, 4), t(3, 0)); }
      B.on(jm).add(Y.geo()); }
    return { parts: B.done(), tipZ: .935, len: 1.48 };
  }

  // ===== 盾（王冠の盾） =====
  // まん中がふくらんだ面。厚い鉄のふち（面取りと鋲）→ 紺の面（左右で明るさを変える）→ 金の細い段 → 面を割った大きなペンペンマークと青い石
  // 上のふちは金の王冠：帯と3つのとがり（とがりはそれぞれ左の面を明るく・右の面を暗く）。裏は革の当て布とベルト2本・持ち手
  const HB = (() => {   // 盾の輪郭（王冠をのぞく。右半分を下から上へ）
    const q = (a, c, b, n) => Array.from({ length: n }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
    const R = [...q([0, -.28], [.126, -.232], [.196, -.045], 6), ...q([.196, -.045], [.212, .07], [.192, .155], 4), ...q([.192, .155], [.1, .17], [0, .17], 3), [0, .17]];
    return R.concat(R.slice(1, -1).reverse().map(([x, y]) => [-x, y]));
  })();
  const ZD = (x, y) => .046 - 1.2 * x * x - .36 * (y + .02) ** 2;   // 面のふくらみ
  function shield(S) {
    const B = Bag(), U = [0, 1, 0], W = [-1, 0, 0], m = (x, y, d) => [x, y, d + ZD(x, y)], bk = (x, y, d) => [x, y, d]; m.f = [0, 0, 1]; bk.f = [0, 0, -1];
    const st = S.rim, nv = S.field, au = S.trim, crown = S.crown || au, I = d => ins(HB, d), X = Tris(), n = HB.length;
    // ふち。面取りの明暗のほかに、左上の一か所につやを入れる
    const top = (i, A) => { const x = A[i][0], y = A[i][1]; return x < -.12 && y > -.06 && y < .1 ? tone(st, .85) : x > .06 && y < -.13 ? tone(st, -.3) : x > .15 ? tone(st, -.12) : tone(st, .12); };
    const flip = l => l.slice().reverse();
    rings(X, (x, y, d) => d < -.03 ? bk(x, y, d) : m(x, y, d), [[HB, -.046], [HB, -.004, [tone(st, -.1), tone(st, -.45), tone(st, -.85)]], [I(.009), .011, [tone(st, .8), tone(st, .3), tone(st, -.55)]], [I(.032), .013, top], [I(.04), .001, [tone(st, -.25), tone(st, -.65), tone(st, -.95)]]], U, W);
    { const g = (x, y, d) => bk(x, y, -d), J = flip(I(.032)); rings(X, g, [[flip(HB), .046], [J, .046, tone(st, -.3)], [J, .04, tone(st, -.9)]], U, [1, 0, 0]); } B.on(st).add(X.geo());
    // 紺の面：まん中へ向かって輪を縮めていく（ふくらみにそう）。向きはなめらか
    { const Y = Tris(), F = I(.0385), N = (x, y) => nrm([2.4 * x, .72 * (y + .02), 1]), cy = -.03, K = [1, .72, .4, 0], P = (p, k) => [p[0] * k, (p[1] - cy) * k + cy];
      for (let k = 1; k < K.length; k++) F.forEach((p, i) => { const q = F[(i + 1) % n], a = P(p, K[k - 1]), b = P(q, K[k - 1]), d = P(q, K[k]), e = P(p, K[k]), c = (p[0] + q[0]) / 2 < 0 ? tone(nv, .1) : tone(nv, -.5), v = o => m(...o, .001), w = o => N(...o); if (K[k]) Y.quad(v(a), v(b), v(d), v(e), c, [w(a), w(b), w(d), w(e)]); else Y.tri(v(a), v(b), v(d), c, [w(a), w(b), w(d)]); });
      B.on(nv).add(Y.geo(), undefined, undefined, false); around(B, I(.04), m, .004); }
    // 金の細い段
    { const Y = Tris(), a = I(.055), b = I(.058), c = I(.066), d = I(.069); rings(Y, m, [[a, 0], [b, .008, [tone(au, .7), tone(au, .1), tone(au, -.6)]], [c, .008, tone(au, .2)], [d, 0, [tone(au, -.2), tone(au, -.6), tone(au, -.8)]]], U, W); B.on(au).flat(Y.geo()); const V = Tris(), e = I(.0505); rings(V, m, [[e, .0028], [a, .0028, C.ink]], U, W); B.flat(V.geo()); }   // まわりの線は塗る（急な角度でもギザギザしない）
    // マークと石
    const mh = .186, my = -.05, mm = (x, y, d) => m(x, y + my, d); mm.f = m.f;
    tulip(B, mm, TUM, mh, 0, .017, .03, S.mark, U, W); jewel(B, (() => { const z = ZD(0, my - .024), g = (x, y, d) => [x, y + my - .024, d + z + .025]; g.f = [0, 0, 1]; return g; })(), .033, .03, S.gem, S.mark, 10);
    // 王冠：帯の下のふち yb・上のふち yt、とがりは 左・まん中・右
    { const Y = Tris(), cs = [tone(crown, .55), tone(crown, .12), tone(crown, -.55)], xe = .204, yb = x => .127 - .5 * x * x, yt = x => yb(x) + .048, D0 = -.03, D1 = .024;
      const q = [-xe, -.137, -.069, 0, .069, .137, xe], tips = [[-.207, .272], [0, .304], [.207, .272]], val = [[-.082, .196], [.082, .196]];
      // 帯：下の面取り・前の面・上の面取り（段）
      for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], V = (x, y, d) => m(x, y, d), hi = i === 2; Q(Y, V(a, yb(a), 0), V(b, yb(b), 0), V(b, yb(b) + .006, D1), V(a, yb(a) + .006, D1), cs[2], [0, -1, 1]); Q(Y, V(a, yb(a) + .006, D1), V(b, yb(b) + .006, D1), V(b, yt(b) - .008, D1), V(a, yt(a) - .008, D1), hi ? tone(crown, .7) : i > 4 ? tone(crown, -.12) : cs[1], [0, 0, 1]); Q(Y, V(a, yt(a) - .008, D1), V(b, yt(b) - .008, D1), V(b, yt(b), .012), V(a, yt(a), .012), tone(crown, .75), [0, 1, 1]); }
      // とがり：[左の谷, 先, 右の谷, 折れ目の下]。前は2面・横は厚み・うしろは暗い金
      const out = [[-xe, yt(xe)], tips[0], val[0], tips[1], val[1], tips[2], [xe, yt(xe)]], foot = [-.15, 0, .15].map(x => [x, yt(x) - .004]), df = p => p[1] > .25 ? .004 : .008;
      [[0, 1, 2, 0], [2, 3, 4, 1], [4, 5, 6, 2]].forEach(([l, t, r, f]) => { const F = m(...foot[f], .021), Tp = m(...out[t], df(out[t])), Lp = m(...out[l], df(out[l])), Rp = m(...out[r], df(out[r])), lb = m(out[l][0], yt(out[l][0]) - .004, .008), rb = m(out[r][0], yt(out[r][0]) - .004, .008); Y.tri(F, Tp, Lp, tone(crown, .6)); Y.tri(F, Rp, Tp, tone(crown, -.4)); Y.tri(F, Lp, lb, tone(crown, .6)); Y.tri(F, rb, Rp, tone(crown, -.4)); });
      for (let i = 1; i < out.length; i++) { const a = out[i - 1], b = out[i], o = [-(b[1] - a[1]), b[0] - a[0], 0]; Q(Y, m(...a, df(a)), m(...b, df(b)), m(...b, D0), m(...a, D0), i % 2 ? tone(crown, .25) : tone(crown, -.7), o); }
      for (const s of [1, -1]) Q(Y, m(s * xe, yb(xe), 0), m(s * xe, yt(xe), .012), m(s * xe, yt(xe), D0), m(s * xe, yb(xe), D0), cs[2], [s, 0, 0]), Q(Y, m(s * xe, yb(xe), 0), m(s * xe, yb(xe) + .006, D1), m(s * xe, yt(xe) - .008, D1), m(s * xe, yt(xe), .012), cs[2], [s, 0, 0]);
      // 裏：とがりは表と同じ折れ目（試合のカメラからは裏がよく見える）。帯の裏は平ら
      [[0, 1, 2, 0], [2, 3, 4, 1], [4, 5, 6, 2]].forEach(([l, t, r, f]) => { const F = m(foot[f][0], foot[f][1] + .004, D0 - .016), P = i => m(...out[i], D0), lb = m(out[l][0], yt(out[l][0]), D0), rb = m(out[r][0], yt(out[r][0]), D0); Y.tri(F, P(l), P(t), tone(crown, -.5)); Y.tri(F, P(t), P(r), tone(crown, .3)); Y.tri(F, lb, P(l), tone(crown, -.5)); Y.tri(F, P(r), rb, tone(crown, .3)); });
      for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i]; Q(Y, m(a, yb(a), D0), m(b, yb(b), D0), m(b, yt(b), D0), m(a, yt(a), D0), tone(crown, -.3), [0, 0, -1]); }
      B.on(crown).add(Y.geo());
      // 帯のひし形3つ
      const H = Tris(); for (const x of [-.14, 0, .14]) { const y = yb(x) + .024, r = x ? .0135 : .017, p = [[r, 0], [0, r * 1.05], [-r, 0], [0, -r * 1.05]].map(([a, b]) => m(x + a, y + b, D1)), c = m(x, y, D1 + .013); p.forEach((a, i) => H.tri(c, a, p[(i + 1) % 4], tone(crown, [.1, .85, .3, -.7][i]))); } B.on(crown).add(H.geo()); }
    // ふちの鋲
    { const P = I(.0205), rv = S.rivet; for (const i of [2, 4.5, 7.5]) for (const s of [1, -1]) { const a = P[Math.floor(i)], b = P[Math.ceil(i)], x = s * (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = ZD(x, y) + .012; rivet(B.on(rv), place([x, y, z], nrm([2.4 * x, .72 * y, 1])), .0125, tone(rv, .3), 7); } }
    // 裏：鉄のふち・革の当て布（ぬい目つき）・ベルト2本・持ち手
    { const lt = S.back, bl = S.strap, E = Tris(), Z = Tris(), J = flip(I(.032)), g = (x, y, d) => bk(x, y, -d);
      J.forEach((p, i) => { const q = J[(i + 1) % n]; E.tri(g(0, -.03, .04), g(...p, .04), g(...q, .04), (p[0] + q[0]) / 2 > 0 ? tone(lt, .1) : tone(lt, -.25)); }); B.on(lt).add(E.geo(), undefined, undefined, false);
      const K = flip(I(.05)), K2 = flip(I(.057)); K.forEach((p, i) => { const q = K[(i + 1) % n], a = K2[i], b = K2[(i + 1) % n], L0 = (u, v, t) => [mix(u[0], v[0], t), mix(u[1], v[1], t)]; Z.quad(g(...L0(p, q, .2), .0415), g(...L0(p, q, .75), .0415), g(...L0(a, b, .75), .0415), g(...L0(a, b, .2), .0415), tone(lt, .4)); }); B.on(lt).flat(Z.geo());
      const belt = (y, w, x0, hz) => { const V = Tris(), k = 6, p = (i, e, o) => { const t = i / k * 2 - 1, x = t * x0; return [x, y + e * w / 2, -.044 - hz * (1 - t ** 4) - o]; }; for (let i = 0; i < k; i++) { Q(V, p(i, 1, .012), p(i + 1, 1, .012), p(i + 1, -1, .012), p(i, -1, .012), tone(bl, i > 3 ? .16 : .04), [0, 0, -1]); for (const e of [1, -1]) Q(V, p(i, e, .012), p(i + 1, e, .012), p(i + 1, e, 0), p(i, e, 0), tone(bl, e > 0 ? .3 : -.6), [0, e, 0]); } B.on(bl).add(V.geo()); for (const s of [1, -1]) rivet(B.on(S.rivet), place([s * (x0 - .02), y, -.0675], [0, 0, -1]), .012, tone(S.rivet, .3), 6); };
      belt(.07, .046, .148, .026); belt(-.1, .046, .128, .026);
      const V = Tris(), sq = [[.024, -.082], [.017, -.102], [-.017, -.102], [-.024, -.082]]; sq.forEach((a, i) => { const b = sq[(i + 1) % 4]; if (i < 3) Q(V, [a[0], .088, a[1]], [b[0], .088, b[1]], [b[0], -.118, b[1]], [a[0], -.118, a[1]], tone(bl, [.05, .22, -.5][i]), [a[0] + b[0], 0, i === 1 ? -1 : 0]); }); for (const [y, o] of [[.088, 1], [-.118, -1]]) Q(V, ...sq.map(a => [a[0], y, a[1]]), tone(bl, o > 0 ? .3 : -.6), [0, o, 0]); B.on(bl).add(V.geo()); }
    return { parts: B.done(), h: .56 };
  }
  // ===== ほかの武器でも使う道具（2026-12-27〜。形は どれも 面の色を1枚ずつ決める） =====
  const ccw = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0) < 0 ? P.slice().reverse() : P;
  function T3(X, p, q, r, c, o) { return dot(crs(sub(q, p), sub(r, p)), o) < 0 ? X.tri(r, q, p, c) : X.tri(p, q, r, c); }   // 外の向き o を向く三角
  // 横から見た形 (y, z) を、まん中から外（x の向き s）へ d の所に置く
  const sideM = (s, x0 = 0) => { const m = (y, z, d) => [s * (x0 + d), y, z]; m.f = [s, 0, 0]; return m; };
  // 点の並び K（1つが何個の数でもよい）を、間に n 個ずつ足してなめらかにする
  const smo = (K, n) => { const o = []; for (let i = 0; i < K.length - 1; i++) { const a = K[max(0, i - 1)], b = K[i], c = K[i + 1], d = K[min(K.length - 1, i + 2)]; for (let j = 0; j < n; j++) { const k = j / n; o.push(b.map((_, e) => b[e] + .5 * k * (c[e] - a[e] + k * (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e] + k * (3 * (b[e] - c[e]) + d[e] - a[e]))))); } } o.push(K[K.length - 1]); return o; };
  const sym2 = R => R.concat(R.filter(p => abs(p[0]) > 1e-6).reverse().map(([x, y]) => [-x, y]));   // 右半分（下から上へ）→ 左右対称の輪
  // 多角形を直線で切って、a·x + b·y ≥ c の側を残す
  const cut = (P, a, b, c) => { const o = [], v = p => a * p[0] + b * p[1] - c; P.forEach((p, i) => { const q = P[(i + 1) % P.length], u = v(p), w = v(q); if (u >= 0) o.push(p); if (u * w < 0) { const t = u / (u - w); o.push([mix(p[0], q[0], t), mix(p[1], q[1], t)]); } }); return o; };
  // 輪 P の中をぬる。col は色か、[[a, b], [境目…], [色…]]（a·x + b·y の境目で塗り分ける。つやの帯・明るい側と暗い側）
  function fill(X, m, P, d, col) {
    const paint = (Q0, c) => { if (Q0.length > 2) T.ShapeUtils.triangulateShape(Q0.map(p => new T.Vector2(p[0], p[1])), []).forEach(f => T3(X, ...f.map(i => m(Q0[i][0], Q0[i][1], d)), c, m.f)); };
    if (!Array.isArray(col)) paint(P, col); else col[2].forEach((c, i) => { let q = P; if (i) q = cut(q, ...col[0], col[1][i - 1]); if (i < col[1].length) q = cut(q, -col[0][0], -col[0][1], -col[1][i]); paint(q, c); });
  }
  const tn = (mt, v) => Array.isArray(v) ? v.map(t => tone(mt, t)) : tone(mt, v), capC = (mt, c) => Array.isArray(c) ? [c[0], c[1], tn(mt, c[2])] : tone(mt, c);
  // 段のある板。steps = [[縮める幅, まん中からの厚み, 明るさ]…]（明るさは数か [明るい, ふつう, 暗い]＝面の向きで選ぶ）。cap：いちばん上の面の明るさ（fill と同じ書き方。null はふさがない）。返り値：いちばん上の輪
  //   o { s 作る側 [1, -1], m(s) 置き方, U 上・W 左の向き, line 輪郭線, x0 }
  function slab(B, mt, P, steps, cap, o = {}) {
    const P0 = ccw(P), X = Tris(), U = o.U || [0, 1, 0], W = o.W || [0, 0, 1], Ls = steps.map(([d]) => d ? o.sharp ? ins(P0, d, .22) : insT(P0, d) : P0), top = steps.length - 1;
    for (const s of o.s || [1, -1]) { const m = o.m ? o.m(s) : sideM(s, o.x0); rings(X, m, steps.map(([, d, c], i) => [s > 0 ? Ls[i] : Ls[i].slice().reverse(), d, c === undefined ? 0 : tn(mt, c)]), U, W); if (cap !== null) fill(X, m, Ls[top], steps[top][1], capC(mt, cap)); }
    B.on(mt).add(X.geo(), undefined, undefined, o.line); return Ls[top];
  }
  // 平らな面だけ（板の上にはる別の素材）
  function panel(B, mt, P, d, cap, o = {}) { const X = Tris(); for (const s of o.s || [1, -1]) fill(X, o.m ? o.m(s) : sideM(s, o.x0), P, d, capC(mt, cap)); B.on(mt).flat(X.geo()); }
  // 角のある筒（軸は z・中心 (cx, cy)）。prof = [[半径, z, 明るさ]…]（z を増やしていくと面が外向き、減らすと内向き）。上の面は明るく・下の面は暗く（amp）。c0・c1：始め・終わりのふた
  function pipe(B, mt, cy, prof, n, o = {}) {
    const X = Tris(), a0 = o.a0 === undefined ? PI / n : o.a0, amp = o.amp === undefined ? .5 : o.amp, cx = o.cx || 0, m = o.m || ((x, y, z) => [x, y, z]), p = (i, r, z) => m(cx + cos(a0 + i / n * PI * 2) * r, cy + sin(a0 + i / n * PI * 2) * r, z);
    for (let k = 1; k < prof.length; k++) for (let i = 0; i < n; i++) { const [r0, z0] = prof[k - 1], [r1, z1, t = 0] = prof[k], a = a0 + (i + .5) / n * PI * 2, v = sin(a) + .35 * cos(a) * (o.lx || 0), c = tone(mt, clamp(t + amp * (z1 < z0 ? -1 : 1) * (v > .8 ? 1.25 : v > .25 ? .6 : v > -.4 ? 0 : -1), -1, 1)); X.quad(p(i, r0, z0), p(i + 1, r0, z0), p(i + 1, r1, z1), p(i, r1, z1), c); }
    for (const [c, q, s] of [[o.c0, prof[0], -1], [o.c1, prof[prof.length - 1], 1]]) if (c !== undefined) for (let i = 0; i < n; i++) { const a = p(i, q[0], q[1]), b = p(i + 1, q[0], q[1]), e = m(cx, cy, q[1]); s > 0 ? X.tri(e, a, b, tone(mt, c)) : X.tri(e, b, a, tone(mt, c)); }
    B.on(mt).add(X.geo(), undefined, undefined, o.line);
  }
  // 曲がった棒（断面は n 角）。K = [[x, y, z, 太さ, 厚み]…]。厚みは ref の向き（なければ x）。太さ 0 で とがる
  function sweep(B, mt, K, n, o = {}) {
    const ref = o.ref || [1, 0, 0], U = o.U || [0, 1, 0], W = o.W || [0, 0, 1], cs = tn(mt, o.cs || [.55, .05, -.55]), a0 = o.a0 === undefined ? PI / n : o.a0, X = Tris();
    const R = K.map((k, i) => { const t = nrm(sub(K[min(K.length - 1, i + 1)], K[max(0, i - 1)])), c = dot(ref, t), e = nrm([ref[0] - t[0] * c, ref[1] - t[1] * c, ref[2] - t[2] * c]), f = crs(t, e), th = k[4] === undefined ? k[3] : k[4]; return Array.from({ length: n }, (_, j) => { const u = cos(a0 + j / n * PI * 2) * th, v = sin(a0 + j / n * PI * 2) * k[3]; return [0, 1, 2].map(q => k[q] + e[q] * u + f[q] * v); }); });
    for (let i = 1; i < K.length; i++) for (let j = 0; j < n; j++) { const h = (j + 1) % n, a = R[i - 1][j], b = R[i - 1][h], c = R[i][h], d = R[i][j], mid = [0, 1, 2].map(q => (a[q] + b[q] + c[q] + d[q]) / 4 - (K[i - 1][q] + K[i][q]) / 2); let N = nrm(crs(sub(c, a), sub(d, b))); if (dot(N, mid) < 0) N = N.map(v => -v); Q(X, a, b, c, d, shade(N, U, W, cs), mid); }
    for (const i of [0, K.length - 1]) if (K[i][3] > .001 && !o.open) { const d = sub(K[i], K[i ? i - 1 : 1]); for (let j = 0; j < n; j++) T3(X, K[i].slice(0, 3), R[i][j], R[i][(j + 1) % n], cs[1], d); }
    B.on(mt).add(X.geo(), undefined, undefined, o.line);
  }
  // 葉の形（まん中で折れた、先のとがる形。炎・羽・ツノ・結晶・花びらに使う）。K = [[a, b, 左の幅, 右の幅]…] を根元から先へ、m の面に置く。th まん中の高さ
  //   L = [[材質, 幅の割合, 先（0〜1。ここまでで終わる）, 左の明るさ, 右の明るさ]…] 外から中へ。炎なら 赤 → 橙 → 黄。o { back: false 表だけ（面にのせる。ふち線は自動）, d 浮かせる, alt 段ごとの明暗 }
  function leaf(B, m, K, th, L, o = {}) {
    const n = K.length, wm = max(...K.map(k => k[2])), d0 = o.d || 0, len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + hypot(K[i][0] - K[i - 1][0], K[i][1] - K[i - 1][1]));
    const R = K.map((k, i) => { const a = K[max(0, i - 1)], b = K[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; return { nx, ny, l: k[2], r: k[3] === undefined ? k[2] : k[3], h: th * Math.sqrt(k[2] / wm), t: len[i] / len[n - 1] }; });
    const at = (i, sd, k, s) => { const q = R[i], w = sd > 0 ? q.l : q.r; return m(K[i][0] + sd * q.nx * w * k, K[i][1] + sd * q.ny * w * k, d0 + s * q.h * (1 - k)); };
    const kk = (b, i) => b >= L.length ? 0 : b ? L[b][1] * Math.sqrt(max(0, 1 - R[i].t / L[b][2])) : 1;
    L.forEach(([mt, , , hi, lo], b) => { const X = Tris(); for (const s of o.back === false ? [1] : [1, -1]) for (const sd of [1, -1]) for (let i = 1; i < n; i++) { const k0 = kk(b, i - 1), k1 = kk(b, i), j0 = kk(b + 1, i - 1), j1 = kk(b + 1, i); if (k0 - j0 < 1e-4 && k1 - j1 < 1e-4) continue; Q(X, at(i - 1, sd, k0, s), at(i, sd, k1, s), at(i, sd, j1, s), at(i - 1, sd, j0, s), tone(mt, (sd > 0 ? hi : lo) + (o.alt ? (i % 2 ? o.alt : -o.alt) : 0)), m.f.map(v => v * s)); }
      B.on(mt).add(X.geo(), undefined, undefined, L.length < 2 && o.line !== false && o.back !== false); });
    if (o.back !== false && o.line !== false && L.length > 1) { const H = Tris(); for (const s of [1, -1]) for (const sd of [1, -1]) for (let i = 1; i < n; i++) Q(H, at(i - 1, sd, 1, s), at(i, sd, 1, s), at(i, sd, 0, s), at(i - 1, sd, 0, s), 0, m.f.map(v => v * s)); const g = H.geo(); outlineNormals(g); B.add(g, C.ink); }   // 輪郭線：色の層に関係なく、ふちから まん中の折れ目まで（層のふちで切ると、ななめから見た片側の線が消える）
    if (o.back === false && o.line !== false) { const e = (i, sd) => [K[i][0] + sd * R[i].nx * (sd > 0 ? R[i].l : R[i].r), K[i][1] + sd * R[i].ny * (sd > 0 ? R[i].l : R[i].r)], P = K.map((_, i) => e(i, -1)); for (let i = n - 2; i >= 0; i--) P.push(e(i, 1)); around(B, P, m, d0 + .001); }   // 面にのせる形：まわりのふち線
  }
  // 面にはる細い線（ひび・ルーン・すじ）。L = [[a, b]…]、太さは w0 → w1。m の面の高さ d
  function vein(B, mt, m, L, w0, w1, d, t = 0) {
    const X = Tris(), n = L.length, E = L.map((p, i) => { const a = L[max(0, i - 1)], b = L[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, h = mix(w0, w1, i / (n - 1)) / 2, x = -(b[1] - a[1]) / l * h, y = (b[0] - a[0]) / l * h; return [[p[0] + x, p[1] + y], [p[0] - x, p[1] - y]]; });
    for (let i = 1; i < n; i++) { const [a, b] = E[i - 1], [c, e] = E[i]; T3(X, m(...a, d), m(...b, d), m(...e, d), tone(mt, t), m.f); T3(X, m(...a, d), m(...e, d), m(...c, d), tone(mt, t), m.f); }
    B.on(mt).flat(X.geo());
  }
  // 刃の面：rows[i][j] = [x, y, z]（+x の側だけ書く。-x の側も作る）。cols[j] = { m 材質, t(i, 側) 明るさ, line } が j 番と j+1 番の列の間の面
  function loft(B, rows, cols) {
    cols.forEach((c, j) => { const X = Tris(); for (const x of [1, -1]) for (let i = 1; i < rows.length; i++) { const f = p => [x * p[0], p[1], p[2]]; Q(X, f(rows[i - 1][j]), f(rows[i][j]), f(rows[i][j + 1]), f(rows[i - 1][j + 1]), tone(c.m, c.t(i, x)), [x, 0, 0]); } B.on(c.m).add(X.geo(), undefined, undefined, c.line !== false); });
  }
  // 折れ線の表 [[z, 値…]…] から、z の所の値を読む
  const tab = (K, z, e = 1) => { if (z <= K[0][0]) return K[0][e]; for (let i = 1; i < K.length; i++) if (z <= K[i][0]) return mix(K[i - 1][e], K[i][e], (z - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][e]; };
  // 柄の巻き。wrapA：ななめに重ねた革／wrapX：ひしがたに交差する帯。z0 → z1（z0 が柄頭の側）
  function wrapA(B, mt, z0, z1, r, k, o = {}) {
    const X = Tris(), n = o.n || 10, sl = o.sl === undefined ? .26 : o.sl, u = o.u || .0065, N = i => [cos(i / n * PI * 2), sin(i / n * PI * 2), 0];
    for (let e = 0; e < k; e++) { const za = mix(z0, z1, e / k), zb = mix(z0, z1, (e + 1) / k) + .004, p = (i, q, z) => { const a = i / n * PI * 2; return [cos(a) * q, sin(a) * q, z + sl * q * sin(a)]; };
      for (let i = 0; i < n; i++) { const v = [N(i), N(i + 1), N(i + 1), N(i)]; X.quad(p(i, r + u, za + .008), p(i + 1, r + u, za + .008), p(i + 1, r, zb), p(i, r, zb), tone(mt, .02), v); X.quad(p(i, r - .002, za), p(i + 1, r - .002, za), p(i + 1, r + u, za + .008), p(i, r + u, za + .008), tone(mt, o.hi || .3), v); } }
    B.on(mt).add(X.geo());
  }
  function wrapX(B, mt, z0, z1, r, turns, o = {}) {
    const n = o.n || 10, X = Tris(), Y = Tris(), c = (a, q, z) => [cos(a) * q, sin(a) * q, z], N = a => [cos(a), sin(a), 0], w = o.w || (z1 - z0) / turns * .3, m2 = o.band || mt;
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + 1) / n * PI * 2; X.quad(c(a, r, z0), c(b, r, z0), c(b, r, z1), c(a, r, z1), tone(mt, o.t0 === undefined ? -.35 : o.t0), [N(a), N(b), N(b), N(a)]); }
    B.on(mt).add(X.geo()); const S = Math.round(turns * n), h = r + .005, cl = z => clamp(z, z0, z1);
    for (const s of [1, -1]) for (let i = 0; i < S; i++) { const a = s * i / n * PI * 2, b = s * (i + 1) / n * PI * 2, za = mix(z0, z1, i / S), zb = mix(z0, z1, (i + 1) / S), v = [cos((a + b) / 2), sin((a + b) / 2), 0], up = tone(m2, o.t1 === undefined ? .22 : o.t1); Q(Y, c(a, h + s * .0008, cl(za - w / 2)), c(b, h + s * .0008, cl(zb - w / 2)), c(b, h + s * .0008, cl(zb + w / 2)), c(a, h + s * .0008, cl(za + w / 2)), up, v); }
    B.on(m2).add(Y.geo(), undefined, undefined, false);
  }
  // 面を割った石（柄頭に入れる。軸は z、下へ向く）。Z = [[半径, z]…] を上から下へ
  function gemDrop(B, mt, Z, n = 8) { const Y = Tris(), p = (i, k) => { const a = (i + (k % 2 ? .5 : 0)) / n * PI * 2; return [cos(a) * Z[k][0], sin(a) * Z[k][0], Z[k][1]]; }, T0 = [.55, .05, -.35, -.7, -.2, .25, -.55, 0];
    for (let k = 1; k < Z.length; k++) for (let i = 0; i < n; i++) { const q = k % 2 ? 0 : 1, o = i2 => { const a = (i2 + .5) / n * PI * 2; return [cos(a), sin(a), k === Z.length - 1 ? -.6 : 0]; }; T3(Y, p(i, k - 1), p(i + 1, k - 1), p(i + q, k), tone(mt, T0[(i * 3 + k * 5) % 8]), o(i)); T3(Y, p(i + q, k), p(i + q + 1, k), p(i + 1, k - 1), tone(mt, T0[(i * 3 + k * 5 + 1) % 8]), o(i + .5)); }
    B.on(mt).add(Y.geo()); }

  // ===== バーニングソード（火の舌の刃） =====
  // 刃：波打つ炎の形（前と同じ輪郭）。焼けた鉄の面に、まん中を彫って光る溶岩の割れ目。刃先は 橙 → 黄 の2段
  // つば：黒鉄の爪から、3段（赤 → 橙 → 黄）の炎が燃え上がる。まん中は黒鉄のふちに溶岩をはめこんだペンペンマーク。柄頭：炎の花びらがつかむ赤い石
  const FLM = [['fire', 1, 1.01, .2, -.25], ['blaze', .68, .93, .12, -.18], ['lava', .36, .74, .3, -.08]];
  const flame = (B, R, m, K, th, o = {}) => leaf(B, m, smo(K, o.n || 3), th, FLM.slice(0, o.k || 3).map(([k, ...q]) => [R[k], ...q]), o);
  function burnSword(R) {
    const B = Bag(), b = R.blade, fl = b.flat, zg = .1, z0 = .075, W4 = 4, U = [0, 0, 1], W = [0, 1, 0];
    // 刃の幅：ゆっくりふくらんで先でとがり、すっと引く波。上と下で半分ずらす
    const wid = (s, sd) => { const u = s * W4 + (sd > 0 ? .1 : .6), f = u - Math.floor(u), w = f < .7 ? (f / .7) ** 1.7 : 1 - ((f - .7) / .3) ** .55, k = min(1, s / .1) * (1 - max(0, (s - .74) / .26)); return .088 * (1 - .12 * s) * (1 + .46 * (w - .4) * k) * (s < .8 ? 1 : max(0, cos((s - .8) / .2 * PI / 2)) ** .85); };
    const CR = [[.21, 0, 0], [.3, .013, .016], [.35, -.014, .021], [.425, .016, .015], [.475, -.015, .02], [.55, .015, .013], [.6, -.014, .017], [.675, .01, .011], [.725, -.007, .011], [.82, .002, 0]];   // 割れ目 [z, まん中のずれ, 半分の幅]
    const st = [0, .1, .15, .19, .225, .275, .32, .35, .4, .44, .475, .525, .57, .6, .65, .725, .775, .85, .9, .96, 1];
    const S = st.map(s => { const z = z0 + s, tr = .028 * (1 - .35 * s) * (s > .8 ? 1 - (s - .8) / .2 * .85 : 1), w = [wid(s, 1), wid(s, -1)], e = w.map(v => max(0, v - .0255)), c = clamp(tab(CR, z, 1), -e[1], e[0]), h = min(tab(CR, z, 2), min(...e) * .8), x = y => tr * (1 - .45 * clamp(abs(y) / max(.001, y > 0 ? e[0] : e[1]), 0, 1)), g = h > .001 ? .012 : 0; return { z, w, e, c, h, tr, x, g }; });
    const rows = S.map(({ z, w, e, c, h, tr, x, g }) => [[0, w[0], z], [x(e[0]) * .55, mix(w[0], e[0], .5), z], [x(e[0]), e[0], z], [x(c + h), c + h, z], [x(c) - g, c + h * .45, z], [x(c) - g, c - h * .5, z], [x(c - h), c - h, z], [x(e[1]), -e[1], z], [x(e[1]) * .55, -mix(w[1], e[1], .5), z], [0, -w[1], z]]);
    const up = (i, sd) => S[i].w[sd] > S[i - 1].w[sd], hot = i => S[i].z > .8 ? .25 : 0;
    loft(B, rows, [{ m: R.lava, t: i => up(i, 0) ? .45 : .05 }, { m: R.blaze, t: i => (up(i, 0) ? .1 : -.25) + hot(i) }, { m: fl, t: i => up(i, 0) ? .2 : -.02, line: false }, { m: R.fire, t: () => -.55, line: false }, { m: R.lava, t: i => i % 2 ? .3 : 0, line: false }, { m: R.fire, t: () => .1, line: false }, { m: fl, t: i => up(i, 1) ? -.28 : -.52, line: false }, { m: R.blaze, t: i => (up(i, 1) ? -.15 : -.45) + hot(i) }, { m: R.lava, t: i => up(i, 1) ? -.05 : -.35 }]);
    // 割れ目から出る枝のひび
    for (const x of [1, -1]) { const m = (y, z, d) => { let i = 1; while (i < S.length - 1 && S[i].z < z) i++; const a = S[i - 1], q = S[i], t = clamp((z - a.z) / (q.z - a.z), 0, 1); return [x * (mix(a.x(y), q.x(y), t) + d), y, z]; }; m.f = [x, 0, 0];
      for (const L of [[[.028, .425], [.044, .455], [.047, .5]], [[-.03, .475], [-.046, .51], [-.045, .55]], [[.026, .55], [.041, .58], [.042, .61]], [[-.032, .35], [-.05, .378], [-.05, .41]], [[-.027, .6], [-.04, .63]], [[.028, .3], [.044, .33], [.046, .36]]]) vein(B, R.lava, m, L, .012, .003, .0022); }
    // つばの左右：炎（うしろ）と、黒鉄の爪（手前）
    for (const s of [1, -1]) { const m = (a, c, d) => [d, s * a, c]; m.f = [1, 0, 0];
      flame(B, R, m, [[.1, .13, .02], [.118, .165, .026], [.112, .205, .018], [.13, .262, 0]], .02, { k: 2, n: 1 });
      flame(B, R, m, [[.13, .07, .03], [.19, .045, .034], [.25, .055, .022], [.322, .1, 0]], .024, { n: 2 });
      flame(B, R, m, [[.13, .08, .02], [.17, .03, .027], [.225, .0, .019], [.275, -.055, 0]], .02, { k: 2, n: 1 });
      flame(B, R, m, [[.12, .07, .035], [.185, .095, .051], [.232, .165, .044], [.246, .25, .02], [.282, .33, 0]], .034, { n: 2 });
      sweep(B, R.arm, [[0, s * .08, zg - .016, .032, .038], [0, s * .15, zg - .012, .028, .035], [0, s * .195, zg + .016, .022, .028], [0, s * .213, zg + .05, .012, .018], [0, s * .21, zg + .095, 0, 0]], 6, { U, W: [0, 1, 0], cs: [.42, .08, -.4] });
      for (const [y, r] of [[.098, .041]]) sweep(B, R.metal, [[0, s * (y - .011), zg - .018, r * .93, r * 1.03], [0, s * (y + .011), zg - .017, r * .93, r * 1.03]], 8, { U, W: [0, 1, 0], cs: [.55, .1, -.5] }); }
    // まん中：黒鉄の台 → 黒鉄のふちに溶岩をはめこんだマーク
    const mh = .232, mz = .137;
    slab(B, R.metal, scale(TUS, mh).map(([y, z]) => [y, z + mz]), [[0, 0], [0, .034, [-.2, -.4, -.7]], [.007, .041, [.6, .15, -.5]]], .1, { U, W });
    for (const x of [1, -1]) { const m0 = place([0, 0, mz], [x, 0, 0], [0, 0, 1]), m = (p, q, d) => m0(p, q, d + .036); m.f = m0.f; mark(B, m, mh * .86, R.arm, { face: R.fire, P: TUS, core: [[R.blaze, .8, -.05], [R.lava, .56, .15]], d: .032, U, W }); }
    // 柄：黒い革に、赤い帯を交差に巻く
    wrapX(B, R.grip, -.2, .06, .033, 2, { band: R.band, n: 7, w: .03, t0: .06, t1: .05 });
    turn(B, R.metal, [[.03, .032], [.045, .036], [.051, .047], [.048, .06], [.036, .067]], 10, [-.75, -.3, .1, .55].map(t => tone(R.metal, t)));
    // 柄頭：黒鉄の輪、赤い石、下へなびく炎の花びら4枚
    turn(B, R.arm, [[.038, -.236], [.05, -.226], [.053, -.21], [.046, -.196], [.033, -.19]], 10, [-.4, .1, .35, .55].map(t => tone(R.arm, t)));
    gemDrop(B, R.gem, [[.034, -.23], [.041, -.262], [.034, -.29], [.012, -.315], [0, -.32]], 6);
    for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * PI * 2, m = (p, q, d) => [cos(a) * (.04 + d) - sin(a) * p, sin(a) * (.04 + d) + cos(a) * p, -.222 - q]; m.f = [cos(a), sin(a), 0]; flame(B, R, m, [[0, 0, .019], [.004, .035, .025], [-.004, .07, .015], [.008, .115, 0]], .013, { k: 2, n: 1 }); }
    return { parts: B.done(), tipZ: .935, len: 1.48 };
  }
  // ===== バーニングの盾（燃え上がる盾） =====
  // 上は本物の炎：大小5枚が 赤 → 橙 → 黄 に燃え上がる。黒鉄のふちは横に爪が出て、溶岩の割れ目が走る。まん中は炎の形に割った金の花びらと赤い石
  const HF = sym2([[0, -.288], [.06, -.254], [.115, -.205], [.156, -.142], [.178, -.09], [.215, -.022], [.186, -.026], [.187, .045], [.196, .1], [.2, .145], [.1, .152], [0, .152]]);
  function burnShield(S) {
    const B = Bag(), U = [0, 1, 0], W = [-1, 0, 0], ir = S.rim, fd = S.field, m = (x, y, d) => [x, y, d + ZD(x, y)], bk = (x, y, d) => [x, y, d]; m.f = [0, 0, 1]; bk.f = [0, 0, -1];
    const I = d => insT(HF, d), n = HF.length, X = Tris(), flip = l => l.slice().reverse();
    // 炎：うしろの列（大）と前の列（小）
    const fm = (x, y, d) => [x, y, d + ZD(x, min(y, .16)) - .026]; fm.f = [0, 0, 1];
    flame(B, S, fm, [[-.165, .122, .04], [-.19, .17, .044], [-.192, .225, .03], [-.214, .268, .014], [-.2, .325, 0]], .022, { d: -.004, n: 2 });
    flame(B, S, fm, [[.165, .122, .04], [.186, .165, .044], [.196, .215, .03], [.192, .255, .014], [.222, .302, 0]], .022, { d: -.004, n: 2 });
    flame(B, S, fm, [[-.09, .12, .05], [-.108, .18, .055], [-.092, .245, .04], [-.112, .305, .019], [-.088, .37, 0]], .026, { n: 2 });
    flame(B, S, fm, [[.094, .12, .05], [.112, .17, .053], [.1, .23, .038], [.122, .285, .018], [.108, .345, 0]], .026, { n: 2 });
    flame(B, S, fm, [[0, .12, .066], [-.014, .185, .072], [.012, .262, .055], [.02, .338, .03], [-.008, .43, 0]], .034, { d: .004, n: 3 });
    // ふち
    const lit = (i, A) => { const [x, y] = A[i]; return x < -.12 && y > -.08 && y < .1 ? tone(ir, .5) : x > .05 && y < -.12 ? tone(ir, -.3) : x > .12 ? tone(ir, -.05) : tone(ir, .18); };
    rings(X, (x, y, d) => d < -.03 ? bk(x, y, d) : m(x, y, d), [[HF, -.046], [HF, -.002, [tone(ir, .05), tone(ir, -.35), tone(ir, -.7)]], [I(.009), .014, [tone(ir, .62), tone(ir, .3), tone(ir, -.35)]], [I(.036), .017, lit], [I(.044), .001, [tone(ir, -.3), tone(ir, -.6), tone(ir, -.85)]]], U, W);
    { const g = (x, y, d) => bk(x, y, -d), J = flip(I(.036)); rings(X, g, [[flip(HF), .046], [J, .046, tone(ir, .12)], [J, .04, tone(ir, -.8)]], U, [1, 0, 0]); } B.on(ir).add(X.geo());
    // 溶岩の割れ目（ふち）：太い線と、まわりの赤い光
    for (const s of [1, -1]) for (const L of [[[.169, .075], [.164, .03], [.174, .0], [.163, -.035], [.169, -.07]], [[.148, -.118], [.13, -.142], [.13, -.165], [.104, -.18], [.096, -.204]], [[.066, -.224], [.044, -.232], [.03, -.254], [.006, -.26]]]) { const q = L.map(([x, y]) => [s * x, y]); vein(B, S.fire, m, q, .016, .007, .0182); vein(B, S.lava, m, q, .0085, .003, .0194); }
    // 深紅の面：左右で明るさを変え、下から炎の照り返し（ひと色ちがいの炎の形）
    { const Y = Tris(), F = I(.042), Z = Tris(), cs = [[1, 0], [0], [tone(fd, .1), tone(fd, -.4)]], P = (p, k) => [p[0] * k, (p[1] + .03) * k - .03], K = [1, .55, 0];
      for (let k = 1; k < 3; k++) F.forEach((p, i) => { const q = F[(i + 1) % n], a = P(p, K[k - 1]), b = P(q, K[k - 1]), c = (p[0] + q[0]) / 2 < 0 ? cs[2][0] : cs[2][1]; if (k < 2) Y.quad(m(...a, .001), m(...b, .001), m(...P(q, K[k]), .001), m(...P(p, K[k]), .001), c); else Y.tri(m(...a, .001), m(...b, .001), m(0, -.03, .001), c); });
      B.on(fd).add(Y.geo(), undefined, undefined, false); around(B, I(.0445), m, .004); }
    { const Y = Tris(), au = S.trim, a = I(.058), b = I(.061), c = I(.069), d = I(.072); rings(Y, m, [[a, 0], [b, .009, [tone(au, .7), tone(au, .1), tone(au, -.6)]], [c, .009, tone(au, .2)], [d, 0, [tone(au, -.2), tone(au, -.6), tone(au, -.8)]]], U, W); B.on(au).flat(Y.geo()); const V = Tris(); rings(V, m, [[I(.0535), .003], [a, .003, C.ink]], U, W); B.flat(V.geo()); }
    // マーク：炎の形の花びら3枚と、赤い石
    const my = -.045, pm = (x, y, d) => m(x, y + my, d); pm.f = m.f; const gd = S.mark, G3 = [[gd, 1, 1.01, .5, -.35], [S.markIn, .5, .8, .35, 0]];
    for (const s of [1, -1]) leaf(B, pm, smo([[s * .012, -.072, .03], [s * .056, -.05, .05], [s * .088, .0, .045], [s * .087, .048, .026], [s * .112, .092, 0]], 2), .03, s > 0 ? G3.map(q => [q[0], q[1], q[2], q[3] - .12, q[4] - .12]) : G3, { back: false, d: .004 });
    leaf(B, pm, smo([[0, -.078, .036], [-.004, -.02, .05], [.004, .04, .038], [.006, .078, .02], [-.004, .125, 0]], 2), .036, G3, { back: false, d: .012 });
    jewel(B, (() => { const z = ZD(0, my - .03), g = (x, y, d) => [x, y + my - .03, d + z + .036]; g.f = [0, 0, 1]; return g; })(), .034, .03, S.gem, gd, 10);
    // 炎の根元の帯（黒鉄。金の鋲3つ）
    { const Y = Tris(), xs = [-.206, -.13, -.055, .055, .13, .206], yb = x => .112 - .45 * x * x, yt = x => yb(x) + .042 + .012 * (1 - abs(x) / .2), D1 = .034, V = (x, y, d) => m(x, y, d);
      for (let i = 1; i < xs.length; i++) { const a = xs[i - 1], b = xs[i]; Q(Y, V(a, yb(a), 0), V(b, yb(b), 0), V(b, yb(b) + .007, D1), V(a, yb(a) + .007, D1), tone(ir, -.5), [0, -1, 1]); Q(Y, V(a, yb(a) + .007, D1), V(b, yb(b) + .007, D1), V(b, yt(b) - .009, D1), V(a, yt(a) - .009, D1), tone(ir, [0, .42, .2, .3, .1, -.05][i]), [0, 0, 1]); Q(Y, V(a, yt(a) - .009, D1), V(b, yt(b) - .009, D1), V(b, yt(b), .014), V(a, yt(a), .014), tone(ir, .6), [0, 1, 1]);
        Q(Y, V(a, yb(a), -.05), V(b, yb(b), -.05), V(b, yt(b), -.05), V(a, yt(a), -.05), tone(ir, .15), [0, 0, -1]); Q(Y, V(a, yt(a), .014), V(b, yt(b), .014), V(b, yt(b), -.05), V(a, yt(a), -.05), tone(ir, .5), [0, 1, 0]); }
      for (const s of [1, -1]) Q(Y, V(s * .206, yb(.206), -.05), V(s * .206, yb(.206), .02), V(s * .206, yt(.206), .02), V(s * .206, yt(.206), -.05), tone(ir, -.3), [s, 0, 0]); B.on(ir).add(Y.geo(), undefined, undefined, false);
      { const P = xs.map(x => [x, yb(x)]).concat(flip(xs).map(x => [x, yt(x)])), bm = (x, y, d) => V(-x, y, -d); bm.f = [0, 0, -1]; around(B, P, m, D1 - .012); around(B, P, bm, .046); }
      for (const s of [1, -1]) { const L = [[s * .168, yb(.168) + .02], [s * .12, yb(.12) + .03], [s * .1, yb(.1) + .018], [s * .052, yb(.05) + .026]]; vein(B, S.fire, m, L, .013, .006, D1 + .0013); vein(B, S.lava, m, L, .007, .003, D1 + .0025); }
      rivet(B.on(S.rivet), place(V(0, yb(0) + .028, D1 - .002), [0, 0, 1]), .017, tone(S.rivet, .25), 6); }
    // 裏
    shieldBack(B, S, HF, .036, [[.062, .044, .142, .026], [-.1, .044, .118, .026]], S.rim);
    return { parts: B.done(), h: .56 };
  }
  // 盾の裏（試合のカメラからよく見える）：革の当て布とぬい目・ベルト・持ち手。belts = [[高さ, 幅, 半分の長さ, うき]…]
  function shieldBack(B, S, H, d0, belts, mt) {
    const lt = S.back, bl = S.strap, E = Tris(), Z = Tris(), J = insT(H, d0).slice().reverse(), n = J.length, g = (x, y, d) => [x, y, -d];
    J.forEach((p, i) => { const q = J[(i + 1) % n]; T3(E, g(0, -.03, .04), g(...p, .04), g(...q, .04), (p[0] + q[0]) / 2 > 0 ? tone(lt, .1) : tone(lt, -.25), [0, 0, -1]); }); B.on(lt).add(E.geo(), undefined, undefined, false);
    const K = insT(H, d0 + .018).slice().reverse(), K2 = insT(H, d0 + .025).slice().reverse(); K.forEach((p, i) => { const q = K[(i + 1) % n], a = K2[i], b = K2[(i + 1) % n], l = hypot(q[0] - p[0], q[1] - p[1]), k = max(1, Math.round(l / .034)), L0 = (u, v, t) => [mix(u[0], v[0], t), mix(u[1], v[1], t)]; for (let e = 0; e < k; e++) { const t0 = (e + .22) / k, t1 = (e + .78) / k; Q(Z, g(...L0(p, q, t0), .0415), g(...L0(p, q, t1), .0415), g(...L0(a, b, t1), .0415), g(...L0(a, b, t0), .0415), tone(lt, .4), [0, 0, -1]); } }); B.on(lt).flat(Z.geo());
    for (const [y, w, x0, hz] of belts) { const V = Tris(), k = 6, p = (i, e, o) => { const t = i / k * 2 - 1; return [t * x0, y + e * w / 2, -.044 - hz * (1 - t ** 4) - o]; }; for (let i = 0; i < k; i++) { Q(V, p(i, 1, .012), p(i + 1, 1, .012), p(i + 1, -1, .012), p(i, -1, .012), tone(bl, i > 3 ? .16 : .04), [0, 0, -1]); for (const e of [1, -1]) Q(V, p(i, e, .012), p(i + 1, e, .012), p(i + 1, e, 0), p(i, e, 0), tone(bl, e > 0 ? .3 : -.6), [0, e, 0]); } B.on(bl).add(V.geo()); for (const s of [1, -1]) rivet(B.on(S.rivet), place([s * (x0 - .02), y, -.0675], [0, 0, -1]), .012, tone(S.rivet, .3), 6); }
    const V = Tris(), sq = [[.024, -.082], [.017, -.102], [-.017, -.102], [-.024, -.082]]; sq.forEach((a, i) => { const b = sq[(i + 1) % 4]; if (i < 3) Q(V, [a[0], .088, a[1]], [b[0], .088, b[1]], [b[0], -.118, b[1]], [a[0], -.118, a[1]], tone(bl, [.05, .22, -.5][i]), [a[0] + b[0], 0, i === 1 ? -1 : 0]); }); for (const [y, o] of [[.088, 1], [-.118, -1]]) Q(V, ...sq.map(a => [a[0], y, a[1]]), tone(bl, o > 0 ? .3 : -.6), [0, o, 0]); B.on(bl).add(V.geo());
  }

  // ----- 氷の道具（フロスト・ブリザード） -----
  // 六角の結晶：根元 p から dir へ長さ l・太さ r。面ごとに明るさを変える（6つの面と、先の6つの面）
  function cryst(B, mt, p, dir, l, r, o = {}) {
    const m = place(p, dir, o.up || (abs(dir[1]) > .9 * hypot(...dir) ? [0, 0, 1] : [0, 1, 0])), n = 6, X = Tris(), T0 = o.t || [.15, .62, .3, -.25, -.6, -.35], q = (i, k, d) => m(cos((i + (o.a || 0)) / n * PI * 2) * k, sin((i + (o.a || 0)) / n * PI * 2) * k * (o.fl || 1), d), Z = [[r * .8, 0], [r, l * .55], [r * .92, l - r * (o.tip || 2)]];
    for (let i = 0; i < n; i++) { const c = (k, d) => tone(mt, clamp(T0[(i + k) % n] + d, -1, 1)); for (let k = 1; k < 3; k++) X.quad(q(i, ...Z[k - 1]), q(i + 1, ...Z[k - 1]), q(i + 1, ...Z[k]), q(i, ...Z[k]), c(0, k > 1 ? 0 : -.12)); X.tri(q(i, ...Z[2]), q(i + 1, ...Z[2]), m(0, 0, l), c(1, .2)); }
    B.on(mt).add(X.geo(), undefined, undefined, o.line);
  }
  // 2本の線の間を三角でぎざぎざに割って、1枚ずつ明るさを変える（カットした石の面）
  function facets(X, A, D, mt, ts, o) { const L = []; for (let i = 0; i < max(A.length, D.length); i++) { if (A[i]) L.push(A[i]); if (D[i]) L.push(D[i]); } for (let i = 2; i < L.length; i++) T3(X, L[i - 2], L[i - 1], L[i], tone(mt, ts[(i - 2) % ts.length]), o); }

  // ===== フロストソード（氷の結晶の刃） =====
  // 刃：大きな氷の結晶が1本。両わきから、刃先を向いた氷のかけらが重なる（前と同じ段のある輪郭）。面は三角に割り、まん中に光るルーンを彫る
  // つば：六角の銀の板から、長さのちがう結晶の束。まん中は銀のふちに氷をはめこんだペンペンマークと小さい石。柄頭：下を向く結晶の束
  function frostSword(R) {
    const B = Bag(), fl = R.blade.flat, ed = R.blade.edge, rn = R.rune, U = [0, 0, 1], W = [0, 1, 0], mz = .137;
    // 刃 [z, 半分の幅, 面の内側の幅, 溝の幅, 厚み]
    const S = [[.07, .07, .05, 0, .03], [.27, .074, .053, .001, .031], [.31, .0745, .053, .0165, .031], [.72, .076, .054, .0145, .029], [.765, .077, .054, .001, .028], [.86, .066, .044, 0, .024], [1.095, 0, 0, 0, 0]], xb = q => q[4] * .52;
    { const X = Tris(), Y = Tris(), H = Tris(); for (const x of [1, -1]) for (let i = 1; i < S.length; i++) { const a = S[i - 1], d = S[i]; for (const y of [1, -1]) Q(X, [0, y * a[1], a[0]], [0, y * d[1], d[0]], [x * xb(d), y * d[2], d[0]], [x * xb(a), y * a[2], a[0]], tone(ed, y > 0 ? .2 : -.4), [x, y * .3, 0]);
        if (a[3] || d[3]) for (const y of [1, -1]) { const g = q => q[3] > .005 ? .011 : 0; Q(H, [x * a[4], y * a[3], a[0]], [x * d[4], y * d[3], d[0]], [x * (d[4] - g(d)), y * d[3] * .55, d[0]], [x * (a[4] - g(a)), y * a[3] * .55, a[0]], tone(rn, y > 0 ? -.75 : .25), [x, 0, 0]); if (y > 0) Q(H, [x * (a[4] - g(a)), a[3] * .55, a[0]], [x * (d[4] - g(d)), d[3] * .55, d[0]], [x * (d[4] - g(d)), -d[3] * .55, d[0]], [x * (a[4] - g(a)), -a[3] * .55, a[0]], tone(rn, .1), [x, 0, 0]); } }
      // 面：外の線と内の線の間を、大きさのちがう三角に割る
      const at = (z, e) => { let i = 1; while (i < S.length - 1 && S[i][0] < z) i++; const a = S[i - 1], d = S[i], t = clamp((z - a[0]) / (d[0] - a[0]), 0, 1); return e ? [mix(xb(a), xb(d), t), mix(a[2], d[2], t)] : [mix(a[4], d[4], t), mix(a[3], d[3], t)]; };
      const ZO = [.07, .235, .33, .5, .61, .765, .86, 1.095], ZI = [.07, .27, .31, .43, .56, .72, .765, .93];
      for (const x of [1, -1]) for (const y of [1, -1]) facets(Y, ZO.map(z => { const [a, b] = at(z, 1); return [x * a, y * b, z]; }), ZI.map(z => { const [a, b] = at(z, 0); return [x * a, y * b, z]; }), fl, y > 0 ? [-.25, .5, -.1, .3, .8, -.35, .35, -.2, .7, -.05, .55, .1] : [-.75, -.2, -.9, -.4, .15, -.85, -.3, -.95, -.05, -.65, -.25, -.8], [x, 0, 0]);
      B.on(ed).add(X.geo()); B.on(fl).add(Y.geo(), undefined, undefined, false); B.on(rn).add(H.geo(), undefined, undefined, false);
      // ルーン：溝から出る枝（雪の結晶の枝の形）
      for (const x of [1, -1]) { const m = (y, z, d) => { const [a, b] = at(z, 1), [c, e] = at(z, 0); return [x * (mix(c, a, clamp((abs(y) - e) / max(.001, b - e), 0, 1)) + d), y, z]; }; m.f = [x, 0, 0]; for (const [z, k] of [[.4, .034], [.52, .038], [.64, .032]]) for (const s of [1, -1]) vein(B, rn, m, [[s * .011, z], [s * k, z + k * .95]], .017, .005, .0025, s > 0 ? .1 : -.15); } }
    // 刃の両わきの氷のかけら（前の輪郭の段）
    for (const [s, z, l, w, th] of [[1, .2, .155, .034, .026], [-1, .315, .15, .033, .026], [1, .5, .135, .029, .022], [-1, .615, .125, .027, .02]]) { const m = (a, b, d) => [d, s * a, b]; m.f = [1, 0, 0]; leaf(B, m, [[.055, z - .03, w * .55], [.07, z + l * .3, w], [.081, z + l * .62, w * .72], [.083, z + l, 0]], th, [[ed, 1, 1.01, .1, -.5], [R.ice, .62, .9, .3, -.55]]); }
    // つばの左右：角ばった鋼の腕と、結晶の束
    for (const s of [1, -1]) { const P = [[.05, -.035], [.14, -.03], [.175, -.05], [.215, -.018], [.2, .022], [.165, .034], [.14, .02], [.05, .03]].map(([y, z]) => [s * y, .1 + z]);
      slab(B, R.arm, P, [[0, 0], [0, .024, [.1, -.3, -.7]], [.009, .034, [.7, .2, -.55]]], [[0, 1], [.09], [-.3, .12]], { U, W });
      for (const [y, z, dy, dz, l, r, a] of [[.195, .115, .72, .7, .2, .026, .2], [.168, .115, .22, .97, .165, .023, .5], [.205, .1, .95, .3, .15, .021, .1], [.135, .11, .06, 1, .1, .017, .3], [.19, .075, .86, -.5, .1, .018, .4]]) cryst(B, R.ice, [0, s * y, z], [0, s * dy, dz], l, r, { a, up: [1, 0, 0], t: s > 0 ? [.62, .3, -.1, -.5, -.2, .2] : [.2, -.1, -.5, -.3, .3, .6] });
      for (const x of [1, -1]) rivet(B.on(R.metal), place([x * .0345, s * .178, .096], [x, 0, 0]), .013, tone(R.metal, .3), 6); }
    // まん中：六角の銀の板と、氷をはめこんだマーク・小さい石
    const hx = slab(B, R.metal, ngonP(6, .135, .5, 0, mz - .008), [[0, 0], [0, .035, [-.1, -.4, -.8]], [.012, .045, [.8, .1, -.6]], [.024, .045, -.12]], null, { U, W });
    panel(B, R.panel, hx, .045, [[1, 0], [0], [-.25, .12]]);
    for (const x of [1, -1]) { const m0 = place([0, 0, mz - .002], [x, 0, 0], [0, 0, 1]), m = (p, q, d) => m0(p, q, d + .042); m.f = m0.f; mark(B, m, .178, R.metal, { face: R.ice, cut: 1, P: TUS, d: .027, U, W }); jewel(B, place([x * .0625, 0, mz - .026], [x, 0, 0], [0, 0, 1]), .021, .021, R.gem, R.metal, 6); }
    // 柄と柄頭
    wrapA(B, R.grip, -.2, .06, .0325, 5, { sl: .5, u: .006, hi: .45 });
    turn(B, R.metal, [[.03, .03], [.046, .036], [.05, .05], [.036, .06]], 6, [-.6, .1, .7].map(t => tone(R.metal, t)));
    turn(B, R.metal, [[.03, -.245], [.046, -.232], [.05, -.21], [.034, -.192]], 6, [-.6, .15, .7].map(t => tone(R.metal, t)));
    cryst(B, R.ice, [0, 0, -.225], [0, 0, -1], .125, .031, { up: [1, 0, 0] });
    for (let i = 0; i < 3; i++) { const a = (i + .25) / 3 * PI * 2; cryst(B, R.ice, [cos(a) * .026, sin(a) * .026, -.228], [cos(a) * .55, sin(a) * .55, -1], .075, .017, { up: [cos(a + 1.6), sin(a + 1.6), 0], a: i * .3 }); }
    return { parts: B.done(), tipZ: .95, len: 1.5 };
  }
  // ===== フロストの盾（大きな氷の結晶） =====
  // たてに長い六角。ふちは銀の太いわく、中は宝石のようにカットした氷の面と、銀の雪の結晶の線。まん中は氷を割って作った水色のマーク。上から結晶が生える
  const HX = [[0, -.288], [.203, -.168], [.203, .142], [0, .262], [-.203, .142], [-.203, -.168]];
  function frostShield(S) {
    const B = Bag(), U = [0, 1, 0], W = [-1, 0, 0], sv = S.rim, fd = S.field, m = (x, y, d) => [x, y, d + ZD(x, y)], bk = (x, y, d) => [x, y, d]; m.f = [0, 0, 1]; bk.f = [0, 0, -1];
    const I = d => ins(HX, d), X = Tris(), flip = l => l.slice().reverse();
    // 結晶（うしろ）：上に5本
    for (const [x, y, dx, dy, l, r, a] of [[0, .2, 0, 1, .232, .042, .5], [-.075, .19, -.2, 1, .178, .034, .2], [.08, .19, .24, 1, .15, .031, .7], [-.155, .13, -.46, 1, .15, .03, .4], [.155, .13, .5, 1, .165, .03, .1]]) cryst(B, S.ice, [x, y, ZD(x, y) * .4 - .02], [dx, dy, .02], l, r, { a, fl: .62, up: [0, 0, 1], t: [-.15, .5, .7, .2, -.45, -.6] });
    // わく：角ばった銀。辺ごとに明るさを変える
    const ed = [-.1, -.5, -.3, .35, .75, .1], c0 = (d, k = 1) => i => tone(sv, clamp(ed[i] * k + d, -1, 1));
    rings(X, (x, y, d) => d < -.03 ? bk(x, y, d) : m(x, y, d), [[HX, -.046], [HX, -.004, [tone(sv, -.1), tone(sv, -.4), tone(sv, -.8)]], [I(.011), .013, c0(.3)], [I(.034), .017, c0(-.05, .6)], [I(.043), .001, i => tone(sv, [-.3, -.2, -.7, -.9, -.8, -.6][i])]], U, W);
    { const g = (x, y, d) => bk(x, y, -d), J = flip(I(.034)); rings(X, g, [[flip(HX), .046], [J, .046, tone(sv, -.2)], [J, .04, tone(sv, -.85)]], U, [1, 0, 0]); } B.on(sv).add(X.geo());
    // 氷の面：外の六角と、30度まわした内の六角の間を三角に割る
    { const Y = Tris(), O = I(.0415), cy = -.013, M2 = O.map((p, i) => { const q = O[(i + 1) % 6]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }), N = M2.map(([x, y]) => [x * .6, (y - cy) * .6 + cy]), v = p => m(...p, .001), ta = [-.55, -.35, .15, .5, .3, -.1], tb = [-.75, -.5, -.1, .35, .1, -.35], tc = [-.2, -.05, .4, .75, .55, .15];
      for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, h = (i + 5) % 6; T3(Y, v(O[i]), v(M2[i]), v(N[i]), tone(fd, ta[i]), m.f); T3(Y, v(M2[i]), v(O[j]), v(N[i]), tone(fd, tb[i]), m.f); T3(Y, v(O[i]), v(N[h]), v(N[i]), tone(fd, tc[i]), m.f); T3(Y, v([0, cy]), v(N[i]), v(N[j]), tone(fd, i % 2 ? .1 : -.05), m.f); }
      B.on(fd).add(Y.geo(), undefined, undefined, false); around(B, I(.043), m, .004);
      // 雪の結晶の線（6本の枝と小枝）
      for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * PI * 2, L = [.176, .222, .176][i % 3], u = [cos(a), sin(a)], w = [-u[1], u[0]], P = (r, k) => [u[0] * r + w[0] * k, u[1] * r + w[1] * k + cy], e = i % 3 === 1 ? L : .172; vein(B, S.snow, m, [P(.05, 0), P(e, 0)], .013, .008, .0035, .2); for (const s of [1, -1]) vein(B, S.snow, m, [P(e * .7, 0), P(e * .7 + .028, s * .03)], .009, .005, .0035, 0); } }
    // マーク：水色の氷を、花びらごとに大きく割る。小さい石
    const my = -.02, z0 = (x, y, d) => m(x, y + my, d); z0.f = m.f; markGem(B, z0, TUM, .2, S.mark, .002, .02, .038, U, W);
    jewel(B, (() => { const y = my - .028, z = ZD(0, y), g = (x, q, d) => [x, q + y, d + z + .034]; g.f = [0, 0, 1]; return g; })(), .026, .024, S.gem, S.rim, 6);
    // 角の金具（青い鋼の板と、銀の鋲）
    { const J = I(.0375), E = ins(HX, -.004), lerp = (a, b, k) => { const l = hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * k / l, a[1] + (b[1] - a[1]) * k / l]; };
      HX.forEach((_, i) => { const h = (i + 5) % 6, j = (i + 1) % 6, w = i % 3 ? .05 : .062, P = [lerp(E[i], E[h], w), E[i], lerp(E[i], E[j], w), lerp(J[i], J[j], w * .62), J[i], lerp(J[i], J[h], w * .62)];
        slab(B, S.brace, P, [[0, -.01], [0, .02, [-.1, -.4, -.7]], [.0065, .027, [.75, .25, -.4]]], [[1, .3], [HX[i][0] * 1], [-.12, .16]], { s: [1], m: () => m, U, W });
        const c = [(E[i][0] + J[i][0]) / 2, (E[i][1] + J[i][1]) / 2]; rivet(B.on(S.rivet), place(m(...c, .026), nrm([2 * c[0], .7 * c[1], 1])), .0105, tone(S.rivet, .3), 6); }); }
    shieldBack(B, S, HX, .034, [[.07, .044, .148, .026], [-.105, .044, .142, .026]]);
    return { parts: B.done(), h: .56 };
  }

  // ----- 大剣（刃は -y の側）。横から見た形を (a, z) で書く：a は刃の側が +、z が先 -----
  const edM = s => { const m = (a, z, d) => [-s * d, -a, z]; m.f = [-s, 0, 0]; return m; }, EDO = { m: edM, U: [0, 0, 1], W: [0, -1, 0] };
  // 刃の帯：内の線 C [[a, z]…] から外の線 E へ。厚みは tb → te。色は cols(i) → [外の明るさ, 内の明るさ]。2段（外は明るい刃先・内は少し暗い面取り）
  function edgeRibbon(B, C, E, tb, te, m1, m2, t, k = .5, o = {}) {
    const X = Tris(), Y = Tris(), M = C.map((p, i) => [mix(p[0], E[i][0], k), mix(p[1], E[i][1], k)]), tm = mix(tb, te, k), f = (s, p, d) => [-s * d, -p[0], p[1]];
    for (const s of [1, -1]) for (let i = 1; i < C.length; i++) { const [a, b] = t(i, s), h = [-s, 0, 0]; Q(X, f(s, M[i - 1], tm), f(s, M[i], tm), f(s, E[i], te), f(s, E[i - 1], te), tone(m1, a), h); Q(Y, f(s, C[i - 1], tb), f(s, C[i], tb), f(s, M[i], tm), f(s, M[i - 1], tm), tone(m2, b), h); if (te > 0 && s > 0) Q(X, f(1, E[i - 1], te), f(1, E[i], te), f(-1, E[i], te), f(-1, E[i - 1], te), tone(m1, a), [0, -(E[i][1] - E[i - 1][1]), -(E[i][0] - E[i - 1][0])]); }
    B.on(m1).add(X.geo()); B.on(m2).add(Y.geo(), undefined, undefined, !!o.line);
  }
  // マークの形に削った石：ふちの面取り → 花びらごとの大きな面 → まん中の高い面。P の輪（高さ1）を h 倍
  function markGem(B, m, P, h, mt, d0, d1, d2, U, W, o = {}) {
    const F = scale(P, h), J = insT(F, h * (o.bev || .045)), cy = (o.cy || -.13) * h, K = scale(J, .52, cy), n = J.length, Y = Tris(), T0 = [-.45, .3, -.15, .55, -.05, .7, .25, .6, .05, .4, -.3, .1, -.55, -.2];
    rings(Y, m, [[F, d0], [F, d1 - h * .04, tone(mt, -.8)], [J, d1, [tone(mt, .85), tone(mt, .45), tone(mt, -.5)]]], U, W);
    J.forEach((p, i) => { const e = (i + 1) % n, q = J[e], mx = (p[0] + q[0]) / 2, k = Math.floor((Math.atan2((p[1] + q[1]) / 2 - cy, mx) / PI + 1) * 7) % 14; Y.quad(m(...p, d1), m(...q, d1), m(...K[e], d2), m(...K[i], d2), tone(mt, T0[k])); Y.tri(m(0, cy, d2), m(...K[i], d2), m(...K[e], d2), tone(mt, mx < 0 ? .75 : .4)); });
    B.on(mt).add(Y.geo(), undefined, undefined, false); if (o.line !== false) around(B, F, m, mix(d0, d1, .45));
  }
  const ngonP = (n, r, a0 = .5, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => [cx + cos((i + a0) / n * PI * 2) * r, cy + sin((i + a0) / n * PI * 2) * r]);

  // ===== ヘビーブレード（厚い鋼の大剣） =====
  // 刃：厚い鋼の板。白い刃先は2段の面取り、まん中に深く彫った樋、ななめのつや。峰：段のある暗い鉄の背と大きな金の鋲、先からペンペンのツノが反る
  // 根元に、マークの形に削った青い石のメダル。つばは金の角ばったかたまりと、ふちが金の厚いヒレ2枚。柄頭は金の円盤
  function heavyBlade(R) {
    const B = Bag(), fl = R.blade.flat, ed = R.blade.edgeM, gv = R.groove, dk = R.spineM, gd = R.frame, { U, W } = EDO, tb = .029, sm = edM;
    // 刃の内の線と外の線
    const C = [[.092, .3], [.112, .36], [.121, .7], [.132, 1.05], [.139, 1.3], [.128, 1.385], [.092, 1.462], [-.002, 1.512], [-.062, 1.385], [-.108, 1.285]], E = [[.092, .286], [.158, .345], [.166, .7], [.178, 1.05], [.189, 1.32], [.174, 1.418], [.122, 1.502], [.004, 1.55], [-.084, 1.4], [-.132, 1.27]];
    edgeRibbon(B, C, E, tb, .0025, ed, R.edge2, i => i < 5 ? [.2, .3] : i < 8 ? [.2, .1] : [-.35, -.35], .5);
    // 面：樋で2つに分けて、ななめの帯で塗る。G は樋の輪
    const GR = [[-.03, .49], [.004, .55], [.012, 1.1], [-.026, 1.21], [-.06, 1.1], [-.06, .55]], top = [-.042, 1.427], bot = [-.046, .13], dir = [.55, .84];
    const P1 = [bot, [.092, .13], ...C.slice(0, 8), top, GR[3], GR[2], GR[1], GR[0]], P2 = [bot, GR[0], GR[5], GR[4], GR[3], top, C[8], C[9], [-.108, .13]];
    panel(B, fl, P1, tb, [dir, [.62, .71, .735, .765, 1.0, 1.045], [.05, .55, .05, .55, .05, .55, .2]], EDO);
    panel(B, fl, P2, tb, [dir, [.56, .65, .675, .705, .93, .975], [-.4, .05, -.4, .05, -.4, .05, -.25]], EDO);
    { const X = Tris(), J = insT(ccw(GR), .0095); for (const s of [1, -1]) { const m = sm(s), q = l => s > 0 ? l : l.slice().reverse(); rings(X, m, [[q(ccw(GR)), tb], [q(J), .016, [tone(gv, .75), tone(gv, -.4), tone(gv, -1)]]], U, W); fill(X, m, q(J), .016, [dir, [.7, .78], [tone(gv, -.6), tone(gv, -.1), tone(gv, -.6)]]); } B.on(gv).flat(X.geo()); }
    // 刃の根元の段と、相手の刃を受けるツノ（金）
    slab(B, dk, [[-.12, .12], [.1, .12], [.1, .255], [.085, .285], [-.12, .285]], [[0, 0], [0, .03, -.4], [.007, .037, [.6, .2, -.4]]], .02, EDO);
    for (const [m0, K, L] of [[edM(1), [[.075, .235, .034], [.12, .23, .032], [.165, .25, .022], [.2, .29, .011], [.215, .335, 0]], [[gd, 1, 1.01, .55, -.45]]]]) leaf(B, m0, K, .034, L);
    // 峰：段のある背
    const SP = [[-.1, .13], [-.1, 1.19], [-.17, 1.19], [-.17, .99], [-.148, .965], [-.148, .815], [-.17, .79], [-.17, .59], [-.148, .565], [-.148, .415], [-.17, .39], [-.17, .13]];
    slab(B, dk, SP, [[0, 0], [0, .043, [.35, 0, -.55]], [.008, .053, [.8, .4, -.5]]], [[1, 0], [-.134], [-.35, .08]], EDO); around(B, ccw(SP), sm(1), .04); around(B, ccw(SP), sm(-1), .04);
    for (const z of [.49, .69, .89]) for (const s of [1, -1]) rivet(B.on(gd), place([s * .0535, .134, z], [s, 0, 0]), .022, tone(gd, .3), 6);
    // 峰の先のツノ（ペンペンのツノ）：金の根元の輪から、外へ出て先へ反る
    const HS = [[-.086, 1.09], [-.086, 1.25], [-.118, 1.3], [-.18, 1.24], [-.192, 1.1], [-.168, 1.055]], hs = slab(B, gd, HS, [[0, 0], [0, .05, [.3, -.1, -.7]], [.01, .062, [.8, .25, -.55]], [.024, .062, .25], [.029, .056, [-.8, -.4, .3]]], null, EDO); panel(B, dk, hs, .056, [[1, 0], [-.135], [-.4, 0]], EDO); around(B, ccw(HS), sm(1), .045); around(B, ccw(HS), sm(-1), .045);
    leaf(B, edM(-1), smo([[-.15, 1.13, .05, .05], [-.2, 1.2, .046, .044], [-.236, 1.29, .032, .03], [-.246, 1.38, .017, .016], [-.234, 1.475, 0, 0]], 2), .046, [[gd, 1, 1.01, -.35, .6]]);
    for (const s of [1, -1]) jewel(B, place([s * .055, .137, 1.165], [s, 0, 0], [0, 0, 1]), .023, .02, R.gem, gd, 6);
    // 根元のメダル：金のわくに、マークの形の青い石
    const mc = [-.004, .352], MD = [[0, -.135], [.086, -.05], [.094, .058], [0, .138], [-.094, .058], [-.086, -.05]].map(([a, z]) => [a + mc[0], z + mc[1]]);
    slab(B, gd, MD, [[0, .02], [0, .042, [0, -.3, -.75]], [.009, .052, [.75, .2, -.5]], [.017, .052, .15], [.022, .046, [-.75, -.3, .4]]], null, EDO); around(B, ccw(MD), sm(1), .043); around(B, ccw(MD), sm(-1), .043); panel(B, R.panel, insT(ccw(MD), .021), .0465, [[1, 0], [mc[0]], [-.35, .1]], EDO);
    for (const s of [1, -1]) { const m0 = place([0, -mc[0], mc[1] + .004], [s, 0, 0], [0, 0, 1]); markGem(B, m0, TUL, .132, R.gem, .046, .057, .072, U, W); }
    // つば：金の角ばったかたまり
    const BK = sym2([[0, .0], [.1, .0], [.168, .046], [.21, .1], [.18, .16], [.09, .176], [0, .196]]);
    const top2 = slab(B, gd, BK, [[0, 0], [0, .046, [.35, -.1, -.75]], [.012, .058, [.8, .25, -.55]], [.028, .058, [.3, .3, .3]], [.034, .05, [-.8, -.4, .3]]], null, EDO); panel(B, R.plate, top2, .05, [[1, 0], [-.09, 0, .09], [-.35, -.1, .12, -.05]], EDO);
    for (const s of [1, -1]) { jewel(B, place([s * .049, 0, .088], [s, 0, 0], [0, 0, 1]), .037, .032, R.gem, gd, 8); for (const y of [.118, -.118]) rivet(B.on(gd), place([s * .0505, y, .094], [s, 0, 0]), .015, tone(gd, .3), 6); }
    // ヒレ：厚みのある鉄に金のふち
    for (const k of [1, -1]) { const m = (a, b, d) => [d, k * a, b]; m.f = [1, 0, 0]; leaf(B, m, smo([[.15, .085, .045, .04], [.23, .035, .062, .056], [.3, -.025, .05, .045], [.35, -.085, .026, .024], [.378, -.15, 0, 0]], 2), .04, k > 0 ? [[gd, 1, 1.01, .55, -.45], [dk, .74, .92, .3, -.25]] : [[gd, 1, 1.01, .2, -.2], [dk, .74, .92, .05, -.5]]); }
    // 柄：革の巻き2つと金の輪、金の円盤の柄頭
    wrapA(B, R.grip, -.2, -.004, .036, 4, { u: .007 }); wrapA(B, R.grip, -.448, -.232, .036, 4, { u: .007 });
    const rg = (z, r, w) => turn(B, gd, [[r * .8, z - w], [r, z - w * .6], [r * 1.08, z], [r, z + w * .6], [r * .8, z + w]], 10, [-.75, -.2, .3, .65].map(t => tone(gd, t))); rg(-.216, .049, .021); rg(-.462, .05, .02); rg(.004, .05, .016);
    const PZ = -.566; slab(B, gd, ngonP(12, .078, .5, 0, PZ), [[0, 0], [0, .026, [.3, -.1, -.7]], [.011, .037, [.8, .2, -.55]], [.022, .037, .2], [.027, .03, [-.8, -.4, .3]]], null, EDO); panel(B, dk, ngonP(12, .0515, .5, 0, PZ), .031, [[1, 0], [0], [-.3, .15]], EDO);
    for (const s of [1, -1]) jewel(B, place([s * .029, 0, PZ], [s, 0, 0], [0, 0, 1]), .027, .024, R.gem, gd, 8);
    turn(B, gd, [[.0, -.69], [.02, -.655], [.024, -.64]], 6, [tone(gd, -.4), tone(gd, .2)]);
    return { parts: B.done(), tipZ: 1.266, len: 2.234, edge: -1 };
  }

  // ----- 岩と溶岩の道具（ボルケーノ） -----
  // 岩の板：ふちの面取り → 1点へ集まる大きな面（面ごとに明るさを変える）。P は (a, z) の輪、m(s) は置き方、th まん中の高さ
  const RK0 = [.32, .02, -.35, .14, -.15, .42, -.45, .22, -.05];
  // へこんだ形でも、どの角へも線が引ける点（面を1点へ集めても裏返らない所）をさがす
  const hub = P => { const n = P.length, d = (x, y) => { let r = 9; P.forEach((p, i) => { const q = P[(i + 1) % n], l = hypot(q[0] - p[0], q[1] - p[1]); if (l > 1e-5) r = min(r, ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / l); }); return r; }, xs = P.map(p => p[0]), ys = P.map(p => p[1]), a = min(...xs), b = max(...xs), c = min(...ys), e = max(...ys); let o = [0, 0], r = -9; for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const x = mix(a, b, i / 12), y = mix(c, e, j / 12), v = d(x, y); if (v > r) { r = v; o = [x, y]; } } return o; };
  function rock(B, mt, P, d0, d1, th, seed = 0, o = {}) {
    const P0 = ccw(P), J = ins(P0, o.bev || .012, .22), n = P0.length, X = Tris(), U = o.U || EDO.U, W = o.W || EDO.W, h = hub(J), cx = h[0] + (o.ox || 0), cy = h[1] + (o.oy || 0);
    for (const s of o.s || [1, -1]) { const m = (o.m || edM)(s), q = l => s > 0 ? l : l.slice().reverse(), A = q(P0), D = q(J); rings(X, m, [[A, d0], [A, d1, [.25, -.15, -.6].map(t => tone(mt, t))], [D, mix(d1, th, .6), [.75, .3, -.5].map(t => tone(mt, t))]], U, W);
      D.forEach((p, i) => { const e = (i + 1) % n, k = s > 0 ? i : (n * 2 - 2 - i) % n; X.tri(m(cx, cy, th), m(...p, mix(d1, th, .6)), m(...D[e], mix(d1, th, .6)), tone(mt, RK0[(k + seed) % 9])); }); }
    B.on(mt).add(X.geo(), undefined, undefined, o.line);
  }
  // 岩にあいた、マークの形の溶岩だまり：岩の輪 P（でこぼこ）→ マークの線 S の穴 → 中は 赤 → 橙 → 黄
  function lavaPool(B, m, mt, P, S, d0, d1, d2, core, U, W) {
    const n = S.length, P0 = ccw(P), O = S.map(([x, y]) => { const l = hypot(x, y) || 1, u = x / l, v = y / l; let r = 9, e = 0; P0.forEach((p, i) => { const q = P0[(i + 1) % P0.length], ex = q[0] - p[0], ey = q[1] - p[1], c = u * ey - v * ex, t = (p[0] * ey - p[1] * ex) / c, k = (p[0] * v - p[1] * u) / c; if (t > 0 && k >= -1e-6 && k <= 1 + 1e-6 && t < r) { r = t; e = i; } }); return [u * r, v * r, e]; });
    const X = Tris(), R = O.map(p => [p[0], p[1]]), J = R.map(([x, y]) => [x * .93, y * .93]), S1 = scale(S, 1.05), F = insT(S, .004);
    rings(X, m, [[R, d0], [R, d1, [.1, -.3, -.7].map(t => tone(mt, t))], [J, d2, [.75, .3, -.45].map(t => tone(mt, t))]], U, W);
    J.forEach((p, i) => { const e = (i + 1) % n; X.quad(m(...p, d2), m(...J[e], d2), m(...S1[e], d2 + .004), m(...S1[i], d2 + .004), tone(mt, RK0[O[i][2] % 9] * .8)); }); B.on(mt).add(X.geo(), undefined, undefined, false); around(B, R, m, mix(d0, d1, .5));
    const V = Tris(); rings(V, m, [[S1, d2 + .004], [F, d1 - .004, [.1, -.2, -.6].map(t => tone(core[0][0], t))]], U, W); B.on(core[0][0]).flat(V.geo());
    core.forEach(([cm, k, t], j) => { const Y = Tris(); fill(Y, m, scale(F, k, -.02 * j / 2), d1 - .004 + j * .002, tone(cm, t)); B.on(cm).flat(Y.geo()); });   // 1段ごとに .002 うかせて重ねる（輪でつなぐと、谷で折り返して重なる）
  }

  // ===== ボルケーノブレード（割れた岩の大剣） =====
  // 刃：赤く光る溶岩の上に、割れた岩の板がのる（すき間がひびになって光る）。ぎざぎざの刃先は、根元の赤から先の黄へ
  // 峰：面で割った岩のかたまりが6つ。すき間から溶岩が光る。メダル：岩にあいた、マークの形の溶岩だまり。つばは黒い岩に古い金のわく、ヒレは岩のツノ
  function volcanoBlade(R) {
    const B = Bag(), rk = R.rock, gd = R.frame, { U, W } = EDO, tb = .02, sm = edM;
    // 刃先（ぎざぎざ）
    const E = [], C = []; for (let i = 0; i < 8; i++) { const z = .3 + .124 * i, w = .118 + .0045 * i; E.push([w, z], [w + .05, z + .082]); C.push([w - .032, z + .006], [w - .008, z + .078]); }
    E.push([.15, 1.3], [.166, 1.378], [.112, 1.402], [.108, 1.472], [.05, 1.49], [.022, 1.548], [-.1, 1.612], [-.092, 1.51], [-.132, 1.425], [-.104, 1.36], [-.13, 1.27]); C.push([.12, 1.3], [.12, 1.35], [.082, 1.382], [.07, 1.43], [.024, 1.455], [-.004, 1.498], [-.05, 1.515], [-.058, 1.48], [-.084, 1.41], [-.074, 1.36], [-.095, 1.28]);
    const hot = i => clamp((E[i][1] - .3) / 1.15, 0, 1); edgeRibbon(B, C, E, tb, .002, R.lava, R.blaze, i => [mix(-1, .5, hot(i)) + (i % 2 ? .12 : -.12), mix(-1, .15, hot(i)) + (i % 2 ? .1 : -.1)], .45);
    const base = [[-.1, .13], [.086, .13], ...C, [-.1, 1.27]]; panel(B, R.fire, base, tb, [[0, 1], [.55, .95], [-.75, -.35, 0]], EDO);
    // 割れた岩の板。K：まん中の大きなひび、L：刃の側・S：峰の側の横のひび
    const K = [[-.012, .4], [.034, .54], [-.034, .67], [.036, .8], [-.022, .94], [.042, 1.07], [-.016, 1.2], [.02, 1.33]], Lz = [[.092, .32], 0, [.104, .69], [.108, .84], 0, [.118, 1.04], 0, [.125, 1.3]], Sz = [[-.1, .36], [-.1, .5], 0, [-.1, .84], [-.1, .9], 0, [-.1, 1.24], [-.078, 1.39]];
    const PL = [[Lz[0], Lz[2], K[2], K[1], K[0]], [Lz[2], Lz[3], K[3], K[2]], [Lz[3], Lz[5], K[5], K[4], K[3]], [Lz[5], Lz[7], K[7], K[6], K[5]], [Sz[0], K[0], K[1], Sz[1]], [Sz[1], K[1], K[2], K[3], Sz[3]], [Sz[3], K[3], K[4], Sz[4]], [Sz[4], K[4], K[5], K[6], Sz[6]], [Sz[6], K[6], K[7], Sz[7]], [K[7], [.118, 1.31], [.074, 1.42], [-.004, 1.485], [-.044, 1.497], Sz[7]], [[-.1, .13], [.086, .13], [.09, .315], K[0], [-.1, .35]]];
    PL.forEach((P, i) => rock(B, rk, ins(ccw(P), .0088, .22), tb - .002, .028, .04, i * 2 + 1, { line: false, bev: .009 }));
    for (const s of [1, -1]) { vein(B, R.lava, sm(s), K, .013, .008, tb + .0048, .1); for (const [a, b] of [[K[2], Lz[2]], [K[3], Lz[3]], [K[5], Lz[5]], [K[1], Sz[1]], [K[3], Sz[3]], [K[4], Sz[4]], [K[6], Sz[6]], [K[7], Lz[7]], [K[7], Sz[7]]]) vein(B, R.lava, sm(s), [a, b], .009, .004, tb + .0028, 0); }
    // 峰：光る芯と、岩のかたまり
    slab(B, R.fire, [[-.085, .13], [-.085, 1.25], [-.125, 1.225], [-.132, .13]], [[0, 0], [0, .036, [.1, -.2, -.6]], [.005, .041, [.25, 0, -.4]]], [[0, 1], [.55, .9], [-.55, -.2, .1]], EDO);
    [[.13, .32, .032, .012], [.335, .485, .048, .03], [.5, .665, .064, .05], [.68, .8, .05, .03], [.815, .985, .07, .055], [1.0, 1.11, .05, .03], [1.125, 1.265, .036, .018]].forEach(([z0, z1, h, k], i) => { const zm = mix(z0, z1, i % 2 ? .62 : .4), b = i % 2 ? .008 : -.006; rock(B, rk, [[-.082, z0 + .01], [-.076 + b * .5, zm], [-.084, z1 - .008], [-.112, z1], [-.128 - h * .75, z1 - .026], [-.13 - h, zm + b], [-.126 - h * .55, z0 + .014], [-.11, z0]], 0, .034 + k * .2, .056 + k * .35, i * 4, { bev: .013, ox: -.006 }); });
    // 根元の段・刃の根元のツノ（ふちが光る岩）
    leaf(B, sm(1), [[.075, .235, .034], [.12, .232, .034], [.166, .255, .025], [.2, .295, .013], [.21, .345, 0]], .042, [[R.blaze, 1, 1.01, .1, -.5], [rk, .72, .95, .35, -.1]]);
    slab(B, R.step, [[-.14, .165], [.1, .165], [.104, .2], [.084, .222], [-.12, .222], [-.14, .2]], [[0, 0], [0, .048, [.05, -.3, -.7]], [.009, .057, [.45, .05, -.5]]], [[1, 0], [-.05, .06], [-.35, -.05, -.2]], EDO);
    // メダル：岩にあいた、マークの形の溶岩だまり
    const mc = [-.006, .356]; for (const s of [1, -1]) { const m0 = place([0, -mc[0], mc[1]], [s, 0, 0], [0, 0, 1]); lavaPool(B, m0, rk, [[-.03, -.128], [.052, -.122], [.106, -.068], [.114, .02], [.092, .086], [.03, .128], [-.05, .122], [-.104, .074], [-.118, -.012], [-.092, -.086]], scale(TUL, .152).map(([x, y]) => [x, y + .004]), .035, .064, .078, [[R.fire, 1, -.1], [R.blaze, .9, 0], [R.lava, .72, .2]], U, W); }
    // つば：古い金のわくに黒い岩
    const BK = sym2([[0, -.004], [.1, .0], [.168, .046], [.21, .1], [.18, .16], [.09, .172], [0, .19]]), bt = slab(B, gd, BK, [[0, 0], [0, .05, [.35, -.1, -.75]], [.012, .063, [.8, .25, -.55]], [.028, .063, [.3, .3, .3]], [.034, .052, [-.8, -.4, .3]]], null, EDO);
    for (const s of [1, -1]) around(B, ccw(BK), sm(s), .05);
    for (const s of [1, -1]) { const X = Tris(), T0 = [.3, -.1, .1, -.3, 0, .2, -.35, .05, -.2, .15, -.4, .25]; bt.forEach((p, i) => { const q = bt[(i + 1) % bt.length]; T3(X, sm(s)(0, .09, .06), sm(s)(...p, .052), sm(s)(...q, .052), tone(rk, T0[i % 12]), [-s, 0, 0]); }); B.on(rk).flat(X.geo());
      for (const L of [[[.05, .09], [.085, .108], [.115, .092], [.158, .112]], [[-.05, .09], [-.08, .074], [-.115, .096], [-.155, .1]]]) { vein(B, R.fire, sm(s), L, .018, .01, .0605); vein(B, R.lava, sm(s), L, .009, .004, .0628, .1); }
      jewel(B, place([s * .063, 0, .09], [s, 0, 0], [0, 0, 1]), .037, .032, R.gem, gd, 8); }
    // ヒレ：ふちの光る岩のツノ（角ばった炎の形）
    for (const k of [1, -1]) { const m = (a, b, d) => [d, k * a, b]; m.f = [1, 0, 0]; leaf(B, m, [[.15, .09, .05, .044], [.215, .055, .062, .05], [.262, .015, .04, .06], [.3, -.03, .058, .036], [.342, -.085, .03, .036], [.352, -.12, .03, .014], [.392, -.18, 0, 0]], .042, k > 0 ? [[R.blaze, 1, 1.01, .15, -.6], [rk, .7, .93, .42, -.1]] : [[R.blaze, 1, 1.01, -.2, -.3], [rk, .7, .93, .15, -.4]], { alt: .08 }); }
    // 柄：黒い革に赤い帯。古い金の輪
    wrapX(B, R.grip, -.448, -.004, .036, 4, { band: R.band, n: 8, w: .03, t0: .06, t1: .06 });
    const rg = (z, r, w) => turn(B, gd, [[r * .8, z - w], [r, z - w * .6], [r * 1.08, z], [r, z + w * .6], [r * .8, z + w]], 10, [-.75, -.2, .3, .65].map(t => tone(gd, t))); rg(-.216, .049, .021); rg(-.462, .05, .02); rg(.004, .05, .016);
    // 柄頭：溶岩の光る岩のかたまりと、赤い石、炎の先
    const PZ = -.553; rock(B, rk, [[-.05, .075], [.04, .08], [.078, .03], [.072, -.04], [.032, -.078], [-.038, -.076], [-.08, -.03], [-.076, .038]].map(([a, z]) => [a, z + PZ]), 0, .032, .05, 3, { bev: .014 });
    for (const s of [1, -1]) { for (const L of [[[.02, .02], [.045, .035], [.058, .058]], [[-.022, .018], [-.05, .012], [-.07, .03]], [[-.012, -.025], [-.03, -.045], [-.026, -.066]], [[.025, -.012], [.05, -.02], [.06, -.045]]]) vein(B, R.lava, sm(s), L.map(([a, z]) => [a, z + PZ]), .013, .005, .0525); jewel(B, place([s * .053, 0, PZ], [s, 0, 0], [0, 0, 1]), .026, .024, R.gem, gd, 8); }
    { const m = (a, b, d) => [d, a, b]; m.f = [1, 0, 0]; for (const k of [1, -1]) flame(B, R, m, [[k * .012, -.605, .028], [k * .02, -.645, .026], [k * .008, -.68, .013], [k * .018, -.72, 0]], .022, { k: 2, n: 1 }); }
    return { parts: B.done(), tipZ: 1.25, len: 2.214, edge: -1 };
  }

  // 雪の結晶のしるし（面にはる光る線）：6本の枝と、枝ごとの小さな羽。中心 (a, b)・半径 r。まん中は明るい3本だけが通る（暗い3本は、となりの枝と重ならない所 c から）
  function flake(B, mt, m, a, b, r, w, d, t = 0, br = 1) { const c = .866 * w / r; for (let i = 0; i < 6; i++) { const g = i / 6 * PI * 2 + PI / 2, u = cos(g), v = sin(g), P = (k, h) => [a + u * k * r - v * h * r, b + v * k * r + u * h * r]; vein(B, mt, m, [P(i < 3 ? -c : c, 0), P(1, 0)], w, w * .55, d, i < 3 ? t : t - .15); if (br) for (const s of [1, -1]) vein(B, mt, m, [P(.5, 0), P(.82, s * .3)], w * .6, w * .3, d + .002, t); } }

  // ===== ブリザードブレード（氷の大剣） =====
  // 刃：大きな氷を面で割ったかたまり。白い霜の刃先は3段。まん中に彫った溝が青く光り、雪の結晶のしるしが3つ
  // 峰：銀の背から、六角の結晶の柱がならんで生える。マーク：とがりが3本の六角の結晶・下は切った氷の半円。柄頭：雪の結晶
  function blizzardBlade(R) {
    const B = Bag(), fl = R.blade.flat, ed = R.blade.edge, rn = R.rune, sv = R.frame, ic = R.ice, { U, W } = EDO, sm = edM, tb = .021, tc = .034;
    const E = [[.092, .286], [.142, .35], [.17, .71], [.143, .735], [.174, 1.0], [.146, 1.03], [.176, 1.255], [.17, 1.35], [.124, 1.46], [.03, 1.545], [-.1, 1.605], [-.112, 1.44], [-.135, 1.275]], C = [[.072, .3], [.1, .37], [.12, .68], [.098, .725], [.124, .97], [.1, 1.025], [.124, 1.235], [.12, 1.32], [.082, 1.41], [.012, 1.475], [-.052, 1.5], [-.068, 1.41], [-.094, 1.285]];
    edgeRibbon(B, C, E, tb, .002, ed, ed, i => i < 10 ? [[.3, .3, .3, -.35, .3, -.35, .3, .3, .2, .1][i] || .3, [-.3, -.3, -.12, -.6, -.12, -.6, -.12, -.2, -.3, -.4][i]] : [-.55, -.9], .5);
    // 面：刃の側と峰の側を、それぞれ大きさのちがう三角に割る（まん中が高い）
    for (const s of [1, -1]) { const m = sm(s), Y = Tris(), P = (L, d) => L.map(([a, z, e]) => m(a, z, e === undefined ? d : e)), o = [-s, 0, 0];
      const M1 = [[.01, .13], [.01, .3], [.01, .48], [.031, .53], [.031, .72], [.031, .9], [.031, 1.17], [.01, 1.23], [-.012, 1.36], [-.052, 1.5, tb]], M2 = [[.01, .13], [.01, .48], [-.011, .53], [-.011, .66], [-.011, .92], [-.011, 1.17], [.01, 1.23], [-.012, 1.36], [-.052, 1.5, tb]];
      facets(Y, [m(.086, .13, tb), ...P(C.slice(0, 9), tb), m(.012, 1.475, tb)], P(M1, tc), fl, s > 0 ? [.1, -.3, .55, -.1, .35, .85, -.4, .2, .7, -.2, .45, -.05, .8, .15, -.35, .6, .05, .4] : [.2, .6, -.2, .4, -.35, .75, .1, -.1, .5, .85, -.3, .3, -.05, .65, .2, -.25, .45, .1], o);
      facets(Y, P(M2, tc), [[-.1, .13], [-.1, .4], [-.1, .56], [-.1, .78], [-.1, .98], [-.1, 1.16], [-.094, 1.285], [-.068, 1.41]].map(([a, z]) => m(a, z, .026)), fl, s > 0 ? [-.6, -.15, -.85, -.4, .1, -.75, -.25, -.95, -.05, -.6, -.3, -.8, .05, -.5, -.7, -.2] : [-.3, -.8, -.1, -.6, -.9, .05, -.45, -.7, -.2, -.85, -.05, -.55, -.75, -.15, -.4, -.65], o);
      B.on(fl).add(Y.geo(), undefined, undefined, false);
      const H = Tris(), G = ccw([[.01, .48], [.031, .53], [.031, 1.17], [.01, 1.23], [-.011, 1.17], [-.011, .53]]), J = insT(G, .0075), q = l => s > 0 ? l : l.slice().reverse(); rings(H, m, [[q(G), tc], [q(J), .022, [.55, 0, -.75].map(t => tone(rn, t))]], U, W); fill(H, m, q(J), .022, [[0, 1], [.7, .95], [tone(rn, -.2), tone(rn, .15), tone(rn, .4)]]); B.on(rn).flat(H.geo());
      for (const [z, r] of [[.665, .058], [.855, .064], [1.05, .056]]) flake(B, rn, m, .01, z, r, .0135, tc + .0016, .05); for (const z of [.665, .855, 1.05]) vein(B, ed, m, [[.01, z - .016], [.01, z + .016]], .02, .02, tc + .0046); }
    // 根元の段と、刃の根元の氷のツノ
    leaf(B, sm(1), [[.075, .235, .034], [.12, .23, .032], [.165, .25, .023], [.2, .29, .011], [.212, .335, 0]], .034, [[ic, 1, 1.01, .6, -.4]]);
    slab(B, R.arm, [[-.13, .15], [.1, .15], [.1, .25], [.08, .285], [-.11, .285]], [[0, 0], [0, .034, -.4], [.009, .043, [.7, .25, -.45]]], [[1, 0], [-.04, .05], [-.35, .15, -.05]], EDO);
    // 峰：銀の背と、六角の結晶の柱
    const SP = [[-.098, .13], [-.092, 1.265], [-.1, 1.335], [-.152, 1.275], [-.16, 1.14], [-.142, .9], [-.156, .72], [-.144, .5], [-.158, .3], [-.158, .13]];
    slab(B, sv, SP, [[0, 0], [0, .037, [.2, -.15, -.65]], [.01, .047, [.8, .3, -.5]]], [[1, 0], [-.127], [-.5, -.1]], EDO); for (const s of [1, -1]) around(B, ccw(SP), sm(s), .035);
    const T1 = [.15, .75, .4, -.3, -.7, -.35], T2 = [-.35, .4, .8, .1, -.6, -.3];
    [[.36, .15, .5, .036], [.52, .2, .52, .043], [.69, .25, .56, .05], [.86, .21, .6, .044], [1.02, .165, .66, .037], [1.155, .12, .74, .029]].forEach(([z, l, a, r], i) => { cryst(B, ic, [0, .118, z], [0, cos(a), sin(a)], l, r, { up: [1, 0, 0], fl: .8, a: .5, t: i % 2 ? T1 : T2, tip: 1.7 }); const b = a + (i % 2 ? .5 : -.55); cryst(B, ic, [0, .118, z + (i % 2 ? .052 : -.05)], [0, cos(b), sin(b)], l * .55, r * .58, { up: [1, 0, 0], a: .2, t: i % 2 ? T2 : T1, tip: 1.8 }); });
    // メダル：六角の銀のわくに、結晶のマーク
    const mc = [-.004, .362], HX = r => Array.from({ length: 6 }, (_, i) => [cos((i + .5) / 6 * PI * 2) * r * .93 + mc[0], sin((i + .5) / 6 * PI * 2) * r + mc[1]]);
    slab(B, sv, HX(.142), [[0, .02], [0, .052, [0, -.3, -.75]], [.01, .063, [.85, .2, -.6]], [.02, .063, .1], [.025, .055, [-.75, -.3, .4]]], null, EDO); for (const s of [1, -1]) around(B, ccw(HX(.142)), sm(s), .052); panel(B, R.panel, ins(ccw(HX(.142)), .024), .0555, [[1, 0], [mc[0]], [-.35, .1]], EDO);
    for (const s of [1, -1]) { const m0 = place([0, -mc[0], mc[1] - .008], [s, 0, 0], [0, 0, 1]), m = (x, y, d) => m0(x, y, d + .056); m.f = m0.f;
      // とがり：六角の結晶3本（まん中が高い）
      const pr = (x, y, g, l, w, d, k) => { const X = Tris(), u = -sin(g), v = cos(g), q = (a, b, e) => m(x + v * a * w + u * b * l, y - u * a * w + v * b * l, d + e), O = [[-.8, 0], [-1, .55], [-.92, .7], [0, 1], [.92, .7], [1, .55], [.8, 0]], h = w * .75, c = [.75, .55, .95, .1, -.35, -.55].map(t => tone(ic, t - k)); O.forEach((p, i) => { if (i === 6) return; const n = O[i + 1], I = z => [z[0] * .34, z[1] === 1 ? .86 : z[1] < .1 ? 0 : z[1] * .97]; if (i === 2) { Q(X, q(...p, 0), q(...n, 0), q(0, .8, h), q(-.31, .68, h), c[2], m.f); } else if (i === 3) { Q(X, q(...p, 0), q(...n, 0), q(.31, .68, h), q(0, .8, h), c[3], m.f); } else Q(X, q(...p, 0), q(...n, 0), q(...I(n), h), q(...I(p), h), c[i], m.f); }); fill(X, q2(q, h), [[-.27, 0], [.27, 0], [.34, .53], [.31, .68], [0, .8], [-.31, .68], [-.34, .53]], 0, tone(ic, .35 - k)); B.on(ic).add(X.geo(), undefined, undefined, false); q.f = m.f; around(B, ccw(O), q, .002); };
      const q2 = (q, h) => { const f = (a, b) => q(a, b, h); f.f = m.f; return f; };
      pr(-.03, -.03, .5, .115, .027, 0, 0); pr(.03, -.03, -.5, .115, .027, 0, .25); pr(0, -.03, 0, .137, .03, .006, .05);
      // 下：切った氷の半円
      const D = [[-.074, -.002], [-.07, -.042], [-.046, -.074], [0, -.088], [.046, -.074], [.07, -.042], [.074, -.002], [.036, -.012], [0, -.024], [-.036, -.012]], X = Tris(), J = ins(ccw(D), .009, .3), c0 = [0, -.05]; rings(X, m, [[ccw(D), 0], [ccw(D), .014, tone(R.gem, -.7)], [J, .022, [.85, .4, -.5].map(t => tone(R.gem, t))]], U, W); J.forEach((p, i) => T3(X, m(...c0, .03), m(...p, .022), m(...J[(i + 1) % J.length], .022), tone(R.gem, [.1, -.35, .3, -.1, -.5, .2, .6, .35, .7, .45][i]), m.f)); B.on(R.gem).add(X.geo(), undefined, undefined, false); around(B, ccw(D), m, .008); }
    // つば：銀のわくに氷の面と、水色の石
    const BK = sym2([[0, -.012], [.09, .0], [.15, .028], [.198, .078], [.21, .118], [.166, .164], [.08, .164], [0, .196]]), bt = slab(B, sv, BK, [[0, 0], [0, .05, [.2, -.2, -.8]], [.012, .063, [.85, .2, -.6]], [.027, .063, [.15, .15, .15]], [.033, .053, [-.8, -.4, .3]]], null, EDO);
    for (const s of [1, -1]) { around(B, ccw(BK), sm(s), .05); const X = Tris(), T0 = [.2, -.15, .35, -.3, .05, .5, -.2, .3, -.4, .1, -.5, 0, .25, -.35]; bt.forEach((p, i) => T3(X, sm(s)(0, .088, .061), sm(s)(...p, .053), sm(s)(...bt[(i + 1) % bt.length], .053), tone(R.panel, T0[(s > 0 ? i : bt.length - i) % 14]), [-s, 0, 0])); B.on(R.panel).flat(X.geo());
      jewel(B, place([s * .062, 0, .088], [s, 0, 0], [0, 0, 1]), .037, .032, R.gem, sv, 6); for (const y of [.115, -.115]) flake(B, ed, sm(s), y, .088, .026, .008, .0625, 0, 0); }
    // ヒレ：結晶の束
    for (const s of [1, -1]) for (const [y, z, dy, dz, l, r, a] of [[.165, .09, .74, -.64, .31, .05, .5], [.17, .1, .97, -.12, .2, .034, .2], [.135, .06, .42, -.9, .185, .032, .4], [.185, .125, .9, .5, .11, .024, .1]]) cryst(B, ic, [0, s * y, z], [0, s * dy, dz], l, r, { a, up: [1, 0, 0], t: s > 0 ? [-.35, .3, .7, .15, -.6, -.3] : [.6, .35, -.05, -.5, -.25, .25], tip: 1.9 });
    // 柄：紺の革を2つに分けて巻く。銀の輪
    wrapA(B, R.grip, -.2, -.004, .036, 4, { u: .006, hi: .4 }); wrapA(B, R.grip, -.448, -.232, .036, 4, { u: .006, hi: .4 });
    const rg = (z, r, w) => turn(B, sv, [[r * .8, z - w], [r, z - w * .6], [r * 1.08, z], [r, z + w * .6], [r * .8, z + w]], 6, [-.75, -.2, .3, .65].map(t => tone(sv, t))); rg(-.216, .05, .021); rg(-.462, .051, .02); rg(.0, .052, .018);
    // 柄頭：雪の結晶（六角の銀の板から、結晶が6本）
    const PZ = -.565; for (let i = 0; i < 6; i++) { const g = i / 6 * PI * 2 + PI / 2; if (i) cryst(B, ic, [0, cos(g) * .038, PZ + sin(g) * .038], [0, cos(g), sin(g)], i === 3 ? .1 : .078, .02, { up: [1, 0, 0], a: .5, tip: 1.6, t: g > 3.5 ? [-.4, .1, .4, 0, -.6, -.3] : [.1, .7, .4, -.2, -.5, -.3] }); }
    slab(B, sv, ngonP(6, .062, .5, 0, PZ), [[0, 0], [0, .026, [0, -.3, -.8]], [.01, .037, [.85, .2, -.6]], [.018, .037, .1], [.022, .031, [-.7, -.3, .3]]], null, EDO); panel(B, R.panel, ngonP(6, .042, .5, 0, PZ), .032, [[1, 0], [0], [-.3, .1]], EDO);
    for (const s of [1, -1]) jewel(B, place([s * .032, 0, PZ], [s, 0, 0], [0, 0, 1]), .024, .024, R.gem, sv, 6);
    return { parts: B.done(), tipZ: 1.28, len: 2.254, edge: -1 };
  }

  // ----- 双剣（牙の刃）の道具。(a, z)：a は刃の側が +。中心の線は先へいくほど峰の側へ反る -----
  // 刃の線：c 中心・e 刃の線・p 峰の線・at(s, f) f は +1 刃・-1 峰
  const fang = (L, cv, w, ws, zb = .09) => { const c = s => -cv * s * s, e = s => w * (.6 + .55 * sin(PI * s)) * (1 - s ** 4), p = s => ws * (1 - .6 * s) * (s > .95 ? (1 - s) / .05 : 1), z = s => zb + L * s * (s > .94 ? 1 + (s - .94) * .5 : 1); return { c, e, p, z, at: (s, f) => [c(s) + (f > 0 ? f * e(s) : f * p(s)) - (s > .94 ? (s - .94) * .1 : 0), z(s)] }; };
  // 平たい輪（刃と同じ面に立つ）
  function hoop(B, mt, a, z, r0, r1, th, n, a0 = .5) { const X = Tris(), b = (r0 - r1) * .3, { U, W } = EDO, cs = tn(mt, [.65, .1, -.5]); for (const s of [1, -1]) { const m = edM(s), P = r => { const l = ngonP(n, r, a0, a, z); return s > 0 ? l : l.reverse(); }; rings(X, m, [[P(r0), 0], [P(r0), th - b, tn(mt, [.1, -.3, -.7])], [P(r0 - b), th, cs], [P(r1 + b), th, tone(mt, .15)], [P(r1), th - b, cs.slice().reverse()], [P(r1), 0, tn(mt, [-.7, -.4, 0])]], U, W); } B.on(mt).add(X.geo()); }
  // 拳を守る弓：つばの峰の側から、外へふくらんで柄頭へ。K = [[a, z, 幅, 厚み]…]
  const bow = (B, mt, K, o = {}) => sweep(B, mt, K.map(([a, z, w, t]) => [0, -a, z, w, t]), o.n || 6, { U: EDO.U, W: EDO.W, cs: o.cs || [.6, .1, -.5], a0: o.a0 });

  // ===== ツインファング（けものの牙） =====
  // 刃：本物の牙の形（根元が太く、先へ急に細くなって反る）。2色に割る：銀の面（まん中の稜線で明るい側と影の側）と、光る青い刃先（先へいくほど広がって、先は全部青）
  // 峰：黒い鉄から、大きな牙が3本（銀だと白い体にまぎれて羽に見えたので、黒鉄にした）。つば：大きな金のペンペンマーク（とがりごとに折る）と、刃の側に小さい銀の牙が1本。拳の弓は太い黒鉄に、銀の牙が3本
  function twinFang(R) {
    const B = Bag(), fl = R.blade.flat, ed = R.blade.edge, e2 = R.edge2, gv = R.groove, dk = R.spineM, gd = R.frame, sp = R.spike, { U, W } = EDO, sm = edM;
    // 刃の線と峰の線 [a, z]（根元 → 先。先の点は前と同じ所）
    const E = smo([[.072, .085], [.106, .15], [.119, .222], [.112, .305], [.084, .392], [.04, .478], [-.012, .558], [-.068, .638], [-.126, .7285]], 2), P = smo([[-.044, .085], [-.044, .16], [-.0465, .24], [-.0525, .325], [-.063, .41], [-.0775, .492], [-.0935, .565], [-.11, .643], [-.126, .7285]], 2), n = E.length - 1;
    const on = (L, k) => { const i = clamp(Math.floor(k), 0, n - 1); return [0, 1].map(j => mix(L[i][j], L[i + 1][j], k - i)); };
    const rows = E.map((e, i) => { const t = i / n, q = on(P, i - 1.5 * sin(PI * t)), w = hypot(e[0] - q[0], e[1] - q[1]), th = min(.021, w * .3), f2 = .3 + .32 * t ** 2.2, at = (k, x) => [x, -mix(e[0], q[0], k), mix(e[1], q[1], k)]; return [at(0, i < n ? .0012 : 0), at(f2 * .45, th * .62), at(f2, th), at(mix(f2, 1, .5), th * 1.22), at(1, th * .95)]; });
    const gl = i => i === 8 || i === 9 || i === 11;   // ななめのつや（太い1本と細い1本）
    loft(B, rows, [{ m: ed, t: () => .45 }, { m: e2, t: () => 0 }, { m: fl, t: i => gl(i) ? 1 : -.1, line: false }, { m: gv, t: i => gl(i) ? .9 : .06, line: false }]);
    // 峰：黒い鉄の背と、大きな牙3本（刃と同じ向き。根元がいちばん大きい）
    { const Z = P.slice(0, 13), nx = i => { const u = Z[max(0, i - 1)], v = Z[min(12, i + 1)], l = hypot(v[0] - u[0], v[1] - u[1]); return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; }, off = d => Z.map((q, i) => { const k = d * (1 - .55 * (i / 12) ** 2), v = nx(i); return [q[0] + v[0] * k, q[1] + v[1] * k]; });
      const SP = off(-.014).concat([P[14]], off(.017).reverse()); slab(B, dk, SP, [[0, 0], [0, .0205, [.3, -.05, -.6]], [.005, .0275, [.75, .3, -.5]]], [[1, 0], [-.05], [-.25, .1]], EDO); for (const s of [1, -1]) around(B, ccw(SP), sm(s), .0252);
      for (const [a, z, l, w] of [[-.05, .19, .125, .046], [-.06, .335, .105, .038], [-.079, .465, .082, .029]]) leaf(B, sm(1), [[a + .012, z - .012, w], [a - l * .3, z + l * .16, w * .88], [a - l * .66, z + l * .52, w * .52], [a - l * .86, z + l * 1.08, 0]], .026, [[dk, 1, 1.01, -.4, .42]]); }
    // 刃の根元の台と、大きな金のマーク（1枚。とがりごとに、まん中で折る）
    const mc = .008, mz = .124, mh = .152, MP = TUS.map(([x, y]) => [x, y > 0 ? y * 1.2 : y]), MB = scale(MP, mh * 1.15).map(([x, y]) => [x + mc, y + mz]); slab(B, dk, MB, [[0, 0], [0, .027, [0, -.35, -.7]], [.006, .033, [.55, .1, -.5]]], -.2, EDO);
    for (const s of [1, -1]) { around(B, ccw(MB), sm(s), .0278); tulip(B, place([s * .03, -mc, mz], [s, 0, 0], [0, 0, 1]), MP, mh, .001, .012, .031, gd, U, W, -.2); }
    // つば：金の金具。刃の側には、前へ反る小さい牙。峰の側は弓の根元
    sweep(B, gd, [[0, .088, .066, .018, .026], [0, .02, .058, .021, .029], [0, -.05, .056, .021, .029], [0, -.092, .061, .021, .027], [0, -.119, .073, .0195, .024]], 6, { U, W, cs: [.6, .12, -.5] });
    for (const s of [1, -1]) jewel(B, place([s * .025, .094, .064], [s, 0, 0], [0, 0, 1]), .0135, .014, R.gem, gd, 6);
    leaf(B, sm(1), smo([[.108, .066, .019], [.136, .084, .0205], [.153, .12, .0135], [.155, .172, 0]], 2), .0185, [[sp, 1, 1.01, .5, -.45]]);
    // 弓と、銀の牙
    const K = [[-.082, .07, .016, .017], [-.112, .03, .0145, .017], [-.127, -.03, .014, .0165], [-.12, -.095, .0135, .016], [-.092, -.15, .013, .0155], [-.04, -.19, .012, .014]]; bow(B, dk, K);
    for (const [a, z, u, v, l, w] of [[-.108, .036, -.94, .34, .066, .0165], [-.128, -.036, -.99, .02, .07, .0175], [-.11, -.112, -.88, -.46, .062, .016]]) leaf(B, sm(1), [[a, z, w], [a + u * l * .5 + .1 * l, z + v * l * .5, w * .72], [a + u * l, z + v * l + l * .28, 0]], .0125, [[sp, 1, 1.01, -.45, .5]]);
    // 柄：紺の革に銀の帯を交差。金の輪。柄頭は黒鉄の輪
    wrapX(B, R.grip, -.138, .05, .0235, 2, { band: R.band, n: 8, w: .02, t0: .05, t1: .04 });
    const rg = (z, r, w) => turn(B, gd, [[r * .75, z - w], [r, z - w * .5], [r, z + w * .5], [r * .75, z + w]], 8, [-.5, .2, .6].map(t => tone(gd, t))); rg(.036, .033, .011); rg(-.143, .033, .012);
    hoop(B, dk, 0, -.19, .046, .0245, .0155, 9);
    return { parts: B.done(), tipZ: .60, len: .936, edge: -1, pair: true };
  }

  // ===== ボルトファング（稲妻の牙） =====
  // 刃：雷雲の黒を面で割った刃に、稲妻の形に折れた黄色の刃先（外は明るく・内は濃い2色）。面を太い稲妻が走る
  // つばと拳の弓も稲妻の形に角ばらせる。マーク：とがり3本を稲妻に変えて、黄色に光らせる。まん中は紫の石
  function boltFang(R) {
    const B = Bag(), fl = { ...R.blade.flat, sp: 0x8f74de }, vt = R.blade.edge, vl = R.glow, dk = R.spineM, gd = R.frame, { U, W } = EDO, F = fang(.62, .12, .095, .04), sm = edM, tb = .0195;
    // 刃先：根元はなめらかに、そこから3回 稲妻に折れる
    const ES = [[0, 0], [.1, 0], [.19, .006], [.3, .03], [.39, .062], [.352, .004], [.45, .018], [.55, .034], [.637, .057], [.606, .003], [.68, .014], [.775, .028], [.852, .046], [.832, .003], [.9, .006]], E = ES.map(([s, o]) => { const [a, z] = F.at(s, 1); return [a + o, z + o * .25]; }), tip = F.at(1, 1); E.push([tip[0] - .004, tip[1] + .004]);
    const CS = [[0, .026], [.09, .028], [.18, .03], [.27, .03], [.348, .029], [.3482, .029], [.43, .031], [.52, .03], [.6, .028], [.6002, .028], [.665, .03], [.75, .027], [.826, .02], [.8262, .02], [.89, .015], [.955, .009]], C = CS.map(([s, o]) => { const [a, z] = F.at(s, 1); return [a - o, z]; });
    edgeRibbon(B, C, E, tb, .0015, vt, vt, i => i > 14 ? [.2, -.3] : [[.1, .1, .1, .25, .45, -.5, .1, .25, .45, -.5, .1, .25, .45, -.5, .1][i - 1], [-.55, -.55, -.5, -.45, -.4, -.9, -.55, -.45, -.4, -.9, -.55, -.45, -.4, -.9, -.6][i - 1]], .48);
    for (const i of [4, 8, 12]) for (const s of [1, -1]) around(B, ccw([C[i], E[i - 1], E[i], E[i + 1]]), sm(s), .003);
    // 面：稲妻（まん中）の両がわを、大きな三角に割る
    const BT = [[0, .02], [.13, -.12], [.3, .42], [.35, -.12], [.53, .4], [.585, -.05], [.8, .3]].map(([s, f]) => F.at(s, f));
    for (const s of [1, -1]) { const m = sm(s), Y = Tris(), o = [-s, 0, 0], P = (L, d) => L.map(([a, z]) => m(a, z, d)), th = .0225;
      facets(Y, P(C, tb), P([BT[0], BT[1], BT[1], BT[2], BT[2], BT[3], BT[3], BT[4], BT[4], BT[5], BT[5], BT[6], BT[6], BT[6], BT[6]], th).concat([m(...C[15], tb)]), fl, s > 0 ? [.12, .34, .02, .22, .42, .06, .28, -.05, .36, .12, .46, .04, .24, .36] : [-.2, .1, -.4, .2, 0, -.3, .14, -.45, .05, -.3, .18, -.1], o);
      facets(Y, P(BT.concat([C[15]]), th), [0, .15, .3, .45, .6, .75, .87].map(q => m(...F.at(q, -.75), .0195)), fl, s > 0 ? [-.35, -.6, -.2, -.5, -.05, -.65, -.3, -.55, -.15, -.45] : [0, -.3, .14, -.2, .08, -.4, .04, -.25, .18, -.1], o); B.on(fl).add(Y.geo(), undefined, undefined, false);
      vein(B, vt, m, BT, .027, .01, th + .0038, -.45); vein(B, vl, m, BT, .015, .005, th + .0058); for (const [a, b] of [[2, [.44, .62]], [3, [.43, -.42]], [4, [.66, .55]], [5, [.66, -.35]], [1, [.21, -.5]]]) vein(B, vt, m, [BT[a], F.at(...b)], .01, .003, th + .0018, .1); }
    // 峰：黒い鉄。稲妻のようにずれる段が3つ
    { const o = s => F.at(s, -.45), P = [o(-.02), o(.15), o(.3), o(.45), o(.6), o(.75), F.at(.84, -.4), F.at(.92, -.75)], q = (s, h) => { const [a, z] = F.at(s, -1); return [a - h, z]; };
      P.push(q(.84, .004), q(.8, .012), q(.735, .036), q(.725, .012), q(.6, .012), q(.52, .044), q(.505, .014), q(.38, .014), q(.29, .048), q(.275, .014), q(-.02, .014)); slab(B, dk, P, [[0, 0], [0, .02, [.3, -.05, -.6]], [.0055, .0275, [.75, .3, -.5]]], [[1, 0], [-.05], [-.25, .1]], EDO); for (const s of [1, -1]) around(B, ccw(P), sm(s), .0225); }
    // つば：稲妻の形に折れた金の板
    const GP = [[-.03, .044], [.055, .036], [.05, .056], [.105, .05], [.096, .074], [.155, .128], [.082, .1], [.086, .083], [.035, .092], [-.045, .092], [-.05, .08], [-.108, .1], [-.09, .05], [-.05, .056]];
    slab(B, gd, GP, [[0, 0], [0, .024, [.3, -.1, -.7]], [.0055, .0315, [.8, .25, -.55]]], [[1, 0], [-.02, .06], [-.15, .12, .3]], { ...EDO, sharp: 1 }); for (const s of [1, -1]) around(B, ccw(GP), sm(s), .0235);
    // マーク：黒い台に、とがりが稲妻の、黄色に光る板。まん中に紫の石
    const mc = .004, mz = .126, mh = .142, MR = [[.24, -.43], [.41, -.24], [.47, -.05], [.4, .15], [.51, .18], [.46, .58], [.29, .31], [.35, .28], [.18, 0], [.12, .21], [.22, .25]], MP = [[0, -.5], ...MR, [0, .76], [-.12, .42], [-.04, .38], [-.18, 0], ...[[-.35, .28], [-.29, .31], [-.46, .58], [-.51, .18], [-.4, .15], [-.47, -.05], [-.41, -.24], [-.24, -.43]]];
    { const D = ins(ccw(scale(MP, mh)), -.0085, .3).map(([x, y]) => [x + mc, y + mz]); slab(B, fl, D, [[0, 0], [0, .029, [.1, -.35, -.7]], [.004, .034, [.6, .2, -.4]]], -.2, EDO); for (const s of [1, -1]) around(B, D, sm(s), .024); }
    for (const s of [1, -1]) { const m0 = place([s * .032, -mc, mz], [s, 0, 0], [0, 0, 1]), m = (x, y, d) => m0(x, y, d); m.f = m0.f; const S = ccw(scale(MP, mh)), J = insT(S, .0045), X = Tris(), Y = Tris(), n = J.length, c = [0, -.12 * mh]; rings(X, m, [[S, 0], [S, .008, tone(vt, -1)], [J, .0125, [.6, .25, -.75].map(t => tone(vt, t))]], U, W);
      fill(Y, m, J, .0125, [[1, 0], [-.24 * mh, 0, .24 * mh], [tone(vt, .2), tone(vl, .2), tone(vt, -.1), tone(vt, -.55)]]); B.on(vt).add(X.geo(), undefined, undefined, false); B.on(vt).flat(Y.geo());
      jewel(B, place([s * .043, -mc, mz - .115 * mh], [s, 0, 0], [0, 0, 1]), .021, .021, R.gem, gd, 6); }
    // 拳の弓：稲妻の形に折れた黒い板と、黄色い稲妻のとげ
    const BP = [[-.066, .08], [-.105, .078], [-.142, .025], [-.124, .012], [-.156, -.05], [-.137, -.062], [-.144, -.112], [-.105, -.158], [-.03, -.208], [-.03, -.176], [-.09, -.134], [-.112, -.1], [-.108, -.046], [-.122, -.038], [-.097, .02], [-.112, .03], [-.08, .062]];
    for (const [P, a, z] of [[[[.02, .016], [-.02, .03], [-.016, .01], [-.064, .012], [-.022, -.012], [-.026, .0], [.016, -.012]], -.13, .034], [[[.02, .016], [-.022, .022], [-.016, .004], [-.066, -.006], [-.02, -.022], [-.024, -.008], [.018, -.014]], -.145, -.042], [[[.018, .016], [-.022, .01], [-.014, -.006], [-.058, -.03], [-.01, -.032], [-.014, -.018], [.02, -.01]], -.132, -.118]]) slab(B, vt, P.map(([x, y]) => [x + a, y + z]), [[0, 0], [0, .0085, [0, -.4, -.9]], [.003, .012, [.5, .15, -.6]]], .1, { ...EDO, sharp: 1 });
    slab(B, dk, BP, [[0, 0], [0, .0125, [.2, -.15, -.65]], [.005, .018, [.75, .3, -.5]]], [[1, 0], [-.12], [-.2, .05]], { ...EDO, sharp: 1 });
    // 柄：黒紫の革に紫の帯。金の輪。柄頭は六角の輪
    wrapX(B, R.grip, -.138, .05, .0235, 2, { band: R.band, n: 8, w: .02, t0: .08, t1: .04 });
    const rg = (z, r, w) => turn(B, gd, [[r * .75, z - w], [r, z - w * .5], [r, z + w * .5], [r * .75, z + w]], 6, [-.5, .2, .6].map(t => tone(gd, t))); rg(-.143, .034, .012);
    hoop(B, dk, 0, -.192, .05, .0255, .016, 6, 0);
    return { parts: B.done(), tipZ: .60, len: .936, edge: -1, pair: true };
  }

  // ===== ゲイルファング（重なる羽の刃） =====
  // 刃：白い羽を6枚、根元から先へ かわらのように重ねる（1枚ずつ、軸の両がわで明るさを変え、先は緑に光る）。峰は緑の金具
  // つば：刃の側に、ふきぬける風の輪が1つ。峰の側から、羽の形の弓が拳を守る。マーク：花びら3枚を羽に割って、緑の石をはめる
  function galeFang(R) {
    const B = Bag(), pl = R.blade.flat, gl = R.blade.edge, mn = R.mint, sv = R.frame, { U, W } = EDO, F = fang(.64, .14, .1, .045), sm = edM;
    // 羽：根元の点 p から先の点 q へ。w 幅・bend ふくらみ。根元は低く、先へいくほど浮く（up）ので、手前の羽が次の羽の上に重なる。ふちは表と裏をつなぐ
    const feather = (p, q, w, bend, th, d, up, t) => { const L = [0, .16, .4, .66, .86, 1], g = [.45, .85, 1, .84, .5, 0], dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz, K = L.map((u, i) => [p[0] + dx * u + bend * sin(PI * u) * dz, p[1] + dz * u - bend * sin(PI * u) * dx, w * g[i] * (i > 2 ? .8 : 1), w * g[i]]);
      const at = s => { const f = sm(s), m = (a, z, e) => f(a, z, d + up * clamp(((a - p[0]) * dx + (z - p[1]) * dz) / l2, 0, 1) + e); m.f = f.f; return m; }, hi = [[gl, 1, 1.01, .05 + t, -.25 + t], [pl, .98, .965, .3, -.3]], lo = [[gl, 1, 1.01, -.25 + t, .05 + t], [pl, .98, .965, -.3, .3]];
      for (const s of [1, -1]) { const m = at(s); leaf(B, m, K, th, s > 0 ? hi : lo, { back: false }); vein(B, mn, m, K.slice(0, 5).map(k => [k[0], k[1]]), .006, .002, th + .0014, -.45); }
      const X = Tris(), e = (i, sd) => { const a = K[max(0, i - 1)], b = K[min(5, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]), k = (sd > 0 ? K[i][2] : K[i][3]) * sd / l; return [K[i][0] - (b[1] - a[1]) * k, K[i][1] + (b[0] - a[0]) * k]; }; for (const sd of [1, -1]) for (let i = 1; i < 6; i++) { const u = e(i - 1, sd), v = e(i, sd), A = at(1), D = at(-1); Q(X, A(...u, 0), A(...v, 0), D(...v, 0), D(...u, 0), tone(gl, sd > 0 ? .1 : -.4), [0, -(u[0] + v[0] - K[i][0] - K[i - 1][0]), u[1] + v[1] - K[i][1] - K[i - 1][1]]); } B.on(gl).add(X.geo()); };
    // 芯：峰にそう緑の金具（羽の付け根をはさむ）
    { const o = (s, f) => F.at(s, f), P = [o(-.03, .55), o(.12, .3), o(.3, .1), o(.5, 0), o(.7, -.05), o(.86, -.1), o(.955, -.3), o(.86, -1.1), o(.7, -1.15), o(.66, -1.6), o(.5, -1.15), o(.45, -1.7), o(.3, -1.15), o(.25, -1.75), o(.1, -1.15), o(-.03, -1.2)]; slab(B, R.dark, P, [[0, 0], [0, .0125, [.25, -.2, -.7]], [.005, .018, [.85, .3, -.5]]], [[1, 0], [-.045], [-.05, .12]], { ...EDO, sharp: 1 }); }
    // 羽6枚：先の1枚がいちばん下、根元の1枚がいちばん上
    const FT = [[.5, -.25, 1, 0, .047, .1], [.4, -.1, .86, 1.12, .043, .1], [.3, 0, .7, 1.25, .042, .09], [.2, .05, .54, 1.3, .04, .08], [.1, .1, .39, 1.3, .038, .07], [0, .12, .25, 1.28, .036, .06]];
    FT.forEach(([s0, f0, s1, f1, w, bd], i) => feather(F.at(s0, f0), F.at(s1, f1), w, bd, i ? .004 : .007, i ? .011 : .009, i ? .0165 : -.006, [.15, 0, .15, 0, .15, 0][i]));
    // 風の輪：刃の側のつばから、前へ巻きこむ渦（1つだけ）
    { const K = [], n = 13, cx = .118, cz = .098; for (let i = 0; i <= n; i++) { const t = i / n, g = -PI * .95 + t * PI * 2.15, r = .062 * (1 - .66 * t); K.push([0, -(cx + cos(g) * r), cz + sin(g) * r, .0155 * (1 - .75 * t) * (t > .99 ? 0 : 1), .016 * (1 - .5 * t)]); } sweep(B, mn, K, 6, { U, W, cs: [.85, .25, -.5] }); }
    // つば：銀の金具
    slab(B, sv, [[-.095, .056], [-.05, .045], [.045, .045], [.075, .06], [.07, .085], [.03, .092], [-.05, .092], [-.09, .096]], [[0, 0], [0, .025, [.1, -.25, -.75]], [.006, .032, [.85, .2, -.55]]], [[1, 0], [-.02], [-.15, .15]], EDO);
    // マーク：羽に割った花びら3枚と、緑の石
    const mc = .002, mz = .088; { const D = scale(TUS, .132).map(([x, y]) => [x + mc, y * 1.2 + mz + .024]); slab(B, R.dark, D, [[0, 0], [0, .031, [.1, -.3, -.7]], [.005, .036, [.6, .2, -.4]]], -.1, EDO); for (const s of [1, -1]) around(B, ccw(D), sm(s), .028); }
    for (const s of [1, -1]) { const m0 = place([s * .035, -mc, mz], [s, 0, 0], [0, 0, 1]), m = (x, y, d) => m0(x, y, d); m.f = m0.f;
      for (const [x, k, d] of [[-1, 1, .002], [1, 1, .002], [0, 0, .006]]) { const K = k ? [[x * .01, -.03, .014], [x * .034, .004, .021], [x * .046, .042, .015], [x * .05, .078, 0]] : [[0, -.032, .015], [0, .015, .0225], [0, .06, .0155], [0, .106, 0]]; leaf(B, m, smo(K, 2), .013, [[R.leaf, 1, 1.01, .3, -.25], [pl, .66, .9, .3, -.3]], { back: false, d }); for (const e of k ? [x] : [1, -1]) vein(B, R.leaf, m, [[(k ? x * .04 : 0) + e * .006, k ? .034 : .03], [(k ? x * .043 : 0) + e * .0165, k ? .046 : .048]], .004, .002, d + .0125); }
      jewel(B, place([s * .049, -mc, mz - .018], [s, 0, 0], [0, 0, 1]), .0205, .02, R.gem, sv, 8); }
    // 拳の弓：銀の太い弓に、外へ流れる羽が3枚
    const K = [[-.082, .072, .015, .016], [-.112, .03, .0135, .016], [-.127, -.03, .013, .0155], [-.12, -.095, .0125, .015], [-.092, -.15, .012, .0145], [-.04, -.19, .011, .013]];
    for (const [a, z, u, v, l, w] of [[-.1, .05, -.62, .78, .115, .019], [-.12, -.01, -.8, .6, .105, .019], [-.115, -.085, -.92, .4, .09, .017]]) leaf(B, sm(1), [[a, z, w * .6], [a + u * l * .35 - .004, z + v * l * .35, w], [a + u * l * .72, z + v * l * .78, w * .7], [a + u * l * .85, z + v * l * 1.12, 0]], .0105, [[gl, 1, 1.01, -.4, .1], [pl, .62, .88, -.35, .2]]);
    bow(B, sv, K, { cs: [.7, .05, -.6] });
    // 柄：深い緑の革。銀の輪。柄頭は風の輪に緑の石
    wrapA(B, R.grip, -.138, .046, .0235, 5, { sl: .8, u: .005, hi: .4, n: 8 });
    const rg = (z, r, w) => turn(B, sv, [[r * .75, z - w], [r, z - w * .5], [r, z + w * .5], [r * .75, z + w]], 8, [-.6, .15, .6].map(t => tone(sv, t))); rg(-.143, .033, .012);
    hoop(B, sv, 0, -.19, .046, .024, .0155, 9);
    return { parts: B.done(), tipZ: .61, len: .956, edge: -1, pair: true };
  }

  // ----- 銃の道具（z が銃口・y が上。横から見た形を (y, z) で書く） -----
  const GUO = { U: [0, 1, 0], W: [0, 0, -1] }, midM = (() => { const m = (y, z, d) => [d, y, z]; m.f = [1, 0, 0]; return m; })();
  // にぎり：うしろへ傾いた角ばった形。横に光る弾倉の窓（1段へこませた黒いわくの中に、光の目盛り n 個）。上と下の金具
  function gunGrip(B, R, o = {}) {
    const f = t => [mix(.045, -.162, t), mix(.036, -.026, t)], b = t => [mix(.05, -.14, t), mix(-.06, -.1, t)], q = (t, k) => { const u = f(t), v = b(t); return [mix(u[0], v[0], k), mix(u[1], v[1], k)]; }, { U, W } = GUO;
    slab(B, R.grip, [q(0, 0), q(.5, -.03), q(.97, 0), [-.178, -.045], [-.18, -.082], q(1.02, 1), q(.5, 1.04), q(0, 1)], [[0, 0], [0, .029, [.3, -.05, -.5]], [.01, .038, [.5, .2, -.35]]], [[0, 1], [-.055], [.12, -.1]], GUO);
    const w0 = [q(.2, .2), q(.76, .2), q(.76, .8), q(.2, .8)], dk = R.dark; slab(B, R.trim, w0, [[0, .03], [0, .042, [.2, -.2, -.7]], [.005, .046, [.8, .2, -.5]], [.009, .046, .2], [.0115, .0405, [-.8, -.4, .2]]], null, GUO); panel(B, dk, ins(ccw(w0), .011), .0408, -.3, GUO);
    const n = o.n || 4; for (let i = 0; i < n; i++) { const t0 = .245 + i * .47 / n, t1 = t0 + .47 / n - .022; slab(B, R.glow, [q(t0, .29), q(t1, .29), q(t1, .71), q(t0, .71)], [[0, .04], [0, .0425, -.5], [.004, .0455, [.5, .1, -.5]]], [[0, 1], [-.062], [.45, .1]], { ...GUO, line: false }); }
    for (const [t0, t1, k] of [[.05, .135, 1.1], [.83, .91, 1.1]]) slab(B, R.trim, [q(t0, -.08), q(t1, -.08), q(t1, k), q(t0, k)], [[0, 0], [0, .037, [.3, -.1, -.7]], [.005, .044, [.75, .25, -.5]]], [[0, 1], [-.055], [.3, 0]], GUO);
  }
  // 引き金と、守りの輪
  function gunTrigger(B, R, K) { sweep(B, R.trim, (K || [[.045, .108], [-.022, .108], [-.055, .098], [-.072, .066], [-.07, .02], [-.066, -.02]]).map(([y, z]) => [0, y, z, .0095, .015]), 6, { ...GUO, a0: 0 }); leaf(B, midM, [[.04, .062, .011], [.006, .058, .011], [-.02, .046, .008], [-.034, .034, 0]], .009, [[R.dark, 1, 1.01, .4, -.1]]); }
  // うしろの照門：上に立つペンペンマーク（うしろ＝試合のカメラと、前から見える）
  const sightM = (y, z, d) => [1, -1].map(s => [place([0, y, z + s * d], [0, 0, s], [0, 1, 0]), [-s, 0, 0]]);

  // ===== ブルーブラスター（王冠の照門の光線銃） =====
  // 胴：金の面取りのわくに、1段へこんだ紺の面。前に紺の装甲板と、光る排気口が3本。上に光るエネルギーの筒と金の留め具
  // 筒：光る芯のまわりに金のコイルが3つ。銃口は面で割った金のラッパ。照門は金の1枚のペンペンマークに青い石
  function blueGun(R) {
    const B = Bag(), gd = R.frame, nv = R.panel, st = R.barrel, gl = R.glow, dk = R.dark, by = .115, { U, W } = GUO, sm = s => sideM(s);
    const BD = [[.035, -.095], [.058, -.152], [.1, -.178], [.16, -.174], [.198, -.135], [.206, -.02], [.202, .1], [.184, .17], [.152, .212], [.078, .222], [.04, .19], [.03, .1], [.03, -.05]];
    const T0 = slab(B, gd, BD, [[0, 0], [0, .044, [.4, -.1, -.75]], [.011, .057, [.8, .25, -.55]], [.025, .057, [.25, .2, .15]], [.031, .047, [-.8, -.4, .35]]], null, GUO); panel(B, nv, T0, .0472, [[.5, .87], [-.04, .1], [-.3, .1, -.15]], GUO);
    // 前の装甲板と、光る排気口
    const AP = [[.07, -.012], [.112, -.03], [.166, -.02], [.168, .09], [.146, .15], [.082, .168], [.064, .12]]; slab(B, nv, AP, [[0, .045], [0, .056, [.1, -.3, -.8]], [.007, .063, [.75, .35, -.4]]], [[.5, .87], [.09, .13, .15, .165], [.05, .5, .05, .5, .05]], GUO); for (const s of [1, -1]) around(B, ccw(AP), sm(s), .053);
    for (const z of [.018, .056, .094]) { const V = [[.088, z - .012], [.144, z + .008], [.144, z + .026], [.088, z + .006]]; slab(B, dk, V, [[0, .06], [0, .065, -.5], [.003, .0665, [.4, 0, -.6]]], -.4, { ...GUO, line: false }); panel(B, gl, ins(ccw(V), .0045), .0685, [[1, 0], [.115], [-.2, .35]], GUO); }
    for (const s of [1, -1]) { jewel(B, place([s * .048, .114, -.088], [s, 0, 0], [0, 1, 0]), .031, .03, R.gem, gd, 8); rivet(B.on(gd), place([s * .046, .066, -.042], [s, 0, 0]), .009, tone(gd, .3), 6); }
    // うしろの下のヒレ
    leaf(B, midM, smo([[.1, -.135, .03, .034], [.05, -.165, .036, .03], [.0, -.198, .021, .019], [-.042, -.238, 0, 0]], 2), .034, [[gd, 1, 1.01, -.5, .4], [nv, .58, .8, -.35, .35]]);
    gunGrip(B, R); gunTrigger(B, R);
    // 上：台とエネルギーの筒
    slab(B, dk, [[.19, -.05], [.216, -.03], [.216, .16], [.19, .178]], [[0, 0], [0, .024, [.3, -.1, -.6]], [.006, .03, [.6, .2, -.4]]], .05, GUO);
    pipe(B, gl, .226, [[.024, -.03], [.029, -.012, -.25], [.029, .058, .1], [.029, .128, .1], [.024, .146, .1]], 8, { amp: .45 });
    for (const [z, w, r] of [[-.024, .016, .037], [.058, .008, .034], [.14, .016, .037]]) pipe(B, gd, .226, [[r * .8, z - w], [r, z - w * .6, -.5], [r, z + w * .6, .15], [r * .8, z + w, .5]], 8, { c0: -.4, c1: .3 });
    // 筒
    pipe(B, st, by, [[.05, .2], [.054, .228, -.2], [.05, .262, .1]], 10, { c1: 0 }); pipe(B, gd, by, [[.045, .258], [.06, .264, -.5], [.06, .284, .15], [.045, .29, .4]], 10);
    pipe(B, gl, by, [[.038, .28], [.038, .392, .1]], 10, { amp: .5 }); for (const z of [.311, .336, .361]) pipe(B, gd, by, [[.039, z - .008], [.054, z - .0045, -.45], [.054, z + .0045, .15], [.039, z + .008, .4]], 10);
    pipe(B, gd, by, [[.045, .382], [.06, .388, -.5], [.06, .406, .15], [.045, .412, .4]], 10); pipe(B, st, by, [[.046, .405], [.044, .44, .05]], 10);
    pipe(B, gd, by, [[.045, .432], [.066, .456, -.1], [.07, .474, .25], [.062, .486, .6], [.05, .486, .3], [.043, .462, -.7]], 10); pipe(B, gl, by, [[.043, .464], [.022, .478, .1], [0, .482, .6]], 10, { amp: .25, line: false });
    // 照門：金の1枚のマークに青い石
    slab(B, gd, [[.19, -.146], [.214, -.142], [.214, -.096], [.19, -.088]], [[0, 0], [0, .026, [.3, -.1, -.6]], [.006, .032, [.7, .2, -.4]]], .1, GUO);
    for (const [m, w] of sightM(.246, -.119, 0)) { mark(B, m, .112, gd, { P: TUS, d: .017, U, W: w, line: false }); jewel(B, (() => { const j = (x, y, d) => m(x, y - .012, d + .015); j.f = m.f; return j; })(), .0165, .017, R.gem, null, 6); }
    return { parts: B.done(), tipZ: .5, tipY: by, len: .72, gun: true };
  }

  // ===== フラッシュブラスター（太陽の光線銃） =====
  // 胴：うしろは大きな太陽の円盤（金のふち・光る光線の面・花びらを割った金のマークに黄色い石）、前は真珠色のくさび形で、円盤から光線が3本のびる
  // うしろのふちから光線のとげ。筒のまわりに、光線を面で割った太陽の輪。銃口は八つの星形。上は、金のツメがつかむ光の結晶
  const ringM = (cy, z0, a, k = 0, y0 = 0) => { const c = cos(a), s = sin(a), m = (x, y, d) => [c * y + s * x, cy + s * y - c * x, z0 + d + (y - y0) * k]; m.f = [0, 0, 1]; return m; };   // 筒のまわりに放射に置く（y が外）
  function sunGun(R) {
    const B = Bag(), gd = R.frame, pe = R.panel, gl = R.glow, gw = R.ray, dk = R.dark, by = .115, { U, W } = GUO, sm = s => sideM(s), cy = .112, cz = -.09;
    // 前の胴（真珠色）
    const P0 = [[.042, -.06], [.19, -.07], [.204, .0], [.196, .07], [.168, .15], [.158, .214], [.076, .214], [.066, .16], [.038, .1], [.034, .02]];
    slab(B, pe, P0, [[0, 0], [0, .038, [.1, -.35, -.85]], [.013, .052, [.9, .1, -.6]]], [[.45, .89], [.07, .1, .125, .137], [-.12, .5, -.12, .5, -.12]], GUO);
    for (const s of [1, -1]) for (const [a, l, w] of [[.3, .235, .017], [-.02, .272, .021], [-.36, .205, .016]]) { const c = cos(a), n = sin(a), f = t => [cy + n * t, cz + c * t], m = sm(s); leaf(B, m, [[...f(.07), w * .7], [...f(.12), w], [...f(l * .72), w * .62], [...f(l), 0]], .011, s > 0 ? [[gd, 1, 1.01, -.45, .5], [gl, .5, .85, 0, .45]] : [[gd, 1, 1.01, .5, -.45], [gl, .5, .85, .45, 0]], { back: false, d: .0555 }); }
    // うしろの光線のとげ
    for (const [a, l, w] of [[132, .17, .019], [157, .14, .016], [181, .137, .018], [205, .142, .016], [229, .172, .019]]) { const c = cos(a / 180 * PI), n = sin(a / 180 * PI), f = t => [cy + n * t, cz + c * t]; leaf(B, midM, [[...f(.07), w], [...f(.092), w * 1.05], [...f(mix(.092, l, .5)), w * .62], [...f(l), 0]], .022, [[gd, 1, 1.01, .45, -.5], [gl, .55, .85, .4, 0]]); }
    // 太陽の円盤
    const D = ngonP(12, .09, .5, cy, cz), T0 = slab(B, gd, D, [[0, 0], [0, .05, [.4, -.1, -.75]], [.008, .062, [.8, .25, -.55]], [.017, .062, [.25, .15, 0]], [.022, .053, [-.8, -.4, .3]]], null, GUO), N = 24;
    for (const s of [1, -1]) { const X = Tris(), Y = Tris(), m = sm(s), e = i => { const a = i / N * PI * 2; return [cy + cos(a) * .069, cz + sin(a) * .069]; }; panel(B, gd, T0, .0532, -.5, { ...GUO, s: [s] }); for (let i = 0; i < N; i++) T3(i % 2 ? X : Y, m(cy, cz, .062), m(...e(i - .5), .0545), m(...e(i + .5), .0545), i % 2 ? tone(gw, -.25) : tone(gl, -.55), m.f); B.on(gw).flat(X.geo()); B.on(gl).flat(Y.geo());
      const M = place([s * .058, cy + .003, cz], [s, 0, 0], [0, 1, 0]); tulip(B, M, TUS, .104, 0, .012, .019, gd, U, W); jewel(B, place([s * .073, cy - .013, cz], [s, 0, 0], [0, 1, 0]), .0185, .018, R.gem, gd, 8); }
    gunGrip(B, R, { n: 3 }); gunTrigger(B, R, [[.045, .125], [-.012, .135], [-.05, .112], [-.078, .06], [-.074, .02], [-.064, -.02]]);
    // 上：光の結晶と、金のツメ
    slab(B, gd, [[.18, -.03], [.21, -.018], [.206, .1], [.17, .135]], [[0, 0], [0, .02, [.3, -.1, -.6]], [.006, .026, [.6, .2, -.4]]], .05, GUO);
    pipe(B, gl, .228, [[0, -.066], [.03, -.012, -.1], [.032, .06, .15], [0, .158, .35]], 6, { amp: .75 });
    for (const [z, r] of [[.0, .036], [.066, .037]]) pipe(B, gd, .228, [[r * .8, z - .013], [r, z - .008, -.5], [r, z + .008, .15], [r * .8, z + .013, .5]], 6);
    // 筒
    pipe(B, gd, by, [[.05, .2], [.06, .214, -.4], [.06, .238, .15], [.046, .252, .5]], 12); pipe(B, pe, by, [[.044, .248], [.04, .31, 0]], 12); pipe(B, gl, by, [[.04, .305], [.04, .37, .1]], 12, { amp: .4 }); pipe(B, pe, by, [[.04, .365], [.044, .43, 0]], 12);
    for (const z of [.306, .366]) pipe(B, gd, by, [[.04, z - .01], [.052, z - .006, -.45], [.052, z + .006, .15], [.04, z + .01, .4]], 12);
    // 太陽の輪
    const hz = .336; pipe(B, gd, by, [[.07, hz - .012], [.088, hz - .009, -.35], [.088, hz + .009, .15], [.07, hz + .012, .5], [.064, hz, -.6], [.07, hz - .012, -.7]], 16, { a0: PI / 16 });
    for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * PI * 2; sweep(B, gd, [[cos(a) * .035, by + sin(a) * .035, hz, .008], [cos(a) * .072, by + sin(a) * .072, hz, .008]], 4, { ref: [0, 0, 1], ...GUO }); }
    for (let i = 0; i < 8; i++) { const l = i % 2 ? .13 : .164, w = i % 2 ? .018 : .021, m = ringM(by, hz, i / 8 * PI * 2 + PI / 2, .3, .085), u = cos(i / 8 * PI * 2 + .9) > 0; leaf(B, m, [[0, .08, w], [0, .092, w], [0, mix(.092, l, .5), w * .58], [0, l, 0]], .017, [[gd, 1, 1.01, u ? .5 : -.1, u ? 0 : -.55], [gl, .56, .88, .5, .05]]); }
    // 銃口：八つの星
    const st = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * PI * 2 + PI / 2, r = i % 2 ? .05 : .086; return [cos(a) * r, sin(a) * r]; }), ci = k => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * PI * 2 + PI / 2; return [cos(a) * k, sin(a) * k]; }), X = Tris(), fx = (x, y, d) => [x, by + y, .446 + d], bx = (x, y, d) => [-x, by + y, .446 - d];
    const cs = tn(gd, [.65, .1, -.55]), fc = q => i => { const a = (i + .5) / 16 * PI * 2 + PI / 2, up = sin(a) * .7 - cos(a) * .5 * q + (i % 2 ? -.35 : .35) * (cos(a) * q > 0 ? -1 : 1) * 0; return tone(gd, clamp(up * .7 + (i % 2 ? .22 : -.18), -.75, .8)); };
    rings(X, fx, [[st, 0], [st, .008, cs], [ci(.043), .036, fc(1)], [ci(.034), .036, tone(gd, .7)], [ci(.032), .008, tone(gd, -.8)]], [0, 1, 0], [-1, 0, 0]); rings(X, bx, [[st, 0], [st, .006, cs], [ci(.04), .016, fc(-1)]], [0, 1, 0], [1, 0, 0]); B.on(gd).add(X.geo()); fx.f = [0, 0, 1]; around(B, st, fx, .004);
    pipe(B, gl, by, [[.034, .458], [.02, .47, -.5], [0, .474, .1]], 12, { amp: .2, line: false });
    // 照門：花びらを割った金のマークに黄色い石
    slab(B, gd, [[.18, -.146], [.214, -.142], [.214, -.096], [.18, -.088]], [[0, 0], [0, .026, [.3, -.1, -.6]], [.006, .032, [.7, .2, -.4]]], .1, GUO);
    for (const [m, w] of sightM(.246, -.119, 0)) { tulip(B, m, TUS, .118, .002, .012, .019, gd, U, w); jewel(B, (() => { const j = (x, y, d) => m(x, y - .014, d + .016); j.f = m.f; return j; })(), .0165, .017, R.gem, null, 6); }
    return { parts: B.done(), tipZ: .5, tipY: by, len: .72, gun: true };
  }

  // ===== サイクロンブラスター（竜巻の銃） =====
  // 胴：しずくの形の白いから。横の丸いくぼみに、台風の渦（光る羽根3枚）と、銀のふちに緑の石をはめたマーク。うしろと上に、流れる羽
  // 筒：ねじれた羽根6枚の羽根車が、銀の輪の中にある。銃口は、先へいくほど広がる竜巻（ずらして重ねた輪と、すき間の光）
  function windGun(R) {
    const B = Bag(), sv = R.frame, wh = R.panel, mn = R.mint, gl = R.glow, dp = R.deep, by = .115, { U, W } = GUO, sm = s => sideM(s), cy = .118, cz = -.062;
    const P0 = [[.034, -.035], [.048, -.1], [.082, -.15], [.13, -.17], [.176, -.152], [.204, -.1], [.21, -.03], [.202, .05], [.182, .12], [.158, .17], [.152, .206], [.08, .206], [.07, .16], [.046, .1], [.032, .035]];
    slab(B, wh, P0, [[0, 0], [0, .04, [.1, -.45, -1]], [.012, .053, [.9, -.1, -.75]]], [[.45, .89], [.098, .118, .135, .142], [-.15, .5, -.15, .5, -.15]], GUO);
    // 丸いくぼみと、台風の渦
    { const Q2 = cut(cut(ins(ccw(P0), .0135), -1, -.08, -.083), 0, 1, -.02); panel(B, mn, Q2, .0552, [[.5, .87], [.06, .075, .125], [-.12, .4, -.12, -.3]], GUO); vein(B, dp, sm(1), [[.0827, .004], [.0716, .148]], .006, .004, .0575, .1); vein(B, dp, sm(-1), [[.0827, .004], [.0716, .148]], .006, .004, .0575, .1); }   // 下の半分は緑
    const D = ngonP(14, .08, .5, cy, cz); slab(B, sv, D, [[0, .04], [0, .056, -.7], [.006, .062, [.7, .1, -.55]], [.013, .062, .15], [.0165, .0545, [-.8, -.4, .2]]], null, GUO); panel(B, dp, ins(ccw(D), .0162), .0574, [[.5, .87], [-.02, .03], [-.1, .16, -.1]], GUO); for (const s of [1, -1]) around(B, ccw(D), sm(s), .053);
    for (const s of [1, -1]) { const m = sm(s); for (let j = 0; j < 3; j++) { const K = []; for (let i = 0; i <= 6; i++) { const t = i / 6, a = j / 3 * PI * 2 + t * 2.1, r = .036 + .02 * t ** .8; K.push([cy + cos(a) * r, cz + sin(a) * r, .0095 * sin(PI * (.25 + .75 * t)) ** .8 * (i > 5 ? 0 : 1)]); } leaf(B, m, K, .006, [[gl, 1, 1.01, .5, -.1]], { back: false, d: .0594 }); }
      mark(B, place([s * .058, cy + .002, cz], [s, 0, 0], [0, 1, 0]), .062, sv, { P: TUS, d: .013, face: R.gem, cut: 1, U, W });
      // 前へ流れる風のすじ
      for (const [L, w] of [[[[.158, .012], [.168, .05], [.163, .1], [.148, .145]], .009], [[[.125, .022], [.132, .07], [.128, .12], [.118, .182]], .011], [[[.1, .03], [.1, .065], [.104, .1], [.108, .135]], .008]]) { const S2 = smo(L, 3); vein(B, sv, m, S2.map(([a, b]) => [a - .0028, b]), w, .002, .0552, -.75); vein(B, mn, m, S2, w, .002, .0572, .1); } }
    // うしろへ流れる羽と、上の羽
    const fe = (y, z, a, l, w, t = 0) => { const c = cos(a / 180 * PI), n = sin(a / 180 * PI), f = (u, v) => [y + n * l * u + c * v * l, z + c * l * u - n * v * l]; leaf(B, midM, [[...f(0, 0), w * .7], [...f(.35, .05), w], [...f(.72, .04), w * .7], [...f(1, -.03), 0]], .02, [[mn, 1, 1.01, .35 + t, -.5], [wh, .6, .88, .5, -.35]]); };
    fe(.155, -.12, 158, .125, .024); fe(.125, -.13, 180, .096, .021); fe(.092, -.115, 203, .118, .021);
    fe(.15, .17, 148, .175, .024); fe(.165, .105, 150, .17, .027); fe(.172, .035, 150, .15, .026);
    gunGrip(B, R, { n: 4 }); gunTrigger(B, R, [[.045, .11], [.0, .125], [-.045, .118], [-.074, .08], [-.078, .03], [-.066, -.02]]);
    // 筒の根元
    pipe(B, sv, by, [[.05, .194], [.058, .204, -.4], [.058, .222, .15], [.046, .238, .5]], 12); pipe(B, wh, by, [[.047, .232], [.038, .3, 0]], 12); pipe(B, mn, by, [[.04, .27], [.05, .276, -.5], [.048, .29, .1], [.038, .296, .4]], 12);
    // 羽根車
    const hz = .335; pipe(B, sv, by, [[.03, .3], [.046, .312, -.3], [.046, .356, .1], [.03, .37, .5]], 12);
    pipe(B, sv, by, [[.106, hz - .02], [.12, hz - .014, -.35], [.12, hz + .014, .15], [.106, hz + .02, .5], [.1, hz, -.7], [.106, hz - .02, -.8]], 18, { a0: 0 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .2, c = cos(a), n = sin(a), m = (x, y, d) => { const t = .5 + (y - .04) * 7, u = x * cos(t) - d * sin(t); return [c * y + n * u, by + n * y - c * u, hz + x * sin(t) + d * cos(t)]; }; m.f = [0, 0, 1]; const up = n > -.2; leaf(B, m, [[0, .038, .013], [0, .06, .021], [0, .084, .027], [0, .103, .022]], .009, [[mn, 1, 1.5, up ? .5 : 0, up ? -.2 : -.6], [gl, .4, 1.4, .3, -.1]]); }
    // 竜巻の銃口：広がる輪をずらして重ねる。すき間は光
    pipe(B, gl, by, [[.034, .36], [.056, .474, .1]], 10, { amp: .45 });
    [[.372, .044], [.4, .053], [.43, .063], [.462, .075]].forEach(([z, r], i) => pipe(B, i % 2 ? sv : wh, by, [[r * .74, z - .008], [r * .97, z + .0005, -.45], [r, z + .009, .2], [r * .8, z + .0145, .6]].concat(i > 2 ? [[r * .7, z + .0145, .3], [r * .5, z - .02, -.7]] : []), 10, { a0: i * .16 }));
    pipe(B, gl, by, [[.045, .452], [.02, .458, -.3], [0, .462, .3]], 10, { amp: .25, line: false });
    // 照門
    slab(B, sv, [[.19, -.146], [.214, -.142], [.214, -.096], [.19, -.088]], [[0, 0], [0, .026, [.3, -.1, -.6]], [.006, .032, [.7, .2, -.4]]], .1, GUO);
    for (const [m, w] of sightM(.246, -.119, 0)) mark(B, m, .116, sv, { P: TUS, d: .018, face: R.gem, cut: 1, U, W: w });
    return { parts: B.done(), tipZ: .5, tipY: by, len: .72, gun: true };
  }

  // 溝を彫った筒（軸は z）：k 本の溝。r 外の半径・ri 溝の底
  function flute(B, mt, cy, z0, z1, r, ri, k, r1 = r) {
    const X = Tris(), P = [], { U, W } = GUO, cs = tn(mt, [.65, .1, -.55]), dk = tn(mt, [.05, -.35, -.8]);
    for (let i = 0; i < k; i++) { const a = (i + .5) / k * PI * 2, h = PI / k; for (const [q, e] of [[-.62, 1], [.62, 1], [.8, 0], [1.2, 0]]) P.push([a + q * h, e]); }
    const p = (i, z, R) => { const [a, e] = P[i % P.length], q = e ? R : R - (r - ri); return [cos(a) * q, cy + sin(a) * q, z]; };
    for (let i = 0; i < P.length; i++) { const a = p(i, z0, r), b = p(i + 1, z0, r), c = p(i + 1, z1, r1), d = p(i, z1, r1), n = nrm(crs(sub(c, a), sub(d, b))); X.quad(a, b, c, d, i % 4 === 0 ? shade([n[0] + .15, n[1], n[2]], U, W, cs) : i % 4 === 2 ? dk[1] : shade(n, U, W, dk)); }
    B.on(mt).add(X.geo());
  }
  // レンズ：面を割ったガラス。外は濃く、中は光る。m 置き方・r 半径
  function lensG(B, m, r, gl, gem, n = 12) {
    const X = Tris(), Y = Tris(), p = (k, i, d) => { const a = (i + .5) / n * PI * 2; return m(cos(a) * r * k, sin(a) * r * k, d); };
    for (let i = 0; i < n; i++) { const a = (i + 1) / n * PI * 2, t = cos(a - PI * .7); X.quad(p(1, i, 0), p(1, i + 1, 0), p(.72, i + 1, r * .14), p(.72, i, r * .14), tone(gem, t > .4 ? .3 : t > -.4 ? -.1 : -.5)); Y.quad(p(.72, i, r * .14), p(.72, i + 1, r * .14), p(.36, i + 1, r * .22), p(.36, i, r * .22), tone(gl, t > .3 ? .35 : t > -.5 ? 0 : -.55)); Y.tri(m(0, 0, r * .24), p(.36, i, r * .22), p(.36, i + 1, r * .22), tone(gl, .65)); }
    B.on(gem).flat(X.geo()); B.on(gl).flat(Y.geo());
  }
  const upM = (x0, z0) => (x, y, z) => [x0 + x, z, z0 - y];   // pipe を縦（y が軸）に置く

  // ===== ブルースナイパー（光るスコープの長い銃） =====
  // 機関部：金のわくに紺の面を1段へこませ、前に装甲板と青い石、横に光る弾の口。台じり：紺に金の1枚のペンペンマーク、うしろは金の板
  // 筒：6本の溝を彫った銀の筒に金の輪。先は、光る穴が2つずつある角ばった金の制退器。スコープ：前が大きく開いた紺の筒、面を割った光るレンズ
  function crownRifle(R) {
    const B = Bag(), KB = Bag(), KC = Bag(), gd = R.frame, nv = R.panel, st = R.barrel, gl = R.glow, dk = R.dark, sc = R.scope, by = .03, sy = .16, { U, W } = GUO, sm = s => sideM(s);
    // 機関部
    const P0 = [[-.038, -.1], [.058, -.108], [.086, -.084], [.086, .11], [.098, .14], [.098, .256], [.074, .288], [-.022, .288], [-.048, .262], [-.048, .13], [-.038, .1]];
    const T0 = slab(B, gd, P0, [[0, 0], [0, .041, [.4, -.1, -.75]], [.009, .053, [.8, .25, -.55]], [.018, .053, [.25, .2, .15]], [.023, .045, [-.8, -.4, .35]]], null, GUO); panel(B, nv, T0, .0452, [[.5, .87], [-.02, .05], [-.35, .05, -.2]], GUO);
    const AP = [[-.022, .128], [.07, .148], [.076, .238], [.056, .262], [-.01, .262], [-.026, .246]]; slab(B, nv, AP, [[0, .043], [0, .053, [.1, -.3, -.8]], [.007, .06, [.75, .35, -.4]]], [[.5, .87], [.16, .185, .2, .212], [.05, .5, .05, .5, .05]], GUO); for (const s of [1, -1]) { around(B, ccw(AP), sm(s), .05); jewel(B, place([s * .058, .024, .204], [s, 0, 0], [0, 1, 0]), .026, .026, R.gem, gd, 8); }
    // 弾の口（光る。左は弾をこめる所）
    { const V = [[.01, -.02], [.05, -.008], [.05, .104], [.01, .092]]; slab(B, gd, V, [[0, .042], [0, .05, [.3, -.2, -.7]], [.005, .053, [.7, .2, -.5]], [.008, .053, .2], [.0105, .0465, [-.8, -.4, .2]]], null, { ...GUO, line: false }); panel(B, dk, ins(ccw(V), .0104), .0468, -.4, GUO); for (let i = 0; i < 4; i++) { const z = .006 + i * .0215; panel(B, gl, [[.0225, z - .002], [.0375, z + .0025], [.0375, z + .0165], [.0225, z + .012]], .049, [[1, 0], [.03], [-.2, .4]], GUO); } }
    // 台じりと、うしろの金の板
    const S0 = [[.07, -.088], [.074, -.184], [-.142, -.184], [-.156, -.168], [-.122, -.124], [-.036, -.09]]; slab(B, nv, S0, [[0, 0], [0, .036, [.1, -.3, -.8]], [.009, .046, [.6, .2, -.5]]], [[.5, .87], [-.19, -.165, -.15], [-.2, .15, -.2, .05]], GUO);
    slab(B, gd, [[.094, -.182], [.086, -.208], [-.166, -.21], [-.176, -.196], [-.166, -.176], [.08, -.174]], [[0, 0], [0, .043, [.4, -.1, -.75]], [.006, .052, [.8, .25, -.55]]], .1, GUO);
    for (const s of [1, -1]) mark(B, place([s * .044, -.045, -.143], [s, 0, 0], [0, 1, 0]), .08, gd, { P: TUL, d: .014, U, W });
    // にぎり（すべり止めの段）と、底の金
    slab(B, R.grip, [[-.03, .03], [-.1, .004], [-.172, -.03], [-.176, -.1], [-.1, -.094], [-.03, -.07]], [[0, 0], [0, .026, [.3, -.05, -.5]], [.009, .034, [.5, .2, -.35]]], [[0, 1], [-.05], [.12, -.1]], GUO);
    for (const s of [1, -1]) for (const y of [-.066, -.1, -.134]) { const z = -.05 + (y + .1) * .55; vein(B, R.grip, sm(s), [[y + .005, z + .029], [y, z], [y + .001, z - .029]], .008, .008, .0365, -.75); }
    slab(B, gd, [[-.164, -.02], [-.164, -.112], [-.19, -.116], [-.2, -.09], [-.194, -.034]], [[0, 0], [0, .033, [.3, -.1, -.7]], [.007, .041, [.75, .25, -.5]]], .1, GUO);
    sweep(B, gd, [[-.04, .112], [-.088, .114], [-.114, .092], [-.112, .056], [-.092, .014], [-.086, -.01]].map(([y, z]) => [0, y, z, .009, .015]), 6, { ...GUO, a0: 0 }); leaf(B, midM, [[-.03, .07, .011], [-.058, .067, .011], [-.082, .055, .008], [-.096, .04, 0]], .009, [[dk, 1, 1.01, .4, -.1]]);
    // 先台：紺に、ななめの溝。前のはしは金
    const F0 = [[.026, .27], [.026, .53], [-.036, .534], [-.062, .508], [-.064, .3], [-.05, .27]]; slab(B, nv, F0, [[0, 0], [0, .031, [.1, -.3, -.8]], [.01, .042, [.6, .2, -.5]]], [[.4, .92], [.37, .39, .4, .407], [-.05, .4, -.05, .4, -.05]], GUO);
    for (const z of [.315, .355, .395, .435]) { const V = [[-.046, z], [.004, z + .018], [.004, z + .034], [-.046, z + .016]]; slab(B, dk, V, [[0, .04], [0, .0445, -.5], [.003, .046, [.5, 0, -.6]]], -.45, { ...GUO, line: false }); }
    slab(B, gd, [[.034, .492], [.034, .548], [-.034, .556], [-.072, .526], [-.072, .484], [-.05, .478]], [[0, 0], [0, .036, [.4, -.1, -.75]], [.008, .048, [.8, .25, -.55]]], [[.5, .87], [.49], [.2, -.05]], GUO);
    // 筒
    const RG = (z, r, w = .014, t = 0) => pipe(B, gd, by, [[r * .78, z - w], [r, z - w * .55, -.45 + t], [r, z + w * .55, .15 + t], [r * .78, z + w, .45 + t]], 10);
    pipe(B, st, by, [[.05, .28], [.046, .33, -.05], [.04, .345, .4]], 10); flute(B, st, by, .335, .97, .036, .028, 6, .032); RG(.6, .046); RG(.79, .043); pipe(B, gl, by, [[.0375, .622], [.0375, .64, .1]], 10, { amp: .4 }); pipe(B, gl, by, [[.036, .81], [.036, .828, .1]], 10, { amp: .4 });
    // 制退器：角ばった金の箱に、光る穴
    const M0 = [[by - .036, .945], [by + .036, .945], [by + .054, .972], [by + .054, 1.068], [by + .042, 1.082], [by - .042, 1.082], [by - .054, 1.068], [by - .054, .972]]; slab(B, gd, M0, [[0, 0], [0, .034, [.45, -.1, -.75]], [.012, .05, [.85, .25, -.55]]], [[0, 1], [1.02], [.12, .02]], GUO);
    for (const z of [.984, 1.024]) { const V = [[by - .024, z - .006], [by + .024, z + .008], [by + .024, z + .03], [by - .024, z + .016]]; slab(B, dk, V, [[0, .048], [0, .0525, -.6], [.004, .054, [.4, -.1, -.6]]], -.6, { ...GUO, line: false }); panel(B, gl, ins(ccw(V), .0065), .056, [[1, 0], [by], [-.3, .3]], GUO); }
    pipe(B, gd, by, [[.04, 1.078], [.04, 1.088, .2], [.03, 1.088, .7], [.026, 1.07, -.8]], 10); pipe(B, gl, by, [[.03, 1.076], [.014, 1.083, .1], [0, 1.085, .6]], 10, { amp: .2, line: false });
    // スコープ：台・筒・輪・レンズ
    for (const z of [.012, .206]) { slab(B, gd, [[.076, z - .034], [.118, z - .02], [.118, z + .02], [.076, z + .034]], [[0, 0], [0, .02, [.4, -.1, -.7]], [.006, .027, [.7, .2, -.5]]], .1, GUO); pipe(B, gd, sy, [[.036, z - .022], [.048, z - .015, -.45], [.048, z + .015, .1], [.036, z + .022, .45]], 10); }
    pipe(B, sc, sy, [[.048, -.128, 0], [.056, -.12, -.2], [.056, -.086, .1], [.039, -.058, .35], [.039, .24, .05], [.066, .312, -.15]], 12, { amp: .55 }); pipe(B, sc, sy, [[.066, .33], [.071, .338, -.2], [.071, .384, .08]], 12, { amp: .55 });
    pipe(B, gd, sy, [[.062, .304], [.077, .31, -.45], [.077, .33, .15], [.066, .336, .45]], 12); pipe(B, gd, sy, [[.066, .376], [.077, .382, -.4], [.077, .4, .2], [.069, .408, .6], [.06, .404, .4], [.056, .37, -.75]], 12);
    pipe(B, gd, sy, [[.05, -.104], [.061, -.099, -.45], [.061, -.087, .15], [.05, -.08, .45]], 12); pipe(B, gd, sy, [[.045, -.118, -.7], [.048, -.136, .4], [.058, -.132, .5], [.058, -.12, -.1]], 12);
    lensG(B, place([0, sy, .38], [0, 0, 1], [0, 1, 0]), .06, gl, R.gem); lensG(B, place([0, sy, -.124], [0, 0, -1], [0, 1, 0]), .047, gl, R.gem, 10);
    pipe(B, gl, sy, [[.0405, .06], [.0405, .078, .1]], 12, { amp: .4 }); pipe(B, gl, sy, [[.0405, .14], [.0405, .158, .1]], 12, { amp: .4 });
    // つまみ（上と左）
    pipe(B, gd, 0, [[.026, sy + .03], [.026, sy + .046, 0], [.018, sy + .05, .5], [.022, sy + .056, -.5], [.022, sy + .07, 0], [.014, sy + .076, .5]], 8, { m: upM(0, .109), c1: .6, amp: .35 });
    // ボルト
    pipe(KB, st, .062, [[.012, -.108], [.019, -.1, -.2], [.019, .0, 0], [.012, .008, .4]], 8, { cx: -.034, c0: 0, c1: .3 });
    sweep(KB, gd, [[-.034, .064, -.04, .0125], [-.066, .072, -.046, .0125], [-.088, .06, -.054, .011], [-.1, .04, -.06, .01]], 6, GUO); pipe(KB, gd, .038, [[0, -.087], [.018, -.079, -.2], [.026, -.061, -.1], [.018, -.043, .3], [0, -.035, .6]], 8, { cx: -.1 });
    // 弾の束（リロードで左手に持つ）：光る弾5つ
    slab(KC, gd, [[-.032, -.07], [-.008, -.076], [-.004, .076], [-.028, .07]], [[0, 0], [0, .012, -.4], [.004, .018, [.7, .2, -.5]]], .1, GUO);
    for (const z of [-.054, -.027, 0, .027, .054]) { pipe(KC, gd, 0, [[.0115, -.016], [.0115, .004, 0]], 6, { m: upM(0, z) }); pipe(KC, gl, 0, [[.0105, .003], [.0105, .022, 0], [.006, .04, .3], [0, .048, .6]], 6, { m: upM(0, z) }); }
    return { parts: B.done(), bolt: KB.done(), clip: KC.done(), tipZ: 1.085, tipY: by, len: 1.31, snipe: true, hands: [[0, -.1, -.052], [0, -.064, .235]], boltK: [-.1, .04, -.06], port: [.11, .03, .06] };
  }

  // ===== クラウンバズーカ（王冠の口の大砲） =====
  // 筒：紺の太い筒に金の帯と背骨。口：盾の王冠と同じ塗りの、面を割った金の王冠（大きいとがり6本と玉）から、赤いロケットの先がのぞく
  // うしろ：段のある噴射口（銀のラッパ・暗い中・光る輪・金の羽根）。横の箱：紺の台に、花びらを割った大きな金のマークと青い石。上：残りの弾のランプ3つと照準の輪
  function crownCannon(R) {
    const B = Bag(), gd = R.frame, nv = R.panel, me = R.metal, gl = R.glow, dk = R.dark, bo = R.inner, ty = .14, N = 16, { U, W } = GUO, sm = s => sideM(s), D = 180 / PI;
    const P = (mt, prof, o = {}) => pipe(B, mt, ty, prof, o.n || N, o);
    // 筒と、金の帯。前後のまん中に紺の段
    P(nv, [[.1, -.42], [.1, -.03, 0], [.104, .0, .1], [.104, .22, 0], [.1, .24, -.1], [.1, .45, 0]], { amp: .5 });
    for (const [z, w, r] of [[-.4, .034, .121], [.245, .02, .119], [.43, .026, .121]]) P(gd, [[r * .8, z - w], [r, z - w * .62, -.45], [r, z + w * .62, .12], [r * .8, z + w, .45]]);
    for (const z of [.32, .36]) P(gl, [[.1015, z - .009], [.1015, z + .009, .1]], { amp: .4, line: false });
    // 上の金の背骨
    { const m = s => { const q = (x, z, d) => [x, ty + .094 + d, -z]; q.f = [0, 1, 0]; return q; }, S0 = [[-.024, .36], [.024, .36], [.03, .2], [.03, -.2], [.018, -.41], [-.018, -.41], [-.03, -.2], [-.03, .2]]; slab(B, gd, S0, [[0, 0], [0, .014, -.6], [.007, .024, [.7, .2, -.5]]], [[1, 0], [0], [.5, -.05]], { s: [1], m, U: [0, 1, 0], W: [-1, 0, 0] }); }
    // 口：金のラッパと、王冠のとがり（まん中で折れた大きい牙。左右で明るさを変え、谷で となりとつながる）
    P(gd, [[.098, .45], [.112, .492, -.1], [.127, .535, .05], [.136, .56, .2]]); P(gd, [[.127, .528], [.143, .536, -.4], [.143, .562, .15], [.132, .57, .5]]);
    P(bo, [[.128, .566], [.1, .52, -.3], [.088, .5, -.6]], { amp: .4, line: false }); P(bo, [[.09, .5], [0, .5, -.7]], { line: false });
    { const X = Tris(), Y = Tris(), n = 6, p = (a, r, z) => [cos(a) * r, ty + sin(a) * r, z];
      for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + PI / 2, h = PI / n, big = i % 2 === 0, zt = big ? .668 : .64, rt = big ? .172 : .164, vz = .596, t = p(a, rt, zt), b = p(a, .149, .56), bi = p(a, .121, .562), ti = p(a, rt - .008, zt - .012);
        for (const s of [1, -1]) { const e = p(a + s * h, .139, .557), v = p(a + s * h, .143, vz), ei = p(a + s * h, .126, .559), vi = p(a + s * h, .127, vz - .004), md = p(a + s * h * .5, .14, .6), o = [cos(a), sin(a), 0], cl = sin(a + s * .55) * .8 - s * cos(a) * .35 + .1, c = tone(gd, clamp(cl, -.7, .72));
          Q(X, b, e, v, t, c, o); Q(X, bi, ei, vi, ti, tone(gd, clamp(-sin(a) * .6 - .35 + s * .15, -.85, .3)), [-o[0], -o[1], 0]); Q(X, v, t, ti, vi, tone(gd, .55), [cos(a + s * h) * s * 0, 0, 1]); }
        pipe(B, i % 2 ? gd : R.gem, t[1], [[0, zt - .012], [.0135, zt - .004, -.3], [.0165, zt + .008, -.1], [.0105, zt + .018, .4], [0, zt + .022, .7]], 6, { cx: t[0], amp: .55 }); }
      B.on(gd).add(X.geo()); }
    // うしろの噴射口：銀のラッパ2段・金のふち・暗い中の段・光る輪と芯・金の羽根
    P(me, [[.158, -.596], [.15, -.566, .25], [.124, -.5, .05], [.116, -.49, -.3]]); P(me, [[.122, -.5], [.13, -.492, -.4], [.13, -.47, .15], [.104, -.43, .35]]);
    P(gd, [[.146, -.6], [.146, -.61, .3], [.162, -.61, .5], [.168, -.596, .05], [.166, -.576, .25], [.15, -.566, .5]].map(([r, z, t]) => [r, z, t]));
    { const X = Tris(), Y = Tris(), Z = Tris(), p = (i, r, z) => { const a = (i + .5) / N * PI * 2; return [cos(a) * r, ty + sin(a) * r, z]; }, R0 = [[.148, -.606], [.122, -.548], [.108, -.548], [.092, -.5], [.074, -.5]];
      for (let k = 1; k < R0.length; k++) for (let i = 0; i < N; i++) { const a = (i + 1) / N * PI * 2, t = [-.05, .45, -.35, .3][k - 1] - sin(a) * .35; Q(X, p(i, ...R0[k - 1]), p(i + 1, ...R0[k - 1]), p(i + 1, ...R0[k]), p(i, ...R0[k]), tone(k % 2 ? bo : me, k % 2 ? t : clamp(t, -.6, .5)), [-cos(a) * .5, -sin(a) * .5, -1]); }
      for (let i = 0; i < N; i++) { Q(Y, p(i, .108, -.55), p(i + 1, .108, -.55), p(i + 1, .098, -.55), p(i, .098, -.55), tone(gl, .1), [0, 0, -1]); const a = (i + 1) / N * PI * 2; T3(Y, [0, ty, -.535], p(i, .074, -.5), p(i + 1, .074, -.5), tone(gl, sin(a) > .3 ? .5 : sin(a) > -.5 ? .1 : -.45), [0, 0, -1]); }
      B.on(bo).flat(X.geo()); B.on(gl).flat(Y.geo()); }
    for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * PI * 2; sweep(B, gd, [[cos(a) * .05, ty + sin(a) * .05, -.53, .008], [cos(a) * .15, ty + sin(a) * .15, -.592, .011]], 4, { ref: [0, 0, 1], ...GUO }); } pipe(B, gd, ty, [[0, -.574], [.016, -.568, .5], [.022, -.55, -.1], [.016, -.53, -.4]].map(q => q), 8);
    // 横の箱：金のわく・紺の面・大きなマーク
    const BX = [[ty - .076, .0], [ty - .076, .15], [ty - .05, .188], [ty + .05, .2], [ty + .076, .176], [ty + .076, -.0], [ty + .054, -.028], [ty - .054, -.028]];
    const T0 = slab(B, gd, BX, [[0, .06], [0, .11, [.4, -.1, -.75]], [.009, .122, [.8, .25, -.55]], [.017, .122, [.25, .2, .15]], [.021, .115, [-.8, -.4, .35]]], null, GUO); panel(B, nv, T0, .1152, [[.5, .87], [.09, .125, .15, .165], [-.3, .15, -.15, .2, -.3]], GUO);
    for (const s of [1, -1]) { tulip(B, place([s * .116, ty + .008, .086], [s, 0, 0], [0, 1, 0]), TUL, .124, 0, .014, .024, gd, U, W); jewel(B, place([s * .135, ty - .013, .086], [s, 0, 0], [0, 1, 0]), .0235, .022, R.gem, gd, 8); }
    // 上のうしろ：残りの弾のランプ台（上の面が うしろ上を向く）
    const pT = [.262, -.38], pF = [.3, -.22], th = Math.atan2(pF[0] - pT[0], pF[1] - pT[1]), LX = [-.044, 0, .044], ly = (pT[0] + pF[0]) / 2, lz = -.3, lm = x => { const m = (a, b, d) => [x + a, ly + b * sin(th) + d * cos(th), lz + b * cos(th) - d * sin(th)]; m.f = [0, cos(th), -sin(th)]; const q = (a, b, d) => m(-a, b, d); q.f = m.f; return q; };
    slab(B, gd, [[.225, -.396], [.256, -.396], [.302, -.205], [.225, -.19]], [[0, 0], [0, .062, [.4, -.1, -.75]], [.008, .074, [.8, .25, -.55]]], .1, GUO);
    { const L = lm(0), o = { s: [1], m: () => L, U: [0, 0, -1], W: [1, 0, 0] }; slab(B, dk, [[-.07, -.036], [.07, -.036], [.07, .036], [-.07, .036]], [[0, .0], [0, .0035, -.4], [.004, .006, .2]], -.45, { ...o, line: false }); for (const x of LX) { const m = lm(x); rings2(B, gd, m, .0235, .0165, .006, .0125); } }
    const lamps = LX.map(x => { const K = Bag(), X = Tris(), m = lm(x), n = 8, p = (i, r, d) => { const a = (i + .5) / n * PI * 2; return m(cos(a) * r, sin(a) * r, d); }; for (let i = 0; i < n; i++) { const a = (i + 1) / n * PI * 2, t = sin(a) * -.5 + .1; Q(X, p(i, .0165, .007), p(i + 1, .0165, .007), p(i + 1, .0105, .017), p(i, .0105, .017), tone(gl, t), m.f); T3(X, m(0, 0, .018), p(i, .0105, .017), p(i + 1, .0105, .017), tone(gl, .6), m.f); } K.on(gl).add(X.geo()); return K.done(); });
    // 前の上：照準の輪（中に光るレンズ）
    slab(B, gd, [[.23, .286], [.296, .3], [.296, .34], [.23, .362]], [[0, 0], [0, .018, [.4, -.1, -.7]], [.006, .025, [.7, .2, -.5]]], .1, GUO);
    pipe(B, gd, .345, [[.044, .308], [.055, .312, -.35], [.055, .33, .15], [.044, .336, .5], [.036, .332, .3], [.036, .312, -.6], [.044, .308, .4]], 12); for (const s of [1, -1]) lensG(B, place([0, .345, .32 + s * .002], [0, 0, s], [0, 1, 0]), .037, gl, R.gem, 10);
    // 下のうしろ：肩当て（革）。ふちと ぬい目
    { const X = Tris(), Y = Tris(), n = 10, z0 = -.335, z1 = -.065, p = (i, r, z) => { const a = -PI / 2 + (i / n - .5) * PI * 1.24; return [cos(a) * r, ty + sin(a) * r, z]; }; for (let i = 0; i < n; i++) { const a = -PI / 2 + ((i + .5) / n - .5) * PI * 1.24, t = sin(a) > -.35 ? .35 : sin(a) > -.8 ? 0 : -.45, o = [cos(a), sin(a), 0]; Q(X, p(i, .117, z0 + .012), p(i + 1, .117, z0 + .012), p(i + 1, .117, z1 - .012), p(i, .117, z1 - .012), tone(R.pad, t), o); for (const [e, f] of [[z0, z0 + .012], [z1, z1 - .012]]) Q(X, p(i, .1, e), p(i + 1, .1, e), p(i + 1, .117, f), p(i, .117, f), tone(R.pad, t - .3), [o[0], o[1], e < -.2 ? -1 : 1]); for (const z of [z0 + .03, z1 - .03]) Q(Y, p(i + .15, .1188, z - .004), p(i + .85, .1188, z - .004), p(i + .85, .1188, z + .004), p(i + .15, .1188, z + .004), tone(R.pad, .6), o); }
      for (const i of [0, n]) { const a = -PI / 2 + (i / n - .5) * PI * 1.24; Q(X, p(i, .1, z0 + .006), p(i, .117, z0 + .012), p(i, .117, z1 - .012), p(i, .1, z1 - .006), tone(R.pad, .5), [cos(a) * .1, 1, 0]); } B.on(R.pad).add(X.geo()); B.on(R.pad).flat(Y.geo()); }
    // 右手のにぎり・引き金
    slab(B, R.grip, [[.05, .018], [-.06, -.02], [-.146, -.046], [-.15, -.11], [-.06, -.096], [.05, -.078]], [[0, 0], [0, .026, [.3, -.05, -.5]], [.009, .035, [.5, .2, -.35]]], [[0, 1], [-.05], [.12, -.1]], GUO); for (const s of [1, -1]) for (const y of [-.03, -.066, -.102]) { const z = -.058 + (y + .05) * .42; vein(B, R.grip, sm(s), [[y + .005, z + .026], [y, z - .002], [y + .001, z - .03]], .008, .008, .0375, -.75); }
    slab(B, gd, [[-.136, -.034], [-.136, -.12], [-.162, -.124], [-.172, -.098], [-.166, -.046]], [[0, 0], [0, .033, [.3, -.1, -.7]], [.007, .041, [.75, .25, -.5]]], .1, GUO);
    slab(B, gd, [[.058, -.12], [.026, -.108], [.018, -.07], [.018, .03], [.03, .062], [.058, .08]], [[0, 0], [0, .037, [.3, -.1, -.7]], [.007, .045, [.75, .25, -.5]]], .1, GUO);
    sweep(B, gd, [[.04, .116], [-.034, .118], [-.064, .1], [-.064, .062], [-.046, .02], [-.04, -.01]].map(([y, z]) => [0, y, z, .0095, .016]), 6, { ...GUO, a0: 0 }); leaf(B, midM, [[.03, .076, .011], [-.0, .074, .011], [-.03, .06, .008], [-.044, .046, 0]], .009, [[dk, 1, 1.01, .4, -.1]]);
    // 左手の持ち手：金の腕・青い石・紺のにぎり
    const fx = .38, fz = .46; sweep(B, gd, [[0, .06, fz, .024, .024], [.09, .048, fz, .023, .023], [.2, .036, fz, .021, .021], [.3, .044, fz, .021, .021], [fx, .066, fz, .022, .022]], 8, { ref: [0, 0, 1], ...GUO });
    for (const [x, y] of [[.15, .041], [.315, .048]]) { const m = (a, b, z) => [x + z, y + b, fz - a]; pipe(B, nv, 0, [[.02, -.017], [.031, -.011, -.4], [.031, .011, .1], [.02, .017, .4]], 8, { m }); }
    jewel(B, place([.085, .054, fz + .018], [0, 0, 1], [0, 1, 0]), .024, .022, R.gem, gd, 8);
    const gm = s => sideM(s, 0), gX = (s, x0) => { const m = (y, z, d) => [fx + s * d, y, z]; m.f = [s, 0, 0]; return m; }, gO = { ...GUO, m: gX };
    slab(B, R.grip, [[.05, fz - .034], [.05, fz + .042], [-.04, fz + .05], [-.112, fz + .044], [-.112, fz - .036], [-.03, fz - .04]], [[0, 0], [0, .022, [.3, -.05, -.5]], [.009, .031, [.5, .2, -.35]]], [[0, 1], [fz], [.12, -.1]], gO); for (const s of [1, -1]) for (const y of [-.005, -.04, -.075]) vein(B, R.grip, gX(s), [[y + .004, fz + .038], [y, fz], [y + .004, fz - .032]], .008, .008, .0335, -.75);
    slab(B, gd, [[.094, fz - .03], [.094, fz + .03], [.07, fz + .05], [.04, fz + .05], [.04, fz - .044], [.07, fz - .044]], [[0, 0], [0, .029, [.3, -.1, -.7]], [.007, .037, [.75, .25, -.5]]], .1, gO); slab(B, gd, [[-.1, fz - .046], [-.1, fz + .054], [-.124, fz + .052], [-.138, fz + .03], [-.138, fz - .022], [-.124, fz - .044]], [[0, 0], [0, .029, [.3, -.1, -.7]], [.007, .037, [.75, .25, -.5]]], .1, gO);
    // ロケット（y = 0 が中心）：赤い先・金の帯・銀の胴・紺の羽・うしろの光
    const K = Bag(), kp = (mt, prof, o) => pipe(K, mt, 0, prof, 10, o); kp(R.nose, [[.064, .535], [.064, .565, .0], [.054, .625, .1], [.034, .676, .25], [.012, .704, .45], [0, .712, .7]], { amp: .6 }); kp(gd, [[.056, .508], [.071, .514, -.4], [.071, .534, .15], [.06, .542, .5]]); kp(me, [[.044, .29], [.058, .312, -.3], [.058, .512, .05]]); kp(gl, [[0, .272], [.03, .28, .3], [.036, .295, .1]], { amp: .2 });
    for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + PI / 4, c = cos(a), s = sin(a), m = (x, y, d) => [c * x - s * d, s * x + c * d, y]; m.f = [-s, c, 0]; leaf(K, m, [[.05, .42, .004], [.066, .37, .016], [.078, .32, .017], [.09, .285, 0]], .01, [[nv, 1, 1.01, .4, -.2]]); }
    return { parts: B.done(), shell: K.done(), lamps, ty, tipZ: .712, tipY: ty, len: 1.31, rocket: true, hands: [[0, -.06, -.06], [fx, -.03, fz + .005]] };
  }
  // 小さな輪（ランプのふち）：m の面に、外の半径 r0・内の半径 r1・高さ h
  function rings2(B, mt, m, r0, r1, d, h, n = 10) { const X = Tris(), c = r => ngonP(n, r), U = m(0, 1, 0).map((v, i) => v - m(0, 0, 0)[i]), W = m(-1, 0, 0).map((v, i) => v - m(0, 0, 0)[i]); rings(X, m, [[c(r0), d], [c(r0), h * .7, tone(mt, -.6)], [c(mix(r0, r1, .4)), h, tn(mt, [.75, .25, -.4])], [c(r1), d, tn(mt, [.2, -.3, -.8])]], U, W); B.on(mt).add(X.geo()); }

  // 面取りのある箱（m の座標で 半分の大きさ hx・hy・hd、角の面取り b）。色は面の向きで決める
  function bbox(B, mt, m, hx, hy, hd, b, o = {}) {
    const U = o.U, W = o.W, cs = tn(mt, o.cs || [.6, .05, -.55]), oc = (x, y, c) => [[x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c], [-x + c, -y], [x - c, -y]], P = oc(hx, hy, b), I = oc(hx - b, hy - b, b * .7), X = Tris(), g = (a, k) => o.tp ? a.map(([x, y]) => [x * (k > 0 ? o.tp : 1), y * (k > 0 ? o.tp : 1)]) : a, m2 = (x, y, d) => m(x, y, d); m2.f = m.f.map(v => -v);
    rings(X, m, [[I, -hd], [P, -hd + b, cs], [g(P, 1), hd - b, cs], [g(I, 1), hd, cs]], U, W); fill(X, m, g(I, 1), hd, shade(m.f, U, W, cs)); fill(X, m2, I, -hd, shade(m2.f, U, W, cs)); B.on(mt).add(X.geo(), undefined, undefined, o.line);
  }

  // ===== アイアンナックル（鎧のグローブ） =====
  // 拳：紺の手に、面取りした銀の指の板。こぶしには金の板と、面を割った とげ4本。手の甲：金のふちの銀の板の上に、紺をはめこんだ大きな金のマークと青い石
  // 手首：紺の帯・革のベルトと金の留め金。手甲：拳へ向かう金の王冠のふち・8面の銀の筒・金のふち。前とうしろに、面を割った金の羽（中は紺）
  // 左手の形（+x が手の甲・−y が拳の先・+z が人さし指の側）。右手は x で鏡うつし
  function crownFist(R) {
    const B = Bag(), C2 = Bag(), gd = R.frame, me = R.metal, pl = R.plate, nv = R.palm, UW = { U: [.75, .1, .5], W: [0, .7, .35] }, { U, W } = UW;
    const zr = (cx, cy, cz, a) => { const c = cos(a), s = sin(a), m = (x, y, d) => [cx + x * c - y * s, cy + x * s + y * c, cz + d]; m.f = [0, 0, 1]; return m; };
    const xM = x0 => () => { const m = (y, z, d) => [x0 + d, y, z]; m.f = [1, 0, 0]; return m; };
    // 手のひらと、手の甲の板（金のふち → 銀の板 → 高い まん中）
    bbox(B, nv, zr(-.02, -.1, 0, 0), .106, .116, .15, .024, UW);
    const H = [[-.222, -.132], [-.222, .132], [-.19, .172], [-.05, .176], [.01, .13], [.016, 0], [.01, -.13], [-.05, -.176], [-.19, -.172]], o1 = x => ({ s: [1], m: xM(x), U: [0, 0, 1], W: [0, 1, 0] });
    slab(B, gd, H, [[0, 0], [0, .05, [.3, -.2, -.7]], [.01, .062, [.8, .25, -.5]]], .1, o1(.052)); slab(B, me, ins(ccw(H), .0165), [[0, 0], [0, .012, -.7], [.014, .026, [.85, .3, -.45]]], [[.55, .83], [-.15, -.1, .035, .06], [.02, .5, .02, .5, .02]], o1(.112));
    around(B, ccw(ins(ccw(H), .0165)), xM(.112)(), .006); { const X = Tris(), m = xM(.052)(), b = (y, z, d) => m(y, z, d); b.f = [-1, 0, 0]; fill(X, b, ccw(H), 0, tone(gd, -.7)); B.flat(X.geo()); }   // 板のうら
    // 指：ふし3つ × 4本
    const FZ = [.124, .0415, -.0415, -.122], FS = [1, 1.02, .97, .89];
    FZ.forEach((z, i) => { const s = FS[i], w = .0375 * (i > 2 ? .95 : 1); bbox(B, pl, zr(.043, -.244, z, -.12), .068 * s, .05, w, .013, UW); bbox(B, me, zr(-.07, -.234, z, .6), .046 * s, .045, w - .003, .012, UW); bbox(B, me, zr(-.124, -.17, z, 1.3), .036 * s, .035, w - .005, .011, UW); });
    // こぶしの金の板と、とげ
    bbox(B, gd, zr(.092, -.274, 0, -.54), .025, .037, .164, .01, UW);
    FZ.forEach((z, i) => { const m = place([.106, -.29, z * .97], [.62, -1, 0], [0, 0, 1]), X = Tris(), r = .029 * FS[i], h = .062 * FS[i], p = [[r, 0], [0, r], [-r, 0], [0, -r]], k = [.1, .6, -.05, -.55]; p.forEach((q, j) => X.tri(m(...q, -.004), m(...p[(j + 1) % 4], -.004), m(0, 0, h), tone(gd, k[j]))); B.on(gd).add(X.geo()); });
    // 親指：つけ根と、人さし指の上に かぶさる先
    bbox(B, me, zr(-.035, -.085, .166, .3), .058, .068, .04, .015, UW); bbox(B, pl, (() => { const f = place([-.128, -.2, .098], [0, -.35, -1], [-1, 0, 0]); return f; })(), .044, .04, .066, .013, { ...UW, tp: .86 });
    // 手の甲のマーク：金のふちに紺をはめこんで、まん中に大きな青い石（とがりは拳の先へ）
    { const m = place([.137, -.116, 0], [1, 0, 0], [0, -1, 0]); mark(B, m, .215, gd, { P: TUM, d: .032, face: nv, core: [], U: [0, 0, 1], W: [0, 1, 0] }); jewel(B, place([.158, -.092, 0], [1, 0, 0], [0, 0, 1]), .042, .036, R.gem, gd, 8); }
    // 手首：帯・ベルト・留め金
    const yp = (mt, prof, n = 12, o) => pipe(C2, mt, 0, prof, n, { m: (x, y, z) => [x, z, -y], a0: PI / n, amp: .3, ...o });
    yp(nv, [[.126, -.02], [.142, -.006, -.4], [.144, .07, .05]]); yp(R.strap, [[.142, .008], [.152, .014, -.3], [.152, .046, .1], [.142, .052, .4]]);
    slab(C2, gd, [[.004, -.034], [.056, -.034], [.056, .034], [.004, .034]], [[0, 0], [0, .014, [.3, -.2, -.7]], [.005, .019, [.8, .2, -.5]], [.013, .019, .2], [.0155, .012, -.7]], -.85, { ...o1(.143) }); slab(C2, gd, [[.024, -.036], [.036, -.036], [.036, .01], [.024, .01]], [[0, 0], [0, .021, [.7, .2, -.5]]], .3, o1(.143));
    // 手甲：8面の銀の筒・中は紺・上のふちは金
    yp(me, [[.146, .06], [.158, .13, -.12], [.168, .185, .08], [.182, .236, .28]], 8, { amp: .55 }); yp(nv, [[.17, .25], [.152, .17, -.2], [.138, .07, -.5]], 8, { amp: .3, line: false });
    yp(gd, [[.172, .218], [.191, .224, -.5], [.196, .244, .1], [.184, .256, .5], [.168, .25, .3]], 8, { amp: .5 });
    // 王冠のふち：拳へ向かう8つのとがり（まん中で折れる。谷で となりとつながる）
    { const X = Tris(), n = 8, p = (a, r, y) => [sin(a) * r, y, cos(a) * r]; for (let i = 0; i < n; i++) { const a = (i + .5) / n * PI * 2, h = PI / n, b = p(a, .176, .134), t = p(a, .17, .052); for (const s of [1, -1]) { const e = p(a + s * h, .162, .134), v = p(a + s * h, .16, .098), o = [sin(a), 0, cos(a)], c = tone(gd, clamp(sin(a + s * .5) * .35 + cos(a) * .2 + s * .3, -.6, .7)); Q(X, b, e, v, t, c, o); Q(X, v, t, p(a, .15, .054), p(a + s * h, .148, .1), tone(gd, -.7), [0, -1, 0]); } } C2.on(gd).add(X.geo()); }
    yp(gd, [[.158, .122], [.18, .128, -.45], [.182, .144, .1], [.164, .15, .5]], 8, { amp: .5 });
    for (const a of [-.5, .5]) rivet(C2.on(gd), place([cos(a) * .172, .19, sin(a) * .172], [cos(a), -.15, sin(a)]), .0125, tone(gd, .3), 6);
    // 前とうしろの羽：大きい羽と小さい羽（金に紺をはめる）
    for (const s of [1, -1]) { const f = K => K.map(([y, z, w, v]) => s > 0 ? [y, z, w, v] : [y, -z, v === undefined ? w : v, w]), hi = s > 0 ? [.5, -.45] : [-.45, .5], md = (y, z, d) => [d, y, z]; md.f = [1, 0, 0];
      leaf(C2, md, smo(f([[.12, .15, .03, .03], [.17, .19, .042, .036], [.23, .222, .034, .028], [.285, .28, 0, 0]]), 2), .024, [[gd, 1, 1.01, ...hi], [nv, .56, .84, hi[0] * .6, hi[1] * .6]]); leaf(C2, md, f([[.1, .15, .02, .02], [.115, .19, .026, .024], [.145, .222, .016, .016], [.178, .262, 0, 0]]), .018, [[gd, 1, 1.01, hi[0] - .1, hi[1] - .1]]); }
    return { parts: B.done(), cuff: C2.done(), tipY: -.3, len: .62, glove: true };
  }

  // 新しい武器4種の形（js/weapons3.js）にも、同じ道具を渡す
  const WT3 = { T, Bag, Tris, Q, T3, tone, tn, shade, nrm, sub, crs, ins, insT, ccw, rings, scale, TUL, TUM, TUS, mark, tulip, jewel, turn, slab, panel, fill, pipe, sweep, leaf, vein, smo, sym2, wrapA, wrapX, gemDrop, markGem, ngonP, bbox, sideM, place, around, rivet, mix, clamp, C, flame, cryst, facets, flake, hoop }, W3 = window.WeaponKit3 ? window.WeaponKit3(WT3) : {}, WY = window.YoyoShape ? window.YoyoShape(WT3) : {};   // ヨーヨーの形は js/yoyo.js
  // 種類 → kit の名前 → 形を作る関数（レシピの sword・shield・great・dual・gun・snipe・rocket・glove に kit: '名前' と書くと、weapons.js の前の形の代わりに使う）
  return { sword: { knight: sword, burn: burnSword, frost: frostSword }, shield: { crown: shield, burn: burnShield, frost: frostShield }, great: { heavy: heavyBlade, volcano: volcanoBlade, blizzard: blizzardBlade }, dual: { twin: twinFang, bolt: boltFang, gale: galeFang }, gun: { blue: blueGun, sun: sunGun, wind: windGun }, snipe: { crown: crownRifle }, rocket: { crown: crownCannon }, glove: { crown: crownFist }, ...W3, ...WY, MT, parts: { Bag, Tris, mark, jewel, tone } };   // parts：マークの見本 mark.js が使う
};
