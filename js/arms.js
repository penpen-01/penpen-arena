// ペンペン ジオラマバトルアリーナ：新しい武器4種（槍・ハンマー・魔法の杖・パチンコ）の持ち方・動き・技（2026-12-31〜。形は js/weapons3.js、必殺技は js/specials.js）
// 決まりは docs/battle.md の 3。game.js からは ARMS で呼ぶ：
//   ARMS.two[種類]：両手で持つ種類の構え（G2 の値）・ARMS.pose(f, t)：今の姿勢・ARMS.anims：技の動き（ANIMS に足す）・window.ARMS_MOVES：技の表（MOVES に足す）
//   ARMS.fx：当たった瞬間の見た目・ARMS.trail：武器の軌跡（毎コマ）・ARMS.skill：スキル・ARMS.tick：弾や置いた物・ARMS.reach：穂先の強さ
// 両手持ちの座標（体の中）：gx gy gz 柄のまん中・yw 左へ回す・pt - で先を上げる・rl 柄のまわり・tz 体の前の面でかたむける・sl 武器を先の向きへすべらせる・h0 h1 右手・左手のつかむ所を先の向きへずらす
// ===== 技の表（game.js の MOVES に足す。GD.reg より先に要るので、道具を受けとる前に置く） =====
// thru：当たってから この秒の間、つらぬきながら進む（1羽に1回だけ当たる。相手とぶつからない）・par：[始め, 終わり] 弾をはじく間・fx の名前は動きの名前
window.ARMS_MOVES = {
  // 槍：突き → 突き → 横なぎ → 踏みこみ突き。ため：一直線に突進してつらぬく。mel：近い相手を柄で押し返す。sw：はらい（武器ボタン）。ja：真下へ突き刺す
  spear: {
    a1: { dur: .46, hits: [{ t: .15, r: 3.2, arc: 34, dmg: 4, kb: 1.8 }], go: [[.06, .18, 3]], next: 'a2', open: .24, anim: 'spA1' },
    a2: { dur: .46, hits: [{ t: .14, r: 3.2, arc: 34, dmg: 4, kb: 1.8 }], go: [[.05, .17, 3]], next: 'a3', open: .24, anim: 'spA2' },
    a3: { dur: .62, hits: [{ t: .22, r: 2.9, arc: 170, dmg: 4, kb: 3 }], go: [[.08, .24, 2.4]], next: 'a4', open: .36, anim: 'spA3' },
    a4: { dur: .84, hits: [{ t: .3, r: 3.5, arc: 36, dmg: 7.5, kb: 8.5 }], go: [[0, .14, -1.6], [.2, .36, 10]], anim: 'spA4' },
    cs: { dur: .86, hits: [{ t: .14, r: 2.7, arc: 60, dmg: 13, kb: 6, thru: .3 }], go: [[.1, .44, 13]], full: 1.5, anim: 'spCs' },
    ja: { dur: .74, fall: 17, hits: [{ t: .1, land: 1, r: 1.8, arc: 360, dmg: 5, kb: 1.5, stg: .55 }], go: [[0, .1, 8]], next: 'a2', open: .32, gnd: 1, anim: 'spJa' },
    ra: { dur: .62, hits: [{ t: .1, r: 2.7, arc: 60, dmg: 8.5, kb: 4.5, thru: .22 }], go: [[0, .34, 12]], anim: 'spRa' },
    mel: { dur: .46, hits: [{ t: .13, r: 1.5, arc: 130, dmg: 4, kb: 6.4 }], go: [[.04, .14, 3]], next: 'a1', open: .3, anim: 'spMel' },
    sw: { dur: .6, hits: [{ t: .12, r: 2.1, arc: 360, dmg: 2.8, kb: 7, cw: .5 }, { t: .3, r: 2.1, arc: 360, dmg: 2.8, kb: 8 }], par: [.03, .42], sta: 14, anim: 'spSw' },
  },
  // ハンマー：横ふり → 返し → 振り下ろし（ぺちゃんこ）。ため：頭が大きくなって、目の前を広くたたきつぶす。ja：頭から落ちて輪の衝撃波。ra：ハンマーに引っぱられて1回転。bt：弾を打ち返す（武器ボタン。bat の間だけ）
  // flat：当たった相手を ぺちゃんこにする（FLAT 秒。平らになって動きが遅い）
  hammer: {
    a1: { dur: 1.08, hits: [{ t: .44, r: 2.4, arc: 150, dmg: 24, kb: 5.5 }], go: [[0, .36, 1.2], [.36, .54, 3.4]], armor: [.14, .54], next: 'a2', open: .66, anim: 'hA1' },
    a2: { dur: 1.02, hits: [{ t: .36, r: 2.4, arc: 150, dmg: 21.5, kb: 5.5 }], go: [[0, .28, 1.4], [.28, .46, 3.4]], armor: [.08, .46], next: 'a3', open: .58, anim: 'hA2' },
    a3: { dur: 1.34, hits: [{ t: .52, r: 2.35, arc: 100, dmg: 29, kb: 3, flat: 1 }], go: [[0, .4, 1.6], [.4, .54, 4]], armor: [.1, .62], anim: 'hA3', hop: .5 },
    cs: { dur: 1.16, hits: [{ t: .26, r: 2.5, arc: 130, dmg: 25, kb: 4, flat: 1 }], go: [[0, .26, 4]], full: 1.42, fullR: 1.25, armor: [0, .4], anim: 'hCs' },
    ja: { dur: .95, fall: 20, hits: [{ t: .12, land: 1, r: 2.5, arc: 360, dmg: 13, kb: 1.5, stg: .85 }], go: [[0, .1, 6]], next: 'a2', open: .46, gnd: 1, anim: 'hJa' },
    ra: { dur: 1.0, hits: [{ t: .24, r: 2.45, arc: 360, dmg: 21.5, kb: 9.5 }], go: [[0, .42, 8]], armor: [0, .42], anim: 'hRa' },
    bt: { dur: .66, hits: [{ t: .15, r: 2.0, arc: 150, dmg: 6.5, kb: 8 }], bat: [.05, .3], sta: 10, anim: 'hBt' },
  },
  // 魔法の杖：短く押すと小さい火花（弱い）。長押しで魔法を練って、はなすと飛ばす（cs。大きさは ORB の段）。near より近いと杖でたたく（mel）。ja：ふわっと浮く（float 秒。練った玉があれば撃てる）
  // ra：杖に乗ってすべる体当たり。wp：ワープ（スキルボタン。warp は消える時刻。練った玉は消えない）
  staff: {
    a1: { dur: .4, hits: [{ t: .1, r: 11, shot: 'm', dmg: 2.5, kb: .8, cw: .34, nf: 1 }], next: 'a2', open: .28, walk: .6, anim: 'wA1' },
    a2: { dur: .4, hits: [{ t: .1, r: 11, shot: 'm', dmg: 2.5, kb: .8, cw: .34, nf: 1 }], next: 'a3', open: .28, walk: .6, anim: 'wA2' },
    a3: { dur: .52, hits: [{ t: .12, r: 11, shot: 'm', dmg: 2.5, kb: .8, cw: .34, nf: 1 }, { t: .21, r: 11, shot: 'm', dmg: 2.5, kb: 3, cw: .34 }], walk: .4, anim: 'wA3' },
    cs: { dur: .56, hits: [{ t: .13, r: 14, orb: 1 }], go: [[.13, .3, -3]], anim: 'wCs' },
    ja: { dur: .7, hits: [{ t: .12, r: 11, orb: 1, shot: 'm', dmg: 2.3, kb: .8, cw: .34, nf: 1 }, { t: .26, r: 11, shot: 'm', dmg: 2.3, kb: .8, cw: .34, nf: 1 }, { t: .4, r: 11, shot: 'm', dmg: 2.3, kb: 2, cw: .34 }], float: .55, walk: .5, anim: 'wJa' },
    ra: { dur: .86, hits: [{ t: .1, r: 1.35, arc: 200, dmg: 10.5, kb: 7, thru: .42 }], go: [[0, .1, 9], [.1, .52, 13], [.52, .66, 5]], anim: 'wRa' },
    mel: { dur: .56, hits: [{ t: .16, r: 2.2, arc: 130, dmg: 9, kb: 8.5 }], go: [[0, .16, 2.5]], anim: 'wMel' },
    wp: { dur: .3, hits: [{ t: .1, r: 0, warp: 1 }], sta: 20, anim: 'wWp' },
  },
  // パチンコ：ビー玉を1発ずつ（mb は MB の玉の種類。数字はそちら）。3発目は強い玉。cs：引くほど速く強い（ためきりは つらぬく）。mel：ゴムではたく
  // ja：真下に撃って、もう一度はね上がる（hop。空中で1回だけ。2回目は ななめ下へ撃つだけ）。ra：前転してから1発。fl：自分を玉にして飛ぶ（武器ボタン。fling 飛び出す時刻・air 着地で終わる）
  sling: {
    a1: { dur: .46, hits: [{ t: .11, r: 12, mb: 'n' }], next: 'a2', open: .3, walk: .55, anim: 'lA1' },
    a2: { dur: .46, hits: [{ t: .11, r: 12, mb: 'n' }], next: 'a3', open: .3, walk: .55, anim: 'lA2' },
    a3: { dur: .7, hits: [{ t: .22, r: 12, mb: 's' }], walk: .25, go: [[.22, .34, -2.5]], anim: 'lA3' },
    cs: { dur: .5, hits: [{ t: .03, r: 14, mb: 'c' }], walk: .3, anim: 'lCs' },
    ja: { dur: .5, hits: [{ t: .1, r: 6, mb: 'd' }], hop: 9, walk: .6, anim: 'lJa' },
    ra: { dur: .86, hits: [{ t: .46, r: 12, mb: 's' }], go: [[0, .36, 10.5], [.36, .44, 3]], anim: 'lRa' },
    mel: { dur: .56, hits: [{ t: .17, r: 2.0, arc: 120, dmg: 6.5, kb: 8 }], go: [[0, .17, 2.2]], anim: 'lMel' },
    fl: { dur: 1.1, hits: [{ t: .2, r: 0, fling: 1 }, { t: .22, r: 1.05, arc: 360, dmg: 11, kb: 8.5, thru: .6 }], go: [[.2, .95, 12]], air: .34, sta: 24, anim: 'lFl' },
  },
};
window.ArmsKit = function (C) {
  const { THREE, TF, scene, V3, rnd, pick, clamp, ease, groundAt, insideSolid, hitList, xr, topOf, midOf, ally, applyHit, ELEM, GAUGE, GIM, sfx, shake, sparks, puff, dmgText, fxBill, IMP, G2, clock, powTag, netEvent, SPK, buildWeapon, projs, rollElem } = C;
  const { sin, cos, PI, hypot, max, min } = Math, mix = (a, b, t) => a + (b - a) * t;

  // ===== 数字 =====
  // 槍：tip 穂先が当たる距離（相手の体の手前まで。これより遠いと強い）・tk その倍率・near これより近いと弱い・nk その倍率・push これより近い相手には、突きの前に柄で押し返す
  const SPR = { tip: 2.15, tk: 1.25, near: 1.25, nk: .55, push: 1.35, par: 2.3 };

  // ===== 構え =====
  const BD0 = { cx: 0, hx: 0, cz: 0, hz: 0, fz0: 0, fz1: 0, fx: 0, spin: 0, lean: 0, dsq: 0, gb: 0, push: 0, hop: 0, keyed: false, spinD: false };
  // 槍：右足を引いて半身になり、柄を体の右から左前へななめに通して、穂先を相手へ向ける
  const two = {
    spear: {
      idle: { gx: -.27, gy: .6, gz: .61, yw: .5, pt: -.62, rl: .5, tz: 0, hb: 0, bo: 0, lw: 0, lhx: .42, lhy: .5, lhz: .42, lp: 0, sl: .1, h0: 0, h1: -.05, spin: -.3, fz0: -.07, fz1: .07 },
      charge: { gx: -.2, gy: .62, gz: .52, yw: .82, pt: -.06, rl: 1.2, sl: -.5, h0: .22, h1: .1, spin: -.8, lean: .06, dsq: -.2, cx: .12, hx: -.12, fz0: -.16, fz1: .18, fx: .05 },
      rush: { gx: -.17, gy: .6, gz: .62, yw: .6, pt: -.1, rl: 1.2, sl: -.1, spin: -.42, lean: .42, dsq: -.08 },
      hold: 0,
    },
    // ハンマー：頭を右の肩の上にかついで、両手で柄をにぎる
    hammer: {
      idle: { gx: -.2, gy: .62, gz: .58, yw: 0, pt: -2.05, rl: 0, tz: .72, hb: 0, bo: 0, lw: 0, lhx: .42, lhy: .5, lhz: .42, lp: 0, sl: 0, h0: 0, h1: 0, spin: -.2, fz0: -.06, fz1: .07, fx: .03 },
      charge: { gx: -.22, gy: .66, gz: .5, yw: 0, pt: -2.45, rl: 0, tz: .62, spin: -.62, lean: -.12, dsq: -.16, cx: -.12, hx: -.04, fz0: -.16, fz1: .16, fx: .08 },
      rush: { gx: -.3, gy: .56, gz: .3, yw: -2.3, pt: .05, rl: PI / 2, tz: 0, spin: -.35, lean: .4, dsq: -.06, cx: .1, hx: -.2 },
      hold: 0,
    },
    // 魔法の杖：右手で杖を立てて持つ（結晶が上）。左のヒレは空いている（練るときは玉へかざす）
    staff: {
      idle: { gx: -.5, gy: .62, gz: .4, yw: -.1, pt: -1.36, rl: 0, tz: 0, hb: 0, bo: 0, lw: 1, lhx: .56, lhy: .5, lhz: .22, lp: 0, sl: .2, h0: 0, h1: 0, spin: -.12, fz0: -.03, fz1: .05 },
      charge: { gx: -.3, gy: .7, gz: .66, yw: -.12, pt: -1.02, rl: 0, sl: .06, lw: 1, lhx: .36, lhy: .98, lhz: .7, spin: -.22, lean: -.08, dsq: -.08, cx: -.1, hx: -.1, fz0: -.12, fz1: .14, fx: .05 },
      rush: { gx: -.3, gy: .6, gz: .6, yw: 0, pt: -.7, lean: .42, dsq: -.08 },
      hold: 0,
    },
    // パチンコ：左手で柄を持って前へ出し、右手で玉受けを引く（体は右へ向けて、左の肩を相手へ）。pt は -π/2 で まっすぐ立つ（小さくすると上をねらう）
    //   pl 玉受けを引いた長さ・hr 右手の位置（引いた長さで書く。撃ったあとは玉受けとはなれる）・wd ゴムを左右へ広げる・rw 右手を体の座標の点 rhx rhy rhz へ
    sling: {
      idle: { gx: .56, gy: .66, gz: .58, yw: -.1, pt: -1.3, rl: -PI / 2, tz: -.16, lw: 0, pl: .03, hr: .05, wd: 0, rw: 1, rhx: -.6, rhy: .58, rhz: .34, spin: .06, fz0: -.05, fz1: .1 },
      charge: { gx: .42, gy: .7, gz: .8, yw: .74, pt: -1.55, tz: 0, rw: 0, pl: .3, hr: .3, spin: -.74, lean: -.04, dsq: -.08, cx: -.06, fz0: -.1, fz1: .16, fx: .05 },
      rush: { gx: .54, gy: .56, gz: .62, yw: -.1, pt: -1.1, spin: .04, lean: .36 },
      hold: 0,
    },
  };

  // ===== 技の動き =====
  // F：[[時刻, { 値 }], …]。書かなかった値は前のコマのまま。始めは技が始まったときの姿勢、終わりは構え（idle）
  function seq(base, F, d) {
    const K = {}, B = Object.assign({ cx: 0, hx: 0, cz: 0, hz: 0, fz0: 0, fz1: 0, fx: 0, spin: 0, lean: 0, dsq: 0, hop: 0 }, base), ks = new Set(); for (const [, v] of F) for (const k in v) ks.add(k);
    for (const k of ks) { const L = [[0, null]]; let last = null; for (const [t, v] of F) if (v[k] !== undefined) { if (last !== null && last !== v[k]) { /* つづき */ } L.push([t, v[k]]); last = v[k]; } L.push([d, B[k] === undefined ? 0 : B[k]]); K[k] = L; }
    return K;
  }
  const S = two.spear.idle, H = two.hammer.idle, W = two.staff.idle, L0 = two.sling.idle, R9 = PI / 2;
  const anims = {
    // 突き：腰を右へひねって柄を引く → 腰をもどしながら一直線に突き出す（穂先まで いっぱいにのばして一瞬止める）→ 引きもどす
    //   pt は体の前かがみ（lean）の分だけ上へ向けて、穂先をまっすぐ（少し上へ）走らせる
    spA1: (h, d) => seq(S, [
      [h - .05, { spin: -.86, yw: .84, pt: -.04, gx: -.28, gy: .68, gz: .5, sl: -.42, rl: R9, h0: .16, h1: .02, lean: -.06, dsq: -.12, cx: -.06, hx: 0, fz0: -.12, fz1: .16 }],
      [h + .015, { spin: .2, yw: -.14, pt: -.3, gx: -.25, gy: .74, gz: .72, sl: .54, h0: -.02, h1: -.24, lean: .24, dsq: .03, cx: .16, hx: -.14, fz0: -.22, fz1: .28 }],
      [h + .08, { spin: .24, yw: -.18, gz: .74, sl: .58, lean: .26, pt: -.32 }],
      [h + .2, { spin: -.3, yw: .4, gz: .62, sl: .06, h0: 0, h1: -.05, lean: .06, dsq: -.03, cx: .04, hx: 0, fz0: -.1, fz1: .12, pt: -.34, rl: R9 }]], d),
    // 2回目の突き：左手をはなし、右手1本で肩から遠くへ突く（左のヒレはうしろへ振って つり合いをとる）
    spA2: (h, d) => seq(S, [
      [h - .05, { spin: -.95, yw: .95, pt: .0, gx: -.32, gy: .74, gz: .44, sl: -.36, rl: R9, h0: .16, h1: 0, lw: 0, lean: .02, dsq: -.16, cx: .04, hx: -.06, fz0: -.1, fz1: .12 }],
      [h + .015, { spin: .5, yw: -.44, pt: -.34, gx: -.3, gy: .84, gz: .74, sl: .54, h0: .02, lw: 1, lhx: .66, lhy: .66, lhz: -.02, lean: .26, dsq: .05, cx: .12, cz: .06, hx: -.18, fz0: .16, fz1: -.12 }],
      [h + .08, { spin: .56, yw: -.5, gz: .76, sl: .58 }],
      [h + .2, { spin: -.1, yw: .3, gz: .62, sl: .06, h0: 0, h1: -.05, lw: 0, lean: .08, dsq: -.03, cx: .02, cz: 0, hx: 0, fz0: 0, fz1: .04, pt: -.4 }]], d),
    // 横なぎ：右うしろへ大きく引いて、腰から左へ振りぬく（刃を横に寝かせる）
    spA3: (h, d) => seq(S, [
      [h - .07, { spin: -1.15, yw: -.5, pt: -.1, gx: -.2, gy: .62, gz: .62, sl: .1, rl: 0, h0: .1, h1: -.04, lw: 0, lean: .04, dsq: -.14, cx: .06, cz: -.12, hz: .1, fz0: -.16, fz1: .12 }],
      [h + .06, { spin: .85, yw: .7, pt: -.12, gx: .0, gy: .68, gz: .68, sl: .34, h0: .02, h1: -.14, lean: .14, dsq: -.02, cx: .1, cz: .14, hz: -.1, fz0: .16, fz1: -.04 }],
      [h + .15, { spin: 1.12, yw: 1.0, gx: .06, cz: .1 }],
      [h + .3, { spin: .3, yw: .7, pt: -.34, gx: -.12, gy: .62, gz: .62, sl: .1, h0: 0, h1: -.05, lean: .05, cx: 0, cz: 0, hz: 0, fz0: .02, fz1: 0, rl: .3 }]], d),
    // 踏みこみ突き：うしろへ体を引いてためる → 大きく踏みこみ、体ごと槍になって突く（左のヒレは うしろへ）
    spA4: (h, d) => seq(S, [
      [h - .14, { spin: -1.0, yw: 1.0, pt: .1, gx: -.3, gy: .68, gz: .46, sl: -.55, rl: R9, h0: .24, h1: .1, lw: 0, lean: -.22, dsq: -.22, cx: -.18, hx: .06, fz0: -.26, fz1: .08, hop: 0 }],
      [h - .05, { spin: -.92, sl: -.58, lean: -.12, dsq: -.24, pt: 0 }],
      [h + .02, { spin: .55, yw: -.52, pt: -.52, gx: -.3, gy: .84, gz: .76, sl: .62, h0: -.02, lw: 1, lhx: .7, lhy: .6, lhz: -.14, lean: .44, dsq: .05, cx: .22, hx: -.32, fz0: .3, fz1: -.34 }],
      [h + .17, { spin: .6, yw: -.56, sl: .66, lean: .46, pt: -.54 }],
      [h + .34, { spin: 0, yw: .2, pt: -.4, gz: .62, sl: .1, h0: 0, h1: -.05, lw: 0, lean: .1, dsq: -.06, cx: .05, hx: 0, fz0: .06, fz1: 0 }]], d),
    // ため：体を低くして、槍を前へのばしたまま突き進む（槍をねじりながら）
    spCs: (h, d) => seq(S, [
      [h - .02, { spin: .3, yw: -.26, pt: -.6, gx: -.24, gy: .68, gz: .76, sl: .6, rl: R9, h0: -.06, h1: -.26, lean: .54, dsq: -.12, cx: .2, hx: -.36, fz0: -.36, fz1: .3 }],
      [h + .32, { spin: .34, yw: -.3, sl: .64, lean: .58, pt: -.64, dsq: -.12, rl: R9 + PI * 2 }],
      [h + .44, { lean: .1, pt: -.16, dsq: -.18, sl: .5, cx: .1, hx: -.1, fz0: -.2, fz1: .3 }],
      [h + .56, { spin: -.1, yw: .2, pt: -.4, gz: .62, sl: .1, h0: 0, h1: -.05, lean: .04, dsq: -.06, cx: 0, hx: 0, fz0: -.1, fz1: .1, rl: S.rl + PI * 2 }]], d),
    // ジャンプ攻撃：槍を真下へ向けて両手でつかみ、体重をのせて突き刺す → 引きぬく
    spJa: (h, d) => seq(S, [
      [h - .03, { spin: 0, yw: 0, pt: 1.3, gx: -.06, gy: 1.0, gz: .56, sl: -.35, rl: R9, h0: .3, h1: .08, lean: .16, dsq: .1, cx: .2, hx: .1, fz0: .1, fz1: .1 }],
      [h + .05, { pt: 1.1, gy: .72, sl: -.5, lean: .34, dsq: -.26, cx: .3, hx: .05, fz0: -.1, fz1: -.1, fx: .1 }],
      [h + .3, { gy: .76, dsq: -.2 }],
      [h + .42, { gy: .9, pt: .7, sl: -.2, dsq: 0, lean: .05, cx: 0 }]], d),
    // ダッシュ攻撃：走りぬけながら突く
    spRa: (h, d) => seq(S, [
      [h - .02, { spin: .16, yw: -.12, pt: -.46, gx: -.25, gy: .7, gz: .74, sl: .56, rl: R9, h0: -.04, h1: -.24, lean: .42, dsq: -.08, cx: .14, hx: -.26, fz0: -.3, fz1: .26 }],
      [h + .24, { sl: .6, lean: .44, pt: -.48 }],
      [h + .36, { spin: -.1, yw: .24, pt: -.2, gz: .64, sl: .1, h0: 0, h1: -.05, lean: 0, dsq: -.14, cx: 0, hx: 0, fz0: -.1, fz1: .2 }]], d),
    // 柄で押し返す：柄を横にして、両手で前へ突き出す
    spMel: (h, d) => seq(S, [
      [h - .05, { spin: -.2, yw: 1.25, pt: -.3, gx: -.04, gy: .66, gz: .52, sl: -.32, rl: 0, h0: -.02, h1: .02, lean: -.1, dsq: -.12, cx: -.1, fz0: -.12, fz1: .1 }],
      [h + .02, { spin: .06, yw: 1.45, pt: -.34, gx: -.02, gy: .74, gz: .84, sl: -.32, lean: .26, dsq: .04, cx: .16, hx: -.12, fz0: .1, fz1: .2 }],
      [h + .1, { gz: .86, lean: .28 }],
      [h + .22, { spin: -.24, yw: .7, pt: -.5, gx: -.2, gy: .62, gz: .62, sl: .1, h0: 0, h1: -.05, lean: .04, dsq: 0, cx: 0, hx: 0, fz0: 0, fz1: .06, rl: S.rl }]], d),
    // はらい：体ごと1回転して、柄と穂先でまわりを払う
    spSw: (h, d) => seq(S, [
      [.04, { spin: -.5, yw: -.7, pt: -.1, gx: -.1, gy: .68, gz: .62, sl: -.16, rl: 0, h0: .02, h1: 0, lean: .05, dsq: -.12, fx: .06 }],
      [.4, { spin: PI * 2 + .3, yw: .3, pt: -.06, gx: -.06, gy: .72, gz: .66, sl: .1, lean: .1, dsq: -.04 }],
      [.48, { spin: PI * 2 + .1, lean: .02 }],
      [d - .01, { spin: PI * 2 + S.spin }]], d),
    // ----- ハンマー（頭が重い：先に体が動き、頭はおくれてついてくる。当たったあとは頭に体が引っぱられる） -----
    // 横ふり：右うしろの低い所へ引きずるように引く → 腰から左へ振りぬく → 頭に引っぱられて体が左へ流れる
    hA1: (h, d) => seq(H, [
      [h - .2, { spin: -1.1, yw: -1.35, pt: .02, gx: -.24, gy: .58, gz: .5, rl: R9, tz: 0, lean: .04, dsq: -.2, cx: .08, cz: -.16, hz: .12, hx: -.06, fz0: -.2, fz1: .14, fx: .08 }],
      [h - .07, { spin: -.72, yw: -1.6, dsq: -.16, lean: .08, fz1: .2 }],
      [h + .03, { spin: .72, yw: .1, pt: -.14, gx: 0, gy: .66, gz: .72, lean: .16, dsq: 0, cx: .1, cz: .14, hz: -.08, fz0: .16, fz1: .06 }],
      [h + .13, { spin: 1.25, yw: 1.0, gx: .12, gz: .66, cz: .22, lean: .1 }],
      [h + .26, { spin: 1.36, yw: 1.3, gx: .16, pt: -.05, gz: .6, dsq: -.06, cz: .16 }],
      [h + .42, { spin: .6, yw: .9, gx: .02, pt: -.6, gz: .6, cx: 0, cz: 0, hz: 0, hx: 0, lean: 0, dsq: -.04, fz0: .04, fz1: .02, fx: .04 }]], d),
    // 返し：左に流れた頭を、腰を入れて右へ振りもどす
    hA2: (h, d) => seq(H, [
      [h - .15, { spin: 1.3, yw: 1.5, pt: .02, gx: .2, gy: .58, gz: .48, rl: -R9, tz: 0, lean: .04, dsq: -.22, cx: .08, cz: .16, hz: -.12, fz0: .16, fz1: -.16, fx: .08 }],
      [h - .06, { spin: .9, yw: 1.55, lean: .1 }],
      [h + .03, { spin: -.6, yw: .0, pt: -.14, gx: -.02, gy: .68, gz: .72, lean: .16, dsq: .0, cx: .1, cz: -.14, hz: .08, fz0: .04, fz1: .18 }],
      [h + .13, { spin: -1.15, yw: -.9, gx: -.14, gz: .66, cz: -.2, lean: .08 }],
      [h + .26, { spin: -1.26, yw: -1.2, gx: -.2, pt: -.1, gz: .58, dsq: -.06, cz: -.14 }],
      [h + .4, { spin: -.7, yw: -.6, pt: -1.0, tz: .4, rl: -.3, cx: 0, cz: 0, hz: 0, lean: -.02, dsq: -.03, fz0: 0, fz1: .04, fx: .03 }]], d),
    // 振り下ろし：のび上がって頭の真上へ → 跳んで、体を折りながら床までたたきつける → 頭が床に残って、体がはねる
    hA3: (h, d) => seq(H, [
      [h - .3, { spin: -.3, yw: 0, pt: -1.9, gx: -.08, gy: .7, gz: .5, rl: 0, tz: .1, lean: .1, dsq: -.26, cx: .1, hx: 0, cz: 0, fz0: -.1, fz1: .12, fx: .08 }],
      [h - .1, { spin: 0, pt: -2.55, gx: 0, gy: 1.2, gz: .34, tz: 0, lean: -.26, dsq: .14, cx: -.3, hx: -.14, fz0: -.14, fz1: -.06 }],
      [h - .03, { pt: -1.7, gy: 1.16, gz: .5, lean: -.06, cx: -.1 }],
      [h + .03, { pt: -.24, gy: .68, gz: .74, lean: .32, dsq: -.24, cx: .3, hx: -.06, fz0: .2, fz1: .2, fx: .14 }],
      [h + .1, { pt: -.22, gy: .68, dsq: -.3, lean: .34 }],
      [h + .18, { dsq: -.12, gy: .6, lean: .26 }],
      [h + .4, { dsq: -.16, lean: .22, gy: .6, pt: -.04 }],
      [h + .58, { spin: -.1, pt: -1.2, gy: .66, gz: .56, tz: .4, lean: -.04, dsq: .02, cx: -.06, hx: 0, fz0: 0, fz1: .06, fx: .04 }]], d),
    // ため：大きくなった頭を、体を弓なりにして持ち上げ → 前へ倒れこむようにたたきつける
    hCs: (h, d) => seq(H, [
      [h - .07, { spin: 0, yw: 0, pt: -2.35, gx: -.02, gy: 1.18, gz: .38, rl: 0, tz: 0, lean: -.3, dsq: .16, cx: -.34, hx: -.14, fz0: -.1, fz1: .04, fx: .1, hop: .25 }],
      [h + .03, { pt: -.52, gy: .74, gz: .8, lean: .36, dsq: -.26, cx: .32, hx: -.1, fz0: .24, fz1: .2, fx: .16, hop: 0 }],
      [h + .12, { dsq: -.34, pt: -.56, lean: .4 }],
      [h + .22, { dsq: -.12, lean: .28, pt: -.36 }],
      [h + .5, { dsq: -.16, lean: .24, pt: -.3, gy: .68 }],
      [h + .68, { pt: -1.2, gy: .66, gz: .56, tz: .4, lean: -.06, dsq: .02, cx: -.06, hx: 0, fz0: 0, fz1: .06, fx: .04 }]], d),
    // ジャンプ攻撃：頭から落ちる。体はさかさに近く、足が上に上がる → 床にめりこんで、体がポンとはねてもどる
    hJa: (h, d) => seq(H, [
      [h - .05, { spin: 0, yw: 0, pt: .72, gx: 0, gy: .92, gz: .62, rl: 0, tz: 0, lean: .95, dsq: .1, cx: .2, hx: .1, fz0: -.2, fz1: -.2, hop: .1 }],
      [h + .05, { pt: .5, gy: .8, gz: .66, lean: .78, dsq: -.28, cx: .3, hx: 0, fz0: -.24, fz1: -.24, fx: .12, hop: .05 }],
      [h + .15, { dsq: .06, lean: .6, hop: .26 }],
      [h + .32, { dsq: -.18, lean: .3, pt: .2, hop: 0, fz0: .06, fz1: .06 }],
      [h + .5, { lean: .16, dsq: -.1 }]], d),
    // ダッシュ攻撃：止まれないハンマーに体ごと振り回されて、1回転する（体はうしろへ反って つり合いをとる）
    hRa: (h, d) => seq(H, [
      [.05, { spin: -.7, yw: -.7, pt: -.05, gx: -.1, gy: .62, gz: .66, rl: R9, tz: 0, lean: .1, dsq: -.16, cz: -.1, fx: .08, fz0: -.1, fz1: .14 }],
      [h, { spin: 1.2, yw: -.3, pt: -.1, gx: 0, gy: .7, gz: .74, lean: -.2, dsq: -.02, cx: -.12, cz: 0, hop: .14 }],
      [h + .28, { spin: PI * 2 + .2, yw: .35, pt: -.06, lean: -.22, hop: .06 }],
      [h + .4, { spin: PI * 2 + .95, yw: .7, gx: .1, gz: .66, lean: .06, dsq: -.16, cx: .08, cz: .16, hop: 0, fz0: .1, fz1: 0 }],
      [h + .54, { spin: PI * 2 + .9, yw: .8, dsq: -.1 }],
      [d - .01, { spin: PI * 2 + H.spin }]], d),
    // 打ち返し：野球のバットのように。左足を上げてためて、踏みこんで水平に振る
    hBt: (h, d) => seq(H, [
      [h - .09, { spin: -1.0, yw: -1.1, pt: -.9, gx: -.24, gy: .78, gz: .46, rl: R9, tz: 0, lean: -.1, dsq: .02, cx: -.06, cz: -.1, hz: .1, fz0: -.1, fz1: .24 }],
      [h, { spin: .3, yw: -.1, pt: -.2, gx: 0, gy: .78, gz: .74, lean: .12, dsq: -.06, cx: .06, cz: .1, hz: 0, fz0: .02, fz1: .26 }],
      [h + .08, { spin: 1.1, yw: 1.0, gx: .1, gz: .68 }],
      [h + .2, { spin: 1.3, yw: 1.35, pt: -.35, gx: .14, gz: .6, cz: .14 }],
      [h + .34, { spin: .4, yw: .7, pt: -.9, gx: 0, tz: .2, cz: 0, cx: 0, lean: 0, dsq: 0, fz0: 0, fz1: .06 }]], d),
    // 積み木打ち：床をドンとたたいて積み木を3つ出す → 腰を入れて横に打つ
    hBlocks: (h, d, K) => seq(H, [
      [h - .08, { spin: -.1, yw: 0, pt: -2.2, gx: -.04, gy: 1.0, gz: .42, rl: 0, tz: 0, lean: -.12, dsq: .06, cx: -.16, fz0: -.06, fz1: .08, fx: .08 }],
      [h, { pt: .2, gy: .62, gz: .7, lean: .24, dsq: -.22, cx: .2, hx: -.14 }],
      [h + .08, { dsq: -.12 }],
      [K.go - .09, { spin: -1.15, yw: -1.35, pt: -.05, gx: -.24, gy: .6, gz: .5, rl: R9, lean: .06, dsq: -.16, cx: .06, cz: -.14, hz: .1, hx: 0, fz0: -.16, fz1: .24 }],
      [K.go + .02, { spin: .6, yw: .1, pt: -.14, gx: 0, gy: .68, gz: .74, lean: .16, dsq: 0, cx: .1, cz: .12, hz: 0, fz0: .1, fz1: .16 }],
      [K.go + .13, { spin: 1.3, yw: 1.15, gx: .14, gz: .64, cz: .2 }],
      [K.go + .26, { spin: 1.34, yw: 1.3 }],
      [d - .12, { spin: .2, yw: .5, pt: -1.2, tz: .4, rl: .4, cx: 0, cz: 0, lean: 0, dsq: 0, fz0: 0, fz1: .04 }]], d),
    // ----- 魔法の杖（手首と体のしなりで、結晶の先から魔法を出す） -----
    // 火花：立てた杖の先を、前へ短くふる
    wA1: (h, d) => seq(W, [
      [h - .04, { spin: -.34, pt: -1.5, gx: -.42, gy: .72, gz: .46, sl: .1, lean: -.06, cx: -.08, dsq: -.04 }],
      [h + .01, { spin: .18, yw: -.1, pt: -.5, gx: -.3, gy: .78, gz: .72, sl: .12, lean: .1, cx: .08, hx: -.06, dsq: .02, lhx: .6, lhy: .62, lhz: -.02 }],
      [h + .08, { pt: -.62 }]], d),
    // 2回目：左から右へ払うようにふる
    wA2: (h, d) => seq(W, [
      [h - .04, { spin: .36, yw: .62, pt: -1.1, gx: -.16, gy: .74, gz: .62, sl: .1, cz: .08 }],
      [h + .01, { spin: -.2, yw: -.06, pt: -.46, gx: -.32, gy: .78, gz: .72, sl: .12, lean: .1, cz: -.08, cx: .06, lhx: .62, lhy: .6, lhz: .1 }],
      [h + .08, { spin: -.34, yw: -.3, pt: -.6 }]], d),
    // 3回目：体を1回ひねって、続けて2発
    wA3: (h, d) => seq(W, [
      [h - .05, { spin: -.7, yw: .3, pt: -1.55, gx: -.34, gy: .84, gz: .44, sl: .06, lean: -.14, cx: -.14, dsq: -.08, fz0: -.1, fz1: .12 }],
      [h + .01, { spin: .3, yw: -.16, pt: -.44, gx: -.28, gy: .8, gz: .74, sl: .16, lean: .14, cx: .12, hx: -.1, dsq: .03, fz0: .1, fz1: .1, lhx: .62, lhy: .66, lhz: -.1 }],
      [h + .05, { pt: -.8 }], [h + .1, { pt: -.4, spin: .36 }], [h + .2, { pt: -.6 }]], d),
    // はなす：玉を杖ごとうしろへ引いて、両手で前へ押し出す。反動で のけぞる
    wCs: (h, d) => seq(W, [
      [h - .05, { spin: -.62, yw: .3, pt: -1.5, gx: -.3, gy: .86, gz: .4, sl: .1, lean: -.2, cx: -.2, hx: -.06, dsq: -.12, lhx: .2, lhy: 1.0, lhz: .56, fz0: -.22, fz1: .16, fx: .05 }],
      [h + .01, { spin: .3, yw: -.12, pt: -.42, gx: -.26, gy: .8, gz: .78, sl: .26, lean: .26, cx: .18, hx: -.18, dsq: .04, lhx: .24, lhy: .86, lhz: .86, fz0: .1, fz1: .26 }],
      [h + .09, { lean: -.12, cx: -.1, pt: -.78, gz: .66, dsq: -.08, hx: 0, lhx: .5, lhy: .8, lhz: .5 }],
      [h + .24, { spin: 0, lean: -.02, cx: 0, pt: -1.1, dsq: -.03, fz0: -.04, fz1: .08 }]], d),
    // ジャンプ攻撃：杖を高くかかげて ふわっと浮き、足をぶらぶらさせながら撃つ
    wJa: (h, d) => seq(W, [
      [h - .05, { spin: -.3, pt: -1.6, gx: -.3, gy: 1.02, gz: .42, sl: 0, lean: -.2, cx: -.16, dsq: .06, fz0: -.2, fz1: .1 }],
      [h + .02, { spin: .16, yw: -.1, pt: -.32, gx: -.26, gy: .9, gz: .74, sl: .1, lean: .14, cx: .1, hx: .02, fz0: .16, fz1: -.14, lhx: .68, lhy: .82, lhz: .1 }],
      [h + .1, { pt: -.62, fz0: -.12, fz1: .16 }], [h + .15, { pt: -.3 }], [h + .24, { pt: -.62, fz0: .16, fz1: -.12 }], [h + .29, { pt: -.3 }], [h + .4, { pt: -.7, fz0: 0, fz1: 0, lean: .04 }]], d),
    // ダッシュ攻撃：杖に腹ばいで乗って、すべって体当たり（杖は体の下でまっすぐ前を向く）
    wRa: (h, d) => seq(W, [
      [h - .02, { spin: 0, yw: 0, pt: -1.42, gx: 0, gy: .78, gz: .57, rl: R9, sl: .1, h0: .2, h1: -.02, lw: 0, lean: 1.18, dsq: .02, hop: .5, cx: -.1, hx: -.46, fz0: -.3, fz1: -.3, fx: -.02 }],
      [h + .22, { hop: .58, cz: .06 }], [h + .42, { hop: .46, lean: 1.12, cz: 0 }],
      [h + .54, { lean: .3, hop: .1, pt: -1.0, gx: -.3, h0: 0, h1: 0, dsq: -.16, cx: .1, hx: 0, fz0: .1, fz1: .1, lw: 1 }]], d),
    // 杖でたたく：大きな結晶で、上からポカン
    wMel: (h, d) => seq(W, [
      [h - .06, { spin: -.5, yw: .12, pt: -2.2, gx: -.28, gy: 1.02, gz: .34, sl: -.1, h0: -.1, h1: -.3, lw: 0, lean: -.2, cx: -.2, dsq: .04, fz0: -.14, fz1: .1 }],
      [h + .02, { spin: .22, yw: -.12, pt: -.1, gx: -.14, gy: .74, gz: .74, sl: -.06, lean: .28, cx: .24, hx: -.1, dsq: -.1, fz0: .1, fz1: .18 }],
      [h + .08, { pt: -.22, dsq: -.04 }], [h + .24, { spin: 0, pt: -.8, gx: -.36, h0: 0, h1: 0, lw: 1, lean: .04, cx: 0, hx: 0, dsq: 0, fz0: 0, fz1: .06 }]], d),
    // ワープ：杖をだきしめて くるっと回りながら消え、回りながら出てくる
    wWp: (h, d) => seq(W, [
      [h, { spin: PI, gx: -.2, gy: .72, gz: .56, pt: -1.55, lhx: .16, lhy: .74, lhz: .58, dsq: .3, lean: 0, fx: -.03, hop: .12 }],
      [h + .1, { spin: PI * 2, dsq: .1, hop: .06 }], [d - .01, { spin: PI * 2 + W.spin }]], d),
    // 魔法陣：両手で杖をかかげて、石づきで床をドンとつく
    wCirc: (h, d) => seq(W, [
      [h - .07, { spin: 0, yw: 0, pt: -1.57, gx: -.05, gy: 1.12, gz: .54, sl: .2, h0: .08, h1: -.14, lw: 0, lean: -.14, dsq: .1, cx: -.16, hx: -.14, fz0: -.06, fz1: -.06 }],
      [h, { gy: .72, sl: .16, lean: .1, dsq: -.16, cx: .12, hx: -.04, fz0: .06, fz1: .06, fx: .07 }],
      [h + .06, { dsq: -.1 }], [h + .2, { dsq: -.06 }]], d),
    // ----- パチンコ（引いて、はなす。はなした瞬間に ゴムが前へはじけ、右手はうしろに残る） -----
    lA1: (h, d) => seq(L0, [
      [h - .03, { gx: .4, gy: .74, gz: .8, yw: .7, pt: -1.54, tz: 0, rw: 0, spin: -.7, pl: .52, hr: .52, lean: -.06, cx: -.08, dsq: -.05, fz0: -.1, fz1: .14 }],
      [h + .015, { pl: -.3, hr: .6, lean: -.02, cx: -.04, spin: -.78, yw: .76 }], [h + .05, { pl: .12, rw: 1, rhx: -.76, rhy: .94, rhz: -.12 }], [h + .09, { pl: -.08 }], [h + .14, { pl: .02, dsq: 0, spin: -.66 }], [h + .22, { hr: .05, pl: .03 }]], d),
    lA2: (h, d) => seq(L0, [
      [h - .03, { gx: .36, gy: .8, gz: .8, yw: .56, pt: -1.6, tz: 0, rw: 0, spin: -.56, pl: .52, hr: .52, lean: -.1, cx: -.1, dsq: .03, fz0: -.04, fz1: .06 }],
      [h + .015, { pl: -.3, hr: .62, lean: .02, cx: .02, spin: -.66, yw: .66, dsq: -.03 }], [h + .05, { pl: .12, rw: 1, rhx: -.8, rhy: .7, rhz: -.1 }], [h + .09, { pl: -.08 }], [h + .14, { pl: .02, dsq: 0 }], [h + .22, { hr: .05, pl: .03 }]], d),
    // 3発目：足をふんばって、体ごと大きく引く
    lA3: (h, d) => seq(L0, [
      [h - .1, { gx: .46, gy: .72, gz: .78, yw: .92, pt: -1.6, tz: 0, rw: 0, spin: -.92, pl: .62, hr: .62, lean: -.14, cx: -.16, hx: .04, dsq: -.14, fz0: -.22, fz1: .22, fx: .07 }], [h - .02, { pl: .7, hr: .7, lean: -.18, spin: -.98, yw: .98 }],
      [h + .015, { pl: -.42, hr: .78, lean: .08, cx: .1, spin: -.7, yw: .72, dsq: -.04 }], [h + .06, { pl: .18, pt: -1.72, rw: 1, rhx: -.84, rhy: 1.02, rhz: -.26 }], [h + .1, { pl: -.12 }], [h + .16, { pl: .05 }], [h + .22, { pl: 0, lean: -.02, cx: 0 }], [h + .34, { hr: .05, pl: .03, fz0: -.08, fz1: .12, fx: 0 }]], d),
    // ためを はなす
    lCs: (h, d) => seq(L0, [
      [h + .012, { gx: .42, gy: .74, gz: .84, yw: .66, pt: -1.55, tz: 0, rw: 0, spin: -.66, pl: -.46, hr: .78, lean: .1, cx: .1, dsq: -.02, fz0: -.12, fz1: .2, fx: .05 }],
      [h + .055, { pl: .2, pt: -1.78, lean: -.06, cx: -.08, rw: 1, rhx: -.84, rhy: 1.06, rhz: -.3 }], [h + .1, { pl: -.13 }], [h + .16, { pl: .05 }], [h + .24, { pl: 0, pt: -1.55, lean: -.02, cx: 0 }], [h + .34, { hr: .05, pl: .03 }]], d),
    // ジャンプ攻撃：足もとへ向けて撃ち、反動ではね上がる
    lJa: (h, d) => seq(L0, [
      [h - .03, { gx: .08, gy: .62, gz: .52, yw: 0, pt: -.3, tz: 0, rw: 0, spin: 0, pl: .36, hr: .34, lean: .34, cx: .2, hx: .16, dsq: -.12, fz0: .1, fz1: .1 }],
      [h + .015, { pl: -.4, hr: .6, dsq: .18, lean: .1, cx: 0, hx: 0, fz0: -.16, fz1: -.16 }], [h + .06, { pl: .14, rw: 1, rhx: -.8, rhy: 1.1, rhz: .1 }], [h + .12, { pl: -.05, lean: -.1, dsq: .08 }], [h + .24, { pl: .03, hr: .05, pt: -.9, gx: .3, fz0: 0, fz1: .06 }]], d),
    // ダッシュ攻撃：前転して、ひざをついて撃つ
    lRa: (h, d) => seq(L0, [
      [.05, { rol: .7, dsq: -.26, lean: .2, gx: .16, gy: .6, gz: .56, yw: .1, spin: 0, tz: 0, rw: 0, pl: .1, hr: .1, fz0: .12, fz1: .12 }], [h - .12, { rol: PI * 2 - .1, dsq: -.26 }],
      [h - .08, { rol: PI * 2, dsq: -.2, gx: .42, gy: .74, gz: .8, yw: .72, pt: -1.5, spin: -.72, pl: .58, hr: .58, lean: -.1, cx: -.1, fz0: -.2, fz1: .22, fx: .06 }],
      [h + .015, { rol: PI * 2, pl: -.4, hr: .68, lean: .06, cx: .06 }], [h + .06, { pl: .16, rw: 1, rhx: -.76, rhy: .94, rhz: -.12 }], [h + .11, { pl: -.1 }], [h + .18, { pl: .03, dsq: -.1 }], [h + .3, { rol: PI * 2, hr: .05, pl: .03 }], [d - .001, { rol: PI * 2 }]], d),
    // ゴムではたく：玉受けを引いて、相手の顔へ「ぱちん」
    lMel: (h, d) => seq(L0, [
      [h - .05, { gx: .24, gy: .82, gz: .6, yw: .5, pt: -1.8, tz: 0, rw: 0, spin: -.5, pl: .56, hr: .56, lean: -.2, cx: -.16, dsq: .04, fz0: -.14, fz1: .06 }],
      [h + .01, { gx: .14, gy: .82, gz: .9, yw: .04, pt: -1.3, spin: .1, pl: -.95, hr: .2, lean: .28, cx: .2, hx: -.1, dsq: -.06, fz0: .1, fz1: .24 }],
      [h + .07, { pl: .2 }], [h + .12, { pl: -.2 }], [h + .18, { pl: .06, lean: .1, cx: .04, rw: 1, rhx: -.74, rhy: .7, rhz: .1 }], [h + .26, { pl: .03, hr: .05 }]], d),
    // 自分を玉にする：ゴムを背中に回して うしろへ引き、丸まって前へ飛び出す（空中で くるくる回る）
    lFl: (h, d) => seq(L0, [
      [.07, { gx: 0, gy: .6, gz: .86, yw: 0, pt: -1.5, spin: 0, pl: 1.5, hr: 0, wd: .34, rw: 1, rhx: -.5, rhy: .66, rhz: .5, lean: -.1, dsq: -.12 }],
      [h - .02, { pl: 1.75, lean: -.34, cx: -.1, dsq: -.26, fz0: .12, fz1: .12, rhx: -.34, rhy: .6, rhz: .58 }],
      [h + .03, { pl: 1.0, wd: .2, dsq: .2, lean: .5, rol: .4 }], [h + .1, { pl: 0, wd: 0, dsq: -.24, lean: .1, rol: 1.6, gx: .1, gy: .5, gz: .6 }], [h + .56, { rol: PI * 4 - .5, dsq: -.24 }], [h + .64, { rol: PI * 4, dsq: -.1, lean: .1 }],
      [d - .16, { rol: PI * 4, dsq: -.06, pl: .03, hr: .05 }], [d - .001, { rol: PI * 4 }]], d),
    // ビー玉ばらまき：右手いっぱいのビー玉を、下から前へ ばらっと投げる
    lSk: (h, d) => seq(L0, [
      [h - .07, { spin: -.86, yw: .5, gx: .4, gy: .66, gz: .6, pl: .03, hr: .1, rw: 1, rhx: -.62, rhy: .42, rhz: -.1, lean: .1, cx: .12, dsq: -.16, cz: -.08, fz0: -.16, fz1: .16, fx: .05 }],
      [h + .03, { spin: .5, yw: .1, rhx: -.2, rhy: .98, rhz: .84, lean: .06, cx: -.1, hx: -.1, dsq: .06, cz: .06, fz0: .16, fz1: .06 }],
      [h + .16, { rhx: .02, rhy: 1.12, rhz: .74, spin: .62 }]], d),
    // 槍投げ：右手を高く引いて、左手でねらい、体を大きくひねって投げる。もどってきた槍を受けとる（投げている間、手は空）
    spThrow: (h, d) => seq(S, [
      [h - .1, { spin: -1.05, yw: 1.05, pt: -.02, gx: -.38, gy: 1.06, gz: .2, sl: .05, rl: R9, h0: .3, h1: 0, lw: 1, lhx: .34, lhy: 1.0, lhz: .78, lean: -.24, dsq: -.06, cx: -.2, hx: .1, fz0: -.24, fz1: .24 }],
      [h, { spin: .5, yw: -.45, pt: -.34, gx: -.34, gy: .98, gz: .66, sl: .1, lean: .34, dsq: .04, cx: .24, hx: -.2, lhx: .5, lhy: .6, lhz: .3, fz0: .1, fz1: .2 }],
      [h + .12, { spin: .7, yw: -.4, pt: .5, gy: .62, gz: .7, lean: .36 }],
      [h + .34, { spin: -.25, yw: .3, pt: -.3, gx: -.42, gy: .98, gz: .36, h0: 0, lean: -.04, dsq: -.06, cx: -.08, hx: -.06, lw: 1, lhx: .5, lhy: .62, lhz: .3, fz0: -.08, fz1: .1 }],
      [d - .05, { spin: -.25 }]], d),   // 右手を上げて、もどってくる槍を待つ（つかんだら技が終わる）
  };

  // 今の姿勢（両手で持つ種類。pose2 から）
  function pose(f, t) {
    const T = two[f.wt], P = Object.assign({}, BD0, G2.idle, T.idle), s = f.state;
    const keys = K => { P.keyed = true; const p0 = f.pose0 || {}; for (const c in K) P[c] = C.keyAt(K[c], t, p0[c] !== undefined ? p0[c] : P[c]); };
    if (s === 'attack') { const M = f.mvD(); keys(M._k || (M._k = anims[M.anim](M.hits[0].t, M.dur, M))); }
    else if (s === 'special') { keys(SPK().keysOf(f)); const v = SPK().shiver(f); P.pt += v; P.gx += v * .4; }
    else if (s === 'skill') { const K = f.SK; keys(K._k || (K._k = anims[SKA[K.kind]](K.t, K.dur, K))); }
    else if (s === 'charge') { Object.assign(P, T.charge); if (f.wt === 'staff') knPose(f, P); if (f.wt === 'sling') { const k = min(1, f.st / SLC); P.pl = P.hr = .3 + .5 * (1 - (1 - k) * (1 - k)); P.lean -= .12 * k; P.cx -= .1 * k; P.dsq -= .06 * k; P.spin -= .2 * k; P.yw += .2 * k; } if (f.chargeFull) { P.gz += sin(clock() * 70) * .012; P.pt += sin(clock() * 61) * .012; } }
    else if (s === 'rush') Object.assign(P, T.rush);
    else if (s === 'dodge') { P.dsq = -.2; P.lean = .4; }
    else if (s === 'stun') P.lean = -.4;
    else if (f.dash) P.lean = .22;
    if (f.wt === 'yoyo') YO.pose(f, P, t);
    return P;
  }
  const SKA = { lance: 'spThrow', blocks: 'hBlocks', circle: 'wCirc', marbles: 'lSk' };

  // ===== 当たりの強さ（槍の穂先） =====
  // L：相手までの距離（体の大きさを引いた）。返す物：倍率。swing から
  const REACH = new Set(['a1', 'a2', 'a3', 'a4']);
  function reach(f, L) { return f.wt !== 'spear' || !REACH.has(f.mv) ? 1 : L >= SPR.tip ? SPR.tk : L < SPR.near ? SPR.nk : 1; }

  // 穂先で当てた：相手の所に、白くするどい光と高い音（ダメージの数字は apply の方で出る）
  function tipHit(f, o) { sfx('tip', f, .9); if (f.hidden && o.hidden) return; const p = o.pos.clone().setY(midOf(o, .9)).addScaledVector(f.fwd(), -.3); fxBill(IMP.star, p, 0xffffff, .16, 1.5, false); fxBill(IMP.ring, p, 0xffc928, .2, 1.1, true); TF.shards(p, 8, TF.hex(el(f)), { v: 7, dir: f.fwd() }); }

  // ===== 見た目 =====
  const el = f => f.el === 'none' ? 'none' : f.el;
  // 光の槍：長さ1の細長いひし形（+z が先）。突きの見た目に使う
  const lanceG = () => { const v = [], ix = [], N = 6, Z = [[0, 0], [.12, .7], [.34, 1], [.62, .62], [.86, .22], [1, 0]]; for (let j = 0; j < Z.length; j++) for (let i = 0; i <= N; i++) { const a = i / N * PI * 2; v.push([cos(a) * Z[j][1], sin(a) * Z[j][1] * .62, Z[j][0], i / N, Z[j][0]]); if (i && j) { const p = (j - 1) * (N + 1) + i, q = j * (N + 1) + i; ix.push(p - 1, p, q - 1, p, q, q - 1); } } return TF.build(v, ix); };
  // 突きの光：穂先から前へ走る光の槍と、先の輪。r 届く距離・k 大きさ
  function thrustFx(f, r, k = 1) {
    if (f.hidden) return; const fw = f.fwd(), tp = f.tipPos(), y = clamp(tp.y, f.pos.y + .5, f.pos.y + 1.3), o = V3(f.pos.x + fw.x * .9, y, f.pos.z + fw.z * .9), L = r - .55;
    const m = TF.mesh(TF.geo('lanceG', lanceG), TF.mat(3, el(f), { O: .92 }), 4), sx = -.22; o.x += cos(f.yaw) * sx; o.z -= sin(f.yaw) * sx; m.rotation.y = f.yaw; m.position.copy(o);
    TF.act(m, .2, (q, t) => { const a = ease(min(1, t * 3.2)), w = .21 * k * (1 - t * t) + .001; m.scale.set(w, w, L * (.35 + .65 * a)); m.position.copy(o).addScaledVector(fw, .5 * a + t * .3); });
    TF.burst(o.clone().addScaledVector(fw, L), .42 * k, el(f), 4 + 3 * k | 0, { v: 5 * k, dir: fw, k: .8 });
  }
  // 1つの当たりごとの見た目と音（slashFx から）。kind は動きの名前
  const fx = {
    spA1: (f, r) => thrustFx(f, r), spA2: (f, r) => thrustFx(f, r),   // 振る音は game.js の swTick が、当たる少し前に鳴らす
    spA3: () => {}, spA4: (f, r) => { thrustFx(f, r, 1.6); if (!f.hidden) TF.dust(f.pos, 8, .5, 2.4); },
    spCs: (f, r) => { sfx('dash', f, .9); thrustFx(f, r + .3, 1.8); }, spRa: (f, r) => { sfx('dash', f, .7); thrustFx(f, r, 1.2); },
    spJa: (f, r) => { sfx('slam', f, .8); if (f.hidden) return; const p = f.pos.clone().addScaledVector(f.fwd(), .55); TF.shock(p, r, el(f)); TF.crackRound(p, 1.1, el(f), .7); TF.dust(p, 10, .4, 2.6); if (f.isPlayer) shake(.16); },
    spMel: f => { sfx('bash', f, .8); if (f.hidden) return; const p = f.pos.clone().add(V3(0, .85, 0)).addScaledVector(f.fwd(), 1.05); fxBill(IMP.ring, p, 0xffffff, .16, 1, true); sparks(p, 0xe8f4ff, 7, 3); },
    spSw: () => {},
    hA1: f => heavyFx(f, 1), hA2: f => heavyFx(f, 1), hBt: f => heavyFx(f, .7), hRa: f => heavyFx(f, 1.1),
    hA3: (f, r) => poundFx(f, r, 1.55, .9), hCs: (f, r) => poundFx(f, r * (f.mvLv === 2 ? 1.25 : 1), 1.75, f.mvLv === 2 ? 1.5 : 1.1),
    lFl: () => {}, lMel: f => { sfx('snap', f); sfx('bash', f, .6); if (f.hidden) return; const p = f.pos.clone().add(V3(0, .95, 0)).addScaledVector(f.fwd(), 1.7); TF.burst(p, .6, el(f), 7); }, lRa: f => { sfx('dash', f); },
    wRa: f => { sfx('dash', f); sfx('magic', f, .6); }, wMel: f => { sfx('bash', f, .8); if (f.hidden) return; const p = f.pos.clone().add(V3(0, .7, 0)).addScaledVector(f.fwd(), 1.6); TF.burst(p, .5, el(f), 6); },
    hJa: (f, r) => { if (f.hidden) return; const p = f.pos.clone().addScaledVector(f.fwd(), .9); TF.shock(p, r + .3, el(f), { h: .7 }); TF.crackRound(p, 1.5, el(f), 1); TF.debris(p, 6, 5); },
  };
  // 重い横ふり：低い風の音と、頭が通ったあとの土けむり
  function heavyFx(f, k) { if (f.hidden) return; const p = f.pos.clone().addScaledVector(f.fwd(), 1); TF.dust(p, 5 * k | 0, .6, 2.6); }
  // たたきつけ：床に輪・ひび・土けむり・かけら。d 体からの距離・k 大きさ
  function poundFx(f, r, d, k) {
    sfx('slam', f); if (k > 1) sfx('boom', f, .5 * k); if (f.hidden) return; const p = f.pos.clone().addScaledVector(f.fwd(), d); p.y = groundAt(p.x, p.z, p.y + 1);
    TF.shock(p, 1.9 * k, el(f), { h: .6 * k, life: .42 }); if (k > 1.3) TF.shock(p, 2.7 * k, el(f), { h: .9, life: .55 }); TF.crackRound(p, 1.25 * k, el(f), 1.1); TF.dust(p, 14 * k | 0, .7 * k, 3.4 * k); TF.debris(p, 5 * k | 0, 5); TF.shards(p.clone().setY(p.y + .2), 8 * k | 0, TF.hex(el(f)), { v: 5, up: 5, s: .15, grav: 16 });
    if (f.isPlayer || (C.player() && C.player().pos.distanceTo(p) < 7)) shake(.2 * k);
  }
  // ===== スキル：槍投げ =====
  // 槍がまっすぐ飛んで相手をつらぬき（行き out 秒。そのあと下へ曲がって床に刺さる）、stay 秒たつと、くるくる回りながら手元へもどる（帰りも当たる）。飛んでいる間、手の槍は見せない
  // 弾の一覧（projs）に入れて、動きは own が決める。ダメージは投げた本人の端末だけ
  const fwdOf = (y, k = 1) => V3(sin(y) * k, 0, cos(y) * k);
  function lance(f) {
    const p = f.p, K = f.SK; if (!p.wpn || f.spOut || K.kind !== 'lance') return; const g = buildWeapon(f.weapon), T = f.faceF && f.faceF.alive ? f.faceF : f.aimF && f.aimF.alive ? f.aimF : null, o = f.pos.clone().add(V3(0, 1, 0)).addScaledVector(f.fwd(), .7); o.x -= cos(f.yaw) * .2; o.z += sin(f.yaw) * .2;
    let d = f.fwd(); if (T) { const q = V3(T.pos.x, midOf(T, .85), T.pos.z).sub(o); if (q.length() < 14 && q.clone().setY(0).normalize().dot(d) > .8) d = q.normalize(); }
    g.rotation.order = 'YXZ'; g.position.copy(o); g.scale.setScalar(1.12); scene.add(g); p.wpn.visible = false;
    const pr = { g, vel: d.multiplyScalar(K.spd), owner: f, owned: f.owned, life: 9, own: lanceTick, ph: 0, t: 0, el: f.el, pk: powTag(f), set: new Set(), K, shared: true, roll: 0 }; f.spOut = pr; projs.push(pr);
    lanceFx(pr); sfx('lanceGo', f); if (!f.hidden) { TF.burst(o, .6, el(f), 8, { dir: f.fwd(), k: 1 }); TF.dust(f.pos, 6, .4, 2.4); } if (f.isPlayer) shake(.08);
  }
  // 飛んでいる槍の光：先を包む光のしずくと、うしろの帯
  function lanceFx(pr) {
    const f = pr.owner; if (f.hidden) return; const e = el(f), G = new THREE.Group(), a = TF.mesh(TF.geo('lanceG', lanceG), TF.mat(3, e, { O: .8 }), 4), b = TF.mesh(TF.geo('drop1', TF.drop1), TF.mat(2, e, { S: [4, 4], A: 10, B: .5, O: .8 }), 3); G.add(a, b); G.rotation.order = 'YXZ';
    a.position.z = -.4; b.position.z = -2.4;
    TF.act(G, 9, q => { if (pr.dead || pr.ph === 1) { q.dead = true; return; } if (pr.ph === 2) { q.dead = true; return; } G.position.copy(pr.g.position); G.rotation.set(pr.g.rotation.x, pr.g.rotation.y, 0); const u = ease(min(1, q.t / .08)); a.scale.set(.17 * u, .17 * u, 2.5); b.scale.set(.3 * u, .3 * u, 3.4 * u); });
  }
  const lanceHit = (pr, a, b, dmg, kb, r) => {   // a → b の線の近くの相手に1回ずつ
    const f = pr.owner, sx = b.x - a.x, sz = b.z - a.z, sl = sx * sx + sz * sz;
    for (const o of hitList()) {
      if (o === f || !o.alive || ally(o, f) || pr.set.has(o)) continue;
      const u = sl > 1e-8 ? clamp(((o.pos.x - a.x) * sx + (o.pos.z - a.z) * sz) / sl, 0, 1) : 1, y = a.y + (b.y - a.y) * u; if (hypot(o.pos.x - a.x - sx * u, o.pos.z - a.z - sz * u) > r + xr(o) || y < o.pos.y - .3 || y > topOf(o) + .3) continue;
      pr.set.add(o); const q = V3(o.pos.x, clamp(y, o.pos.y + .5, o.pos.y + 1.2), o.pos.z); if (!f.hidden) { TF.burst(q, .6, el(f), 8, { v: 7 }); } sfx('tip', { pos: q }, .8);
      if (pr.owned) { const e = rollElem(pr.el, 'roll'), d = dmg * (pr.el === 'none' ? 1.1 : 1), kv = V3(sx, 0, sz); if (kv.lengthSq() < 1e-6) kv.copy(f.fwd()); kv.setLength(e === 'blast' ? 12 : kb); if (applyHit(o, d, f, kv, e, .6, false, null, pr.pk)) { f.addG(GAUGE.hit); if (e === 'drain') f.heal(d * .5); } }
    }
  };
  function lanceTick(pr, dt) {
    const f = pr.owner, g = pr.g, K = pr.K, w = f.p.wpn; pr.t += dt;
    const end = c => { pr.dead = true; if (f.spOut === pr) { f.spOut = null; if (w) w.visible = true; if (c && !f.hidden) { const q = f.tipPos ? f.p.wpn.getWorldPosition(V3(0, 0, 0)) : g.position.clone(); fxBill(IMP.ring, q, 0xffffff, .16, .8, true); sparks(q, 0xffe27a, 7, 3); sfx('equip', f, .7); } } return true; };
    if (f.spOut !== pr || !f.alive || f.wt !== 'spear' || !w) { if (w && f.spOut === pr) w.visible = true; return end(false); }
    if (pr.ph === 0) {
      const a = tipOf(g); if (pr.t > K.out * .62) pr.vel.y -= 46 * dt; g.position.addScaledVector(pr.vel, dt); const h = hypot(pr.vel.x, pr.vel.z); pr.roll += dt * 22; g.rotation.set(-Math.atan2(pr.vel.y, h), Math.atan2(pr.vel.x, pr.vel.z), pr.roll);
      const b = tipOf(g);
      let hitW = false; for (let i = 1, n = Math.ceil(b.distanceTo(a) / .25); i <= n && !hitW; i++) { const q = a.clone().lerp(b, i / n); if (insideSolid(q)) { hitW = true; g.position.add(q).sub(b); b.copy(q); } }   // 1コマで動いた間の壁も見る（遅いスマホで、うすい壁をすりぬけないように）
      const n0 = pr.set.size; lanceHit(pr, a, b, K.dmg, K.kb, K.r); if (K.boom && pr.set.size > n0) { pr.t = max(pr.t, K.out * .9); pr.vel.multiplyScalar(.35).setY(-7); }   // 火柱の槍：当たった所で止まって、足もとの床へ刺さる
      if (!f.hidden && Math.random() < .8) TF.PT.put(1, b.clone().addScaledVector(pr.vel, -.05), pick(TF.hex(el(f))), V3(rnd(-1, 1), rnd(-.5, 1), rnd(-1, 1)), .3, .1, 0);
      if (hitW || b.y < groundAt(b.x, b.z, b.y + .5) + .03 || pr.t > K.out + .5) { pr.ph = 1; pr.t = 0; pr.rx = g.rotation.x; pr.ry = g.rotation.y; sfx('bash', { pos: b }, .7); if (!f.hidden) { TF.burst(b, .5, el(f), 7, { up: 3 }); TF.dust(b, 6, .2, 2.2); } if (K.boom) lanceBoom(pr, b); }
      return false;
    }
    if (pr.ph === 1) { const k = pr.t / K.stay; g.rotation.x = pr.rx + sin(pr.t * 70) * .07 * (1 - k); if (pr.t < K.stay) return false; pr.ph = 2; pr.t = 0; pr.set.clear(); sfx('swSpearH', { pos: g.position }, .8); return false; }
    // もどり：手元へ。くるくる回る
    const q = V3(f.pos.x, f.pos.y + .95, f.pos.z), d = q.sub(g.position), L = d.length(), s = K.back * min(1, .35 + pr.t * 4) * dt, a = g.position.clone(); if (L < .75 + s || pr.t > 1.6) return end(true);
    g.position.addScaledVector(d, s / L); g.rotation.set(g.rotation.x + dt * 24, Math.atan2(d.x, d.z), PI / 2, 'YXZ'); lanceHit(pr, a, g.position, K.dmg2, K.kb2, K.r + .35);
    if (!f.hidden) { g.updateMatrixWorld(); TF.ribAdd('lb' + f.slot, el(f), g.localToWorld(V3(0, 0, .7)), g.localToWorld(V3(0, 0, 1.55)), .12); }
    return false;
  }
  // 火柱：刺さった所のまわりを燃やす（本人の端末だけがダメージを決める）
  function lanceBoom(pr, b) {
    const f = pr.owner, K = pr.K, e = el(f), p = V3(b.x, groundAt(b.x, b.z, b.y + .6), b.z); sfx('boom', { pos: p }, .7); sfx('el_' + e, { pos: p });
    if (!f.hidden) { TF.pillar(p, K.boom * .5, 4.6, e, .6); TF.shock(p, K.boom * 1.15, e, { h: 1, life: .5 }); TF.crackRound(p, K.boom * .8, e, 1.3); TF.burst(p.clone().setY(p.y + .8), 1.3, e, 16, { up: 6, v: 6 }); TF.dust(p, 10, .6, 3); } const pl = C.player(); if (pl && pl.pos.distanceTo(p) < 8) shake(.2);
    if (pr.owned) for (const o of hitList()) { if (o === f || !o.alive || ally(o, f)) continue; const dx = o.pos.x - p.x, dz = o.pos.z - p.z; if (hypot(dx, dz) > K.boom + xr(o) || o.pos.y > p.y + 3 || topOf(o) < p.y - .5) continue; const kv = V3(dx, 0, dz); if (kv.lengthSq() < .01) kv.copy(f.fwd()); if (applyHit(o, K.bdmg, f, kv.setLength(K.bkb), rollElem(pr.el, 'roll'), .8, false, null, pr.pk)) f.addG(GAUGE.hit); }
  }
  const tipOf = g => { g.updateMatrixWorld(); return g.localToWorld(V3(0, 0, 1.45)); };

  // ===== スキル：積み木打ち =====
  // 床から積み木が3つ（三角・四角・円柱）とび出し、K.go 秒に打つと、扇の形に飛んで床をころがる。当たると はじけて消える
  const BLK = ['tri', 'cube', 'cyl'];
  function blocks(f) {
    const K = f.SK; if (K.kind !== 'blocks') return; const T = f.faceF && f.faceF.alive ? f.faceF : f.aimF && f.aimF.alive ? f.aimF : null; let dy = 0; if (T) { const d = hypot(T.pos.x - f.pos.x, T.pos.z - f.pos.z); dy = clamp((midOf(T, .8) - f.pos.y - .7) / max(1.5, d), -.2, .35); }
    const c = f.pos.clone().addScaledVector(f.fwd(), 1.55); sfx('slam', f, .8); if (!f.hidden) { TF.shock(c, 1.9, el(f), { h: .5 }); TF.dust(c, 12, .9, 3); TF.crackRound(c, 1.3, el(f), .9); } if (f.isPlayer) shake(.14);
    BLK.forEach((k, i) => {
      const x = (i - 1) * .82, g = C.prop(K.ice ? 'ice' : k), o = c.clone(); o.x += cos(f.yaw) * x; o.z -= sin(f.yaw) * x; o.y = groundAt(o.x, o.z, o.y + 1); g.position.copy(o); g.rotation.order = 'YXZ'; g.rotation.y = f.yaw + PI / 2 + (i - 1) * .3; g.scale.setScalar(.01); scene.add(g);
      projs.push({ g, vel: V3(0, 0, 0), owner: f, owned: f.owned, life: 9, own: blockTick, ph: 0, t: 0, i, y0: o.y, id: f.atkId, el: f.el, pk: powTag(f), set: new Set(), K, dy: K.ice ? 0 : dy, bn: K.ice || 0, shared: true, sp: V3(rnd(8, 13), rnd(-3, 3), rnd(-4, 4)) });
    });
  }
  const BS = .62;   // 積み木の大きさ
  // 氷のかたまり：床をすべる（はねない・まさつなし）。壁では はね返る（pr.bn 回）。うしろに霜の線がのこる
  function iceSlide(pr, dt) {
    const f = pr.owner, g = pr.g, K = pr.K, p = g.position, N = max(1, Math.ceil(hypot(pr.vel.x, pr.vel.z) * dt / .3)), h = dt / N;
    for (let i = 0; i < N; i++) {
      const a = p.clone(); pr.vel.y -= 26 * h; p.addScaledVector(pr.vel, h); const y = groundAt(p.x, p.z, p.y + .35) + BS * .36; if (p.y < y) { if (y - p.y > .6) return blockPop(pr, false); p.y = y; pr.vel.y = 0; }
      const q = p.clone(), A = C.fence(); C.pushOut(q, BS * .5, p.y - .1, .4); if (A) { q.x = clamp(q.x, BS * .5 - A, A - BS * .5); q.z = clamp(q.z, BS * .5 - A, A - BS * .5); } const nx = q.x - p.x, nz = q.z - p.z, nl = hypot(nx, nz);
      if (nl > 1e-4) { const d = (pr.vel.x * nx + pr.vel.z * nz) / nl; p.copy(q); if (d < 0) { if (pr.bn-- <= 0) return blockPop(pr, false); pr.vel.x -= 2 * d * nx / nl; pr.vel.z -= 2 * d * nz / nl; pr.set.clear(); pr.t = min(pr.t, K.life * .55); sfx('hitMagic', { pos: p }, .5); if (!f.hidden) TF.shards(p.clone(), 5, TF.hex('ice'), { v: 4, up: 2, s: .1 }); } }
      const n = pr.set.size; ballHit(pr, a, p, K.dmg, K.kb, K.r, .5); if (pr.set.size > n) return blockPop(pr, true);
    }
    g.rotation.y += dt * 7 * (pr.i - 1 || .6); g.rotation.x *= max(0, 1 - dt * 12);
    if (!f.hidden) { const s = hypot(pr.vel.x, pr.vel.z) || 1, w = V3(pr.vel.z / s, 0, -pr.vel.x / s).multiplyScalar(.2), c = p.clone().setY(p.y - BS * .32); TF.ribAdd('ice' + f.slot + pr.i, 'ice', c.clone().add(w), c.clone().sub(w), .3); if (Math.random() < .35) TF.dot(c, 0xc6f6ff, V3(rnd(-.8, .8), rnd(.4, 1.4), rnd(-.8, .8)), .35, .1, 0); }
    return pr.t > K.life || insideSolid(p) ? blockPop(pr, false) : false;
  }
  function blockPop(pr, hit) { const f = pr.owner, p = pr.g.position.clone(); if (pr.K.ice) { pr.dead = true; sfx('he_ice', { pos: p }, hit ? .9 : .5); if (!f.hidden) { TF.shards(p, hit ? 16 : 9, [0xffffff, 0xc6f6ff, 0x38cdf2, 0x0b4f86], { v: hit ? 7 : 4, up: 4, s: .17, grav: 16, r: .3 }); if (hit) TF.burst(p, .8, el(f), 8, { v: 7 }); } return true; } pr.dead = true; sfx('hitBlunt', { pos: p }, hit ? .8 : .4); if (!f.hidden) { TF.shards(p, hit ? 14 : 8, [[0xe4483c, 0xff8a70, 0xfff0d8], [0x3a7fe0, 0x8fc0ff, 0xfff0d8], [0xf8c02c, 0xffe48a, 0xfff0d8]][pr.i], { v: hit ? 7 : 4, up: 4, s: .2, grav: 16, r: .3 }); if (hit) TF.burst(p, .8, el(f), 8, { v: 7 }); TF.dust(p, 6, .3, 2.4); } return true; }
  function blockTick(pr, dt) {
    const f = pr.owner, g = pr.g, K = pr.K; pr.t += dt;
    if (pr.ph === 0) {   // 床から出て、うかんで待つ
      const u = min(1, pr.t / .16), h = .62 * sin(min(1, pr.t / .24) * PI * .5) + .05 * sin(pr.t * 14 + pr.i); g.scale.setScalar(BS * (u < 1 ? u * (2.2 - 1.2 * u) : 1)); g.position.y = pr.y0 + .1 + h; g.rotation.x = K.ice ? 0 : pr.t * 2 * (pr.i - 1);
      if (!f.alive || f.atkId !== pr.id && pr.t < K.go - K.t - .02 || f.state !== 'skill' && pr.t < K.go - K.t - .02) return blockPop(pr, false);
      if (pr.t < K.go - K.t) return false; const a = f.yaw + (pr.i - 1) * K.ang; pr.vel.set(sin(a) * K.spd, K.ice ? -2 : K.spd * pr.dy + 2.6, cos(a) * K.spd); pr.ph = 1; pr.t = 0;
      if (pr.i === 1) { sfx('bash', f); sfx('hitBluntH', f, .7); if (f.isPlayer) shake(.16); } if (!f.hidden) TF.burst(g.position.clone(), .75, el(f), 7, { dir: f.fwd(), k: 1, v: 7 }); return false;
    }
    if (K.ice) return iceSlide(pr, dt);
    const a = g.position.clone(); pr.vel.y -= 17 * dt; g.position.addScaledVector(pr.vel, dt); const p = g.position, y = groundAt(p.x, p.z, p.y + .5) + BS * .46; g.rotation.x += pr.sp.x * dt; g.rotation.y += pr.sp.y * dt; g.rotation.z += pr.sp.z * dt;
    if (p.y < y && pr.vel.y < 0) { if (y - p.y > .7) return blockPop(pr, false); p.y = y; pr.vel.y = -pr.vel.y * .5; pr.vel.x *= .86; pr.vel.z *= .86; sfx('block', { pos: p }); if (!f.hidden) TF.dust(p.clone().setY(y - BS * .4), 3, .2, 1.8); }
    const n = pr.set.size; ballHit(pr, a, p, K.dmg, K.kb, K.r, .5); if (pr.set.size > n) return blockPop(pr, true);
    if (!f.hidden && Math.random() < .7) TF.dot(p.clone(), TF.hex(el(f))[1 + (Math.random() * 2 | 0)], V3(rnd(-.6, .6), rnd(0, 1), rnd(-.6, .6)), .3, .14, 0);
    return pr.t > K.life || insideSolid(p) ? blockPop(pr, false) : false;
  }
  // 玉の形の物の当たり（a → b の線の近く、半径 r）。o1：1羽に当てて終わり
  function ballHit(pr, a, b, dmg, kb, r, cw = 1, x = null, all = false) {
    const f = pr.owner, sx = b.x - a.x, sz = b.z - a.z, sl = sx * sx + sz * sz;
    for (const o of hitList()) {
      if (o === f || !o.alive || ally(o, f) || pr.set.has(o)) continue; const u = sl > 1e-8 ? clamp(((o.pos.x - a.x) * sx + (o.pos.z - a.z) * sz) / sl, 0, 1) : 1, y = a.y + (b.y - a.y) * u; if (hypot(o.pos.x - a.x - sx * u, o.pos.z - a.z - sz * u) > r + xr(o) || y < o.pos.y - r * .6 || y > topOf(o) + r * .6) continue;
      pr.set.add(o); if (pr.owned) { const e = rollElem(pr.el, 'roll'), d = dmg * (pr.el === 'none' ? 1.1 : 1), kv = V3(sx, 0, sz); if (kv.lengthSq() < 1e-6) kv.copy(f.fwd()); kv.setLength(e === 'blast' ? max(12, kb) : kb); if (applyHit(o, d, f, kv, e, cw, false, x, pr.pk)) { f.addG(GAUGE.hit); if (e === 'drain') f.heal(d * .5); } } if (!all) return o;
    }
    return null;
  }

  // ===== 魔法の杖：練る・飛ばす・魔法陣・ワープ =====
  // 練る段（0 まだ・1 こぶし大・2 頭くらい・3 体くらい）。at その段になる秒（魔法陣の上は2倍・ローブは GIM の knead だけ速い）
  //   s 玉の大きさ・r 当たる大きさ・spd 速さ・turn 相手へ曲がる速さ（ラジアン/秒）・life 飛ぶ秒・boom はじけて巻きこむ半径（edge はしの威力の割合）
  const ORB = {
    at: [.45, .95, 1.65], walk: .5, jump: 8.6, keep: 1,
    1: { s: .17, r: .42, dmg: 11, kb: 4.5, spd: 17, turn: 0, life: .95, cw: .7 },
    2: { s: .32, r: .6, dmg: 21, kb: 7.5, spd: 13, turn: 1.1, life: 1.35, cw: 1 },
    3: { s: .62, r: .95, dmg: 35, kb: 11, spd: 7.6, turn: .55, life: 2.1, cw: 1, boom: 2.5, edge: .55 },
  };
  const CIRC = { r: 3.1, sec: 8, rate: 2 }, WARP = { d: 4.8, n: 16 };
  const orbLv = f => { const T = f.orbT || 0; return T >= ORB.at[2] ? 3 : T >= ORB.at[1] ? 2 : T >= ORB.at[0] ? 1 : 0; };
  // 今の大きさ（段の間は少しずつ育ち、段が上がるとポンと大きくなる）
  const orbS = T => { const A = [.06, ORB[1].s, ORB[2].s, ORB[3].s], t = [0, ...ORB.at]; for (let i = 3; i >= 0; i--) if (T >= t[i]) { if (i === 3) return A[3]; const k = (T - t[i]) / (t[i + 1] - t[i]); return A[i] + (A[i + 1] - A[i]) * .3 * k; } return .05; };
  const starG = () => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * PI * 2, r = i % 2 ? .56 : 1; return new THREE.Vector2(sin(a) * r, cos(a) * r); })), { depth: .22, bevelEnabled: true, bevelThickness: .16, bevelSize: .12, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -.11); g.computeVertexNormals(); const q = g.index ? g.toNonIndexed() : g; return q; };
  const orbStars = () => TF.join([0, 1, 2].map(i => { const g = starG(); g.scale(.17, .17, .17); g.rotateY(PI / 2); g.translate(0, (i - 1) * .22, 1.42); g.rotateY(i / 3 * PI * 2); return g; }));
  // 練った玉の形：光る玉（紺のふち）・まわる輪2本・まわる小さい星3つ。段が上がるほど、輪と星がふえる
  function orbMesh(e) {
    const g = new THREE.Group(), b = TF.ink(TF.mesh(TF.geo('ball', () => new THREE.SphereGeometry(1, 18, 12)), TF.mat(3, e, { S: [3.2, 0], A: 6 }), 4), e), rg = () => TF.mesh(TF.geo('orbR', () => { const q = new THREE.TorusGeometry(1.34, .07, 6, 36); return q; }), TF.mat(7, [TF.pal('gold')[1], TF.pal('gold')[1], TF.pal('gold')[2], TF.pal('gold')[3]], {}), 5), r1 = rg(), r2 = rg(), s = TF.mesh(TF.geo('orbS', orbStars), TF.mat(3, 'gold', { S: [1, 0] }), 5);
    g.add(b, r1, r2, s); g.userData = { b, r1, r2, s, t: rnd(0, 6) }; return g;
  }
  function orbLook(g, lv, s, dt) { const U = g.userData, t = U.t += dt; g.scale.setScalar(s * (1 + .05 * sin(t * 17))); U.r1.visible = lv > 1; U.r2.visible = lv > 2; U.s.visible = lv > 1; U.r1.rotation.set(1.2, t * 3.1, .5); U.r2.rotation.set(1.9, -t * 2.3, -.7); U.s.rotation.set(.25, t * 4.2, .1); }
  const orbDrop = g => { scene.remove(g); for (const k of ['b', 'r1', 'r2', 's']) TF.drop(g.userData[k]); };
  // 練る速さ
  const onCirc = f => projs.some(p => p.circ && !p.dead && (p.owner === f || ally(p.owner, f)) && hypot(p.g.position.x - f.pos.x, p.g.position.z - f.pos.z) < CIRC.r + .3 && Math.abs(p.g.position.y - f.pos.y) < 1.2);
  const knRate = f => (1 + GIM.hs(f, 'knead')) * (onCirc(f) ? CIRC.rate : 1);
  // 玉を持つ場所：結晶のすぐ前
  function orbAt(f, s) { const p = f.tipPos(), w = f.fwd(); p.addScaledVector(w, .1 + s * .75); p.y += .06 + s * .3; return p; }
  const orbOff = f => { if (f.orbG) { orbDrop(f.orbG); f.orbG = null; } f.orbT = 0; };
  const KEEP = { idle: 1, charge: 1, attack: 1, dodge: 1, skill: 1, guard: 1 };   // 玉を持ったままでいられる動き（ひるむ・つかまれる・登る・必殺技などでは消える）
  // 練っている間（毎コマ・どの端末でも）。ひるむ・たおれると消える。回避で1段小さく、ワープと魔法陣では消えない
  function orbTick(f, dt) {
    if (f.wt !== 'staff') return orbOff(f);
    const s = f.state, was = f.orbS0; f.orbS0 = s;
    if (s === 'charge') { const a = orbLv(f); f.orbT = min(ORB.at[2] + .01, (f.orbT || 0) + dt * knRate(f)); const b = orbLv(f); if (b > a) { sfx('knead' + b, f); f.orbP = 1; if (!f.hidden) { const p = orbAt(f, ORB[b].s); TF.burst(p, ORB[b].s * 1.7, el(f), 5 + b * 3, { v: 3 }); TF.shock(f.pos, .8 + b * .35, el(f), { h: .25 }); } if (b === 3) f.chargeFull = true; } }
    else if (f.orbT > 0) {
      if (s === 'dodge' && was !== 'dodge') { const n = orbLv(f) - 1; f.orbT = n > 0 ? ORB.at[n - 1] + .01 : 0; }
      else if (!f.alive || !KEEP[s]) { if (orbLv(f) && !f.hidden && f.orbG) TF.shards(f.orbG.position.clone(), 8 + 5 * orbLv(f), TF.hex(el(f)), { v: 5, up: 2, s: .13 }); if (orbLv(f)) sfx('fizz', f); f.orbT = 0; }
      else if (!f.owned && (s === 'idle' || s === 'attack' && f.mv !== 'wp' && f.st > f.mvD().hits[0].t)) { if ((f.orbI = (f.orbI || 0) + dt) > .3) f.orbT = 0; } else f.orbI = 0;
    }
    const on = f.orbT > .02 && f.alive && !(s === 'attack' && f.mv === 'cs' && f.st > f.mvD().hits[0].t);
    if (!on) { if (f.orbG) { orbDrop(f.orbG); f.orbG = null; } return; }
    if (!f.orbG) { f.orbG = orbMesh(el(f)); scene.add(f.orbG); } const T = f.orbT; f.orbP = max(0, (f.orbP || 0) - dt * 4.5); const sz = orbS(T) * (1 + .4 * sin(f.orbP * PI)); f.orbG.position.copy(orbAt(f, orbS(T))); f.orbG.visible = !f.hidden && f.p.root.visible; orbLook(f.orbG, orbLv(f), sz, dt);
    if (s === 'charge' && !f.hidden && Math.random() < dt * 26) TF.gather(f.orbG.position.clone(), 1, TF.hex(el(f)).slice(1, 3), .5 + sz * 1.6, .35);
  }
  // 練る間の姿勢：左のヒレを玉にかざす。大きくなるほど体を引いて、重そうに支える
  function knPose(f, P) { const k = min(1, (f.orbT || 0) / ORB.at[2]), t = clock(); P.lean -= .12 * k; P.cx -= .12 * k; P.dsq -= .06 * k; P.gz += .04 * k; P.pt += .1 * k; P.lhy += .1 * sin(t * 3.1) * .4 + .1 * k; P.lhx += .05 * cos(t * 2.7) + .1 * k; P.gy += .015 * sin(t * 4); P.fx += .05 * k; }
  // はなす：玉を飛ばす（moveHit の orb から）。練っていなければ false（火花になる）
  function fireOrb(f) {
    const lv = orbLv(f); if (!lv) return false; const O = ORB[lv], o = orbAt(f, O.s * .6), V = C.AIM().shot(f, o), T = f.aimF && f.aimF.alive ? f.aimF : null; let d = f.fwd(); if (T) { const q = V3(T.pos.x, midOf(T, .85), T.pos.z).sub(o); if (q.clone().setY(0).normalize().dot(d) > .6) { q.normalize(); q.y = clamp(q.y, -.7, .5); d = q.normalize(); } } else if (V) d = V; else if (!f.ground) d.y = -.12;
    f.orbT = 0; f.orbP = 0; orbGo(f, lv, o, d, T); if (f.isPlayer && lv > 1) shake(.07 * lv);
    if (f.owned) netEvent({ k: 'orb', f: f.id, l: lv, p: [o.x, o.y, o.z].map(v => Math.round(v * 100) / 100), v: [d.x, d.y, d.z].map(v => Math.round(v * 1000) / 1000), o: T && T.id !== undefined ? T.id : null }); return true;
  }
  function orbGo(f, lv, o, d, T) {
    const O = ORB[lv], g = orbMesh(el(f)); g.position.copy(o); scene.add(g); f.orbT = 0; sfx('orb' + lv, f); if (!f.hidden) TF.burst(o.clone(), .5 + O.s, el(f), 6 + 3 * lv, { dir: d, k: .8, v: 6 });
    projs.push({ g, vel: d.clone().multiplyScalar(O.spd * GIM.shot(f)), owner: f, owned: f.owned, own: orbFly, bat: true, bk: 'orb', lv, t: 0, life: O.life, r: O.r, el: f.el, pk: powTag(f), set: new Set(), T, dmg: O.dmg, kb: O.kb, cw: O.cw, shared: true });
  }
  function orbNet(f, e, who) { const l = clamp(e.l | 0, 1, 3), P = e.p, D = e.v; if (!Array.isArray(P) || !Array.isArray(D)) return; const d = V3(+D[0] || 0, +D[1] || 0, +D[2] || 0); if (d.lengthSq() < .1) return; orbGo(f, l, V3(+P[0] || 0, +P[1] || 0, +P[2] || 0), d.normalize(), who); }
  function orbEnd(pr) {
    const O = ORB[pr.lv], p = pr.g.position.clone(), f = pr.owner, e = pr.el === 'none' ? 'none' : pr.el; orbDrop(pr.g); pr.dead = true; TF.burst(p, O.s * 2.2 + .2, e, 8 + pr.lv * 5, { v: 5 + pr.lv * 2 }); sfx(pr.lv === 3 ? 'boom' : 'orbHit', { pos: p }, pr.lv === 3 ? .8 : .6 + .2 * pr.lv);
    if (!O.boom) return true; TF.shock(p, O.boom * 1.15, e, { h: .9, life: .5, y: max(groundAt(p.x, p.z, p.y + .5), p.y - 1.4) }); TF.shards(p, 12, TF.hex('gold'), { v: 8, up: 4, s: .16 }); TF.dust(p, 14, 1, 4); const pl = C.player(); if (pl && pl.pos.distanceTo(p) < 9) shake(.28);
    if (pr.owned) for (const o of hitList()) { if (o === f || !o.alive || ally(o, f) || pr.set.has(o)) continue; const dx = o.pos.x - p.x, dz = o.pos.z - p.z, L = max(0, hypot(dx, dz) - xr(o) - .4); if (L > O.boom || p.y < o.pos.y - 1.6 || p.y > topOf(o) + 1.6) continue; pr.set.add(o); hitOrb(pr, o, pr.dmg * (1 + (O.edge - 1) * L / O.boom), V3(dx, 0, dz)); }
    return true;
  }
  function hitOrb(pr, o, dmg, kv) { const f = pr.owner, e = pr.lv === 3 ? rollElem(pr.el, 'roll') : null; if (kv.lengthSq() < 1e-4) kv.copy(pr.vel).setY(0); if (kv.lengthSq() < 1e-4) kv.set(0, 0, 1); const d = dmg * (pr.el === 'none' ? 1.1 : 1); if (applyHit(o, d, f, kv.setLength(e === 'blast' ? max(12, pr.kb) : pr.kb), e, pr.cw, false, PJ, pr.pk)) { f.addG(GAUGE.hit); if (e === 'drain') f.heal(d * .5); } }
  function orbFly(pr, dt) {
    const g = pr.g, O = ORB[pr.lv], a = g.position.clone(), T = pr.T; pr.t += dt; pr.life -= dt; if (pr.dfl) { orbLook(g, pr.lv, O.s, dt); g.position.addScaledVector(pr.vel, dt); return pr.life <= 0 ? orbEnd(Object.assign(pr, { owned: false })) : false; }
    // 相手へ曲がる（段2・3）。通りすぎたら もう追わない
    if (O.turn && T && T.alive && !T.unseen && T !== pr.owner) { const v = pr.vel.length(), q = V3(T.pos.x, midOf(T, .85), T.pos.z).sub(a); if (q.dot(pr.vel) > 0) { q.normalize(); const c = pr.vel.clone().divideScalar(v), an = Math.acos(clamp(c.dot(q), -1, 1)), k = an > 1e-3 ? min(1, O.turn * dt / an) : 0; pr.vel.copy(c.lerp(q, k).normalize().multiplyScalar(v)); } }
    g.position.addScaledVector(pr.vel, dt); const p = g.position; orbLook(g, pr.lv, O.s * min(1, .55 + pr.t * 4), dt);
    TF.dot(p.clone().add(V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(O.s * .7)), pick(TF.hex(pr.el === 'none' ? 'none' : pr.el).slice(1, 3)), V3(rnd(-.5, .5), rnd(-.2, .8), rnd(-.5, .5)), .35, .08 + O.s * .22, 0); if (pr.lv > 1 && Math.random() < .4) TF.PT.put(1, p.clone(), 0xffd84f, V3(rnd(-2, 2), rnd(-1, 2), rnd(-2, 2)), .4, .1, 3);
    const sx = p.x - a.x, sz = p.z - a.z, sl = sx * sx + sz * sz;
    for (const o of hitList()) { if (o === pr.owner || !o.alive || ally(o, pr.owner) || pr.set.has(o)) continue; const u = sl > 1e-8 ? clamp(((o.pos.x - a.x) * sx + (o.pos.z - a.z) * sz) / sl, 0, 1) : 1, y = a.y + (p.y - a.y) * u; if (hypot(o.pos.x - a.x - sx * u, o.pos.z - a.z - sz * u) > O.r + xr(o) || y < o.pos.y - O.r * .5 || y > topOf(o) + O.r * .5) continue; g.position.lerpVectors(a, p.clone(), u); if (pr.owned && !O.boom) hitOrb(pr, o, pr.dmg, pr.vel.clone().setY(0)); return orbEnd(pr); }
    const y = groundAt(p.x, p.z, p.y + .3); if (p.y < y + O.s * .55) { if (p.y < y - .5) return orbEnd(pr); p.y = y + O.s * .55; if (pr.vel.y < 0) { if (pr.vel.y < -4) return orbEnd(pr); pr.vel.y = 0; } }
    return pr.life <= 0 || insideSolid(p) ? orbEnd(pr) : false;
  }
  // 魔法陣：足もとに8秒。出した時に まわりを押しのける。上にいる間は練るのが2倍速い（味方も）
  function circle(f) {
    const K = f.SK; if (K.kind !== 'circle') return; for (const p of projs) if (p.circ && p.owner === f) p.t = max(p.t, CIRC.sec - .3); const y = groundAt(f.pos.x, f.pos.z, f.pos.y + .3), g = new THREE.Group(), e = el(f), P = TF.pal(e), GD = TF.pal('gold');
    const a = TF.mesh(K.heal ? TF.geo('circMoonR', () => circM(true)) : TF.geo('emblem', TF.emblem), TF.mat(7, [P[1], P[2], P[2], P[3]], { O: 0 }), 1), b = TF.mesh(K.heal ? TF.geo('circMoon', () => circM()) : TF.geo('circStar', () => circG()), TF.mat(7, K.heal ? [P[2], P[3], P[3], P[3]] : [GD[1], GD[2], GD[2], GD[3]], { O: 0 }), 2), w = TF.mesh(TF.geo('tube', () => TF.tube(1, 1)), TF.mat(2, e, { S: [8, 3], A: 3, B: .9, O: 0 }), 2); a.position.y = .05; b.position.y = .07; w.position.y = .02; g.add(a, b, w); g.position.set(f.pos.x, y, f.pos.z); scene.add(g);
    projs.push({ g, vel: V3(0, 0, 0), owner: f, owned: f.owned, own: circTick, circ: true, t: 0, a, b, w, e, heal: K.heal || 0, hT: 0, shared: true }); sfx('slam', f, .6); sfx('magic', f); TF.shock(g.position, K.r * 1.15, e, { h: .8 }); TF.burst(g.position.clone().setY(y + .4), 1.1, e, 12, { up: 4 }); if (f.isPlayer) shake(.14); f.swing(K.r, 360, K.dmg, K.kb, 'roll', 'skill');
  }
  // 月の魔法陣のかざり：月の満ち欠けが輪にならび、まん中に大きい三日月
  const circM = ring => { const S = (pts) => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])))); g.rotateX(PI / 2); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .6, 0); return g.index ? g.toNonIndexed() : g; }, L = [], moon = (x, y, r, k, a) => { const P = [], n = 14; for (let i = 0; i <= n; i++) { const t = -PI / 2 + i / n * PI; P.push([cos(t) * r, sin(t) * r]); } for (let i = n - 1; i > 0; i--) { const t = -PI / 2 + i / n * PI; P.push([cos(t) * r * k, sin(t) * r]); } L.push(S(P.map(([u, v]) => [x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a)]))); };
    const ringS = (r1, r0) => { const sh = new THREE.Shape(), h = new THREE.Path(); sh.absarc(0, 0, r1, 0, PI * 2); h.absarc(0, 0, r0, 0, PI * 2, true); sh.holes.push(h); const g = new THREE.ShapeGeometry(sh, 24); g.rotateX(PI / 2); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .75, 0); return g.index ? g.toNonIndexed() : g; };
    if (ring) { for (const [a, b] of [[1, .93], [.9, .88], [.575, .55], [.53, .515]]) L.push(ringS(a, b)); for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2, d = i % 3 ? .018 : .03, r = i % 3 ? .605 : .63; L.push(S([[sin(a - d) * .58, cos(a - d) * .58], [sin(a) * r, cos(a) * r], [sin(a + d) * .58, cos(a + d) * .58]])); } return TF.join(L); }   // 外の輪と、時計のような目もり
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, c = [-.98, -.45, .05, .5, .82, .5, .05, -.45][i]; moon(sin(a) * .755, cos(a) * .755, .105, c, i < 4 ? -a : PI - a); } moon(-.1, 0, .4, .62, .5); moon(.2, .1, .1, -.98, 0); return TF.join(L); };
  // 魔法陣のかざり：五角の星の線と、外の小さいひし形
  const circG = () => { const v = [], ix = [], q = (a, b, w) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz), nx = -dz / l * w, nz = dx / l * w, n = v.length; v.push([a[0] + nx, 0, a[1] + nz, 0, .6], [a[0] - nx, 0, a[1] - nz, 0, .6], [b[0] + nx, 0, b[1] + nz, 0, .6], [b[0] - nx, 0, b[1] - nz, 0, .6]); ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }, P = i => { const a = i / 5 * PI * 2; return [sin(a) * .86, cos(a) * .86]; }; for (let i = 0; i < 5; i++) q(P(i), P(i + 2), .022); for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * PI * 2; q([sin(a) * .98, cos(a) * .98], [sin(a) * 1.1, cos(a) * 1.1], .03); } return TF.build(v, ix); };
  function circTick(pr, dt) {
    pr.t += dt; const f = pr.owner, k = min(1, pr.t / .22), o = min(k, (CIRC.sec - pr.t) / .4), s = CIRC.r * (1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * (k - 1) * (k - 1)), on = f.alive && hypot(f.pos.x - pr.g.position.x, f.pos.z - pr.g.position.z) < CIRC.r + .3; pr.a.scale.setScalar(max(.01, s)); pr.b.scale.setScalar(max(.01, s)); pr.a.rotation.y = pr.t * .35; pr.b.rotation.y = -pr.t * .7;
    pr.w.scale.set(max(.01, s), .5 + (on ? .35 : 0) + .06 * sin(pr.t * 5), max(.01, s)); pr.a.material.uniforms.uO.value = max(0, o) * .9; pr.b.material.uniforms.uO.value = max(0, o); pr.w.material.uniforms.uO.value = max(0, o) * (on ? .75 : .4);
    if (Math.random() < dt * 9) { const a = rnd(0, 6.28), r = CIRC.r * rnd(.3, 1); TF.PT.put(1, pr.g.position.clone().add(V3(sin(a) * r, .1, cos(a) * r)), pick(TF.hex(pr.e).slice(1, 3)), V3(0, rnd(1, 2.4), 0), .7, .1, 0); }
    if (pr.heal && f.alive && on && Math.abs(f.pos.y - pr.g.position.y) < 1.2 && (pr.hT += dt) >= 1) { pr.hT -= 1; if (!f.hidden) TF.gather(f.pos.clone().setY(f.pos.y + .8), 5, TF.hex('dark').slice(1, 3), 1.2, .5); if (f.owned && f.hp < f.max) f.heal(pr.heal); }   // 月の魔法陣：1秒ごとに少し回復
    if (pr.t < CIRC.sec && f.alive) return false; for (const m of [pr.a, pr.b, pr.w]) TF.drop(m); pr.dead = true; return true;
  }
  // ワープ：スティックの向き（なければ相手と反対・うしろ）へ。壁はぬけない（少しずつ動かして、壁ぞいにすべる）。高い所の外へは落ちてもよい
  function warp(f, own) {
    warpFx(f.pos, el(f), f, 0); if (!own) return; const m = f.inMv, d = m && hypot(m.x, m.z) > .1 ? V3(m.x, 0, m.z).normalize() : f.wpD ? f.wpD.clone() : f.fwd().negate(), p = f.pos, y = p.y; for (let i = 0; i < WARP.n; i++) { p.addScaledVector(d, WARP.d / WARP.n); C.pushOut(p, .5, p.y); const A = C.fence(); if (A) { p.x = clamp(p.x, .5 - A, A - .5); p.z = clamp(p.z, .5 - A, A - .5); } const g = groundAt(p.x, p.z, p.y + .45); if (g > p.y && g - p.y < .5) p.y = g; }
    if (p.y < y - .01) p.y = y; f.vy = max(0, f.vy); warpFx(p, el(f), f, 1);
  }
  function warpFx(p0, e, f, end) { const p = p0.clone(); sfx(end ? 'warpIn' : 'warp', { pos: p }); if (f.hidden) return; TF.pillar(p, .55, 2.6, e, .3, { down: !end }); TF.shards(p.clone().setY(p.y + .9), 9, TF.hex(e).concat(0xffd84f), { v: 5, up: 1, s: .13, r: .4 }); const h = TF.mesh(TF.geo('emblem', TF.emblem), TF.mat(7, e, { O: 1 }), 1); h.position.set(p.x, groundAt(p.x, p.z, p.y + .4) + .05, p.z); TF.act(h, .4, (q, k) => { h.scale.setScalar(.95 * (end ? 1.2 - .5 * k : .6 + .6 * k)); h.rotation.y = q.t * 6; h.material.uniforms.uO.value = 1 - k * k; }); }
  // 消えて出る間、体が細長くなる割合（0 ふつう 〜 1 線）
  const thin = f => { if (f.state !== 'attack' || f.mv !== 'wp') return 0; const h = f.mvD().hits[0].t, t = f.st; return t < h ? ease(clamp((t - .02) / (h - .02), 0, 1)) : 1 - ease(clamp((t - h - .02) / .12, 0, 1)); };

  // ===== パチンコ：ビー玉 =====
  // n ふつう・s 強い玉（3発目・前転）・c ため（k 引いた割合 0〜1 で a→b）・d 真下（ジャンプ）
  //   s 玉の大きさ・r 当たる大きさ・spd 速さ・g 落ちる速さ・dmg・kb・cw・life・bn はね返る回数。はね返ったあとは BNK 倍の威力で、近くの相手へ向きを変える
  const SLC = .9, BNK = { dmg: 1.4, cos: .72, d: 9, keep: .82 };
  const MB = {
    n: { s: .12, r: .44, spd: 21, g: 5, dmg: 6, kb: 1.6, cw: .5, life: 1.3, bn: 1 }, s: { s: .18, r: .5, spd: 24, g: 4, dmg: 11, kb: 6.5, cw: 1, life: 1.4, bn: 1 }, d: { s: .15, r: .6, spd: 24, g: 13, dmg: 8.5, kb: 5, cw: 1, life: .9, bn: 1 },
    c: { s: .15, s1: .2, r: .46, spd: 21, spd1: 36, g: 5, g1: 1.5, dmg: 7.5, dmg1: 21.5, kb: 3, kb1: 9, cw: 1, life: 1.5, bn: 1 },
  };
  const MCOL = [[0x2f86ff, 0xffffff], [0xff4a3d, 0xffd94a], [0x23b86a, 0xfff2a0], [0x9a55e8, 0xffc0ea], [0x12b574, 0xffffff], [0x5fe0b8, 0x0a5a48], [0xffffff, 0x12b574], [0x0f8f8a, 0xc8ffd8]], mcv = (f, c) => (c | 0) % 4 + (f.el === 'wind' ? 4 : 0),   // 4〜7：風の玉（ウイングスリング）
     tT = { c: 0xffffff, sh: 0xb8bfe0, gl: 1 };
  // ビー玉の形（半径1）：すきとおった うすい色の玉の中に、ねじれた色の帯が1周半。v 0〜3 の色
  const marbleG = (v, n = 14, m = 9) => {
    const pos = [], nor = [], col = [], tsh = [], c0 = new THREE.Color(MCOL[v][0]), c1 = new THREE.Color(MCOL[v][1]), lt = c0.clone().lerp(new THREE.Color(0xffffff), .72), sh = new THREE.Color(tT.sh), P = (i, j) => { const a = i / n * PI * 2, b = j / m * PI; return [sin(b) * cos(a), cos(b), sin(b) * sin(a)]; };
    const tri = (a, b, c) => { const x = [0, 1, 2].map(e => (a[e] + b[e] + c[e]) / 3), w = Math.atan2(x[2], x[0]) + x[1] * 2.6, q = Math.abs(((w / PI % 1) + 1.5) % 1 - .5), k = q < .17 ? c0 : q < .24 ? c1 : lt; for (const p of [a, b, c]) { pos.push(...p); nor.push(...p); col.push(k.r, k.g, k.b); tsh.push(sh.r, sh.g, sh.b, 1); } };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (j) tri(a, b, c); if (j < m - 1) tri(a, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('onrm', g.attributes.normal); g.setAttribute('tcol', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('tsh', new THREE.Float32BufferAttribute(tsh, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeBoundingSphere(); return g;
  };
  // ビー玉1つ（材質は武器と同じ物を使い回す）。big：巨大なビー玉（細かい）
  function marble(v, s, big) { const g = new THREE.Group(), q = TF.geo((big ? 'mbB' : 'mb') + v, () => big ? marbleG(v, 30, 20) : marbleG(v)), m = new THREE.Mesh(q, C.toonW), o = new THREE.Mesh(q, C.outlineM); o.userData.ol = true; g.add(m, o); g.scale.setScalar(s); return g; }
  // 装てんした玉：引いている間、玉受けに見える（trail から毎コマ）
  function loadTick(f) {
    const w = f.p.wpn, B = w && w.userData.band; if (f.wt !== 'sling' || !B) return; const G = f.g2, s = f.state, M = s === 'attack' ? f.mvD() : null, i = M ? M.hits.findIndex(h => h.mb) : -1, on = !f.hidden && !(M && (i < 0 || f.st >= M.hits[i].t)) && s !== 'skill' && s !== 'stun' && G.pl > .08;
    if (s === 'charge') f.slC = min(1, f.st / SLC); if (!B.ball) { B.ball = marble(0, .1); w.add(B.ball); f.slV = 0; } if (B.ball.visible = on) { const p = B.at(G.pl), k = s === 'charge' ? MB.c.s + (MB.c.s1 - MB.c.s) * f.slC : M ? MB[M.hits[i].mb].s : MB.n.s; B.ball.position.set(p[0] + k * .55, 0, p[2]); B.ball.scale.setScalar(k); B.ball.rotation.set(1.2, f.slV * 1.7, .4); if (B.v !== f.slV) { B.v = f.slV; const mv = mcv(f, f.slV), q = TF.geo('mb' + mv, () => marbleG(mv)); for (const m of B.ball.children) m.geometry = q; } }
    if (f.ground) f.slJ = 0; if (s === 'charge' && f.chargeFull && !f.hidden && Math.random() < .5) TF.gather(B.ball.getWorldPosition(V3(0, 0, 0)), 1, TF.hex('gold').slice(0, 3), .7, .3);
  }
  // 撃つ（moveHit の mb から）。ロックした相手へは、落ちる分だけ上をねらう
  function shootMarble(f, h) {
    const O = MB[h.mb], k = h.mb === 'c' ? f.slC || 0 : 0, L = (a, b) => b === undefined ? a : a + (b - a) * k, spd = L(O.spd, O.spd1) * GIM.shot(f), g = L(O.g, O.g1), w = f.p.wpn; f.p.root.updateMatrixWorld(); const o = V3(.1, 0, .42).applyMatrix4(w.matrixWorld), V = h.mb === 'd' ? null : C.AIM().shot(f, o), T = f.aimF && f.aimF.alive ? f.aimF : null; let d = f.fwd();
    if (h.mb === 'd') { d = f.slJ ? d.multiplyScalar(.8).setY(-.75) : d.multiplyScalar(.1).setY(-1); d.normalize(); if (!f.slJ) { f.slJ = 1; f.vy = f.mvD().hop; f.ground = false; if (!f.hidden) TF.shock(f.pos, 1.1, el(f), { h: .3, y: f.pos.y }); } else f.vy = max(f.vy, 3); }
    else if (T) { const q = V3(T.pos.x, midOf(T, .85), T.pos.z).sub(o), l = hypot(q.x, q.z), t = l / spd; if (q.clone().setY(0).normalize().dot(d) > .6) { d = V3(q.x / l, clamp((q.y / max(.1, t) + g * t / 2) / spd, -.8, .8), q.z / l).normalize(); } } else if (V) d = V; else d.setY(.04).normalize();
    const full = h.mb === 'c' && k >= .999, E = { t: h.mb, k: Math.round(k * 100) / 100, c: f.slV | 0 }; marbleGo(f, E, o, d); if (f.isPlayer && (full || h.mb === 's')) shake(full ? .16 : .08);
    if (f.owned) netEvent(Object.assign({ k: 'mbl', f: f.id, p: [o.x, o.y, o.z].map(v => Math.round(v * 100) / 100), v: [d.x, d.y, d.z].map(v => Math.round(v * 1000) / 1000) }, { t: E.t, q: E.k, c: E.c }));
  }
  function marbleGo(f, E, o, d) {
    const O = MB[E.t], k = E.k, L = (a, b) => b === undefined ? a : a + (b - a) * k, full = E.t === 'c' && k >= .999, s = L(O.s, O.s1), v = mcv(f, E.c), g = marble(v, s); g.position.copy(o); scene.add(g); f.slV = (E.c | 0) + 1; sfx(full ? 'slingC' : E.t === 'n' ? 'sling' : 'slingH', f); if (!f.hidden) fxBill(IMP.star, o, MCOL[v][0], .09, .5 + k * .5, false); if (!f.hidden && (full || E.t === 's')) TF.burst(o.clone(), .5 + .2 * k, full ? 'gold' : el(f), 7, { dir: d, k: .8, v: 7 });
    projs.push({ g, vel: d.clone().multiplyScalar(L(O.spd, O.spd1) * GIM.shot(f)), owner: f, owned: f.owned, own: marbleFly, bat: true, bk: 'mb', t: 0, life: O.life, r: O.r, s, el: f.el, pk: powTag(f), set: new Set(), dmg: L(O.dmg, O.dmg1), kb: L(O.kb, O.kb1), cw: O.cw, gr: L(O.g, O.g1), bn: O.bn, full, v, ax: V3(d.z, 0, -d.x).normalize(), shared: true, tk: f.slot + '_' + (marbleGo.n = (marbleGo.n || 0) + 1) % 4 });
  }
  function marbleNet(f, e) { const P = e.p, D = e.v; if (!MB[e.t] || !Array.isArray(P) || !Array.isArray(D)) return; const d = V3(+D[0] || 0, +D[1] || 0, +D[2] || 0); if (d.lengthSq() < .1) return; marbleGo(f, { t: e.t, k: clamp(+e.q || 0, 0, 1), c: clamp(e.c | 0, 0, 1e6) }, V3(+P[0] || 0, +P[1] || 0, +P[2] || 0), d.normalize()); }
  function marbleEnd(pr, hit) { const p = pr.g.position.clone(), c = MCOL[pr.v]; pr.dead = true; TF.shards(p, hit ? 9 : 5, [c[0], c[1], 0xffffff], { v: hit ? 6 : 3.5, up: 3, s: .1, grav: 14 }); fxBill(IMP.ring, p, c[0], .2, hit ? 1 : .5, true); sfx('ballHit', { pos: p }, hit ? .9 : .4); return true; }
  // はね返る：向きを変えて、少しだけ近くの相手へ寄せる。星と輪・音
  function bounce(pr, n) {
    const g = pr.g, v = pr.vel, sp = v.length() * BNK.keep, dn = v.dot(n); v.addScaledVector(n, -2 * dn).setLength(sp); pr.bn--; pr.bd = true; pr.set.clear(); pr.life = max(pr.life, .8); let best = null, bs = n.y > .5 && hypot(v.x, v.z) < sp * .5 ? -1 : BNK.cos;   // 真下へ撃った玉は、どの向きの相手へも はね返る
    
    for (const o of hitList()) { if (o === pr.owner || !o.alive || ally(o, pr.owner) || o.unseen) continue; const q = V3(o.pos.x, midOf(o, .8), o.pos.z).sub(g.position), l = q.length(); if (l > BNK.d || l < .3) continue; const c = q.dot(v) / l / sp; if (c > bs) { bs = c; best = q.divideScalar(l); } } if (best) v.copy(best.multiplyScalar(sp)).setY(v.y + pr.gr * .1); else if (n.y > .5) v.y = clamp(v.y, 3, 9);
    const p = g.position; fxBill(IMP.star, p, 0xffe27a, .14, .75, false); fxBill(IMP.ring, p, MCOL[pr.v][0], .22, .9, true); sfx('boing', { pos: p }, .7);
  }
  function marbleFly(pr, dt) {
    const g = pr.g, p = g.position; pr.t += dt; pr.life -= dt; if (pr.dfl) { p.addScaledVector(pr.vel, dt); return pr.life <= 0; } const a0 = p.clone(), N = max(1, Math.ceil(pr.vel.length() * dt / .22)), h = dt / N;
    for (let i = 0; i < N; i++) {
      const a = p.clone(); pr.vel.y -= pr.gr * h; p.addScaledVector(pr.vel, h);
      const sx = p.x - a.x, sz = p.z - a.z, sl = sx * sx + sz * sz;
      for (const o of hitList()) {
        if (o === pr.owner || !o.alive || ally(o, pr.owner) || pr.set.has(o)) continue; const u = sl > 1e-8 ? clamp(((o.pos.x - a.x) * sx + (o.pos.z - a.z) * sz) / sl, 0, 1) : 1, y = a.y + (p.y - a.y) * u; if (hypot(o.pos.x - a.x - sx * u, o.pos.z - a.z - sz * u) > pr.r + xr(o) || y < o.pos.y - .25 || y > topOf(o) + .2) continue;
        pr.set.add(o); if (pr.owned) { const f = pr.owner, d = pr.dmg * (pr.bd ? BNK.dmg : 1) * (pr.el === 'none' ? 1.1 : 1), kv = pr.vel.clone().setY(0); if (kv.lengthSq() < 1) kv.set(o.pos.x - f.pos.x, 0, o.pos.z - f.pos.z); if (kv.lengthSq() < 1e-4) kv.set(0, 0, 1); if (applyHit(o, d, f, kv.setLength(pr.kb), null, pr.cw, pr.cw < .6, PJ, pr.pk)) { f.addG(GAUGE.hit * (pr.cw < .6 ? .6 : 1)); if (pr.bd && !f.hidden) dmgText(o, 'はね玉！', '#9fe0ff'); } }
        if (!pr.full) { p.lerpVectors(a, p.clone(), u); return marbleEnd(pr, true); } TF.burst(p.clone(), .7, 'gold', 7, { v: 6 }); sfx('ballHit', { pos: p });
      }
      // 壁（玉のまん中より高い物）→ 床の順に見る。試合の柵は、柵より高い所でも はね返る（外へ出ていかないように）
      const q = p.clone(), A = C.fence(); C.pushOut(q, pr.s + .02, p.y - .4, .4); if (A) { q.x = clamp(q.x, pr.s - A, A - pr.s); q.z = clamp(q.z, pr.s - A, A - pr.s); } const nx = q.x - p.x, nz = q.z - p.z, nl = hypot(nx, nz); if (nl > 1e-4) { if (pr.bn <= 0) return marbleEnd(pr); p.copy(q); if (pr.vel.x * nx + pr.vel.z * nz < 0) bounce(pr, V3(nx / nl, 0, nz / nl)); }
      const y = groundAt(p.x, p.z, p.y - .4); if (p.y < y + pr.s) { p.y = y + pr.s; if (pr.vel.y < 0) { if (pr.bn <= 0) return marbleEnd(pr); bounce(pr, V3(0, 1, 0)); } }
      if (insideSolid(p)) return marbleEnd(pr);
    }
    g.rotateOnWorldAxis(pr.ax, min(.6, pr.vel.length() * dt / pr.s * .5)); const c = pr.full ? 0xffd84f : MCOL[pr.v][0]; if (!pr.owner.hidden) { const w = pr.full ? pr.s * 1.1 : pr.s * .7, u = V3(0, w, 0); TF.ribAdd('mb' + pr.tk, pr.full || pr.bd ? 'gold' : el(pr.owner), p.clone().add(u), p.clone().sub(u), pr.full ? .16 : .1); if (pr.full || pr.bd) TF.PT.put(1, p.clone(), pick([c, 0xffffff, 0xffd84f]), V3(rnd(-1.5, 1.5), rnd(-1, 2), rnd(-1.5, 1.5)), .35, .1, 3); }
    return pr.life <= 0 ? marbleEnd(pr) : false;
  }
  // ----- 自分を飛ばす（武器ボタン） -----
  const FLG = { vy: 9.4, keep: .9 };
  function fling(f) { if (f.owned) { f.vy = FLG.vy; f.ground = false; } f.flB = 0; sfx('slingC', f); sfx('jump', f, .7); if (!f.hidden) { TF.shock(f.pos, 1.7, el(f), { h: .5 }); TF.dust(f.pos, 10, .5, 3); } if (f.isPlayer) shake(.12); }
  // 飛んでいる間に壁へぶつかったら、向きを変えて はね返る（update の壁の当たりのあと。n は壁の向き）
  function flingWall(f, nx, nz) { const w = f.fwd(), d = w.x * nx + w.z * nz; if (d > -.25 || clock() - (f.flW || 0) < .12) return; f.flW = clock(); f.yaw = Math.atan2(w.x - 2 * d * nx, w.z - 2 * d * nz); f.vy = max(f.vy, 5); f.thru && f.thru.set && f.thru.set.clear && f.thru.set.clear(); sfx('boing', f); if (!f.hidden) { const p = f.pos.clone().add(V3(-nx * .5, .8, -nz * .5)); TF.burst(p, .8, el(f), 8, { v: 6 }); } }
  function flingFx(f) { if (f.hidden || f.st < .2 || f.st > .95) return; const w = f.fwd(), sd = V3(w.z, 0, -w.x), q = f.pos.clone().add(V3(0, .75, 0)).addScaledVector(w, -.45); for (const k of [-1, 1]) { const c = q.clone().addScaledVector(sd, k * .34); TF.ribAdd('flg' + k + f.slot, k < 0 ? 'gold' : el(f), c.clone().setY(c.y + .13), c.clone().setY(c.y - .13), .22); } }
  // ----- ビー玉ばらまき（スキル）：扇の形に12こ。踏んだ相手は すべって転ぶ（1回で3つ なくなる） -----
  const SCT = { n: 12, sec: 7, r: .55, cd: 2.6 };
  function marbles(f) {
    const K = f.SK; if (K.kind !== 'marbles') return; const L = [], G = Array.from({ length: SCT.n }, (_, i) => { const v = mcv(f, i); return TF.geo('mb' + v, () => marbleG(v)); }), n = G[0].attributes.position.count, g = new THREE.BufferGeometry(), F32 = k => new Float32Array(n * SCT.n * k), P = F32(3), N = F32(3), CL = F32(3), SH = F32(4);
    G.forEach((q, i) => { N.set(q.attributes.normal.array, i * n * 3); CL.set(q.attributes.tcol.array, i * n * 3); SH.set(q.attributes.tsh.array, i * n * 4); }); for (const [k, a, m] of [['position', P, 3], ['normal', N, 3], ['tcol', CL, 3], ['tsh', SH, 4], ['uv', F32(2), 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, m)); g.setAttribute('onrm', g.attributes.normal);
    const y0 = f.pos.y + .9, hand = f.pos.clone().addScaledVector(f.fwd(), .7).setY(y0);
    for (let i = 0; i < SCT.n; i++) { const a = f.yaw + ((i * 5 % SCT.n) / (SCT.n - 1) - .5) * 1.9, d = 1.5 + (i % 4) * 1.05 + (i % 3) * .2; let x = f.pos.x + sin(a) * d, z = f.pos.z + cos(a) * d; const q = V3(x, f.pos.y, z); C.pushOut(q, .2, f.pos.y); L.push({ a: hand.clone(), b: V3(q.x, groundAt(q.x, q.z, f.pos.y + 1) + .13, q.z), t: -i * .012, d: .34 + d * .03, on: true, s: .13, G: G[i].attributes.position.array, r: d * 2 }); }
    const m = new THREE.Mesh(g, C.toonW), o = new THREE.Mesh(g, C.outlineM), w = new THREE.Group(); m.frustumCulled = o.frustumCulled = false; o.userData.ol = true; w.add(m, o); scene.add(w); sfx('scatter', f); if (!f.hidden) TF.shards(hand, 8, [0x2f86ff, 0xff4a3d, 0x23b86a, 0xffd94a], { v: 5, up: 3, s: .1 });
    for (const p of projs) if (p.sct && p.owner === f) p.t = max(p.t, SCT.sec); projs.push({ g: w, vel: V3(0, 0, 0), owner: f, owned: f.owned, own: marblesTick, sct: true, t: 0, L, n, geo: g, cd: new Map(), K, pk: powTag(f), shared: true, off: () => g.dispose() });
  }
  function marblesTick(pr, dt) {
    const f = pr.owner, A = pr.geo.attributes.position, end = pr.t > SCT.sec || !f.alive; pr.t += dt; let live = 0, dirty = false;
    pr.L.forEach((q, i) => {
      if (q.gone) return; q.t += dt; const u = clamp(q.t / q.d, 0, 1), v = clamp((q.t - q.d) / .5, 0, 1); if (end && q.on && Math.random() < .2 + dt) { q.on = false; q.v = V3(0, 2, 0); }
      if (!q.on) { q.s = max(0, q.s - dt * .3); q.v.y -= 16 * dt; q.b.addScaledVector(q.v, dt); if (q.s <= 0) { q.gone = true; q.b.y = -60; } } else live++;
      if (q.on && q.t > q.d + .5) { if (q.set) return; q.set = true; } dirty = true;
      const x = q.a.x + (q.b.x - q.a.x) * u, z = q.a.z + (q.b.z - q.a.z) * u, y = q.on ? q.a.y + (q.b.y - q.a.y) * u + 4 * .55 * u * (1 - u) + (u >= 1 ? Math.abs(sin(v * PI * 2)) * .16 * (1 - v) : 0) : q.b.y, e = q.r * (u + v * .3) * 2, c = cos(e), s = sin(e), G = q.G, k = i * pr.n * 3; for (let j = 0; j < pr.n * 3; j += 3) { const gy = G[j + 1] * c - G[j + 2] * s, gz = G[j + 1] * s + G[j + 2] * c; A.array[k + j] = x + G[j] * q.s; A.array[k + j + 1] = y + gy * q.s; A.array[k + j + 2] = z + gz * q.s; }
    }); if (dirty) A.needsUpdate = true;
    if (!end && pr.t > .3) for (const o of hitList()) {
      if (o === f || !o.alive || ally(o, f) || o.ground === false || o.iT > 0 || (pr.cd.get(o) || -9) > pr.t - SCT.cd) continue; const N = pr.L.filter(q => q.on && q.t > q.d && Math.abs(q.b.y - o.pos.y) < .6).map(q => [hypot(q.b.x - o.pos.x, q.b.z - o.pos.z), q]).sort((a, b) => a[0] - b[0]); if (!N.length || N[0][0] > SCT.r + xr(o)) continue; pr.cd.set(o, pr.t);
      for (const [l, q] of N.slice(0, 3)) if (l < 2) { q.on = false; q.v = V3(q.b.x - o.pos.x + rnd(-1, 1), 0, q.b.z - o.pos.z + rnd(-1, 1)).setLength(rnd(2.5, 5)).setY(rnd(3, 5)); }
      if (pr.owned) { const kv = o.vel && hypot(o.vel.x, o.vel.z) > 1 ? V3(o.vel.x, 0, o.vel.z).setLength(4) : o.fwd ? o.fwd().multiplyScalar(2.5) : V3(0, 0, 0); const W = pr.K.wind; if (W) { const q = N[0][1].b; kv.set(o.pos.x - q.x, 0, o.pos.z - q.z); if (kv.lengthSq() < .01) kv.set(o.pos.x - f.pos.x, 0, o.pos.z - f.pos.z); kv.setLength(pr.K.kb); } if (applyHit(o, pr.K.dmg, f, kv, W ? 'blast' : null, W ? 1 : .5, false, W ? null : { stg: SLIP, slip: 1 }, pr.pk)) f.addG(GAUGE.hit); } if (pr.K.wind) { sfx('he_wind', o); if (!o.hidden) { const q = o.pos.clone(); TF.pillar(q, .7, 2.6, 'wind', .45); TF.shock(q, 1.5, 'wind', { h: .6, life: .4 }); TF.burst(q.clone().setY(q.y + .6), .9, 'wind', 10, { up: 6, v: 4 }); } } else { sfx('slip', o); if (!o.hidden) TF.dust(o.pos, 6, .3, 2); }
    }
    if (live || pr.L.some(q => !q.gone)) return false; pr.off(); pr.dead = true; return true;
  }
  const SLIP = .95;

  // ===== 打ち返し（ハンマーの武器ボタン） =====
  // bat の間、前から来た弾・ロケット・飛ぶ斬撃・爆弾を打ち返す。持ち主が打った人に替わり、撃った人へまっすぐ飛ぶ（速さ1.35倍・威力1.5倍）
  const BAT = { r: 2.5, cos: -.1, spd: 1.35, dmg: 1.5 };
  // 通信対戦：当たりは撃った人の端末が決めるので、はじいたことが伝わる前に「当たった」が届く。だれの弾を いつ はじいたかをおぼえて、すぐあとに届いたその人の弾の当たりは受けない（1発につき1回）
  const PJ = { pj: 1 }, LATE = .45, back = (f, T) => { if (f.owned) (f.rfl = (f.rfl || []).filter(q => clock() - q[1] < LATE)).push([T, clock()]); };
  function reflected(f, by) { const i = (f.rfl || []).findIndex(q => q[0] === by && clock() - q[1] < LATE); if (i < 0) return false; f.rfl.splice(i, 1); return true; }
  function bat(f) {
    const front = p => { const dx = p.x - f.pos.x, dz = p.z - f.pos.z, L = hypot(dx, dz); return L < BAT.r && Math.abs(p.y - f.pos.y - .8) < 1.8 && (L < .7 || (dx * sin(f.yaw) + dz * cos(f.yaw)) / L > BAT.cos); };
    const ok = (p, T) => { f.batN = f.atkId; sfx('counter', f); sfx('bash', f); if (!f.hidden) { TF.burst(p.clone(), 1, el(f), 14, { v: 9 }); TF.shock(p.clone().setY(f.pos.y), 1.6, el(f), { h: .4 }); dmgText(f, '打ち返し！', '#ffd54a'); } if (f.owned) { f.addG(GAUGE.block); f.hs = max(f.hs || 0, .07); } if (f.isPlayer) shake(.16); };
    for (const pr of projs) {
      if (pr.own && !pr.bat || pr.fist || pr.dfl || pr.owner === f || ally(pr.owner, f) || pr.batF === f || !front(pr.g.position)) continue; const p = pr.g.position, T = pr.owner; pr.batF = f; ok(p); back(f, T);
      const q = T && T.alive ? V3(T.pos.x, midOf(T, .85), T.pos.z).sub(p) : f.fwd(), v = pr.vel.length() * BAT.spd; if (q.lengthSq() < .1) q.copy(f.fwd()); pr.vel.copy(q.setLength(v)); pr.owner = f; pr.owned = f.owned; pr.pk = powTag(f); if (pr.rk) pr.bm = BAT.dmg; else pr.dmg = (pr.dmg || C.SHOT[pr.k].dmg) * BAT.dmg; pr.kb = max(pr.kb || 3, 5); pr.nf = 0; pr.cw = 1; if (pr.hitSet) pr.hitSet.length = 0; pr.grp = null; pr.life = max(pr.life, 1.4); if (pr.aiSeen) pr.aiSeen.length = 0;
      if (pr.set) pr.set.clear(); if (pr.bat) { pr.T = T; pr.t = 0; } else if (pr.wv) { pr.yaw = Math.atan2(q.x, q.z); pr.g.rotation.y = pr.yaw; } else pr.g.quaternion.setFromUnitVectors(V3(0, 0, 1), q.clone().normalize());
    }
    for (const b of C.bombs) { if (b.batF === f || !b.vel || !front(b.g.position) || (b.owner && b.owner !== f && ally(b.owner, f))) continue; b.batF = f; ok(b.g.position); const d = f.fwd(); b.vel.set(d.x * 15, 5, d.z * 15); b.landed = false; b.fuse = .75; b.owner = f; b.owned = f.owned; b.pk = powTag(f, true); }
  }

  // ===== 弾をはじく（武器ボタンの はらい） =====
  // par の間、まわりの弾を外の上へ飛ばす（当たらなくなる）。どの端末でも同じ計算をする（ダメージを決めるのは撃った人の端末）
  function parry() {
    const fighters = C.fighters();
    for (const f of fighters) if (f.spOut && !projs.includes(f.spOut)) { f.spOut = null; if (f.p.wpn) f.p.wpn.visible = true; }   // 弾が全部片づけられた（ラウンドの始めなど）
    if (!projs.length && !C.bombs.length) return;
    for (const f of fighters) {
      if (!f.alive || f.state !== 'attack') continue; const M = f.mvD(), R = M.par; if (M.bat && f.st >= M.bat[0] && f.st <= M.bat[1]) bat(f); if (!R || f.st < R[0] || f.st > R[1]) continue;
      for (const pr of projs) {
        if (pr.own && !pr.bat || pr.fist || pr.dfl || pr.owner === f || ally(pr.owner, f)) continue; const p = pr.g.position, dx = p.x - f.pos.x, dz = p.z - f.pos.z, L = hypot(dx, dz); if (L > SPR.par || Math.abs(p.y - f.pos.y - .8) > 1.7) continue;
        const v = pr.vel.length(), a = Math.atan2(dx, dz) + rnd(-.5, .5); pr.vel.set(sin(a) * v * .55, v * .5, cos(a) * v * .55); back(f, pr.owner); pr.dfl = true; pr.owned = false; pr.life = min(pr.life, .4); if (!f.hidden) { TF.burst(p.clone(), .55, 'none', 9, { v: 7 }); } sfx('tip', f); sfx('bash', f, .5); if (f.owned) f.addG(GAUGE.block);
      }
    }
  }

  // 武器の軌跡（毎コマ。anim のあと）：振る技の間だけ、刃の根元から先までの帯を足す
  const RIB = { spA3: [-.1, .16, .75, 1.6], spSw: [-.1, .3, .4, 1.6], hA1: [-.1, .2, .5, 1.12, .2], hA2: [-.1, .2, .5, 1.12, .2], hA3: [-.1, .05, .5, 1.12, .2], hCs: [-.08, .05, .5, 1.3, .2], hRa: [-.14, .34, .5, 1.12, .22], hBt: [-.09, .16, .5, 1.12, .16], wMel: [-.05, .06, .6, 1.4, .18] }, _a = V3(0, 0, 0), _b = V3(0, 0, 0);
  // ハンマーの頭の大きさ：ためると3回ポンと大きくなる。必殺技では もっと大きくなる
  function headTick(f, dt) {
    const h = f.p.wpn && f.p.wpn.userData.head; if (!h) return; let k = 1; const s = f.state;
    if (s === 'charge') { const n = min(3, 1 + (f.st / .3 | 0)); k = f.st < .06 ? 1 : 1 + .24 * n; if (n > (f.hdN || 0) && f.st > .06) { f.hdN = n; f.hdP = 1; sfx('charge', f, .5 + .15 * n); if (!f.hidden) TF.burst(h.getWorldPosition(V3(0, 0, 0)), .5 + .15 * n, el(f), 5); } }
    else if (s === 'attack' && f.mv === 'cs' && f.st < f.mvD().hits[0].t + .55) k = f.mvLv === 2 ? 1.72 : 1.45; else if (s === 'special') k = SPK().headOf(f); else f.hdN = 0;
    f.hdK = (f.hdK || 1) + (k - (f.hdK || 1)) * min(1, dt * (k > (f.hdK || 1) ? 22 : 9)); f.hdP = max(0, (f.hdP || 0) - dt * 5); h.scale.setScalar(f.hdK * (1 + .22 * sin(f.hdP * PI)));
  }
  // 杖に乗ってすべる間：杖のうしろから、光の帯2本と星が尾を引く（ほうき星）
  function rideFx(f) {
    const w = f.fwd(), sd = V3(w.z, 0, -w.x), q = f.pos.clone().add(V3(0, .5, 0)).addScaledVector(w, -.35), e = el(f), t = f.st * 16;
    for (const k of [-1, 1]) { const c = q.clone().addScaledVector(sd, k * .2), h = .13 + .05 * sin(t + k); TF.ribAdd('ride' + k + f.slot, k < 0 ? 'gold' : e, c.clone().addScaledVector(sd, k * h).setY(c.y - .1), c.clone().addScaledVector(sd, -k * h).setY(c.y + .16), .3); }
    for (let i = 0; i < 2; i++) TF.PT.put(1, q.clone().add(V3(rnd(-.35, .35), rnd(-.3, .4), rnd(-.35, .35))), pick([0xffd84f, 0xffb71e, 0xffb71e, TF.hex(e)[2]]), w.clone().multiplyScalar(-rnd(1, 4)).addScaledVector(sd, rnd(-1.6, 1.6)).setY(rnd(.4, 2.8)), .55, .17, 5);
  }
  function trail(f, dt) {
    if (YO && (f.wt === 'yoyo' || f.yh)) f.yoDt = dt;   // 円盤の場所は、体を曲げて場所を合わせたあと（sync の最後）に決める
    headTick(f, dt); orbTick(f, dt); loadTick(f); { const k = thin(f), r = f.p.root; if (k > 0 || f.thinW) { r.scale.set(1 - .93 * k, 1 + .55 * k, 1 - .93 * k); f.thinW = k > 0; } }
    if (f.hidden || f.state !== 'attack' || !f.p.wpn) return; const M = f.mvD(), R = RIB[M.anim]; if (M.anim === 'wRa' && f.st < .56) rideFx(f); if (M.anim === 'lFl') flingFx(f); if (!R) return; const h = M.hits[0].t; if (f.st < h + R[0] || f.st > h + R[1]) return;
    f.p.root.updateMatrixWorld(); const w = f.p.wpn; TF.ribAdd('arm' + f.slot, el(f), _a.set(0, 0, R[2]).applyMatrix4(w.matrixWorld), _b.set(0, 0, R[3] * (f.hdK > 1.05 ? .7 + .3 * f.hdK : 1)).applyMatrix4(w.matrixWorld), R[4] || .15);
  }

  // ===== ヨーヨー（js/yoyo.js にぜんぶ入っている） =====
  const YO = window.YoyoKit ? window.YoyoKit({ ...C, seq, back, el }) : null; if (YO) { Object.assign(two, YO.two); Object.assign(anims, YO.anims); Object.assign(fx, YO.fx); SKA.orbit = 'yOrb'; }

  const mbDrop = f => { const c = f.state === 'charge', O = c ? MB.c : MB.n, k = c ? f.slC || 0 : 0; return [(O.spd + ((O.spd1 || O.spd) - O.spd) * k) * GIM.shot(f), O.g + ((O.g1 === undefined ? O.g : O.g1) - O.g) * k, O.life]; };   // 照準：玉の速さ・落ち方・飛ぶ秒
  const orbReach = f => { const O = ORB[orbLv(f) || (f.state === 'charge' ? 1 : 0)]; return O ? O.spd * O.life * GIM.shot(f) : 0; };   // 照準：練った玉の届く距離
  return { orbReach, mbDrop, YO, onCirc, knRate, two, anims, pose, reach, tipHit, fx, trail, parry, PJ, reflected, shoot: { lance, blocks, circle, marbles, ...(YO && YO.shoot) }, MB, BNK, SCT, SLIP, shootMarble, marbleNet, marble, marbleG, fling, flingWall, SPR, BAT, ORB, CIRC, WARP, orbLv, orbOff, fireOrb, orbNet, warp, thin, starG, thrustFx };
};
