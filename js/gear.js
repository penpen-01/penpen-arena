// ペンペン ジオラマバトルアリーナ：頭と体の装備の部品キット（仕様は docs/gear.md。お手本の絵は docs/mockups/gear/）
// 武器の js/weapons.js と同じやり方：装備ごとの「レシピ」が形を作り、材質ごとに1つの形にまとめて返す
// 座標：ペンペンの体（torso）と同じ。+z が前、右のヒレが -x、高さ 0 が体の底、1.42 が頭のてっぺん。頭の物だけは頭の組（P.head。高さ 1.32）の座標
// build(id) が返す物：{ parts: { head | up | … : 付ける形 }, tick(dt, S) }。動く所のない装備は tick なし
//   S（体のようす。game.js の Fighter.gearTick が作る）：P ペンペンの組・t 時計・floor 足もとの床の高さ・v 横の速さ（なめらかにした値）・air 空中にいるか（0〜1）・fly 飛行／ホバリングの強さ（0〜1。しくみはまだないので 0）
window.GearKit = function (L) {
  const { THREE: T, toonMat, outlineNormals, outlineM, SHARED, surfR, bodyDepth, lite } = L;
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
    felt: () => mat('felt', { shade: 0xa49cb8 }),                                  // つやのない物（帽子の布・革）
    steel: () => mat('steel', { shade: 0x9aa6c6, gloss: .7 }),                      // 銀
    armor: () => mat('armor', { shade: 0xa09fb8, gloss: .75 }),                     // 銀・金・黒をまとめて1回で描く金物（鎧・キャタピラ）
    smoke: () => mat('smoke', { shade: 0xb8c0d4 }),
    feather: () => mat('feather', { shade: 0xb4c0e0 }),                             // 白い羽
    // 炎：正面を向いた所ほど白い（中が明るく、ふちが青い）。先ほど横にゆれる
    flame: () => { if (!MC.flame) { MC.flame = new T.ShaderMaterial({ uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uT: { value: 0 } }]), fog: true,
      vertexShader: 'uniform float uT; varying vec3 vN, vV;\n#include <fog_pars_vertex>\nvoid main() { vec3 p = position; float k = clamp(-p.y * 3.0, 0.0, 1.0); p.x += k * .014 * sin(uT * 29.0 + p.y * 9.0 + position.x * 7.0); p.z += k * .014 * sin(uT * 35.0 + p.y * 8.0); vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); vN = normalMatrix * normal; vV = -mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: 'varying vec3 vN, vV;\n#include <fog_pars_fragment>\nvoid main() { float f = abs(dot(normalize(vN), normalize(vV))); vec3 c = f > .86 ? vec3(.86, .99, 1.0) : f > .55 ? vec3(.45, .80, .96) : vec3(.22, .60, .92); gl_FragColor = vec4(c, 1.0);\n#include <fog_fragment>\n}' }); SHARED.add(MC.flame); } return MC.flame; },
    glass: () => mat('glass', { shade: 0x9fb0dc, gloss: 1 }),                       // 青い石・レンズ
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
      n: () => pos.length / 3,   // 今までに足した点の数（あとで動かす所のしるし）
      geo() {
        const g = new T.BufferGeometry();
        for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['tcol', col, 3], ['onrm', onr, 3], ['uv', new Float32Array(pos.length / 3 * 2), 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
        g.computeBoundingSphere(); SHARED.add(g); return g;
      },
    };
    return B;
  }
  const meshOf = (geo, m, shadow = true) => { const me = new T.Mesh(geo, m), o = new T.Mesh(geo, outlineM); o.userData.ol = true; me.castShadow = shadow; if (shadow) lite(me); me.add(o); return me; };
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
  //   wave 走るときの波 [速さ, 横のずれ, 縦のずれ]（flap が大きさ）・wn 波を布の面の向きへ・cut(u) 列ごとの長さの割合（先の切れこみ）・neck 首についていく段の割合・mir 絵を左右対称に使う・over ヒレの上にかぶさる（押し出す半径）・ph 波のずれ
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
    const cut = o.cut || (() => 1), CU = []; for (let j = 0; j <= fu; j++) CU.push(cut(j / fu * 2 - 1));   // 列ごとの長さの割合（先の切れこみ）
    const basis = (at, k) => { const out = []; for (const q of at) {
      const s = q * (k - 1), b = min(k - 2, Math.floor(s)), t = s - b, t2 = t * t, t3 = t2 * t, w = [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2], id = [b - 1, b, b + 1, b + 2];
      if (id[0] < 0) { w[1] += 2 * w[0]; w[2] -= w[0]; id[0] = b; w[0] = 0; } if (id[3] > k - 1) { w[2] += 2 * w[3]; w[1] -= w[3]; id[3] = b; w[3] = 0; }
      out.push([id, w]); } return out; };
    const BU = basis(CU.map((_, j) => j / fu), nu), VA = []; for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) VA.push(i / fv * CU[j]);
    const BV = basis(VA, nv), F = new Float32Array(nf * 3), mid = new Float32Array(nv * W * 3), fold = new Float32Array(nf);
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) fold[i * W + j] = o.fold ? o.fold(j / fu * 2 - 1, VA[i * W + j]) : 0;
    // 形：表 nf 点・裏 nf 点・ふち（表のふちと裏のふちの2列）
    const rim = []; for (let j = 0; j < fu; j++) rim.push(j); for (let i = 0; i < fv; i++) rim.push(i * W + fu); for (let j = fu; j > 0; j--) rim.push(fv * W + j); for (let i = fv; i > 0; i--) rim.push(i * W);
    const nr = rim.length, nt = nf * 2 + nr * 2, pos = new Float32Array(nt * 3), nor = new Float32Array(nt * 3), onr = new Float32Array(nt * 3), uv = new Float32Array(nt * 2), idx = [];
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) { const a = i * W + j, s = o.mir ? abs(j / fu * 2 - 1) : j / fu; uv[a * 2] = .01 + .48 * s; uv[(a + nf) * 2] = .51 + .48 * s; uv[a * 2 + 1] = uv[(a + nf) * 2 + 1] = 1 - (.005 + .99 * VA[a]); }
    rim.forEach((a, k) => { for (const q of [0, 1]) { const b = nf * 2 + k + q * nr; uv[b * 2] = uv[a * 2]; uv[b * 2 + 1] = uv[a * 2 + 1]; } });
    for (let i = 0; i < fv; i++) for (let j = 0; j < fu; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c, nf + a, nf + c, nf + b, nf + b, nf + c, nf + d); }
    for (let k = 0; k < nr; k++) { const a = nf * 2 + k, b = nf * 2 + (k + 1) % nr, c = a + nr, d = b + nr; idx.push(a, c, b, b, c, d); }
    const geo = new T.BufferGeometry();
    for (const [k, a, m] of [['position', pos, 3], ['normal', nor, 3], ['onrm', onr, 3], ['uv', uv, 2]]) { const at = new T.BufferAttribute(a, m); if (m === 3) at.setUsage(T.DynamicDrawUsage); geo.setAttribute(k, at); }
    geo.setIndex(idx); geo.boundingSphere = new T.Sphere(new T.Vector3(0, .5, -.3), 1.9);   // なびいた形まで入る大きさ（毎コマ測らない）
    // 粗い点（体の座標）→ 細かい面。src は R（元の形）か、体の座標へもどした X。毎コマ動くので、決まった大きさの配列だけで計算する
    const flat = (B, st) => [new Int32Array(B.flatMap(([id]) => id.map(v => v * st))), new Float32Array(B.flatMap(([, w]) => w))], [ui, uw] = flat(BU, 3), [vi, vw] = flat(BV, W * 3), Nm = new Float32Array(nf * 3), D1 = new T.Vector3(), D2 = new T.Vector3();
    function normals(P) {   // 面の向き（となりの点どうしの差から）
      for (let i = 0; i < H; i++) { const c0 = max(0, i - 1) * W * 3, d0 = min(fv, i + 1) * W * 3, r = i * W * 3;
        for (let j = 0; j < W; j++) {
          const k = j * 3, a = r + max(0, j - 1) * 3, b = r + min(fu, j + 1) * 3, c = c0 + k, d = d0 + k;
          const x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[d] - P[c], y2 = P[d + 1] - P[c + 1], z2 = P[d + 2] - P[c + 2];
          const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2, l = 1 / (sqrt(x * x + y * y + z * z) || 1), q = r + k; Nm[q] = x * l; Nm[q + 1] = y * l; Nm[q + 2] = z * l;
        } }
    }
    function skin(src) {
      for (let i = 0, m = 0; i < nv; i++) { const o0 = i * nu * 3; for (let j = 0; j < W; j++) { const k = j * 4, a = o0 + ui[k], b = o0 + ui[k + 1], c = o0 + ui[k + 2], d = o0 + ui[k + 3], p = uw[k], q = uw[k + 1], r = uw[k + 2], s = uw[k + 3]; for (let e = 0; e < 3; e++, m++) mid[m] = src[a + e] * p + src[b + e] * q + src[c + e] * r + src[d + e] * s; } }
      for (let i = 0, m = 0, k = 0; i < H; i++) for (let j = 0; j < W; j++, k += 4) { const o0 = j * 3, a = o0 + vi[k], b = o0 + vi[k + 1], c = o0 + vi[k + 2], d = o0 + vi[k + 3], p = vw[k], q = vw[k + 1], r = vw[k + 2], s = vw[k + 3]; for (let e = 0; e < 3; e++, m++) F[m] = mid[a + e] * p + mid[b + e] * q + mid[c + e] * r + mid[d + e] * s; }
      normals(F);
      if (o.fold) { for (let a = 0, k = 0; k < nf; k++) { const f = fold[k]; for (let c = 0; c < 3; c++, a++) F[a] += Nm[a] * f; } normals(F); }   // しわ：面の向きへ出し入れしてから、面の向きを測りなおす
      for (let a = 0, b = nf * 3; a < nf * 3; a++, b++) { const v = Nm[a]; pos[a] = F[a] + v * th; pos[b] = F[a] - v * th; nor[a] = onr[a] = v; nor[b] = onr[b] = -v; }
      // ふち：外へ向く（となりの内側の点から外への向き）。輪郭線はふちの角で割れないように、面の向きと外への向きを混ぜる
      for (let k = 0; k < nr; k++) {
        const a = rim[k], i = Math.floor(a / W), j = a % W, q = (clamp(i, 1, fv - 1) * W + clamp(j, 1, fu - 1)) * 3, A = a * 3; D1.set(F[A] - F[q], F[A + 1] - F[q + 1], F[A + 2] - F[q + 2]).normalize();
        if (o.cut) { const b = rim[(k + 1) % nr] * 3, c = rim[(k + nr - 1) % nr] * 3, x = F[b] - F[c], y = F[b + 1] - F[c + 1], z = F[b + 2] - F[c + 2]; D2.set(y * Nm[A + 2] - z * Nm[A + 1], z * Nm[A] - x * Nm[A + 2], x * Nm[A + 1] - y * Nm[A]).normalize(); D1.multiplyScalar(.3).add(D2).normalize(); }   // 切れこみ：ふちの線に直角な向き
        for (const s of [0, 1]) { const b = (nf * 2 + k + s * nr) * 3, f = A + s * nf * 3;
          for (let c = 0; c < 3; c++) { const d = c ? c > 1 ? D1.z : D1.y : D1.x; pos[b + c] = pos[f + c]; nor[b + c] = d; onr[b + c] = onr[f + c] = nor[f + c] * .6 + d; } }
      }
      for (const k of ['position', 'normal', 'onrm']) geo.attributes[k].needsUpdate = true;
    }
    skin(R);
    const mesh = meshOf(geo, o.mat); let on = false, t = o.ph || 0; const gapF = fn(o.gap); const HN = nv * (o.neck === undefined ? .4 : o.neck);   // 上から HN 段目までは首（頭の骨）についていく
    const iT = new T.Matrix4(), iU = new T.Matrix4(), va = new T.Vector3(), ks = [], arm = [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]];
    for (let i = 0; i < nv; i++) ks.push(o.ks(i / (nv - 1)));
    const put = (E, a, out) => { const x = R[a], y = R[a + 1], z = R[a + 2]; out[a] = E[0] * x + E[4] * y + E[8] * z + E[12]; out[a + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; out[a + 2] = E[2] * x + E[6] * y + E[10] * z + E[14]; };
    // その点の布の面の向き（wn：波を布の面の向きへ走らせる。なびく向きが決まっていない尾で使う）
    const wq = [0, 0, 1], nrmAt = (i, j) => { const a = (i * nu + max(0, j - 1)) * 3, b = (i * nu + min(nu - 1, j + 1)) * 3, c = (max(0, i - 1) * nu + j) * 3, d = (min(nv - 1, i + 1) * nu + j) * 3, x1 = X[b] - X[a], y1 = X[b + 1] - X[a + 1], z1 = X[b + 2] - X[a + 2], x2 = X[d] - X[c], y2 = X[d + 1] - X[c + 1], z2 = X[d + 2] - X[c + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2, l = hypot(x, y, z) || 1; wq[0] = x / l; wq[1] = y / l; wq[2] = z / l; return true; };
    function tick(dt, S) {
      const P = S.P, up = P.ub || P.up; if (!(dt > 0)) return;
      for (const F of P.flips) F.hand.updateWorldMatrix(true, false);
      up.updateWorldMatrix(true, false);
      const Mu = up.matrixWorld.elements, Mt = P.torso.matrixWorld.elements;
      // 行き先（体についたときの場所）。上の方は頭の骨（首）に、下の方はお腹についていく
      G0.set(G); for (let i = 0; i < nv; i++) { const E = i < HN ? Mu : Mt; for (let j = 0; j < nu; j++) put(E, (i * nu + j) * 3, G); }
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
            const wv = v * (o.idle * sin(t * 1.5 + j * .5 - i * .55) + sp * o.flap * sin(t * wave[0] + j * wave[1] - i * wave[2])), fc = o.wn && nrmAt(i, j), nx = fc ? wq[0] : Mt[8], ny = fc ? wq[1] : Mt[9], nz = fc ? wq[2] : Mt[10];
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
          const inv = i < HN ? iU : iT, E = i < HN ? up.matrixWorld : P.torso.matrixWorld; va.set(X[a], X[a + 1], X[a + 2]).applyMatrix4(inv); let hit = false;
          if (va.y > 0 && va.y < 1.42) { const r = surfR(va.y) + gapF(va.y, va.z) + (va.z < 0 ? .25 * Math.exp(-((va.x / .2) ** 2) - ((va.y - .2) / .16) ** 2) : 0), dp = bodyDepth(va.y, va.z), z = va.z / dp, d = hypot(va.x, z); if (d < r) { const e = r / (d || 1e-6); va.x *= e; va.z = z * e * dp; hit = true; } }
          if (o.over) for (const A of arm) {   // 肩のケープ：ヒレ（袖）の外がわへ押し出す。まよったら上と外へ
            const ex = A[3] - A[0], ey = A[4] - A[1], ez = A[5] - A[2], tt = clamp(((va.x - A[0]) * ex + (va.y - A[1]) * ey + (va.z - A[2]) * ez) / (ex * ex + ey * ey + ez * ez || 1e-6), 0, 1), dx = va.x - A[0] - ex * tt, dy = va.y - A[1] - ey * tt, dz = va.z - A[2] - ez * tt, d = hypot(dx, dy, dz), R0 = o.over * mix(.55, 1, min(1, tt * 2));
            if (d < R0) { const x = dx + (A[0] > 0 ? .04 : -.04), y = dy + .05, l = hypot(x, y, dz) || 1; va.x += x / l * (R0 - d); va.y += y / l * (R0 - d); va.z += dz / l * (R0 - d); hit = true; }
          } else for (const A of arm) {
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
  function clothMat(key, draw, o, SW = 512, S = 512) {
    if (TX[key]) return TX[key];
    const c = document.createElement('canvas'); c.width = SW * 2; c.height = S; const x = c.getContext('2d');
    for (const b of [0, 1]) { x.save(); x.beginPath(); x.rect(b * SW, 0, SW, S); x.clip(); x.translate(b * SW, 0); draw(x, SW, S, b); x.restore(); }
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

  // ===== かぶる物の部品（座標は体 torso と同じ。角 a は正面 0・ペンペンの左（+x）がプラス） =====
  const ZS = .967, ang = (a, r, y) => [sin(a) * r, y, cos(a) * r * ZS], fn = v => typeof v === 'function' ? v : () => v;
  // 曲がった面：f(u, v)（0〜1）を nu×nv に分ける。u が角の増える向き・v が上へ なら、外を向く
  function surf(X, f, nu, nv, col) {
    const e = 1e-3, cv = fn(col), P = [], N = [];
    const nm = (u, v) => { const u0 = max(0, u - e), u1 = min(1, u + e), v0 = max(0, v - e), v1 = min(1, v + e), a = f(u0, v), b = f(u1, v), c = f(u, v0), d = f(u, v1), p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = hypot(n[0], n[1], n[2]); return l < 1e-10 ? (v > .5 ? nm(u, v - .03) : nm(u, v + .03)) : [n[0] / l, n[1] / l, n[2] / l]; };
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(f(i / nu, j / nv)); N.push(nm(i / nu, j / nv)); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; X.quad(P[a], P[b], P[b + 1], P[a + 1], cv((i + .5) / nu, (j + .5) / nv), [N[a], N[b], N[b + 1], N[a + 1]]); }
    return X;
  }
  // 輪のふち線：角 a0〜a1 にそって、p(a) の点から d（半径の向き, 上）へ線の太さだけはみ出す。n は面の外の向き（同じ書き方）
  function rim(B, seg, p, d, n, o) { const { h = .018, a0 = 0, a1 = PI * 2 } = o || {}, P = [], D = [], Nn = []; for (let i = 0; i <= seg; i++) { const a = mix(a0, a1, i / seg), x = sin(a), z = cos(a); P.push(p(a)); D.push([x * d[0], d[1], z * d[0]]); Nn.push([x * n[0], n[1], z * n[0]]); } B.add(inkLine(P, D, Nn, h), C.ink); }
  // 帯：外の面・上下のふち（厚み）・ふち線。R(a, v) 外の半径、y0(a)・y1(a) 下と上
  function hoop(B, R, y0, y1, o) {
    const { seg = 36, a0 = 0, a1 = PI * 2, th = .02, col, lip = col, nv = 1, ink = 1, inner } = o, f0 = fn(y0), f1 = fn(y1), X = Tris(), A = u => mix(a0, a1, u), p = (a, v, d) => ang(a, R(a, v) - d, mix(f0(a), f1(a), v)), open = a1 - a0 < 6;
    surf(X, (u, v) => p(A(u), v, 0), seg, nv, col); surf(X, (u, v) => p(A(u), 1, v * th), seg, 1, lip); surf(X, (u, v) => p(A(u), 0, (1 - v) * th), seg, 1, lip);
    if (inner) surf(X, (u, v) => p(A(1 - u), v, th), seg, nv, inner);
    if (open) for (const [a, s] of [[a0, 0], [a1, 1]]) surf(X, (u, v) => p(a, v, s ? th * u : th * (1 - u)), 1, nv, lip);
    B.add(X.geo());
    if (ink) for (const v of [0, 1]) { const P = [], D = [], N = []; for (let i = 0; i <= seg; i++) { const a = A(i / seg), q = p(a, v, .003), w = p(a, v ? .7 : .3, .003); P.push(q); D.push([q[0] - w[0], q[1] - w[1], q[2] - w[2]]); N.push([sin(a), 0, cos(a)]); } B.add(inkLine(P, D, N, .012), C.ink); }   // 上下のふち線（面の傾きにそわせる）
    if (open && ink) for (const [a, s] of [[a0, -1], [a1, 1]]) { const P = [0, 1].map(v => p(a, v, .002)), D = [s * cos(a), 0, -s * sin(a)], N = [sin(a), 0, cos(a)]; B.add(inkLine(P, [D, D], [N, N], .01), C.ink); }
  }
  // 置き場所：点 o に、前 f・上 u の向きの小さな座標を作る。m(x 右, y 上, d 前) → 場所
  function place(o, f, u) {
    const F = new T.Vector3(...f).normalize(), Rr = new T.Vector3(...(u || [0, 1, 0])).cross(F).normalize(), U = F.clone().cross(Rr);
    const m = (x, y, d) => [o[0] + Rr.x * x + U.x * y + F.x * d, o[1] + Rr.y * x + U.y * y + F.y * d, o[2] + Rr.z * x + U.z * y + F.z * d]; m.f = [F.x, F.y, F.z]; return m;
  }
  const face = (a, r, y, yaw = a, tilt = 0) => place(ang(a, r, y), [sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt)]);
  const ngon = (r, n = 8, a0 = PI / 8) => Array.from({ length: n }, (_, i) => [cos(a0 + i / n * PI * 2) * r, sin(a0 + i / n * PI * 2) * r]);
  // 形 pts のまわりのふち線（奥行き d の所）
  function around(B, pts, m, d) {
    const n = pts.length, P = [], D = [], N = [];
    for (let k = 0; k <= n; k++) { const a = pts[(k + n - 1) % n], p = pts[k % n], b = pts[(k + 1) % n], e = [p[0] - a[0], p[1] - a[1]], g = [b[0] - p[0], b[1] - p[1]], le = hypot(...e) || 1, lg = hypot(...g) || 1, x = e[1] / le + g[1] / lg, y = -e[0] / le - g[0] / lg, l = hypot(x, y) || 1, o0 = m(p[0], p[1], d), o1 = m(p[0] + x / l, p[1] + y / l, d); P.push(o0); D.push([o1[0] - o0[0], o1[1] - o0[1], o1[2] - o0[2]]); N.push(m.f); }
    B.add(inkLine(P, D, N, .008), C.ink);
  }
  // 板：2D の形 pts（前から見て左回り）を d0 から d1 まで押し出す。c は中心（前の面をここから扇形にはる）・ink でまわりの線・apex でまん中が高い形・cut で谷のある形も正しく切る（扇形だと谷の三角が裏返って黒い線が出る）
  function plate(B, pts, m, d0, d1, col, side, o) {
    const { c = [0, 0], ink = 1, back, apex = 0, hole, cut } = o || {}, X = Tris(), n = pts.length, cf = Array.isArray(col) ? i => col[i % col.length] : () => col;
    if (cut) T.ShapeUtils.triangulateShape(pts.map(p => new T.Vector2(p[0], p[1])), []).forEach(f => X.tri(...f.map(i => m(pts[i][0], pts[i][1], d1)), col));
    pts.forEach((p, i) => { const q = pts[(i + 1) % n], a1 = m(p[0], p[1], d1), b1 = m(q[0], q[1], d1), a0 = m(p[0], p[1], d0), b0 = m(q[0], q[1], d0);
      if (!hole && !cut) X.tri(m(c[0], c[1], d1 + apex), a1, b1, cf(i)); if (side !== null) X.quad(a0, b0, b1, a1, side); if (back) X.tri(m(c[0], c[1], d0 - apex), b0, a0, back); });
    B.add(X.geo());
    if (ink) around(B, pts, m, d0 + (d1 - d0) * .35);
  }
  // 丸い筒：半径 r、奥 d0 から前 d1 まで。前の面は半径 r2 まで（0 ならふさぐ）。横はなめらかな面
  function drum(B, m, r, d0, d1, col, side, o) {
    const { n = 18, r2 = 0, back, ink = 1, wall } = o || {}, X = Tris(), t = i => i / n * PI * 2, V = (i, q, d) => m(cos(t(i)) * q, sin(t(i)) * q, d), z = m(0, 0, 0), dir = (i, k) => { const p = V(i, k, 0); return [p[0] - z[0], p[1] - z[1], p[2] - z[2]]; };
    for (let i = 0; i < n; i++) {
      const j = i + 1, a = dir(i, 1), b = dir(j, 1); X.quad(V(i, r, d0), V(j, r, d0), V(j, r, d1), V(i, r, d1), side, [a, b, b, a]);
      if (r2) X.quad(V(i, r, d1), V(j, r, d1), V(j, r2, d1), V(i, r2, d1), col); else X.tri(m(0, 0, d1), V(i, r, d1), V(j, r, d1), col);
      if (back) X.tri(m(0, 0, d0), V(j, r, d0), V(i, r, d0), back);
      if (wall !== undefined) { const c = dir(i, -1), e = dir(j, -1); X.quad(V(j, r2, wall), V(i, r2, wall), V(i, r2, d1), V(j, r2, d1), side, [e, c, c, e]); }   // 内側の壁（奥 wall まで）
    }
    B.add(X.geo());
    if (ink) { const P = [], D = [], N = []; for (let i = 0; i <= n; i++) { P.push(V(i, r, mix(d0, d1, .35))); D.push(dir(i, 1)); N.push(m.f); } B.add(inkLine(P, D, N, .008), C.ink); }
  }
  // 丸い枠のレンズ（2026-12-24 作者「八角でなく丸でいい」）：steps [外の半径, 奥, 前, 前の色, 横の色] を重ね、いちばん前の段の中に、少し奥まったレンズ（材質が別なので J へ）
  function lens(B, J, m, steps, ri, dep, cl, o) {
    const { n = 18, hi = [] } = o || {}, L = steps.length - 1, Y = Tris(), q = i => { const t = i / n * PI * 2; return m(cos(t) * ri, sin(t) * ri, dep); };
    steps.forEach((s, k) => drum(B, m, s[0], s[1], s[2], s[3], s[4], { n, r2: k < L ? steps[k + 1][0] - .004 : ri, back: k ? null : s[4], wall: k < L ? undefined : dep }));
    for (let i = 0; i < n; i++) Y.tri(m(0, 0, dep), q(i), q(i + 1), cl);
    for (const [pts, col] of hi) for (let i = 1; i < pts.length - 1; i++) Y.tri(...[pts[0], pts[i], pts[i + 1]].map(p => m(p[0], p[1], dep + .003)), col);
    J.add(Y.geo());
  }
  // 革ひも：点 P をつなぐ帯（N 外の向き・幅 w・厚み t）。左右のふち線つき
  function strap(B, P, N, w, t, col, side) {
    const X = Tris(), n = P.length, nz = v => { const l = hypot(...v) || 1; return v.map(x => x / l); }; N = N.map(nz);
    const W = P.map((_, i) => { const a = P[max(0, i - 1)], b = P[min(n - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], u = N[i]; return nz([u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]]); });
    const q = (i, s, h) => P[i].map((v, k) => v + W[i][k] * s * w / 2 + N[i][k] * h);
    for (let i = 0; i < n - 1; i++) { const j = i + 1; X.quad(q(i, -1, t), q(j, -1, t), q(j, 1, t), q(i, 1, t), col, [N[i], N[j], N[j], N[i]]); X.quad(q(i, 1, t), q(j, 1, t), q(j, 1, 0), q(i, 1, 0), side); X.quad(q(i, -1, 0), q(j, -1, 0), q(j, -1, t), q(i, -1, t), side); }
    B.add(X.geo()); for (const s of [-1, 1]) B.add(inkLine(P.map((_, i) => q(i, s, t * .6)), W.map(v => v.map(x => x * s)), N, .008), C.ink);
  }
  const oval = (x, y, a, b, r = .6, n = 8) => Array.from({ length: n }, (_, i) => { const t = i / n * PI * 2, u = cos(t) * a, v = sin(t) * b; return [x + u * cos(r) - v * sin(r), y + u * sin(r) + v * cos(r)]; });
  // 鋲：半分の玉と、まわりの黒い輪
  function rivet(B, m, r, col, n = 8) {
    const X = Tris(), p = (i, k) => { const t = i / n * PI * 2, q = [1, .72, 0][k] * r; return m(cos(t) * q, sin(t) * q, [0, .62, .9][k] * r); };
    for (let i = 0; i < n; i++) { X.quad(p(i, 0), p(i + 1, 0), p(i + 1, 1), p(i, 1), col); X.tri(p(i, 1), p(i + 1, 1), p(i, 2), col); const t0 = i / n * PI * 2, t1 = (i + 1) / n * PI * 2, R = r + .0045; X.tri(m(0, 0, .002), m(cos(t0) * R, sin(t0) * R, .002), m(cos(t1) * R, sin(t1) * R, .002), C.ink); }
    B.add(X.geo());
  }
  // 数の並び K[i] をなめらかにつなぐ（t 0〜1）
  const crv = (K, t) => { const s = clamp(t, 0, 1) * (K.length - 1), i = min(K.length - 2, Math.floor(s)), k = s - i, a = K[max(0, i - 1)], b = K[i], c = K[i + 1], d = K[min(K.length - 1, i + 2)]; return b.map((_, j) => b[j] + .5 * k * (c[j] - a[j] + k * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + k * (3 * (b[j] - c[j]) + d[j] - a[j])))); };
  // 曲がった筒：K の1行が [x, y, z, 半径, かたむき（上から +x の向きへ）]。s = -1 で左右を反対に。f = lin なら折れ線（角ばった折れ目）
  const lin = (K, t) => { const s = clamp(t, 0, 1) * (K.length - 1), i = min(K.length - 2, Math.floor(s)); return K[i].map((v, j) => mix(v, K[i + 1][j], s - i)); };
  const tubeF = (K, s = 1, f = crv) => (u, v) => { const [x, y, z, r, q] = f(K, v), a = (s > 0 ? u : 1 - u) * PI * 2, e = sin(a) * max(0, r); return [s * (x + cos(q) * e), y - sin(q) * e, z + cos(a) * max(0, r) * ZS]; };
  // ペンペンマーク：お腹のチューリップと同じ線（本体の TULIP。作者のイラストをなぞった点）。高さ 1・中心が原点・前から見て左回り
  const MARK = (() => { const T0 = L.TULIP.map(([x, y]) => [x / .2772, (y - .3798) / .2772]); return T0.slice().reverse().concat(T0.slice(1, -1).map(([x, y]) => [-x, y])); })();
  // 頭の組（高さ 1.32・少しうしろ）の中に、体の座標のまま置くための組
  const onHead = (...ms) => { const g = new T.Group(); g.position.set(0, -1.32, .04); g.add(...ms); return g; };
  const G = { gold: 0xdcae52, goldL: 0xf6d888, goldD: 0x9a7338 };   // 絵の くすんだ金（王冠の金より茶色い）

  // 鉢のへこみ：自分のツノの根元が鉢にうまらないように、ツノの所だけ少しへこませる（頭の面よりは外）
  const dent = (a, y, r) => { const w = abs(a > PI ? a - PI * 2 : a); return max(surfR(y) + .006, r - .032 * Math.exp(-(((w - .85) / .3) ** 2)) * smooth(1.45, 1.33, y)); };

  // ===== ウィザードハット =====
  // こい紺の広いつばが波うち、先は左へ折れる。ツノはつばを突きぬける。帯の正面にペンペンマーク・左に青い石。先の星は少しゆれる（tick）
  function wizard() {
    const cl = 0x36497f, dk = 0x26345f, F = Bag(), B = Bag(), S = Bag(), X = Tris();
    const K = [[0, 1.335, 0, .33, 0], [.04, 1.478, -.015, .245, .2], [.08, 1.622, -.03, .158, .42], [.232, 1.7, -.045, .112, 1.5], [.352, 1.612, -.05, .056, 2.1], [.47, 1.525, -.05, .003, 2.2]];
    surf(X, tubeF(K, 1, lin), 20, 10, (u, v) => v > .6 && v < .7 && u > .1 && u < .4 ? dk : cl);
    surf(X, (u, v) => ang(u * PI * 2, mix(.352, .332, v), mix(1.235, 1.335, v)), 30, 1, cl);
    // つば：前とうしろが下がり、左右が上がる
    const g = (a, s, d) => ang(a, mix(.33, .61 + .06 * sin(a) ** 2, s), 1.248 + s * (-.03 - .036 * cos(2 * a) + .014 * sin(3 * a + 1)) + d), A = u => u * PI * 2;
    surf(X, (u, v) => g(A(u), 1 - v, .011), 40, 2, cl); surf(X, (u, v) => g(A(u), v, -.011), 40, 1, dk); surf(X, (u, v) => g(A(u), 1, mix(-.011, .011, v)), 40, 1, cl);
    F.add(X.geo());
    rim(F, 36, a => { const p = g(a, .115, .012); return p; }, [1, -.1], [.05, 1], { h: .02 });   // 帯とつばの間の線
    hoop(B, (a, v) => mix(.364, .341, v), 1.246, 1.34, { col: G.gold, lip: G.goldL, seg: 32 });
    { const m = face(0, .358, 1.341, 0, .2); plate(B, MARK.map(([x, y]) => [x * .172, y * .172]), m, -.02, .03, 0xffe05c, 0xe0a93c, { cut: 1 }); }
    { const m = face(.5, .352, 1.293, .5, .2), s = new T.SphereGeometry(.043, 12, 8), p = m(0, 0, .012); rivet(B, m, .049, G.goldD, 10); B.add(s, 0x3f8fe6, at(p[0], p[1], p[2])); }
    // 星（つるす所が原点）
    const st = [], Y = Tris(); for (let i = 0; i < 10; i++) { const t = PI / 2 + i / 10 * PI * 2, r = i % 2 ? .034 : .078; st.push([cos(t) * r, sin(t) * r - .082]); }
    st.forEach((p, i) => { const q = st[(i + 1) % 10], c = i % 2 ? 0xffe272 : 0xeeb93c; Y.tri([0, -.082, .03], [p[0], p[1], 0], [q[0], q[1], 0], c); Y.tri([0, -.082, -.03], [q[0], q[1], 0], [p[0], p[1], 0], c); });
    S.add(Y.geo());
    return { felt: F.geo(), gold: B.geo(), star: S.geo(), tip: [.466, 1.53, -.05] };
  }
  // つるした物のゆれ：重りを1つ、世界の座標で動かす（走る・回るで少しおくれる）。len 長さ・lim いちばん大きい角
  function hang(piv, len, lim) {
    const q = new T.Vector3(), v = new T.Vector3(), o = new T.Vector3(), o0 = new T.Vector3(), d = new T.Vector3(), dn = new T.Vector3(0, -1, 0); let on = false;
    return dt => {
      if (!(dt > 0)) return; piv.parent.updateWorldMatrix(true, false); o.copy(piv.position).applyMatrix4(piv.parent.matrixWorld);
      if (!on || o.distanceTo(o0) > 1) { q.copy(o).addScaledVector(dn, len); v.set(0, 0, 0); on = true; } else { d.copy(o).sub(o0).multiplyScalar(.8); q.add(d); }   // 8割は頭についてくる（重い星）
      o0.copy(o); v.y -= 9 * dt; v.multiplyScalar(Math.exp(-3.5 * dt)); d.copy(q); q.addScaledVector(v, dt); q.sub(o).setLength(len).add(o); v.copy(q).sub(d).divideScalar(dt).clampLength(0, 4);
      d.copy(q); piv.parent.worldToLocal(d).sub(piv.position).normalize(); const a = d.angleTo(dn); if (a > lim) d.lerp(dn, 1 - lim / a).normalize(); piv.quaternion.setFromUnitVectors(dn, d);
    };
  }

  // ===== ヴァルキリーサークレット =====
  // 金の細い輪（ツノの所だけ前へふくらんで、ツノの上を通る）。額に青いひし形。両わきの白銀の羽は、うしろ外へ開く
  const bulge = (a, k = 1) => k * smooth(1.35, .9, abs(a > PI ? a - PI * 2 : a));
  function valkyrie() {
    const B = Bag(), W = Bag(), J = Bag(), R = (a, v) => mix(.414, .372, v) + bulge(a, mix(.032, .026, v));
    hoop(B, R, 1.158, 1.25, { col: u => u > .045 && u < .075 ? G.goldL : G.gold, lip: G.goldL, seg: 44, inner: G.goldD, th: .016 });
    const D = (w, h) => [[w, 0], [0, h], [-w, 0], [0, -h]], m = face(0, .435, 1.2, 0, .1);
    plate(B, D(.104, .15), m, 0, .034, G.gold, G.goldD, { hole: 1 });
    { const X = Tris(), a = D(.104, .15), b = D(.074, .108); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; X.quad(m(...a[i], .034), m(...a[j], .034), m(...b[j], .04), m(...b[i], .04), i % 2 ? G.gold : G.goldL); } B.add(X.geo()); }
    { const Y = Tris(), b = D(.074, .108), c = [0x66c2f2, 0x4a9fe4, 0x2a68b8, 0x3a80cc]; for (let i = 0; i < 4; i++) Y.tri(m(0, .006, .072), m(...b[i], .038), m(...b[(i + 1) % 4], .038), c[i]); J.add(Y.geo()); }
    for (const s of [-1, 1]) {
      // 羽の面：d がうしろ外、上はそのまま。表はペンペンの外がわ
      const o = [s * .425, 1.2, .015], q = .42, d = [s * sin(q), 0, -cos(q)], n = [s * cos(q), 0, sin(q)], mm = (x, y, e) => [o[0] + d[0] * x + n[0] * e, o[1] + y, o[2] + d[2] * x + n[2] * e]; mm.f = n;
      const ord = p => s > 0 ? p.slice() : p.slice().reverse();   // 外から見て左回りになる向き
      const Fe = [[[-.01, .06], [.04, .05], [.275, .3], [.3, .41], [.255, .405]], [[.0, .05], [.05, .035], [.285, .14], [.31, .27], [.27, .27]], [[.02, .035], [.05, .01], [.27, .03], [.3, .125], [.27, .13]], [[.02, .012], [.04, -.03], [.225, -.075], [.26, .0], [.24, .012]], [[.0, -.02], [.03, -.07], [.15, -.155], [.2, -.095], [.185, -.075]]];
      Fe.forEach((p, i) => { const P = ord(p), c = [P.reduce((t, v) => t + v[0], 0) / 5, P.reduce((t, v) => t + v[1], 0) / 5]; plate(W, P, mm, -.008 - i * .004, .008 - i * .004, i % 2 ? 0xd9dfea : 0xe9edf5, 0xaab2c4, { c, back: 0xd2d9e6 }); });
      plate(W, ord([[.052, -.03], [.052, .07], [.0, .115], [-.05, .06], [-.05, -.07], [0, -.115]]), mm, -.02, .03, 0xe4e9f2, 0xb3bbcc, { apex: .014, back: 0xc3cad8 });
    }
    return { gold: B.geo(), steel: W.geo(), glass: J.geo() };
  }

  // ===== バイキングホーン兜 =====
  // 紺の鉢・まん中の金の帯・下の金の輪（どちらも鋲つき）・両わきの象牙色のツノ。自分のツノは、輪の下を通って鉢の前へ出る
  function viking() {
    const F = Bag(), B = Bag(), X = Tris(), y0 = 1.24, H = .335, R0 = .36, dm = b => [R0 * Math.pow(max(0, cos(b)), .86), y0 + H * sin(b)];
    surf(X, (u, v) => { const [r, y] = dm(v * PI / 2); return ang(u * PI * 2, dent(u * PI * 2, y, r), y); }, 32, 8, 0x3a4a68);
    const R = (a, v) => mix(.424, .376, v) + bulge(a, mix(.024, .026, v));
    hoop(B, R, 1.135, 1.248, { col: G.gold, lip: G.goldL, seg: 40, th: .05 });
    for (let i = 0; i < 14; i++) { const a = (i + .5) / 14 * PI * 2; rivet(B, face(a, R(a, .5) - .001, 1.192, a, .38), .019, 0xe2ba66); }
    // まん中の帯：前からてっぺんを通って うしろへ
    const w = .058, sp = (t, e) => { const p = t * PI, b = p < PI / 2 ? p : PI - p, s = p < PI / 2 ? 1 : -1, [r, y] = dm(min(b, 1.5)), n = [0, sin(b), s * cos(b)]; return { p: x => [x, (b > 1.5 ? y0 + H : y) + n[1] * e, (b > 1.5 ? s * r * (PI / 2 - b) / .0708 : s * r) * ZS + n[2] * e], n }; };
    { const Y = Tris(), n = 18; surf(Y, (u, v) => sp(v, .018).p(mix(-w, w, u)), 1, n, G.gold); surf(Y, (u, v) => sp(v, mix(.018, -.01, u)).p(w), 1, n, G.goldD); surf(Y, (u, v) => sp(v, mix(-.01, .018, u)).p(-w), 1, n, G.goldD); B.add(Y.geo());
      for (const s of [-1, 1]) { const P = [], D = [], N = []; for (let i = 0; i <= n; i++) { const q = sp(i / n, .008); P.push(q.p(s * w)); D.push([s, 0, 0]); N.push(q.n); } B.add(inkLine(P, D, N, .015), C.ink); }
      for (const t of [.13, .27, .4, .6, .73, .87]) { const q = sp(t, .017); rivet(B, place(q.p(0), q.n, t < .5 ? [0, 1, -.2] : [0, 1, .2]), .021, 0xe2ba66); }
      rivet(B, place(sp(.5, .016).p(0), [0, 1, 0], [0, 0, -1]), .034, 0xe2ba66); }
    // ツノと、付け根の金の輪
    const K = [[.29, 1.325, 0, .08, 1.25], [.41, 1.36, 0, .076, 1.08], [.505, 1.435, 0, .063, .62], [.548, 1.535, 0, .045, .12], [.522, 1.635, 0, .022, -.3], [.47, 1.715, 0, .002, -.55]];
    for (const s of [-1, 1]) {
      surf(X, tubeF(K, s), 10, 10, (u, v) => v < .22 ? 0xc9b893 : v < .42 ? 0xe0d4ac : 0xf1e8c8);
      const cT = [.352, 1.342], q = 1.2, Y = Tris(); surf(Y, (u, v) => { const a = (s > 0 ? u : 1 - u) * PI * 2, b = v * PI * 2, r = .086 + .015 * cos(b), h = .02 * sin(b), e = sin(a) * r; return [s * (cT[0] + cos(q) * e + sin(q) * h), cT[1] - sin(q) * e + cos(q) * h, cos(a) * r]; }, 12, 5, G.gold); B.add(Y.geo());
    }
    F.add(X.geo()); return { felt: F.geo(), gold: B.geo() };
  }

  // ===== スナイパーゴーグル =====
  // 紺の革（レンズの所は広く、横とうしろは帯）。額に丸い金ぶちレンズ2つ。右目の前に、金の腕で下りた水色のレンズ
  function goggle() {
    const F = Bag(), B = Bag(), J = Bag(), nv = 0x3c4a69, w = a => abs(a > PI ? a - PI * 2 : a);
    const yc = a => 1.262 - .1 * smooth(.75, 2, w(a)), hh = a => .06 + .074 * Math.exp(-(((w(a) - .43) / .23) ** 2)), R = (a, v) => { const y = yc(a) + (v * 2 - 1) * hh(a); return surfR(min(y, 1.285)) - .5 * max(0, y - 1.285) + .018 + bulge(a, .044) + .012 * sin(v * PI); };
    hoop(F, R, a => yc(a) - hh(a), a => yc(a) + hh(a), { col: nv, lip: 0x57678a, seg: 48, nv: 3, th: .02, inner: 0x2b3650 });
    const gs = [[.136, -.02, .04, G.gold, G.goldD], [.12, .04, .064, G.goldL, G.goldD], [.104, .064, .092, G.gold, G.goldD]];
    for (const s of [-1, 1]) {
      lens(B, J, face(s * .43, .4, 1.268, s * .36, .1), gs, .08, .074, 0x4d93b8, { hi: [[oval(-.026, .03, .026, .017), 0xa8e4f0]] });
      hoop(B, (a, v) => R(a, v) + .012, a => yc(a) - hh(a) - .008, a => yc(a) + hh(a) + .008, { a0: s > 0 ? 1.03 : PI * 2 - 1.13, a1: s > 0 ? 1.13 : PI * 2 - 1.03, seg: 2, nv: 2, th: .03, col: G.gold, lip: G.goldL });
    }
    const m = place([-.232, 1.004, .4], [-.3, .02, .95]);
    drum(F, m, .112, -.02, .06, nv, nv, { back: nv }); lens(B, J, m, [[.13, .055, .09, G.gold, G.goldD], [.114, .09, .112, G.goldL, G.goldD]], .09, .1, 0x7df1fb, { hi: [[oval(-.03, .034, .03, .02), 0xffffff]] });
    // 腕：帯の横の軸 → 棒 → レンズの横の軸
    const U = face(-.93, .452, 1.225, -.75), V = m(-.142, .012, .05), Vm = place(V, m.f), u0 = U(0, 0, .035), v0 = Vm(0, 0, .035);
    drum(B, U, .034, -.03, .055, G.goldL, G.gold, { n: 10 }); drum(B, Vm, .034, -.025, .055, G.goldL, G.gold, { n: 10 });
    { const Y = Tris(), dr = [v0[0] - u0[0], v0[1] - u0[1], v0[2] - u0[2]], k = place(u0, dr, [0, 0, 1]), L0 = hypot(...dr), Q = ngon(.015, 4, 0); Q.forEach((p, i) => { const q = Q[(i + 1) % 4]; Y.quad(k(...p, 0), k(...q, 0), k(...q, L0), k(...p, L0), i % 2 ? G.gold : G.goldL); }); B.add(Y.geo()); }
    return { felt: F.geo(), gold: B.geo(), glass: J.geo() };
  }

  // ===== スチームシルクハット =====
  // こげ茶の高い筒（上が広い）・左右が反りあがるつば・革と金の帯・丸いゴーグル・左に歯車
  function silk() {
    const F = Bag(), B = Bag(), J = Bag(), X = Tris(), br = 0x5a463b, dk = 0x3f2f28, Y0 = 1.235, Y1 = 1.795;
    const rc = y => { const t = (y - Y0) / (Y1 - Y0); return .352 - .2 * t * (1 - t) * (1.3 - t) + .012 * t; }, A = u => u * PI * 2;
    surf(X, (u, v) => { const y = mix(Y0, Y1, v); return ang(A(u), rc(y), y); }, 32, 5, br);
    surf(X, (u, v) => ang(A(u), rc(Y1) - .012 * v, Y1), 32, 1, 0x2e211c); surf(X, (u, v) => ang(A(u), mix(rc(Y1) - .012, 0, v), Y1), 32, 1, 0x6c5648);
    const g = (a, s, d) => ang(a, mix(.335, .54 + .045 * sin(a) ** 2, s), 1.232 + Math.pow(s, 1.5) * (-.012 - .062 * cos(2 * a)) + d);
    surf(X, (u, v) => g(A(u), 1 - v, .015), 32, 2, 0x66524a); surf(X, (u, v) => g(A(u), v, -.015), 32, 1, dk); surf(X, (u, v) => g(A(u), 1, mix(-.015, .015, v)), 32, 1, 0x4c3a31);
    surf(X, (u, v) => { const y = mix(1.27, 1.36, v); return ang(A(u), rc(y) + .008, y); }, 32, 1, 0x8a5c36); F.add(X.geo());
    hoop(B, (a, v) => rc(mix(1.252, 1.288, v)) + .018, 1.252, 1.288, { col: G.gold, lip: G.goldL, seg: 32 }); hoop(B, (a, v) => rc(mix(1.35, 1.374, v)) + .018, 1.35, 1.374, { col: G.gold, lip: G.goldL, seg: 32 });
    const st = (x, w1) => [[x - .042 - w1, -.044], [x - .042 + w1, -.044], [x + .042 + w1, .044], [x + .042 - w1, .044]];
    for (const s of [-1, 1]) lens(B, J, face(s * .4, .352, 1.33, s * .34, .04), [[.12, -.02, .045, G.gold, G.goldD], [.105, .045, .068, 0xe6bd68, G.goldD]], .081, .05, 0x766048, { n: 16, hi: [[st(-.012, .012), 0xa5917a], [st(.02, .005), 0xa5917a]] });
    // 歯車
    { const m = face(1.16, .362, 1.42, 1.12), Y = Tris(), n = 12, ro = .138, rm = .112, ri = .084, d0 = .012, d1 = .04, P = [];
      for (let i = 0; i < n; i++) for (const [t, r] of [[.0, rm], [.22, rm], [.3, ro], [.72, ro], [.8, rm]]) { const a = (i + t) / n * PI * 2; P.push([cos(a) * r, sin(a) * r, cos(a) * ri, sin(a) * ri]); }
      const k = P.length; P.forEach((p, i) => { const q = P[(i + 1) % k]; Y.quad(m(p[0], p[1], d1), m(q[0], q[1], d1), m(q[2], q[3], d1), m(p[2], p[3], d1), G.gold); });
      plate(B, P.map(p => [p[0], p[1]]), m, d0, d1, G.gold, G.goldD, { hole: 1 });
      for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2, b = (i + 1) / 20 * PI * 2, f = (t, d) => m(cos(t) * ri, sin(t) * ri, d); Y.quad(f(b, d0), f(a, d0), f(a, d1), f(b, d1), G.goldD); }
      B.add(Y.geo());
      for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + .35, c = cos(a), s = sin(a), f = (x, y) => [c * x - s * y, s * x + c * y]; plate(B, [f(.02, -.011), f(.088, -.011), f(.088, .011), f(.02, .011)], m, d0, d1 - .006, G.gold, G.goldD, { c: f(.05, 0) }); }
      plate(B, ngon(.034, 8), m, d0, d1 + .008, G.goldL, G.goldD); rivet(B, (x, y, d) => m(x, y, d + d1 + .008), .013, G.goldD, 6); }
    return { felt: F.geo(), gold: B.geo(), glass: J.geo() };
  }

  // ===== 探検ライトヘルメット =====
  // ベージュの丸い帽子（縦のぬい目・上にボタン）・下がったつば・こい茶の帯・正面に丸い銀のライト・つばの上に弧をえがく革ひも・ほっぺの外からくちばしの下へまわる あごひも
  function explorer() {
    const F = Bag(), W = Bag(), J = Bag(), X = Tris(), bg = 0xd9c397, dk = 0xab9468, bn = 0x6b6151, y0 = 1.24, H = .4, A = u => u * PI * 2, dm = b => [.366 * Math.pow(max(0, cos(b)), .84), y0 + H * sin(b)];
    surf(X, (u, v) => { const [r, y] = dm(v * PI / 2); return ang(A(u), dent(A(u), y, r), y); }, 32, 8, bg);
    for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * PI * 2; surf(X, (u, v) => { const b = mix(.2, 1.42, v), [r, y] = dm(b), q = ang(a, dent(a, y, r) + .003 * cos(b), y + .003 * sin(b)), h = (u - .5) * .011; return [q[0] + cos(a) * h, q[1], q[2] - sin(a) * h]; }, 1, 7, 0x9c8762); }
    { const q = b => [.056 * cos(b), 1.627 + .034 * sin(b)]; surf(X, (u, v) => { const [r, y] = q(v * PI / 2); return ang(A(u), r, y); }, 14, 3, bg); rim(F, 14, a => ang(a, .055, 1.632), [1, -.15], [.1, 1], { h: .02 }); }
    const Rb = (a, v) => mix(.398, .382, v) + bulge(a, mix(.022, .012, v));
    hoop(F, Rb, 1.248, 1.338, { col: bn, lip: 0x857a66, seg: 40, th: .03 });
    const g = (a, s, d) => { const c = max(0, cos(a)) ** 2; return ang(a, mix(.375 + bulge(a, .026), .568 - .02 * c, s), 1.246 - Math.pow(s, .85) * (.072 + .036 * c) + d); };
    surf(X, (u, v) => g(A(u), 1 - v, .011), 40, 3, bg); surf(X, (u, v) => g(A(u), v, -.011), 40, 1, dk); surf(X, (u, v) => g(A(u), 1, mix(-.011, .011, v)), 40, 1, 0xc4ae80);
    // つばの上の革ひも：ライトの下から左右へ弧をえがいて、つばのふちに巻きつく（端の角 ±.71 は絵から測った）
    { const P = [], N = [], add = (a, s, d, n) => { P.push(g(a, s, d)); if (n) { N.push(n); return; } const p = g(a, s - .03, d), q = g(a, s + .03, d), l = g(a - .03, s, d), r = g(a + .03, s, d), v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], h = [r[0] - l[0], r[1] - l[1], r[2] - l[2]]; N.push([v[1] * h[2] - v[2] * h[1], v[2] * h[0] - v[0] * h[2], v[0] * h[1] - v[1] * h[0]]); }, e = .71, fold = s => [[.985, -.012, [0, -1, 0]], [1.012, 0, [sin(s * e), 0, cos(s * e)]]].forEach((_, i, A) => { const [q, d, n] = A[s < 0 ? i : 1 - i]; add(s * e, q, d, n); });
      fold(-1); for (let i = 0; i <= 20; i++) { const t = (i / 20 - .5) * PI; add(e * sin(t), .16 + .83 * (1 - cos(t)), .011); } fold(1); strap(F, P, N, .044, .013, 0x83745a, bn); }
    // あごひも：つばの内がわ → ほっぺの外 → くちばしの下。左に銀の留め具
    { const K = [[0, .738], [.35, .744], [.68, .772], [.96, .85], [1.17, .97], [1.32, 1.1], [1.42, 1.21]], Q = t => { const [a, y] = crv(K, abs(t)); return [t < 0 ? -a : a, y]; }, P = [], N = [], on = (a, y) => { const p = onBody(a, y, .003), q = onBody(a, y, .1); return [p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]]; };
      for (let i = 0; i <= 28; i++) { const [p, n] = on(...Q(i / 14 - 1)); P.push(p); N.push(n); } strap(F, P, N, .034, .013, 0x83745a, bn);
      const [a, y] = Q(.17), [p] = on(a, y), [p2] = on(...Q(.22)), n = on(a, y)[1], u = [n[1] * (p2[2] - p[2]) - n[2] * (p2[1] - p[1]), n[2] * (p2[0] - p[0]) - n[0] * (p2[2] - p[2]), n[0] * (p2[1] - p[1]) - n[1] * (p2[0] - p[0])], m = place(p, n, u), sq = (w, h, x = 0) => [[x - w, -h], [x + w, -h], [x + w, h], [x - w, h]];
      plate(W, sq(.033, .034), m, 0, .015, 0xccd3de, 0x8b93a2); plate(F, sq(.02, .021), m, .015, .019, 0x5b5040, null, { ink: 0 }); plate(W, sq(.018, .005, .01), m, .015, .023, 0xe6eaf0, null, { ink: 0 }); }
    F.add(X.geo());
    lens(W, J, face(0, .408, 1.325, 0, .03), [[.142, -.04, .05, 0x9aa1ab, 0x70777f], [.122, .05, .08, 0xb4bbc6, 0x7c838c]], .094, .066, 0xf4fcff, { n: 20, hi: [[ngon(.066, 16), 0xffffff]] });
    return { felt: F.geo(), steel: W.geo(), glass: J.geo() };
  }

  // ===== 顔を隠す物（ナイトヘルム・ロボ）の共通：頭をぐるっとおおう殻 =====
  // prof [高さ, 半径] を上へ。op 顔の開く角（目の横）・ck ほおの板の前の端の角・yk ほおの板の上（前, 横）・yt 開いた所の上・yb(角の大きさ) 下のふち・flat 角ばった面
  // op は PI/4、nu は4の倍数にする（下の壁と上の鉢の面の割り方がそろい、つなぎ目に線が出ない）
  // 開いた所と下のふちには、厚みの面とふち線が1本でつながって付く
  const absA = a => abs(a > PI ? a - PI * 2 : a);
  const profR = prof => y => { if (y <= prof[0][0]) return prof[0][1]; for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) return mix(prof[i - 1][1], prof[i][1], (y - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0])); return 0; };
  function shell(B, o) {
    const { prof, op, ck, yk, yt, yb, th = .035, nu = 24, flat, wall, dome, lip } = o, X = Tris(), rw = profR(prof), p = (a, y, d = 0) => ang(a, rw(y) + d, y);
    const put = (f, n, k, col) => { if (!flat) return surf(X, f, n, k, col); const cv = fn(col); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) X.quad(f(i / n, j / k), f((i + 1) / n, j / k), f((i + 1) / n, (j + 1) / k), f(i / n, (j + 1) / k), cv((i + .5) / n, (j + .5) / k)); };
    const yc = a => mix(yk[0], yk[1], (absA(a) - ck) / (op - ck));
    for (const s of [1, -1]) put((u, v) => { const w = mix(ck, op, s > 0 ? u : 1 - u); return p(s * w, mix(yb(w), yc(w), v)); }, 3, 2, wall);
    put((u, v) => { const a = mix(op, PI * 2 - op, u); return p(a, mix(yb(absA(a)), yt, v)); }, nu, 3, wall);
    const ds = prof.filter(q => q[0] > yt), D = [[yt, rw(yt)], ...ds]; put((u, v) => { const [y, r] = lin(D, v); return ang((u - .5) * PI * 2, r, y); }, nu * 4 / 3, D.length - 1, dome);
    // ふち：外から見て、殻を左に見ながら1周
    const E = [[op, yt], [op, yk[1]], [mix(op, ck, .5), yc(mix(op, ck, .5))], [ck, yk[0]]], bot = a => E.push([a, yb(absA(a))]); for (let i = 0; i < 3; i++) bot(mix(ck, op, i / 3)); for (let i = 0; i <= nu; i++) bot(mix(op, PI * 2 - op, i / nu)); for (let i = 2; i >= 0; i--) bot(PI * 2 - mix(ck, op, i / 3)); for (const [a, y] of E.slice(0, 4).reverse()) E.push([PI * 2 - a, y]);
    for (let i = 0; i < E.length - 1; i++) X.quad(p(...E[i], -th), p(...E[i + 1], -th), p(...E[i + 1]), p(...E[i]), lip);
    const P = E.map(e => p(...e, -.003)), No = E.map(([a]) => [sin(a), 0, cos(a)]), Di = P.map((_, i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = No[i]; return [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]]; });
    B.add(X.geo()); B.add(inkLine(P, Di, No, .012), C.ink); return { rw, p };
  }
  // 顔の暗い影：体の面のすぐ外（目とくちばしは、この上に出る）。y0 は角で変えられる・col(横 0〜1, 上 0〜1)・lean でしまをななめに
  const maskF = (B, a, y0, y1, col, nu = 14, nv = 4, lean = 0) => B.add(surf(Tris(), (u, v) => { const w = (u * 2 - 1) * a; return onBody(w + lean * (v - .5), mix(typeof y0 === 'function' ? y0(abs(w)) : y0, y1, v), .007); }, nu, nv, col).geo());
  // 面にはった薄い物（線・テープ・窓）：輪郭線の殻を内がわへ逃がす（薄い板のまわりに点々の線が出ないように）
  const decal = X => { const g = X.geo(); g.setAttribute('onrm', new T.Float32BufferAttribute(g.attributes.normal.array.map(v => -v), 3)); return g; };
  // 横顔の形（うしろへ p・上へ q）を、左右へ幅 w(p) で押し出す
  function fin(B, pts, w, side, edge) {
    if (pts.reduce((k, p, i) => { const q = pts[(i + 1) % pts.length]; return k + p[0] * q[1] - q[0] * p[1]; }, 0) < 0) pts = pts.slice().reverse();   // 回る向きをそろえる
    const X = Tris(), n = pts.length, F = T.ShapeUtils.triangulateShape(pts.map(p => new T.Vector2(p[0], p[1])), []), v = (i, s) => [s * w(pts[i][0]) / 2, pts[i][1], -pts[i][0]];
    F.forEach(([a, b, c]) => { X.tri(v(a, 1), v(b, 1), v(c, 1), side); X.tri(v(a, -1), v(c, -1), v(b, -1), side); });
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; X.quad(v(i, -1), v(j, -1), v(j, 1), v(i, 1), edge); }
    B.add(X.geo());
  }

  // ===== 重装ナイトヘルム =====
  // 銀の兜。細い窓の面頬を上げた形（まん中に折れ目）・両わきに丸い軸・ほおの板・てっぺんに赤い房。顔は暗い影で、目だけ光る（本体の glow）
  function knight() {
    const B = Bag(), F = Bag(), X = Tris(), Xw = Tris(), st = 0xc4cdd8, stL = 0xe2eaf1, stD = 0x98a3b3, PH = 1.5;
    const { rw } = shell(B, { prof: [[.78, .53], [.86, .524], [.95, .511], [1.05, .495], [1.12, .48], [1.2, .452], [1.28, .412], [1.36, .355], [1.43, .28], [1.485, .19], [1.515, .1], [1.525, 0]], op: PI / 4, ck: .34, yk: [.922, .972], yt: 1.14, yb: w => mix(.8, .9, smooth(.34, 1.45, w)) - .012 * smooth(1.6, 3, w), wall: st, dome: st, lip: stL });
    maskF(F, .86, a => .808 + .07 * smooth(.32, .5, a), 1.18, 0x23232f, 20);
    // 面頬：k 0 まん中 〜 1 軸
    const V = (s, k, v, d = 0) => { const w = k * PH, c = 1 - k, yb = 1.118 - .03 * k, yt = 1.2 + .25 * Math.pow(cos(w), .9), y = mix(yb, yt, v), r = max(mix(.507 + .072 * c, rw(yt) + .03 + .03 * c, v), rw(y) + .014); return ang(s * w, r + d, y); }, K = (s, u) => s > 0 ? u : 1 - u;
    for (const s of [1, -1]) {
      surf(X, (u, v) => V(s, K(s, u), v), 9, 4, (u, v) => s > 0 && u < .36 && v > .5 ? stL : st);
      surf(X, (u, v) => V(s, K(s, u), 1, -.035 * v), 9, 1, stL); surf(X, (u, v) => V(s, K(s, u), 0, -.035 * (1 - v)), 9, 1, stD);
      for (const [v, e] of [[1, .9], [0, .1]]) { const P = [], D = [], N = []; for (let i = 0; i <= 10; i++) { const k = i / 10, p = V(s, k, v, -.003), q = V(s, k, e, -.003); P.push(p); D.push([p[0] - q[0], p[1] - q[1], p[2] - q[2]]); N.push([s * sin(k * PH), 0, cos(k * PH)]); } B.add(inkLine(P, D, N, .012), C.ink); }
      // 窓3つ（まっすぐ立てる＝上から下まで同じ x）：黒いふち → 外がわの厚み → 暗い中
      for (const [a, h] of [[.2, .8], [.44, .79], [.68, .76]]) { const up = (k, v, d) => { const x = abs(V(s, k, .5)[0]), p = V(s, k, v); return V(s, Math.asin(min(1, x / hypot(p[0], p[2]))) / PH, v, d); }, q = (a0, a1, v0, v1, d, c) => surf(Xw, (u, v) => up(mix(a0, a1, K(s, u)) / PH, mix(v0, v1, v), d), 1, 4, c); q(a - .088, a + .088, .13, h + .025, .003, C.ink); q(a - .078, a + .078, .15, h, .006, 0x8b96a8); q(a - .078, a + .05, .15, h - .03, .009, 0x262b42); }
      const m = place([s * .5, 1.148, -.015], [s, 0, 0]); drum(B, m, .09, -.03, .042, st, stD, { n: 18, r2: .058, wall: .028 }); drum(B, m, .056, .0, .034, stL, stD, { n: 14, ink: 0 });
    }
    surf(X, (u, v) => { const x = u * 2 - 1; return V(x < 0 ? -1 : 1, abs(x) * .006, v, .003); }, 2, 4, C.ink);   // 折れ目の線
    B.add(X.geo()); F.add(decal(Xw));
    // 房と、その台。角 t は真上から（前がプラス）、R は (高さ 1.1・少しうしろ) から
    const A = l => l.map(([t, R]) => [.02 - sin(t) * R, 1.1 + cos(t) * R]), ar = (t0, t1, R, n) => Array.from({ length: n + 1 }, (_, i) => [mix(t0, t1, i / n), R]);
    fin(B, A([...ar(-1.3, .3, .4, 8), ...ar(.3, -1.3, .468, 8)]), p => .125 - .03 * clamp(p, 0, 1), st, stL);
    return { steel: B.geo(), felt: F.geo(), ...plume() };
  }
  // 房：四角い板の形（作者 2026-12-24「元の四角に戻していい。長さと柔らかさは適正に」）。切れこみで段に分け、うしろは首の近くまでたれる。
  // 角 t・半径 R は台と同じ所から。w は根元 0 → 先 1（しなる強さ）
  function plume() {
    const B = Bag(), A = l => l.map(([t, R]) => [.02 - sin(t) * R, 1.1 + cos(t) * R]), ar = (t0, t1, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [mix(t0, t1, u), mix(a, b, u) + .012 * sin(u * PI)]; });
    const step = (t0, t1, a, b) => [...ar(t0, t1, a, b, 4), [t1 + .012, b - .075]];   // 1段：外のふちはゆるい弧、うしろの角がいちばん高い。次の段との間に細い切れこみ
    fin(B, [...A([...ar(-1.24, .27, .45, .45, 8), [.25, .6], [.215, .652], ...step(.15, -.24, .672, .705), ...step(-.265, -.64, .69, .7), ...step(-.665, -1.02, .682, .685), ...ar(-1.045, -1.36, .665, .655, 3)]), [.675, 1.09], [.672, .985], [.655, .9], [.625, .965], [.585, 1.05], [.53, 1.16]], p => .115 - .03 * clamp(p, 0, 1), 0xb52f38, 0xe0524b);
    const g = B.geo(), P = g.attributes.position, w = []; for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = -P.getZ(i), R = hypot(z - .02, y - 1.1); w.push(max(clamp((R - .46) / .25, 0, 1), z > .5 ? clamp((1.2 - y) / .28, 0, 1) : 0)); }
    return { plume: g, w };
  }
  // 房をしならせる：房の点 q が、おくれて頭についてくる。ずれを先ほど強く効かせる（形は1羽ずつ持つ）
  function sway(me, w, at) {
    const A = me.geometry.attributes.position, R = A.array.slice(), o = new T.Vector3(), q = new T.Vector3(), v = new T.Vector3(), o0 = new T.Vector3(), d = new T.Vector3(), W2 = w.map(u => u * u); let on = false;
    return (dt, S) => {
      if (!(dt > 0)) return; me.updateWorldMatrix(true, false); o.set(...at).applyMatrix4(me.matrixWorld);
      if (!on || o.distanceTo(o0) > 1) { q.copy(o); v.set(0, 0, 0); on = true; } else { const h = min(dt, .1) / 3; for (let i = 0; i < 3; i++) { d.copy(o0).lerp(o, (i + 1) / 3).sub(q).multiplyScalar(130 * h); v.add(d).multiplyScalar(Math.exp(-8 * h)); q.addScaledVector(v, h); } }
      o0.copy(o); d.copy(q); me.worldToLocal(d); d.x -= at[0]; d.y -= at[1]; d.z -= at[2]; if (d.z > 0) d.z *= .35; d.multiplyScalar(.7).clampLength(0, .11);
      const P = A.array, t = S.t * 2.2; for (let i = 0, k = 0; k < W2.length; i += 3, k++) { const g = W2[k], b = g * .007 * sin(t + R[i + 2] * 5); P[i] = R[i] + d.x * g + b; P[i + 1] = R[i + 1] + d.y * g; P[i + 2] = R[i + 2] + d.z * g - b; }
      A.needsUpdate = true;
    };
  }

  // ===== ダンボール兜 =====
  // 箱を逆さにかぶる。目の所に四角い穴（本物の目とツノの根元が見える）・上にガムテープの十字・下のふた4枚は外へ開く・右下に黄色い花の落書き
  // BX：大きさ（頭がちょうど入る。はみ出す所は描かないので、ツノや腕に合わせて大きくしない）。fz・fx 前うしろ／わきのふた [外へ, 下へ]
  // 角の線（面の色の差だけでは弱い所）：a から b へ、面の向き n・線の太る向き t
  const edgeLn = (L, a, b, t, n) => { const k = .006, o = [a, b].map(p => p.map((v, i) => v + n[i] * .003)), q = [o[0], o[1], o[1].map((v, i) => v + t[i] * k), o[0].map((v, i) => v + t[i] * k)], cr = [(q[1][1] - q[0][1]) * t[2] - (q[1][2] - q[0][2]) * t[1], (q[1][2] - q[0][2]) * t[0] - (q[1][0] - q[0][0]) * t[2], (q[1][0] - q[0][0]) * t[1] - (q[1][1] - q[0][1]) * t[0]]; if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0) L.quad(...q, C.ink); else L.quad(q[1], q[0], q[3], q[2], C.ink); };
  const BX = { W: .44, Z: .47, Zb: .46, Y0: .74, Y1: 1.47, fz: [.15, .14], fx: [.3, .12] };
  function boxhelm() {
    const F = Bag(), X = Tris(), L = Tris(), { W, Z, Zb, Y0, Y1, fz, fx } = BX, S0 = Y0, fr = 0xc69f70, sd = 0xb58c60, tp = 0xd9b381, ed = 0x7b5733, inn = 0x8a6440, hx = .188, hy = 1.012, hw = .1, hh = .105;
    const front = (x, y, d = 0) => [x, y, Z + d], xs = [-W, -hx - hw, -hx + hw, hx - hw, hx + hw, W], ys = [Y0, hy - hh, hy + hh, Y1];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if (!(j === 1 && (i === 1 || i === 3))) { X.quad(front(xs[i], ys[j]), front(xs[i + 1], ys[j]), front(xs[i + 1], ys[j + 1]), front(xs[i], ys[j + 1]), fr); X.quad(front(xs[i + 1], ys[j], -.02), front(xs[i], ys[j], -.02), front(xs[i], ys[j + 1], -.02), front(xs[i + 1], ys[j + 1], -.02), inn); }
    for (const s of [-1, 1]) {   // 穴の厚みと、ふちの線
      const a = s * hx - hw, b = s * hx + hw, c = hy - hh, d = hy + hh, q = (x0, y0, x1, y1) => { X.quad(front(x0, y0), front(x1, y1), front(x1, y1, -.02), front(x0, y0, -.02), ed); }; q(b, c, a, c); q(b, d, b, c); q(a, d, b, d); q(a, c, a, d);
      const e = .007, l = (x0, y0, x1, y1) => L.quad(front(x0, y0, .002), front(x1, y0, .002), front(x1, y1, .002), front(x0, y1, .002), C.ink); l(a - e, c - e, b + e, c); l(a - e, d, b + e, d + e); l(a - e, c, a, d); l(b, c, b + e, d);
    }
    const Q = [[-W, -Zb], [W, -Zb], [W, Z], [-W, Z]];
    for (const [i, j, c] of [[2, 1, sd], [1, 0, fr], [0, 3, sd]]) { const [a, b] = [Q[i], Q[j]], y0 = i === 1 ? Y0 : S0, v = (p, y, k = 1) => [p[0] * k, y, p[1] * k]; X.quad(v(a, y0), v(b, y0), v(b, Y1), v(a, Y1), c); X.quad(v(b, y0, .975), v(a, y0, .975), v(a, Y1, .975), v(b, Y1, .975), inn); }
    X.quad([-W, Y1, Z], [W, Y1, Z], [W, Y1, -Zb], [-W, Y1, -Zb], tp);
    const line = (...q) => edgeLn(L, ...q);
    for (const s of [-1, 1]) for (const z of [-Zb, Z]) { const n = Math.sign(z); line([s * W, Y0, z], [s * W, Y1, z], [-s, 0, 0], [0, 0, n]); line([s * W, S0, z], [s * W, Y1, z], [0, 0, -n], [s, 0, 0]); }
    for (const z of [-Zb, Z]) { const n = Math.sign(z); line([-W, Y1, z], [W, Y1, z], [0, 0, -n], [0, 1, 0]); line([-W, Y0, z], [W, Y0, z], [0, 1, 0], [0, 0, n]); } for (const s of [-1, 1]) { line([s * W, Y1, -Zb], [s * W, Y1, Z], [-s, 0, 0], [0, 1, 0]); line([s * W, S0, -Zb], [s * W, S0, Z], [0, 1, 0], [s, 0, 0]); }
    // ガムテープ：上の面を通って両がわへ折れ、先はぎざぎざ。m(横, 進む) → 場所。len 折れたあとの長さ
    const tape = (half, w, len, m, c) => {
      const T0 = (x, t, d) => m(x, t, d), n = 7, bot = i => len + (i % 2 ? .016 : 0), e = .005, g = 0x9c9384;
      L.quad(T0(-w, -half, .004), T0(w, -half, .004), T0(w, half, .004), T0(-w, half, .004), c);
      for (const x of [-1, 1]) L.quad(T0(x * w - e, -half, .006), T0(x * w + e, -half, .006), T0(x * w + e, half, .006), T0(x * w - e, half, .006), g);
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = mix(-w, w, i / n), b = mix(-w, w, (i + 1) / n), h = (x, t, d) => m(x, s * (half + t), d), qd = (p, q, r, u, k) => s < 0 ? L.quad(p, q, r, u, k) : L.quad(q, p, u, r, k); qd(h(a, bot(i), .004), h(b, bot(i + 1), .004), h(b, 0, .004), h(a, 0, .004), c); qd(h(a, bot(i) + .007, .003), h(b, bot(i + 1) + .007, .003), h(b, bot(i + 1) - .002, .003), h(a, bot(i) - .002, .003), g); if (!i) qd(h(a - e, bot(0), .006), h(a + e, bot(0), .006), h(a + e, 0, .006), h(a - e, 0, .006), g); if (i === n - 1) qd(h(b - e, bot(n), .006), h(b + e, bot(n), .006), h(b + e, 0, .006), h(b - e, 0, .006), g); }
    };
    tape(W, .05, .2, (x, t, d) => abs(t) <= W ? [t, Y1 + d, x] : [Math.sign(t) * (W + d), Y1 - (abs(t) - W), x], 0xcfc7b4);
    const Zm = (Z + Zb) / 2, z0 = (Z - Zb) / 2; tape(Zm, .085, .14, (x, t, d) => abs(t) <= Zm ? [x, Y1 + d * 1.8, z0 - t] : [x, Y1 - (abs(t) - Zm), z0 - Math.sign(t) * (Zm + d)], 0xddd5c4);
    // ふた：付け根 a-b から外へ。o 外へ・h 下へ
    const flap = (a, b, o, h, c) => { const l = hypot(o[0], h, o[1]), n = [o[0] * h / l / hypot(...o), hypot(...o) / l, o[1] * h / l / hypot(...o)], t = .016, P = [a, b, [b[0] + o[0], b[1] - h, b[2] + o[1]], [a[0] + o[0], a[1] - h, a[2] + o[1]]], U = P.map(p => p.map((v, i) => v + n[i] * t)); X.quad(U[3], U[2], U[1], U[0], c); X.quad(P[0], P[1], P[2], P[3], inn); for (let i = 1; i < 4; i++) { const j = (i + 1) % 4; X.quad(P[j], P[i], U[i], U[j], ed); } };
    const k = .985; flap([-W * k, Y0, Z], [W * k, Y0, Z], [0, fz[0]], fz[1], tp); flap([W * k, Y0, -Zb], [-W * k, Y0, -Zb], [0, -fz[0]], fz[1], tp); flap([W, S0, Z * k], [W, S0, -Zb * k], [fx[0], 0], fx[1], tp); flap([-W, S0, -Zb * k], [-W, S0, Z * k], [-fx[0], 0], fx[1], tp);
    // 花の落書き（ペンペンマークに茎と葉）
    const draw = (pts, w) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], d = [b[0] - a[0], b[1] - a[1]], l = hypot(...d) || 1, x = -d[1] / l * w, y = d[0] / l * w, e = d.map(v => v / l * w * .6); L.quad(front(a[0] - e[0] - x, a[1] - e[1] - y, .003), front(b[0] + e[0] - x, b[1] + e[1] - y, .003), front(b[0] + e[0] + x, b[1] + e[1] + y, .003), front(a[0] - e[0] + x, a[1] - e[1] + y, .003), 0xf3d052); } };
    const cx = .352, cy = .868, ck = .1, mk = MARK.filter((_, i) => i % 2 === 0 || i > 74).map(([x, y]) => [cx + x * ck, cy + y * ck]); draw([...mk, mk[0]], .0055); draw([[cx, cy - .05], [cx + .003, cy - .104]], .0055);
    for (const s of [-1, 1]) draw([[cx, cy - .104], [cx + s * .026, cy - .104], [cx + s * .052, cy - .082], [cx + s * .057, cy - .064], [cx + s * .03, cy - .07], [cx, cy - .104]], .005);
    F.add(X.geo()); F.add(decal(L)); return { felt: F.geo() };
  }

  // ===== ヒーローロボヘルム =====
  // 紺の角ばった兜に、まん中の白い帯。額にペンペンマーク・眉のツノの形の金の角（左右はなれている）・くちばしの形の口・丸い耳。目は水色の窓の中で光る
  // （お手本の白い頭・V字の角・とがった口の面は、ほかの作品に近いので使わない＝作者と決めた。docs/gear.md）
  function robo() {
    const B = Bag(), F = Bag(), J = Bag(), nv = 0x33477c, nvD = 0x27355f, wh = 0xf1f4f9, whD = 0xc9d1de;
    shell(B, { prof: [[.78, .53], [.9, .518], [1.06, .508], [1.13, .5], [1.27, .452], [1.4, .345], [1.49, .2], [1.52, 0]], op: PI / 4, ck: .46, yk: [.9, .93], yt: 1.13, nu: 12, flat: 1, yb: w => mix(.8, .9, smooth(.46, 1.45, w)), wall: wh, dome: (u, v) => v > .62 ? 0x40558f : nv, lip: whD });
    fin(B, [[-.535, 1.14], [-.5, 1.285], [-.385, 1.43], [-.22, 1.53], [0, 1.565], [.22, 1.53], [.385, 1.43], [.5, 1.285], [.545, 1.13], [.55, 1.0], [.49, 1.0], [.45, 1.13], [.4, 1.27], [.3, 1.36], [0, 1.46], [-.3, 1.36], [-.4, 1.27], [-.45, 1.14]], p => .2 - .05 * smooth(-.2, .5, p), whD, wh);   // まん中の白い帯（とさか。前からうしろまで同じ幅）
    maskF(F, .92, a => .795 + .08 * smooth(.42, .65, a), .925, nvD, 20, 2);
    maskF(J, .95, .925, 1.16, u => (u > .2 && u < .3) || (u > .68 && u < .82) ? 0x2f8fb8 : 0x1b5f8c, 28, 4, .16);
    // 眉：窓の上のひさし。まん中が下がって前へ出る（にらむ形）。両はしは窓の横をこえて、うしろ上へとがる
    { const X = Tris(), A = 1.02, f = (u, v) => { const k = abs(u * 2 - 1), a = (u * 2 - 1) * A, c = max(0, 1 - k / .8), t = smooth(.76, 1, k), q = [[1.175 + .035 * k + .03 * t, .44], [1.14 + .035 * k + .055 * t, .52 + .075 * c], [mix(1.052 + .085 * Math.pow(k, 1.2), 1.215, t), .518 + .07 * c], [mix(1.062 + .085 * Math.pow(k, 1.2), 1.215, t), .47]][Math.round(v * 3)]; return ang(a, q[1], q[0]); }; for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) X.quad(f((i + 1) / 12, j / 3), f(i / 12, j / 3), f(i / 12, (j + 1) / 3), f((i + 1) / 12, (j + 1) / 3), j === 2 ? whD : wh); B.add(X.geo()); }
    // くちばしの形の口：上と下の2枚。まん中がいちばん前
    { const X = Tris(), beak = (yt, ym, yb, z, c0, c1) => { const L = [-.24, ym + .012, .455], R = [.24, ym + .012, .455], T1 = [0, yt, .5], M = [0, ym - .012, z], D = [0, yb, .49]; if (yb === null) { X.tri(L, M, T1, c0); X.tri(M, R, T1, c1); X.tri(M, L, [0, ym, .44], G.goldD); X.tri(R, M, [0, ym, .44], G.goldD); } else { X.tri(L, D, M, c0); X.tri(D, R, M, c1); } }; beak(.985, .9, null, .645, 0xf3c14a, 0xffdc74); beak(null, .885, .805, .605, 0xc58a2c, 0xdda03c); B.add(X.geo()); }
    // とさかの前のみぞと、うしろの光る窓3つ・えり元の空気穴・ほおの切れこみ（どれも面にはる）
    { const X = Tris(), Y = Tris(), at0 = (a, y, d) => ang(a, profR([[.78, .53], [.9, .518], [1.06, .508], [1.13, .5], [1.27, .452]])(y) + d, y), slit = (Z, a, y, w, h, k, c, d) => { const q = (i, j) => at0(a + w * i + k * j, y + h * j, d); Z.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), c); };
      const bk = (y, z, w, h, e, c, Z) => { const n = [e, 1], l = hypot(e, 1), P = (x, t) => [x, y + t * h * n[1] / l, -(z - t * h * n[0] / l) - .003]; Z.quad(P(w, -1), P(-w, -1), P(-w, 1), P(w, 1), c); };
      for (const [y, h] of [[1.075, .03], [1.165, .03], [1.25, .025]]) { const e = y > 1.13 ? .29 : .037, z = y > 1.13 ? mix(.545, .5, (y - 1.13) / .155) : mix(.55, .545, (y - 1) / .13); bk(y, z, .05, h + .008, e, nvD, X); bk(y, z + .003, .042, h, e, 0x7df1fb, Y); }
      for (const s of [-1, 1]) { for (const i of [0, 1, 2]) slit(X, PI + s * (.4 + i * .15), 1.055, .045, .034, -s * .03, nvD, .006); for (const i of [0, 1]) slit(X, s * (.98 + i * .13), .945, .035, .034, s * .05, nvD, .008); }
      F.add(decal(X)); J.add(decal(Y)); }
    // 角：ペンペンのツノと同じ、目の上から外へ立つ刃。根元は眉のひさしのうしろにかくれる
    for (const s of [-1, 1]) {
      const X = Tris(), a = ang(s * .74, .485, 1.15), b = ang(s * .26, .485, 1.15), f = ang(s * .5, .56, 1.15), k = ang(s * .5, .42, 1.15), t = [s * .5, 1.74, .13], q = (p, r, c) => s > 0 ? X.tri(p, r, t, c) : X.tri(r, p, t, c);
      q(b, f, 0xffdf78); q(f, a, 0xefb63a); q(a, k, 0xb9812a); q(k, b, 0xc98f2e); B.add(X.geo());
      const e = place([s * .505, 1.05, -.02], [s, 0, 0]); drum(B, e, .115, -.04, .06, wh, whD, { n: 12, r2: .08, wall: .035 }); drum(B, e, .079, 0, .036, nv, nvD, { n: 12, ink: 0, r2: .046 }); drum(J, e, .046, 0, .05, 0x7df1fb, 0x4d93b8, { n: 12, ink: 0 });
      // 耳のうしろの羽：うしろ上へとがる板（ヒレの形）
      const w = place([s * .525, 1.06, -.06], [s, 0, -.12], [0, 1, 0]), r = Math.sign(w(1, 0, 0)[2] - w(0, 0, 0)[2]), pt = [[0, -.075], [.13, -.045], [.33, .17], [.12, .1], [0, .075]].map(([a, b]) => [-r * a, b]); if (r > 0) pt.reverse(); plate(B, pt, w, -.012, .016, wh, whD, { c: [-r * .09, .02], back: whD });
      const pn = [[.04, -.04], [.125, -.02], [.24, .095], [.115, .06], [.04, .04]].map(([a, b]) => [-r * a, b]); if (r > 0) pn.reverse(); plate(B, pn, w, .014, .02, nv, nv, { c: [-r * .1, .015], ink: 0 });
    }
    { const m = face(0, .518, 1.262, 0, .27); plate(B, MARK.map(([x, y]) => [x * .15, y * .15]), m, -.03, .03, 0xffe05c, 0xe0a93c, { cut: 1 }); }
    return { steel: B.geo(), felt: F.geo(), glass: J.geo() };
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
  const BLUE = { red: 0x2f64ba, dark: 0x234a92, lite: 0x4078cc, in: 0x24488c, inD: 0x1b3870 };   // 騎士のマント（赤マントの色ちがい。20種ができても残す＝作者 2026-12-24）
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

  // ===== 背中の物（リュック・ゼンマイ・ジェットパック・翼）の部品 =====
  // bk：背中に置く小さな座標。m(x, y, d) は、うしろから見て x 右・y 上・d 手前（＝体のうしろ）
  const bk = (x, y, z) => place([x, y, z], [0, 0, -1]), nrm = v => { const l = hypot(...v) || 1; return v.map(x => x / l); };
  // 角の丸い四角（半分の幅 w・高さ h・角の丸み r）。左回り
  const rr = (w, h, r, n = 3) => [[1, -1, -PI / 2], [1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI]].flatMap(([sx, sy, a]) => Array.from({ length: n + 1 }, (_, i) => [sx * (w - r) + cos(a + i / n * PI / 2) * r, sy * (h - r) + sin(a + i / n * PI / 2) * r]));
  const flipX = pts => pts.map(([x, y]) => [-x, y]).reverse();
  // ふっくらした板：形 pts を、前の角を bv だけ落として押し出す（袋・箱・金具）。cols [前, 落とした角, 横]。holes 穴・wall 穴の内側の色・back うしろの面も同じに作る
  function pad(B, pts, m, d0, d1, bv, cols, o) {
    const { holes = [], wall, back, ink = 1 } = o || {}, X = Tris(), n = pts.length;
    const IN = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], e = nrm([p[0] - a[0], p[1] - a[1]]), g = nrm([b[0] - p[0], b[1] - p[1]]), u = nrm([-e[1] - g[1], e[0] + g[0]]), k = bv / max(.5, -e[1] * u[0] + e[0] * u[1]); return [p[0] + u[0] * k, p[1] + u[1] * k]; });
    const all = IN.concat(...holes), F = T.ShapeUtils.triangulateShape(IN.map(p => new T.Vector2(...p)), holes.map(h => h.map(p => new T.Vector2(...p))));
    const cap = (d, up) => { for (const f of F) { let [a, b, c] = f.map(i => all[i]); if (((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) !== up) [b, c] = [c, b]; X.tri(m(...a, d), m(...b, d), m(...c, d), cols[0]); } };
    cap(d1, true); if (back) cap(d0, false);
    const e0 = back ? d0 + bv : d0, e1 = d1 - bv;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = pts[i], b = pts[j], p = IN[i], q = IN[j]; X.quad(m(...a, e0), m(...b, e0), m(...b, e1), m(...a, e1), cols[2]); if (bv) X.quad(m(...a, e1), m(...b, e1), m(...q, d1), m(...p, d1), cols[1]); if (bv && back) X.quad(m(...p, d0), m(...q, d0), m(...b, e0), m(...a, e0), cols[1]);
    }
    for (const h of holes) h.forEach((a, i) => { const b = h[(i + 1) % h.length]; X.quad(m(...b, d0), m(...a, d0), m(...a, d1), m(...b, d1), wall); });
    B.add(X.geo()); if (ink) around(B, pts, m, mix(d0, d1, .35));
  }
  // 四角い輪（留め金）：外 a・内 b は同じ数の点
  function frame(B, a, b, m, d0, d1, col, side) {
    const X = Tris(), n = a.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; X.quad(m(...a[i], d1), m(...a[j], d1), m(...b[j], d1), m(...b[i], d1), col); X.quad(m(...a[i], d0), m(...a[j], d0), m(...a[j], d1), m(...a[i], d1), side); X.quad(m(...b[j], d0), m(...b[i], d0), m(...b[i], d1), m(...b[j], d1), side); } B.add(X.geo());
  }
  // 管：点 P をつなぐ丸い筒。r 半径（番号の関数でもよい）・k 角の数・col 色（番号の関数でもよい）
  function pipe(B, P, r, k, col, caps) {
    const X = Tris(), n = P.length, R = fn(r), cv = fn(col), V = a => new T.Vector3(...a); let u = null;
    const ring = P.map((p, i) => { const t = V(P[min(n - 1, i + 1)]).sub(V(P[max(0, i - 1)])).normalize(); u = u || (abs(t.y) < .9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0)); u = u.clone().addScaledVector(t, -u.dot(t)).normalize(); const w = t.clone().cross(u); return Array.from({ length: k }, (_, j) => { const a = j / k * PI * 2, c = cos(a), s = sin(a), d = [u.x * c + w.x * s, u.y * c + w.y * s, u.z * c + w.z * s]; return [p.map((v, q) => v + d[q] * R(i)), d]; }); });
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const q = (j + 1) % k, a = ring[i], b = ring[i + 1]; X.quad(a[j][0], a[q][0], b[q][0], b[j][0], cv(i), [a[j][1], a[q][1], b[q][1], b[j][1]]); }
    if (caps) for (let j = 0; j < k; j++) { const q = (j + 1) % k; X.tri(P[0], ring[0][q][0], ring[0][j][0], cv(0)); X.tri(P[n - 1], ring[n - 1][j][0], ring[n - 1][q][0], cv(n - 2)); }
    B.add(X.geo());
  }
  // ろくろの形：[半径, 高さ] を下から上へ。段ごとに角が立つ。o 置く所（まん中）
  const turn = (B, o, prof, n, col) => { const X = Tris(); for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1]; surf(X, (u, v) => { const p = ang(u * PI * 2, mix(a[0], b[0], v), mix(a[1], b[1], v)); return [p[0] + o[0], p[1], p[2] + o[1]]; }, n, 1, Array.isArray(col) ? col[i] : col); } B.add(X.geo()); };
  // 厚みのある布や革の1枚：f(u, v) が表の面。まわりのふちを th だけ内へ。戻り値は表の点と向き（ぬい目に使う）
  function sheet(B, f, nu, nv, th, col, side) {
    const X = surf(Tris(), f, nu, nv, col), e = 1e-3, nm = (u, v) => { const a = f(max(0, u - e), v), b = f(min(1, u + e), v), c = f(u, max(0, v - e)), d = f(u, min(1, v + e)), p = b.map((x, i) => x - a[i]), q = d.map((x, i) => x - c[i]); return nrm([p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]); };
    const E = [], loop = f(0, .5).every((x, k) => abs(x - f(1, .5)[k]) < 1e-3), lv = loop ? 0 : nv; for (let i = 0; i < nu; i++) E.push([i / nu, 0]); for (let i = 0; i < lv; i++) E.push([1, i / nv]); if (loop) E.push([1, 0]); for (let i = nu; i > 0; i--) E.push([i / nu, 1]); for (let i = lv; i > 0; i--) E.push([0, i / nv]); if (loop) E.push([0, 1]);   // 1周して閉じている面は、つぎ目に厚みの壁を作らない（表に線が出る）
    const q = E.map(([u, v]) => { const p = f(u, v), n = nm(u, v); return [p, p.map((x, i) => x - n[i] * th)]; }); q.forEach((a, i) => { if (loop && i % (nu + 1) === nu) return; const b = q[(i + 1) % q.length]; X.quad(a[1], b[1], b[0], a[0], side); });
    B.add(X.geo()); return (u, v) => [f(u, v), nm(u, v)];
  }
  // ぬい目：線 q(t)（0〜1）→ [点, 外の向き] にそって n 本の短い線
  function stitch(B, q, n, col, w = .009, gap = .42) {
    const X = Tris(); for (let i = 0; i < n; i++) { const [a, N] = q((i + gap / 2) / n), [b] = q((i + 1 - gap / 2) / n), d = nrm(b.map((v, k) => v - a[k])), s = [N[1] * d[2] - N[2] * d[1], N[2] * d[0] - N[0] * d[2], N[0] * d[1] - N[1] * d[0]], p = (o, k) => o.map((v, j) => v + s[j] * k * w / 2 + N[j] * .004); X.quad(p(a, -1), p(b, -1), p(b, 1), p(a, 1), col, [N, N, N, N]); }
    B.add(decal(X));
  }
  const along = (pts, t) => { const s = clamp(t, 0, 1) * (pts.length - 1), i = min(pts.length - 2, Math.floor(s)); return pts[i].map((v, k) => mix(v, pts[i + 1][k], s - i)); };
  // 肩ひもの道：背中の上から、胸を通って、背中の下へ（[角, 高さ]）。前へ出した手も輪の中に入るように、胸の前のほうを通す（2027-01-01。前は腕のすぐ前を通り、手を前へ出す構えで輪だけが体の横に残った）
  const LOOP = [[2.5, 1.0], [2.05, 1.05], [1.55, 1.05], [1.0, .965], [.68, .84], [.56, .68], [.66, .525], [1.05, .415], [1.65, .355], [2.35, .34]];
  const loopAt = (s, t, out, L = LOOP) => { const [a, y] = crv(L, t); return onBody(s * a, y, out); };
  const harness = (B, w, th, col, side, L = LOOP) => { for (const s of [1, -1]) { const P = [], N = []; for (let i = 0; i <= 22; i++) { const [a, y] = crv(L, i / 22); P.push(onBody(s * a, y, .006)); N.push([s * sin(a), .22 * (y - .5), cos(a)]); } strap(B, P, N, w, th, col, side); } };

  // ===== 冒険おもちゃリュック =====
  // 茶の革。ふた（ぬい目・金の留め金）・前の袋・わきの袋・左上から木の定規。うしろ姿がいちばん見える
  const PACKP = [0, 1.0, -.42];   // 背負う所（ここを中心に少しはねる）
  function pack() {
    const F = Bag(), A = Bag(), H = Bag(), L = { a: 0xa9764b, b: 0xb98658, c: 0x956540, d: 0x7a4e35, st: 0x5d3a26 };
    // 袋：下がふくらんだ、角の丸い箱
    const K = [[.150, .02, -.60], [.155, .27, -.76], [.185, .36, -.83], [.27, .405, -.868], [.46, .42, -.88], [.68, .405, -.866], [.88, .37, -.83], [1.03, .34, -.78], [1.075, .28, -.72]], se = v => Math.sign(v) * Math.pow(abs(v), .42);
    F.add(surf(Tris(), (u, v) => { const [y, w, z] = crv(K, v), a = u * PI * 2, c = (z - .34) / 2, h = (-.34 - z) / 2; return [se(sin(a)) * w, y, c + se(cos(a)) * h * (w < .1 ? w / .1 : 1)]; }, 32, 12, (u, v) => v < .3 ? L.d : L.a).geo());
    // ふた：体の側から上をこえて、うしろへたれる。下の角は丸い
    const D = [[.752, -.925, .30], [.765, -.93, .35], [.81, -.935, .375], [.90, -.925, .375], [.99, -.895, .37], [1.07, -.83, .362], [1.115, -.72, .355], [1.125, -.60, .35], [1.10, -.48, .345], [1.02, -.42, .34]];
    const flap = sheet(F, (u, v) => { const [y, z, w] = crv(D, v), x = 1 - 2 * u, e = Math.pow(abs(x), 5), up = smooth(.45, .75, v); return [x * w, y - e * .035 * up, z + e * .055 * (1 - up)]; }, 12, 14, .034, L.b, L.d);
    stitch(F, t => flap(...along([[.07, .72], [.07, .3], [.075, .14], [.14, .06], [.5, .055], [.86, .06], [.925, .14], [.93, .3], [.93, .72]], t)), 34, L.st);
    // 留め革と金の留め金
    const m = bk(0, .78, -.93), tg = [[.04, .17], [-.04, .17], ...Array.from({ length: 7 }, (_, i) => [-cos(i / 6 * PI) * .043, -.15 - sin(i / 6 * PI) * .035])];
    pad(F, tg, m, -.04, .018, .006, [L.a, L.b, L.d]); frame(A, rr(.068, .066, .014, 2), rr(.04, .038, .006, 2), m, 0, .04, G.gold, G.goldD); pad(A, [[-.008, -.01], [.008, -.01], [.008, .055], [-.008, .055]], m, .018, .046, 0, [G.goldL, G.gold, G.goldD], { ink: 0 });
    // 前の袋
    const q = bk(0, .385, -.85); pad(F, rr(.262, .185, .06), q, 0, .1, .028, [L.a, L.c, L.c]);
    const fl = [[0, -.015], [.272, .05], [.282, .165], [.255, .2], [-.255, .2], [-.282, .165], [-.272, .05]]; pad(F, fl, q, .06, .128, .012, [L.b, L.b, L.d]);
    stitch(F, t => { const [x, y] = along([[-.255, .16], [-.248, .075], [-.124, .043], [0, .014], [.124, .043], [.248, .075], [.255, .16]], t); return [q(x, y, .128), q.f]; }, 20, L.st); rivet(A, q(0, .055, .128) && ((x, y, d) => q(x, y + .055, .127 + d)), .024, G.goldL);
    // わきの袋
    for (const s of [1, -1]) { const w = place([s * .40, .41, -.61], [s, 0, -.12]); pad(F, rr(.13, .2, .05), w, -.05, .125, .026, [L.a, L.c, L.c]); pad(F, [[0, .02], [.13, .05], [.142, .18], [.12, .21], [-.12, .21], [-.142, .18], [-.13, .05]], w, .06, .152, .012, [L.b, L.b, L.d]); rivet(A, (x, y, d) => w(x, y + .075, .151 + d), .018, G.goldL, 6); }
    // 木の定規（左上。目もりは内側のふち）
    const r = place([.425, 1.11, -.6], [0, 0, -1], [.27, 1, 0]), wd = 0xe9b878; plate(F, [[-.055, -.3], [.055, -.3], [.055, .27], [-.055, .27]], r, -.013, .013, wd, 0xc18a4c, { back: wd });
    { const X = Tris(), k = 0x6b4526; for (let i = 0; i < 9; i++) { const y = .235 - i * .038, l = i % 2 ? .02 : .036; X.quad(r(.055 - l, y - .004, .0145), r(.055, y - .004, .0145), r(.055, y + .004, .0145), r(.055 - l, y + .004, .0145), k); X.quad(r(.055 - l, y + .004, -.0145), r(.055, y + .004, -.0145), r(.055, y - .004, -.0145), r(.055 - l, y - .004, -.0145), k); } F.add(decal(X)); }
    harness(H, .078, .03, L.a, L.d, [...LOOP.slice(0, 9), [2.3, .34], [2.75, .35]]);
    const f = F.geo(), a = A.geo(); for (const g of [f, a]) { g.translate(...PACKP.map(v => -v)); g.computeBoundingSphere(); } return { felt: f, gold: a, strap: H.geo() };
  }
  // 背負った荷物のゆれ：重りが少しおくれてついてくる。上を中心に、はねる・かたむく（ms：動かす形。形の原点が背負う所 at）
  function bounce(ms, at) {
    const o = new T.Vector3(), q = new T.Vector3(), v = new T.Vector3(), o0 = new T.Vector3(), d = new T.Vector3(); let on = false; for (const m of ms) m.position.set(...at);
    return (dt, S) => {
      if (!(dt > 0)) return; const pa = ms[0].parent; pa.updateWorldMatrix(true, false); o.set(at[0], at[1] - .4, at[2] - .2).applyMatrix4(pa.matrixWorld);
      if (!on || o.distanceTo(o0) > 1) { q.copy(o); v.set(0, 0, 0); on = true; } else { const h = min(dt, .1) / 3; for (let i = 0; i < 3; i++) { d.copy(o0).lerp(o, (i + 1) / 3).sub(q).multiplyScalar(190 * h); v.add(d).multiplyScalar(Math.exp(-7 * h)); q.addScaledVector(v, h); } }
      o0.copy(o); d.copy(q); pa.worldToLocal(d); d.x -= at[0]; d.y -= at[1] - .4; d.z -= at[2] - .2;
      // 走る間は、足の運び（1秒に約4歩）に合わせてはねる
      const r = min(S.v / 6.4, 1.3) * (1 - S.air), b = r * abs(sin(S.t * 13)), y = clamp(d.y * .55, -.025, .04) + b * .03, rx = clamp(-d.z * .12 + max(0, d.y) * .9, -.015, .1) + b * .09, rz = clamp(d.x * .5, -.07, .07); for (const m of ms) { m.position.y = at[1] + y; m.rotation.set(rx, 0, rz); }
    };
  }

  // ===== スチームゼンマイ =====
  // 背中の大きな歯車（銅の輪・鋲）から太い軸がのび、先に蝶形のねじ巻き。銅の管のたすきと、前の両わきに小さい歯車。走ると速く回る
  const ZM = { y: .7, z: -.5 };
  const cogPts = (n, ro, ri) => Array.from({ length: n * 4 }, (_, i) => { const a = (Math.floor(i / 4) + [-.27, -.17, .17, .27][i % 4]) / n * PI * 2, r = i % 4 === 1 || i % 4 === 2 ? ro : ri; return [sin(-a) * r, cos(a) * r]; });
  function zenmai() {
    const S = Bag(), W = Bag(), K = Bag(), C2 = Bag(), cu = { a: 0xc87c4e, d: 0x9a5a36, l: 0xdc9464 }, gd = { a: 0xd9ab55, l: 0xf0cd80, d: 0xa07a3a };
    // とまっている物：下の台・銀の留め具4つ・銅の管
    drum(S, bk(0, ZM.y, ZM.z), .205, -.16, .035, 0x5d4030, 0x5d4030, { n: 16 });
    const PL = [[2.62, .87], [2.25, .95], [1.75, 1.01], [1.2, .965], [.82, .86], [.66, .7], [.75, .53], [1.1, .41], [1.7, .36], [2.25, .42], [2.62, .53]];
    for (const s of [1, -1]) {
      const P = Array.from({ length: 27 }, (_, i) => loopAt(s, i / 26, .034, PL)); pipe(S, P, .035, 8, i => i === 6 || i === 19 ? cu.d : cu.a);
      for (const t of [.3, .7]) pipe(S, [0, .5, 1].map(k => loopAt(s, t + (k - .5) * .05, .034, PL)), .05, 9, gd.d, 1);
      for (const [a, y] of [PL[0], PL[10]]) { const p = onBody(s * a, y, -.03), m = place(p, [s * sin(a), 0, cos(a)]); pad(S, rr(.05, .052, .008, 1), m, 0, .1, .01, [0x9a9ca8, 0xb9bcc8, 0x6f7280]); rivet(S, (x, y, d) => m(x, y, .099 + d), .018, 0x787b88, 6); }
    }
    // 大きな歯車（原点は歯車のまん中）
    const m = bk(0, 0, 0), g8 = cogPts(8, .295, .235); pad(W, g8, m, .025, .1, .012, [gd.a, gd.l, gd.d], { back: 1 });
    drum(W, m, .18, .09, .122, cu.a, cu.d, { n: 20 }); drum(W, m, .112, .115, .15, gd.a, gd.d, { n: 18, r2: .082, wall: .12 }); { const X = Tris(), h = ngon(.083, 18, 0); h.forEach((p, i) => X.tri(m(0, 0, .124), m(...p, .124), m(...h[(i + 1) % 18], .124), 0x4a3428)); W.add(decal(X)); }
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * PI * 2; rivet(W, (x, y, d) => m(x + sin(a) * .147, y + cos(a) * .147, .121 + d), .0155, cu.l, 6); }
    // ねじ巻き：軸・銅の輪・蝶形の板（丸い穴2つ）
    drum(K, m, .06, .1, .66, gd.l, gd.a, { n: 14 }); drum(K, m, .078, .3, .345, cu.a, cu.d, { n: 14, back: cu.d }); drum(K, m, .078, .43, .47, gd.a, gd.d, { n: 14, back: gd.d });
    const w = [[0, .082], [.07, .09], [.13, .117], [.19, .147], [.25, .163], [.305, .166], [.36, .154], [.405, .126], [.438, .08]], half = [...w.map(([y, x]) => [x, y]), [0, .452]], R = half.slice(0, -1), pts = [...R.slice(1).reverse().map(([x, y]) => [x, -y]), ...half, ...R.slice(1).reverse().map(([x, y]) => [-x, y]), [-.082, 0], ...R.slice(1).map(([x, y]) => [-x, -y]), [0, -.452]];
    pad(K, pts, m, .47, .57, .018, [gd.a, gd.l, gd.d], { back: 1, wall: gd.d, holes: [1, -1].map(s => ngon(1, 14, 0).map(([x, y]) => [x * .075, s * .292 + y * .098])) });
    // 小さい歯車（前の両わき。原点はまん中・+z が外）
    const c = place([0, 0, 0], [0, 0, 1]); pad(C2, cogPts(8, .1, .076), c, 0, .034, .006, [gd.a, gd.l, gd.d]); drum(C2, c, .044, .03, .05, cu.a, cu.d, { n: 10 });
    return { base: S.geo(), wheel: W.geo(), key: K.geo(), cog: C2.geo() };
  }

  // ===== ジェットパック =====
  // 銀の機械（金の丸い窓・銅の管）と、両わきの銀の筒（金の帯・ひれ）。下の噴き口から青い炎：ふだんは小さく、走る・跳ぶと少し、ホバリング（fly）で大きく
  const JT = { x: .475, z: -.6, y: .205, x2: .235, z2: -.53, y2: .335 };
  function jet() {
    const S = Bag(), A = Bag(), c = { a: 0xb2bccb, l: 0xd3dbe6, m: 0x98a4b6, d: 0x6c7a90, dd: 0x55647e, k: 0x333c4e }, cu = { a: 0xc67a48, d: 0x9c5a33 }, gd = { a: 0xeab93f, d: 0xb98a2c };
    for (const s of [1, -1]) {
      const o = [s * JT.x, JT.z], n = 14;
      // 噴き口（3段）・下のすぼまり・筒・丸い頭・ふた
      turn(S, o, [[0, .25], [.086, .2], [.1, .2], [.093, .245], [.084, .247], [.088, .252], [.078, .295], [.07, .297], [.074, .302], [.066, .345], [.14, .42], [.15, .45]], n, [c.k, c.d, c.d, c.k, c.k, c.d, c.k, c.k, c.d, c.dd, c.dd]);
      turn(S, o, [[.15, .45], [.15, .98]], n, c.a); { const D = [[.15, .98], [.144, 1.045], [.122, 1.11], [.086, 1.155], [.05, 1.175]], X = Tris(); surf(X, (u, v) => { const [r, y] = crv(D, v), p = ang(u * PI * 2, r, y); return [p[0] + o[0], p[1], p[2] + o[1]]; }, n, 4, c.a); S.add(X.geo()); }
      turn(S, o, [[.058, 1.165], [.058, 1.225], [0, 1.228]], 12, [c.m, c.l]);
      for (const [y0, y1] of [[.452, .512], [.925, .985]]) { const K = Bag(); hoop(K, () => .163, y0, y1, { seg: n, th: .016, col: gd.a, lip: gd.d }); A.add(K.geo(), undefined, at(o[0], 0, o[1])); }
      // ひれ（外とうしろ）
      for (const f of [[s, 0, 0], [0, 0, -1]]) { const R = [-f[2], 0, f[0]], m = (x, y, d) => [o[0] + f[0] * x + R[0] * d, y, o[1] + f[2] * x + R[2] * d]; m.f = R; pad(A, [[.145, .5], [.255, .43], [.255, .6], [.145, .7]], m, -.016, .016, .006, [gd.a, 0xf6d36a, gd.d], { back: 1 }); }
      // 銅の管：筒の頭から上をまわって機械へ（ふしの黒い線）
      const H = [[JT.x, 1.2], [JT.x, 1.275], [.44, 1.345], [.365, 1.372], [.29, 1.345], [JT.x2, 1.275], [JT.x2, 1.13]], tt = []; for (let i = 0; i <= 8; i++) { tt.push(i / 8); if (i < 8) tt.push((i + .87) / 8); }
      pipe(A, tt.map(t => { const [x, y] = crv(H, t); return [s * x, y, JT.z + .02 * t]; }), .038, 8, i => i % 2 ? 0x7d452a : cu.a); turn(A, [s * JT.x2, JT.z + .02], [[.0, 1.12], [.055, 1.12], [.055, 1.17], [.04, 1.172]], 12, gd.a);
      // わきの箱・小さい噴き口・筒との つなぎ
      const m = bk(s * JT.x2, .8, -.42); pad(S, rr(.086, .335, .012, 1), m, -.12, .235, .016, [c.m, c.l, c.d]); for (const x of [-.05, .05]) rivet(S, (a, b, d) => m(a + x, b + .285, .234 + d), .011, c.d, 5);
      turn(S, [s * JT.x2, JT.z2], [[0, .36], [.068, .33]], 12, c.k); turn(A, [s * JT.x2, JT.z2], [[.068, .33], [.08, .33], [.077, .368], [.06, .368]], 12, cu.a); turn(S, [s * JT.x2, JT.z2], [[.072, .368], [.045, .47]], 12, 0x8f8378);
      pad(S, rr(.05, .115, .01, 1), bk(s * .335, .72, -.5), -.04, .13, .012, [c.dd, c.d, c.k]);
      // 細い銅の管（うしろの面）
      const Q = [[.172, .95], [.172, .82], [.172, .68], [.162, .6], [.1, .575]]; pipe(A, Array.from({ length: 9 }, (_, i) => { const [x, y] = crv(Q, i / 8); return [s * x, y, -.715]; }), .023, 6, cu.a, 1); pipe(A, [[s * .172, .985, -.715], [s * .172, .94, -.715]], .033, 7, gd.d, 1); pipe(A, [[s * .14, .583, -.715], [s * .105, .576, -.715]], .033, 7, gd.d, 1); pad(S, rr(.04, .03, .008, 1), bk(s * .178, .955, -.6), 0, .1, .008, [c.dd, c.d, c.k], { ink: 0 });
    }
    // まん中の機械
    const M0 = [[-.075, -.35], [.075, -.35], [.108, -.27], [.108, -.05], [.138, .02], [.138, .34], [-.138, .34], [-.138, .02], [-.108, -.05], [-.108, -.27]], m = bk(0, .72, -.42); pad(S, M0, m, -.1, .325, .02, [c.a, c.l, c.d]);
    pad(S, [[-.115, 0], [.115, 0], [.1, .07], [.05, .112], [-.05, .112], [-.115, .06]], place([-.088, 1.05, -.6], [-1, 0, 0]), -.176, 0, .014, [c.m, c.l, c.l], { back: 1 });
    { const X = Tris(), k = .3275, w = bk(0, .985, -.42); X.quad(w(-.08, -.015, k), w(.08, -.015, k), w(.08, .015, k), w(-.08, .015, k), c.dd); S.add(decal(X)); }
    const w = bk(0, .84, -.42); drum(A, w, .09, .31, .35, gd.a, gd.d, { n: 20, r2: .064, wall: .332 }); { const X = Tris(), h = ngon(.066, 20, 0); h.forEach((p, i) => X.tri(w(0, 0, .336), w(...p, .336), w(...h[(i + 1) % 20], .336), 0xb18355)); A.add(decal(X)); }
    const q = bk(0, .565, -.42); pad(S, rr(.08, .085, .006, 1), q, .32, .336, .004, [c.l, c.l, c.d]); for (const x of [-.058, .058]) for (const y of [-.062, .062]) rivet(S, (a, b, d) => q(a + x, b + y, .335 + d), .0105, c.d, 5);
    harness(S, .092, .036, c.dd, c.k, [...LOOP.slice(0, 6), [.68, .54], [1.05, .465], [1.65, .45], [2.2, .5], [2.6, .56]]);
    // 炎：形の原点は噴き口の高さ
    const fl = (x, z, r, L, nl) => { const X = Tris(), R = [[0, -L], [r * .42, -L * .74], [r * .92, -L * .42], [r * 1.1, -L * .2], [r * .8, 0]]; const put = (R, f, n, k) => surf(X, (u, v) => { const [a, y] = lin(R, v), p = f(sin(u * PI * 2) * a, y, cos(u * PI * 2) * a); return [p[0] + x, p[1], p[2] + z]; }, n, k, 0xffffff);
      put(R, (a, y, c) => [a, y, c], 10, 4); for (let i = 0; i < nl; i++) { const t = (i + .3) / nl * PI * 2, e = i % 2 ? .56 : .7; put([[0, -L * e], [r * .42, -L * e * .62], [r * .5, -L * .14]], (a, y, c) => { const k = r * (.6 + .85 * clamp(-y / L, 0, 1)); return [a + sin(t) * k, y, c + cos(t) * k]; }, 5, 2); } return X.geo(); };
    const F1 = Bag(), F2 = Bag(); for (const s of [1, -1]) { F1.add(fl(s * JT.x, JT.z, .088, .4, 5)); F2.add(fl(s * JT.x2, JT.z2, .06, .26, 3)); }
    return { steel: S.geo(), gold: A.geo(), f1: F1.geo(), f2: F2.geo() };
  }

  // ===== カッコいい翼 =====
  // 背中の金の台（青い石）から金の骨が上へのび、白銀の羽が2段に重なる。ふだんは たたんで、飛ぶ（fly）と広げて はばたく。空中では半分ひらく
  // 形は部品ごとの小さな座標で持ち、部品の置き方だけを計算して1つの形に書きこむ（左右は鏡うつし）
  const WG = {
    root: [.24, .715, -.56], l1: .46, l2: .42,
    // [骨にそった場所（0〜1 付け根の骨・1〜2 先の骨）, 長さ, 幅, 広げた角, たたんだ角, たたんだ長さの割合]
    main: [[1.97, 1.02, .155, 41, -75, .72], [1.8, .98, .155, 28, -78, .8], [1.6, .9, .155, 15, -81, .89], [1.38, .8, .15, 2, -84, .98], [1.15, .7, .15, -11, -87, 1.05], [.95, .6, .145, -25, -90, 1.1], [.75, .52, .14, -40, -94, 1.1], [.55, .45, .13, -56, -98, 1], [.35, .38, .12, -73, -102, .9]],
    sub: [[1.84, .5, .125, 33, -73, .82], [1.6, .47, .125, 20, -77, .88], [1.36, .43, .125, 7, -81, .94], [1.1, .39, .12, -8, -85, 1], [.88, .35, .115, -24, -89, 1.05], [.66, .31, .11, -41, -94, 1], [.45, .27, .1, -59, -99, .95]],
  };
  function wings() {
    const A = Bag(), J = Bag(), gd = { a: 0xf3c24a, l: 0xfbe08a, d: 0xb98a2e }, bl = { a: 0x4f9ad8, l: 0x9cd2f5, d: 0x2f6cae }, out = [];
    // 台
    const m = bk(0, .72, -.47); pad(A, [[0, -.215], [.092, -.11], [.092, .135], [-.092, .135], [-.092, -.11]], m, -.08, .105, .016, [gd.a, gd.l, gd.d]);
    const br = [[.085, -.09], [.175, -.185], [.24, -.135], [.158, -.045], [.158, .05], [.245, .145], [.185, .2], [.085, .105]];
    for (const p of [br, flipX(br)]) pad(A, p, m, -.08, .125, .014, [gd.a, gd.l, gd.d]);
    plate(J, [[0, -.145], [.052, -.08], [.052, .085], [-.052, .085], [-.052, -.08]], m, .1, .112, bl.a, bl.d); { const X = Tris(); X.tri(m(-.052, .085, .1125), m(-.052, -.02, .1125), m(.052, .085, .1125), bl.l); J.add(decal(X)); }
    for (const s of [1, -1]) plate(J, [[0, -.075], [.05, 0], [0, .075], [-.05, 0]], (x, y, d) => m(s * .205 + x, .0 + y, d), .02, .1, [bl.a, bl.l, bl.a, bl.d], bl.d, { apex: .03, ink: 0 });
    // 骨2本と、つなぎ目の丸い石
    const z = place([0, 0, 0], [0, 0, 1]), a1 = Bag(), a2 = Bag(), st = Bag(), c = [gd.a, gd.l, gd.d];
    pad(a1, [[-.08, -.055], [.12, -.07], [.32, -.062], [.42, -.09], [.5, -.03], [.47, .06], [.33, .058], [.12, .055], [-.08, .05]], z, -.034, .034, .014, c, { back: 1 });
    pad(a2, [[-.06, -.085], [.05, -.1], [.14, -.062], [.35, -.05], [.475, .02], [.42, .05], [.15, .062], [.05, .1], [-.06, .085]], z, -.04, .04, .014, c, { back: 1 });
    { const X = Tris(), k = [[0, -.074], [.032, -.069], [.054, -.052], [.06, -.036]]; for (const s of [1, -1]) surf(X, (u, v) => { const [r, y] = lin(k, v), a = -u * PI * 2 * s; return [sin(a) * r, cos(a) * r, y * s]; }, 12, 3, (u, v) => v > .7 ? bl.d : u > .75 && v < .7 ? bl.l : bl.a); st.add(X.geo()); }
    // 羽1枚：先がななめの細長い板。まん中のすじで、上は白・下は青い影
    const fe = (L, w, hi, lo) => {
      const X = Tris(), h = .0045, up = [[0, .24], [.16, .5], [.86, .5], [1, .2]], dn = [[0, -.24], [.16, -.5], [.74, -.5], [1, .2]], mid = [[0, 0], [.16, .02], [.8, .06], [1, .2]], p = (q, z) => [q[0] * L, q[1] * w, z];
      for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const zz = k => k === 0 || k === 3 ? h * .4 * s * (k ? 0 : 1) : h * s, a = p(mid[i], zz(i)), b = p(mid[i + 1], zz(i + 1)), u0 = p(up[i], 0), u1 = p(up[i + 1], 0), d0 = p(dn[i], 0), d1 = p(dn[i + 1], 0); if (s > 0) { X.quad(a, b, u1, u0, hi); X.quad(d0, d1, b, a, lo); } else { X.quad(b, a, u0, u1, hi); X.quad(d1, d0, a, b, lo); } } return X.geo();
    };
    const fs = [...WG.main.map(q => fe(q[1], q[2], 0xf1f5fc, 0xc4d0e8)), ...WG.sub.map(q => fe(q[1], q[2], 0xfcfdff, 0xd2dcef))];
    const raw = b => { const g = b.geo(); SHARED.delete(g); return g; }, N0 = 3;   // 部品の番号：0 台・1 付け根の骨・2 先の骨・3〜 羽
    return { feather: rig(fs.map((g, i) => [g, N0 + i, [1, -1]])), gold: rig([[raw(A), 0, [1]], [raw(a1), 1, [1, -1]], [raw(a2), 2, [1, -1]]]), gem: rig([[raw(J), 0, [1]], [raw(st), 2, [1, -1]]]) };
  }
  // 部品の置き方：k 広がり（0 たたむ 〜 1 広げる）・f1 f2 f3 はばたきの角（付け根・先の骨・羽先）
  function wingPose(M, k, f1, f2, f3) {
    const R = PI / 180, e = k * k * (3 - 2 * k), W = new T.Matrix4().compose(new T.Vector3(...WG.root), new T.Quaternion().setFromEuler(new T.Euler(mix(.13, 0, e), mix(-.16, .3, e), 0, 'YXZ')), new T.Vector3(1, 1, 1)), Q = new T.Matrix4();
    const a1 = mix(80, 57, e) * R + f1, a2 = mix(-57, 46, e) * R + f2, E = [cos(a1) * WG.l1, sin(a1) * WG.l1], set = (i, x, y, z, a, sx) => { M[i].makeRotationZ(a).multiply(Q.makeScale(sx, 1, 1)); M[i].setPosition(x, y, z); M[i].premultiply(W); };
    M[0].identity(); set(1, 0, 0, 0, a1, 1); set(2, E[0], E[1], -.004, a2, 1);
    const n = WG.main.length; WG.main.concat(WG.sub).forEach(([s, , , ao, ac, sc], i) => { const b = i >= n, j = b ? i - n : i, q = s < 1 ? [cos(a1) * WG.l1 * s, sin(a1) * WG.l1 * s] : [E[0] + cos(a2) * WG.l2 * (s - 1), E[1] + sin(a2) * WG.l2 * (s - 1)], o = s / 2; set(3 + i, q[0], q[1], (b ? .125 : .235) - j * .0125 - .075 * (1 - e), mix(ac, ao, e) * R + mix(f2, f3, o), mix(sc, 1, e)); });
  }
  // 部品の並び [形, 番号, [1] か [1, -1]（-1 は左右の写し）, 色（形が色を持たないとき）] → rigGeo に渡すデータ
  const rig = parts => { const K = { position: [], normal: [], onrm: [], tcol: [], id: [], sd: [] }; for (const [g, id, ss, c] of parts) { const q = Bag().add(g.clone ? g.clone() : g, c).geo(); SHARED.delete(q); const n = q.attributes.position.count; for (const s of ss) for (let i = 0; i < n; i++) { const j = s < 0 ? i - i % 3 + [0, 2, 1][i % 3] : i; for (const k of ['position', 'normal', 'onrm', 'tcol']) K[k].push(...q.attributes[k].array.slice(j * 3, j * 3 + 3)); K.id.push(id); K.sd.push(s); } } return K; };
  // 部品を1つの形に書きこむ
  function rigGeo(K) {
    const g = new T.BufferGeometry(), n = K.id.length; for (const k of ['position', 'normal', 'onrm', 'tcol']) g.setAttribute(k, new T.Float32BufferAttribute(K[k], 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(n * 2), 2));
    g.boundingSphere = new T.Sphere(new T.Vector3(0, .9, -.5), 2.2);
    const put = M => { for (const [k, w] of [['position', 1], ['normal', 0], ['onrm', 0]]) { const a = K[k], b = g.attributes[k], o = b.array; for (let i = 0, j = 0; i < n; i++, j += 3) { const e = M[K.id[i]].elements, x = a[j], y = a[j + 1], z = a[j + 2]; o[j] = K.sd[i] * (e[0] * x + e[4] * y + e[8] * z + w * e[12]); o[j + 1] = e[1] * x + e[5] * y + e[9] * z + w * e[13]; o[j + 2] = e[2] * x + e[6] * y + e[10] * z + w * e[14]; } b.needsUpdate = true; } };
    return [g, put];
  }

  // ===== 体に巻く布の部品（マフラー・ローブで使う） =====
  // 角ごとの数：K は [角, 値] を角の順に（1周ぶん。角の始まりは K[0]）。1周して、なめらかにつながる
  const ring = K => { const n = K.length, a0 = K[0][0], T2 = PI * 2, at = i => [K[((i % n) + n) % n][0] + T2 * Math.floor(i / n), K[((i % n) + n) % n][1]], sl = i => { const p = at(i - 1), q = at(i + 1); return (q[1] - p[1]) / (q[0] - p[0]); };
    return a => { a = a0 + (((a - a0) % T2) + T2) % T2; let i = 0; while (i < n - 1 && a >= K[i + 1][0]) i++; const p = at(i), q = at(i + 1), h = q[0] - p[0], t = (a - p[0]) / h, u = t * t, w = u * t; return p[1] * (2 * w - 3 * u + 1) + q[1] * (3 * u - 2 * w) + h * (sl(i) * (w - 2 * u + t) + sl(i + 1) * (w - u)); }; };
  const sym = K => ring([...K.slice(1, -1).reverse().map(([a, v]) => [-a, v]), ...K]);   // 左右対称（[0〜π の角, 値]。0 と π を入れる）
  // 帯の断面を、しわの所で切り分けた j（-1 下 〜 1 上）の並びにする。しわ [a0, a1, 始めの j, 終わりの j, 太さ]：角 a0 から a1 へ細くなる影の三角。下から順に書く（重ねない）
  function foldStrips(folds, cl, dk) {
    const n = folds.length, S = [cl, cl]; for (let i = 0; i < n; i++) S.push(dk, cl); S.push(cl);
    const js = a => {
      const E = []; for (const [a0, a1, j0, j1, w] of folds) { const t = (a - a0) / (a1 - a0), k = clamp(t, 0, 1), j = mix(j0, j1, k), h = t < 0 || t > 1 ? 0 : w * (k < .16 ? smooth(0, .16, k) : Math.pow(1 - (k - .16) / .84, .8)); E.push(j - h, j + h); }
      E.unshift(-1, min(-.86, (E.length ? E[0] : 1) - .06)); E.push(max(.86, E[E.length - 1] + .06), 1);
      for (let i = 1; i < E.length - 1; i++) E[i] = clamp(E[i], E[i - 1] + .004, 1 - .004 * (E.length - 1 - i)); return E; };   // 幅 0 の帯を作らない（面の向きが決まらないため）
    return { n: S.length, js, col: v => S[min(S.length - 1, Math.floor(v * S.length))], j: (a, v) => { const O = js(a), q = clamp(v, 0, 1) * S.length, i = min(S.length - 1, Math.floor(q)); return mix(O[i], O[i + 1], q - i); } };
  }
  // 首のまわりの布の輪：top・bot 上と下の高さ・bu ふくらみ（どれも角の関数）。a0 つなぎ目の角（ここから1周）
  function loop(B, o) {
    const { top, bot, bu, folds, cl, dk, seg = 36, a0 = 0, rip = .006 } = o, F = foldStrips(folds, cl, dk), IN = -.02, Y = (a, j) => mix(bot(a), top(a), (j + 1) / 2);
    const out = (a, j) => IN + (bu(a) - IN) * Math.pow(max(0, 1 - j * j), .45) + rip * cos(j * 9 + a * 2) * (1 - j * j);
    B.add(surf(Tris(), (u, v) => { const a = a0 + u * PI * 2, j = F.j(a, v); return onBody(a, Y(a, j), out(a, j)); }, seg, F.n, (u, v) => F.col(v)).geo());
    const kn = a => F.js(a).map(j => [Y(a, j), out(a, j)]);   // 断面の折れ線（実際に描く面と同じ）
    return { kn, seg, a0, at: (a, y) => { const k = kn(a); for (let i = 0; i < k.length - 1; i++) if (y >= k[i][0] && y <= k[i + 1][0]) return mix(k[i][1], k[i + 1][1], (y - k[i][0]) / (k[i + 1][0] - k[i][0])); return -9; } };
  }
  // 輪のふち線：上（e=1）か下（e=-1）のふちで、下にある物（under(a, y) の出かた）から布が出てくる所に置く
  function loopInk(B, R, e, under) {
    const P = [], D = [], N = [], n = R.seg;
    for (let i = 0; i <= n; i++) {
      const a = R.a0 + i / n * PI * 2, k = e > 0 ? R.kn(a).reverse() : R.kn(a); let y = k[0][0], w = k[0][1];
      find: for (let q = 0; q < k.length - 1; q++) for (let t = 0; t < 1; t += .05) { y = mix(k[q][0], k[q + 1][0], t); w = mix(k[q][1], k[q + 1][1], t); if (w > under(a, y) + .004) break find; }
      const p = onBody(a, y, w + .003), q = onBody(a, y + e * .02, w + .004); P.push(p); D.push(q.map((v, c) => v - p[c])); N.push([sin(a), 0, cos(a)]);
    }
    B.add(inkLine(P, D, N, .012), C.ink);
  }
  // 革のベルト：腰をひと回り。前に留め具（四角い輪とつめ）・先のとがった余り・ベルト通し
  const LEA = { a: 0x8a6045, l: 0xa3775a, d: 0x5f3f2f, k: 0x46302a };
  const bent = (a, y, out) => { const s = sin(a), c = cos(a), r = surfR(y); const m = (x, h, d) => onBody(a + x / (r + out), y + h, out + d); m.f = [s, 0, c]; return m; };   // 体の丸みにそう、小さな平らな座標（x 右・y 上・d 外）
  function belt(B, A, o) {
    const { y, h, out, tip = .3, bc, bd, seg = 40 } = o;
    hoop2(B, y, h, out, .022, LEA.a, LEA.l, seg);
    // 余り：留め具の左へのびて、先がとがる
    const m = bent(0, y(0), out + .001), t = tip * .55; plate(B, [[.02, -h * .92], [t - .05, -h * .92], [t, 0], [t - .05, h * .92], [.02, h * .92]], m, 0, .016, LEA.a, LEA.d, { c: [.08, 0] });
    plate(B, [[-.185, -h * .7], [-.09, -h * .92], [-.09, h * .92], [-.185, h * .7], [-.225, 0]], m, 0, .01, LEA.a, LEA.d, { c: [-.14, 0] });
    // 留め具
    const q = place([0, y(0), m(0, 0, 0)[2]], [0, 0, 1]), a = rr(.088, h * 1.3, .012, 1), b = rr(.058, h * .82, .008, 1); frame(A, a, b, q, 0, .034, bc, bd); around(A, a, q, .012); { const X = Tris(), r = b.map(([x, y2]) => q(x, y2, .0175)); r.forEach((p, i) => X.tri(q(0, 0, .0175), p, r[(i + 1) % r.length], LEA.d)); B.add(decal(X)); }
    pad(A, rr(.043, .0095, .004, 1), place(q(-.03, 0, 0), [0, 0, 1]), .015, .042, .004, [bc, bc, bd]);
  }
  // 腰の帯（onBody にそう。hoop は半径がまん丸の物用）
  function hoop2(B, y, h, out, th, col, lip, seg) {
    const X = Tris(), A = u => u * PI * 2, p = (a, v, d) => onBody(a, y(a) + (v * 2 - 1) * h, out - d);
    surf(X, (u, v) => p(A(u), v, 0), seg, 1, col); surf(X, (u, v) => p(A(u), 1, v * th * 1.6), seg, 1, lip); surf(X, (u, v) => p(A(u), 0, (1 - v) * th * 1.6), seg, 1, LEA.d); B.add(X.geo());
    for (const e of [1, -1]) { const P = [], D = [], N = []; for (let i = 0; i <= seg; i++) { const a = A(i / seg); P.push(p(a, e > 0 ? 1 : 0, .002)); D.push([0, e, 0]); N.push([sin(a), 0, cos(a)]); } B.add(inkLine(P, D, N, .02), C.ink); }
  }
  // ベルトの小袋：角の丸い箱・三角にとがったふた・丸い金の留め
  function pouch(B, A, a, y, out, w, h, tilt = 0) {
    const r = surfR(y) + out, o = onBody(a, y, out), f = [sin(a), tilt, cos(a)], m = place(o, f);
    pad(B, rr(w, h, .02, 1), m, -.045, .085, .016, [LEA.a, LEA.l, LEA.d]);
    pad(B, [[-w - .008, h * .98], [-w - .008, h * .2], [-w * .72, h * .02], [0, -h * .16], [w * .72, h * .02], [w + .008, h * .2], [w + .008, h * .98], [w * .86, h * 1.12], [-w * .86, h * 1.12]], m, -.04, .1, .012, [LEA.l, 0xb98c6c, LEA.a]);
    rivet(A, (x, b, d) => m(x, b + h * .06, .099 + d), .0155, 0xf0cd70, 8); return r;
  }

  // ===== アサシンマフラー =====
  // えんじの布を首に2重に巻き（下の輪は胸の前でV字にたれる）、左うしろの結び目から2本たなびく。腰に革のベルトと小袋
  const SCF = { a: 0xb23546, d: 0x7c2536 }, KNOT = { a: 2.42, y: .885 };
  function scarf() {
    const F = Bag(), A = Bag(), aK = KNOT.a, body = () => 0, a0 = aK - PI * 2, base = { cl: SCF.a, dk: SCF.d, a0 };
    // 下の輪（胸の前で V 字にたれる）と、上の輪（右の肩の高い所から、前を通って左の肩の下へ ななめに巻く）
    const L1 = loop(F, { ...base, top: sym([[0, .78], [.8, .84], [1.57, .92], [PI, .86]]), bot: sym([[0, .565], [.28, .592], [.8, .69], [1.57, .775], [2.3, .755], [PI, .7]]), bu: sym([[0, .06], [.8, .07], [1.57, .108], [2.3, .08], [PI, .062]]),
      folds: [[-1.75, -.2, .0, -.35, .2], [.2, 1.5, -.12, .1, .13]] });
    const L2 = loop(F, { ...base, top: sym([[0, .834], [.45, .852], [1, .945], [1.57, 1.012], [2.3, .995], [PI, .955]]), bot: ring([[a0, .8], [-PI, .83], [-2.4, .885], [-1.57, .9], [-.8, .785], [-.1, .7], [.6, .715], [1.2, .785], [1.75, .805]]), bu: sym([[0, .084], [.8, .095], [1.57, .12], [2.3, .104], [PI, .092]]),
      folds: [[1.9, -.2, -.35, -.3, .2], [-.5, 1.55, .15, .42, .13]] });
    loopInk(F, L1, -1, body); loopInk(F, L2, 1, body); loopInk(F, L2, -1, (a, y) => max(0, L1.at(a, y)));
    // 結び目：輪の上から ななめにくるんだ布
    { const m0 = place(onBody(aK, KNOT.y, .1), [sin(aK), .1, cos(aK)]), q = -.5, m = (x, y, d) => m0(x * cos(q) - y * sin(q), x * sin(q) + y * cos(q), d), X = Tris();
      surf(X, (u, v) => { const a = -u * PI * 2, b = (v - .5) * PI, w = Math.pow(cos(b), .8), n = 1 + .07 * cos(a * 3 + 1); return m(sin(b) * .175, -cos(a) * w * .105 * n, sin(a) * w * .1 * n); }, 14, 8, (u, v) => (u > .58 && u < .65 && v > .2) || (u > .79 && u < .86 && v < .75) ? SCF.d : SCF.a); F.add(X.geo()); }
    // ベルトと小袋
    const by = sym([[0, .345], [1.2, .37], [PI, .385]]); belt(F, A, { y: by, h: .046, out: .024, bc: 0xc3c8d2, bd: 0x868d9d, tip: .34 });
    for (const [a, w] of [[.7, .083], [1.14, .083], [2.2, .075], [-1.68, .075], [-2.24, .083]]) pouch(F, A, a, by(a) - .03, .03, w, .092, .06);
    { const a = -2.72, m = bent(a, by(a), .026); pad(F, rr(.026, .062, .006, 1), m, 0, .02, .005, [LEA.l, LEA.l, LEA.d]); }
    return { felt: F.geo(), steel: A.geo() };
  }
  // 尾：道 K（torso の座標 [x, y, z, 幅の半分, ねじれ]）にそった布。先は切れこみ
  const TAIL = [
    [[.34, .9, -.43, .05, .1], [.5, .895, -.53, .078, .25], [.66, .925, -.55, .095, .1], [.82, .99, -.53, .1, -.2], [.97, 1.015, -.56, .1, -.1], [1.13, .985, -.6, .095, .15]],
    [[.33, .85, -.43, .05, -.1], [.44, .745, -.54, .078, -.2], [.59, .655, -.57, .095, .1], [.77, .6, -.55, .1, .25], [.94, .57, -.58, .1, .05], [1.08, .5, -.62, .092, -.15]],
  ];
  const tailRest = K => (u, v) => { const e = .01, p = crv(K, v), a = crv(K, max(0, v - e)), b = crv(K, min(1, v + e)), dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, w = p[3] * u, c = cos(p[4]), s = sin(p[4]); return [p[0] - dy / l * w * c, p[1] + dx / l * w * c, p[2] + w * s]; };
  // 先の切れこみ：u（-1〜1）ごとの長さの割合
  const TORN = [[1, .955, .985, .9, .845, .885, .93, .915, .985, .95, 1], [.975, .99, .93, .95, .87, .84, .905, .89, .95, .965, 1]];
  const tailDraw = i => (x, W, H, back) => {
    x.fillStyle = back ? '#98303f' : '#b23546'; x.fillRect(0, 0, W, H); x.fillStyle = back ? '#6d2130' : '#7c2536';
    const w = (a, b, c, d, e, f, g, h) => { x.beginPath(); x.moveTo(a * W, b * H); x.quadraticCurveTo(c * W, d * H, e * W, f * H); x.quadraticCurveTo(g * W, h * H, a * W, b * H); x.fill(); };
    x.fillRect(0, 0, W, H * .03);
    if (i) { w(.55, 0, .75, .16, .62, .42, .5, .2); w(0, .3, .3, .42, .22, .72, .02, .6); w(1, .62, .7, .7, .78, .95, .98, .85); }
    else { w(.3, 0, .18, .18, .36, .46, .5, .2); w(0, .5, .32, .58, .2, .88, .02, .8); w(1, .28, .72, .36, .8, .62, .98, .52); }
  };

  // ===== 魔導ローブケープ =====
  // 紺に金のふち。首まわりは たたんだフードが立ち、肩に短いケープ（布）、腕に袖（ヒレについていく）、前の開いた上着、うしろに長いすそ（布）。前に茶のベルト、左の腰に本
  const RB = { a: 0x414c82, d: 0x2b3464, in: 0x262d57, g: 0xe4ba63, gd: 0xb98b42 };
  const knots = K => t => { const q = clamp(t, 0, 1) * (K.length - 1), i = min(K.length - 2, Math.floor(q)); return mix(K[i], K[i + 1], q - i); };   // 0〜1 を、K の点を同じ数ずつで通るように
  // 面 f(x, y) → [点, 外の向き] にそった線（ふちの模様）。pts をつなぐ幅 w の帯
  function lineOn(B, f, pts, w, col) {
    const X = Tris(); for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2, ex = (b[0] - a[0]) / l * w * .3, ey = (b[1] - a[1]) / l * w * .3; const q = [[a[0] - nx - ex, a[1] - ny - ey], [b[0] - nx + ex, b[1] - ny + ey], [b[0] + nx + ex, b[1] + ny + ey], [a[0] + nx - ex, a[1] + ny - ey]].map(p => f(p[0], p[1])); X.quad(q[0][0], q[1][0], q[2][0], q[3][0], col, q.map(p => p[1])); }
    B.add(decal(X));
  }
  // 角の星：4つのとがりの線（まん中が細い）と、ふちへのびる線。canvas でも形でも使う点の並び
  const STAR = (() => { const P = []; for (let i = 0; i < 4; i++) { const a = i * PI / 2; P.push([cos(a), sin(a)]); P.push([cos(a + PI / 4) * .42, sin(a + PI / 4) * .42]); } P.push(P[0]); return P; })();
  const RBO = { open: y => mix(.31, .13, smooth(.02, .7, y)) };   // 前の開き（角）
  function robe() {
    const F = Bag(), A = F;
    // --- 上着：ベルトから上は体にそい、下はすそへ少し広がる。すそは前の角が低い
    const hem = a => { const w = min(a, PI * 2 - a); return mix(.055, .165, smooth(.3, 1.35, w)); }, top = .76, Rb = surfR(.37) + .03;
    const rad = (a, y) => { const w = min(a, PI * 2 - a), b = surfR(y) + .03; if (y >= .37) return b; const t = max(0, .31 - y) / .24; return Rb + .062 * t + .02 * t * cos(a * 7) + .16 * t * Math.exp(-(((PI - w) / .42) ** 2)); };
    const cp = (a, y, d = 0) => { const r = rad(a, y) + d; return [sin(a) * r, y, cos(a) * r * (y >= .37 ? bodyDepth(y, cos(a)) : .97)]; };
    const tw = .05, UK = knots([0, tw / 5.6, .06, .11, .17, .24, .31, .38, .45, .5, .55, .62, .69, .76, .83, .89, .94, 1 - tw / 5.6, 1]), nU = 18, VK = knots([0, .065, .26, .46, .7, 1]);
    const cf = d => (u, v) => { const k = UK(u), y0 = hem(mix(.3, PI * 2 - .3, k)), y = mix(y0, top, VK(v)), o = RBO.open(y); return cp(mix(o, PI * 2 - o, k), y, d); };
    F.add(surf(Tris(), cf(0), nU * 2, 5, (u, v) => v < .2 || u < 1 / nU || u > 1 - 1 / nU ? RB.g : RB.a).geo());
    F.add(surf(Tris(), (u, v) => cf(-.022)(1 - u, v * .6), nU, 2, RB.in).geo());
    { const X = Tris(), e = cf(0), i = cf(-.022); surf(X, (u, v) => { const p = e(u, 0), q = i(u, 0); return p.map((c, k) => mix(q[k], c, v)); }, nU * 2, 1, RB.gd); for (const s of [0, 1]) surf(X, (u, v) => { const p = e(s, v), q = i(s, v), k = s ? 1 - u : u; return p.map((c, j) => mix(q[j], c, k)); }, 1, 5, RB.gd); F.add(X.geo()); }
    // 前の角の星（左右）
    for (const s of [1, -1]) {
      const f = (x, y) => { const yy = .215 + y, a = s * (RBO.open(yy) + .245 + x * s / .6), w = a < 0 ? a + PI * 2 : a, p = cp(w, yy, .006); return [p, nrm([sin(a), -.1, cos(a)])]; };
      lineOn(F, f, STAR.map(([x, y]) => [x * .062, y * .08]), .013, RB.g); for (const [x, y] of [[-s * .062, 0], [0, -.08]]) lineOn(F, f, [[x, y], [x * 1.75, y * 1.4]], .013, RB.g);
    }
    // --- フード：首のまわりに立つ、たたんだ布。内がわは暗い裏地、上のふちは金
    const yt = sym([[0, .752], [.14, .772], [.5, .86], [1.02, .955], [1.57, 1.045], [2.35, 1.045], [PI, 1.0]]), ot = sym([[0, .03], [.14, .035], [.5, .05], [1.02, .08], [1.57, .125], [2.35, .125], [PI, .1]]);
    const yb = sym([[0, .7], [.2, .705], [.6, .735], [1.57, .82], [2.35, .745], [PI, .635]]), ob = sym([[0, .05], [.3, .062], [.8, .1], [1.57, .135], [2.35, .145], [PI, .14]]), h0 = .13, HF = foldStrips([[1.2, PI + .02, -.45, -.62, .16], [PI * 2 - 1.2, PI - .02, -.45, -.62, .16]].map(f => [...f]), RB.a, RB.d);
    const outH = (a, j) => { const t = (1 - j) / 2; return mix(ot(a), ob(a), Math.pow(t, .8)) + mix(.02, .045, smooth(.4, 2.6, wrap0(a))) * sin(t * PI) + .016 * sin(t * PI * 2.6) * smooth(.3, 1.2, wrap0(a)) - .05 * smooth(.9, 1, t); };
    // 帯：下のふち → しわ（左右から うしろのまん中へ）→ 上の金のふち
    const wd = (a, a0, a1, w) => { const t = clamp((wrap0(a) - a0) / (a1 - a0), 0, 1); return w * Math.pow(sin(PI * mix(.08, .5, t)), 1) * smooth(a0, a0 + .5, wrap0(a)); };
    const JS = a => { const w = wrap0(a), g = .05 / (yt(a) - yb(a)) * 2, f1 = mix(-.35, -.7, smooth(1, PI, w)), h1 = .008 + wd(a, .5, 3, .13), f2 = mix(.35, .1, smooth(.6, 2.6, w)), h2 = .008 + .1 * smooth(.5, 1.2, w) * smooth(2.7, 1.5, w); return [-1, f1 - h1, f1 + h1, (f1 + h1 + f2 - h2) / 2, f2 - h2, f2 + h2, 1 - g, 1]; };
    const HC = [RB.a, RB.d, RB.a, RB.a, RB.d, RB.a, RB.g], ha = u => mix(h0, PI * 2 - h0, u), hp = (a, j) => onBody(a, mix(yb(a), yt(a), (j + 1) / 2), outH(a, j)), hf = (u, v) => { const a = ha(u), O = JS(a), q = clamp(v, 0, 1) * 7, i = min(6, Math.floor(q)); return hp(a, mix(O[i], O[i + 1], q - i)); };
    F.add(surf(Tris(), hf, 36, 7, (u, v) => HC[min(6, Math.floor(v * 7))]).geo());
    const lip = (a, t) => { const p = hp(a, 1), y = yt(a), q = onBody(a, y - .012, ot(a) - .03); return p.map((v, k) => mix(v, q[k], t)); };
    F.add(surf(surf(Tris(), (u, v) => lip(ha(u), v), 36, 1, 0xf0cc7c), (u, v) => { const a = ha(u), p = lip(a, 1), q = onBody(a, yt(a) - .13, -.012); return p.map((c, k) => mix(c, q[k], v)); }, 36, 1, RB.in).geo());
    { const P = [], D = [], N = []; for (let i = 0; i <= 36; i++) { const a = ha(i / 36), p = hp(a, -.99), q = onBody(a, yb(a) - .03, ob(a)); P.push(p); D.push(q.map((c, k) => c - p[k])); N.push([sin(a), 0, cos(a)]); } F.add(inkLine(P, D, N, .012), C.ink); }
    for (const s of [0, 1]) { const X = Tris(); surf(X, (u, v) => { const p = hf(s, v), a = ha(s), q = onBody(a, p[1], 0), k = s ? 1 - u : u; return p.map((c, j) => mix(q[j], c, k)); }, 1, 7, RB.gd); F.add(X.geo()); }
    lineOn(F, (x, v) => { const p = hf(.5, v); return [[p[0] + x, p[1], p[2] - .012], [0, 0, -1]]; }, Array.from({ length: 13 }, (_, i) => [.006 * sin(i * 1.7), .02 + i / 12 * .83]), .009, 0x1d2344);   // うしろのまん中のぬい目
    // 留め具：左右の金の丸と、つなぐ金具
    const cy = .728, co = .068; for (const s of [1, -1]) { const m = place(onBody(s * .165, cy, co - .02), [s * sin(.165), .05, cos(.165)]); drum(A, m, .046, -.03, .024, RB.g, RB.gd, { n: 14 }); const q = m(0, 0, .02); A.add(new T.SphereGeometry(.031, 9, 5), 0xf6d584, at(q[0], q[1], q[2], 0, 0, 0, 1, 1, .6)); }
    { const m = bent(0, cy, co - .012); pad(A, rr(.078, .023, .006, 1), m, -.02, .014, .005, [RB.g, 0xf6d584, RB.gd]); for (const x of [-.04, 0, .04]) plate(A, [[x - .014, 0], [x, -.012], [x + .014, 0], [x, .012]], m, .012, .016, 0x6e4c2c, 0x6e4c2c, { ink: 0, c: [x, 0] }); }
    // ベルト・本
    const by = sym([[0, .352], [1.57, .37], [PI, .37]]); belt(F, A, { y: by, h: .042, out: .056, bc: G.goldL, bd: G.goldD, tip: .42, seg: 34 });
    book(F, A);
    return { felt: F.geo() };
  }
  const wrap0 = a => { a = abs(a) % (PI * 2); return a > PI ? PI * 2 - a : a; };   // 正面からの角の大きさ（0〜π）
  // 魔法の本：茶の表紙・金の角・白いページ・革の帯と留め金。左の腰にさげる
  function book(F, A) {
    const a = .98, o = onBody(a, .315, .085), f = [sin(a), .12, cos(a)], q = -.1, m0 = place(o, f), m = (x, y, d) => m0(x * cos(q) - y * sin(q), x * sin(q) + y * cos(q), d); m.f = m0.f;
    const w = .142, h = .158, c = { a: 0x7a4a3a, l: 0x94604b, d: 0x52302a };
    pad(F, rr(w, h, .012, 1), m, -.05, -.026, .006, [c.a, c.l, c.d], { back: 1 }); pad(F, [[-w + .012, -h + .016], [w - .02, -h + .016], [w - .02, h - .016], [-w + .012, h - .016]], m, -.03, .06, 0, [0xe9dfc6, 0xe9dfc6, 0xe2d6ba]);
    pad(F, rr(w, h, .012, 1), m, .054, .08, .007, [c.a, c.l, c.d], { back: 1 });
    pad(F, [[w - .03, -h], [w + .006, -h + .006], [w + .006, h - .006], [w - .03, h]], m, -.05, .078, .004, [c.d, c.a, c.d]);   // 背表紙
    for (let i = 0; i < 3; i++) { const X = Tris(), x = -w + .0105, z = mix(-.012, .042, i / 2); X.quad(m(x, -h + .02, z), m(x, -h + .02, z + .005), m(x, h - .02, z + .005), m(x, h - .02, z), 0xb9a988); F.add(decal(X)); }
    for (const [sx, sy] of [[-1, 1], [-1, -1], [1, -1], [1, 1]]) { const k = .052, p = [[sx * (w + .004), sy * (h + .004)], [sx * (w + .004 - k), sy * (h + .004)], [sx * (w + .004 - k * .75), sy * (h - k * .7)], [sx * (w + .004), sy * (h + .004 - k)]], P = sx * sy > 0 ? p : p.slice().reverse(); plate(A, P, m, .05, .087, RB.g, RB.gd, { c: [sx * (w - .015), sy * (h - .015)] }); }
    pad(F, [[-.004, -h - .008], [.052, -h - .008], [.052, h + .008], [-.004, h + .008]], m, -.052, .096, .006, [LEA.a, LEA.l, LEA.d], { back: 1 });
    { const n = (x, y, d) => m(x + .024, y - .03, d); n.f = m.f; const b0 = rr(.041, .044, .008, 1), b1 = rr(.024, .026, .005, 1); frame(A, b0, b1, n, .09, .111, RB.g, RB.gd); around(A, b0, n, .098); pad(A, rr(.006, .024, .002, 1), (x, y, d) => n(x, y + .012, d), .092, .114, .002, [RB.g, 0xf6d584, RB.gd], { ink: 0 }); }
  }
  // 袖：ヒレの付け根の座標（下が -y）。先へ広がり、金の太いそで口。中は暗い
  function sleeve(s) {
    const F = Bag(), K = [[.035, .015, .03], [.005, .046, .092], [-.08, .07, .13], [-.2, .086, .148], [-.345, .1, .154]], c = cos(.55 * s), n = sin(.55 * s), el = (u, y, x, z) => { const a = u * PI * 2, p = sin(a) * x, q = cos(a) * z, X1 = p * c + q * n; return [X1 * (X1 * s < 0 ? .62 : 1.12), y, -p * n + q * c]; };   // 体の側はうすく（上着にうまらないように）
    const kf = v => lin(K, 1 - v), sl = u => .024 * cos(u * PI * 2);   // 前が少し長い（前から中が見えないように）
    F.add(surf(Tris(), (u, v) => { const [y, x, z] = kf(v); return el(u, y - sl(u) * (1 - v), x, z); }, 14, 4, RB.a).geo());
    const cu = [[-.335, .108, .163], [-.435, .118, .172]]; F.add(surf(Tris(), (u, v) => { const [y, x, z] = lin(cu, 1 - v); return el(u, y - sl(u), x, z); }, 14, 1, RB.g).geo());
    F.add(surf(surf(Tris(), (u, v) => el(u, -.335 - sl(u), mix(.108, .09, v), mix(.163, .146, v)), 14, 1, 0xf3d080), (u, v) => el(u, mix(-.28, -.435, v) - sl(u), mix(.08, .118, v), mix(.135, .172, v)), 14, 1, RB.in).geo());
    return F.geo();
  }
  // --- 肩の短いケープ（布）：u -1〜1 が前の左右のふち、まん中がうしろ
  const shY = sym([[0, .5], [.32, .5], [.8, .6], [1.3, .69], [1.75, .7], [2.3, .605], [PI, .44]]), shR = sym([[0, .59], [.32, .605], [.8, .7], [1.25, .79], [1.7, .8], [2.3, .775], [PI, .75]]), shT = sym([[0, .735], [.2, .74], [.8, .84], [1.57, .905], [2.4, .86], [PI, .81]]);
  function shoulderRest(u, v) {
    const b = u * (PI - mix(.15, .3, v)), a = PI - b, w = wrap0(a), y0 = shT(a), t = onBody(a, y0, .035), y = mix(y0, shY(a), v), r = shR(a) + .012 * cos(9 * w), k = 1 - Math.pow(1 - v, 1.7), x1 = sin(a) * r, z1 = cos(a) * r * .97;
    return [mix(t[0], x1, k), y, mix(t[2], z1, k)];
  }
  // --- うしろの長いすそ（布）：肩のケープの下から、台形に広がる
  function trainRest(u, v) {
    const e = abs(u), a = u * 1.2, y0 = .735 - .02 * e, t = onBody(PI - a, y0, .05), w = cos(3 * PI * u), b = u * 1.12, x1 = .83 * sin(b) / sin(1.12), z1 = -.24 - (.56 + .03 * w) * cos(b), y1 = .065 - .025 * w + .02 * e;
    return [mix(t[0], x1, mix(v, v * v, .3)), mix(y0, y1, v), mix(t[2], z1, mix(v, v * v, .25))];
  }
  const css6 = h => '#' + h.toString(16).padStart(6, '0');
  // 布の絵。横は左右対称（x = 0 がまん中・W が端）。sx・sy：1 の長さあたりの点の数
  const trimPen = (x, sx, sy, w) => pts => { x.save(); x.lineWidth = 1; x.fillStyle = css6(RB.g); for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = (b[0] - a[0]) / l * w / 2, ey = (b[1] - a[1]) / l * w / 2; x.beginPath(); for (const [p, q] of [[a[0] - ex - ey, a[1] - ey + ex], [b[0] + ex - ey, b[1] + ey + ex], [b[0] + ex + ey, b[1] + ey - ex], [a[0] - ex + ey, a[1] - ey - ex]]) x.lineTo(p * sx, q * sy); x.closePath(); x.fill(); } x.restore(); };
  const clothArt = (LX, LY, folds, diamonds) => (x, W, H, back) => {   // LX・LY：半分の横の長さ・縦の長さ
    const sx = W / LX, sy = H / LY, tr = .042, pen = trimPen(x, sx, sy, .015); x.fillStyle = css6(back ? RB.in : RB.a); x.fillRect(0, 0, W, H);
    x.fillStyle = css6(back ? 0x1e2447 : RB.d); for (const [a, b, c, d, e] of folds) { x.beginPath(); x.moveTo(a * W, H); x.quadraticCurveTo(mix(a, c, .75) * W, mix(1, d, .5) * H, c * W, d * H); x.quadraticCurveTo(mix(b, c, .55) * W, mix(1, d, .5) * H, b * W, H); x.fill(); } if (!back) x.fillRect(0, 0, W, H * .06);
    x.fillStyle = css6(back ? RB.gd : RB.g); x.fillRect(0, H - tr * sy, W, tr * sy); x.fillRect(W - tr * sx, 0, tr * sx, H); if (back) return;
    // まん中の ひし形（すそから立つ山形と、その中のひし形）・端の角の星
    const [dw, dh] = diamonds, y0 = LY - tr; pen([[0, y0 - dh], [dw * .5, y0 - dh * .5], [0, y0 - dh * .06]]); pen([[dw * .5, y0 - dh * .5], [dw * 1.05, y0]]); pen([[dw * .28, y0 - dh * .28], [dw * .62, y0]]);
    const cx = LX - tr - .1, cy = LY - tr - .1; pen(STAR.map(([p, q]) => [cx + p * .062, cy + q * .068])); pen([[cx + .062, cy], [cx + .11, cy]]); pen([[cx, cy + .068], [cx, cy + .11]]);
  };

  // ===== 体を包む物（ナイトアーマー・ダンボール甲冑・キャタピラ）の部品 =====
  // 体の面にそった板：f(横 u 0〜1, 下から上 v 0〜1) → [まん中からの角, 高さ, 外へ]。左右の半分ずつ作るので、まん中に折れ目が残る。a0 は 0 なら前・PI ならうしろ。ふちの厚み th と ふち線つき
  function half(B, a0, f, nu, nv, col, lip, th = .03) {
    const X = Tris(), cv = fn(col), p = (s, u, v, d = 0) => { const [a, y, o] = f(u, v); return onBody(a0 + s * a, y, o - d); };
    for (const s of [1, -1]) {
      const U = u => s > 0 ? u : 1 - u;
      surf(X, (u, v) => p(s, U(u), v), nu, nv, (u, v) => cv(U(u), v, s));
      surf(X, (u, v) => p(s, U(u), 1, v * th), nu, 1, lip); surf(X, (u, v) => p(s, U(u), 0, (1 - v) * th), nu, 1, lip); surf(X, (u, v) => p(s, 1, v, U(u) * th), 1, nv, lip);
      for (const [g, q, n] of [[i => [i / nu, 1], i => [i / nu, .9], nu], [i => [i / nu, 0], i => [i / nu, .1], nu], [i => [1, i / nv], i => [.9, i / nv], nv]]) {
        const P = [], D = [], N = []; for (let i = 0; i <= n; i++) { const [u, v] = g(i), w = p(s, u, v, .003), z = p(s, ...q(i), .003), a = a0 + s * f(u, v)[0]; P.push(w); D.push(w.map((c, k) => c - z[k])); N.push([sin(a), 0, cos(a)]); } B.add(inkLine(P, D, N, .014), C.ink); }
    }
    B.add(X.geo());
  }
  // 板の上のつや・線：まん中からの角 b0〜b1・高さ v0〜v1 の帯。sl で上ほど横へずれる
  const shine = (B, a0, f, s, b0, b1, v0, v1, sl, col, n = 4) => B.add(decal(surf(Tris(), (p, q) => { const v = mix(v0, v1, q), b = mix(b0, b1, s > 0 ? p : 1 - p) + sl * (q - .5), [a, y, o] = f(clamp(b / f(1, v)[0], 0, 1), v); return onBody(a0 + s * a, y, o + .004); }, 2, n, col)));

  // ===== 重装ナイトアーマー =====
  // 銀の胸当て（えりの板・まん中の折れ目・ペンペンマーク）と背当て・わきは黒い下地と革のとめひも・革のベルト・腰に3段の板。
  // 肩当て（銀の丸い殻に金のふち・前とうしろに金の丸い軸）と小手はヒレについていく。ヒレは黒い下地の色にする（本体の arm）
  const AR = { a: 0xaebaca, l: 0xdfe8f0, m: 0x95a3b8, d: 0x6f7d96, k: 0x39425a, g: 0xe2b04a, gl: 0xf7d680, gd: 0xa87a30 };
  function armor() {
    const S = Bag(), F = Bag(), A = AR, hole = y => smooth(.36, .54, y) * .12, keel = a => .034 * Math.pow(max(0, 1 - a / .8), 1.3);
    // 黒い下地：わきと、板のすき間から見える所（前とうしろは板のかげ）
    F.add(surf(Tris(), (u, v) => { const a = u * PI * 2 + .3 * sin(u * PI * 4); return onBody(a, mix(.28, .66 + .16 * Math.pow(abs(sin(a)), 6), v), .016); }, 24, 4, A.k).geo());   // わきほど細かく分ける（あらいと白い体が透ける）
    // 胸当て：わきに腕の穴
    const front = (u, v) => { const y = mix(.27, mix(.68, .74, u), v); return [u * (1.47 - hole(y) - .1 * smooth(.6, .74, y)), y, .038 + .024 * sin(v * PI * .8) + keel(u * 1.4) * smooth(.28, .42, y)]; }; half(S, 0, front, 7, 5, A.a, A.l);
    shine(S, 0, front, 1, .52, .74, .12, .95, .2, A.l); shine(S, 0, front, -1, .8, .92, .12, .9, -.1, A.l); shine(S, 0, front, 1, .82, .87, .12, .95, .2, A.l);
    // えりの板：上へ少し外に反る。まん中が低い
    const collar = (u, v) => [u * mix(.86, .72, v), mix(mix(.6, .685, u), mix(.75, .845, Math.pow(u, .8)), v), .07 + keel(u) * 1.1 + .022 * v]; half(S, 0, collar, 6, 2, A.a, A.l); shine(S, 0, collar, 1, .34, .5, .05, .95, .06, A.l, 2);
    // 背当て：下のふちが山の形の板の下に、腰の板
    const low = (u, v) => { const y = mix(.27, .55, v); return [u * (1.47 - hole(y)), y, .036]; }, up = (u, v) => { const y = mix(mix(.5, .36, u), mix(.775, .85, u), v); return [u * (1.4 - hole(y) * 1.05 - .12 * smooth(.6, .82, y)), y, .06 + .018 * sin(v * PI * .8) + keel(u * 1.2) * .5]; };
    half(S, PI, low, 6, 2, A.m, A.l); half(S, PI, up, 7, 5, A.a, A.l); shine(S, PI, up, 1, .1, .34, .06, .94, .16, A.l); shine(S, PI, up, -1, .72, .82, .08, .9, -.1, A.l);
    // 鋲・マーク（ペンペンマーク。まん中で折れて、左右で明るさがちがう）
    const riv = (a, y, o, r = .015) => { const m = place(onBody(a, y, o), [sin(a), 0, cos(a)]); rivet(S, m, r, A.l, 7); }; for (const s of [1, -1]) { riv(s * .62, .78, .09); riv(PI + s * .95, .775, .066); }
    { const z = onBody(0, .5, front(0, .5)[2])[2], m = s => { const q = (x, y, d) => [x, .5 + y, z + d - abs(x) * .3]; q.f = [s * .28, 0, .96]; return q; }; for (const s of [1, -1]) { plate(S, MARK.filter(([x]) => x * s >= -1e-6).map(([x, y]) => [x * .2, y * .2]), m(s), -.03, .016, s > 0 ? A.g : A.gl, A.gd, { cut: 1 }); } }
    // わきの革のとめひも・ベルト
    for (const s of [1, -1]) { const P = [], N = []; for (let i = 0; i <= 6; i++) { const a = s * mix(1.2, 1.98, i / 6); P.push(onBody(a, .43, .055)); N.push([sin(a), 0, cos(a)]); } strap(F, P, N, .05, .014, LEA.a, LEA.d); }
    belt(F, S, { y: () => .3, h: .05, out: .064, tip: .34, bc: 0xaab4c4, bd: 0x6f7a8e });
    // 腰の板：左右に3段。前とうしろは開く
    for (const s of [1, -1]) [[.262, .185, .55, .612], [.205, .108, .585, .635], [.128, .03, .61, .655]].forEach(([y1, y0, r1, r0], i) => {
      const a0 = .37 + i * .012, a1 = PI - .43 - i * .012; hoop(S, (a, v) => mix(r0, r1, v), y0, y1, { seg: 12, a0: s > 0 ? a0 : -a1, a1: s > 0 ? a1 : -a0, th: .022, col: (u) => abs((s > 0 ? u : 1 - u) - .3) < .09 ? A.l : A.a, lip: A.l });
      if (i) for (const a of [a0 + .085, a1 - .085]) rivet(S, place(ang(s * a, mix(r0, r1, .42), mix(y0, y1, .42)), [s * sin(a), .2, cos(a)]), .015, A.l, 7);
    });
    return { armor: S.geo(), felt: F.geo() };
  }
  // 肩当てと小手（ヒレの付け根の座標。下が -y）。sp はヒレの開き：肩当ては左右で同じかたむきに見えるように、その分をもどして置く
  function armorArm(s, sp) {
    const B = Bag(), A = AR, tl = (.2 - sp) * s, ct = cos(tl), st = sin(tl), c = [.035, -.13, -.015], R = .222, RZ = .215, sgn = u => s > 0 ? u : 1 - u;
    const w = (x, y, z) => { x = s * (x + c[0]); y += c[1]; return [x * ct - y * st, x * st + y * ct, z + c[2]]; };   // 肩の座標（x 外・y 上・z 前）→ ヒレの座標
    // 殻：軸は前後。角 q は真上から外へ、t は うしろ -1 〜 前 1
    const sh = (q, t, r) => { const h = t * PI / 2, e = Math.pow(max(0, cos(h)), .8) * r; return w(sin(q) * e, cos(q) * e, sin(h) * (RZ + (r - R) * .5)); }, Q0 = .02, Q1 = 1.95;
    const S = (X, f, n, k, col) => surf(X, (u, v) => f(1 - v, sgn(u)), n, k, (u, v) => fn(col)(1 - v, sgn(u))), X = Tris(), T1 = u => (1 - u * 2) * .97;
    S(X, (q, u) => sh(mix(Q0, Q1, q), T1(u), R), 10, 7, (q, u) => abs(u - .36 - q * .05) < .06 && q > .15 && q < .6 ? A.l : A.a);
    surf(X, (u, v) => sh(mix(Q0, Q1, v), T1(sgn(u)), R - .03), 8, 5, A.k);
    // 金のふち：内がわ（体の側）の弧と、外へ反った下のふち
    const band = (K, n, col) => { for (let i = 0; i < K.length - 1; i++) surf(X, (u, v) => { const k = mix(0, 1, 1 - v), q = mix(K[i][0], K[i + 1][0], k), r = mix(K[i][1], K[i + 1][1], k); return sh(q, T1(sgn(u)), r); }, n, 1, col[i]); };
    band([[Q0 - .02, R - .03], [Q0 - .06, R + .03], [Q0 + .14, R + .03], [Q0 + .16, R - .005]], 10, [A.gd, A.gl, A.g]); band([[Q1 - .24, R - .005], [Q1 - .2, R + .014], [Q1 + .02, R + .05], [Q1 + .03, R - .03]], 10, [A.gl, A.g, A.gd]);
    // 下の段：腕のほうへ重なる小さい板
    band([[Q1 - .1, R - .03], [Q1 + .3, R - .012], [Q1 + .31, R - .05]], 8, [A.m, A.l]);
    B.add(X.geo());
    for (const f of [1, -1]) { const m = place(w(-.012, -.012, f * (RZ - .012)), [0, 0, f]); drum(B, m, .062, -.02, .03, A.g, A.gd, { n: 16 }); drum(B, m, .04, .028, .044, A.gl, A.gd, { n: 14, ink: 0 }); }
    // 小手：ヒレの外がわをおおう反った板（ふちは明るい）と、革のとめひも・手首の輪
    const cc = cos(.55 * s), n = sin(.55 * s), el = (u, y, a, b) => { const p = cos(u) * a * s, q = sin(u) * b * s; return [p * cc + q * n, y, -p * n + q * cc]; };
    const g = (u, v, d = 0) => { const k = 1 - v, U = (1 - u * 2) * mix(1.25, 1.05, k), y = mix(-.245, -.475, k) - .02 * cos(U) * (k - .5) * 2; return el(U, y, mix(.09, .082, k) + .016 * abs(k - .4) + d, mix(.142, .118, k) + d); }, Y = Tris();
    surf(Y, (u, v) => g(u, v), 8, 3, (u, v) => u < .12 || u > .88 || v < .2 || v > .85 ? A.l : A.a); surf(Y, (u, v) => g(1 - u, v, -.022), 6, 2, A.d); surf(Y, (u, v) => g(u, 1, -.022 * v), 8, 1, A.l); surf(Y, (u, v) => g(u, 0, -.022 * (1 - v)), 8, 1, A.l); for (const e of [0, 1]) surf(Y, (u, v) => g(e, v, -.022 * (e ? u : 1 - u)), 1, 3, A.l);
    const loopE = (y0, y1, a, b, col) => surf(Y, (u, v) => el(u * -PI * 2, mix(y0, y1, v), a, b), 14, 1, col); loopE(-.415, -.36, .056, .128, LEA.a); loopE(-.3, -.245, .066, .142, A.d);
    B.add(Y.geo()); return B.geo();
  }

  // ===== ダンボール甲冑 =====
  // 四角い箱に体が入る。上は左右のふたが外へ開き、下は4枚のふたが外へ開く。前の上のふちは くちばしの下で切りかき。わきの穴からヒレが出る。ガムテープ・黄色いペンペンマークの落書き
  // BA：箱の大きさ。体が箱より太い所は、箱の中におさめる（fit。本体の体の形を箱の内がわまで平らにする）ので、体に合わせて大きくしない
  // ふた（1〜6）は1枚ずつゆれる。左右の上のふたは、ヒレが上がると持ち上がる
  const BA = { W: .5, Z: .5, Zb: .52, Y0: .25, Y1: .86, nx: .21, ny: .775, hz: [-.19, .2], hy: .55, up: [.3, .5], dn: [.215, .8] };   // nx・ny 切りかき、hz・hy わきの穴、up・dn 上と下のふた [長さ, 下がる角]
  const baFit = p => { const { W, Z, Zb, Y1 } = BA, k = .014 - max(0, p.y - Y1 + .012) * 6; p.x = clamp(p.x, k - W, W - k); p.z = clamp(p.z, k - Zb, Z - k); };
  function boxbody() {
    const X = Tris(), L = Tris(), { W, Z, Zb, Y0, Y1, nx, ny, hz, hy } = BA, fr = 0xc69f70, sd = 0xb58c60, tp = 0xd9b381, ed = 0x7b5733, inn = 0x8a6440, tc = 0xcfc7b4, line = (...q) => edgeLn(L, ...q), K = [];
    // 壁：m(横, 高さ, 外へ)。四角 [x0, y0, x1, y1] を並べる。内がわの面と、ふちの厚みつき
    const Wl = [(x, y, d = 0) => [x, y, Z + d], (x, y, d = 0) => [-x, y, -Zb - d], (x, y, d = 0) => [W + d, y, -x], (x, y, d = 0) => [-W - d, y, x]];
    const quad = (m, x0, y0, x1, y1, c) => { X.quad(m(x0, y0), m(x1, y0), m(x1, y1), m(x0, y1), c); X.quad(m(x1, y0, -.018), m(x0, y0, -.018), m(x0, y1, -.018), m(x1, y1, -.018), inn); }, rimE = (m, a, b) => X.quad(m(...a, 0), m(...b, 0), m(...b, -.018), m(...a, -.018), ed);
    const F = Wl[0]; quad(F, -W, Y0, W, ny, fr); quad(F, -W, ny, -nx, Y1, fr); quad(F, nx, ny, W, Y1, fr); rimE(F, [nx, ny], [-nx, ny]); rimE(F, [-nx, ny], [-nx, Y1]); rimE(F, [nx, Y1], [nx, ny]);
    quad(Wl[1], -W, Y0, W, Y1, fr);
    for (const s of [1, -1]) { const m = Wl[s > 0 ? 2 : 3], a = s > 0 ? -hz[1] : hz[0], b = s > 0 ? -hz[0] : hz[1], x0 = s > 0 ? -Z : -Zb, x1 = s > 0 ? Zb : Z; quad(m, x0, Y0, x1, hy, sd); quad(m, x0, hy, a, Y1, sd); quad(m, b, hy, x1, Y1, sd); rimE(m, [b, hy], [a, hy]); rimE(m, [a, hy], [a, Y1]); rimE(m, [b, Y1], [b, hy]);
      const e = .006, q = (u0, v0, u1, v1) => L.quad(m(u0, v0, .003), m(u1, v0, .003), m(u1, v1, .003), m(u0, v1, .003), C.ink); q(a - e, hy - e, b + e, hy); q(a - e, hy, a, Y1); q(b, hy, b + e, Y1); }
    // 上の面：箱のふちから体まで（前の切りかきの所はあける）
    { const n = 40, sq = a => { const x = sin(a), z = cos(a), k = min(W / max(1e-6, abs(x)), (z > 0 ? Z : Zb) / max(1e-6, abs(z))); return [x * k, Y1, z * k]; }, A = []; for (let i = 0; i <= n; i++) A.push(i / n * PI * 2); for (const [x, z] of [[W, Z], [W, -Zb], [nx, Z]]) { const a = Math.atan2(x, z); A.push(a, PI * 2 - a); } A.sort((a, b) => a - b); const a0 = Math.atan2(nx, Z);
      for (let i = 0; i < A.length - 1; i++) { const a = A[i], b = A[i + 1], c = (a + b) / 2; if (b - a < 1e-5 || c < a0 || c > PI * 2 - a0) continue; const p = onBody(a, Y1, -.04), q = onBody(b, Y1, -.04); X.quad(sq(a), sq(b), q, p, tp); const g = (t, o) => { const v = onBody(t, Y1, o); v[1] += .003; return v; }; L.quad(g(a, .008), g(b, .008), g(b, -.02), g(a, -.02), C.ink); }
      for (const s of [1, -1]) line([s * nx, Y1, Z], [s * nx, Y1, Z - .12], [s, 0, 0], [0, 1, 0]); }
    // 角の線
    for (const s of [-1, 1]) { for (const z of [-Zb, Z]) { const n = Math.sign(z); line([s * W, Y0, z], [s * W, Y1, z], [-s, 0, 0], [0, 0, n]); line([s * W, Y0, z], [s * W, Y1, z], [0, 0, -n], [s, 0, 0]); } line([s * W, Y1, -Zb], [s * W, Y1, Z], [-s, 0, 0], [0, 1, 0]); line([s * nx, ny, Z], [s * nx, Y1, Z], [s, 0, 0], [0, 0, 1]); line([s * nx, Y1, Z], [s * W, Y1, Z], [0, -1, 0], [0, 0, 1]); }
    line([-nx, ny, Z], [nx, ny, Z], [0, -1, 0], [0, 0, 1]); line([-W, Y1, -Zb], [W, Y1, -Zb], [0, -1, 0], [0, 0, -1]);
    // ガムテープ：道 [点, 面の向き] にそう帯。h 半分の幅の向き。両はし（e0・e1）はぎざぎざ
    const tape = (T0, P, h, e0 = 1, e1 = 1) => {
      const n = 6, g = 0x9c9384, v = ([p, N], k, t, d) => p.map((c, i) => c + h[i] * k + t[i] + N[i] * d), z = [0, 0, 0], put = (a, b, c, d, N, col) => { const u = b.map((x, i) => x - a[i]), w = d.map((x, i) => x - a[i]), f = (u[1] * w[2] - u[2] * w[1]) * N[0] + (u[2] * w[0] - u[0] * w[2]) * N[1] + (u[0] * w[1] - u[1] * w[0]) * N[2]; f > 0 ? T0.quad(a, b, c, d, col) : T0.quad(b, a, d, c, col); };
      for (let i = 0; i < P.length - 1; i++) { const A = [P[i][0], P[i + 1][1]], B = P[i + 1]; put(v(A, -1, z, .004), v(A, 1, z, .004), v(B, 1, z, .004), v(B, -1, z, .004), B[1], i % 2 ? 0xd6cebc : tc); const l = hypot(...h), s = .005 / l; for (const k of [-1, 1]) put(v(A, k - s, z, .006), v(A, k + s, z, .006), v(B, k + s, z, .006), v(B, k - s, z, .006), B[1], g); }
      for (const [on, a, b, N] of [[e0, P[1], P[0], P[1][1]], [e1, P[P.length - 2], P[P.length - 1], P[P.length - 1][1]]]) { if (!on) continue; const B = [b[0], N], d = nrm(b[0].map((c, i) => c - a[0][i])); for (let i = 0; i < n; i++) { const x = mix(-1, 1, i / n), y = mix(-1, 1, (i + 1) / n), t = q => d.map(c => c * q), p = i % 2 ? .02 : .001, q = i % 2 ? .001 : .02; put(v(B, x, z, .004), v(B, y, z, .004), v(B, y, t(q), .004), v(B, x, t(p), .004), N, tc); put(v(B, x, t(p - .001), .005), v(B, y, t(q - .001), .005), v(B, y, t(q + .006), .005), v(B, x, t(p + .006), .005), N, g); } }
    };
    const f = [0, 0, 1], b = [0, 0, -1], u = [0, 1, 0];
    for (const x of [-.345, .335]) tape(L, [[[x, Y1, Z - .09], u], [[x, Y1, Z], u], [[x, Y1 - (x < 0 ? .15 : .17), Z], f]], [.055, 0, 0], 0);
    tape(L, [[[0, Y1, -Zb + .06], u], [[0, Y1, -Zb], u], [[0, Y1 - .19, -Zb], b]], [-.075, 0, 0], 0);
    tape(L, [[[.33, .36, Z], f], [[W, .37, Z], f], [[W, .385, Z - .12], [1, 0, 0]]], [0, .058, 0]); tape(L, [[[-.36, .42, Z], f], [[-W, .42, Z], f], [[-W, .42, Z - .1], [-1, 0, 0]]], [0, .058, 0]);
    // 落書き：ペンペンマークのふちと、中のななめのぬりつぶし
    const pen = (pts, w) => { for (let i = 0; i < pts.length - 1; i++) { const [a, c] = [pts[i], pts[i + 1]], d = [c[0] - a[0], c[1] - a[1]], l = hypot(...d) || 1, x = -d[1] / l * w, y = d[0] / l * w, e = d.map(v => v / l * w * .6); L.quad(F(a[0] - e[0] - x, a[1] - e[1] - y, .003), F(c[0] + e[0] - x, c[1] + e[1] - y, .003), F(c[0] + e[0] + x, c[1] + e[1] + y, .003), F(a[0] - e[0] + x, a[1] - e[1] + y, .003), 0xf3cd3e); } };
    const mk = MARK.filter((_, i) => i % 2 === 0 || i > 74).map(([x, y]) => [x * .33 - .005, .5 + y * .33]); pen([...mk, mk[0]], .0075);
    { const Zg = [], dx = .62, n = 14; let last1 = null; for (let i = 0; i < n; i++) { const c = mix(-.185, .185, i / (n - 1)), H = []; mk.forEach((p, k) => { const q = mk[(k + 1) % mk.length], a = p[1] - .5 - (p[0] + .005) * dx - c, e = q[1] - .5 - (q[0] + .005) * dx - c; if (a * e < 0) { const t = a / (a - e); H.push([mix(p[0], q[0], t), mix(p[1], q[1], t)]); } }); H.sort((a, b) => a[0] - b[0]); const Z0 = Zg.length; for (let k = 0; k + 1 < H.length; k += 2) { const [a, b] = [H[k], H[k + 1]], g = .12; if (b[0] - a[0] > .03) Zg.push([[mix(a[0], b[0], g), mix(a[1], b[1], g)], [mix(a[0], b[0], 1 - g), mix(a[1], b[1], 1 - g)]]); } if (Zg.length === Z0 + 1 && last1) Zg.push([last1[1], Zg[Z0][0]]); last1 = Zg.length > Z0 && H.length === 2 ? Zg[Z0] : null; } for (const z of Zg) pen(z, .0055); }
    // かすれた すじ
    const scuff = (m, x, y, l, k = .003) => L.quad(m(x - k, y, .002), m(x + k, y, .002), m(x + k * .6, y + l, .002), m(x - k * .6, y + l, .002), 0xdcbb8d); for (const [x, y, l] of [[.01, .27, .05], [-.02, .69, .06], [.41, .56, .09], [-.44, .3, .07]]) scuff(F, x, y, l); for (const [x, y, l] of [[-.42, .4, .12], [.44, .6, .14], [.36, .3, .07]]) scuff(Wl[1], x, y, l);
    const B = Bag(); B.add(X.geo()); B.add(decal(L)); K.push([B.geo(), 0, [1]]);
    // ふた：付け根が原点・x が付け根にそう向き・+z へのびる・上の面が +y。先と両わきは波の入った切り口。tp0 ガムテープ
    const flap = (w, l, tp0) => {
      const X = Tris(), L = Tris(), t = .018, c = tp, k = .012, P = [[-w, .003], [w, .003], [w - k, l], [-w + k, l]], v = (i, y) => [P[i][0], y, P[i][1]]; X.quad(v(3, 0), v(2, 0), v(1, 0), v(0, 0), c); X.quad(v(0, -t), v(1, -t), v(2, -t), v(3, -t), inn); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; X.quad(v(j, -t), v(i, -t), v(i, 0), v(j, 0), 0xa87f52); }
      const tick = (a, b, n) => { for (let i = 0; i < n; i++) { const p = q => [mix(a[0], b[0], q), 0, mix(a[1], b[1], q)], o = [b[1] - a[1], 0, a[0] - b[0]], l2 = hypot(...o), O = o.map(q => -q / l2 * .003), q0 = (i + .2) / n, q1 = (i + .55) / n, g = (q, y) => p(q).map((c, e) => c + O[e] + (e === 1 ? y : 0)); L.quad(g(q1, -t + .002), g(q0 + .02 / n, -t + .002), g(q0 + .35 / n, -.002), g(q1 + .35 / n, -.002), 0x5f4022); } };
      tick(P[2], P[3], Math.round(w * 34)); tick(P[1], P[2], Math.round(l * 34)); tick(P[3], P[0], Math.round(l * 34));
      for (const [x, z, q] of [[-w * .6, l * .3, .11], [w * .5, l * .2, .1], [w * .1, l * .5, .08]]) L.quad([x, .002, z + q], [x + .006, .002, z + q], [x + .008, .002, z], [x + .002, .002, z], 0xe9ca9c);
      if (tp0) tape(L, [[[tp0, 0, .002], u], [[tp0, 0, l * .42], u]], [.062, 0, 0], 0);
      const B = Bag(); B.add(X.geo()); B.add(decal(L)); return B.geo();
    };
    const e = .02; K.push([flap((Z + Zb) / 2 - e, BA.up[0], -.12), 1, [1]], [flap((Z + Zb) / 2 - e, BA.up[0]), 2, [1]], [flap(W - e, BA.dn[0]), 3, [1]], [flap(W - e, BA.dn[0], .001), 4, [1]], [flap((Z + Zb) / 2 - e, BA.dn[0]), 5, [1]], [flap((Z + Zb) / 2 - e, BA.dn[0]), 6, [1]]);
    // いたんだ箱（GIM の S.box）：7 は半分こわれたとき、8 はぜんぶこわれたときに出す、やぶれ穴とへこみの線。形は決まった数字（毎回同じ）
    const hole = (L, m, x, y, r, k) => { const n = 9, p = (i, q) => { const a = i / n * PI * 2, w = r * q * (i % 2 ? 1 : .62 + .1 * sin(i * 5 + k)); return m(x + Math.cos(a) * w, y + sin(a) * w * .8, q > 1 ? .006 : .009); }; for (let i = 0; i < n; i++) { L.quad(m(x, y, .006), p(i, 1.22), p(i + 1 === n ? 0 : i + 1, 1.22), m(x, y, .006), 0xe6c998); L.quad(m(x, y, .009), p(i, 1), p(i + 1 === n ? 0 : i + 1, 1), m(x, y, .009), 0x3a2718); } };
    const rip = (L, m, P) => { for (let i = 0; i < P.length - 1; i++) { let a = P[i], b = P[i + 1]; const w = .011 * (1 - i / P.length); if (b[1] < a[1]) [a, b] = [b, a]; L.quad(m(a[0] - w, a[1], .008), m(a[0] + w, a[1], .008), m(b[0] + w * .6, b[1], .008), m(b[0] - w * .6, b[1], .008), 0x4a3320); } };
    const D1 = Tris(), D2 = Tris(); hole(D1, F, .36, .62, .075, 1); rip(D1, F, [[-.4, Y1 - .02], [-.36, .72], [-.41, .64], [-.37, .56]]); hole(D1, Wl[1], -.2, .5, .1, 2); rip(D1, Wl[1], [[.3, Y1 - .02], [.26, .7], [.32, .6], [.27, .5]]); rip(D1, Wl[2], [[.12, Y0 + .02], [.16, .32], [.11, .4]]); rip(D1, Wl[3], [[-.1, Y0 + .02], [-.14, .34], [-.08, .42]]);
    hole(D2, F, -.3, .34, .1, 3); hole(D2, F, .2, .27, .06, 4); hole(D2, Wl[1], .22, .36, .12, 5); hole(D2, Wl[1], -.3, .28, .06, 6); hole(D2, Wl[2], -.1, .4, .09, 7); hole(D2, Wl[3], .12, .38, .1, 8); rip(D2, F, [[.1, Y0 + .01], [.06, .3], [.13, .38], [.08, .46]]);
    K.push([decal(D1), 7, [1]], [decal(D2), 8, [1]]);
    return rig(K);
  }
  // ふたの付け根 [x, y, z, 向き（+z から左へ）, 下がる角]。1・2 上の左右、3 前、4 うしろ、5・6 下の左右
  const BAF = (() => { const { W, Z, Zb, Y0, Y1, up, dn } = BA, c = (Z - Zb) / 2; return [[W, Y1, c, PI / 2, up[1]], [-W, Y1, c, -PI / 2, up[1]], [0, Y0, Z, 0, dn[1]], [0, Y0, -Zb, PI, dn[1]], [W, Y0, c, PI / 2, dn[1]], [-W, Y0, c, -PI / 2, dn[1]]]; })();
  // arms：ふたの下を通っているヒレ（右・左）。本体が、その間だけ付け根を消す（ふたから突き出ないように）
  function flaps(put, arms) {
    const M4 = Array.from({ length: 9 }, () => new T.Matrix4()), th = BAF.map(f => f[4]), om = th.map(() => 0), E = new T.Euler(0, 0, 0, 'YXZ'), Q = new T.Quaternion(), one = new T.Vector3(1, 1, 1), o = new T.Vector3(), iU = new T.Matrix4(), v = new T.Vector3(), o0 = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(); let on = false, last = '', bx = false, hurt = 0;
    // hurt：箱のいたみ（0〜2）。1 で上の左のふたと うしろのふたが取れる、2 で ふたが全部取れて、箱がつぶれて かたむく
    const gone = i => hurt > 1 || (hurt === 1 && (i === 1 || i === 3));
    // bx：ダンボール兜と一緒のとき。兜のふたが同じ所に開くので、こちらの上のふた2枚は出さない（途中で消えて、先だけ宙に浮くため）
    const set = () => { const key = bx + '|' + hurt + th.map(x => x.toFixed(3)).join(); if (key === last) return; last = key; BAF.forEach(([x, y, z, q], i) => (bx && i < 2) || gone(i) ? M4[i + 1].makeScale(0, 0, 0) : M4[i + 1].compose(o.set(x, y, z), Q.setFromEuler(E.set(th[i], q, 0)), one));
      if (hurt > 1) M4[0].compose(o.set(0, -.015, 0), Q.setFromEuler(E.set(.03, .02, .06)), new T.Vector3(1.02, .97, 1.02)); else M4[0].identity(); for (const k of [7, 8]) hurt > k - 7 ? M4[k].copy(M4[0]) : M4[k].makeScale(0, 0, 0); put(M4); }; set();
    return (dt, S) => {
      if (!(dt > 0)) return; const P = S.P, U = P.ub || P.up; bx = !!P.boxed; hurt = S.box || 0; U.updateWorldMatrix(true, false); iU.copy(U.matrixWorld).invert();
      // 箱の動き（箱の座標の速さ）：動く向きと反対の風で、ふたがあおられる
      a.set(0, .5, 0).applyMatrix4(U.matrixWorld); if (!on || a.distanceTo(o0) > 1.3) { o0.copy(a); on = true; } v.copy(a).sub(o0).multiplyScalar(1 / dt).clampLength(0, 12); const vl = v.length(); v.transformDirection(iU).multiplyScalar(vl); o0.copy(a);
      const n = max(1, Math.ceil(dt * 90)), h = dt / n, up = arms.map((_, i) => {   // 上のふた：ヒレの上に乗る（ふたの下がる角の上限）
        const F = P.flips[i ? 0 : 1], s = i ? -1 : 1; F.hand.updateWorldMatrix(true, false); a.setFromMatrixPosition(F.pivot.matrixWorld).applyMatrix4(iU); b.setFromMatrixPosition(F.hand.matrixWorld).applyMatrix4(iU); let m = 9;
        for (let k = 0; k < 5; k++) { const t = .4 + k * .19, x = s * mix(a.x, b.x, t) - BA.W, y = mix(a.y, b.y, t) - BA.Y1, z = mix(a.z, b.z, t), d = hypot(x, y); if (x > .05 && d < BA.up[0] + .06 && abs(z) < .56) m = min(m, -Math.atan2(y, x) - Math.asin(min(1, .06 / d))); } arms[i ? 0 : 1] = m < 9 && m > -.95 ? 1 : 0; return max(m, -1.45); });
      for (let i = 0; i < 6; i++) {
        const [, , , q, r] = BAF[i], out = v.x * sin(q) + v.z * cos(q), hi = i < 2 ? 1.2 : 1.45, lo = i < 2 ? -1.45 : .1, id = .02 * sin(S.t * 1.7 + i * 1.9);
        for (let k = 0; k < n; k++) { const w = out * sin(th[i]) + v.y * cos(th[i]); om[i] += (-(th[i] - r - id) * 170 + clamp(w * 9, -70, 70)) * h; om[i] *= Math.exp(-7 * h); th[i] = clamp(th[i] + om[i] * h, lo, hi); }
        if (i < 2 && th[i] > up[i]) { th[i] = up[i]; om[i] = min(0, om[i]); }
      }
      if (bx) arms[0] = arms[1] = 0;   // 腕の付け根は兜の側（boxClip）が消す
      set();
    };
  }

  // ===== キャタピラ =====
  // 体の下半分が、鋲つきの桶（紺と金の板・銀のふち）に入る。正面にペンペンマーク、うしろに排気の筒2本。両わきに三角の履帯（板が1枚ずつ回る）と金の輪5つずつ。足は隠す
  // 桶は体（torso）に、履帯は足の代わりに地面の組（本体の sl。高さ 0 が地面）に付ける：体がゆれても履帯は地面から離れない
  // TR：輪 [z, y, 半径]（まえ・下2つ・うしろ・上。履帯は hull の輪のまわりを通る）。x 履帯のまん中・w 半分の幅・n 板の数・off 輪から履帯のまん中まで
  const TR = { x: .64, w: .122, n: 20, off: .016, wh: [[.35, .142, .102], [.125, .092, .062], [-.055, .092, .062], [-.31, .158, .118], [-.215, .365, .072]], hull: [0, 3, 4] };
  // 桶の面の点（少し前後に長い）
  const tubP = (a, r, y) => { const c = cos(a); return [sin(a) * r, y, c * r * (c > 0 ? 1.02 : 1.06)]; };
  const TB = [[-.04, 0], [-.025, .3], [.03, .405], [.1, .482], [.19, .535], [.29, .562], [.41, .572]], tubR = y => { let i = 1; while (i < TB.length - 1 && y > TB[i][0]) i++; const [a, b] = [TB[i - 1], TB[i]]; return mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]), 0, 1)); };
  // 履帯の道：輪を外からくるむ線を、同じ長さの点に分ける。k 番目 → [z, y, 外の向き z, y]
  const TRP = (() => {
    const Q = []; for (const i of TR.hull) { const [z, y, r] = TR.wh[i]; for (let k = 0; k < 72; k++) { const t = k / 72 * PI * 2; Q.push([z + cos(t) * (r + TR.off), y + sin(t) * (r + TR.off)]); } }
    Q.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), H = []; for (const L of [Q, Q.slice().reverse()]) { const h = []; for (const p of L) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); H.push(...h); }
    const n = H.length, D = [0]; for (let i = 0; i < n; i++) D.push(D[i] + hypot(H[(i + 1) % n][0] - H[i][0], H[(i + 1) % n][1] - H[i][1])); const len = D[n], M = TR.n * 6, P = [];
    for (let k = 0, i = 0; k < M; k++) { const d = k / M * len; while (D[i + 1] < d) i++; const t = (d - D[i]) / (D[i + 1] - D[i]), a = H[i], b = H[(i + 1) % n]; P.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); }
    return { len, P: P.map((p, k) => { const a = P[(k + M - 1) % M], b = P[(k + 1) % M], l = hypot(b[0] - a[0], b[1] - a[1]); return [...p, (b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }) };
  })();
  const TC = { n: 0x47536f, nl: 0x63718f, g: 0xd3a052, gl: 0xe8bf74, b: 0x9a7048, s: 0x93a0b5, l: 0xc3cedc, t: 0x55617a, tl: 0x6d7a94, td: 0x39435a, k: 0x20273a, w: 0xe0aa48, wl: 0xf3cd7c, wd: 0xa67a35 };
  function tub() {
    const B = Bag(), A = TC, N = 36, X = Tris(), on = (d = 0) => (a, y) => { const p = tubP(a, tubR(y) + d + .003, y); return [p, nrm([sin(a), (y - .33) * .8, cos(a)])]; };
    const pan = a => abs(a) < .52 || abs(a) > PI - .52;
    for (let i = 0; i < TB.length - 1; i++) { const [y0, r0] = TB[i], [y1, r1] = TB[i + 1]; surf(X, (u, v) => tubP((u * 2 - 1) * PI, mix(r0, r1, v), mix(y0, y1, v)), N, 1, u => pan((u * 2 - 1) * PI) ? (y1 < .11 ? A.b : A.g) : A.n); }
    // 銀のふち（外・上・内がわ）と、中の暗い所
    const yr = [.395, .5], ro = .606, ri = .562, band = (r0, y0, r1, y1, c) => surf(X, (u, v) => tubP(u * PI * 2, mix(r0, r1, v), mix(y0, y1, v)), N, 1, c); band(.565, yr[0], ro, yr[0], A.td); band(ro, yr[0], ro, yr[1], A.s); band(ro, yr[1], ri, yr[1], A.l); band(ri, yr[1], .5, .43, A.k);
    B.add(X.geo()); rim(B, N, a => tubP(a, ro + .002, yr[0]), [0, -1], [1, 0]);
    // 板のつなぎ目の線
    const arc = (a0, a1, y) => Array.from({ length: 9 }, (_, i) => [mix(a0, a1, i / 8), y]), up = (a, y0) => [y0, .03, .1, .19, .29, .395].filter((y, i) => !i || y > y0).map(y => [a, y]);
    for (const s of [1, -1]) { for (const a of [.5236, PI - .5236]) lineOn(B, on(), up(s * a, -.02), .013, C.ink); lineOn(B, on(), up(s * 1.0472, .02), .008, C.ink); lineOn(B, on(), up(s * 2.0944, .02), .008, C.ink); }
    for (const c of [0, PI]) for (const s of [1, -1]) lineOn(B, on(), s > 0 ? arc(c, c + .5236, .1) : arc(c - .5236, c, .1), .011, C.ink);
    // 鋲
    const riv = (a, y, col, d = 0, r = .0145) => rivet(B, place(tubP(a, tubR(y) + d, y), [sin(a), (y - .33) * .8, cos(a)]), r, col, 5);
    for (let i = 0; i < 14; i++) { const a = (i + .5) / 14 * PI * 2; rivet(B, place(tubP(a, ro, .4475), [sin(a), 0, cos(a)]), .0185, A.gl, 6); }
    for (const c of [0, PI]) for (const s of [1, -1]) { for (const y of [.155, .25, .345]) riv(c + s * .435, y, A.gl); riv(c + s * .4, .045, A.g); }
    for (const s of [1, -1]) for (const [a, y] of [[.62, .34], [.62, .16], [.95, .34], [2.0, .34], [2.52, .34], [2.52, .16]]) riv(s * a, y, A.l);
    // マーク
    { const z = tubP(0, tubR(.25), .25)[2], m = place([0, .252, z], [0, 0, 1]); plate(B, MARK.filter((_, i) => i % 2 === 0 || i > 74).map(([x, y]) => [x * .225, y * .225]), m, -.03, .02, 0xffd23c, 0xc8942a, { cut: 1 }); }
    // 排気の筒：うしろの上へかたむく
    for (const s of [1, -1]) { const m = place(TX2[s > 0 ? 0 : 1], TXD, [0, 0, 1]); drum(B, m, .068, -.05, .03, A.s, A.t, { n: 12 }); drum(B, m, .053, .02, .185, A.l, A.s, { n: 12, ink: 0 }); drum(B, m, .038, .18, .25, A.l, A.t, { n: 10, r2: .026, wall: .2, ink: 0 }); { const Y = Tris(), h = ngon(.027, 10, 0); h.forEach((p, i) => Y.tri(m(0, 0, .205), m(...p, .205), m(...h[(i + 1) % 10], .205), A.k)); B.add(decal(Y)); } }
    return B.geo();
  }
  const TXD = nrm([0, .8, -.6]), TX2 = [1, -1].map(s => { const p = tubP(PI - s * .24, .57, .2); return p; });   // 筒の向きと、付け根
  function tracks() {
    const A = TC, { x, w, n, wh } = TR, K = [], S = Bag(), X = Tris(), M = TRP.P.length, P = k => TRP.P[((k % M) + M) % M], at0 = (k, X0, d) => { const [z, y, nz, ny] = P(k); return [X0, y + ny * d, z + nz * d]; }, st = 5;
    // 板の下の黒い帯（すき間から見える所と、両わき）と、輪のうしろの暗い板・銀の腕
    for (let k = 0; k < M; k += st) { const q = (X0, d) => [at0(k, X0, d), at0(k + st, X0, d)], a = q(x - w * .93, 0), b = q(x + w * .93, 0), c = q(x - w * .93, -.016), e = q(x + w * .93, -.016); X.quad(b[0], b[1], a[1], a[0], A.k); X.quad(e[0], e[1], b[1], b[0], A.td); X.quad(a[0], a[1], c[1], c[0], A.td); const o = [x + w * .35, .19, 0]; X.tri(o, at0(k + st, o[0], -.01), at0(k, o[0], -.01), 0x303a52); X.tri([x - w * .9, .19, 0], at0(k, x - w * .9, -.01), at0(k + st, x - w * .9, -.01), 0x303a52); }
    S.add(X.geo()); { const m = place([x + w * .35, .235, .015], [1, 0, 0]), a = .33, pts = rr(.1, .03, .03, 3).map(([p, q]) => [p * cos(a) - q * sin(a), p * sin(a) + q * cos(a)]); plate(S, pts, m, 0, .035, A.nl, A.n); for (const q of [-1, 1]) rivet(S, (u, v, d) => m(q * .066 * cos(a) + u, q * .066 * sin(a) + v, .035 + d), .017, A.l, 6); }
    const stat = S.geo(); K.push([stat, 0, [1, -1]]);
    // 履帯の板：x 横・y 外・z 進む向き。まん中の歯が、となりの板へかみ合う
    const pt = TRP.len / n, L = Bag(), Y = Tris(), box = (x0, x1, y0, y1, z0, z1, c, cs) => { const v = (a, b, d) => [a ? x1 : x0, b ? y1 : y0, d ? z1 : z0]; Y.quad(v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), c); Y.quad(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1), cs); Y.quad(v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), cs); Y.quad(v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), cs); Y.quad(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0), cs); };
    box(-w, w, -.004, .017, -pt * .42, pt * .42, A.t, A.td); box(-w * .36, w * .36, .01, .025, pt * .12, pt * .9, A.tl, A.td); L.add(Y.geo()); const lk = L.geo();
    for (let i = 0; i < n; i++) K.push([lk, 1 + i, [1]], [lk, 1 + n + i, [-1]]);
    // 金の輪：外の輪・へこんだ面・まん中の軸。黒い穴5つで、回るのが見える
    wh.forEach(([, , r], i) => {
      const B = Bag(), m = place([0, 0, 0], [1, 0, 0]), big = r > .09, k = big ? 13 : 10, d = w * .95; drum(B, m, r, w * .3, d, A.wl, A.wd, { n: k, r2: r * .74, ink: 0 }); { const Z = Tris(), h = ngon(r * .76, k, 0); h.forEach((p, j) => Z.tri(m(0, 0, d - .012), m(...p, d - .012), m(...h[(j + 1) % k], d - .012), A.w)); for (let j = 0; j < 5; j++) { const t = j / 5 * PI * 2, q = (a, e) => m(cos(t + a) * r * e, sin(t + a) * r * e, d - .009); Z.quad(q(-.26, .44), q(-.2, .66), q(.2, .66), q(.26, .44), 0x6d4c22); } B.add(decal(Z)); }
      drum(B, m, r * .3, d - .02, d + .008, A.wl, A.wd, { n: 7, ink: 0 }); const g = B.geo(); K.push([g, 1 + n * 2 + i, [1]], [g, 1 + n * 2 + wh.length + i, [-1]]);
    });
    return rig(K);
  }
  // 履帯を回す：地面の組の動き（前へ進む速さと、曲がる速さ）から、左右べつべつに。横へ動くときも回す
  function treads(put) {
    const { n, wh, x } = TR, m = 1 + n * 2 + wh.length * 2, M4 = Array.from({ length: m }, () => new T.Matrix4()), d = [0, 0], M = TRP.P.length, o = new T.Vector3(), o0 = new T.Vector3(); let on = false, yaw = 0, last = '';
    const set = () => {
      const key = d.map(v => v.toFixed(4)).join(); if (key === last) return; last = key;
      for (const s of [0, 1]) { const ph = -d[s] / TRP.len * M; for (let i = 0; i < n; i++) { let k = (i / n * M + ph) % M; if (k < 0) k += M; const a = Math.floor(k), t = k - a, A = TRP.P[a % M], B = TRP.P[(a + 1) % M], z = mix(A[0], B[0], t), y = mix(A[1], B[1], t), nz = mix(A[2], B[2], t), ny = mix(A[3], B[3], t); M4[1 + s * n + i].set(1, 0, 0, x, 0, ny, -nz, y, 0, nz, ny, z, 0, 0, 0, 1); }
        wh.forEach(([z, y, r], i) => { M4[1 + n * 2 + s * wh.length + i].makeRotationX(d[s] / r + i).setPosition(x, y, z); }); }
      put(M4);
    }; set();
    return (dt, S) => {
      const G = S.P.sl; G.updateWorldMatrix(true, false); const E = G.matrixWorld.elements, w = Math.atan2(E[8], E[10]); o.set(E[12], E[13], E[14]); if (!on || o.distanceTo(o0) > 1.3) { on = true; o0.copy(o); yaw = w; }
      const dx = o.x - o0.x, dz = o.z - o0.z, l = hypot(E[8], E[10]) || 1, f = (dx * E[8] + dz * E[10]) / l, a = hypot(dx, dz), go = abs(f) > a * .3 ? Math.sign(f) * a : a; let y = w - yaw; y -= Math.round(y / (PI * 2)) * PI * 2; o0.copy(o); yaw = w;
      d[0] = (d[0] + go - y * x) % (TRP.len * 97); d[1] = (d[1] + go + y * x) % (TRP.len * 97); set(); return dt > 0 ? a / dt : 0;
    };
  }
  // 排気の煙：筒の先から丸い煙が出て、ふくらんで消える。場所は世界の座標で持つ（走るとうしろに残る）
  const SMK = 6;
  function smoke(put) {
    const M4 = Array.from({ length: SMK }, () => new T.Matrix4().makeScale(0, 0, 0)), Q = Array.from({ length: SMK }, () => ({ t: 9, p: new T.Vector3(), v: new T.Vector3(), r: 1 })), iT = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3(); let nx = 0, k = 0, off = false; put(M4);
    return (dt, S, me) => {
      if (!(dt > 0)) return; me.updateWorldMatrix(true, false); iT.copy(me.matrixWorld).invert(); nx -= dt * (1.6 + min(S.v, 9) * .75);
      if (nx < 0) { nx = 1; const s = k % 2, a = Q[k++ % SMK]; a.t = 0; a.r = .8 + .4 * Math.abs(sin(k * 7.3)); a.p.set(...TX2[s]).addScaledVector(v.set(...TXD), .25).applyMatrix4(me.matrixWorld); a.v.set(...TXD).transformDirection(me.matrixWorld).multiplyScalar(.5); a.v.x += .12 * sin(k * 5.1); a.v.z += .12 * cos(k * 3.7); }
      let any = false; Q.forEach((a, i) => { a.t += dt; const u = a.t / .95; if (u >= 1) { M4[i].makeScale(0, 0, 0); return; } any = true; a.v.multiplyScalar(Math.exp(-2.2 * dt)); a.v.y += dt * .5; a.p.addScaledVector(a.v, dt); const r = .075 * a.r * Math.pow(sin(PI * Math.pow(u, .55)), .8); M4[i].compose(a.p, q, sc.setScalar(r < .022 ? 0 : r)).premultiply(iT); });
      if (any || !off) put(M4); off = !any;
    };
  }
  const puffs = () => rig(Array.from({ length: SMK }, (_, i) => [new T.SphereGeometry(1, 7, 5), i, [1], 0xe4e8f0]));

  // ----- レシピ：id → 形を作る関数 -----
  // face：隠す部品と目の光（本体の buildGear が読む）。hide は 'horn'・'beak'。glow は [目の色, ふちの色]
  const worn = (id, f, face) => () => { const s = once(id, f); return { ...face, parts: { head: onHead(...Object.keys(s).map(k => meshOf(s[k], M[k](), k !== 'glass'))) } }; };
  const HEAD = {
    // 材質の名前（felt・gold・steel・glass）ごとに1つの形
    wizard() { const s = once('wizard', wizard), st = meshOf(s.star, M.gold()), g = onHead(meshOf(s.felt, M.felt()), meshOf(s.gold, M.gold()), st); st.position.set(...s.tip); return { parts: { head: g }, tick: hang(st, .12, .8) }; },
    valkyrie: worn('valkyrie', valkyrie), viking: worn('viking', viking), goggle: worn('goggle', goggle), silk: worn('silk', silk), explorer: worn('explorer', explorer),
    knight() { const s = once('knight', knight), g = s.plume.clone(), me = meshOf(g, M.felt()); return { hide: ['horn'], glow: [0xffeb9c, 0xa87028], parts: { head: onHead(meshOf(s.steel, M.steel()), meshOf(s.felt, M.felt()), me) }, tick: sway(me, s.w, [0, 1.55, -.3]) }; },
    // clip：箱の大きさ。箱からはみ出す体・ツノ・腕の付け根・体の装備を描かない（本体の boxClip）
    box: worn('box', boxhelm, { hide: ['beak'], clip: BX }), robo: worn('robo', robo, { hide: ['horn', 'beak'], glow: [0xb6fbff, 0x4fd2ee] }),
    crown() { const s = once('crown', crown), g = new T.Group(); g.position.set(0, s.y, s.z); g.rotation.x = s.tilt; g.add(meshOf(s.gold, M.gold()), meshOf(s.gem, M.gem(), false)); return { parts: { head: g } }; },
  };
  const back = ms => { const g = new T.Group(); g.add(...ms); return { up: g }; };
  const BODY = {
    cape: cape('red', RED), kcape: cape('blue', BLUE),
    pack() { const s = once('pack', pack), b = [meshOf(s.felt, M.felt()), meshOf(s.gold, M.gold())]; return { parts: back([...b, meshOf(s.strap, M.felt())]), tick: bounce(b, PACKP) }; },
    zenmai() {
      const s = once('zenmai', zenmai), w = meshOf(s.wheel, M.gold()), k = meshOf(s.key, M.gold()), c = [1, -1].map(q => { const m = meshOf(s.cog, M.gold()), p = onBody(q * .66, ZM.y, .055); m.position.set(...p); m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(q * sin(.66), .02, cos(.66)).normalize()); return m; });
      for (const m of [w, k]) m.position.set(0, ZM.y, ZM.z); let sp = 1.2;
      return { parts: back([meshOf(s.base, M.gold()), w, k, ...c]), tick(dt, S) { sp += (1.2 + S.v * .95 + S.fly * 6 - sp) * (1 - Math.exp(-3.5 * dt)); const a = sp * dt; k.rotation.z += a; w.rotation.z -= a * .5; c[0].rotateZ(-a * 1.4); c[1].rotateZ(a * 1.4); } };
    },
    jet() {
      const s = once('jet', jet), fm = g => { const m = new T.Mesh(g, M.flame()); m.castShadow = false; return m; }, f = fm(s.f1), f2 = fm(s.f2); f.position.y = JT.y; f2.position.y = JT.y2; f.scale.y = .8; f2.visible = false; let h = .4, h2 = 0;
      return { parts: back([meshOf(s.steel, M.steel()), meshOf(s.gold, M.gold()), f, f2]), tick(dt, S) {
        const k = 1 - Math.exp(-9 * dt); h += (max(.36 + min(S.v, 12) * .035 + S.air * .3, S.fly * 1.15) - h) * k; h2 += (max(S.air * .45, S.fly * 1.1) - h2) * k;
        const t = S.t, w = 1 + .1 * sin(t * 37) + .07 * sin(t * 61 + 1); f.scale.y = h * w; f2.scale.y = h2 * (2 - w); f2.visible = h2 > .06; f.material.uniforms.uT.value = t;
      } };
    },
    wings() {
      const s = once('wings', wings), M4 = Array.from({ length: 3 + WG.main.length + WG.sub.length }, () => new T.Matrix4()), [fg, p1] = rigGeo(s.feather), [ag, p2] = rigGeo(s.gold), [jg, p3] = rigGeo(s.gem), put = (...a) => { wingPose(M4, ...a); p1(M4); p2(M4); p3(M4); };
      put(1, 0, 0, 0); let k = 1, show = .9, last = '';   // 着けたときは広げて見せてから、たたむ
      return { parts: back([meshOf(fg, M.feather()), meshOf(ag, M.gold()), meshOf(jg, M.glass(), false)]), tick(dt, S) {
        show -= dt; const to = max(S.fly, show > 0 ? 1 : 0, S.air * .55, min(S.v / 6.4, 1.5) * .13);   // 走ると少しうく
         k += (to - k) * (1 - Math.exp(-(to > k ? 9 : 5) * dt)); if (abs(to - k) < .002) k = to;
        const t = S.t, A = S.fly * .42, w = 10.5, r = min(S.v / 6.4, 1.5) * (1 - k), id = .012 * sin(t * 1.9) + r * .035 * sin(t * 13), f = q => A * (sin(t * w - q) + .25) + id * (1 + q), a = [f(0), f(.55) * 1.15, f(1.15) * 1.3], key = [k, ...a].map(v => v.toFixed(3)).join(); if (key !== last) { last = key; put(k, ...a); }
      } };
    },
    scarf() {
      const s = once('scarf', scarf), T2 = [0, 1].map(i => Cloth({ nu: 4, nv: 9, fu: 10, fv: 16, th: .016, rest: tailRest(TAIL[i]), mat: clothMat('scarf' + i, tailDraw(i)), cut: u => TORN[i][Math.round((u + 1) * 5)],
        // 軽い布：止まっていても風にゆれ、走るとうしろへ流れる
        ks: v => mix(120, i ? 13 : 15, Math.pow(v, .5)), kd: 2.6, air: 2.4, g: i ? 5 : 3, idle: 1.5, flap: .8, wave: [9 + i, .3, 1.05], carry: .25, bend: .05, gap: .1, arm: .12, neck: 1, wn: 1, ph: i * 2.1 }));
      const g = new T.Group(); g.add(meshOf(s.felt, M.felt()), meshOf(s.steel, M.steel()), T2[0].mesh, T2[1].mesh); return { parts: { up: g }, cloth: T2, tick(dt, S) { for (const c of T2) c.tick(dt, S); } };
    },
    // arm：ヒレの色（黒い下地）
    armor() { const s = once('armor', armor), arm = (k, sp) => meshOf(once('armorArm' + k, () => armorArm(k, sp)), M.armor()); return { arm: 0x3c455e, wrap: 1, hide: ['tail'], parts: { ...back([meshOf(s.armor, M.armor()), meshOf(s.felt, M.felt())]), armR: arm(-1, .3), armL: arm(1, .6) } }; },
    // fit：体を箱の中におさめる（本体が体の形を取りかえる）
    boxarmor() { const [g, put] = rigGeo(once('boxbody', boxbody)), arms = [1, 1]; return { fit: ['boxarmor', baFit], wrap: 1, hide: ['tail'], parts: back([meshOf(g, M.felt())]), arms, tick: flaps(put, arms) }; },
    // base：地面の組（足のかわりの履帯）
    tread() {
      const [tg, p1] = rigGeo(once('tracks', tracks)), [sg, p2] = rigGeo(once('puffs', puffs)), b = meshOf(once('tub', tub), M.armor()), sm = meshOf(sg, M.smoke(), false), run = treads(p1), sk = smoke(p2), g = new T.Group(); g.add(b, sm);
      return { hide: ['foot', 'tail'], parts: { torso: g, base: meshOf(tg, M.armor()) }, tick(dt, S) { run(dt, S); sk(dt, S, g); const k = min(S.v / 6.4, 1.3) * (1 - S.air); b.position.y = .0016 * sin(S.t * 47) + k * .005 * sin(S.t * 61); b.rotation.z = k * .006 * sin(S.t * 38); } };
    },
    robe() {
      const s = once('robe', robe), op = { arm: .15, idle: .1, wave: [5, .25, .4], kd: 6, air: 3.5, g: 9 };
      // 重い布：肩のケープはヒレの上にかぶさる（over）。すその上のほう（pin の3段）は肩のケープの下で動かさない（止まったときに突きぬけないように）。すそは上着の外がわを通る（gap は高さの関数）
      const sh = Cloth({ ...op, nu: 17, nv: 5, fu: 28, fv: 6, th: .02, rest: shoulderRest, mir: 1, over: .15, gap: (y, z) => mix(.04, mix(.16, .06, smooth(.46, .74, y)), smooth(.05, -.3, z)), flap: .12, carry: .85, bend: .1, ks: v => mix(260, 95, v), neck: 1,
        mat: clothMat('robeS', clothArt(2, .33, [[.42, .5, .47, .35], [.7, .78, .73, .3]], [.13, .16]), { shade: 0xa49cb8 }, 1024, 256) });
      const tr = Cloth({ ...op, nu: 9, nv: 7, fu: 22, fv: 10, th: .022, pin: 3, rest: trainRest, mir: 1, gap: y => mix(.19, .07, smooth(.15, .42, y)), flap: .26, carry: .75, bend: .14, ks: v => mix(180, 38, Math.pow(v, .6)),
        fold: (u, v) => .018 * smooth(.25, 1, v) * cos(5 * PI * u), mat: clothMat('robeT', clothArt(.84, .78, [[.27, .42, .32, .42], [.66, .78, .68, .5]], [.15, .2]), { shade: 0xa49cb8 }) });
      const g = new T.Group(), arm = q => meshOf(once('sleeve' + q, () => sleeve(q)), M.felt()); g.add(meshOf(s.felt, M.felt()), sh.mesh, tr.mesh);
      return { parts: { up: g, armR: arm(-1), armL: arm(1) }, cloth: [sh, tr], tick(dt, S) { sh.tick(dt, S); tr.tick(dt, S); } };
    },
  };
  // 2回目の装備15種は js/gear2.js（部品の道具はこのファイルの物を渡す）
  const tools = { T, M, MC, mat, C, G, LEA, Bag, Tris, meshOf, inkLine, at, onBody, surf, rim, hoop, place, face, around, plate, drum, lens, strap, rivet, crv, lin, tubeF, MARK, onHead, dent, bulge, decal, bk, nrm, rr, flipX, pad, frame, pipe, turn, sheet, stitch, belt, hoop2, bent, sym, ring, once, rig, rigGeo, lineOn, bounce, back, ang, ngon, oval, wrap0, harness, LOOP, loopAt, toonMat, outlineNormals, outlineM, SHARED, surfR, bodyDepth, clamp, mix, smooth, hex3 };
  if (window.GearKit2) { const q = window.GearKit2(tools); Object.assign(HEAD, q.HEAD); Object.assign(BODY, q.BODY); }
  return {
    tools,   // 武器の作り直し（js/weapons2.js）も同じ道具を使う
    has: (kind, id) => !!(kind === 'head' ? HEAD : BODY)[id],
    build: (kind, id) => (kind === 'head' ? HEAD : BODY)[id](),
  };
};
