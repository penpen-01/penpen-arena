// 決めポーズ・倒れ方・立っている時のくせ（FlairKit → game.js の FL。2027-01-01）
// win(f)：武器ごとの決めポーズ（表 WP）を始める。試合やラウンドに勝った瞬間と、「そうび」で武器を持ちかえた時（show）
// pose(f, dt, P)：Fighter.pose の答え P に、決めポーズか くせ（表 FG）を重ねる。anim から毎コマ
// ko(f, dt)：倒れた羽。当てられた向きへ回りながら ふっとび、はずんで、あおむけにのびて、ポンと消える。武器は手をはなれて飛ぶ。当たりや勝ち負けには関係しない（見た目だけ。pos は動かさない）
// cam(dt)：勝った瞬間のカメラ（勝った羽を前から見る）
window.FlairKit = function (C) {
  const { THREE, TF, V3, rnd, clamp, keyAt, groundAt, insideSolid, sfx, puff, fxBill, IMP, scene, camera, segHit } = C, PI = Math.PI, { sin, cos, min, max, abs, hypot } = Math;

  // ===== 武器ごとの決めポーズ =====
  // k：[時刻, 姿勢] を並べる（書かない値は構えのまま。最後の形で止まる）。腕の値は game.js の ANIMS と同じ（片手 ax…・両手 gx…）
  // tr：[始め, 終わり] 刃の跡・snd：[時刻, 音, 大きさ]・sh：きらんと光る時刻・fx：[時刻, すること]
  const hipL = { lw: 1, lhx: .5, lhy: .46, lhz: .16 };   // 両手持ちの左手を腰に
  const WP = {
    // 素手：はねて ばんざい2回 → 腰に手をあてて胸をはる
    none: { k: [[.12, { ax: .5, az: .5, lx: .5, lz: .5, dsq: -.2, hop: 0 }], [.3, { ax: -2.7, az: .5, lx: -2.7, lz: .5, dsq: .08, hop: .42, cx: -.12 }], [.46, { hop: 0, dsq: -.14, ax: -1.9, lx: -1.9 }], [.62, { ax: -2.8, lx: -2.8, hop: .34, dsq: .08 }], [.78, { hop: 0, dsq: -.16, cx: .05 }], [1, { ax: .32, ay: 0, az: .62, lx: .32, ly: 0, lz: .62, dsq: .03, cx: -.2, hx: .02, fx: .06, hop: 0 }]], snd: [[.2, 'jump', .6], [.52, 'jump', .6]], sh: 1 },
    // 片手剣：大きく1回ふりぬいて、はねながら剣を天へ。盾は前
    sword: { k: [[.18, { ax: -.5, ay: -.9, az: .5, roll: 1.4, spin: -.8, dsq: -.17, cx: .08, lean: 0, fz0: -.2, fz1: .16, gb: .2, hop: 0 }], [.36, { ax: -1.5, ay: 1, az: .1, roll: 1.45, spin: .9, lean: .1, dsq: -.08, fz0: .2, fz1: -.1 }], [.5, { ax: -1.9, ay: .3, roll: .6, spin: .3, dsq: -.16, hop: 0 }], [.72, { ax: -2.35, ay: -.1, az: .3, roll: 0, spin: -.5, lean: -.06, dsq: .07, hop: .36, cx: -.16, hx: .02 }], [.9, { hop: 0, dsq: -.12 }], [1.06, { ax: -2.3, ay: -.1, az: .32, spin: -.42, lean: -.05, dsq: .02, cx: -.14, hx: .04, cz: -.06, gb: .55, fz0: -.1, fz1: .14, fx: .05 }]], tr: [.24, .4], snd: [[.26, 'swSword', .8], [.6, 'jump', .5]], sh: .98 },
    // 大剣：1回転なぎはらい → どんと右の肩にかつぎ、左手は腰
    great: { k: [[.22, { gx: -.1, gy: .74, gz: .58, yw: -1.5, pt: -.08, rl: 1.57, tz: 0, spin: -.6, lean: 0, dsq: -.16, hop: 0, fx: .05 }], [.62, { yw: -1.5, pt: -.1, spin: PI * 2 - .2, lean: .08, dsq: -.06 }], [.84, { gx: -.34, gy: .86, gz: .34, yw: -.3, pt: -2, rl: 0, tz: .5, spin: PI * 2 + .2, dsq: .06, hop: .12, lw: 0 }], [1.0, { gx: -.4, gy: .74, gz: .3, yw: -.25, pt: -2.5, rl: 0, tz: .62, spin: PI * 2 + .42, hop: 0, dsq: -.1, ...hipL }], [1.16, { dsq: .03, cx: -.15, hx: .04, cz: .07, hz: -.05, fz0: -.08, fz1: .18, fx: .08 }]], tr: [.26, .62], snd: [[.3, 'swGreatR', .8], [.98, 'hitBlunt', .4]], sh: 1.1, dust: 1 },
    // 双剣：両手を広げて1回転 → 顔の前で交差 → 刃を左右の上へ開く
    dual: { k: [[.14, { ax: .2, ay: -.2, az: .7, roll: 1.45, bx: .2, by: -.2, bz: .7, broll: 1.45, spin: -.5, dsq: -.17, hop: 0 }], [.48, { ax: -.2, az: 1.35, bx: -.2, bz: 1.35, spin: PI * 2 - .1, dsq: .05, hop: .28 }], [.6, { ax: -1.75, ay: .75, az: .1, roll: .2, bx: -1.75, by: .75, bz: .1, broll: .2, spin: PI * 2, hop: 0, dsq: -.17, cx: .18, hx: -.14, lean: .08 }], [.82, { ax: -1.8, ay: .8, bx: -1.8, by: .8, dsq: -.17 }], [.96, { ax: -1.7, ay: -.25, az: .95, roll: 0, bx: -1.7, by: -.25, bz: .95, broll: 0, dsq: .06, cx: -.2, hx: .04, lean: -.06, fx: .07 }], [1.1, { dsq: 0 }]], tr: [.16, .5], hand: 'RL', snd: [[.2, 'swDualR', .8], [.88, 'swDual', .7]], sh: .98 },
    // グローブ：胸の前で拳を2回ぶつける → 右の拳を天へ
    glove: { k: [[.16, { ax: -1.3, ay: .1, az: .5, roll: -.8, bx: -1.3, by: .1, bz: .5, broll: -.8, ext: 1, bext: 1, dsq: -.06, hop: 0, wr: 0, bwr: 0 }], [.25, { ax: -1.35, ay: .95, az: .1, bx: -1.35, by: .95, bz: .1, ext: 1.05, bext: 1.05, dsq: -.12, cx: .1, hx: -.08 }], [.36, { ay: .2, az: .5, by: .2, bz: .5, dsq: -.06 }], [.46, { ay: .95, az: .1, by: .95, bz: .1, dsq: -.14 }], [.6, { ax: -.5, ay: .6, az: .2, bx: -.4, by: 0, bz: .3, spin: -.5, dsq: -.2, ext: .8 }], [.78, { ax: -2.9, ay: .05, az: .12, roll: -.1, ext: 1.3, bx: .2, by: 0, bz: .42, bext: .9, spin: .1, hop: .34, dsq: .08, cx: -.14, hx: .02 }], [.94, { hop: 0, dsq: -.12 }], [1.08, { ext: 1.2, dsq: 0, spin: .14, cz: .08, fx: .07, fz0: .1, fz1: -.08 }]], clap: [.25, .46], snd: [[.7, 'swFistH', .7]], sh: 1 },
    // 銃：くるくる2回まわして → 銃口を上へ向けて ふっと吹く
    gun: { k: [[.14, { ax: -1.1, ay: .1, az: .1, roll: 0, lx: .3, lz: .4, dsq: -.08, hop: 0 }], [.58, { ax: -1.35, roll: PI * 4, dsq: -.02, spin: .1 }], [.76, { ax: -2.0, ay: .5, az: .05, roll: PI * 4, lx: .34, ly: 0, lz: .66, spin: -.35, cx: .04, hx: .1, hz: -.05 }], [1.0, { hx: .14, dsq: -.03 }], [1.16, { ax: -2.55, ay: .05, az: .3, spin: -.5, cx: -.14, hx: -.02, cz: -.06, dsq: .02, fz0: -.08, fz1: .14, fx: .05 }]], snd: [[.16, 'swDual', .45], [.4, 'swDual', .4], [.98, 'rack', .4]], sh: 1.16, blow: .86 },
    // スナイパー：銃をくるりと立てて右の肩にかつぎ、左手で敬礼
    snipe: { k: [[.18, { gx: -.1, gy: .66, gz: .6, yw: .6, pt: -.9, rl: 0, tz: 0, dsq: -.12, hop: 0 }], [.5, { gx: -.28, gy: .8, gz: .48, yw: .1, pt: -2, tz: .2, dsq: .05, spin: .1 }], [.66, { gx: -.36, gy: .66, gz: .36, yw: -.1, pt: -2.35, rl: 0, tz: .36, dsq: -.1, lw: 1, lhx: .5, lhy: .6, lhz: .3 }], [.86, { lhx: .34, lhy: 1.2, lhz: .36, dsq: .04, cx: -.1, hx: .02, spin: .2 }], [1, { dsq: 0, fx: .01 }]], snd: [[.3, 'rack', .5], [.62, 'bolt', .7]], sh: .92 },
    // ロケットランチャー：両手で頭の上へ2回持ち上げる
    rocket: { k: [[.16, { gy: .8, gz: .3, dsq: -.16, hop: 0 }], [.36, { gx: -.1, gy: 1.42, gz: .06, yw: .5, dsq: .08, hop: .2, cx: -.06 }], [.52, { gy: 1.24, hop: 0, dsq: -.12 }], [.7, { gy: 1.46, hop: .2, dsq: .08 }], [.86, { gy: 1.34, hop: 0, dsq: -.1 }], [1, { gx: -.1, gy: 1.4, gz: .06, yw: .5, dsq: 0, fx: .07 }]], snd: [[.24, 'jump', .5], [.58, 'jump', .5]], sh: 1 },
    // 槍：頭の上でぐるぐる回して → 石づきを とんと床につき、左手は腰
    spear: { k: [[.18, { gx: 0, gy: 1.34, gz: .12, yw: .5, pt: -.04, rl: 0, tz: 0, sl: -.28, spin: 0, dsq: -.06, hop: 0 }], [.68, { yw: PI * 4 + .5, dsq: .04 }, 1], [.84, { gx: -.4, gy: 1.02, gz: .4, yw: PI * 4, pt: -1.3, sl: .1, dsq: .05 }], [.98, { gx: -.58, gy: .66, gz: .34, yw: PI * 4, pt: -1.54, sl: .38, dsq: -.1, spin: .25, ...hipL }], [1.14, { dsq: .03, cx: -.16, hx: .03, cz: .06, fz0: .02, fz1: .12, fx: .06 }]], tr: [.2, .68], snd: [[.2, 'swSpear', .7], [.44, 'swSpear', .7], [.96, 'hitBlunt', .35]], sh: 1.08, dust: .97 },
    // ハンマー：かついだまま1回転 → 頭を床へどすん → 柄に両手をかけて胸をはる
    hammer: { k: [[.24, { gx: -.3, gy: .7, gz: .5, yw: -1.5, pt: -.06, rl: PI / 2, tz: 0, spin: -.5, dsq: -.16, hop: 0 }], [.62, { yw: -1.4, spin: PI * 2 - .1, lean: -.06, dsq: -.04 }], [.78, { gx: 0, gy: 1.1, gz: .5, yw: 0, pt: -1.4, rl: 0, spin: PI * 2, dsq: .1, hop: .2, lean: -.1 }], [.9, { gx: 0, gy: .62, gz: .74, pt: .84, hop: 0, dsq: -.2, lean: .1, cx: .1 }], [1.1, { gx: 0, gy: .7, gz: .68, pt: .98, dsq: 0, lean: 0, cx: -.16, hx: .04, fz0: -.06, fz1: .1, fx: .08 }]], tr: [.28, .62], snd: [[.3, 'swHam', .8], [.89, 'hitBluntH', .6]], sh: 1.08, slam: .9 },
    // 杖：両手で高くかかげて1回転 → 星が ふき出す
    staff: { k: [[.18, { gx: -.1, gy: .6, gz: .56, yw: 0, pt: -1.2, tz: 0, sl: 0, lw: 0, spin: -.5, dsq: -.16, hop: 0 }], [.62, { gx: -.06, gy: 1.06, gz: .5, pt: -1.5, spin: PI * 2, dsq: .07, hop: .3, cx: -.1 }], [.8, { hop: 0, dsq: -.12 }], [.96, { gx: -.06, gy: 1.1, gz: .46, pt: -1.56, dsq: .03, cx: -.16, hx: -.04, fx: .07 }]], snd: [[.3, 'magic', .6]], sh: .96, stars: .96 },
    // パチンコ：高くかかげて、右の手もつき上げる（ゴムが びよんとゆれる）
    sling: { k: [[.16, { gx: .5, gy: .56, gz: .6, pt: -1.3, dsq: -.17, hop: 0, pl: .05, hr: .05 }], [.36, { gx: .42, gy: 1.06, gz: .42, pt: -1.5, rhx: -.46, rhy: 1.3, rhz: .2, rw: 1, hop: .36, dsq: .08, cx: -.12 }], [.52, { hop: 0, dsq: -.14, rhx: -.54, rhy: .9, rhz: .3, gy: .86 }], [.7, { gx: .44, gy: 1.12, gz: .4, rhx: -.44, rhy: 1.36, rhz: .18, hop: .3, dsq: .08, spin: .2 }], [.86, { hop: 0, dsq: -.12 }], [1, { dsq: 0, cx: -.16, hx: 0, cz: .07, fx: .07, fz0: .08, fz1: -.06 }]], snd: [[.22, 'jump', .6], [.56, 'jump', .6]], sh: 1, stars: 1 },
    // ヨーヨー：体の横で大きく1周まわして → 高く上げて、受け止める（円盤の動きは js/yoyo.js の WIN）
    yoyo: { k: [[.14, { rhx: -.74, rhy: .78, rhz: .34, lhx: .6, lhy: .6, lhz: .36, dsq: -.16, spin: 0, lean: .06, hop: 0 }], [.3, { rhx: -.74, rhy: 1.0, rhz: .6, dsq: -.04 }], [.42, { rhy: 1.42, rhz: .1, dsq: .06, cx: -.1 }], [.54, { rhy: .96, rhz: -.16, lean: -.04 }], [.66, { rhx: -.66, rhy: .66, rhz: .5, dsq: -.18, cx: .1, lean: .08 }],
      [.8, { rhx: -.5, rhy: 1.5, rhz: .2, lhx: .72, lhy: 1.1, lhz: .16, dsq: .1, hop: .3, cx: -.2, hx: -.1, lean: -.04, spin: .1 }], [.98, { hop: 0, dsq: -.12 }], [1.12, { rhx: -.58, rhy: 1.4, rhz: .36, lhx: .5, lhy: .58, lhz: .16, spin: -.3, dsq: .02, cx: -.16, hx: .02, cz: .05, lean: 0, fx: .07, fz0: .08, fz1: -.05 }]], snd: [[.18, 'swYoR', .6], [.7, 'swYo', .7], [1.0, 'yoCatch', .6]], sh: 1.02, stars: 1.02 },
  };
  // [時刻, 姿勢, 線形か] → 値ごとのキー
  const keysOf = W => W.K || (W.K = (() => { const K = {}; for (const [t, o, l] of W.k) for (const c in o) { (K[c] || (K[c] = [[0, null]])).push([t, o[c], l]); } W.end = W.k[W.k.length - 1][0]; return K; })());
  const HOLD = 1.5;   // 「そうび」で見せる時、最後の形で止まる秒

  function win(f, dur) { if (!f || !WP[f.wt]) return; f.wpW = true; f.wpT = -1; f.wpD = dur || 0; }
  const stop = f => { f.wpT = -1; f.wpW = false; f.fgT = f.fgN = 0; };
  const still = f => f.state === 'idle' && f.ground !== false && !(f.slipT > 0) && !(f.flatT > 0) && !f.crawl && !f.sld && !f.clb && !f.lad && !f.hng;
  function pose(f, dt, P, spd) {
    if (f.wpW && !(f.wpT >= 0) && still(f) && f.p.wpn !== undefined) { if (f.p.wpn && !f.p.wpn.visible) return P; f.wpT = 0; f.wpI = 0; f.snap(); if (f.p.glove) f.glT = -9; }
    if (!(f.wpT >= 0)) return habit(f, dt, P, spd);
    if (!still(f) || spd > 1.2) { stop(f); return P; }
    const W = WP[f.wt], K = keysOf(W), t0 = f.wpT, t = f.wpT += dt, p0 = f.pose0 || {}, D = f.wpD; if (D && t > W.end + D) { stop(f); return P; }
    P.keyed = true; const q = min(1, t / .14); for (const c in p0) if (!(c in K) && typeof P[c] === 'number' && typeof p0[c] === 'number') P[c] = p0[c] + (P[c] - p0[c]) * q;
    for (const c in K) P[c] = keyAt(K[c], t, p0[c] !== undefined ? p0[c] : P[c] || 0);
    if (t > W.end) { const u = t - W.end, k = min(1, u / .3); P.dsq = (P.dsq || 0) + sin(u * 5) * .018 * k; P.cx = (P.cx || 0) + sin(u * 5) * .02 * k; }   // 止まっている間も息をする
    events(f, W, t0, t); return P;
  }
  const a = V3(0, 0, 0), b = V3(0, 0, 0);
  function events(f, W, t0, t) {
    const at = x => x !== undefined && t0 < x && t >= x; for (const [x, n, v] of W.snd || []) if (at(x)) sfx(n, f, v);
    if (at(W.sh)) { sfx('tip', f, .8); f.joyT = max(f.joyT || 0, 1.5); } if (f.hidden) return; const p = f.p, w = p.wpn;
    if (W.tr && w && t >= W.tr[0] && t <= W.tr[1]) { p.root.updateMatrixWorld(); const z = w.userData.tipZ || .9; for (const h of W.hand || 'R') { const g = h === 'L' ? p.off : w; if (g) TF.ribAdd('wp' + h + f.slot, f.el, a.set(0, 0, z * .45).applyMatrix4(g.matrixWorld), b.set(0, 0, z + .15).applyMatrix4(g.matrixWorld), .2); } }
    for (const x of W.clap || []) if (at(x)) { sfx('hitBlunt', f, .55); const c = f.pos.clone().addScaledVector(f.fwd(), .75).setY(f.pos.y + .78); fxBill(IMP.star, c, 0xffffff, .14, 1, false); fxBill(IMP.ring, c, 0xffb21a, .2, .8, true); TF.shards(c, 7, TF.hex(f.el), { v: 5, up: 2 }); }
    if (at(W.slam)) { const c = f.pos.clone().addScaledVector(f.fwd(), 1.2); c.y = groundAt(c.x, c.z, f.pos.y + .6); TF.shock(c, 1.7, f.el, { h: .5, life: .4 }); TF.dust(c, 10, .5, 3); TF.crackRound(c, 1.1, f.el, 1.2); }
    if (at(W.dust)) TF.dust(f.pos, 7, .5, 2.4);
    if (at(W.blow)) { p.root.updateMatrixWorld(); const c = f.tipPos(); for (let i = 0; i < 4; i++) TF.dot(c, 0xd8d2c4, V3(rnd(-.3, .3), rnd(.7, 1.3), rnd(-.3, .3)), .6, .13, -.5); }
    if (at(W.stars)) { const c = f.tipPos(); TF.burst(c, 1, f.el === 'none' ? 'gold' : f.el, 12, { up: 5, v: 5 }); TF.shards(c, 12, TF.hex('gold'), { v: 5, up: 5, s: .13, grav: 12 }); }
    if (at(W.sh) && w) { const c = f.wt === 'glove' ? p.hand.getWorldPosition(V3(0, 0, 0)).setY(f.pos.y + 1.75) : f.wt === 'none' ? f.pos.clone().setY(f.pos.y + 1.9) : f.tipPos(); fxBill(IMP.star, c, 0xffffff, .3, .95, false); fxBill(IMP.ring, c, 0xffc928, .32, .9, true); TF.shards(c, 6, TF.hex('gold'), { v: 3, up: 1.5, s: .1 }); }
  }

  // ===== 立っている時のくせ（5〜9秒 動かずにいると。体だけ動かす。腕と武器はそのまま） =====
  const FG = [
    [[0, {}], [.3, { spin: .42, hz: .06, cz: .04 }], [.95, { spin: .42, hz: .06, cz: .04 }], [1.3, { spin: -.42, hz: -.06, cz: -.04 }], [1.95, { spin: -.42, hz: -.06, cz: -.04 }], [2.3, {}]],                         // きょろきょろ
    [[0, {}], [.4, { dsq: -.1, cx: .1 }], [.9, { dsq: .13, cx: -.24, hx: -.16 }], [1.5, { dsq: .14, cx: -.26, hx: -.18 }], [1.75, { dsq: -.08, cx: .06, hx: .03 }], [2.05, {}]],                                    // のび
    [[0, {}], [.16, { fz1: .13, cz: .05, hx: -.05 }], [.32, { cz: .05, hx: -.05 }], [.48, { fz1: .13, cz: .05, hx: -.05 }], [.64, { cz: .05, hx: -.05 }], [.8, { fz1: .13, cz: .05, hx: -.05 }], [.96, { cz: .05 }], [1.2, {}]],   // 足をとんとん
    [[0, {}], [.14, { dsq: -.12 }], [.3, { dsq: .06, hop: .16 }], [.44, { dsq: -.12, hop: 0 }], [.6, { dsq: .06, hop: .16 }], [.76, { dsq: -.1, hop: 0 }], [.95, {}]],                                                 // ぴょんぴょん
  ].map(L => { const K = {}, C = new Set(); L.forEach(([, o]) => Object.keys(o).forEach(c => C.add(c))); for (const c of C) K[c] = L.map(([t, o]) => [t, o[c] || 0]); return { K, end: L[L.length - 1][0] }; });
  function habit(f, dt, P, spd) {
    if (f.state !== 'idle' || spd > .3 || P.keyed || f.winT || f.loseT || f.guardT || f.ground === false || f.flash > 0 || C.held(f)) { f.fgT = 0; f.fgN = 0; return P; }
    f.fgT = (f.fgT || 0) + dt; if (!f.fgN) f.fgN = rnd(5, 9); if (f.fgT < f.fgN) return P; if (f.fgK === undefined || f.fgA !== f.fgN) { f.fgA = f.fgN; f.fgK = ((f.fgK === undefined ? (f.slot || 0) : f.fgK) + 1 + Math.floor(Math.random() * (FG.length - 1))) % FG.length; }
    const G = FG[f.fgK], t = f.fgT - f.fgN; if (t > G.end) { f.fgT = 0; f.fgN = 0; return P; } for (const c in G.K) P[c] = (P[c] || 0) + keyAt(G.K[c], t, 0); return P;
  }

  // ===== 倒れ方 =====
  // out 床にのびてから消えるまで・h 体のまん中の高さ・lie 寝た時の体のまん中の高さ
  const KO = { g: 21, vy: [4.6, 6.6], v: [2.4, 6], h: .72, lie: .43, out: 1.75, pop: .22 };
  function koStart(f) {
    const p = f.p, m = p.model, src = f.lastBy && f.lastBy !== f ? f.lastBy : null, d = V3(f.kb ? f.kb.x : 0, 0, f.kb ? f.kb.z : 0), L = d.length(); if (L < .5) { if (src) d.set(f.pos.x - src.pos.x, 0, f.pos.z - src.pos.z); if (d.lengthSq() < .01) d.copy(f.fwd()).multiplyScalar(-1); } d.normalize();
    const k = clamp((L - 2) / 8, 0, 1), q = { p: f.pos.clone(), v: d.clone().multiplyScalar(KO.v[0] + (KO.v[1] - KO.v[0]) * k), vy: KO.vy[0] + (KO.vy[1] - KO.vy[0]) * k, yaw: Math.atan2(-d.x, -d.z), a: 0, n: 0, turn: k > .35 ? PI * 2.5 : PI * .5, t: 0, w: null, gone: false }; q.air = q.vy * 2 / KO.g;
    p.root.rotation.set(0, q.yaw, 0); m.rotation.set(0, 0, 0); m.position.set(0, 0, 0); if (f.sqv !== undefined) f.sqv += 3; drop(f, q, d); return q;
  }
  // 武器が手からはなれて、くるくる飛んで床へ（形を借りた写し。元の武器はかくす。グローブと盾は持ったまま）
  function drop(f, q, d) {
    const p = f.p, w = p.wpn; if (!w || !w.visible || p.glove || f.hidden) return; p.root.updateMatrixWorld(true);
    const g = new THREE.Group(), inv = new THREE.Matrix4().copy(w.matrixWorld).invert(); w.traverseVisible(o => { if (!o.isMesh || o.isSkinnedMesh) return; const c = new THREE.Mesh(o.geometry, o.material); c.castShadow = o.castShadow; c.matrixAutoUpdate = false; c.matrix.multiplyMatrices(inv, o.matrixWorld); c.onBeforeRender = o.onBeforeRender; g.add(c); });
    w.matrixWorld.decompose(g.position, g.quaternion, g.scale); scene.add(g); w.visible = false; const s = V3(-d.z, 0, d.x).multiplyScalar(rnd(-2, 2));
    q.w = { g, hid: w, v: V3(d.x * 2.2 + s.x, rnd(6.5, 8), d.z * 2.2 + s.z), ax: V3(rnd(-1, 1), rnd(-.3, .3), rnd(-1, 1)).normalize(), sp: rnd(11, 15), n: 0 };
  }
  const _q = new THREE.Quaternion();
  function weapon(q, dt) {
    const w = q.w; if (!w || w.rest) return; w.v.y -= KO.g * dt; const o = w.g.position, nx = o.x + w.v.x * dt, nz = o.z + w.v.z * dt; if (insideSolid(V3(nx, max(o.y, .4), nz))) { w.v.x *= -.3; w.v.z *= -.3; } else { o.x = nx; o.z = nz; } o.y += w.v.y * dt; w.g.quaternion.premultiply(_q.setFromAxisAngle(w.ax, w.sp * dt));
    const y = groundAt(o.x, o.z, o.y + .5) + .14; if (o.y < y && w.v.y < 0) { o.y = y; sfx('hitBlade', { pos: o }, w.n ? .2 : .4); if (w.n++) { w.rest = true; flat(w.g); } else { w.v.y = 3.2; w.v.x *= .4; w.v.z *= .4; w.sp *= .6; } }
  }
  // 床に寝かせる：武器の長い方（z）を水平に
  const flat = g => { const z = V3(0, 0, 1).applyQuaternion(g.quaternion), yw = Math.atan2(z.x, z.z); g.quaternion.setFromEuler(new THREE.Euler(0, yw, PI / 2, 'YXZ')); };
  function ko(f, dt) {
    f.st += dt; const p = f.p, r = p.root, m = p.model, q = f.koQ || (f.koQ = koStart(f)); if (q.gone) return; q.t += dt; weapon(q, dt);
    if (q.n < 3) {
      q.vy -= KO.g * dt; const nx = q.p.x + q.v.x * dt, nz = q.p.z + q.v.z * dt, A = C.fence(); if (insideSolid(V3(nx, q.p.y + .5, nz)) || (A && (abs(nx) > A || abs(nz) > A))) { q.v.multiplyScalar(-.35); } else { q.p.x = nx; q.p.z = nz; }
      q.p.y += q.vy * dt; if (!q.n) q.a = -q.turn * (1 - Math.pow(1 - min(1, q.t / q.air), 1.35)); const y = groundAt(q.p.x, q.p.z, q.p.y + .5);
      if (q.p.y <= y && q.vy < 0) { q.p.y = y; q.a = -PI / 2; q.n++; const v = -q.vy; if (!f.hidden) TF.dust(q.p, q.n < 2 ? 9 : 4, .5, q.n < 2 ? 2.8 : 1.6); sfx('hitBlunt', { pos: q.p }, q.n < 2 ? .5 : .22); f.sqv = (f.sqv || 0) - (q.n < 2 ? 5.5 : 2.5); q.v.multiplyScalar(.45); q.vy = q.n < 2 ? max(2.4, v * .42) : 1.3; if (q.n === 3) { q.vy = 0; q.land = q.t; } }
    }
    const lieK = min(1, abs(sin(q.a))), h = KO.h, L = q.n ? 1 : min(1, q.t / q.air); m.rotation.set(q.a, 0, 0); m.position.set(0, h - h * cos(q.a) - (h - KO.lie) * lieK * L, -h * sin(q.a)); r.position.copy(q.p); if (f.squash) f.squash(dt, 0);
    // ひれと足：飛んでいる間は ばたばた、のびたら ぴくぴく
    const u = q.n < 3 ? sin(q.t * 34) * .5 : abs(sin((q.t - q.land) * 9)) * max(0, .28 - (q.t - q.land) * .4); for (let i = 0; i < 2; i++) { const F = p.feet[i]; F.position.y = .08; F.position.z = .12 + (i ? u : -u) * .16; F.rotation.x = -.5 + (i ? u : -u); }
    if (!p.two) { const o = min(1, q.t / .15); p.arm.rotation.set(-1.9 * o + u * .5, 0, 1.0 * o * p.ws); p.lf.rotation.set(-1.9 * o - u * .5, 0, 1.0 * o); } p.stars.visible = q.n > 0; if (p.stars.visible) p.stars.rotation.y += dt * 6;
    // ポンと消える
    const e = q.t - KO.out; if (e > 0) { const k = max(0, 1 - e / KO.pop); r.scale.setScalar(max(.001, k * (1 + .5 * sin(k * PI)))); if (q.w) q.w.g.scale.setScalar(max(.001, k)); if (!q.pop) { q.pop = 1; sfx('jump', { pos: q.p }, .8); if (!f.hidden) { const c = q.p.clone().setY(q.p.y + .5); TF.dust(q.p, 10, .5, 2.2); TF.shards(c, 12, TF.hex('gold'), { v: 4.5, up: 4, s: .13, grav: 11 }); fxBill(IMP.ring, c, 0xffc928, .3, 1.6, true); } } if (!k) { q.gone = true; r.visible = false; r.scale.setScalar(1); off(q); } }
  }
  const off = q => { if (q.w) { scene.remove(q.w.g); q.w.g.clear(); } };
  // もとにもどす（復活・次のラウンド・表彰の前）
  function koEnd(f) { const q = f.koQ; if (!q) return; f.koQ = null; off(q); if (q.w && f.p.wpn === q.w.hid) q.w.hid.visible = true; const p = f.p, m = p.model; p.root.scale.setScalar(1); p.root.rotation.set(0, f.yaw, 0); m.rotation.set(0, 0, 0); m.position.set(0, 0, 0); p.stars.visible = false; }

  // ===== 勝った瞬間のカメラ：少し待ってから、勝った羽を前から見る =====
  const WC = { wait: .55, d: 4.05, y: 1.2, look: 1.02, side: [.5, -.5, 1.05, -1.05, 1.7, -1.7, 2.5, -2.5, PI] }; let wc = null;
  function camOn(f) { wc = f ? { f, t: 0, d: null } : null; }
  function cam(dt) {
    if (!wc) return false; const f = wc.f; if (!f.alive || !C.ending()) { wc = null; return false; } wc.t += dt; if (wc.t < WC.wait) return false;
    const o = f.pos.clone().setY(f.pos.y + WC.look); if (!wc.d) { let best = -1; for (const s of WC.side) { const d = V3(sin(f.yaw + s), .1, cos(f.yaw + s)).normalize(), L = segHit(o, d, WC.d + .4); if (L > best + .3) { best = L; wc.d = d; wc.L = min(WC.d, L - .35); } if (L >= WC.d + .3) break; } if (wc.L < 1.9) { wc = null; return false; } wc.y = f.pos.y; }
    const u = min(1, (wc.t - WC.wait) / 1.8), L = wc.L * (1 - .12 * u); C.setFov(46); camera.position.copy(o).addScaledVector(wc.d, L).setY(wc.y + WC.y + .12 * u); o.y = wc.y + WC.look + .12; camera.lookAt(o); return true;
  }
  return { WP, FG, win, show: f => win(f, HOLD), stop, pose, ko, koEnd, camOn, cam, KO };
};
