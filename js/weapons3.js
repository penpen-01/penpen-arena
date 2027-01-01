// ペンペン ジオラマバトルアリーナ：新しい武器4種の形（2026-12-31〜。槍・ハンマー・魔法の杖・パチンコ）。道具は js/weapons2.js の物（部品の袋 Bag・段 rings/slab・ろくろ turn・石 jewel・葉 leaf・曲がった棒 sweep など）
// 座標は weapons2.js と同じ：z が武器の先（手で持つ所が 0 付近）・y が横から見た幅・x が面の向き。パチンコだけは y が上・z が撃つ向き・x が横
// 決まり（質・重さ・ちらつき・ペンペンマークの選び方）は docs/weapons.md
window.WeaponKit3 = function (W2) {
  const { T, Bag, Tris, Q, T3, tone, tn, shade, nrm, sub, crs, ins, insT, ccw, rings, scale, TUL, TUM, TUS, mark, tulip, jewel, turn, slab, panel, fill, pipe, sweep, leaf, vein, smo, sym2, wrapA, wrapX, gemDrop, markGem, ngonP, bbox, sideM, place, around, rivet, mix, clamp, C } = W2;
  const { sin, cos, PI, abs, hypot, max, min } = Math;
  const UW = { U: [0, 0, 1], W: [0, 1, 0] };

  // ----- 4本で使う道具 -----
  // 王冠のツメ：z 軸のまわりに n 本。根元 (z0, 半径 r0) から先 (z1, 半径 r1) へ。まん中で折れて、左の面は明るく・右の面は暗い。谷 v は根元からの割合。裏も作る
  //   m 置き方（なければ武器の座標のまま）・th 厚み
  function tines(B, mt, z0, r0, z1, r1, n, o = {}) {
    const X = Tris(), m = o.m || ((x, y, z) => [x, y, z]), th = o.th || .012, a0 = o.a0 || 0, v = o.v === undefined ? .2 : o.v, zv = mix(z0, z1, v), rv = mix(r0, r1, v), up = z1 > z0 ? 1 : -1, P = (a, r, z) => m(cos(a) * r, sin(a) * r, z);
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * PI * 2, h = PI / n, tip = P(a, r1, z1), ti = P(a, r1 - th * .4, z1), out = [cos(a), sin(a), .15 * up], O = m(...out).map((q, e) => q - m(0, 0, 0)[e]);
      for (const s of [1, -1]) {
        const t = (s > 0 ? .5 : -.38) + .22 * sin(a + .6), b = P(a + s * h, r0, z0), c = P(a, r0 * 1.02, z0), e = P(a + s * h, rv, zv), f = P(a, mix(r0, r1, .45) + th * .75, mix(z0, z1, .45)), bi = P(a + s * h, r0 - th, z0), ei = P(a + s * h, rv - th, zv), ci = P(a, r0 - th, z0);
        Q(X, b, c, f, e, tone(mt, t * .8), O); T3(X, e, f, tip, tone(mt, t), O);
        const I = O.map(q => -q); Q(X, bi, ci, ti, ei, tone(mt, -.75), I);
        const S = P(a + s * h, 1, 0).map((q, k) => (q - P(a, 1, 0)[k]) * .6 + (m(0, 0, up)[k] - m(0, 0, 0)[k])); Q(X, e, tip, ti, ei, tone(mt, s > 0 ? .75 : -.1), S);
      }
    }
    B.on(mt).add(X.geo());
  }
  // 両刃の刃：S = [[z, 半分の幅, 刃先の面の内側, 樋の半分の幅, 半分の厚み]…]。刃先の白い面・左右で明るさのちがう平らな面・彫った樋（あれば）
  function blade2(B, S, fl, ed, gv, o = {}) {
    const X = Tris(), Y = Tris(), H = Tris(), g = o.g || .011, tb = q => q[2] > 0 ? q[4] * .55 : q[4];
    for (let i = 1; i < S.length; i++) { const a = S[i - 1], d = S[i]; for (const x of [1, -1]) for (const y of [1, -1]) {
      Q(X, [0, y * a[1], a[0]], [0, y * d[1], d[0]], [x * tb(d), y * d[2], d[0]], [x * tb(a), y * a[2], a[0]], y > 0 ? ed.c : tone(ed, -.55), [x, y, 0]);
      Q(Y, [x * tb(a), y * a[2], a[0]], [x * tb(d), y * d[2], d[0]], [x * d[4], y * d[3], d[0]], [x * a[4], y * a[3], a[0]], y > 0 ? tone(fl, .15) : tone(fl, -.42), [x, 0, 0]);
      if (a[3] > .001 && gv) { const e = q => q[3] > .001 ? g : 0; Q(H, [x * a[4], y * a[3], a[0]], [x * d[4], y * d[3], d[0]], [x * (d[4] - e(d)), y * d[3] * .5, d[0]], [x * (a[4] - e(a)), y * a[3] * .5, a[0]], y > 0 ? tone(gv, -.75) : tone(gv, .5), [x, -y * .5, 0]); if (y > 0) Q(H, [x * (a[4] - e(a)), a[3] * .5, a[0]], [x * (d[4] - e(d)), d[3] * .5, d[0]], [x * (d[4] - e(d)), -d[3] * .5, d[0]], [x * (a[4] - e(a)), -a[3] * .5, a[0]], tone(gv, 0), [x, 0, 0]); }
    } }
    B.on(ed).add(X.geo()); B.on(fl).add(Y.geo()); if (gv) B.on(gv).add(H.geo(), undefined, undefined, false);
    // つや：平らな面をななめに横切る明るい帯
    const at = (z, k) => { let i = 1; while (i < S.length - 1 && S[i][0] < z) i++; const a = S[i - 1], d = S[i], t = clamp((z - a[0]) / (d[0] - a[0]), 0, 1), M = q => mix(a[q], d[q], t), e = M(2), f = M(3); return [mix(M(4), mix(tb(a), tb(d), t), k), mix(f, e, k)]; };
    const Z = Tris(); for (const x of [1, -1]) for (const y of [1, -1]) for (const [z0, z1] of o.sh || []) { const v = (z, k) => { const zz = z + (y > 0 ? k : 1 - k) * .03 * y, [xx, yy] = at(zz, mix(.03, .97, k)); return [x * (xx + .0016), y * yy, zz]; }; Q(Z, v(z0, 0), v(z0, 1), v(z1, 1), v(z1, 0), tone(fl, y > 0 ? .8 : .15), [x, 0, 0]); }
    if (o.sh) B.on(fl).flat(Z.geo());
  }
  // 金の輪（ふくらんだ帯）
  const ring = (B, mt, z, r, w, n = 10) => turn(B, mt, [[r * .82, z - w], [r, z - w * .62], [r * 1.09, z], [r, z + w * .62], [r * .82, z + w]], n, [-.75, -.2, .32, .68].map(t => tone(mt, t)));

  // ===== アイアンスピア（王冠の槍） =====
  // 穂先ぜんたいで、大きなペンペンマーク（3つのとがり）になる：まん中は彫りのある鋼の長い刃、左右はペンペンのツノの形の金の刃。金の王冠が刃の根元をつかみ、面には紺をはめこんだ金のマークと青い石
  // 柄：こい紺の八角の棒に、金の輪と革の巻き2つ（右手・左手）。うしろのはしは、下を向く金の王冠と青い石・鋼のとげ
  function ironSpear(R) {
    const B = Bag(), gd = R.frame, nv = R.panel, dk = R.arm, st = R.blade.flat;
    blade2(B, [[.99, .05, .028, .013, .036], [1.07, .054, .031, .014, .037], [1.115, .088, .06, .0145, .036], [1.19, .112, .082, .014, .034], [1.27, .112, .083, .0125, .032], [1.36, .097, .07, .009, .029], [1.44, .077, .05, 0, .026], [1.56, .04, .014, 0, .016], [1.66, 0, 0, 0, 0]], st, R.blade.edge, R.blade.inlay, { sh: [[1.2, 1.255], [1.275, 1.29], [1.375, 1.4]] });
    // 左右のツノ：根元の鉄の袖 → 金の輪 → 外へ出て、先へ反る金の刃
    for (const s of [1, -1]) {
      sweep(B, gd, smo([[0, s * .07, .93, .05, .034], [0, s * .135, .925, .056, .036], [0, s * .19, .965, .05, .032], [0, s * .222, 1.05, .037, .025], [0, s * .226, 1.15, .021, .015], [0, s * .205, 1.25, 0, 0]], 2), 6, { a0: 0, U: [0, 0, 1], W: [0, 1, 0], cs: [.62, .08, -.55] });
      sweep(B, dk, [[0, s * .03, .928, .052, .046], [0, s * .1, .925, .064, .044]], 8, { cs: [.5, 0, -.5] }); sweep(B, gd, [[0, s * .092, .925, .07, .049], [0, s * .112, .927, .07, .049]], 8, { cs: [.7, .2, -.5] });
      // ツノの根元の小さいヒレ（うしろへ流れる。紺に金のふち）
      const m = (a, b, d) => [d, s * a, b]; m.f = [1, 0, 0]; leaf(B, m, smo([[.05, .9, .034, .034], [.1, .855, .046, .042], [.138, .79, .033, .03], [.15, .7, 0, 0]], 2), .03, [[gd, 1, 1.01, s > 0 ? .5 : .15, s > 0 ? -.35 : -.5], [nv, .62, .88, .25, -.3]]);
    }
    // 刃の根元をつかむ金の輪と、下の鉄の台
    pipe(B, dk, 0, [[.036, .7, -.3], [.05, .76, .1], [.055, .82, .15], [.05, .85, .5]], 8, { amp: .4 });
    pipe(B, gd, 0, [[.052, .835, -.6], [.066, .845, -.2], [.07, .87, .15], [.066, .9, .4], [.05, .925, .7], [.034, .985, .9]], 8, { amp: .4 });
    // 面のマーク：紺の台に、金のマークと青い石（アイアンソードのつばと同じ組み合わせ）
    for (const x of [1, -1]) {
      mark(B, place([x * .04, 0, .962], [x, 0, 0], [0, 0, 1]), .262, nv, { P: TUS, d: .03, ...UW });
      tulip(B, place([x * .062, 0, .968], [x, 0, 0], [0, 0, 1]), TUL, .205, .008, .022, .036, gd, UW.U, UW.W); jewel(B, place([x * .092, 0, .944], [x, 0, 0], [0, 0, 1]), .031, .028, R.gem, gd, 8);
    }
    // 柄
    pipe(B, R.shaft, 0, [[.0285, -.8], [.0285, .72, .05]], 8, { amp: .55 });
    for (const z of [.68, .4, .02, -.1, -.5]) ring(B, gd, z, z === .68 ? .046 : .041, .017, 8);
    wrapA(B, R.grip, .035, .385, .031, 7, { u: .007, n: 8 }); wrapA(B, R.grip, -.485, -.115, .031, 7, { u: .007, n: 8 });
    // 柄の銀のすじ（らせん）
    { const X = Tris(), n = 8, k = 10; for (const [z0, z1] of [[.425, .655]]) for (let i = 0; i < k; i++) { const a = i / n * PI * 2 + PI / 8, b = (i + 1) / n * PI * 2 + PI / 8, r = .0302, p = (q, z) => [cos(q) * r, sin(q) * r, z], f = j => mix(z0, z1 - .034, j / k); Q(X, p(a, f(i)), p(b, f(i + 1)), p(b, f(i + 1) + .034), p(a, f(i) + .034), tone(gd, i % 3 ? .1 : .6), [cos((a + b) / 2), sin((a + b) / 2), 0]); } B.on(gd).flat(X.geo()); }
    // うしろのはし
    pipe(B, dk, 0, [[.03, -.66, -.3], [.042, -.69, .1], [.042, -.74, 0], [.03, -.77, .4]].reverse().map(q => q), 8, { amp: -.4 });
    pipe(B, gd, 0, [[.04, -.815, -.5], [.058, -.8, -.1], [.058, -.775, .2], [.042, -.765, .6]], 8, { amp: .4 }); tines(B, gd, -.8, .054, -.905, .062, 6, { v: .15 });
    gemDrop(B, R.gem, [[.03, -.8], [.043, -.85], [.036, -.895], [.012, -.93]]); turn(B, st, [[0, -1.03], [.021, -.93], [.024, -.9]], 6, [tone(st, .3), tone(st, -.3)]);
    return { parts: B.done(), tipZ: 1.6, len: 2.69, hands: [[0, 0, -.3], [0, 0, .2]], hold: 0, polearm: true };
  }

  // ===== ヘビーハンマー（王の大づち） =====
  // 頭：八角の太い筒を横にした形（y の両がわが打つ面）。まん中は金の太い帯、鋼の胴、外へひらいた金のふち、打つ面は鋼に金の大きなペンペンマーク。横（±x）は紺の盾の形の台に金のマークと青い石。上に金の王冠と青い石。下の角に鋼のとげ
  // 頭は柄と別の組（head）：ためるほど大きくする（根元の hz を動かさずに広がる）
  function heavyHammer(R) {
    const B = Bag(), H = Bag(), gd = R.frame, nv = R.panel, dk = R.plate, st = R.steel, gm = R.flat, ZH = .285, HZ = .56, F8 = cos(PI / 8);
    for (const s of [1, -1]) {
      const m = (u, v, d) => [-s * u, s * d, v + ZH], o = { m, amp: .42 };
      pipe(H, gd, 0, [[.268, 0], [.268, .062, .12], [.252, .082, .55]], 8, o); pipe(H, dk, 0, [[.252, .082], [.226, .084, -.8], [.226, .108, -.5]], 8, o);
      pipe(H, gm, 0, [[.226, .108], [.236, .118, .5], [.24, .205, .02], [.232, .214, -.5], [.228, .218, -.7], [.236, .23, .4], [.242, .262, -.05]], 8, o);
      pipe(H, gd, 0, [[.242, .262], [.262, .268, -.7], [.292, .31, .1], [.302, .345, .3], [.29, .372, .6], [.262, .376, .75], [.25, .362, -.6]], 8, o);
      // 打つ面：鋼の八角の面（面ごとに明るさを変える）と、金のペンペンマーク
      { const X = Tris(), p = (i, r, d) => m(cos(PI / 8 + i / 4 * PI) * r, sin(PI / 8 + i / 4 * PI) * r, d), ts = [.25, .55, .2, -.15, -.45, -.6, -.4, -.05]; for (let i = 0; i < 8; i++) { Q(X, p(i, .25, .362), p(i + 1, .25, .362), p(i + 1, .19, .372), p(i, .19, .372), tone(st, ts[i]), m(0, 0, 1).map((v, k) => v - m(0, 0, 0)[k])); T3(X, m(0, 0, .372), p(i, .19, .372), p(i + 1, .19, .372), tone(st, .12), m(0, 0, 1).map((v, k) => v - m(0, 0, 0)[k])); } H.on(st).add(X.geo(), undefined, undefined, false); }
      { const c = place([0, s * .368, ZH + .02], [0, s, 0], [0, 0, 1]); tulip(H, c, TUL, .33, .004, .026, .05, gd, [0, 0, 1], [1, 0, 0]); }
      // 胴の角の金の鋲
      for (const a of [1, 3, 5, 7]) { const g = a / 4 * PI, c = [cos(g), sin(g)]; rivet(H.on(gd), place([c[0] * .24 * F8, s * .166, ZH + c[1] * .24 * F8], [c[0], 0, c[1]]), .02, tone(gd, .35), 6); }
    }
    // 横の面：紺の台・金のマーク・青い石（金の帯の上にのる）
    for (const x of [1, -1]) {
      const c = d => place([x * d, 0, ZH], [x, 0, 0], [0, 0, 1]); mark(H, c(.2), .37, nv, { P: TUS, d: .066, ...UW, face: nv }); tulip(H, c(.262), TUL, .285, .004, .02, .038, gd, UW.U, UW.W); jewel(H, place([x * .294, 0, ZH - .034], [x, 0, 0], [0, 0, 1]), .044, .038, R.gem, gd, 8);
    }
    // 上：金の王冠（8本のツメ）と青い石
    pipe(H, dk, 0, [[.15, ZH + .238, -.2], [.15, ZH + .262, -.1], [.12, ZH + .272, .3]], 8, { amp: .4 });
    pipe(H, gd, 0, [[.118, ZH + .262, -.4], [.132, ZH + .272, -.1], [.132, ZH + .3, .25], [.116, ZH + .31, .7], [.1, ZH + .305, .2]], 8, { amp: .4 }); tines(H, gd, ZH + .3, .124, ZH + .42, .15, 8, { v: .12, a0: PI / 8 });
    gemDrop(H, R.gem, [[.085, ZH + .29], [.1, ZH + .33], [.07, ZH + .385], [.018, ZH + .42]], 8);
    // 下：頭を受ける金の輪と、鉄の首
    pipe(H, dk, 0, [[.045, 0, -.5], [.07, .02, -.2], [.088, .06, 0], [.1, .075, .3]], 8, { amp: .45, c0: -.6 }); pipe(H, gd, 0, [[.1, .066, -.5], [.122, .056, -.55], [.128, .03, -.1], [.112, .012, .3]].reverse(), 8, { amp: .4 });
    // 柄：こい紺の太い棒・革の巻き2つ・金の輪・王冠の柄頭
    pipe(B, R.shaft, 0, [[.036, -.42], [.036, .6, .05]], 8, { amp: .55 });
    for (const z of [.5, .3, -.03, -.36]) ring(B, gd, z, z === .5 ? .06 : .05, z === .5 ? .024 : .018, 8);
    wrapA(B, R.grip, -.012, .283, .0385, 5, { u: .008, n: 8 }); wrapA(B, R.grip, -.343, -.048, .0385, 5, { u: .008, n: 8 });
    { const X = Tris(), n = 8, k = 6; for (let i = 0; i < k; i++) { const a = i / n * PI * 2 + PI / 8, b = (i + 1) / n * PI * 2 + PI / 8, r = .0378, p = (q, z) => [cos(q) * r, sin(q) * r, z], f = j => mix(.325, .45, j / k); Q(X, p(a, f(i)), p(b, f(i + 1)), p(b, f(i + 1) + .03), p(a, f(i) + .03), tone(gd, i % 3 ? .1 : .6), [cos((a + b) / 2), sin((a + b) / 2), 0]); } B.on(gd).flat(X.geo()); }
    pipe(B, gd, 0, [[.05, -.47, -.5], [.074, -.452, -.1], [.074, -.42, .2], [.052, -.405, .6]], 8, { amp: .4 }); tines(B, gd, -.45, .068, -.56, .078, 6, { v: .15 }); gemDrop(B, R.gem, [[.042, -.45], [.056, -.5], [.046, -.555], [.014, -.6]]);
    return { parts: B.done(), head: H.done(), hz: HZ, tipZ: HZ + ZH, len: 1.6, hands: [[0, 0, .14], [0, 0, -.2]], hold: 0, polearm: true };
  }

  // ===== ブルーロッド（星をつかむ杖） =====
  // 先ぜんたいで大きなペンペンマーク：まん中は中が光る大きな青い結晶、左右はペンペンのツノの形の金の腕（結晶を抱きかかえて、先が上へ反る）。前とうしろにも小さい金のツメ
  // 結晶の下は金の王冠、その下に紺のふちどりの羽2枚と、紺をはめこんだ金のマーク。柄はこい紺に、金のらせんの帯。うしろのはしは青い石と金の王冠
  function blueRod(R) {
    const B = Bag(), gd = R.frame, nv = R.panel, dk = R.arm, gl = R.glow, ZC = 1.06;
    // 結晶：細長い八角の石。面ごとに明るさを変え、まん中の帯に光る面をまぜる（中に光があるように見せる）
    { const n = 8, Z = [[0, ZC - .3], [.115, ZC - .15], [.168, ZC - .01], [.15, ZC + .1], [.09, ZC + .23], [0, ZC + .4]], X = Tris(), p = (i, k) => { const a = (i + (k % 2 ? .5 : 0)) / n * PI * 2; return [cos(a) * Z[k][0], sin(a) * Z[k][0], Z[k][1]]; }, T0 = [.6, -.1, -.45, .25, -.7, .1, .45, -.3];
      for (let k = 1; k < Z.length; k++) for (let i = 0; i < n; i++) { const q = k % 2 ? 0 : 1, o = j => { const a = (j + .5) / n * PI * 2; return [cos(a), sin(a), k < 3 ? -.5 : .4]; }, F = (a, b, c, j, e) => { const g = (j * 5 + k * 3 + e) % 4 === 0; T3(X, a, b, c, g ? tone(gl, .25 + .3 * (j % 2)) : tone(R.gem, T0[(j * 3 + k * 5 + e) % 8]), o(j)); }; if (Z[k - 1][0] > 0) F(p(i, k - 1), p(i + 1, k - 1), p(i + q, k), i, 0); if (Z[k][0] > 0) F(p(i + q, k), p(i + q + 1, k), p(i + 1, k - 1), i, 1); }
      B.on(R.gem).add(X.geo()); }
    // 左右の大きなツノ（金）：根元は太く、外へふくらんで結晶を抱き、先は内がわへ少し巻いて上へ
    for (const s of [1, -1]) {
      sweep(B, gd, smo([[0, s * .05, .69, .06, .05], [0, s * .15, .72, .062, .046], [0, s * .24, .83, .055, .04], [0, s * .276, .98, .044, .032], [0, s * .262, 1.13, .031, .024], [0, s * .222, 1.26, .017, .014], [0, s * .186, 1.37, 0, 0]], 2), 6, { a0: 0, cs: [.62, .08, -.55] });
      // 根元の紺の袖と金の輪
      sweep(B, dk, [[0, s * .06, .694, .066, .06], [0, s * .125, .708, .07, .056]], 8, { cs: [.5, 0, -.5] }); sweep(B, gd, [[0, s * .12, .708, .078, .06], [0, s * .142, .716, .078, .058]], 8, { cs: [.7, .2, -.5] });
      // ツノの外の小さい枝（星のとげのように横へ）
      sweep(B, gd, [[0, s * .262, .86, .03, .024], [0, s * .325, .885, .019, .016], [0, s * .39, .94, 0, 0]], 6, { a0: 0, cs: [.55, 0, -.55] });
      // 下へ流れる紺の羽（金のふち）
      const m = (a, b, d) => [d, s * a, b]; m.f = [1, 0, 0]; leaf(B, m, smo([[.04, .655, .04, .034], [.1, .6, .054, .046], [.142, .52, .038, .034], [.156, .42, 0, 0]], 2), .032, [[gd, 1, 1.01, s > 0 ? .5 : .15, s > 0 ? -.35 : -.5], [nv, .64, .9, .25, -.3]]);
    }
    // 前とうしろの小さいツメ（x の両がわ）：結晶をささえる
    for (const x of [1, -1]) sweep(B, gd, smo([[x * .08, 0, .75, .036, .03], [x * .165, 0, .81, .034, .026], [x * .192, 0, .92, .024, .018], [x * .168, 0, 1.03, 0, 0]], 2), 6, { a0: 0, ref: [0, 1, 0], cs: [.6, .1, -.5] });
    // 結晶を受ける金の王冠と、下の台
    pipe(B, dk, 0, [[.034, .52, -.3], [.05, .58, .1], [.062, .64, .15], [.056, .68, .5]], 8, { amp: .4 });
    pipe(B, gd, 0, [[.06, .655, -.6], [.082, .668, -.2], [.088, .7, .15], [.086, .735, .3], [.1, .775, .55], [.085, .79, .8], [.06, .775, -.3]], 8, { amp: .4 }); tines(B, gd, .77, .092, .87, .128, 8, { v: .12, a0: PI / 8 });
    // 面のマーク：紺の台に金のマークと青い石
    for (const x of [1, -1]) {
      mark(B, place([x * .05, 0, .668], [x, 0, 0], [0, 0, 1]), .235, nv, { P: TUS, d: .046, ...UW });
      tulip(B, place([x * .088, 0, .672], [x, 0, 0], [0, 0, 1]), TUL, .18, .008, .02, .034, gd, UW.U, UW.W); jewel(B, place([x * .116, 0, .652], [x, 0, 0], [0, 0, 1]), .027, .024, R.gem, gd, 8);
    }
    // 柄：こい紺の八角の棒・金の輪・革の巻き（右手の所）・下半分に金のらせん
    pipe(B, R.shaft, 0, [[.03, -.66], [.03, .54, .05]], 8, { amp: .55 });
    for (const z of [.49, .17, -.15]) ring(B, gd, z, z === .49 ? .047 : .042, .017, 8);
    wrapA(B, R.grip, -.135, .155, .0325, 5, { u: .007, n: 8 });
    { const X = Tris(), n = 8; for (const [z0, z1, k] of [[.195, .465, 9], [-.6, -.175, 14]]) for (let i = 0; i < k; i++) { const a = i / n * PI * 2 + PI / 8, b = (i + 1) / n * PI * 2 + PI / 8, r = .0318, p = (q, z) => [cos(q) * r, sin(q) * r, z], f = j => mix(z0, z1 - .036, j / k); Q(X, p(a, f(i)), p(b, f(i + 1)), p(b, f(i + 1) + .036), p(a, f(i) + .036), tone(gd, .35 * sin((a + b) / 2)), [cos((a + b) / 2), sin((a + b) / 2), 0]); } B.on(gd).flat(X.geo()); }
    // うしろのはし：鉄の首 → 金の王冠（下向き）→ 青い石
    pipe(B, dk, 0, [[.03, -.67, .4], [.044, -.64, 0], [.044, -.6, .1], [.03, -.57, -.3]], 8, { amp: .4 });
    pipe(B, gd, 0, [[.04, -.71, -.5], [.06, -.695, -.1], [.06, -.67, .2], [.042, -.655, .6]], 8, { amp: .4 }); tines(B, gd, -.695, .056, -.8, .066, 6, { v: .15 });
    gemDrop(B, R.gem, [[.034, -.695], [.048, -.75], [.04, -.8], [.012, -.85]]);
    return { parts: B.done(), tipZ: ZC + .1, len: 2.31, hands: [[0, 0, 0], [0, 0, 0]], hold: 0, polearm: true };
  }

  // ===== ツノスリング（ペンペンのツノのパチンコ） =====
  // 立てて持つ Y の字（z が上・y が左右・+x が撃つ向き）。左右の叉はペンペンの2本のツノ（金）。ゴムを結ぶ所は紺の帯。まん中に小さい王冠（ねらいの目印）と、紺をはめこんだ大きな金のマーク
  // 柄は短く太い革の巻き。うしろのはしは下向きの金の王冠と青い石。赤いゴムと玉受けは毎コマ形が変わる（slingBand）
  const SLA = { y: .3, z: .47 };   // ゴムを結ぶ所
  function hornSling(R) {
    const B = Bag(), gd = R.frame, nv = R.panel, dk = R.arm;
    for (const s of [1, -1]) {
      // ツノ：根元は太く、外へ張り出してから立ち上がり、先は少し内がわへ
      sweep(B, gd, smo([[0, s * .03, .04, .075, .062], [0, s * .13, .085, .076, .06], [0, s * .232, .175, .068, .054], [0, s * .288, .3, .058, .046], [0, s * .302, .43, .046, .038], [0, s * .29, .54, .033, .028], [0, s * .262, .65, .016, .014], [0, s * .238, .715, 0, 0]], 2), 7, { a0: 0, cs: [.62, .08, -.55] });
      // 根元の紺の袖と金の輪
      sweep(B, dk, [[0, s * .1, .07, .086, .07], [0, s * .17, .115, .085, .068]], 8, { cs: [.5, 0, -.5] }); sweep(B, gd, [[0, s * .166, .112, .095, .076], [0, s * .196, .136, .093, .074]], 8, { cs: [.7, .2, -.5] });
      // ゴムを結ぶ紺の帯（上下に金の細い輪）
      sweep(B, nv, [[0, s * .301, .4, .06, .052], [0, s * .299, .5, .053, .046]], 8, { cs: [.4, 0, -.45] }); sweep(B, gd, [[0, s * .301, .375, .066, .057], [0, s * .302, .403, .066, .057]], 8, { cs: [.7, .2, -.5] }); sweep(B, gd, [[0, s * .298, .497, .058, .05], [0, s * .294, .522, .056, .048]], 8, { cs: [.7, .2, -.5] });
      // 外がわの小さいトゲ
      sweep(B, gd, [[0, s * .27, .215, .036, .03], [0, s * .345, .222, .022, .018], [0, s * .41, .27, 0, 0]], 6, { a0: 0, cs: [.55, 0, -.55] });
      // 下へ流れる紺の羽（金のふち）
      const m = (a, b, d) => [d, s * a, b]; m.f = [1, 0, 0]; leaf(B, m, smo([[.05, .06, .036, .032], [.115, .01, .05, .042], [.158, -.07, .034, .03], [.17, -.16, 0, 0]], 2), .034, [[gd, 1, 1.01, s > 0 ? .5 : .15, s > 0 ? -.35 : -.5], [nv, .64, .9, .25, -.3]]);
    }
    // まん中：鉄の台・金の輪・小さい王冠
    pipe(B, dk, 0, [[.05, -.06, -.3], [.066, -.03, .1], [.07, .06, .15], [.06, .13, .4]], 8, { amp: .4 });
    pipe(B, gd, 0, [[.05, .115, -.5], [.066, .128, -.1], [.07, .15, .2], [.062, .172, .6], [.03, .176, .8]], 8, { amp: .4 }); tines(B, gd, .155, .062, .255, .09, 6, { v: .12 });
    gemDrop(B, R.gem, [[.034, .16], [.044, .2], [.03, .25], [.001, .275]]);
    for (const x of [1, -1]) {
      mark(B, place([x * .052, 0, .03], [x, 0, 0], [0, 0, 1]), .27, nv, { P: TUS, d: .05, ...UW });
      tulip(B, place([x * .092, 0, .035], [x, 0, 0], [0, 0, 1]), TUL, .21, .008, .022, .038, gd, UW.U, UW.W); jewel(B, place([x * .124, 0, .012], [x, 0, 0], [0, 0, 1]), .031, .028, R.gem, gd, 8);
    }
    // にぎり：太い革の巻き・金の輪・下向きの王冠と石
    pipe(B, R.shaft, 0, [[.044, -.33], [.047, -.05, .05]], 8, { amp: .5 }); wrapA(B, R.grip, -.27, -.07, .047, 5, { u: .008, n: 8 });
    ring(B, gd, -.058, .06, .017, 8); ring(B, gd, -.284, .058, .015, 8);
    pipe(B, dk, 0, [[.04, -.35, .4], [.056, -.33, 0], [.056, -.3, .1], [.044, -.28, -.3]], 8, { amp: .4 });
    pipe(B, gd, 0, [[.05, -.39, -.5], [.07, -.375, -.1], [.07, -.35, .2], [.052, -.335, .6]], 8, { amp: .4 }); tines(B, gd, -.372, .066, -.475, .078, 6, { v: .15 });
    gemDrop(B, R.gem, [[.04, -.375], [.056, -.43], [.046, -.48], [.014, -.53]]);
    return { parts: B.done(), tipZ: .55, len: 1.25, hands: [[-.14, 0, .4], [0, 0, -.17]], hold: 0, sling: true };
  }
  // 赤いゴム2本と革の玉受け：点の数はそのままで、場所だけ毎コマ書きかえる。set(引いた長さ, 広がり)：引いた長さが 0 なら たるんで下がり、マイナスなら前へはじけた形
  //   G { pl 引いた長さ（m）, wd ゴムを左右へ広げる（自分の体をはさむとき）, pz 玉受けの高さのずれ }
  function slingBand(R) {
    const N = 7, RB = R.rubber || { c: 0xe23a35, sh: 0xa8688e, gl: .6 }, LT = R.grip, pos = [], col = [], tsh = [], hx = c => { const q = new T.Color(c); return [q.r, q.g, q.b]; }, sh = m => [...hx(m.sh === undefined ? 0xc9d0e6 : m.sh), m.gl || 0];
    const g = new T.BufferGeometry(), nB = 2 * (N - 1) * 8 * 3, nP = 3 * 8 * 3 + 12, n = nB + nP; for (let i = 0; i < n; i++) { const f = i / 6 | 0, side = f % 4; col.push(...hx(i < nB ? tone(RB, [.35, -.1, -.5, .1][side]) : tone(LT, [.35, -.1, -.45, .15][side]))); tsh.push(...sh(i < nB ? RB : LT)); }
    const P = new Float32Array(n * 3), M = new Float32Array(n * 3), O = new Float32Array(n * 3); g.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(M, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('onrm', new T.BufferAttribute(O, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('tcol', new T.Float32BufferAttribute(col, 3)); g.setAttribute('tsh', new T.Float32BufferAttribute(tsh, 4)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(n * 2), 2)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 0, .3), 3);
    let k = 0; const put = (p, m, o) => { for (let e = 0; e < 3; e++) { P[k * 3 + e] = p[e]; M[k * 3 + e] = m[e]; O[k * 3 + e] = o[e]; } k++; };
    // 四角い棒の1区切り：断面 a → b（4点ずつ。c は断面のまん中）
    const seg = (a, b, ca, cb) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, m = nrm(crs(sub(b[i], a[i]), sub(a[j], a[i]))), q = sub(mid(a[i], a[j]), ca), s = m[0] * q[0] + m[1] * q[1] + m[2] * q[2] < 0 ? -1 : 1, nn = [m[0] * s, m[1] * s, m[2] * s], oa = i => nrm(sub(a[i], ca)), ob = i => nrm(sub(b[i], cb)), V = s > 0 ? [[a[i], oa(i)], [b[i], ob(i)], [a[j], oa(j)], [b[i], ob(i)], [b[j], ob(j)], [a[j], oa(j)]] : [[a[i], oa(i)], [a[j], oa(j)], [b[i], ob(i)], [b[i], ob(i)], [a[j], oa(j)], [b[j], ob(j)]]; for (const [p, o] of V) put(p, nn, o); } }, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    let last = '';
    function set(pl, wd = 0, pz = 0) {
      const key = pl.toFixed(3) + wd.toFixed(3) + pz.toFixed(3); if (key === last) return; last = key; k = 0;
      const slack = clamp(1 - Math.abs(pl) / .3, 0, 1), X = -pl, Z = SLA.z - .02 + pz - slack * .16, hw = .055, th = clamp(.017 - Math.abs(pl) * .008, .009, .017), bw = clamp(.036 - Math.abs(pl) * .012, .018, .036);
      for (const s of [1, -1]) {
        const A = [0, s * (SLA.y + .012), SLA.z], D = [X, s * hw, Z], C1 = [X * .5 - (wd ? 0 : 0), s * (mix(SLA.y, hw, .5) + wd), mix(A[2], D[2], .5) - slack * .1], L = []; if (wd) { C1[0] = X * .62; C1[1] = s * (SLA.y + wd * 1.5); }
        for (let i = 0; i < N; i++) { const t = i / (N - 1), u = 1 - t, c = [0, 1, 2].map(e => u * u * A[e] + 2 * u * t * C1[e] + t * t * D[e]), d = nrm([0, 1, 2].map(e => 2 * u * (C1[e] - A[e]) + 2 * t * (D[e] - C1[e]))), w = nrm(crs(d, [0, 0, 1])), h = nrm(crs(w, d)); L.push([c, [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([p, q]) => [0, 1, 2].map(e => c[e] + w[e] * p * s * th + h[e] * q * bw))]); }
        for (let i = 1; i < N; i++) seg(L[i - 1][1], L[i][1], L[i - 1][0], L[i][0]);
      }
      // 玉受け：まん中がうしろへくぼんだ革
      const dp = pl >= 0 ? .03 : -.03, Y = [-hw - .02, -hw * .45, hw * .45, hw + .02], R4 = Y.map((y, i) => { const c = [X - (i === 1 || i === 2 ? dp : 0), y, Z], hh = i === 1 || i === 2 ? .062 : .04; return [c, [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([p, q]) => [c[0] + p * .013, y, c[2] + q * hh])]; });
      for (let i = 1; i < 4; i++) seg(R4[i - 1][1], R4[i][1], R4[i - 1][0], R4[i][0]);
      for (const [r, v] of [[R4[0], -1], [R4[3], 1]]) { const q = r[1]; for (const i of v > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) put(q[i], [0, v, 0], nrm(sub(q[i], r[0]))); }
      for (const a of ['position', 'normal', 'onrm']) g.attributes[a].needsUpdate = true; return [X - dp * .4, 0, Z];
    }
    set(.12); return { geo: g, set, at: pl => { const slack = clamp(1 - Math.abs(pl) / .3, 0, 1); return [-pl, 0, SLA.z - .02 - slack * .16]; } };
  }

  // ===== 技で使う小物 =====
  // 積み木（長さ1）：赤い三角・青い四角・黄色い円柱。ふちの面取り・1段へこんだ面・クリーム色のペンペンマーク。x の両がわが面・y が上
  const TOY = { red: { c: 0xe4483c, sh: 0xb8829a, gl: .7 }, blue: { c: 0x3a7fe0, sh: 0x8a92d0, gl: .7 }, yel: { c: 0xf8c02c, sh: 0xd9a070, gl: .7 }, cream: { c: 0xfff4dc, sh: 0xd8c0a8, gl: .5 } };
  function toy(P, mt, h, cy, hl = .42) { const B = Bag(); slab(B, mt, P, [[0, 0], [0, hl - .07, [.25, 0, -.45]], [.07, hl, [.7, .3, -.35]], [.13, hl, .22], [.16, hl - .03, [-.6, -.3, .3]]], [[1, 0], [-.12, .04], [.12, .3, .05]]); for (const s of [1, -1]) tulip(B, place([s * (hl - .032), cy, 0], [s, 0, 0], [0, 1, 0]), TUS, h, .004, .024, .034, TOY.cream, [0, 1, 0], [0, 0, 1]); return B.done(); }
  const props = {
    cube: () => toy([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]], TOY.blue, .5, .03), tri: () => toy([[-.46, -.62], [-.46, .62], [.62, 0]], TOY.red, .36, -.14), cyl: () => toy(ngonP(14, .55), TOY.yel, .52, .03),
  };

  // 属性の1本（js/weapons4.js）にも、同じ道具を渡す
  const W4 = window.WeaponKit4 ? window.WeaponKit4({ ...W2, tines, blade2, ring, UW }) : {};
  return { props: { ...props, ...W4.props }, slingBand, spear: { iron: ironSpear, ...W4.spear }, hammer: { heavy: heavyHammer, ...W4.hammer }, staff: { blue: blueRod, ...W4.staff }, sling: { horn: hornSling, ...W4.sling } };
};
