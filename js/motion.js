// ペンペン ジオラマバトルアリーナ：前からある武器（素手・片手剣・大剣・双剣・グローブ・銃・スナイパー・ロケットランチャー）の体の動きと、刃の軌跡（2026-12-31。docs/battle.md「4. 今ある武器のモーション」）
// 腕と武器の動き（どこで当たるか・刃の向き）は game.js の ANIMS のまま。ここでは それに体の骨の動きを重ねる：
//   振りかぶり（反って引く）→ 当たる瞬間（足を踏みこんで丸まる）→ 振りぬいたまま少し止める → もどる
// 値：cx・hx 胸・頭を前へ（- で反る）、cz・hz 左右へ（- で右）、fz0・fz1 右足・左足を前へ、fx 足幅、spin 体のひねり（- で右へ引く）、lean 体ごと前へ、dsq かがみ、hop 浮き
window.MotionKit = function (C) {
  const { ANIMS, TF, V3, sfx } = C, PI = Math.PI, min = Math.min, max = Math.max;
  // K に、[時刻, { 値 }] の並びを重ねる（書いた値だけ、前の動きと入れかわる）。始めは技が始まったときの姿勢、終わりは前の動きと同じ値（なければ 0）
  const lay = (K, d, fr) => { const L = {}; for (const [t, o, lin] of fr) for (const c in o) (L[c] || (L[c] = [[0, c === 'hop' ? 0 : null]])).push(lin ? [t, o[c], 1] : [t, o[c]]); for (const c in L) { if (L[c][L[c].length - 1][0] < d) L[c].push([d, K[c] ? K[c][K[c].length - 1][1] : 0]); K[c] = L[c]; } return K; };
  const flip = o => { const r = {}; for (const k in o) r[k === 'fz0' ? 'fz1' : k === 'fz1' ? 'fz0' : k] = k === 'spin' || k === 'cz' || k === 'hz' ? -o[k] : o[k]; return r; }, mir = fr => fr.map(([t, o, l]) => [t, flip(o), l]);

  // 双剣の回る技：腕を外の下へ、剣を外へ寝かせて（剣はいつも腕に直角）、相手の体の高さを ぐるっと斬る。右の刃は前、左の刃はうしろへ向ける（左へ回るので）
  const out = (() => { const A = V3(-.5, -.866, 0), S = V3(-.866, .5, 0), r = C.armPose(A, S, V3(0, 0, 1)), l = C.armPose(A, S, V3(0, 0, -1)); return { ax: r.ax, ay: r.ay, az: r.az, roll: r.roll, bx: l.ax, by: l.ay, bz: l.az, broll: l.roll }; })();

  const B = {
    // ----- 片手剣 -----
    cutR: h => [[h - .04, { cx: -.1, hx: .05, cz: -.13, hz: .08, spin: -.62, lean: -.06, dsq: -.06, fz0: -.18, fz1: .12 }], [h + .05, { cx: .17, hx: -.13, cz: .13, hz: -.09, spin: .72, lean: .2, dsq: -.09, fz0: .22, fz1: -.12 }], [h + .11, { cx: .14, spin: .82, dsq: -.05 }]],
    cutL: h => mir([[h - .04, { cx: -.08, hx: .04, cz: -.13, hz: .08, spin: -.72, lean: -.05, dsq: -.06, fz0: -.14, fz1: .12 }], [h + .05, { cx: .17, hx: -.13, cz: .14, hz: -.09, spin: .7, lean: .2, dsq: -.09, fz0: .2, fz1: -.12 }], [h + .11, { cx: .14, spin: .8, dsq: -.05 }]]),
    chop: (h, d, M) => { const w = max(.03, h - .045); return [[w, { cx: -.3, hx: -.04, lean: -.17, dsq: .1, fz0: -.14, fz1: .12 }], [h + .05, { cx: .36, hx: -.22, lean: .38, dsq: -.2, fz0: .2, fz1: -.16, fx: .04 }], [min(d - .05, h + .15), { cx: .3, lean: .34, dsq: -.15 }]]; },
    thrust: (h, d) => [[max(.03, h - .04), { cx: -.13, hx: .05, spin: -.88, lean: -.12, dsq: -.17, fz0: -.22, fz1: .14 }], [h + .04, { cx: .2, hx: -.26, spin: .58, lean: .48, dsq: .04, fz0: .32, fz1: -.34 }], [h + .15, { cx: .18, spin: .62, lean: .5, dsq: .02 }]],
    bash: h => [[h - .05, { cx: -.14, lean: -.06, fz0: .06, fz1: -.14 }], [h, { cx: .2, hx: -.16, lean: .22, fz0: -.2, fz1: .28 }], [.31, { cx: -.1, hx: .04, cz: -.13, spin: -.66, lean: -.02, fz0: -.16, fz1: .12 }], [.39, { cx: .19, hx: -.14, cz: .13, spin: .74, lean: .24, dsq: -.1, fz0: .24, fz1: -.12 }], [.47, { cx: .16, spin: .82 }]],

    // ----- 大剣：重い。振りかぶりの終わりで ぐっとためて、当たった所で体ごと沈む -----
    gKesa: (h, d) => [[h - .2, { cx: -.2, hx: .1, cz: -.12, spin: -.62, lean: -.12, dsq: .02, fz0: -.22, fz1: .1 }], [h - .06, { cx: -.3, cz: -.18, spin: -.74, lean: -.18, dsq: .07 }], [h + .06, { cx: .28, hx: -.24, cz: .14, spin: .5, lean: .26, dsq: -.19, fz0: .24, fz1: -.16, fx: .05 }], [h + .16, { cx: .3, dsq: -.22, lean: .27 }], [h + .3, { cx: .2, spin: .46, dsq: -.12, lean: .18, fx: .04 }], [d - .12, { hx: 0, cz: 0, fz0: .06 }]],
    gSweep: (h, d) => [[h - .07, { cx: .02, hx: -.04, cz: .2, hz: -.12, spin: 1.02, lean: -.04, dsq: -.14, fz0: .16, fz1: -.18 }], [h + .07, { cx: .15, hx: -.08, cz: -.2, hz: .16, spin: -1.0, lean: .18, dsq: -.12, fz0: -.2, fz1: .24, fx: .04 }], [h + .17, { spin: -1.18, cz: -.16 }], [h + .3, { spin: -.86, cx: .1, dsq: -.08 }]],
    gRise: (h, d) => [[h - .16 > .05 ? h - .16 : .05, { cx: .24, hx: -.12, cz: -.14, spin: -.6, lean: .18, dsq: -.26, fz0: -.12, fz1: .2, fx: .06 }], [h - .05, { cx: .3, cz: -.18, spin: -.7, lean: .22, dsq: -.32 }], [h + .07, { cx: -.3, hx: -.08, cz: .13, spin: .55, lean: -.22, dsq: .17, fz0: .2, fz1: -.12, fx: 0 }], [h + .2, { cx: -.26, spin: .6, lean: -.2, dsq: .1 }], [d - .16, { cx: -.04, dsq: -.06 }]],
    gSlam: (h, d) => [[h - .05, { cx: -.36, hx: -.04, spin: -.2, lean: -.2, dsq: .1, fz0: -.12, fz1: .1 }], [h + .05, { cx: .32, hx: -.3, spin: .1, lean: .3, dsq: -.23, fz0: .16, fz1: -.06, fx: .08 }], [h + .13, { cx: .35, dsq: -.27 }], [min(d - .1, h + .35), { cx: .24, lean: .22, dsq: -.14, fx: .06 }]],

    // ----- 双剣：軽くて速い。体を左右へ大きくひねり、足を入れかえながら斬る -----
    dA1: h => [[h - .045, { cx: -.1, hx: .05, cz: -.12, hz: .08, spin: -.7, lean: -.04, dsq: -.08, fz0: -.18, fz1: .12 }], [h + .04, { cx: .16, hx: -.13, cz: .14, hz: -.1, spin: .85, lean: .22, dsq: -.12, fz0: .24, fz1: -.14 }], [h + .1, { spin: .98 }]],
    dA2: h => mir([[h - .045, { cx: -.08, hx: .04, cz: -.12, hz: .08, spin: -.85, lean: -.02, dsq: -.06, fz0: -.12, fz1: .14 }], [h + .04, { cx: .16, hx: -.13, cz: .14, hz: -.1, spin: .85, lean: .22, dsq: -.12, fz0: .24, fz1: -.14 }], [h + .1, { spin: .98 }]]),
    dA3: h => [[h - .06, { cx: -.32, hx: -.02, lean: -.16, dsq: .12, hop: .16, fz0: .04, fz1: .04, spin: 0 }], [h + .05, { cx: .36, hx: -.24, lean: .32, dsq: -.22, hop: 0, fz0: .22, fz1: -.16, fx: .05 }], [h + .13, { cx: .32, dsq: -.18 }]],
    dA4: (h, d) => [[.05, out], [.36, out], [.04, { cx: -.08, cz: -.16, dsq: -.16, lean: .04, hop: 0, fz0: .1, fz1: -.1 }], [.15, { cz: .16, dsq: .1, hop: .22, lean: .16, fz0: -.2, fz1: .2 }], [.27, { cz: .12, dsq: .06, hop: .16 }], [.36, { cz: 0, dsq: -.2, hop: 0, lean: .12, cx: .12, fz0: .08, fz1: -.08, fx: .06 }]],
    dA5: (h, d) => [[h - .09, { cx: -.36, hx: .02, fz0: -.12, fz1: -.1 }], [h + .05, { cx: .4, hx: -.26, fz0: .14, fz1: .12, fx: .1 }], [h + .2, { cx: .34 }], [h + .34, { cx: .08, fx: .02 }]],
    dCs: (h, d, M) => { const L = []; M.hits.forEach((x, i) => { if (x.hand === 'B') { L.push([x.t - .06, { cx: .3, hx: -.16, cz: 0, hz: 0, spin: 0, lean: .12, dsq: -.26, fz0: .08, fz1: .08, fx: .08, hop: 0 }], [x.t + .05, { cx: -.26, hx: -.04, lean: .06, dsq: .12, fz0: .2, fz1: -.2, hop: .14 }], [x.t + .16, { cx: -.2, dsq: -.06, hop: 0 }]); return; }
      const s = x.hand === 'L' ? -1 : 1; L.push([x.t - .045, { spin: -.42 * s, cz: -.12 * s, hz: .08 * s, cx: .06, dsq: -.12, lean: .1, fz0: -.1 * s, fz1: .1 * s }], [x.t + .03, { spin: .6 * s, cz: .14 * s, hz: -.1 * s, cx: .18, dsq: -.17, lean: .2, fz0: .16 * s, fz1: -.16 * s }]); }); return L; },
    dJa: (h, d) => [[.04, out], [.33, out], [.03, { cx: -.1, dsq: -.12, cz: -.12, fz0: .12, fz1: .12 }], [.12, { cx: .1, lean: .3, cz: .18, dsq: .12, fz0: -.16, fz1: .16 }], [.27, { cx: .12, lean: .3, cz: .14 }], [d - .03, { cx: 0, cz: 0, lean: .06, dsq: 0 }]],
    dRa: (h, d, M) => { const a = M.hits[0].t, b = M.hits[1].t; return [[a - .04, { spin: -.7, cx: .04, cz: -.12, lean: .34, dsq: -.16, fz0: -.2, fz1: .2 }], [a + .04, { spin: .8, cx: .2, hx: -.22, cz: .14, lean: .42, dsq: -.2, fz0: .3, fz1: -.3 }], [b - .03, { spin: .84, cz: .12 }], [b + .04, { spin: -.8, cx: .2, cz: -.14, lean: .38, dsq: -.18, fz0: -.3, fz1: .3 }], [b + .12, { spin: -.9 }]]; },

    // ----- グローブ：構え・ストレート（2段目）・ため・ロケットパンチは作者が OK した形のまま。ほかの技に、腰と胸の力を足す -----
    kA1: h => [[h - .035, { cx: -.06, cz: .06, fz1: -.06, fz0: .06 }], [h, { cx: .15, hx: -.12, cz: -.06, fz1: .22, fz0: -.12 }], [h + .06, { cx: .13 }]],
    kA3: h => [[h - .05, { cx: -.04, cz: .16, hz: -.1, fz1: -.14, fz0: .1 }], [h, { cx: .14, hx: -.1, cz: -.17, hz: .12, fz1: .24, fz0: -.14 }], [h + .07, { cz: -.2 }]],
    kA4: h => [[h - .055, { cx: .12, hx: -.06, cz: -.14, fz0: -.16, fz1: .12 }], [h, { cx: .28, hx: -.3, cz: .08, fz0: .28, fz1: -.2, fx: .04 }], [h + .07, { cx: .3 }]],
    kA5: (h, d, M) => { const L = []; M.hits.forEach((x, i) => { const s = x.hand === 'L' ? -1 : 1; L.push([x.t, { cx: .2 + .02 * i, hx: -.2, cz: .1 * s, hz: -.07 * s, fz0: .1 * s, fz1: -.1 * s, fx: .05 }, 1]); }); return L; },
    kA6: h => [[h - .07, { cx: .32, hx: -.12, cz: -.12, fz0: -.1, fz1: .14, fx: .05 }], [h - .04, { cx: .36, cz: -.14 }], [h, { cx: -.3, hx: -.14, cz: .1, fz0: .1, fz1: -.24, fx: 0 }], [h + .14, { cx: -.34 }], [h + .3, { cx: -.06 }]],
    kJa: h => [[.04, { cx: -.34, hx: -.06, fz0: -.14, fz1: -.14 }], [h, { cx: .26, hx: -.26, fz0: .12, fz1: .12, fx: .1 }], [h + .22, { cx: .22, fx: .07 }]],
    kRa: h => [[h - .06, { cx: .06, hx: -.1, cz: -.1, fz0: -.26, fz1: .2 }], [h, { cx: .2, hx: -.26, cz: .06, fz0: .34, fz1: -.36 }], [h + .1, { cx: .18 }]],
    kGr: (h, d, M) => { const t = M.hits[1].t; return [[h - .05, { cx: -.1 }], [h, { cx: .24, hx: -.2, fz0: .16, fz1: -.1 }], [t - .14, { cx: -.36, hx: -.02, fz0: -.14, fz1: .14, fx: .04 }], [t, { cx: .3, hx: -.26, fz0: .26, fz1: -.24 }], [t + .16, { cx: .24 }]]; },

    // ----- 銃：撃つ前に少し前へ構え、反動で胸と頭がはね返る -----
    bShot: h => [[h - .02, { cx: .06, hx: -.05, fz0: -.12, fz1: .14 }], [h + .035, { cx: -.12, hx: .07, lean: -.05, dsq: .03 }], [h + .13, { cx: .02, hx: 0, lean: 0, dsq: 0 }]],
    bShot3: h => [[h - .03, { cx: .14, hx: -.12, dsq: -.12, fz0: -.18, fz1: .2 }], [h + .04, { cx: -.26, hx: .12, lean: -.16, dsq: .06 }], [h + .2, { cx: -.06, hx: 0, lean: -.02, dsq: -.04 }]],
    bCs: h => [[h - .02, { cx: .2, hx: -.18, dsq: -.2, lean: .08, fz0: -.24, fz1: .24, fx: .05 }], [h + .05, { cx: -.36, hx: .1, lean: -.26, dsq: .06 }], [h + .16, { cx: -.28, lean: -.2, dsq: -.1 }], [h + .34, { cx: .04, hx: 0, lean: .02, dsq: -.06 }]],
    bJa: (h, d, M) => { const a = M.hits[0].t, b = M.hits[1].t, L = []; L.push([a - .02, { cx: .26, hx: -.02, fz0: .2, fz1: -.16, dsq: -.06 }]); for (const t of [a, b]) L.push([t + .035, { cx: .08, dsq: .06 }], [t + .1, { cx: .24, dsq: -.04 }]); return L; },
    bRa: (h, d, M) => { const L = [[.06, { cx: .22, hx: -.24, dsq: -.3, fz0: .34, fz1: -.1, fx: .04 }]]; for (const x of M.hits) L.push([x.t + .035, { cx: .08, hx: -.1 }], [x.t + .11, { cx: .22, hx: -.24 }]); L.push([.46, { dsq: -.26, fz0: .3 }]); return L; },
    bMel: h => [[h - .05, { cx: -.18, hx: .06, cz: -.12, spin: -.66, dsq: .02, fz0: -.16, fz1: .12 }], [h + .04, { cx: .28, hx: -.2, cz: .12, spin: .62, dsq: -.16, fz0: .26, fz1: -.18 }], [h + .12, { cx: .24 }]],
    // ----- スナイパー：大きい反動 -----
    sHip: (h, d, M) => [[h - .02, { cx: .08, fz0: -.2, fz1: .18 }], [h + .05, { cx: -.32, hx: .14, dsq: .05, cz: -.06 }], [h + .18, { cx: -.1, hx: 0 }], [M.bolt[0], { cx: .05, cz: -.06, hz: .05 }], [(M.bolt[0] + M.bolt[1]) / 2, { cz: -.12, hz: .1 }], [M.bolt[1], { cz: .02, hz: 0, cx: .06 }]],
    sJa: h => [[h - .02, { cx: .22, fz0: .16, fz1: -.1 }], [h + .06, { cx: -.3, hx: .06, dsq: .1, fz0: -.18, fz1: -.1 }], [h + .24, { cx: -.1 }]],
    sBack: (h, d, M) => [[h - .06, { cx: -.1, fz0: .26, fz1: .2, dsq: .06 }], [h + .06, { cx: -.34, hx: .12 }], [h + .2, { cx: -.1, hx: 0, fz0: .1, fz1: .1 }], [M.bolt[0], { cx: .22, hx: -.12, cz: -.06, fz0: .1, fz1: -.1, fx: .06 }], [M.bolt[1], { cz: .02, cx: .1 }]],
    // ----- ロケットランチャー：いちばん大きい反動。片足が うしろへずれる -----
    rShot: h => [[h - .04, { cx: .16, hx: -.12, dsq: -.12, fz0: -.16, fz1: .18 }], [h + .06, { cx: -.4, hx: .1, dsq: .08, fz0: -.36, fz1: .26 }], [h + .2, { cx: -.3, dsq: -.12 }], [h + .42, { cx: .03, hx: 0, dsq: -.03, fz0: -.1, fz1: .08 }]],
    rJa: h => [[h - .03, { cx: .22, hx: -.08, fz0: .16, fz1: .1 }], [h + .06, { cx: -.36, hx: .04, dsq: .1, fz0: -.2, fz1: -.12 }], [h + .24, { cx: -.14, dsq: 0 }]],
  };
  for (const k in B) { const o = ANIMS[k]; if (!o) { console.warn('motion.js: ' + k + ' がない'); continue; } ANIMS[k] = (h, d, M) => { const m = M || { hits: [{ t: h }] }; return lay(o(h, d, M), d, B[k](h, d, m)); }; }

  // ----- スキルとリロード（引数が技とちがう物） -----
  const SK = {
    dFang: (t, d) => [[t - .06, { cx: -.3, hx: .02, lean: -.12, dsq: .06, fz0: -.1, fz1: -.1, fx: .04 }], [t + .05, { cx: .32, hx: -.28, lean: .3, dsq: -.18, fz0: .24, fz1: -.2, fx: .06 }], [t + .18, { cx: .28 }]],
    bSpread: (t, d) => [[t - .02, { cx: .16, hx: -.14, fz0: -.22, fz1: .22, fx: .03 }], [t + .05, { cx: -.34, hx: .1, fz0: -.3, fz1: .24 }], [t + .2, { cx: -.08, hx: 0 }]],
    sTrap: (t, d) => [[t * .55, { cx: -.08, cz: .1 }], [t, { cx: .34, hx: -.12, cz: .06, fz0: -.14, fz1: .18, fx: .05 }], [t + .12, { cx: .28 }]],
    kRp: (t, d, t2) => [[t - .08, { cz: -.1, fz0: -.2, fz1: .16 }], [t + .03, { cz: .08, fz0: .22, fz1: -.22 }]],
    bReload: rl => [[rl * .2, { cx: .1, hx: .1, cz: -.06, hz: -.05 }], [rl * .5, { cx: .13, hx: .12, cz: .05 }], [rl * .7, { cx: .02, hx: -.04, cz: -.05, dsq: -.05 }], [rl * .8, { cx: .08, dsq: 0 }]],
    sReload: rl => [[rl * .25, { cx: .08, hx: .08, cz: .06 }], [rl * .55, { cx: .12, hx: .1, cz: -.06 }], [rl * .72, { cx: .02, hx: -.04, cz: .04, dsq: -.05 }], [rl * .82, { cx: .06, dsq: 0 }]],
  };
  for (const k in SK) { const o = ANIMS[k]; if (o) ANIMS[k] = (t, d, x) => { const one = d === undefined; return lay(o(t, d, x), one ? t : d, SK[k](t, d, x)); }; }

  // ----- 素手：ヒレで左右かわりばんこに ぺちん。ためは両手で どーん、ダッシュ攻撃は頭つき -----
  // 右のヒレ ax 前後・ay 水平（+ で内へ）・az 開く、左のヒレ lx・ly（- で内へ）・lz
  const mk = (d, fr, end = { ax: -.5, ay: 0, az: 0, lx: 0, ly: 0, lz: 0 }) => { const K = {}; for (const [t, o] of fr) for (const c in o) (K[c] || (K[c] = [[0, c === 'hop' ? 0 : null]])).push([t, o[c]]); for (const c in K) K[c].push([d, end[c] || 0]); return K; };
  ANIMS.nR = (h, d) => mk(d, [[h - .035, { ax: -1.35, ay: -1.1, az: .5, lx: .3, ly: 0, lz: .4, spin: -.6, cx: -.12, cz: -.12, hz: .08, lean: -.06, dsq: .04, fz0: -.16, fz1: .1 }], [h + .04, { ax: -1.3, ay: 1.15, az: .3, lx: .5, lz: .6, spin: .75, cx: .18, hx: -.14, cz: .14, hz: -.1, lean: .24, dsq: -.12, fz0: .24, fz1: -.12 }], [h + .1, { spin: .86, ay: 1.3 }]]);
  ANIMS.nL = (h, d) => mk(d, [[h - .035, { lx: -1.35, ly: 1.1, lz: .5, ax: .1, ay: 0, az: .4, spin: .7, cx: -.12, cz: .12, hz: -.08, lean: -.06, dsq: .04, fz1: -.16, fz0: .1 }], [h + .04, { lx: -1.3, ly: -1.15, lz: .3, ax: .3, az: .6, spin: -.75, cx: .18, hx: -.14, cz: -.14, hz: .1, lean: .24, dsq: -.12, fz1: .24, fz0: -.12 }], [h + .1, { spin: -.86, ly: -1.3 }]]);
  ANIMS.nCs = (h, d) => mk(d, [[h - .03, { ax: -2.7, ay: 0, az: .5, lx: -2.7, ly: 0, lz: .5, spin: 0, cx: -.36, hx: -.02, lean: -.2, dsq: .12, hop: .1, fz0: -.1, fz1: -.1 }], [h + .05, { ax: -.7, ay: .5, az: .3, lx: -.7, ly: -.5, lz: .3, cx: .4, hx: -.26, lean: .42, dsq: -.26, hop: 0, fz0: .2, fz1: -.1, fx: .08 }], [h + .18, { cx: .34, dsq: -.2, lean: .36 }]]);
  ANIMS.nRa = (h, d) => mk(d, [[h - .03, { ax: .7, ay: 0, az: .6, lx: .7, ly: 0, lz: .6, cx: -.16, hx: .1, lean: .2, dsq: -.16, fz0: -.2, fz1: .2 }], [h + .04, { ax: .9, az: .9, lx: .9, lz: .9, cx: .34, hx: .16, lean: .74, dsq: .08, hop: .12, fz0: -.3, fz1: -.26 }], [h + .14, { cx: .3, lean: .7, hop: .06 }], [h + .24, { cx: .06, lean: .2, dsq: -.12, hop: 0, fz0: .1, fz1: -.1 }]]);

  // 片手剣のスキル「飛ぶ斬撃」：大きく引いてから、横いっぱいに振りぬく（1段目の形を大きくしたもの）
  ANIMS.swWave = (h, d) => lay(ANIMS.cutR(h, d), d, [[h - .09, { cx: -.14, hx: .06, cz: -.16, hz: .1, spin: -1.0, lean: -.12, dsq: -.13, fz0: -.24, fz1: .16 }], [h - .03, { spin: -1.1, dsq: -.16 }], [h + .05, { cx: .22, hx: -.18, cz: .16, hz: -.1, spin: 1.0, lean: .3, dsq: -.13, fz0: .3, fz1: -.18, fx: .04 }], [h + .14, { cx: .2, spin: 1.12, lean: .28 }]]);

  // ===== 技のあいだ以外（構え・歩き・ダッシュ・ため・ガード・かわす・のけぞり）の体の動き =====
  // 構えの腕と武器は変えない（作者 OK）。胸・頭・足だけを足す。P は Fighter.pose の答え
  function bend(f, P, t) {
    if (P.keyed) return; const s = f.state, c = C.clock(), w = Math.sin(f.phase), A = o => { for (const k in o) P[k] = (P[k] || 0) + o[k]; }, own = C.own(f.wt);   // own：新しい4種（ためなどは js/arms.js が決める）
    if (s === 'idle' || s === 'charge' || s === 'guard' || s === 'rush') {
      const b = Math.sin(c * 2.4 + (f.slot || 0) * 1.7); A({ cx: b * .022, hx: -b * .014 });          // 息
      A({ cz: w * .075, hz: w * .045 });                                                              // 歩き：腰が左右にゆれ、頭はまっすぐ残る
      if (f.dash && s === 'idle') A({ cx: .09, hx: -.19 });                                           // ダッシュ：前へ丸まり、顔は前
    }
    if (s === 'charge' && !own) { const k = min(1, t / .22), W = f.wt === 'sword' ? { cx: .15, hx: -.17, cz: -.1, hz: .07, fz0: -.2, fz1: .17, fx: .03 } : f.wt === 'great' ? { cx: -.17, hx: .02, cz: -.08, fz0: -.18, fz1: .16, fx: .05 } : f.wt === 'dual' ? { cx: .2, hx: -.24, fz0: .06, fz1: -.06, fx: .07 } : f.wt === 'glove' ? { cx: .08, hx: -.1, cz: -.07, fz0: -.14, fz1: .14 } : f.wt === 'gun' ? { cx: .1, hx: -.1, fz0: -.2, fz1: .2, fx: .03 } : null;
      if (W) for (const n in W) P[n] += W[n] * k;
      if (f.wt === 'none') Object.assign(P, { ax: .5, ay: 0, az: .7, roll: 0, lx: .5, ly: 0, lz: .7, spin: 0, lean: .04, dsq: -.18 * k, cx: -.16 * k, hx: .04, fx: .05 }); }
    else if (s === 'guard') { const q = f.blockT > 0 ? 1 : 0; A({ cx: .13 - .22 * q, hx: -.16 + .1 * q, fz0: -.2, fz1: .2, fx: .02 }); }
    else if (s === 'rush' && !own) A({ cx: .12, hx: -.32 });
    else if (s === 'dodge') A(f.stepK ? { cx: .18, hx: -.2 } : { cx: .32, hx: .1 });
    else if (s === 'stun') { const k = max(0, 1 - t / max(.2, f.stunDur || .3) * .8); A({ cx: -.3 * k, hx: -.24 * k, fz0: .16 * k, fz1: -.14 * k, fx: .05 * k }); if (!f.p.two) A({ ax: .5 * k, az: .5 * k, bx: .5 * k, bz: .5 * k }); }
    else if (s === 'skill' && !own) { if (f.SK.kind === 'whirl') { const u = min(1, t / .2); A(t < .25 ? { cx: .06 * u, cz: -.12 * u, dsq: -.12 * u, fx: .06 * u } : { cx: .1, hx: -.06, fx: .06 }); } else if (f.SK.kind === 'tackle') A({ cx: .16, hx: -.14, fz0: -.22, fz1: -.2, lx: .9, lz: .5 }); }
  }

  // ===== 刃の通った跡（帯） =====
  // [当たる時刻から見た始め, 終わり, 刃の根元, 先（刃の先から足す長さ）, 残る秒, どちらの手（R・L・B）, 横の幅]。横の幅：まっすぐ上から下へ斬る技は うしろのカメラから帯が線にしか見えないので、横に広い帯をもう1枚足す。当たりが何回もある技は、その手の当たりごと（each）。from・to：技の時刻で決める（回る技）
  const RIB = {
    cutR: [-.05, .07, .3, .2, .15], cutL: [-.05, .07, .3, .2, .15], chop: [-.05, .06, .3, .22, .16, 'R', .15], thrust: [0, .1, .55, .3, .12], bash: [.22, .32, .3, .2, .15],
    gKesa: [-.07, .1, .45, .2, .2], gSweep: [-.08, .11, .45, .22, .2], gRise: [-.08, .11, .45, .2, .2], gSlam: [-.06, .07, .4, .22, .2, 'R', .22],
    dA1: [-.05, .07, .1, .22, .13, 'R'], dA2: [-.05, .07, .1, .22, .13, 'L'], dA3: [-.06, .07, .1, .24, .15, 'B'], dA4: { from: .06, to: .35, z: [.05, .3], life: .14, hand: 'B' }, dA5: [-.08, .1, .1, .26, .17, 'B'],
    dCs: { each: 1, w: [-.05, .05], z: [.1, .22], life: .11 }, dJa: { from: .04, to: .33, z: [.05, .3], life: .13, hand: 'B' }, dRa: { each: 1, w: [-.05, .07], z: [.1, .24], life: .15 }, bMel: [-.05, .07, .1, .15, .12],
  }, a = V3(0, 0, 0), b = V3(0, 0, 0);
  // グローブの拳の跡：[当たる時刻から見た始め, 終わり, 太さ, 残る秒]
  const FIST = { kA1: [-.03, .03, .09, .1], kA2: [-.04, .03, .15, .12], kA3: [-.05, .06, .14, .15], kA4: [-.045, .03, .12, .13], kA5: [-.03, .02, .08, .09], kA6: [-.05, .09, .17, .18], kCs: [-.06, .04, .19, .18], kJa: [-.02, .1, .17, .18], kRa: [-.05, .05, .15, .16] };
  function fist(f, M, R) {
    const p = f.p, e = f.el, w = f.fwd(); p.root.updateMatrixWorld(); for (const x of M.hits) { if (f.st < x.t + R[0] || f.st > x.t + R[1]) continue; for (const k of x.hand === 'B' ? 'RL' : x.hand || 'R') { const g = k === 'R' ? p.wpn : p.off; if (!g || !g.visible) continue; const q = g.localToWorld(a.set(0, -.3, 0)), d = b.set(w.z, 0, -w.x).multiplyScalar(M.anim === 'kA6' || M.anim === 'kJa' || M.anim === 'kCs' ? R[2] : 0); if (!d.lengthSq()) d.set(0, R[2], 0); TF.ribAdd('fs' + k + f.slot, e, q.clone().sub(d), q.clone().add(d), R[3]); } }
  }
  const put = (f, w, k, z0, z1, life, sw) => { const t = w.userData.tipZ || .9; TF.ribAdd('bl' + k + f.slot, f.el, a.set(0, 0, z0).applyMatrix4(w.matrixWorld), b.set(0, 0, t + z1).applyMatrix4(w.matrixWorld), life); if (sw) { const q = b.set(0, 0, t * .92).applyMatrix4(w.matrixWorld), d = f.fwd(); TF.ribAdd('bx' + k + f.slot, f.el, q.clone().add(V3(d.z * sw, 0, -d.x * sw)), q.clone().add(V3(-d.z * sw, 0, d.x * sw)), life); } };
  function trail(f) {
    if (f.state === 'skill' && f.SK.kind === 'shot' && f.wt === 'sword' && !f.hidden && f.p.wpn && !C.unseen(f)) { if (f.st > f.SK.t - .07 && f.st < f.SK.t + .08) { f.p.root.updateMatrixWorld(); put(f, f.p.wpn, 'R', .25, .5, .18); } return; }
    if (f.hidden || f.state !== 'attack' || !f.p.wpn || C.unseen(f)) return; const M = f.mvD(), R = RIB[M.anim]; if (FIST[M.anim]) return fist(f, M, FIST[M.anim]); if (!R) return; const t = f.st, p = f.p; let hand = '', z0, z1, life, sw = 0;
    if (Array.isArray(R)) { const h = M.hits[0].t; if (t < h + R[0] || t > h + R[1]) return; [, , z0, z1, life] = R; hand = R[5] || 'R'; sw = R[6] || 0; }
    else if (R.each) { for (const x of M.hits) if (t >= x.t + R.w[0] && t <= x.t + R.w[1]) hand += x.hand === 'B' ? 'RL' : x.hand || 'R'; if (!hand) return; [z0, z1] = R.z; life = R.life; }
    else { if (t < R.from || t > R.to) return; [z0, z1] = R.z; life = R.life; hand = R.hand; }
    p.root.updateMatrixWorld(); if (hand === 'B') hand = 'RL'; if (hand.includes('R')) put(f, p.wpn, 'R', z0, z1, life, sw); if (hand.includes('L') && p.off) put(f, p.off, 'L', z0, z1, life);
  }
  return { trail, bend, RIB, body: B, lay };
};
