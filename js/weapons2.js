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
  function ins(P, d) {
    const n = P.length;
    return P.map((p, i) => {
      const a = P[(i + n - 1) % n], b = P[(i + 1) % n], e = [p[0] - a[0], p[1] - a[1]], g = [b[0] - p[0], b[1] - p[1]], le = hypot(...e) || 1, lg = hypot(...g) || 1;
      const n1 = [-e[1] / le, e[0] / le], n2 = [-g[1] / lg, g[0] / lg], m = [n1[0] + n2[0], n1[1] + n2[1]], l = hypot(...m) || 1, k = d / max(.5, (m[0] * n1[0] + m[1] * n1[1]) / l);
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
  const TUL = thinMark(3), TUM = thinMark(2);
  // ペンペンマーク（1枚の形）：お腹のマークと同じ、3つとがった形。ふちの面取り・厚み・はめこむ素材・つやを付ける。花びらに割る形は下の tulip。どちらを使うか・石や色や形をどうするかは、武器ごとにかっこいい方を選ぶ（docs/weapons.md「ペンペンマークの考え方」）
  //   m 置き方・h 高さ・mt ふちの材質・o { face まん中にはめこむ材質（なしは1枚板）, d 厚み, fold まん中で折る（左右の明るさだけ変える）, line 輪郭線, U, W }
  function mark(B, m, h, mt, o = {}) {
    const d = o.d || h * .16, U = o.U || [0, 1, 0], W = o.W || [-1, 0, 0], S = scale(TUM, h), X = Tris(), Y = Tris(), cy = -.12 * h, fm = o.face || mt, bev = h * .035;
    const I = insT(S, bev), cs = [tone(mt, .75), tone(mt, .2), tone(mt, -.6)], steps = [[S, 0], [S, d - bev, [tone(mt, -.35), tone(mt, -.6), tone(mt, -.85)]], [I, d, cs]];
    let F = I, z = d;
    if (o.face) { F = insT(S, h * .088); const G2 = insT(S, h * .078), V = Tris(); z = d - h * .055; rings(V, m, [[I, d], [G2, d, tone(mt, .22)], [F, z, [tone(mt, -.75), tone(mt, -.5), tone(mt, .3)]]], U, W); B.on(mt).add(V.geo(), undefined, undefined, false); }   // ふちを1段残して、中をへこませる
    rings(X, m, steps, U, W); B.on(mt).add(X.geo()); if (o.line !== false) around(B, S, m, d * .35);
    F.forEach((p, i) => { const q = F[(i + 1) % F.length], mx = p[0] + q[0]; Y.tri(m(0, cy, z + (o.fold ? h * .045 : 0)), m(...p, z), m(...q, z), o.fold ? tone(fm, mx < 0 ? .3 : -.3) : tone(fm, .1)); });
    // つや：ななめの帯を1本と細いのを1本（形の中におさまる所だけ）
    if (!o.fold) for (const [x0, w] of [[-.2, .11], [-.045, .035]]) Y.quad(m((x0 - .1) * h, -.3 * h, z + .0012), m((x0 - .1 + w) * h, -.3 * h, z + .0012), m((x0 + .1 + w) * h, .02 * h, z + .0012), m((x0 + .1) * h, .02 * h, z + .0012), tone(fm, .62));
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
  // 種類 → kit の名前 → 形を作る関数（レシピの sword・shield・great・dual・gun・snipe・rocket・glove に kit: '名前' と書くと、weapons.js の前の形の代わりに使う）
  return { sword: { knight: sword }, shield: { crown: shield }, great: {}, dual: {}, gun: {}, snipe: {}, rocket: {}, glove: {}, parts: { Bag, Tris, mark, jewel, tone } };   // parts：マークの見本 mark.js が使う
};
