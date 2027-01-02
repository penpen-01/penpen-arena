// ペンペン ジオラマバトルアリーナ：新しい種類の武器「ヨーヨー」（2027-01-01）。頼まれていないが、Claude が足した物（docs/battle.md の 11 の⑤）
// 1本（ギアヨーヨー）の形・技の表・動き・スキル・必殺技・CPU の使い方まで、このファイルに入れてある。いらなければ、足したコミットを1つ取り消せば消える
// 役割：中距離。糸の先の円盤が当たる（手元は空く）・はなれた所で回しつづける・引っかけて引きよせる（壁や積み木なら自分が飛んでいく）

// ---------- 技の表（MOVES に合流する。数字の意味は js/arms.js と同じ） ----------
// yo：円盤のある所に当たる（r は円盤の当たりの大きさ）。hook：糸を飛ばして引っかける。a1：まっすぐ投げて もどる → a2：大きく横なぎ → a3：頭の上から たたきつけ
// cs：はなれた所で回しつづける（ためきりは遠くへ・大きく）。ja：体のまわりを たてに1周。ra：床をころがす「犬のさんぽ」。hk：武器ボタンの「ひっかける」
window.YOYO_MOVES = {
  yoyo: {
    a1: { dur: .68, hits: [{ t: .17, r: 3.3, arc: 30, dmg: 3.5, kb: 1.2 }, { t: .34, r: 3.2, arc: 34, dmg: 2.2, kb: 1.5 }], go: [[.06, .16, 2]], next: 'a2', open: .36, anim: 'yA1' },
    a2: { dur: .72, hits: [{ t: .25, r: 3.1, arc: 210, dmg: 5, kb: 3 }], go: [[.1, .26, 2.6]], next: 'a3', open: .46, anim: 'yA2' },
    a3: { dur: 1.2, hits: [{ t: .42, r: 3.4, arc: 40, dmg: 8.5, kb: 9 }], go: [[.2, .42, 2.5]], anim: 'yA3' },
    cs: { dur: 1.5, hits: [.2, .38, .56, .74, .92].map(t => ({ t, r: .95, yo: 1, dmg: 2.1, kb: .4, cw: .5 })).concat([{ t: 1.1, r: 1.15, yo: 2, dmg: 5, kb: 7.5 }]), full: 1.45, walk: .5, anim: 'yCs' },
    ja: { dur: .66, hits: [{ t: .15, r: 2.3, arc: 360, dmg: 4.5, kb: 1.5, stg: .7 }], float: .18, drop: [.2, 13], walk: .6, dy: 2.2, next: 'a2', open: .36, gnd: 1, anim: 'yJa' },
    ra: { dur: .92, hits: [.14, .26, .38].map(t => ({ t, r: 3.0, arc: 44, dmg: 2.2, kb: 2.2 })).concat([{ t: .5, r: 3.1, arc: 50, dmg: 5.5, kb: 7 }]), go: [[0, .46, 9.5], [.46, .56, 3]], keep: 1.5, anim: 'yRa' },
    hk: { dur: .86, hits: [{ t: .1, r: 0, hook: 1 }], sta: 20, anim: 'yHk' },
  },
};

// ---------- 形 ----------
// 座標：x が円盤の面の向き（回る軸）・y と z が円盤の面。まん中が 0。道具は js/weapons2.js の物
window.YoyoShape = function (G) {
  const { T, Bag, Tris, Q, T3, tone, nrm, sub, crs, TUL, TUS, tulip, jewel, slab, panel, place, mix, clamp } = G;
  const { sin, cos, PI, hypot } = Math, UW = { U: [0, 0, 1], W: [0, 1, 0] };
  // x のまわりに回した形：prof = [[半径, x]…]。cols：段ごとの明るさ。左上から光が当たる絵の塗り方に、ろくろの つやの筋を足す
  function rev(B, mt, prof, n, cols, o = {}) {
    const X = Tris(), c0 = o.c || [.2, 0], p = (i, [r, x]) => { const a = i / n * PI * 2; return [x, cos(a) * r, sin(a) * r]; };
    for (let k = 1; k < prof.length; k++) { const a = prof[k - 1], b = prof[k]; let nr = b[1] - a[1], nx = a[0] - b[0]; if (nr * ((a[0] + b[0]) / 2 - c0[0]) + nx * ((a[1] + b[1]) / 2 - c0[1]) < 0) { nr = -nr; nx = -nx; }
      for (let i = 0; i < n; i++) { const m = (i + .5) / n * PI * 2, lt = cos(m - .9), g = o.gl && Math.abs(sin((m - .9) * 1)) < .2 ? o.gl : 0, t = cols[k - 1] + lt * (o.k === undefined ? .28 : o.k) + g; Q(X, p(i, a), p(i + 1, a), p(i + 1, b), p(i, b), tone(mt, clamp(t, -.95, .95)), [nx, cos(m) * nr, sin(m) * nr]); } }
    B.on(mt).add(X.geo(), undefined, undefined, o.line);
  }
  // 歯車の形：外へすっとのびて、片がわが切り立つ歯（回る向きが分かる）
  const gear = (n, r0, r1) => { const P = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, w = PI * 2 / n; for (const [u, r] of [[0, r0], [.3, mix(r0, r1, .34)], [.62, mix(r0, r1, .82)], [.8, r1], [.86, r0 + .004]]) P.push([cos(a + u * w) * r, sin(a + u * w) * r]); } return P; };

  // ===== ギアヨーヨー（歯車のヨーヨー） =====
  // 紺のほうろうの円盤2枚の外がわに、金の歯車。歯は はがねの刃先。面のまん中に大きな金のペンペンマークと青い石、まわりに小さい青い石。2枚の間は、赤い糸を巻いた軸
  function gearYoyo(R) {
    const B = Bag(), gd = R.frame, nv = R.panel, st = R.steel, dk = R.arm, N = 8, P = gear(N, .322, .432);
    rev(B, R.cord, [[.125, -.05], [.14, -.025], [.125, 0], [.14, .025], [.125, .05]], 16, [.3, -.35, .3, -.35], { c: [0, 0], line: false });
    for (const s of [1, -1]) {
      // 間の壁（暗い鉄）と、歯車のうらがわ
      rev(B, dk, [[.1, s * .04], [.325, s * .052]], 24, [-.35], { c: [.2, s * .2], line: false });
      panel(B, gd, P, 0, -.6, { s: [s], m: q => { const m = (y, z, d) => [q * (.05 - d), y, z]; m.f = [-q, 0, 0]; return m; } });
      // 歯車：ふちを面取りした厚い板。歯の先だけ はがね
      slab(B, gd, P, [[0, .05], [0, .125, [.35, -.15, -.6]], [.014, .146, [.85, .4, -.25]]], [[1, 0], [-.1, .12], [.34, .1, -.16]], { s: [s] });
      for (let i = 0; i < N; i++) { const a = i / N * PI * 2, w = PI * 2 / N, c = (u, r) => [cos(a + u * w) * r, sin(a + u * w) * r], K = [c(.4, .386), c(.62, .419), c(.815, .441), c(.85, .366)]; slab(B, st, K, [[0, .04], [0, .138, [.6, .1, -.5]], [.012, .158, [.95, .5, -.1]]], .28, { s: [s], line: false }); }
      // 銀の輪 → 紺のほうろう（ふくらんだ段）→ 金の輪 → 1段さがった まん中
      rev(B, st, [[.318, s * .142], [.314, s * .17], [.296, s * .176], [.288, s * .16]], 24, [-.1, .5, -.3], { c: [.3, s * .1], gl: .35 });
      rev(B, nv, [[.29, s * .158], [.284, s * .192], [.258, s * .212], [.222, s * .22]], 24, [-.3, .12, .3], { c: [.1, s * .05], gl: .4, k: .34 });
      rev(B, gd, [[.224, s * .216], [.221, s * .236], [.206, s * .242], [.19, s * .234], [.187, s * .2]], 24, [-.2, .5, .25, -.5], { c: [.205, s * .2], gl: .35 });
      rev(B, nv, [[.19, s * .204], [0, s * .204]], 24, [-.28], { c: [.1, 0], k: .2, line: false });
      tulip(B, place([s * .204, 0, .018], [s, 0, 0], [0, 0, 1]), TUL, .27, .004, .024, .044, gd, UW.U, UW.W); jewel(B, place([s * .238, 0, -.006], [s, 0, 0], [0, 0, 1]), .034, .03, R.gem, gd, 8);
      for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * PI * 2; jewel(B, place([s * .205, cos(a) * .254, sin(a) * .254], [s, 0, 0], [0, 0, 1]), .0155, .018, R.gem, null, 6); }
    }
    return { parts: B.done(), tipZ: .43, len: .86, hands: [[0, 0, 0], [0, 0, 0]], hold: 0, yoyo: true };
  }

  // ===== 糸（持っている1つごと。毎コマ形が変わる） =====
  // set(A, ring)：A は糸の通る点 [[x,y,z]…]（N こ。始めが手・終わりが円盤）、ring は手にはめる金の指輪の [場所, 腕の向き]。座標は 糸のメッシュの置き場所しだい（試合では羽の足もと）
  function cord(R) {
    const N = 15, K = 10, M = 5, n = (N - 1) * 24 + K * M * 6, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), onr = new Float32Array(n * 3), col = [], tsh = [], hx = c => { const q = new T.Color(c); return [q.r, q.g, q.b]; }, sh = m => [...hx(m.sh === undefined ? 0xc9d0e6 : m.sh), m.gl || 0], g = new T.BufferGeometry(), nc = (N - 1) * 24;
    for (let i = 0; i < n; i++) { const f = i / 6 | 0; col.push(...hx(i < nc ? tone(R.cord, (f >> 2) % 2 ? [.1, -.2, -.55, -.1][f % 4] : [.55, .2, -.3, .25][f % 4]) : tone(R.frame, [.75, .2, -.5, -.3, .4][(f - nc / 6) % M]))); tsh.push(...sh(i < nc ? R.cord : R.frame)); }
    for (const [k, a] of [['position', pos], ['normal', nor], ['onrm', onr]]) g.setAttribute(k, new T.BufferAttribute(a, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('tcol', new T.Float32BufferAttribute(col, 3)); g.setAttribute('tsh', new T.Float32BufferAttribute(tsh, 4)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(n * 2), 2)); g.boundingSphere = new T.Sphere(new T.Vector3(0, .8, 0), 12);
    let k = 0; const put = (p, m, o) => { for (let e = 0; e < 3; e++) { pos[k * 3 + e] = p[e]; nor[k * 3 + e] = m[e]; onr[k * 3 + e] = o[e]; } k++; };
    const quad = (a, b, c, d, oa, ob, oc, od) => { const m = nrm(crs(sub(c, a), sub(d, b))), q = [0, 1, 2].map(e => oa[e] + oc[e]), f = m[0] * q[0] + m[1] * q[1] + m[2] * q[2] < 0, nn = f ? m.map(v => -v) : m; for (const [p, o] of f ? [[a, oa], [c, oc], [b, ob], [a, oa], [d, od], [c, oc]] : [[a, oa], [b, ob], [c, oc], [a, oa], [c, oc], [d, od]]) put(p, nn, o); };
    function set(A, ring, th = .017) {
      k = 0; let pw = null; const L = A.map((c, i) => { const d = nrm(sub(A[Math.min(N - 1, i + 1)], A[Math.max(0, i - 1)])), dw = pw ? pw[0] * d[0] + pw[1] * d[1] + pw[2] * d[2] : 0, w = pw && Math.abs(dw) < .95 ? nrm([0, 1, 2].map(e => pw[e] - d[e] * dw)) : nrm(crs(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); pw = w; const v = crs(w, d), O = [0, 1, 2, 3].map(j => { const a = j / 4 * PI * 2 + PI / 4; return [0, 1, 2].map(e => w[e] * cos(a) + v[e] * sin(a)); }); return [O.map(o => [0, 1, 2].map(e => c[e] + o[e] * th)), O]; });
      for (let i = 1; i < N; i++) for (let j = 0; j < 4; j++) { const q = (j + 1) % 4; quad(L[i - 1][0][j], L[i][0][j], L[i][0][q], L[i - 1][0][q], L[i - 1][1][j], L[i][1][j], L[i][1][q], L[i - 1][1][q]); }
      const [c, d] = ring, h = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], w = nrm(crs(d, h)), v = crs(w, d), RR = .082, rr = .024, at = (i, j) => { const a = i / K * PI * 2, b = j / M * PI * 2, e = [0, 1, 2].map(e => w[e] * cos(a) + v[e] * sin(a)), o = [0, 1, 2].map(q => e[q] * cos(b) + d[q] * sin(b)); return [[0, 1, 2].map(q => c[q] + e[q] * RR + o[q] * rr), o]; };
      for (let i = 0; i < K; i++) for (let j = 0; j < M; j++) { const a = at(i, j), b = at(i + 1, j), e = at(i + 1, j + 1), f = at(i, j + 1); quad(a[0], b[0], e[0], f[0], a[1], b[1], e[1], f[1]); }
      for (const a of ['position', 'normal', 'onrm']) g.attributes[a].needsUpdate = true;
    }
    // 飾る時の形（武器の座標）：円盤の上から くるっと弧をえがいて、横に指輪が下がる
    const RP = [[.02, .1], [-.05, .34], [-.03, .54], [.1, .69], [.3, .7], [.45, .57], [.49, .44]], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const rest = () => set(Array.from({ length: N }, (_, i) => { const u = (1 - i / (N - 1)) * (RP.length - 1), j = Math.min(RP.length - 2, u | 0), q = e => cr(RP[Math.max(0, j - 1)][e], RP[j][e], RP[j + 1][e], RP[Math.min(RP.length - 1, j + 2)][e], u - j); return [0, q(0), q(1)]; }), [[0, .505, .345], [.92, -.15, .35]], .02);
    rest(); return { geo: g, N, set, rest };
  }
  return { yoyo: { gear: gearYoyo }, yoCord: cord };
};

// ---------- 技の動き・円盤の道すじ・ひっかける・スキル（js/arms.js の ArmsKit から呼ぶ。返り値は ARMS.YO） ----------
window.YoyoKit = function (C) {
  const { THREE, TF, V3, rnd, pick, clamp, ease, groundAt, insideSolid, hitList, xr, topOf, midOf, ally, applyHit, GAUGE, GIM, sfx, shake, sparks, dmgText, fxBill, IMP, projs, powTag, netEvent, rollElem, seq, back, el, clock, buildWeapon, fence, scene, SPK } = C;
  const { sin, cos, PI, min, max, hypot, abs } = Math, sat = v => v < 0 ? 0 : v > 1 ? 1 : v, mix = (a, b, k) => a + (b - a) * k, seg = (t, a, b) => sat((t - a) / (b - a)), r2 = v => Math.round(v * 100) / 100;
  const HUNG = .74, THROWN = 1.25;   // 円盤の大きさ（倍）：ぶら下げている時・投げた時（当たりの大きさは技の表の r）

  // ===== 体の動き（右手 rh*・左手 lh* は体の座標の点。円盤は下の PATH が動かす） =====
  const two = { yoyo: {
    idle: { gx: 0, gy: .5, gz: .6, yw: 0, pt: 0, rl: 0, tz: 0, rw: 1, rhx: -.68, rhy: 1.02, rhz: .42, lw: 1, lhx: .64, lhy: .52, lhz: .2, spin: -.08, fz0: -.04, fz1: .08 },
    charge: { rhx: -.26, rhy: 1.5, rhz: .26, lhx: .74, lhy: .78, lhz: .1, spin: 0, dsq: -.02, lean: -.03, cx: -.07, fz0: -.06, fz1: .1, fx: .05 },
    rush: { rhx: -.78, rhy: .9, rhz: -.1, lhx: .6, lhy: .6, lhz: .5, spin: -.3, lean: .36 },
    hold: 0,
  } };
  const B0 = two.yoyo.idle;
  const anims = {
    // まっすぐ投げる：うしろへ引いて、体ごと前へ ほうる → 糸がのびきったら、手首をくいっと引いて もどす
    yA1: (h, d) => seq(B0, [
      [h - .085, { spin: -.8, rhx: -.84, rhy: .9, rhz: -.1, lhx: .42, lhy: .8, lhz: .66, lean: -.06, cx: -.1, dsq: -.1, fz0: -.18, fz1: .16 }],
      [h - .02, { spin: .52, rhx: -.06, rhy: .94, rhz: 1.0, lhx: .74, lhy: .52, lhz: -.14, lean: .2, cx: .15, hx: -.1, dsq: -.05, fz0: .2, fz1: -.06 }], [h + .08, { spin: .58, lean: .22 }],
      [h + .17, { spin: -.3, rhx: -.64, rhy: 1.12, rhz: .22, lhx: .6, lhy: .6, lhz: .2, lean: -.07, cx: -.08, hx: .03, dsq: .03, fz0: .06, fz1: 0 }]], d),
    // 横なぎ：うしろまで ためて、体をひねって ふり回す
    yA2: (h, d) => seq(B0, [
      [h - .12, { spin: -1.15, rhx: -.88, rhy: .84, rhz: -.24, lhx: .36, lhy: .76, lhz: .7, lean: .04, cz: -.07, dsq: -.14, fz0: -.2, fz1: .18, fx: .05 }],
      [h, { spin: .1, rhx: -.3, rhy: .94, rhz: .96, lhx: .72, lhy: .62, lhz: .1, lean: .1, cz: 0, dsq: -.12, fz0: .02, fz1: .1 }],
      [h + .12, { spin: 1.1, rhx: .26, rhy: .9, rhz: .92, lhx: .8, lhy: .56, lhz: -.2, cz: .08, fz0: .2, fz1: -.1 }], [h + .24, { spin: .55, rhx: -.3, rhy: 1.1, rhz: .8, lean: 0, cz: .02, dsq: 0, fx: 0 }]], d),
    // たたきつけ：下からうしろへ1回まわして、のび上がって → おじぎするように 前の床へ
    yA3: (h, d) => seq(B0, [
      [h - .3, { spin: -.2, rhx: -.56, rhy: .5, rhz: .62, lhx: .5, lhy: .6, lhz: .5, lean: .16, cx: .1, dsq: -.2, fz0: -.04, fz1: .1 }],
      [h - .17, { spin: -.62, rhx: -.84, rhy: 1.1, rhz: -.24, lhx: .28, lhy: 1.16, lhz: .72, lean: -.16, cx: -.2, hx: -.06, dsq: .1, hop: .05, fz0: -.18, fz1: .2, fx: .04 }], [h - .07, { spin: -.3, rhx: -.42, rhy: 1.56, rhz: .12, hop: .3, dsq: .14, cx: -.24 }],
      [h, { spin: .22, rhx: -.1, rhy: .56, rhz: 1.0, lhx: .74, lhy: .64, lhz: -.34, lean: .38, cx: .3, hx: -.16, dsq: -.24, hop: 0, fz0: .24, fz1: -.06, fx: .08 }], [h + .2, { dsq: -.2, lean: .34 }],
      [h + .34, { spin: -.3, rhx: -.66, rhy: 1.16, rhz: .2, lhx: .6, lhy: .6, lhz: .3, lean: -.06, cx: -.08, hx: 0, dsq: .03, fz0: .06, fz1: .02, fx: 0 }]], d),
    // ためを はなす：頭の上の回転から前へほうる → 引っぱられないように ふんばる → 大きく引いてもどす
    yCs: (h, d) => seq(B0, [
      [.05, { spin: -.5, rhx: -.6, rhy: 1.44, rhz: -.1, lean: -.14, cx: -.14, dsq: .06 }], [.14, { spin: .5, rhx: -.06, rhy: .84, rhz: 1.0, lhx: .76, lhy: .6, lhz: -.2, lean: .28, cx: .2, hx: -.12, dsq: -.1, fz0: .22, fz1: -.1, fx: .05 }],
      [.34, { spin: .12, rhx: -.26, rhy: .8, rhz: .94, lhx: .3, lhy: .76, lhz: .84, lean: -.08, cx: -.04, hx: 0, dsq: -.16 }], [1.14, { spin: .1, lean: -.12 }],
      [1.24, { spin: -.7, rhx: -.82, rhy: 1.2, rhz: -.12, lhx: .5, lhy: .7, lhz: .6, lean: -.18, cx: -.16, dsq: .04, fz0: .02, fz1: .12 }]], d),
    // 空中：上から前へ、体のまわりを たてに1周
    yJa: (h, d) => seq(B0, [
      [h - .07, { spin: 0, rhx: -.34, rhy: 1.52, rhz: .16, lhx: .66, lhy: .9, lhz: .2, lean: -.16, cx: -.16, dsq: .12, fz0: -.1, fz1: -.1 }],
      [h + .06, { rhx: -.24, rhy: .5, rhz: .94, lhx: .7, lhy: .9, lhz: -.3, lean: .42, cx: .26, hx: -.12, dsq: -.14, fz0: .2, fz1: .2 }], [h + .2, { rhx: -.6, rhy: .7, rhz: -.1, lean: .1, cx: 0 }], [h + .3, { rhx: -.6, rhy: 1.3, rhz: .3, lean: 0, dsq: 0, fz0: 0, fz1: 0 }]], d),
    // 犬のさんぽ：円盤に引っぱられて、前のめりに走る → 上へ引いて はね上げる
    yRa: (h, d) => seq(B0, [
      [.08, { spin: .06, rhx: -.2, rhy: .7, rhz: 1.0, lhx: .72, lhy: .66, lhz: -.2, lean: .34, cx: .1, hx: -.14, dsq: -.1 }], [.44, { lean: .38, rhy: .66 }],
      [.52, { spin: -.3, rhx: -.56, rhy: 1.46, rhz: .36, lhx: .6, lhy: .6, lhz: .4, lean: -.2, cx: -.16, hx: 0, dsq: .08, fz0: .18, fz1: -.1 }], [.68, { lean: -.06, cx: -.04, dsq: 0 }]], d),
    // ひっかける：するどく投げて、糸がはるまで待つ → 両足をふんばって、うしろへ引く
    yHk: (h, d) => seq(B0, [
      [h - .05, { spin: -.9, rhx: -.86, rhy: 1.0, rhz: -.26, lhx: .36, lhy: .84, lhz: .7, lean: -.08, cx: -.1, dsq: -.1, fz0: -.2, fz1: .18 }],
      [h + .02, { spin: .6, rhx: -.02, rhy: .92, rhz: 1.02, lhx: .76, lhy: .56, lhz: -.24, lean: .24, cx: .16, hx: -.1, fz0: .24, fz1: -.12 }], [.44, { spin: .6, lean: .24 }],
      [.54, { spin: -.75, rhx: -.84, rhy: .96, rhz: -.14, lhx: .2, lhy: .8, lhz: .86, lean: -.3, cx: -.18, hx: .05, dsq: -.16, fz0: .26, fz1: .12, fx: .06 }], [.66, { lean: -.12, dsq: -.04 }]], d),
    // ぐるぐるヨーヨー（スキル）：しゃがんで、両手を上げながら ほうる
    yOrb: (h, d) => seq(B0, [
      [h - .1, { spin: -.4, rhx: -.5, rhy: .44, rhz: .66, lhx: .5, lhy: .44, lhz: .66, lean: .18, cx: .14, dsq: -.24, fx: .05 }], [h, { spin: .1, rhx: -.56, rhy: 1.5, rhz: .2, lhx: .6, lhy: 1.44, lhz: .2, lean: -.12, cx: -.18, hx: -.1, dsq: .14, hop: .14 }], [h + .16, { hop: 0, dsq: .02 }]], d),
  };
  // 構えから決まらない分：ためている間は円盤の回転に引っぱられて体がゆれる。必殺技は体ごと回る
  function pose(f, P, t) {
    const Y = f.yo; if (!Y) return; if (f.yh && f.yh.ph === 'zip') { P.lean += .5; P.hx -= .12; P.fz0 = P.fz1 = -.2; }   // 糸に引っぱられて飛ぶ間：前へ のびる
    if (f.state === 'charge') { const k = min(1, f.st / .9); P.cz = .09 * sin(Y.b) * k; P.cx += .07 * cos(Y.b) * k; P.rhx += .1 * sin(Y.b); P.rhz += .1 * cos(Y.b); }
    if (f.state === 'special') { const S = f.SP, u = t - S.ch; if (u > -.5 && u < S.spin + .3) { P.spin = u < 0 ? A0 * ease((u + .5) / .5) : megaA(S, u); } else if (u >= S.spin + .3) P.spin = 0; if (u < 0) { const k = .5 + .5 * t / S.ch; P.cz = .1 * sin(Y.b) * k; P.cx += .08 * cos(Y.b) * k; } }
  }

  // ===== 円盤の道すじ =====
  // 技ごとに、時刻 t の円盤の場所（羽の足もとから見た座標。x 左・y 上・z 前）と、面の向き・大きさ・回る速さを決める。false を返すと手にぶら下がる
  // g：y を床からの高さにする（床をころがる・たたきつけ）。h は手の場所
  const O = { x: 0, y: 0, z: 0, ax: 1, ay: 0, az: 0, sc: 1, w: 20, g: 0, sag: 0, k: 14, far: 3.55 }, put = (x, y, z, ax, ay, az, sc, w, g = 0, sag = 0) => { O.x = x; O.y = y; O.z = z; O.ax = ax; O.ay = ay; O.az = az; O.sc = sc; O.w = w; O.g = g; O.sag = sag; return true; };
  // 円盤は、正面の相手の表面で止まる（中にめりこまない）
  function reach(f, max) { const w = f.fwd(); let z = max; for (const o of hitList()) { if (o === f || !o.alive || ally(o, f) || o.pos.y > f.pos.y + 1.6 || topOf(o) < f.pos.y) continue; const x = o.pos.x - f.pos.x, q = o.pos.z - f.pos.z, a = x * w.x + q * w.z, b = abs(x * w.z - q * w.x); if (a > .6 && b < .75 + xr(o)) z = min(z, Math.max(1, a - .5 - xr(o))); } return z; }
  const PATH = {
    yA1(t, h) { const a = seg(t, 0, .085), b = seg(t, .085, .175), c = seg(t, .25, .41), k = 1 - (1 - b) * (1 - b), q = c * c; if (c >= 1) return false; if (!b) return put(mix(h.x, -.8, a), mix(h.y - .3, .84, a), mix(h.z, -.55, a), 1, .2, 0, mix(HUNG, 1, a), 20);
      return put(mix(mix(-.8, -.04, k), h.x, q), mix(mix(.84, .9, k), h.y - .2, q) + .32 * sin(PI * c), mix(mix(-.55, O.far, k), h.z + .3, q), .78, .62, .1, mix(THROWN, HUNG, q), 34); },
    yA2(t, h) { const a = seg(t, 0, .13), b = seg(t, .13, .4), c = seg(t, .4, .54); if (c >= 1) return false; const A = mix(-2.3, 2.35, b < .5 ? 2 * b * b : 1 - 2 * (1 - b) * (1 - b)), r = 1.05 + 1.85 * Math.pow(sin(PI * sat(b * .94 + .03)), .55), x = sin(A) * r, z = cos(A) * r, y = .86 - .2 * sin(PI * b), q = c * c * (3 - 2 * c);
      if (!b) return put(mix(h.x, x, a), mix(h.y - .3, y, a), mix(h.z, z, a), .6, .8, 0, mix(HUNG, 1, a), 20); return put(mix(x, h.x, q), mix(y, h.y - .2, q), mix(z, h.z + .25, q), .16, 1, .06, mix(THROWN, HUNG, q), 34); },
    yA3(t, h) { const b = seg(t, .03, .24), c = seg(t, .24, .41), e = seg(t, .6, .8); if (e >= 1) return false; const A = mix(-.5, -3.5, ease(b)) - 2.62 * c * c, r = mix(.8, 1.15, b) + 2.25 * c * c * c, x = mix(h.x, -.06, c);
      if (t < .41) return put(x, 1.2 + sin(A) * r * (c ? mix(1, .9, c) : 1), .05 + cos(A) * r, 1, .12, 0, mix(HUNG, THROWN * 1.12, max(b * .5, c)), 30); const q = e * e; return put(mix(-.06, h.x, q), mix(.46 + .12 * abs(sin((t - .41) * 22)) * (1 - seg(t, .41, .58)), h.y - .2, q), mix(3.4, h.z + .3, q), 1, .12, 0, mix(THROWN * 1.12, HUNG, q), 40, e < .3 ? 1 : 0); },
    yJa(t, h) { const b = seg(t, .03, .34), c = seg(t, .34, .5); if (c >= 1) return false; const A = 2.3 - (PI * 2 + 1.1) * b, r = .9 + .95 * sin(PI * sat(b * 1.05)), q = c * c; return put(mix(-.3, h.x, q), mix(.78 + sin(A) * r, h.y - .2, q), mix(cos(A) * r, h.z, q), 1, .15, 0, mix(THROWN, HUNG, q), 32); },
    yRa(t, h) { const b = seg(t, .0, .12), c = seg(t, .45, .53), e = seg(t, .58, .76); if (e >= 1) return false; const q = e * e; return put(mix(mix(h.x, -.1, b), h.x, q), mix(mix(h.y - .3, .44, b) + .75 * sin(PI * .5 * c), h.y - .2, q), mix(mix(h.z, O.far, b) + .1 * sin(t * 30) + .5 * c, h.z + .3, q), 1, .1 + .2 * c, 0, mix(THROWN, HUNG, q), 30, t < .5 ? 1 : 0); },
    yOrb(t, h) { const a = seg(t, 0, .2), b = seg(t, .2, .46); return b < 1 && put(mix(h.x, -.2, a), h.y + mix(-.4, 1.2, b < .5 ? 1 - Math.pow(1 - b * 2, 2) : 1 - Math.pow(b * 2 - 1, 2)) * (b ? 1 : a), h.z + .2, 1, .2, 0, 1, 30); },
  };
  // 決めポーズ（js/flair.js の yoyo）：体の横で たてに1周 → 高く投げ上げて、手で受け止める
  const WIN = (t, h) => { const b = seg(t, .16, .64), c = seg(t, .66, 1.0); if (!b || c >= 1) return false; if (!c) { const A = -PI / 2 + PI * 2 * ease(b); return put(-.8, 1.3 + sin(A) * 1.0, .1 + cos(A) * 1.05, 1, 0, 0, 1, 30); } const k = 1 - (c * 2 - 1) * (c * 2 - 1); return put(mix(-.8, h.x, c), mix(.3, h.y - .3, c) + 1.75 * k, mix(.1, h.z, c), 1, .25 * k, 0, 1, 34); };
  // ため：頭の上で、だんだん速く大きく回す（Y.b が回った角度）
  const whirl = (Y, k, r, y, sc) => put(sin(Y.b) * r, y + .06 * sin(Y.b * 2), cos(Y.b) * r, .2 * sin(Y.b), 1, .2 * cos(Y.b), sc, 26 + 14 * k);
  // メガスピナー：発動から u 秒の角度と、糸の長さ
  const A0 = -PI * .62; function megaA(S, u) { return A0 + (PI * 2 * S.rev - A0) * sat(u / S.spin); }   // 右うしろから回し始めて、正面で終わる
  const megaR = (S, u) => mix(mix(1.3, S.R1, 1 - Math.pow(1 - seg(u, 0, .14), 2)), S.R2, ease(seg(u, S.spin * .44, S.spin * .6))) * (1 - .78 * seg(u, S.spin, S.spin + .3)), megaS = (S, t) => { const k = t / S.ch * 3, n = min(2, k | 0), e = TF.pop(sat((k - n) * 3.2)), L = [.9, 1.4, 1.95, 2.6]; return t >= S.ch ? 2.9 : mix(L[n], L[n + 1], n || k > 0 ? e : 0); };

  // 毎コマ（anim のあと）：円盤の場所を決めて、柄（p.grip）と糸の形を合わせる。どの端末でも同じ
  const _h = V3(0, 0, 0), _w = V3(0, 0, 0), _t = V3(0, 0, 0), _s = V3(0, 0, 0), _ax = V3(0, 0, 0), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), X1 = V3(1, 0, 0), ONE = V3(1, 1, 1), PTS = Array.from({ length: 15 }, () => [0, 0, 0]);
  function place(f, dt) {
    const p = f.p, w = p.wpn; if (!w || !w.userData.yoyo) { f.yh = null; return; } if (!p.two || !w.parent) return;
    const Y = f.yo || (f.yo = { w: V3(0, -99, 0), v: V3(0, 0, 0), off: V3(0, 0, 0), ax: V3(1, 0, 0), a: 0, b: 0, sc: HUNG, key: '', at: null }), R = p.root, s = f.state; R.updateMatrixWorld(); p.hand.getWorldPosition(_h);
    const hl = _t.copy(_h); R.worldToLocal(hl); const H = { x: hl.x, y: hl.y, z: hl.z }; if (f.yh) hookTick(f, dt);
    let on = false, key = '', world = null; O.sag = 0; O.g = 0; O.k = 14;
    if (f.yh) { world = _w.copy(f.yh.w); on = put(0, 0, 0, .7, .7, 0, 1.15, 44); key = 'hk'; O.k = 40; }
    else if (s === 'attack') { const M = f.mvD(), F = PATH[M.anim]; key = f.mv + f.atkId; if (M.anim === 'yCs') { if (Y.key !== key) { Y.at = null; if (!f.owned && Y.nat && Y.nt > 0) Y.at = Y.nat; else spot(f); Y.nat = null; } Y.nt = (Y.nt || 0) - dt; const b = seg(f.st, 0, .16), c = seg(f.st, 1.16, 1.36); if (c < 1) { const q = c * c, k = 1 - (1 - b) * (1 - b), K = f.mvLv === 2 ? 1.75 : 1.35; on = put(0, 0, 0, 1, .1, 0, mix(K, HUNG, q), 52); world = _w.set(mix(mix(f.pos.x, Y.at.x, k), _h.x, q), mix(Y.at.y + .44 * K * .98 + (1 - k) * 1.3 + (b >= 1 ? abs(sin(f.st * 27)) * .05 : 0), _h.y - .2, q), mix(mix(f.pos.z, Y.at.z, k), _h.z, q)); O.sag = .12 * (1 - c); } } else if (F) { if (Y.key !== key) Y.far = reach(f, M.anim === 'yRa' ? 2.45 : 3.55); else if (M.anim === 'yRa') Y.far += (reach(f, 2.45) - Y.far) * min(1, dt * 16); O.far = Y.far; on = F(f.st, H); } }
    else if (s === 'charge') { const k = min(1, f.st / .9); Y.b += dt * mix(7, 17, k); on = whirl(Y, k, .6 + .58 * k, 1.5 + .12 * k, mix(.85, f.chargeFull ? 1.35 : 1.12, k)); key = 'ch'; }
    else if (s === 'skill' && f.SK.kind === 'orbit') { on = PATH.yOrb(f.st, H); key = 'sk'; }
    else if (s === 'special') { const S = f.SP, u = f.st - S.ch; if (u < 0) { const k = f.st / S.ch; Y.b += dt * mix(8, 15, k); on = whirl(Y, k, .75 + .85 * k, 1.7 + .6 * k, megaS(S, f.st)); key = 'ch'; } else if (u < S.spin + .3) { const A = megaA(S, u), r = megaR(S, u), e = seg(u, S.spin, S.spin + .3); key = 'mega'; on = put(sin(A) * r, mix(mix(2.3, 1.0, seg(u, 0, .16)), 1.1, e), cos(A) * r, .12 * sin(A), 1, .12 * cos(A), mix(megaS(S, f.st), HUNG, e), 30); } }
    else if (f.wpT >= 0 && f.wpW) { on = WIN(f.wpT, H); key = 'win'; }
    if (on) { if (!world) { world = _w.set(O.x, O.y, O.z); R.localToWorld(world); if (O.g) world.y = clamp(groundAt(world.x, world.z, f.pos.y + .9), f.pos.y - 1.6, f.pos.y + .9) + O.y; else world.y = max(world.y, groundAt(world.x, world.z, f.pos.y + .3) + .42 * O.sc); } if (Y.key !== key) Y.off.copy(Y.w).sub(world); if (Y.w.y < -50 || Y.off.lengthSq() > 90) Y.off.set(0, 0, 0); world.add(Y.off); Y.off.multiplyScalar(Math.exp(-dt * O.k)); }
    // ぶら下がり：手の下に糸でつるす。その場で立っている時は「上げ下げ」する。走ると うしろへ なびく
    else {
      const sp = hypot(f.vel.x, f.vel.z), calm = f.alive && (s === 'idle' || s === 'guard') && sp < .5 && f.ground; Y.b += dt * 5.2; const len = calm ? .49 + .16 * sin(Y.b) : .42; world = _w.copy(Y.w); const tx = _h.x, ty = _h.y - len, tz = _h.z;
      if (Y.w.y < -50 || hypot(Y.w.x - tx, Y.w.y - ty, Y.w.z - tz) > 9) { world.set(tx, ty, tz); Y.v.set(0, 0, 0); } else for (let i = 0, n = max(1, Math.ceil(dt / .009)), h = dt / n; i < n; i++) { const K = 190, D = 24; Y.v.x += ((tx - world.x) * K - Y.v.x * D) * h; Y.v.y += ((ty - world.y) * K - Y.v.y * D) * h; Y.v.z += ((tz - world.z) * K - Y.v.z * D) * h; world.addScaledVector(Y.v, h); }
      if (f.wpT >= 0 && f.wpW) put(0, 0, 0, .45, 0, .9, HUNG * 1.15, 2.2); else put(0, 0, 0, 1, 0, 0, HUNG, calm ? 9 + 8 * cos(Y.b) : 5 + sp);   // 決めポーズでは面を前へ key = ''; const gy = groundAt(world.x, world.z, world.y + .6) + .44 * Y.sc; if (world.y < gy) { world.y = gy; Y.v.y = max(0, Y.v.y); }
    }
    if (on) Y.v.copy(world).sub(Y.w).divideScalar(max(dt, 1e-3)).clampLength(0, 30);
    const mv = _s.copy(world).sub(Y.w), spd = dt > 1e-4 ? mv.length() / dt : 0, vx = mv.x / max(dt, 1e-4), vy = mv.y / max(dt, 1e-4), vz = mv.z / max(dt, 1e-4); Y.w.copy(world); Y.key = key;
    // 面の向き：糸は いつも円盤の面の中にあるように直す
    _ax.set(O.ax, O.ay, O.az).applyQuaternion(R.getWorldQuaternion(_q)); const d = _t.copy(Y.w).sub(_h), L = d.length(); if (L > .3) { d.divideScalar(L); _ax.addScaledVector(d, -_ax.dot(d)); if (_ax.lengthSq() < .02) _ax.set(cos(f.yaw), 0, -sin(f.yaw)); } _ax.normalize(); Y.ax.lerp(_ax, 1 - Math.exp(-dt * 20)); if (Y.ax.lengthSq() < .01) Y.ax.copy(_ax); Y.ax.normalize();
    Y.sc += (O.sc - Y.sc) * (1 - Math.exp(-dt * 18)); Y.a = (Y.a + O.w * dt) % (PI * 2); _q.setFromUnitVectors(X1, Y.ax).multiply(_q2.setFromAxisAngle(X1, Y.a));
    const G = p.grip, GP = G.parent; GP.getWorldQuaternion(_q2); G.position.copy(Y.w).applyMatrix4(_m.copy(GP.matrixWorld).invert()); G.quaternion.copy(_q2.invert()).multiply(_q); w.scale.setScalar(Y.sc); G.updateMatrixWorld(true);
    // 糸：手から円盤の軸まで。動いている間は うしろへ ふくらむ
    const Q = w.userData.cord, e = .11 * Y.sc, kx = L > .3 ? d.x : 0, ky = L > .3 ? d.y : -1, kz = L > .3 ? d.z : 0, bd = on && !f.yh ? min(.17, spd * .005) * L / max(spd, 1e-3) : 0, pv = vx * kx + vy * ky + vz * kz, bx = -(vx - kx * pv) * bd, by = -(vy - ky * pv) * bd - O.sag * L, bz = -(vz - kz * pv) * bd, x0 = _h.x - f.pos.x, y0 = _h.y - f.pos.y, z0 = _h.z - f.pos.z, x1 = Y.w.x - f.pos.x - kx * e, y1 = Y.w.y - f.pos.y - ky * e, z1 = Y.w.z - f.pos.z - kz * e;
    for (let i = 0; i < 15; i++) { const u = i / 14, b = 4 * u * (1 - u) * .5, A = PTS[i]; A[0] = mix(x0, x1, u) + bx * b; A[1] = mix(y0, y1, u) + by * b; A[2] = mix(z0, z1, u) + bz * b; }
    _t.set(0, 1, 0).applyQuaternion(p.hand.getWorldQuaternion(_q)); Q.set(PTS, [[x0, y0, z0], [_t.x, _t.y, _t.z]], .019); Q.g.matrixAutoUpdate = false; Q.g.matrix.copy(w.matrixWorld).invert().multiply(_m.makeTranslation(f.pos.x, f.pos.y, f.pos.z)); Q.g.matrixWorldNeedsUpdate = true;
    look(f, Y, spd, s, vx, vy, vz);
  }
  // 見た目：速く動く円盤の帯・床をけずる火花
  function look(f, Y, spd, s, vx, vy, vz) {
    if (f.hidden) return; const big = s === 'special';
    if (spd > 7 && (s === 'attack' || big)) { _t.crossVectors(Y.ax, _s.set(vx, vy, vz)); const l = _t.length(); if (l > .01) { _t.multiplyScalar(.43 * Y.sc / l); const a = Y.w.clone().add(_t), b = Y.w.clone().sub(_t); if (hypot(a.x - f.pos.x, a.z - f.pos.z) > hypot(b.x - f.pos.x, b.z - f.pos.z)) TF.ribAdd('yo' + f.slot, el(f), b, a, big ? .24 : .12); else TF.ribAdd('yo' + f.slot, el(f), a, b, big ? .24 : .12); } }
    const M = s === 'attack' ? f.mvD().anim : '', gr = M === 'yCs' ? f.st > .17 && f.st < 1.15 : M === 'yRa' ? f.st > .1 && f.st < .46 : M === 'yA3' ? f.st > .42 && f.st < .6 : false;
    if (gr && Math.random() < .75) { const q = Y.w.clone(); q.y -= .4 * Y.sc; const a = M === 'yCs' ? rnd(0, 6.3) : f.yaw + PI + rnd(-.5, .5); TF.PT.put(1, q, pick([0xffffff, 0xffe27a, 0xffb51e, TF.hex(el(f))[1]]), V3(sin(a) * rnd(2, 5), rnd(1.5, 4.5), cos(a) * rnd(2, 5)), rnd(.25, .45), rnd(.08, .15), 12); if (Math.random() < .3) TF.dust(q, 1, .3, 2); }
  }

  // ===== はなれた所で回しつづける（ため） =====
  const SPOT = [3.7, 5.8];
  // 置く場所：前（ためきりは遠く）。せまい角度の中に相手がいれば、その足もと。壁があれば手前
  function spot(f) {
    const Y = f.yo, D = SPOT[f.mvLv === 2 ? 1 : 0], w = f.fwd(); let d = D, a = f.yaw, bc = .86; if (f.owned) for (const o of hitList()) { if (o === f || !o.alive || ally(o, f) || GIM.unseen && GIM.unseen(o)) continue; const x = o.pos.x - f.pos.x, z = o.pos.z - f.pos.z, l = hypot(x, z), c = (x * w.x + z * w.z) / (l || 1); if (l < D + 1 && c > bc) { bc = c; d = clamp(l, 1.5, D); a = Math.atan2(x, z); } }
    let k = .6; for (; k < d; k += .25) if (insideSolid(_t.set(f.pos.x + sin(a) * (k + .4), f.pos.y + .75, f.pos.z + cos(a) * (k + .4)))) break; k = min(k, d); const x = f.pos.x + sin(a) * k, z = f.pos.z + cos(a) * k; Y.at = V3(x, clamp(groundAt(x, z, f.pos.y + .9), f.pos.y - 3, f.pos.y + .9), z); if (f.owned) netEvent({ k: 'yo', f: f.id, c: [r2(x), r2(Y.at.y), r2(z)] });
  }
  // 円盤のある所に当たる（yo 1 回っている間・2 とどめ）
  function hit(f, M, h) {
    const Y = f.yo; if (!Y || !Y.at) return; const p = Y.at, full = f.mvLv === 2, R = h.r * (full ? 1.3 : 1), dmg = h.dmg * (full ? M.full : 1) * (f.el === 'none' ? 1.1 : 1); let n = 0; hitFx(f, h);
    for (const o of hitList()) { if (o === f || !o.alive || ally(o, f)) continue; const x = o.pos.x - p.x, z = o.pos.z - p.z, l = hypot(x, z); if (l > R + .3 + xr(o) || o.pos.y > p.y + 1.3 || topOf(o) < p.y - .3) continue;
      const kv = h.yo === 2 ? (l > .05 ? V3(x, 0, z) : f.fwd()).setLength(h.kb * (full ? 1.25 : 1)) : V3(-x, 0, -z).multiplyScalar(1.6); if (applyHit(o, dmg, f, kv, null, h.cw || 1, false, null)) n++; }
    if (n) f.addG(GAUGE.hit * n * (h.yo === 2 ? 1 : .35));
  }
  function hitFx(f, h) { const Y = f.yo; if (!Y || !Y.at) return; const p = Y.at, k = f.mvLv === 2 ? 1.3 : 1; sfx(h.yo === 2 ? 'yoEnd' : 'yoSpin', { pos: p }); if (f.hidden) return; if (h.yo === 2) { TF.shock(p, 1.9 * k, el(f), { h: .7 }); TF.burst(p.clone().setY(p.y + .5), .9 * k, el(f), 12, { v: 8 }); TF.dust(p, 10, .6, 3.4); } else TF.shock(p, 1.15 * k, el(f), { h: .25, life: .26 }); }

  // ===== ひっかける（武器ボタン） =====
  // 糸を len まで まっすぐ飛ばす。相手に当たれば引きよせる（ガードされたら何も起きない）。壁・積み木に当たれば、自分がそこへ飛んでいく（上に乗れる高さなら、はね上がって乗る）
  const HK = { len: 7.8, spd: 31, r: .6, dmg: 5, stg: .5, near: 1.45, cw: .6, back: 34, zip: 19, up: 2.9 };
  function hook(f) {
    const w = f.fwd(), o = V3(f.pos.x, f.pos.y + .9, f.pos.z).addScaledVector(w, .5); let d = w.clone(), bc = .9; if (f.owned) for (const q of hitList()) { if (q === f || !q.alive || ally(q, f) || GIM.unseen && GIM.unseen(q)) continue; const v = V3(q.pos.x, midOf(q, .8), q.pos.z).sub(o), l = v.length(), c = v.dot(w) / (l || 1); if (l < HK.len + .8 && c > bc) { bc = c; d = v.divideScalar(l); } }
    f.yh = { ph: 'out', w: o, d, t: 0, L: 0 }; sfx('yoHook', f); if (!f.hidden) TF.burst(o.clone().addScaledVector(d, .5), .5, el(f), 6, { dir: d, k: .8 }); if (f.owned) netEvent({ k: 'yo', f: f.id, d: [r2(d.x), r2(d.y), r2(d.z)] });
  }
  function hookTick(f, dt) {
    const H = f.yh; H.t += dt; if (!f.alive || f.state !== 'attack' || f.mv !== 'hk') { f.yh = null; return; }
    if (H.ph === 'out') {
      f.st = min(f.st, .42); const n = max(1, Math.ceil(HK.spd * dt / .22)), h = HK.spd * dt / n, A = fence();
      for (let i = 0; i < n; i++) {
        H.w.addScaledVector(H.d, h); H.L += h; if (!f.owned && !f.hidden && H.L > HK.len + 1) { H.ph = 'back'; break; }
        if (f.owned) { for (const o of hitList()) { if (o === f || !o.alive || ally(o, f) || hypot(o.pos.x - H.w.x, o.pos.z - H.w.z) > HK.r + xr(o) || H.w.y < o.pos.y - .35 || H.w.y > topOf(o) + .35) continue; got(f, o); return; }
          if (insideSolid(H.w) || A && max(abs(H.w.x), abs(H.w.z)) > A) { H.w.addScaledVector(H.d, -h); wall(f); return; } if (H.w.y < groundAt(H.w.x, H.w.z, H.w.y - .05) + .1 || H.L > HK.len) { H.ph = 'back'; netEvent({ k: 'yo', f: f.id, b: 1 }); return; } }
      }
    } else if (H.ph === 'stick') { const o = H.o; if (!o || !o.alive || H.t > .3) { H.ph = 'back'; return; } f.st = max(f.st, .44); const x = f.pos.x - o.pos.x, z = f.pos.z - o.pos.z, l = hypot(x, z) || 1; H.w.set(o.pos.x + x / l * (.4 + xr(o)), midOf(o, .8), o.pos.z + z / l * (.4 + xr(o))); }
    else if (H.ph === 'zip' || H.ph === 'hop') { f.st = min(f.st, H.ph === 'zip' ? .44 : .5); if (H.ph === 'hop') { const k = min(1, dt * 14), w = f.fwd(); H.w.y += (f.pos.y + .95 - H.w.y) * k; H.w.x += (f.pos.x + w.x * .3 - w.z * .6 - H.w.x) * k; H.w.z += (f.pos.z + w.z * .3 + w.x * .6 - H.w.z) * k; } if (!f.owned && H.t > .9) H.ph = 'back'; }
    else { _s.copy(_h).sub(H.w); const l = _s.length(); if (l < .7 || H.t > 2) { f.yh = null; sfx('yoBack', f, .6); return; } H.w.addScaledVector(_s, min(1, HK.back * dt / l)); f.st = max(f.st, .46); }
  }
  // 相手に引っかかった
  function got(f, o) {
    const H = f.yh, x = f.pos.x - o.pos.x, z = f.pos.z - o.pos.z, L = hypot(x, z), e = rollElem(f.el, 'roll'), kv = L > .01 ? V3(x, 0, z).setLength(max(0, L - xr(o) - HK.near) * 7) : V3(0, 0, 0), ok = applyHit(o, HK.dmg * (f.el === 'none' ? 1.1 : 1), f, kv, e, HK.cw, false, { stg: HK.stg, pull: 1 });
    if (ok) f.addG(GAUGE.hit); catchIt(f, ok ? o : null); netEvent({ k: 'yo', f: f.id, o: ok && o.id !== undefined ? o.id : '', w: [r2(H.w.x), r2(H.w.y), r2(H.w.z)] });
  }
  function catchIt(f, o) { const H = f.yh; if (!H) return; H.t = 0; H.ph = o ? 'stick' : 'back'; H.o = o; sfx('yoCatch', { pos: H.w }); if (!f.hidden) { TF.burst(H.w.clone(), .8, o ? 'gold' : el(f), 10, { v: 7 }); fxBill(IMP.ring, H.w, 0xffe27a, .2, 1.2, true); } if (f.isPlayer) shake(.1); }
  // 壁に引っかかった：自分が飛んでいく
  function wall(f) { const H = f.yh; if (f.owned) { const q = H.w.clone().addScaledVector(V3(H.d.x, 0, H.d.z).normalize(), .9), A = fence(), up = A ? HK.up : 1.9, top = groundAt(q.x, q.z, f.pos.y + up);   // 1人用（A が 0）では、ふつうに登れる高さまで（道を飛ばせないように）
     H.w.addScaledVector(H.d, -.3); H.top = !(A && max(abs(q.x), abs(q.z)) > A - .2) && top > f.pos.y + .5 && top < f.pos.y + up && !insideSolid(V3(q.x, top + .3, q.z)) ? top : null; netEvent({ k: 'yo', f: f.id, z: 1, w: [r2(H.w.x), r2(H.w.y), r2(H.w.z)] }); } H.t = 0; H.ph = 'zip'; sfx('yoCatch', { pos: H.w }); if (!f.hidden) { TF.burst(H.w.clone(), .7, el(f), 9, { v: 6 }); TF.dust(f.pos, 6, .4, 2.6); } }
  // 飛んでいく間（Fighter の update の攻撃の中。持ち主の端末だけ）
  function zip(f, dt) {
    const H = f.yh; if (!H || H.ph !== 'zip' && H.ph !== 'hop') return false; const g = 26; f.ground = false;
    if (H.ph === 'zip') { const x = H.w.x - f.pos.x, y = H.w.y - f.pos.y - .7, z = H.w.z - f.pos.z, l = hypot(x, y, z), hl = hypot(x, z); H.nx = hl > .1 ? x / hl : H.nx || sin(f.yaw); H.nz = hl > .1 ? z / hl : H.nz || cos(f.yaw); const was = H.lp; H.lp = f.pos.clone();
      if (hl < 1.05 || H.t > .75 || was && H.t > .1 && was.distanceTo(f.pos) < 2 * dt) { H.ph = 'hop'; H.t = 0; f.vy = H.top !== null && H.top !== undefined ? Math.sqrt(2 * g * max(.2, H.top - f.pos.y + .55)) : 5.5; sfx('jump', f, .8); if (!f.hidden) TF.dust(f.pos, 5, .3, 2); } else { const v = min(HK.zip, 9 + H.t * 90); f.vel.set(x / l * v, 0, z / l * v); f.vy = y / l * v; } return true; }
    const go = H.top !== null && H.top !== undefined; f.vel.set(H.nx * (go ? 5.2 : -2), 0, H.nz * (go ? 5.2 : -2)); if (H.t > .12 && f.vy <= 0 && (f.pos.y <= groundAt(f.pos.x, f.pos.z, f.pos.y + .2) + .05) || H.t > .6) { f.yh = null; f.st = max(f.st, .7); } return true;
  }

  // ===== ぐるぐるヨーヨー（スキル） =====
  // 小さいヨーヨー3つが、しばらく体のまわりを回る。さわった相手をはじいて1つ割れる。弾も1発につき1つで受け止める
  const ORBIT = { R: 1.45, w: 4.6, y: .78, s: .56, hit: .46, cut: .62 };
  function orbit(f) {
    const K = f.SK; for (const q of projs) if (q.orbit && q.owner === f) q.t = 99; const g = new THREE.Group(), L = []; for (let i = 0; i < 3; i++) { const m = buildWeapon(f.weapon); if (m.userData.cord) m.userData.cord.g.visible = false; m.scale.setScalar(.01); m.rotation.order = 'YXZ'; g.add(m); L.push({ m, on: true, a: i / 3 * PI * 2 }); } scene.add(g);
    projs.push({ g, vel: V3(0, 0, 0), owner: f, owned: f.owned, own: orbitTick, orbit: true, t: 0, L, el: f.el, K, pk: powTag(f), cd: new Map(), shared: true }); sfx('swYoR', f); if (!f.hidden) { TF.shock(f.pos, 1.8, el(f), { h: .5 }); TF.burst(f.pos.clone().setY(f.pos.y + 1), .8, el(f), 10, { v: 7 }); }
  }
  function orbBreak(pr, i, say) { const q = pr.L[i]; if (!q || !q.on) return; q.on = false; q.m.visible = false; const p = q.m.position.clone(), f = pr.owner; sfx('yoCatch', { pos: p }); if (!f.hidden) { TF.burst(p, .8, el(f), 9, { v: 7 }); TF.shards(p, 9, [0xf5c330, 0x2c4f90, 0xe9eef6, 0xe23a35], { v: 6, up: 4, s: .13, grav: 15 }); } if (say && pr.owned) netEvent({ k: 'yo', f: f.id, i }); }
  function orbitTick(pr, dt) {
    const f = pr.owner, K = pr.K; pr.t += dt; const end = pr.t > K.sec || !f.alive, u = TF.pop(sat(pr.t / .25)); let live = 0; pr.g.visible = !f.hidden;
    pr.L.forEach((q, i) => {
      if (!q.on) return; if (end) { orbBreak(pr, i); return; } live++; const a = q.a + pr.t * ORBIT.w, m = q.m, r = ORBIT.R * u; m.position.set(f.pos.x + sin(a) * r, f.pos.y + ORBIT.y + .1 * sin(pr.t * 4 + i * 2), f.pos.z + cos(a) * r); m.scale.setScalar(ORBIT.s * u * (pr.t > K.sec - 1 && (pr.t * 10 | 0) % 2 ? .86 : 1)); m.rotation.set(pr.t * 18, a, .5);
      if (!f.hidden) { const c = m.position, o = V3(0, .2, 0); TF.ribAdd('yr' + f.slot + i, el(f), c.clone().sub(o), c.clone().add(o), .16); } if (!pr.owned || pr.t < .2) return;
      for (const o of hitList()) { if (o === f || !o.alive || ally(o, f) || o.iT > 0 || (pr.cd.get(o) || -9) > pr.t - .5) continue; if (hypot(o.pos.x - m.position.x, o.pos.z - m.position.z) > ORBIT.hit + .3 + xr(o) || o.pos.y > m.position.y + .5 || topOf(o) < m.position.y - .5) continue; pr.cd.set(o, pr.t); const kv = V3(o.pos.x - f.pos.x, 0, o.pos.z - f.pos.z); if (kv.lengthSq() < .01) kv.copy(f.fwd()); const e = rollElem(pr.el, 'roll'); if (applyHit(o, K.dmg * (pr.el === 'none' ? 1.1 : 1), f, kv.setLength(K.kb), e, .8, false, null, pr.pk)) { f.addG(GAUGE.hit); } orbBreak(pr, i, true); return; }
    });
    // 弾を受け止める：体に近づいた敵の弾を、のこっている1つが消す
    if (pr.owned && live) for (const q of projs) { if (q.own && !q.bat || q.fist || q.dfl || q.owner === f || ally(q.owner, f)) continue; const p = q.g.position, l = hypot(p.x - f.pos.x, p.z - f.pos.z); if (l > ORBIT.R + .75 || abs(p.y - f.pos.y - .8) > 1.3) continue; let b = -1, bd = 99; pr.L.forEach((o, i) => { if (o.on) { const d = o.m.position.distanceTo(p); if (d < bd) { bd = d; b = i; } } }); if (b < 0) break; const v = q.vel.length(), a = Math.atan2(p.x - f.pos.x, p.z - f.pos.z) + rnd(-.5, .5); back(f, q.owner); q.vel.set(sin(a) * v * .4, v * .5, cos(a) * v * .4); q.dfl = true; q.owned = false; q.life = min(q.life, .35); pr.L[b].m.position.lerp(p, .6); orbBreak(pr, b, true); f.addG(GAUGE.block); }
    return !live;
  }

  // ===== 通信（'yo'）：どの端末でも同じ見た目にする。c 置いた場所・d 投げた向き・o 引っかけた相手・z 壁・b 空ぶり・i 割れたヨーヨー =====
  const v3 = a => Array.isArray(a) ? V3(+a[0] || 0, +a[1] || 0, +a[2] || 0) : null;
  function net(f, e, byId) {
    if (e.i !== undefined) { const pr = projs.find(q => q.orbit && q.owner === f); if (pr) orbBreak(pr, e.i | 0); return; }
    const Y = f.yo; if (e.c && Y) { const q = v3(e.c); if (q.distanceTo(f.pos) < 12) { Y.at = Y.nat = q; Y.nt = .8; } return; }   // 「攻撃を始めた」より先に届いたら取っておく（自分で計算しなおすと場所がずれる）
    const H = f.yh; if (!H) { if (e.d) f.yhD = v3(e.d); return; } if (e.d) { const q = v3(e.d); if (q.lengthSq() > .2) H.d = q.normalize(); return; } if (e.w) { const q = v3(e.w); if (q.distanceTo(f.pos) < 14) H.w.copy(q); }
    if (e.b) { H.ph = 'back'; H.t = 0; } else if (e.z) wall(f); else if (e.o !== undefined) catchIt(f, e.o === '' ? null : byId(e.o));
  }

  // 1つの当たりごとの見た目と音（slashFx から）
  const ahead = (f, d) => { const p = f.pos.clone().addScaledVector(f.fwd(), d); p.y = clamp(groundAt(p.x, p.z, f.pos.y + .9), f.pos.y - 1.6, f.pos.y + .9); return p; };
  const fx = {
    yA1: (f, r) => { if (f.hidden || f.st > .3) return; const p = f.pos.clone().addScaledVector(f.fwd(), r - .1); p.y += .9; TF.burst(p, .5, el(f), 7, { v: 5, dir: f.fwd(), k: .7 }); fxBill(IMP.ring, p, TF.hex(el(f))[2], .16, .8, true); },
    yA2: () => {}, yJa: () => {}, yRa: f => { if (f.st < .2) sfx('dash', f, .8); sfx('yoSpin', f, .6); },
    yA3: f => { const p = ahead(f, 3.4); sfx('slam', { pos: p }); if (f.hidden) return; TF.shock(p, 2.2, el(f), { h: .7 }); TF.crackRound(p, 1.25, el(f), .9); TF.dust(p, 12, .5, 3.4); TF.debris(p, 6, 5); TF.burst(p.clone().setY(p.y + .4), .8, el(f), 10, { v: 7, up: 3 }); if (f.isPlayer) shake(.2); },
  };
  return { reach, two, anims, pose, place, fx, hit, hitFx, hook, zip, net, shoot: { orbit }, HK, ORBIT, megaA, megaR, PATH, SPOT };
};

// ---------- 必殺技「メガスピナー」（js/specials.js の KIND に合流する） ----------
// 巨大になったヨーヨーを、糸でぶん回す。輪の形の印：まわり一周に当たるが、すぐそば（内がわ）は安全
window.YoyoSpecial = function (K) {
  const { ARMS, TF, hitList, groundAt, xr, topOf, sfx, shake, V3, hit, near, sat, at } = K, PI = Math.PI;
  return { mega: {
    mark: S => [1, S.w],
    fire(T) { sfx('yoBig', T.f); sfx('swYoR', T.f); TF.shock(T.p, 3, T.el, { h: .8 }); TF.dust(T.p, 14, .7, 4); if (near(T.p, 14)) shake(.3); T.a0 = ARMS().YO.megaA(T.S, 0); T.nx = 0; },
    up(T, dt) {
      const S = T.S, Y = ARMS().YO, u = T.t; if (u > S.spin + .05) return; const a = Y.megaA(S, u), r = Y.megaR(S, u), b0 = T.a0; T.a0 = a; const c = V3(T.p.x + Math.sin(T.yaw + a) * r, T.p.y, T.p.z + Math.cos(T.yaw + a) * r); c.y = groundAt(c.x, c.z, T.p.y + 1.2);
      if (a > T.nx * PI * 2) { T.nx += .5; sfx('swYoR', { pos: c }); } if (Math.random() < .9) TF.dust(c, 1, .9, 3); if (Math.random() < .5) TF.PT.put(1, V3(c.x, c.y + .5, c.z), TF.hex(T.el)[1 + (Math.random() * 2 | 0)], V3(Math.cos(T.yaw + a) * 7, 3, -Math.sin(T.yaw + a) * 7), .45, .2, 9);
      if (!T.owned || u < .1) return;
      for (const o of hitList()) { const x = o.pos.x - T.p.x, z = o.pos.z - T.p.z, l = Math.hypot(x, z), e = .35 + xr(o); if (l < r - S.band - e || l > r + S.band + e || (u > S.spin * .52 && l < S.R1 + S.band - .3) || o.pos.y > T.p.y + 1.25 || topOf(o) < T.p.y - 1.4) continue;   // 低い所を回るので、ジャンプで跳びこせる（2周目は近くには当てない＝1回 跳びこせばよい）
        let d = Math.atan2(x, z) - T.yaw - b0; d -= Math.floor((d + .45) / (PI * 2)) * PI * 2; if (d > a - b0 + .32) continue;   // この1コマで円盤が通った角度（前後に円盤の大きさの分）
        const q = V3(x / l * .8 + z / l, 0, z / l * .8 - x / l).setLength(S.kb); hit(T, o, S.dmg, q, { once: 1, x: { gbk: 2.2 } }); }
    },
    look(A, f) { const Y = f.yo; if (Y && f.p.wpn) { A.tip.copy(Y.w); A.r = .55 * Y.sc; } else A.tip.copy(f.pos).setY(f.pos.y + 2); },
    yoyo: T0 => ({ base: ARMS().two.yoyo.idle, fr: [[.3, { spin: 0, rhx: -.26, rhy: 1.5, rhz: .26, lhx: .74, lhy: .78, lhz: .1, dsq: -.12, lean: -.02, fz0: -.08, fz1: .1, fx: .06 }], [1.4, { dsq: -.04, cx: -.08, rhy: 1.54 }], [T0 - .5, { dsq: -.14, cx: -.12, fx: .1, lhx: .7, lhy: .9 }],
      [T0 - .04, { dsq: -.2, rhx: -.5, rhy: 1.4, rhz: -.1 }], [T0 + .08, { rhx: -.12, rhy: .86, rhz: 1.0, lhx: .16, lhy: .8, lhz: .98, lean: -.3, cx: -.14, hx: .05, dsq: -.16, fz0: .2, fz1: .2, fx: .12 }], [T0 + 1.7, { lean: -.34 }], [T0 + 1.96, { rhx: -.66, rhy: 1.3, rhz: .3, lhx: .6, lhy: .7, lhz: .3, lean: -.06, cx: -.1, dsq: .05, fz0: 0, fz1: .06, fx: .04 }]] }),
  } };
};
