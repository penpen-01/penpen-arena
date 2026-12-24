// ペンペン ジオラマバトルアリーナ：頭と体の装備の部品キット（仕様は docs/gear.md。お手本の絵は docs/mockups/gear/）
// 武器の js/weapons.js と同じやり方：装備ごとの「レシピ」が形を作り、材質ごとに1つの形にまとめて返す
// 座標：ペンペンの体（torso）と同じ。+z が前、右のヒレが -x、高さ 0 が体の底、1.42 が頭のてっぺん。頭の物だけは頭の組（P.head。高さ 1.32）の座標
// build(id) が返す物：{ parts: { head | up | … : 付ける形 }, tick(dt, S) }。動く所のない装備は tick なし
//   S（体のようす。game.js の Fighter.gearTick が作る）：P ペンペンの組・t 時計・floor 足もとの床の高さ・fly 飛行／ホバリングの強さ（0〜1。しくみはまだないので 0）
window.GearKit = function (L) {
  const { THREE: T, toonMat, outlineNormals, outlineM, SHARED, surfR, bodyDepth } = L;
  const { sin, cos, PI, max, min, abs, hypot, sqrt } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hex3 = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
  const mul = (h, k) => { const c = new T.Color(h).multiplyScalar(k); return c.getHex(); };

  // ----- 材質。色は形の頂点ごとに持つ（同じ材質の部品は1回で描ける） -----
  const MC = {};
  const mat = (name, o) => { if (!MC[name]) { MC[name] = toonMat(0xffffff, Object.assign({ vcol: true }, o)); SHARED.add(MC[name]); } return MC[name]; };
  const M = {
    gold: () => mat('gold', { shade: 0xd99a5a, gloss: .9, spec: 0xfff4c8 }),
    gem: () => mat('gem', { shade: 0x9a6070, gloss: 1 }),
    cloth: () => mat('cloth', { shade: 0xc08a94 }),
  };
  const C = { gold: 0xf5bd34, goldL: 0xffdf68, goldD: 0xc88c26, goldR: 0xf9cb48, ruby: 0xe3202f, ink: 0x1c1820 };   // ink：ふち線（inkLine）の色

  // ----- 形をまとめる入れ物：add(形, 色, 置き方) で足して、mesh(材質) で1つにする（輪郭線・影つき） -----
  function Bag() {
    const pos = [], nor = [], col = [], onr = [];
    const B = {
      add(g, c, m) {
        if (g.index) g = g.toNonIndexed();
        if (m) g.applyMatrix4(m);
        if (!g.attributes.onrm) outlineNormals(g);
        const p = g.attributes.position.array, n = g.attributes.normal.array, o = g.attributes.onrm.array, k = g.attributes.tcol, c3 = hex3(c === undefined ? 0xffffff : c);
        for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); onr.push(o[i]); col.push(k ? k.array[i] : c3[i % 3]); }
        return B;
      },
      geo() {
        const g = new T.BufferGeometry();
        for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['tcol', col, 3], ['onrm', onr, 3], ['uv', new Float32Array(pos.length / 3 * 2), 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
        g.computeBoundingSphere(); SHARED.add(g); return g;
      },
    };
    return B;
  }
  const meshOf = (geo, m, shadow = true) => { const me = new T.Mesh(geo, m), o = new T.Mesh(geo, outlineM); o.userData.ol = true; me.castShadow = shadow; me.add(o); return me; };
  // 三角形を並べて作る形：tri(a, b, c, 色, [法線 a, b, c])。法線がなければ面の向き
  function Tris() {
    const pos = [], nor = [], col = [], a = new T.Vector3(), b = new T.Vector3();
    const X = {
      tri(p, q, r, c, n) {
        const c3 = hex3(c); let f = null;
        if (!n) { a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]); a.cross(b); if (a.lengthSq() < 1e-14) return X; a.normalize(); f = [a.x, a.y, a.z]; }
        [p, q, r].forEach((v, i) => { pos.push(v[0], v[1], v[2]); const m = n ? n[i] : f; nor.push(m[0], m[1], m[2]); col.push(c3[0], c3[1], c3[2]); });
        return X;
      },
      quad(p, q, r, s, c, n) { X.tri(p, q, r, c, n && [n[0], n[1], n[2]]); return X.tri(p, r, s, c, n && [n[0], n[2], n[3]]); },
      geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('tcol', new T.Float32BufferAttribute(col, 3)); return g; },
    };
    return X;
  }
  // ふち線：体に接するふち（輪郭線の殻が体の中にかくれて出ない所）に、ほかの輪郭線と同じ太さの線を出す。
  // ふちにそった細い帯を内向きに置く → ふつうの描き方では見えず、輪郭線の描き方（裏側だけ描く）でだけ黒く出て、D の向きへ線の太さだけはみ出す
  //   P ふちの点・D 線のはみ出す向き・N 面の外の向き（どれも並び）・h 帯の幅（ふちの内側。かくれる）
  function inkLine(P, D, N, h) {
    const X = Tris(), a = new T.Vector3(), b = new T.Vector3(), nz = d => { const l = hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; }; D = D.map(nz);
    const q = i => [P[i][0] - D[i][0] * h, P[i][1] - D[i][1] * h, P[i][2] - D[i][2] * h];
    for (let i = 0; i < P.length - 1; i++) {
      const A = P[i], B = P[i + 1], Bi = q(i + 1), Ai = q(i); a.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); b.set(Ai[0] - A[0], Ai[1] - A[1], Ai[2] - A[2]); a.cross(b);
      if (a.x * N[i][0] + a.y * N[i][1] + a.z * N[i][2] < 0) X.quad(A, B, Bi, Ai, C.ink, [D[i], D[i + 1], D[i + 1], D[i]]); else X.quad(B, A, Ai, Bi, C.ink, [D[i + 1], D[i], D[i], D[i + 1]]);
    }
    const g = X.geo(); g.setAttribute('onrm', g.attributes.normal.clone()); return g;
  }
  const at = (x, y, z, rx, ry, rz, sx, sy, sz) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), new T.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
  // 体の表面の点：a は前からの角（+ で左＝+x の方）、y は高さ、out は表面から外へ離す長さ
  const onBody = (a, y, out) => { const r = surfR(y), x = sin(a), z = cos(a); return [x * (r + out), y, z * (r * bodyDepth(y, z) + out)]; };

  // ===== 布の道具（マント・ローブ・マフラーで使う） =====
  // 粗い格子の点を軽い計算でゆらし、なめらかな細かい面（表・裏・ふち＝厚みのある1つの形）に広げて描く。
  // 計算は世界の座標（走る・回る・落ちるの なびきが、体の動きから自然に出る）。形 rest(u, v)（torso の座標。u -1〜1 が横、v 0〜1 が上から下）へ
  // もどるばねを持つので、止まっていれば絵のとおりの形になり、しわ（fold）は形として付いたまま動く
  //   ks 形へもどる強さ（v の関数）・air 空気の重さ（大きいほどなびく）・kd ゆれのおさまり・pin 上の何段を体に留めるか・th 厚み
  //   布の重さ：carry 体の動きにそのままついてくる割合（0 軽い布 〜 1 板。残りの分だけ おくれる・なびく）・bend 張り（折れ曲がりにくさ。大きいほど1枚で動く）
  //   wave 走るときの波 [速さ, 横のずれ, 縦のずれ]（flap が大きさ）
  function Cloth(o) {
    const nu = o.nu, nv = o.nv, n = nu * nv, pin = o.pin || 1, fu = o.fu, fv = o.fv, W = fu + 1, H = fv + 1, nf = W * H, th = o.th / 2;
    const R = new Float32Array(n * 3), X = new Float32Array(n * 3), Vl = new Float32Array(n * 3), G = new Float32Array(n * 3), G0 = new Float32Array(n * 3), Q = new Float32Array(n * 3), O = new Float32Array(n * 3);
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) R.set(o.rest(j / (nu - 1) * 2 - 1, i / (nv - 1)), (i * nu + j) * 3);
    const len = (a, b) => hypot(R[a * 3] - R[b * 3], R[a * 3 + 1] - R[b * 3 + 1], R[a * 3 + 2] - R[b * 3 + 2]);
    // のびない糸：縦・横・ななめ（ななめは弱く）。rope：留めた点から真下へたどった長さ（これ以上はなれない）
    const link = [], rope = new Float32Array(n);
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
      const a = i * nu + j;
      if (i) { link.push([a - nu, a, 1]); rope[a] = rope[a - nu] + len(a - nu, a); }
      if (i >= pin && j) link.push([a - 1, a, .7]);
      if (i && j) { link.push([a - nu - 1, a, .25]); link.push([a - nu, a - 1, .25]); }
      if (o.bend) { if (i > 1) link.push([a - 2 * nu, a, o.bend]); if (i >= pin && j > 1) link.push([a - 2, a, o.bend]); }   // 張り：1つとばしの点の間も、のびちぢみさせない
    }
    const carry = o.carry || 0, free = 1 - carry, wave = o.wave || [15, .8, 1.25], LN = link.length, LA = new Int32Array(link.map(l => l[0] * 3)), LB = new Int32Array(link.map(l => l[1] * 3)), LK = new Float32Array(link.map(l => l[2])), LL = new Float32Array(link.map(l => len(l[0], l[1]))), PN = nu * pin * 3;
    // 細かい面の重み（Catmull-Rom。端は まっすぐのばした点で補う）
    const basis = (m, k) => { const out = []; for (let i = 0; i <= m; i++) {
      const s = i / m * (k - 1), b = min(k - 2, Math.floor(s)), t = s - b, t2 = t * t, t3 = t2 * t, w = [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2], id = [b - 1, b, b + 1, b + 2];
      if (id[0] < 0) { w[1] += 2 * w[0]; w[2] -= w[0]; id[0] = b; w[0] = 0; } if (id[3] > k - 1) { w[2] += 2 * w[3]; w[1] -= w[3]; id[3] = b; w[3] = 0; }
      out.push([id, w]); } return out; };
    const BU = basis(fu, nu), BV = basis(fv, nv), F = new Float32Array(nf * 3), mid = new Float32Array(H * nu * 3), fold = new Float32Array(nf);
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) fold[i * W + j] = o.fold ? o.fold(j / fu * 2 - 1, i / fv) : 0;
    // 形：表 nf 点・裏 nf 点・ふち（表のふちと裏のふちの2列）
    const rim = []; for (let j = 0; j < fu; j++) rim.push(j); for (let i = 0; i < fv; i++) rim.push(i * W + fu); for (let j = fu; j > 0; j--) rim.push(fv * W + j); for (let i = fv; i > 0; i--) rim.push(i * W);
    const nr = rim.length, nt = nf * 2 + nr * 2, pos = new Float32Array(nt * 3), nor = new Float32Array(nt * 3), onr = new Float32Array(nt * 3), uv = new Float32Array(nt * 2), idx = [];
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) { const a = i * W + j, s = j / fu; uv[a * 2] = .01 + .48 * s; uv[(a + nf) * 2] = .51 + .48 * s; uv[a * 2 + 1] = uv[(a + nf) * 2 + 1] = 1 - (.005 + .99 * i / fv); }
    rim.forEach((a, k) => { for (const q of [0, 1]) { const b = nf * 2 + k + q * nr; uv[b * 2] = uv[a * 2]; uv[b * 2 + 1] = uv[a * 2 + 1]; } });
    for (let i = 0; i < fv; i++) for (let j = 0; j < fu; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c, nf + a, nf + c, nf + b, nf + b, nf + c, nf + d); }
    for (let k = 0; k < nr; k++) { const a = nf * 2 + k, b = nf * 2 + (k + 1) % nr, c = a + nr, d = b + nr; idx.push(a, c, b, b, c, d); }
    const geo = new T.BufferGeometry();
    for (const [k, a, m] of [['position', pos, 3], ['normal', nor, 3], ['onrm', onr, 3], ['uv', uv, 2]]) { const at = new T.BufferAttribute(a, m); if (m === 3) at.setUsage(T.DynamicDrawUsage); geo.setAttribute(k, at); }
    geo.setIndex(idx); geo.boundingSphere = new T.Sphere(new T.Vector3(0, .5, -.3), 1.9);   // なびいた形まで入る大きさ（毎コマ測らない）
    // 粗い点（体の座標）→ 細かい面。src は R（元の形）か、体の座標へもどした X。毎コマ動くので、決まった大きさの配列だけで計算する
    const flat = (B, st) => [new Int32Array(B.flatMap(([id]) => id.map(v => v * st))), new Float32Array(B.flatMap(([, w]) => w))], [ui, uw] = flat(BU, 3), [vi, vw] = flat(BV, nu * 3), Nm = new Float32Array(nf * 3), D1 = new T.Vector3();
    function normals(P) {   // 面の向き（となりの点どうしの差から）
      for (let i = 0; i < H; i++) { const c0 = max(0, i - 1) * W * 3, d0 = min(fv, i + 1) * W * 3, r = i * W * 3;
        for (let j = 0; j < W; j++) {
          const k = j * 3, a = r + max(0, j - 1) * 3, b = r + min(fu, j + 1) * 3, c = c0 + k, d = d0 + k;
          const x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[d] - P[c], y2 = P[d + 1] - P[c + 1], z2 = P[d + 2] - P[c + 2];
          const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2, l = 1 / (sqrt(x * x + y * y + z * z) || 1), q = r + k; Nm[q] = x * l; Nm[q + 1] = y * l; Nm[q + 2] = z * l;
        } }
    }
    function skin(src) {
      for (let i = 0, m = 0; i < H; i++) { const k = i * 4, a = vi[k], b = vi[k + 1], c = vi[k + 2], d = vi[k + 3], p = vw[k], q = vw[k + 1], r = vw[k + 2], s = vw[k + 3]; for (let j = 0; j < nu * 3; j++, m++) mid[m] = src[a + j] * p + src[b + j] * q + src[c + j] * r + src[d + j] * s; }
      for (let i = 0, m = 0; i < H; i++) { const o0 = i * nu * 3; for (let j = 0; j < W; j++) { const k = j * 4, a = o0 + ui[k], b = o0 + ui[k + 1], c = o0 + ui[k + 2], d = o0 + ui[k + 3], p = uw[k], q = uw[k + 1], r = uw[k + 2], s = uw[k + 3]; for (let e = 0; e < 3; e++, m++) F[m] = mid[a + e] * p + mid[b + e] * q + mid[c + e] * r + mid[d + e] * s; } }
      normals(F);
      if (o.fold) { for (let a = 0, k = 0; k < nf; k++) { const f = fold[k]; for (let c = 0; c < 3; c++, a++) F[a] += Nm[a] * f; } normals(F); }   // しわ：面の向きへ出し入れしてから、面の向きを測りなおす
      for (let a = 0, b = nf * 3; a < nf * 3; a++, b++) { const v = Nm[a]; pos[a] = F[a] + v * th; pos[b] = F[a] - v * th; nor[a] = onr[a] = v; nor[b] = onr[b] = -v; }
      // ふち：外へ向く（となりの内側の点から外への向き）。輪郭線はふちの角で割れないように、面の向きと外への向きを混ぜる
      for (let k = 0; k < nr; k++) {
        const a = rim[k], i = Math.floor(a / W), j = a % W, q = (clamp(i, 1, fv - 1) * W + clamp(j, 1, fu - 1)) * 3, A = a * 3; D1.set(F[A] - F[q], F[A + 1] - F[q + 1], F[A + 2] - F[q + 2]).normalize();
        for (const s of [0, 1]) { const b = (nf * 2 + k + s * nr) * 3, f = A + s * nf * 3;
          for (let c = 0; c < 3; c++) { const d = c ? c > 1 ? D1.z : D1.y : D1.x; pos[b + c] = pos[f + c]; nor[b + c] = d; onr[b + c] = onr[f + c] = nor[f + c] * .6 + d; } }
      }
      for (const k of ['position', 'normal', 'onrm']) geo.attributes[k].needsUpdate = true;
    }
    skin(R);
    const mesh = meshOf(geo, o.mat); let on = false, t = 0;
    const iT = new T.Matrix4(), iU = new T.Matrix4(), va = new T.Vector3(), ks = [], arm = [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]];
    for (let i = 0; i < nv; i++) ks.push(o.ks(i / (nv - 1)));
    const put = (E, a, out) => { const x = R[a], y = R[a + 1], z = R[a + 2]; out[a] = E[0] * x + E[4] * y + E[8] * z + E[12]; out[a + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; out[a + 2] = E[2] * x + E[6] * y + E[10] * z + E[14]; };
    function tick(dt, S) {
      const P = S.P, up = P.up; if (!(dt > 0)) return;
      for (const F of P.flips) F.hand.updateWorldMatrix(true, false);
      up.updateWorldMatrix(true, false);
      const Mu = up.matrixWorld.elements, Mt = P.torso.matrixWorld.elements;
      // 行き先（体についたときの場所）。上の方は頭の骨（首）に、下の方はお腹についていく
      G0.set(G); for (let i = 0; i < nv; i++) { const E = i < nv * .4 ? Mu : Mt; for (let j = 0; j < nu; j++) put(E, (i * nu + j) * 3, G); }
      const c = (nu >> 1) * 3;
      if (!on || hypot(G[c] - G0[c], G[c + 1] - G0[c + 1], G[c + 2] - G0[c + 2]) > 1.3) { G0.set(G); X.set(G); Vl.fill(0); on = true; }   // 始め・瞬間移動：体についた形から
      iT.copy(P.torso.matrixWorld).invert(); iU.copy(up.matrixWorld).invert();
      // ヒレ（体の座標の付け根と先）。布はいつもヒレのうしろを通る
      P.flips.forEach((F, i) => { const A = arm[i]; va.setFromMatrixPosition(F.pivot.matrixWorld).applyMatrix4(iT); A[0] = va.x; A[1] = va.y; A[2] = va.z; va.setFromMatrixPosition(F.hand.matrixWorld).applyMatrix4(iT); A[3] = va.x + (va.x - A[0]) * .12; A[4] = va.y + (va.y - A[1]) * .12; A[5] = va.z + (va.z - A[2]) * .12; });
      // 体が起きていれば 0。倒れた分だけ布が下へ引かれる（形 rest は、立っているときに重さとつり合った形）
      const ul = hypot(Mt[4], Mt[5], Mt[6]) || 1, gx = Mt[4] / ul * o.g, gy = (Mt[5] / ul - 1) * o.g, gz = Mt[6] / ul * o.g;
      const ns = max(1, Math.ceil(dt * 60 - .1)), h = dt / ns, fl = S.floor + .015;
      for (let s = 1; s <= ns; s++) {
        t += h; const q = s / ns;
        if (carry) for (let a = PN; a < n * 3; a++) X[a] += (G[a] - G0[a]) / ns * carry;   // 体の動きについてくる分
        O.set(X);
        for (let i = 0; i < nv; i++) {
          const v = i / (nv - 1), K = ks[i];
          for (let j = 0; j < nu; j++) {
            const a = (i * nu + j) * 3;
            if (i < pin) { for (let c = 0; c < 3; c++) X[a + c] = mix(G0[a + c], G[a + c], q); continue; }
            const fr = free / dt, bx = (G[a] - G0[a]) * fr, by = (G[a + 1] - G0[a + 1]) * fr, bz = (G[a + 2] - G0[a + 2]) * fr, sp = min(9, hypot(bx, by, bz));
            // 風：止まっていても少しゆれる。速いほど、上から下へ波が走る
            const wv = v * (o.idle * sin(t * 1.5 + j * .5 - i * .55) + sp * o.flap * sin(t * wave[0] + j * wave[1] - i * wave[2])), nx = Mt[8], ny = Mt[9], nz = Mt[10];
            const lim = sp > 0 ? min(1, 9 / (hypot(bx, by, bz) || 1)) : 1, dn = 1 + h * (o.kd + o.air);   // とても速いとき（吹き飛び）は、9 で頭打ち
            const f = (vel, g, b, w) => (vel + h * (K * g + o.kd * b + o.air * (b - b * lim) + w)) / dn;
            Vl[a] = f(Vl[a], mix(G0[a], G[a], q) - X[a], bx, gx + nx * wv); Vl[a + 1] = f(Vl[a + 1], mix(G0[a + 1], G[a + 1], q) - X[a + 1], by, gy + ny * wv); Vl[a + 2] = f(Vl[a + 2], mix(G0[a + 2], G[a + 2], q) - X[a + 2], bz, gz + nz * wv);
            X[a] += Vl[a] * h; X[a + 1] += Vl[a + 1] * h; X[a + 2] += Vl[a + 2] * h;
          }
        }
        for (let it = 0; it < 3; it++) for (let m = 0; m < LN; m++) {
          const A = LA[m], B = LB[m], pa = A < PN ? 0 : 1, pb = B < PN ? 0 : 1, w = pa + pb; if (!w) continue;
          const l = LL[m], k = LK[m], dx = X[B] - X[A], dy = X[B + 1] - X[A + 1], dz = X[B + 2] - X[A + 2], d = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, e = (d - l) / d * k / w;
          if (pa) { X[A] += dx * e; X[A + 1] += dy * e; X[A + 2] += dz * e; } if (pb) { X[B] -= dx * e; X[B + 1] -= dy * e; X[B + 2] -= dz * e; }
        }
        for (let i = pin; i < nv; i++) for (let j = 0; j < nu; j++) {
          const k = i * nu + j, a = k * 3, p = j * 3;
          { const dx = X[a] - X[p], dy = X[a + 1] - X[p + 1], dz = X[a + 2] - X[p + 2], d = hypot(dx, dy, dz), m = rope[k] * 1.04; if (d > m) { const e = m / d; X[a] = X[p] + dx * e; X[a + 1] = X[p + 1] + dy * e; X[a + 2] = X[p + 2] + dz * e; } }
          if (X[a + 1] < fl) X[a + 1] = fl;   // 床より下へ行かない
          // 体の中へ入らない（しっぽの所は うしろへふくらませる）・ヒレの前へ出ない（体の座標で）
          const inv = i < nv * .4 ? iU : iT, E = i < nv * .4 ? up.matrixWorld : P.torso.matrixWorld; va.set(X[a], X[a + 1], X[a + 2]).applyMatrix4(inv); let hit = false;
          if (va.y > 0 && va.y < 1.42) { const r = surfR(va.y) + o.gap + (va.z < 0 ? .25 * Math.exp(-((va.x / .2) ** 2) - ((va.y - .2) / .16) ** 2) : 0), dp = bodyDepth(va.y, va.z), z = va.z / dp, d = hypot(va.x, z); if (d < r) { const e = r / (d || 1e-6); va.x *= e; va.z = z * e * dp; hit = true; } }
          for (const A of arm) {
            const ex = A[3] - A[0], ey = A[4] - A[1], tt = clamp(((va.x - A[0]) * ex + (va.y - A[1]) * ey) / (ex * ex + ey * ey || 1e-6), 0, 1), d = hypot(va.x - A[0] - ex * tt, va.y - A[1] - ey * tt);
            if (d < o.arm) { const z = A[2] + (A[5] - A[2]) * tt - sqrt(o.arm * o.arm - d * d); if (va.z > z && va.z - z < .3) { va.z = z; hit = true; } }
          }
          if (hit) { va.applyMatrix4(E); X[a] = va.x; X[a + 1] = va.y; X[a + 2] = va.z; }
          for (let c = 0; c < 3; c++) Vl[a + c] = clamp((X[a + c] - O[a + c]) / h, -30, 30);
        }
      }
      const E = iU.elements; for (let a = 0; a < n * 3; a += 3) { const x = X[a], y = X[a + 1], z = X[a + 2]; Q[a] = E[0] * x + E[4] * y + E[8] * z + E[12]; Q[a + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; Q[a + 2] = E[2] * x + E[6] * y + E[10] * z + E[14]; }
      skin(Q);
    }
    return { mesh, tick, get pts() { return X; } };   // pts：点の場所（世界。テストが読む）
  }
  // 布の絵：左半分が表、右半分が裏。draw(x, W, H, 裏か) は 0〜W・0〜H に描く（上が布の上）
  const TX = {};
  function clothMat(key, draw, o) {
    if (TX[key]) return TX[key];
    const S = 512, c = document.createElement('canvas'); c.width = S * 2; c.height = S; const x = c.getContext('2d');
    for (const b of [0, 1]) { x.save(); x.beginPath(); x.rect(b * S, 0, S, S); x.clip(); x.translate(b * S, 0); draw(x, S, S, b); x.restore(); }
    const t = new T.CanvasTexture(c); t.anisotropy = 4;
    const m = toonMat(0xffffff, Object.assign({ map: t, shade: 0xc08a94 }, o)); SHARED.add(m); return TX[key] = m;
  }

  // ===== 王様の王冠 =====
  // 上へ少し開いた金の輪。8つの山が輪とひと続きの板（厚みあり・谷の底は平ら）。正面の山の下に赤い宝石、ほかの山の下に小さなひし形。下に細いふち
  function crown() {
    const N = 8, hv = .132, hp = .276, rb = .264, rt = .31, th = .032, y0 = 0, TILT = -.05, CZ = .02, pitch = PI * 2 / N;
    const r = y => rb + (rt - rb) * Math.pow(max(0, y) / hp, 1.1), sl = (rt - rb) / hp, nl = hypot(1, sl);
    const p = (a, y, d) => [sin(a) * (r(y) + d), y, cos(a) * (r(y) + d)], no = a => [sin(a) / nl, -sl / nl, cos(a) / nl], ni = a => [-sin(a) / nl, sl / nl, -cos(a) / nl];
    const cols = []; for (let i = 0; i < N; i++) for (const [d, h] of [[-2, hv], [-1, (hv + hp) / 2], [0, hp], [1, (hv + hp) / 2], [2, hv], [3, hv]]) cols.push([(i + d / 6) * pitch, h]);
    const X = Tris();
    cols.forEach(([a, h], i) => {
      const [b0, k] = cols[(i + 1) % cols.length], b = b0 < a ? b0 + PI * 2 : b0;
      // 外の面・内の面（内は暗い金）。谷の高さまでの輪と、その上の山
      X.quad(p(a, 0, 0), p(b, 0, 0), p(b, hv, 0), p(a, hv, 0), C.gold, [no(a), no(b), no(b), no(a)]);
      X.quad(p(b, 0, -th), p(a, 0, -th), p(a, hv, -th), p(b, hv, -th), C.goldD, [ni(b), ni(a), ni(a), ni(b)]);
      if (h > hv || k > hv) {
        X.quad(p(a, hv, 0), p(b, hv, 0), p(b, k, 0), p(a, h, 0), C.gold, [no(a), no(b), no(b), no(a)]);
        X.quad(p(b, hv, -th), p(a, hv, -th), p(a, h, -th), p(b, k, -th), C.goldD, [ni(b), ni(a), ni(a), ni(b)]);
      }
      X.quad(p(a, h, 0), p(b, k, 0), p(b, k, -th), p(a, h, -th), C.goldL);   // 板の厚み（明るい金）
    });
    const B = Bag().add(X.geo());
    // 下の細いふち（丸みのある輪）
    B.add(new T.LatheGeometry([[-.03, -.026], [.016, -.026], [.027, -.014], [.029, .02], [.02, .034], [-.004, .036]].map(([d, y]) => new T.Vector2(rb + d, y)), 48), C.goldR);
    // ふちの下の線：ふちの丸みが頭の面にもぐる所（向きごとにちがう）をさがして置く。頭の組は (0, 1.32, -.04)、王冠はその中で TILT だけかたむく
    { const P = [], D = [], Nn = [], cx = cos(TILT), sx = sin(TILT);
      for (let i = 0; i <= 48; i++) {
        const a = i / 48 * PI * 2, x = sin(a), z = cos(a), at0 = k => { const q = k < .74 ? [mix(.029, .027, k / .74), mix(.02, -.014, k / .74)] : [mix(.027, .016, (k - .74) / .26), mix(-.014, -.026, (k - .74) / .26)]; return [x * (rb + q[0]), q[1], z * (rb + q[0])]; };
        const out = v => { const y = 1.32 + y0 + v[1] * cx - v[2] * sx, w = CZ - .04 + v[1] * sx + v[2] * cx; return hypot(v[0], w / bodyDepth(y, w)) - surfR(y); };
        let k = 1; while (k > 0 && out(at0(k)) < .003) k -= .02;
        const q = at0(max(0, k)); P.push([q[0] + x * .006, q[1], q[2] + z * .006]); D.push([x * 1.1, -1, z * 1.1]); Nn.push([x, 0, z]);
      }
      B.add(inkLine(P, D, Nn, .03), C.ink); }
    // 宝石の台（金の輪）と、ほかの山の下のひし形
    const tilt = -Math.atan(sl), gy = .086;
    B.add(new T.TorusGeometry(.056, .011, 6, 22), C.goldL, at(0, gy, r(gy) + .004, tilt));
    const dia = Tris(), q = [[.03, 0, 0], [0, .035, 0], [-.03, 0, 0], [0, -.035, 0]], tip = [0, 0, .026];
    q.forEach((v, i) => dia.tri(v, q[(i + 1) % 4], tip, i < 2 ? C.goldL : C.goldR));
    const dg = dia.geo(); for (let i = 1; i < N; i++) { const a = i * pitch; B.add(dg.clone(), 0, new T.Matrix4().makeRotationY(a).multiply(at(0, gy, r(gy) - .002, tilt))); }
    const J = Bag().add(new T.SphereGeometry(.054, 18, 7, 0, PI * 2, 0, PI / 2).rotateX(PI / 2), C.ruby, at(0, gy, r(gy) + .004, tilt, 0, 0, 1, 1, .85));
    return { gold: B.geo(), gem: J.geo(), y: y0, z: CZ, tilt: TILT };
  }

  // ===== 勇者の赤マント =====
  // 首のうしろ半分に金の輪。前は折り重なった布が肩から胸へまわり、金の丸い留め具でとまる。うしろの布は横へ大きく広がり、すそは波うつ
  const CAPE = { ring: .945, end: 1.38, top: 1.86, bot: 1.34 };   // ring 輪の高さ・end 輪の端の角（うしろから）・top/bot 布の端の角（上・下）
  const neckY = b => CAPE.ring + .012 * (1 - cos(b)) / 2;   // 首の輪の高さ（b はうしろからの角）
  function capeRest(u, v) {
    const e = abs(u), tk = smooth(.72, .95, e), a = u * CAPE.top, y0 = neckY(a) - .015 - .03 * tk, t = onBody(PI - a, y0, .03 - .022 * tk), b = u * CAPE.bot, w = cos(2 * PI * u);   // tk：上の角は前の布の下へ入れる
    const x1 = .84 * sin(b) / sin(CAPE.bot) * (1 + .035 * w), z1 = -.2 - (.54 + .06 * w) * cos(b), y1 = .07 - .045 * w;   // すそ：まん中と両はしが下がって外へ、間（しわの谷）が上がって内へ
    const kx = mix(v, v * v, .45), kz = mix(mix(v, 1 - (1 - v) * (1 - v), .35), 1 - Math.pow(1 - v, 3.2), smooth(.55, 1, e));   // 端はすぐヒレのうしろへまわる
    return [mix(t[0], x1, kx), mix(y0, y1, v), mix(t[2], z1, kz)];
  }
  // 布の絵：濃い影のしわ（すそから上へとがる2つの三角・首の両はしから中へ流れるしわ）。お手本の背面の絵の形
  const capeDraw = c => (x, W, H, back) => {
    x.fillStyle = back ? c.in : c.red; x.fillRect(0, 0, W, H);
    const poly = (f, ...p) => { x.fillStyle = f; x.beginPath(); x.moveTo(p[0][0] * W, p[0][1] * H); for (const q of p.slice(1)) q.length > 2 ? x.quadraticCurveTo(q[0] * W, q[1] * H, q[2] * W, q[3] * H) : x.lineTo(q[0] * W, q[1] * H); x.closePath(); x.fill(); };
    const d = back ? c.inD : c.dark;
    poly(d, [.17, 1.01], [.2, .7, .285, .46], [.275, .75, .305, 1.01]);
    poly(d, [.63, 1.01], [.7, .72, .755, .47], [.755, .75, .785, 1.01]);
    if (back) { poly(d, [.42, 1.01], [.45, .6, .47, .3], [.47, .7, .53, 1.01]); return; }
    poly(d, [.03, 0], [.14, 0], [.2, .13, .37, .235], [.15, .17, .03, 0]);
    poly(d, [.15, .1], [.2, .33, .3, .47], [.24, .27, .2, .13]);
    poly(d, [.97, 0], [.87, 0], [.78, .16, .56, .3], [.83, .2, .97, 0]);
    poly(d, [.93, .06], [.9, .2, .8, .36], [.87, .2, .87, .07]);
    x.fillStyle = d; x.fillRect(0, 0, W, H * .035);   // 輪の下の影
  };
  function capeFront(c) {
    const inks = [];
    // 前の布：留め具（正面）から肩まで。幅の中に折り目の段（色のちがう帯）があり、肩に近いほど太い。体にそって貼りつき、ふちは体の中へ少し入れる
    const X = Tris(), NS = 22, band = [[-1, c.dark], [-.7, c.red], [-.3, c.dark], [-.17, c.red], [.3, c.dark], [.4, c.red], [1, 0]], th = CAPE.top - .06, yc = [.735, .737, .75, .772, .812, .868, .922, .944], hw = [.036, .062, .08, .088, .092, .09, .08, .066], bu = [.036, .042, .05, .058, .068, .08, .09, .074];
    const lerpA = (A, s) => { const f = s * (A.length - 1), i = min(A.length - 2, Math.floor(f)); return mix(A[i], A[i + 1], f - i); };
    const pt = (sd, s, j) => { const y = lerpA(yc, s) + j * lerpA(hw, s), out = -.014 + (lerpA(bu, s) + .014) * Math.pow(max(0, 1 - j * j), .5) + .011 * cos((j - .06) * 10.5) * (1 - j * j); return onBody(sd * s * th, y, out); };
    for (const sd of [-1, 1]) {
      const nn = (s, j) => { const e = .004, a = pt(sd, max(0, s - e), j), b = pt(sd, min(1, s + e), j), q = pt(sd, s, max(-1, j - .05)), r = pt(sd, s, min(1, j + .05)), v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new T.Vector3(r[0] - q[0], r[1] - q[1], r[2] - q[2])).multiplyScalar(sd).normalize(); return [v.x, v.y, v.z]; };
      for (let i = 0; i < NS; i++) for (let k = 0; k < band.length - 1; k++) {
        const s0 = i / NS, s1 = (i + 1) / NS, j0 = band[k][0], j1 = band[k + 1][0], P = [pt(sd, s0, j0), pt(sd, s1, j0), pt(sd, s1, j1), pt(sd, s0, j1)], Nn = [nn(s0, j0), nn(s1, j0), nn(s1, j1), nn(s0, j1)];
        if (sd > 0) X.quad(P[0], P[1], P[2], P[3], band[k][1], Nn); else X.quad(P[1], P[0], P[3], P[2], band[k][1], [Nn[1], Nn[0], Nn[3], Nn[2]]);
      }
      // 裏（体の側。品物だけを見るときのため）
      const bk = (s, j) => onBody(sd * s * th, lerpA(yc, s) + j * lerpA(hw, s), -.018), Q = (a, b, c0, d, c) => sd > 0 ? X.quad(a, b, c0, d, c) : X.quad(b, a, d, c0, c);
      for (let i = 0; i < NS; i++) {
        const s0 = i / NS, s1 = (i + 1) / NS; Q(bk(s1, -1), bk(s0, -1), bk(s0, 1), bk(s1, 1), c.in);
      }
      // 体に接する上下のふち線（布が体から出てくる所）
      for (const e of [1, -1]) {
        const P = [], D = [], Nn = [];
        for (let i = 0; i <= NS; i++) {
          // 布の面は band の折れ線なので、体の面から IN だけ出る所を、その折れ線の上で探す
          const a = i / NS, l = lerpA(yc, a), w = lerpA(hw, a), IN = e > 0 ? .003 : .008, ou = j => -.014 + (lerpA(bu, a) + .014) * sqrt(max(0, 1 - j * j)) + .011 * cos((j - .06) * 10.5) * (1 - j * j);
          const j1 = band[e > 0 ? band.length - 2 : 1][0], o1 = ou(j1), j = mix(e, j1, (IN + .014) / (o1 + .014)), y = l + j * w, A = onBody(sd * a * th, y, .008), B = onBody(sd * a * th, y + e * .02, .01), n = [sin(sd * a * th), 0, cos(sd * a * th)];
          P.push(A); D.push([B[0] - A[0], B[1] - A[1], B[2] - A[2]]); Nn.push(n);
        }
        inks.push(inkLine(P, D, Nn, .03));
      }
      // 肩の端のふた
      const m = onBody(sd * th, lerpA(yc, 1), -.02); for (let k = 0; k < band.length - 1; k++) { const a = pt(sd, 1, band[k][0]), b = pt(sd, 1, band[k + 1][0]); sd > 0 ? X.tri(a, m, b, c.dark) : X.tri(b, m, a, c.dark); }
    }
    const B = Bag().add(X.geo()); for (const g of inks) B.add(g, C.ink); return B.geo();
  }
  function capeGold() {
    // 首の輪：うしろ半分。断面は少し縦長の丸で、上の面に明るい帯。端は細くして前の布の下へ入れる
    const X = Tris(), NS = 28, K = 10, E = CAPE.end, tilt = .25;
    const ring = i => { const u = i / NS * 2 - 1, b = u * E, k = sqrt(max(0, 1 - Math.pow(abs(u), 10))) * .9 + .1, y = neckY(b), c = onBody(PI - b, y, .03 * smooth(0, .6, k)), sx = sin(b), sz = -cos(b), out = [];
      for (let j = 0; j < K; j++) { const q = j / K * PI * 2, o = cos(q) * .036 * k, h = sin(q) * .05 * k, o2 = o * cos(tilt) - h * sin(tilt), h2 = o * sin(tilt) + h * cos(tilt); const n = [cos(q) / .036, sin(q) / .05], nl = hypot(n[0], n[1]), no = (n[0] * cos(tilt) - n[1] * sin(tilt)) / nl, nh = (n[0] * sin(tilt) + n[1] * cos(tilt)) / nl; out.push([[c[0] + sx * o2, y + h2, c[2] + sz * o2], [sx * no, nh, sz * no]]); } return out; };
    for (let i = 0; i < NS; i++) { const A = ring(i), B = ring(i + 1); for (let j = 0; j < K; j++) { const k = (j + 1) % K; X.quad(A[j][0], A[k][0], B[k][0], B[j][0], j === 1 || j === 2 ? C.goldL : j >= 6 && j <= 8 ? C.goldD : C.gold, [A[j][1], A[k][1], B[k][1], B[j][1]]); } }
    const B = Bag().add(X.geo());
    // 留め具：太い輪の中に丸いふくらみ
    const y = .733, z = onBody(0, y, 0)[2] + .034, tl = -.1;
    B.add(new T.CylinderGeometry(.07, .074, .04, 24), C.goldD, at(0, y, z - .004, PI / 2 + tl));
    B.add(new T.TorusGeometry(.062, .0185, 8, 26), C.gold, at(0, y, z + .014, tl));
    B.add(new T.SphereGeometry(.047, 18, 10), C.goldL, at(0, y, z + .012, tl, 0, 0, 1, 1, .62));
    return B.geo();
  }
  const RED = { red: 0xda362e, dark: 0xa8292c, lite: 0xe34a3c, in: 0xa92a2d, inD: 0x861f26 };
  const BLUE = { red: 0x2f64ba, dark: 0x234a92, lite: 0x4078cc, in: 0x24488c, inD: 0x1b3870 };   // 騎士のマント（前からある装備。20種ができたら消す）
  const css = c => { const o = {}; for (const k in c) o[k] = '#' + c[k].toString(16).padStart(6, '0'); return o; };
  const GEO = {}, once = (k, f) => GEO[k] || (GEO[k] = f());
  const cape = (key, col) => () => {
    const g = new T.Group();
    const cl = Cloth({ nu: 9, nv: 7, fu: 32, fv: 16, th: .022, rest: capeRest, mat: clothMat(key, capeDraw(css(col))),
      fold: (u, v) => .02 * smooth(.25, 1, v) * cos(6 * PI * u) + .012 * smooth(0, .3, v) * (1 - v) * cos(8 * PI * u),
      // 厚くて重い布：体といっしょに動き、すそだけが少しおくれてついてくる（作者 2026-12-24「シルクのように軽すぎ。マントはそんなには動かない」）
      ks: v => mix(170, 30, Math.pow(v, .6)), kd: 5.5, air: 4, g: 9, idle: .16, flap: .3, wave: [5, .25, .4], carry: .7, bend: .12, gap: .045, arm: .15 });
    g.add(cl.mesh, meshOf(once('front-' + key, () => capeFront(col)), M.cloth()), meshOf(once('capeGold', capeGold), M.gold()));
    return { parts: { up: g }, cloth: [cl], tick: cl.tick };
  };

  // ----- レシピ：id → 形を作る関数 -----
  const HEAD = {
    crown() { const s = once('crown', crown), g = new T.Group(); g.position.set(0, s.y, s.z); g.rotation.x = s.tilt; g.add(meshOf(s.gold, M.gold()), meshOf(s.gem, M.gem(), false)); return { parts: { head: g } }; },
  };
  const BODY = { cape: cape('red', RED), kcape: cape('blue', BLUE) };
  return {
    has: (kind, id) => !!(kind === 'head' ? HEAD : BODY)[id],
    build: (kind, id) => (kind === 'head' ? HEAD : BODY)[id](),
  };
};
