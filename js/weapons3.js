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
    // 王冠：刃の根元をつかむツメ8本と、下の帯
    pipe(B, dk, 0, [[.036, .7, -.3], [.05, .76, .1], [.055, .82, .15], [.05, .85, .5]], 8, { amp: .4 });
    pipe(B, gd, 0, [[.052, .835, -.6], [.066, .845, -.2], [.07, .87, .15], [.066, .9, .4], [.058, .91, .7]], 8, { amp: .4 }); tines(B, gd, .9, .062, 1.04, .078, 8, { a0: PI / 8, v: .15 });
    // 面のマーク：金のふちに紺をはめこんだ1枚と、青い石
    for (const x of [1, -1]) { const m = place([x * .035, 0, .955], [x, 0, 0], [0, 0, 1]); mark(B, m, .2, gd, { P: TUS, d: .036, face: nv, core: [], ...UW }); jewel(B, place([x * .056, 0, .933], [x, 0, 0], [0, 0, 1]), .031, .028, R.gem, gd, 8); }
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
    return { parts: B.done(), tipZ: 1.6, len: 2.69, hands: [[0, 0, -.3], [0, 0, .2]], polearm: true };
  }

  return { spear: { iron: ironSpear } };
};
