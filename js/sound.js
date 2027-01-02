// ペンペン ジオラマバトルアリーナ：音（効果音とBGM）
// 音のファイルは使わず、Web Audio API でその場で波形を作って鳴らす（読み込み待ちがなく、素材のライセンスの心配もない）
// スマホのブラウザは、画面に最初にさわるまで音を出せない。そのときに準備する
// BGM と効果音はどちらも仮。あとで差し替えられるように、ここ1か所にまとめている
window.Snd = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  const LEVEL = [0, .35, .7, 1];         // 音量の段階：なし・小・中・大
  const BASE = { bgm: .32, se: .9 };     // 「大」のときの大きさ
  const lv = { bgm: 2, se: 2 };
  let ctx = null, bus = {}, NB = null, RM = null, PK = 1, want = null, cur = null, pace = 1, voices = 0;
  const last = {};                       // 同じ音が一度に重なりすぎないように、最後に鳴らした時刻を覚える
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx || !AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    if (FX.warm) FX.warm();   // 武器の音の波形を、すきまの時間に作っておく（js/foley.js）
    const out = ctx.createDynamicsCompressor();   // 大きい音が重なっても割れないように
    out.threshold.value = -12; out.knee.value = 10; out.ratio.value = 5; out.attack.value = .003; out.release.value = .2;
    out.connect(ctx.destination);
    for (const k of ['bgm', 'se']) { bus[k] = ctx.createGain(); bus[k].connect(out); }
    applyVol(true);
    NB = noiseBuf(ctx);   // ノイズ（シャッ・ドンの材料）
    // 無音を一度鳴らす（iPhone で音を出せる状態にするため）
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
    setInterval(tick, 30);
  }
  function unlock() { init(); if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); }
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, unlock, true);
  // 別のアプリやタブに切り替えたら止める
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
  });
  function applyVol(now) {
    if (!ctx) return;
    for (const k of ['bgm', 'se']) {
      const v = BASE[k] * LEVEL[lv[k]];
      if (now) bus[k].gain.value = v; else bus[k].gain.setTargetAtTime(v, ctx.currentTime, .05);
    }
  }

  // ----- 音の部品 -----
  // osc：決まった高さの音。f→f2 へ高さを変えながら、dur 秒で消える
  function osc(dst, t, o) {
    const { type = 'sine', f, f2, dur, vol = .5, a = .005, lp } = o;
    const os = ctx.createOscillator(), g = ctx.createGain();
    os.type = type; os.frequency.setValueAtTime(f * PK, t);
    if (f2) os.frequency.exponentialRampToValueAtTime(f2 * PK, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let n = os;
    if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; n.connect(fl); n = fl; }
    n.connect(g); g.connect(dst);
    os.start(t); os.stop(t + dur + .02);
  }
  // noise：ザッ・シュッという音。フィルターの位置 f→f2 を動かすと、風を切る音になる
  function noise(dst, t, o) {
    const { dur, vol = .5, a = .003, type = 'bandpass', f = 1000, f2, q = 1 } = o;
    const s = ctx.createBufferSource(); s.buffer = NB; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f * PK, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2 * PK, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dst);
    s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  const arp = (d, t, notes, gap, o) => notes.forEach((m, i) => osc(d, t + i * gap, Object.assign({ f: mtof(m) }, o)));

  // ----- 効果音（関数は鳴り終わるまでの秒数を返す） -----
  const SE = {
    // 画面のボタン
    tap: (d, t) => { osc(d, t, { f: 760, f2: 1180, dur: .07, vol: .32 }); return .08; },
    back: (d, t) => { osc(d, t, { f: 720, f2: 430, dur: .08, vol: .28 }); return .09; },
    start: (d, t) => { arp(d, t, [72, 76, 79, 84], .06, { type: 'triangle', dur: .24, vol: .26 }); return .45; },
    equip: (d, t) => { osc(d, t, { type: 'triangle', f: mtof(84), dur: .14, vol: .28 }); osc(d, t + .07, { type: 'triangle', f: mtof(91), dur: .28, vol: .28 }); return .36; },
    poke: (d, t) => { osc(d, t, { type: 'triangle', f: 900, f2: 1500, dur: .09, vol: .26 }); osc(d, t + .08, { type: 'triangle', f: 1400, f2: 1000, dur: .1, vol: .22 }); return .2; },
    deny: (d, t) => { osc(d, t, { type: 'square', f: 220, dur: .08, vol: .16, lp: 1200 }); osc(d, t + .1, { type: 'square', f: 196, dur: .12, vol: .16, lp: 1200 }); return .24; },
    // 攻撃（振る音は武器の種類で変える）
    swing: (d, t) => { noise(d, t, { f: 900, f2: 3800, q: 1.2, dur: .15, vol: 1.1, a: .02 }); return .17; },
    swingBig: (d, t) => { noise(d, t, { f: 300, f2: 1400, dur: .3, vol: .75, a: .05 }); osc(d, t, { f: 140, f2: 60, dur: .25, vol: .25 }); return .32; },
    punch: (d, t) => { noise(d, t, { type: 'lowpass', f: 1600, f2: 500, dur: .09, vol: .9 }); return .1; },
    spin: (d, t) => { noise(d, t, { f: 400, f2: 2600, q: 1.4, dur: .22, vol: .9, a: .03 }); noise(d, t + .18, { f: 2600, f2: 500, q: 1.4, dur: .25, vol: .8, a: .03 }); return .45; },
    // 当たった音（炎はパチパチ、氷はキラン）
    hit: (d, t) => { osc(d, t, { f: 190, f2: 55, dur: .16, vol: .7 }); osc(d, t, { type: 'triangle', f: 640, f2: 200, dur: .07, vol: .28 }); noise(d, t, { type: 'lowpass', f: 3200, f2: 600, dur: .08, vol: .8 }); return .18; },
    hitFire: (d, t) => {
      SE.hit(d, t); noise(d, t, { type: 'lowpass', f: 900, dur: .35, vol: .22, a: .02 });
      for (let i = 0; i < 5; i++) noise(d, t + .03 + i * .035 + Math.random() * .02, { type: 'highpass', f: 2500, dur: .03, vol: .3 });
      return .38;
    },
    hitShock: (d, t) => { SE.hit(d, t); for (let i = 0; i < 4; i++) osc(d, t + .02 + i * .035, { type: 'square', f: 1800 - i * 300, f2: 900, dur: .03, vol: .1, lp: 5000 }); return .2; },
    // ガード：盾に当たる金属音。ガードブレイク：割れるような低い音
    weak: (d, t) => { osc(d, t, { type: 'triangle', f: mtof(91), dur: .16, vol: .2 }); osc(d, t + .045, { type: 'triangle', f: mtof(98), dur: .24, vol: .18 }); return .3; },   // 弱点に入った
    guard: (d, t) => { osc(d, t, { type: 'triangle', f: 1250, f2: 1150, dur: .22, vol: .26 }); osc(d, t, { type: 'triangle', f: 1870, dur: .14, vol: .14 }); noise(d, t, { type: 'highpass', f: 2500, dur: .06, vol: .5 }); return .24; },
    guardBreak: (d, t) => { noise(d, t, { type: 'lowpass', f: 2600, f2: 300, dur: .35, vol: .9 }); osc(d, t, { type: 'square', f: 400, f2: 90, dur: .35, vol: .16, lp: 1500 }); return .36; },
    bash: (d, t) => { noise(d, t, { type: 'lowpass', f: 1400, f2: 300, dur: .1, vol: 1 }); osc(d, t, { f: 160, f2: 70, dur: .12, vol: .5 }); return .13; },
    counter: (d, t) => { osc(d, t, { type: 'triangle', f: mtof(88), dur: .1, vol: .22 }); osc(d, t + .06, { type: 'triangle', f: mtof(95), dur: .2, vol: .2 }); return .26; },
    // ため：はじめ（低くうなる）とためきり（キラン）
    charge: (d, t) => { osc(d, t, { type: 'sawtooth', f: 160, f2: 320, dur: .5, vol: .07, lp: 900 }); return .5; },
    tip: (d, t) => { osc(d, t, { type: 'square', f: 2350, f2: 3500, dur: .05, vol: .1 }); osc(d, t + .01, { type: 'triangle', f: 3140, dur: .2, vol: .2 }); noise(d, t, { f: 6500, q: 1.5, dur: .05, vol: .5 }); return .22; },   // 槍：穂先で当てた
    chargeFull: (d, t) => { osc(d, t, { type: 'triangle', f: mtof(96), dur: .25, vol: .2 }); osc(d, t + .04, { type: 'triangle', f: mtof(100), dur: .3, vol: .14 }); return .34; },
    // 必殺技：力がたまる音と、着地の地ひびき
    special: (d, t) => { osc(d, t, { type: 'sawtooth', f: 180, f2: 900, dur: .45, vol: .14, lp: 2400 }); arp(d, t + .05, [76, 79, 84, 88], .05, { type: 'triangle', dur: .18, vol: .14 }); return .5; },
    // 魔法の杖：火花・練る段が上がる（1〜3）・玉を飛ばす（1〜3）・当たる・消える・魔法陣・ワープ（消える・出る）
    spark: (d, t) => { osc(d, t, { type: 'triangle', f: 1400, f2: 2300, dur: .09, vol: .2 }); osc(d, t + .02, { f: 2800, dur: .08, vol: .1 }); return .12; },
    knead1: (d, t) => { arp(d, t, [76, 83], .06, { type: 'triangle', dur: .2, vol: .18 }); return .3; },
    knead2: (d, t) => { arp(d, t, [79, 83, 88], .055, { type: 'triangle', dur: .24, vol: .2 }); osc(d, t, { f: 330, f2: 500, dur: .3, vol: .16 }); return .4; },
    knead3: (d, t) => { arp(d, t, [83, 88, 91, 95], .05, { type: 'triangle', dur: .34, vol: .2 }); osc(d, t, { f: 220, f2: 440, dur: .45, vol: .24 }); osc(d, t, { type: 'sawtooth', f: 110, f2: 220, dur: .4, vol: .07, lp: 900 }); return .55; },
    orb1: (d, t) => { osc(d, t, { type: 'triangle', f: 900, f2: 420, dur: .16, vol: .3 }); noise(d, t, { f: 2600, f2: 1200, q: 1.2, dur: .12, vol: .4 }); return .18; },
    orb2: (d, t) => { osc(d, t, { type: 'triangle', f: 620, f2: 260, dur: .26, vol: .36 }); osc(d, t, { f: 220, f2: 120, dur: .24, vol: .4 }); noise(d, t, { f: 1800, f2: 700, q: 1, dur: .22, vol: .6, a: .01 }); return .28; },
    orb3: (d, t) => { osc(d, t, { f: 260, f2: 70, dur: .5, vol: .8 }); osc(d, t, { type: 'sawtooth', f: 420, f2: 140, dur: .4, vol: .12, lp: 1600 }); noise(d, t, { type: 'lowpass', f: 2400, f2: 300, dur: .45, vol: .8, a: .01 }); arp(d, t + .02, [88, 84, 79], .05, { type: 'triangle', dur: .2, vol: .12 }); return .52; },
    orbHit: (d, t) => { osc(d, t, { type: 'triangle', f: 1200, f2: 300, dur: .2, vol: .32 }); noise(d, t, { f: 3200, f2: 900, q: .9, dur: .2, vol: .7 }); arp(d, t + .02, [91, 86], .05, { type: 'triangle', dur: .16, vol: .12 }); return .26; },
    fizz: (d, t) => { osc(d, t, { type: 'triangle', f: 900, f2: 160, dur: .3, vol: .24 }); noise(d, t, { type: 'highpass', f: 2600, dur: .22, vol: .3, a: .01 }); return .32; },
    magic: (d, t) => { arp(d, t, [72, 76, 79, 84, 88, 91], .04, { type: 'triangle', dur: .26, vol: .14 }); osc(d, t, { f: 180, f2: 360, dur: .4, vol: .2 }); return .5; },
    warp: (d, t) => { osc(d, t, { type: 'triangle', f: 500, f2: 2600, dur: .16, vol: .26 }); noise(d, t, { f: 1200, f2: 5000, q: 1.5, dur: .16, vol: .5, a: .03 }); return .18; },
    warpIn: (d, t) => { osc(d, t + .05, { type: 'triangle', f: 2400, f2: 700, dur: .18, vol: .26 }); osc(d, t + .16, { type: 'triangle', f: 1760, dur: .16, vol: .14 }); return .3; },
    starFall: (d, t) => { osc(d, t, { type: 'triangle', f: 2600, f2: 380, dur: .7, vol: .26 }); osc(d, t, { f: 1300, f2: 190, dur: .7, vol: .2 }); noise(d, t, { f: 3000, f2: 700, q: .8, dur: .7, vol: .4, a: .1 }); return .72; },
    // パチンコ：撃つ（ふつう・強い・ためきり）・玉が当たる・はね返る・ゴムではたく・ばらまく・すべる・大きな玉が転がる
    sling: (d, t) => { osc(d, t, { type: 'triangle', f: 210, f2: 640, dur: .07, vol: .5 }); osc(d, t + .015, { type: 'square', f: 900, f2: 320, dur: .06, vol: .1, lp: 3000 }); noise(d, t, { f: 2400, f2: 900, q: 1.4, dur: .07, vol: .5 }); return .1; },
    slingH: (d, t) => { osc(d, t, { type: 'triangle', f: 150, f2: 620, dur: .1, vol: .6 }); osc(d, t, { f: 260, f2: 90, dur: .14, vol: .5 }); noise(d, t, { f: 2000, f2: 600, q: 1, dur: .12, vol: .7 }); return .17; },
    slingC: (d, t) => { osc(d, t, { type: 'triangle', f: 120, f2: 780, dur: .11, vol: .7 }); osc(d, t, { f: 220, f2: 60, dur: .24, vol: .75 }); noise(d, t, { f: 3000, f2: 600, q: .8, dur: .22, vol: .9 }); osc(d, t + .04, { type: 'triangle', f: 1568, dur: .18, vol: .14 }); return .28; },
    boing: (d, t) => { osc(d, t, { type: 'triangle', f: 330, f2: 880, dur: .13, vol: .34 }); osc(d, t + .03, { type: 'triangle', f: 1760, dur: .1, vol: .12 }); return .16; },
    snap: (d, t) => { noise(d, t, { type: 'highpass', f: 2200, dur: .04, vol: .9, a: .001 }); osc(d, t, { type: 'square', f: 1200, f2: 240, dur: .06, vol: .16, lp: 3600 }); return .1; },
    scatter: (d, t) => { for (let i = 0; i < 9; i++) { const q = t + .12 + i * .035 + (i % 3) * .012; osc(d, q, { type: 'triangle', f: 2300 + (i * 577 % 1700), dur: .05, vol: .16 }); } noise(d, t, { f: 1500, f2: 3500, q: 1, dur: .14, vol: .5, a: .02 }); return .5; },
    slip: (d, t) => { osc(d, t, { type: 'triangle', f: 1500, f2: 300, dur: .26, vol: .3 }); osc(d, t + .26, { f: 190, f2: 70, dur: .14, vol: .6 }); noise(d, t + .26, { type: 'lowpass', f: 900, f2: 200, dur: .12, vol: .7 }); return .42; },
    flat: (d, t) => { osc(d, t, { f: 520, f2: 70, dur: .2, vol: .6 }); noise(d, t, { type: 'lowpass', f: 900, f2: 200, dur: .16, vol: .7, a: .003 }); osc(d, t + .05, { type: 'triangle', f: 160, f2: 90, dur: .22, vol: .4 }); return .3; },   // ぺちゃんこ
    slam: (d, t) => { noise(d, t, { type: 'lowpass', f: 1800, f2: 100, dur: .7, vol: 1, a: .005 }); osc(d, t, { f: 95, f2: 32, dur: .55, vol: .95 }); osc(d, t, { type: 'square', f: 220, f2: 60, dur: .2, vol: .12, lp: 900 }); return .72; },
    hitIce: (d, t) => { SE.hit(d, t); osc(d, t + .02, { type: 'triangle', f: 2637, dur: .18, vol: .16 }); osc(d, t + .06, { type: 'triangle', f: 3520, dur: .22, vol: .12 }); return .3; },
    burn: (d, t) => { for (let i = 0; i < 3; i++) noise(d, t + i * .03, { type: 'highpass', f: 3000, dur: .025, vol: .3 }); return .1; },
    ouch: (d, t) => { osc(d, t, { type: 'triangle', f: 1100, f2: 620, dur: .14, vol: .3 }); return .15; },
    // 技
    skill: (d, t) => { osc(d, t, { type: 'sawtooth', f: 220, f2: 880, dur: .22, vol: .16, lp: 1800 }); osc(d, t, { f: 440, f2: 1320, dur: .2, vol: .14 }); return .24; },
    dash: (d, t) => { noise(d, t, { f: 500, f2: 1800, q: .8, dur: .3, vol: .8, a: .04 }); return .3; },
    shotFire: (d, t) => { noise(d, t, { type: 'lowpass', f: 600, f2: 2200, dur: .35, vol: .6, a: .03 }); osc(d, t, { type: 'sawtooth', f: 110, f2: 70, dur: .3, vol: .14, lp: 500 }); return .36; },
    shotIce: (d, t) => { osc(d, t, { type: 'triangle', f: 1800, f2: 3200, dur: .18, vol: .18 }); noise(d, t, { type: 'highpass', f: 4000, dur: .2, vol: .28, a: .02 }); osc(d, t + .06, { f: 2637, dur: .2, vol: .14 }); return .28; },
    shotNone: (d, t) => { noise(d, t, { f: 1500, f2: 4500, q: 2, dur: .22, vol: .9, a: .02 }); return .24; },
    // 銃：ふつうの弾（ピュン）・強い弾・ため撃ち（ドウン）・散弾（ズドン）・極太ビーム（ゴーッ）・リロード（カチャ→キン）・弾切れ（カチッ）
    gun: (d, t) => { osc(d, t, { type: 'square', f: 1500, f2: 380, dur: .09, vol: .12, lp: 4000 }); noise(d, t, { type: 'highpass', f: 2500, dur: .05, vol: .3 }); return .1; },
    gunH: (d, t) => { osc(d, t, { type: 'square', f: 1100, f2: 180, dur: .16, vol: .16, lp: 3000 }); osc(d, t, { f: 220, f2: 80, dur: .14, vol: .4 }); noise(d, t, { type: 'lowpass', f: 2400, f2: 500, dur: .1, vol: .5 }); return .17; },
    gunC: (d, t) => { osc(d, t, { type: 'sawtooth', f: 700, f2: 90, dur: .35, vol: .18, lp: 2200 }); osc(d, t, { f: 160, f2: 45, dur: .35, vol: .7 }); noise(d, t, { type: 'lowpass', f: 3000, f2: 300, dur: .3, vol: .6 }); return .36; },
    spread: (d, t) => { noise(d, t, { type: 'lowpass', f: 3800, f2: 400, dur: .22, vol: 1 }); osc(d, t, { f: 180, f2: 55, dur: .2, vol: .7 }); osc(d, t, { type: 'square', f: 900, f2: 200, dur: .1, vol: .1, lp: 3000 }); return .24; },
    beam: (d, t) => { osc(d, t, { type: 'sawtooth', f: 110, f2: 95, dur: 1.9, vol: .16, lp: 900, a: .04 }); osc(d, t, { type: 'square', f: 880, f2: 760, dur: 1.9, vol: .05, lp: 2600, a: .04 }); noise(d, t, { f: 1800, f2: 1200, q: .7, dur: 1.9, vol: .35, a: .05 }); return 1.95; },
    reload: (d, t) => { noise(d, t, { type: 'highpass', f: 3000, dur: .03, vol: .45 }); osc(d, t + .01, { type: 'square', f: 520, dur: .03, vol: .1, lp: 2500 }); noise(d, t + .32, { type: 'highpass', f: 2500, dur: .04, vol: .4 }); return .4; },
    reloaded: (d, t) => { osc(d, t, { type: 'triangle', f: mtof(88), dur: .09, vol: .18 }); osc(d, t + .05, { type: 'triangle', f: mtof(95), dur: .16, vol: .16 }); return .22; },
    empty: (d, t) => { noise(d, t, { type: 'highpass', f: 4000, dur: .025, vol: .35 }); return .04; },
    // スナイパー：ふつうの1発（パン）・スコープ撃ち（ズドン。ためるほど重い音は同じ音で）・ボルト（カシャ→カチン）・罠を置く（カチッ）・罠の電気（バチバチ）・つらぬきの一撃（ドゴォン）
    snipe: (d, t) => { noise(d, t, { type: 'lowpass', f: 5000, f2: 600, dur: .18, vol: 1, a: .002 }); osc(d, t, { type: 'square', f: 900, f2: 120, dur: .14, vol: .16, lp: 3500 }); osc(d, t, { f: 180, f2: 60, dur: .2, vol: .55 }); return .22; },
    snipeS: (d, t) => { noise(d, t, { type: 'lowpass', f: 7000, f2: 400, dur: .35, vol: 1, a: .002 }); osc(d, t, { type: 'sawtooth', f: 1400, f2: 90, dur: .3, vol: .16, lp: 4000 }); osc(d, t, { f: 140, f2: 38, dur: .42, vol: .85 }); noise(d, t + .08, { type: 'highpass', f: 3000, f2: 1200, dur: .5, vol: .18, a: .05 }); return .55; },
    bolt: (d, t) => { noise(d, t, { type: 'highpass', f: 2600, dur: .04, vol: .5 }); osc(d, t, { type: 'square', f: 420, dur: .03, vol: .1, lp: 2000 }); noise(d, t + .2, { type: 'highpass', f: 3600, dur: .035, vol: .55 }); osc(d, t + .2, { type: 'triangle', f: 1600, dur: .05, vol: .14 }); return .26; },
    trap: (d, t) => { osc(d, t, { type: 'square', f: 300, f2: 180, dur: .05, vol: .12, lp: 1800 }); osc(d, t + .06, { type: 'triangle', f: mtof(91), dur: .08, vol: .14 }); osc(d, t + .12, { type: 'triangle', f: mtof(96), dur: .1, vol: .12 }); return .24; },
    zap: (d, t) => { for (let i = 0; i < 6; i++) noise(d, t + i * .045, { type: 'highpass', f: 2500 + i * 300, dur: .035, vol: .55 }); osc(d, t, { type: 'sawtooth', f: 90, f2: 70, dur: .3, vol: .2, lp: 1200 }); return .32; },
    pierce: (d, t) => { noise(d, t, { type: 'lowpass', f: 6000, f2: 150, dur: .9, vol: 1, a: .003 }); osc(d, t, { f: 110, f2: 28, dur: .8, vol: 1 }); osc(d, t, { type: 'sawtooth', f: 1800, f2: 160, dur: .45, vol: .18, lp: 4200 }); noise(d, t + .1, { type: 'highpass', f: 2500, f2: 900, dur: .8, vol: .25, a: .08 }); return .9; },
    jump: (d, t) => { osc(d, t, { type: 'square', f: 330, f2: 700, dur: .12, vol: .17, lp: 2200 }); return .13; },
    dodge: (d, t) => { noise(d, t, { f: 2400, f2: 700, dur: .18, vol: .75, a: .01 }); return .2; },
    step: (d, t) => { noise(d, t, { f: 3200, f2: 1400, q: 1.2, dur: .1, vol: .6, a: .005 }); return .12; },
    mikiri: (d, t) => { noise(d, t, { type: 'highpass', f: 5000, dur: .1, vol: .45, a: .004 }); osc(d, t, { type: 'triangle', f: mtof(93), dur: .1, vol: .2 }); osc(d, t + .05, { type: 'triangle', f: mtof(100), dur: .32, vol: .18 }); return .38; },
    ko: (d, t) => { osc(d, t, { type: 'square', f: 660, f2: 110, dur: .55, vol: .14, lp: 1600 }); osc(d, t + .05, { f: 120, f2: 40, dur: .4, vol: .6 }); return .6; },
    revive: (d, t) => { arp(d, t, [79, 84, 88], .05, { type: 'triangle', dur: .2, vol: .16 }); return .32; },
    // 宝箱・道具
    chest: (d, t) => { arp(d, t, [79, 83, 86, 91], .05, { type: 'triangle', dur: .3, vol: .22 }); return .5; },
    // 1人用の拾う物（js/loot.js）：コイン（続けて取ると高くなる coin0〜coin5。下の行で作る）・お札・冷凍アイテム・強化
    bill: (d, t) => { noise(d, t, { type: 'highpass', f: 4200, dur: .09, vol: .4, a: .004 }); arp(d, t, [83, 88, 95], .045, { type: 'triangle', dur: .24, vol: .2 }); return .4; },
    getice: (d, t) => { arp(d, t, [76, 83, 88, 95, 100], .07, { type: 'triangle', dur: .42, vol: .2 }); noise(d, t, { type: 'highpass', f: 6000, dur: .3, vol: .22, a: .01 }); return .85; },
    powerup: (d, t) => { arp(d, t, [67, 72, 76, 79, 84], .045, { type: 'square', dur: .13, vol: .1, lp: 3200 }); return .4; },
    potion: (d, t) => { arp(d, t, [72, 76, 79, 84, 88], .055, { dur: .25, vol: .24 }); return .55; },
    throw: (d, t) => { noise(d, t, { f: 700, f2: 1800, dur: .2, vol: .8, a: .03 }); return .2; },
    // ロケランを撃つ（ドン→シュー）
    rocket: (d, t) => { noise(d, t, { type: 'lowpass', f: 1600, f2: 350, dur: .22, vol: .9, a: .004 }); osc(d, t, { f: 130, f2: 48, dur: .24, vol: .75 }); noise(d, t + .04, { f: 900, f2: 2600, q: .7, dur: .55, vol: .45, a: .06 }); return .6; },
    boom: (d, t) => { noise(d, t, { type: 'lowpass', f: 2200, f2: 120, dur: .8, vol: 1, a: .005 }); osc(d, t, { f: 110, f2: 35, dur: .6, vol: .9 }); return .85; },
    // ビー玉の塔：転がる（ゴロ…。続けて鳴らす）・たたいた（カーン）・割れた（パリン）
    roll: (d, t) => { noise(d, t, { type: 'lowpass', f: 240, f2: 130, dur: .24, vol: .9, a: .05 }); osc(d, t, { f: 72, f2: 60, dur: .22, vol: .3, a: .05 }); return .25; },
    marble: (d, t) => { osc(d, t, { type: 'triangle', f: 1960, f2: 1900, dur: .3, vol: .3 }); osc(d, t, { type: 'triangle', f: 2930, dur: .18, vol: .16 }); osc(d, t, { f: 240, f2: 90, dur: .16, vol: .6 }); return .32; },
    iron: (d, t) => { osc(d, t, { type: 'square', f: 410, f2: 396, dur: .3, vol: .12 }); osc(d, t, { type: 'triangle', f: 1130, dur: .22, vol: .2 }); osc(d, t, { f: 120, f2: 70, dur: .2, vol: .7 }); return .32; },
    glass: (d, t) => { noise(d, t, { type: 'highpass', f: 3500, dur: .16, vol: .8, a: .002 }); for (let i = 0; i < 6; i++) osc(d, t + i * .03, { type: 'triangle', f: 2300 + (i * 977) % 2100, dur: .16, vol: .13 }); return .4; },
    // ドールハウス：オルゴールの音（box0〜box7。下の行で作る）・ふり向いた（ジャン）
    stare: (d, t) => { for (const m of [64, 70, 76]) osc(d, t, { type: 'triangle', f: mtof(m), dur: .5, vol: .2 }); osc(d, t, { type: 'square', f: mtof(88), f2: mtof(87), dur: .25, vol: .06, lp: 3000 }); return .5; },
    // 試合の合図
    tick: (d, t) => { osc(d, t, { type: 'square', f: 880, dur: .09, vol: .18, lp: 3000 }); return .1; },
    go: (d, t) => { osc(d, t, { type: 'square', f: 1320, dur: .38, vol: .12, lp: 3500 }); osc(d, t, { type: 'triangle', f: 660, dur: .38, vol: .2 }); return .4; },
  };
  // たいこ（城のひみつの部屋。左から drum0〜drum3：低い ドン → 高い ポン。色と音を合わせて覚えられるように、はっきり変える）
  [48, 55, 60, 67].forEach((m, i) => { SE['drum' + i] = (d, t) => { osc(d, t, { f: mtof(m) * 1.5, f2: mtof(m), dur: .34, vol: .8, a: .002 }); osc(d, t, { type: 'triangle', f: mtof(m + 12), dur: .2, vol: .3, a: .002 }); noise(d, t, { type: 'lowpass', f: 900 + i * 350, f2: 200, dur: .06, vol: .5, a: .002 }); return .36; }; });
  // オルゴール（ソの音から始まる明るい音階。高い音ほど短い）
  for (let i = 0; i < 6; i++) { const m = 83 + [0, 2, 4, 7, 9, 12][i]; SE['coin' + i] = (d, t) => { osc(d, t, { type: 'triangle', f: mtof(m), dur: .07, vol: .2, a: .002 }); osc(d, t + .055, { type: 'triangle', f: mtof(m + 5), dur: .26, vol: .22, a: .002 }); return .32; }; }   // コイン：続けて取ると高くなる
  [79, 81, 83, 86, 88, 91, 93, 95].forEach((m, i) => { SE['box' + i] = (d, t) => { osc(d, t, { type: 'triangle', f: mtof(m), dur: .55, vol: .34, a: .002 }); osc(d, t, { f: mtof(m + 12), dur: .3, vol: .13, a: .002 }); osc(d, t, { f: mtof(m + 31), dur: .06, vol: .06, a: .001 }); return .56; }; });

  // ひびき（大きい技だけが使う）：短い残響。出口は効果音と同じ
  function room() {
    if (RM && RM.context === ctx) return RM; if (!ctx.createConvolver) return null;
    const n = ctx.sampleRate * .8 | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0); let l = 0;
    for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * (.5 - .38 * i / n); a[i] = l * Math.pow(1 - i / n, 3.2) * (i < 300 ? i / 300 : 1); }   // だんだん暗くなって消える
    RM = ctx.createConvolver(); RM.buffer = b; const g = ctx.createGain(); g.gain.value = .9; RM.connect(g); g.connect(bus.se || ctx.destination); return RM;
  }
  // 戦いの効果音（js/sfx.js）を合流する。同じ名前はそちらが勝つ
  const FX = window.SfxKit ? SfxKit({ osc, noise, mtof, room, ctx: () => ctx, nb: () => NB, pk: () => PK }) : { SE: {}, vary: () => 0 };
  Object.assign(SE, FX.SE);
  const noiseBuf = c => { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };

  // ----- BGM -----
  // 楽譜の書き方：音の名前（C4＝ド、#・b も使える）を空白で区切る。「-」は前の音をのばす、「.」は休み。
  // 1つの記号の長さは u（16分音符いくつ分か）で決める。「C4+E4+G4」は和音
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = s => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); return m ? NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12 : null; };
  const INST = {
    bell: { type: 'triangle', vol: .3, a: .006, rel: .12 },                  // ホームのメロディ
    lead: { type: 'square', vol: .1, a: .008, rel: .08, lp: 2400 },          // 対戦のメロディ
    bass: { type: 'triangle', vol: .42, a: .005, rel: .05 },
    sbass: { type: 'sawtooth', vol: .2, a: .005, rel: .04, lp: 650 },
    pluck: { type: 'square', vol: .07, a: .003, dec: true, lp: 1800 },        // 裏拍のジャッ（ぽろんと消える）
    arp: { type: 'triangle', vol: .075, a: .003, dec: true },
  };
  function note(dst, t, m, dur, I) {
    const os = ctx.createOscillator(), g = ctx.createGain();
    os.type = I.type; os.frequency.value = mtof(m);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(I.vol, t + I.a);
    let end;
    if (I.dec) { g.gain.exponentialRampToValueAtTime(.0001, t + dur); end = t + dur; }
    else { g.gain.setTargetAtTime(I.vol * .55, t + I.a, dur * .6); g.gain.setTargetAtTime(0, t + dur, I.rel / 3); end = t + dur + I.rel * 2; }
    let n = os;
    if (I.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = I.lp; n.connect(fl); n = fl; }
    n.connect(g); g.connect(dst); os.start(t); os.stop(end + .02);
  }
  const DRUM = {
    k: (d, t, v) => { osc(d, t, { f: 150, f2: 45, dur: .17, vol: .85 * v }); noise(d, t, { type: 'lowpass', f: 1200, dur: .02, vol: .3 * v }); },
    s: (d, t, v) => { noise(d, t, { type: 'highpass', f: 1300, dur: .13, vol: .32 * v }); osc(d, t, { type: 'triangle', f: 210, f2: 150, dur: .07, vol: .22 * v }); },
    h: (d, t, v) => { noise(d, t, { type: 'highpass', f: 7000, dur: .035, vol: .16 * v }); },
    c: (d, t, v) => { for (let i = 0; i < 3; i++) noise(d, t + i * .012, { f: 1500, q: 1.5, dur: .05 + i * .03, vol: .26 * v }); },
  };
  const SONGS = {
    // ホーム（ドレミの明るい曲）：C → Am → F → G
    home: {
      bpm: 112, bars: 8, vol: 1,
      tracks: [
        { i: 'bell', u: 2, s: `E5 G5 C6 - B5 A5 G5 - | A5 C6 E6 - D6 C6 A5 - | F5 A5 C6 - A5 F5 G5 A5 | G5 - D5 - G5 - . . |
                              E5 G5 C6 - B5 A5 G5 - | A5 C6 E6 - G6 E6 C6 - | D6 - C6 B5 A5 - B5 G5 | C6 - G5 - C6 - . .` },
        { i: 'bass', u: 4, s: `C3 G3 C3 G3 | A2 E3 A2 E3 | F2 C3 F2 C3 | G2 D3 G2 D3 | C3 G3 C3 G3 | A2 E3 A2 E3 | D3 A2 G2 B2 | C3 G2 C3 .` },
        { i: 'pluck', u: 2, s: `. C4+E4+G4 . C4+E4+G4 . C4+E4+G4 . C4+E4+G4 | . A3+C4+E4 . A3+C4+E4 . A3+C4+E4 . A3+C4+E4 |
                               . A3+C4+F4 . A3+C4+F4 . A3+C4+F4 . A3+C4+F4 | . B3+D4+G4 . B3+D4+G4 . B3+D4+G4 . B3+D4+G4 |
                               . C4+E4+G4 . C4+E4+G4 . C4+E4+G4 . C4+E4+G4 | . A3+C4+E4 . A3+C4+E4 . A3+C4+E4 . A3+C4+E4 |
                               . D4+F4+A4 . D4+F4+A4 . B3+D4+G4 . B3+D4+G4 | . C4+E4+G4 . C4+E4+G4 . C4+E4+G4 . . ` },
      ],
      drums: { k: 'x.......x.......', h: '..x...x...x...x.', c: '....x.......x...' }, dv: .7,
    },
    // 対戦（ラシドの少し急ぐ曲）：Am → F → G → E
    battle: {
      bpm: 150, bars: 8, vol: 1.6,
      tracks: [
        { i: 'lead', u: 2, s: `E5 - A5 - B5 C6 B5 A5 | C6 - A5 - F5 - A5 C6 | D6 - B5 - G5 - B5 D6 | E6 - - - D6 C6 B5 G#5 |
                              A5 - E6 - A6 - G6 E6 | F6 - E6 - C6 - A5 C6 | D6 - B5 - G5 A5 B5 D6 | E6 - - - - - . .` },
        { i: 'sbass', u: 2, s: `A2 A2 A3 A2 A2 A2 A3 A2 | F2 F2 F3 F2 F2 F2 F3 F2 | G2 G2 G3 G2 G2 G2 G3 G2 | E2 E2 E3 E2 E2 E2 E3 E2 |
                               A2 A2 A3 A2 A2 A2 A3 A2 | F2 F2 F3 F2 F2 F2 F3 F2 | G2 G2 G3 G2 G2 G2 G3 G2 | E2 E2 E3 E2 E2 E2 E3 E2` },
        { i: 'arp', u: 1, s: `${'A4 C5 E5 C5 '.repeat(4)}|${'F4 A4 C5 A4 '.repeat(4)}|${'G4 B4 D5 B4 '.repeat(4)}|${'E4 G#4 B4 G#4 '.repeat(4)}|
                             ${'A4 C5 E5 C5 '.repeat(4)}|${'F4 A4 C5 A4 '.repeat(4)}|${'G4 B4 D5 B4 '.repeat(4)}|${'E4 G#4 B4 G#4 '.repeat(4)}` },
      ],
      drums: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' }, fill: { s: '....x.......xxxx' }, dv: .8,
    },
    // 1人用の探検（おもちゃの行進。ブン・チャッの明るい曲。長くいるので、うるさくしない）：G → Em → C → D、まん中は C → G → Am → D
    room: {
      bpm: 116, bars: 16, vol: 1,
      tracks: [
        { i: 'bell', u: 2, s: `G5 . B5 . D6 - B5 . | E5 . G5 . B5 - G5 . | C6 B5 A5 . G5 . E5 . | D5 . F#5 . A5 - . . |
                              G5 . B5 . D6 - B5 . | E6 D6 B5 . G5 - . . | A5 . C6 . B5 A5 F#5 . | G5 - . D5 G5 - . . |
                              E6 - D6 C6 E6 - . . | D6 - C6 B5 D6 - . . | C6 - B5 A5 C6 - . . | A5 B5 C6 B5 A5 - . . |
                              E6 - D6 C6 E6 - G6 - | D6 - B5 G5 B5 - . . | A5 . C6 . E6 . C6 . | D6 C6 A5 F#5 D5 - . .` },
        { i: 'bass', u: 4, s: `G2 . D3 . | E2 . B2 . | C3 . G2 . | D3 . A2 . | G2 . D3 . | E2 . B2 . | A2 . D3 . | G2 . D3 G2 |
                              C3 . G2 . | B2 . G2 . | A2 . E3 . | D3 . A2 . | C3 . E3 . | G2 . B2 . | A2 . C3 . | D3 . D2 .` },
        { i: 'pluck', u: 4, s: `. G3+B3+D4 . G3+B3+D4 | . G3+B3+E4 . G3+B3+E4 | . G3+C4+E4 . G3+C4+E4 | . A3+D4+F#4 . A3+D4+F#4 |
                               . G3+B3+D4 . G3+B3+D4 | . G3+B3+E4 . G3+B3+E4 | . A3+C4+E4 . A3+C4+F#4 | . G3+B3+D4 . . |
                               . G3+C4+E4 . G3+C4+E4 | . G3+B3+D4 . G3+B3+D4 | . A3+C4+E4 . A3+C4+E4 | . A3+D4+F#4 . A3+D4+F#4 |
                               . G3+C4+E4 . G3+C4+E4 | . G3+B3+D4 . G3+B3+D4 | . A3+C4+E4 . A3+C4+E4 | . A3+C4+F#4 . A3+C4+F#4` },
      ],
      drums: { k: 'x.......x.......', h: '....x.......x.x.' }, dv: .55,
    },
    // 大ボス おもちゃ箱キング（重くて急ぐ曲。体力がへると少しずつ速くなる）：Dm → B♭ → A、まん中は Gm → Dm → A
    boss: {
      bpm: 156, bars: 16, vol: 1.4,
      tracks: [
        { i: 'lead', u: 2, s: `D5 - F5 - A5 - D6 - | C#6 D6 C#6 A5 F5 - D5 - | Bb5 - A5 Bb5 D6 - Bb5 - | A5 - C#6 - E6 - C#6 A5 |
                              D6 - A5 - D6 E6 F6 - | F6 E6 C6 - A5 - C6 - | D6 - Bb5 - E6 - C6 - | C#6 - E6 - A6 - . . |
                              G6 - F6 D6 Bb5 - D6 - | F6 - D6 A5 F5 - A5 - | G5 Bb5 D6 G6 F6 - D6 - | E6 - C#6 - A5 - . . |
                              Bb5 D6 F6 - D6 Bb5 D6 - | C6 E6 G6 - E6 C6 E6 - | F6 - E6 D6 F6 - A6 - | G6 F6 E6 D6 C#6 - - -` },
        { i: 'sbass', u: 2, s: ['D2', 'D2', 'Bb2', 'A2', 'D2', 'F2', 'Bb2/C3', 'A2', 'G2', 'D2', 'G2', 'A2', 'Bb2', 'C3', 'D2', 'A2'].map(b => { const up = n => n.slice(0, -1) + (+n.slice(-1) + 1), h = n => `${n} ${n} ${up(n)} ${n}`, [x, y = x] = b.split('/'); return h(x) + ' ' + h(y); }).join(' | ') },
        { i: 'arp', u: 1, s: ['D4 F4 A4 F4', 'D4 F4 A4 F4', 'D4 F4 Bb4 F4', 'C#4 E4 A4 E4', 'D4 F4 A4 F4', 'C4 F4 A4 F4', 'D4 F4 Bb4 F4/E4 G4 C5 G4', 'C#4 E4 A4 E4', 'D4 G4 Bb4 G4', 'D4 F4 A4 F4', 'D4 G4 Bb4 G4', 'C#4 E4 A4 E4', 'D4 F4 Bb4 F4', 'E4 G4 C5 G4', 'D4 F4 A4 F4', 'C#4 E4 A4 E4'].map(b => { const [x, y = x] = b.split('/'); return `${x} ${x} ${y} ${y}`; }).join(' | ') },
      ],
      drums: { k: 'x..x..x.x..x..x.', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.x.' }, fill: { s: '....x.x.x.xxxxxx' }, dv: .85,
    },
  };
  // 楽譜を「16分音符ごとの出来事」の表にする
  function compile(S) {
    const len = S.bars * 16, ev = Array.from({ length: len }, () => []);
    for (const tr of S.tracks) {
      const tok = tr.s.replace(/\|/g, ' ').trim().split(/\s+/);
      let pos = 0, lastEv = null;
      for (const k of tok) {
        if (k === '-') { if (lastEv) lastEv.forEach(e => { e.n += tr.u; }); }
        else if (k === '.') lastEv = null;
        else { lastEv = k.split('+').map(midi).filter(m => m !== null).map(m => ({ i: INST[tr.i], m, n: tr.u })); ev[pos % len].push(...lastEv); }
        pos += tr.u;
      }
    }
    return ev;
  }
  function startSong(name) {
    const S = SONGS[name]; if (!S) return null;
    S.ev = S.ev || compile(S);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(S.vol, ctx.currentTime + .4); g.connect(bus.bgm);
    return { name, S, g, step: 0, t: ctx.currentTime + .08, dt: 60 / S.bpm / 4 / pace, len: S.bars * 16 };
  }
  function stopSong(c) { if (!c) return; c.g.gain.setTargetAtTime(0, ctx.currentTime, .18); setTimeout(() => c.g.disconnect(), 1500); }
  function playStep(c, i, t) {
    const S = c.S;
    for (const e of S.ev[i]) note(c.g, t, e.m, e.n * c.dt * .95, e.i);
    const b = i % 16, lastBar = i >= c.len - 16;
    for (const k in DRUM) {
      const p = (lastBar && S.fill && S.fill[k]) || (S.drums && S.drums[k]);
      if (p && p[b] === 'x') DRUM[k](c.g, t, S.dv * (b % 4 ? .7 : 1));
    }
  }
  // 少し先の分まで予約しておく（画面の動きが重くなっても、音のリズムがずれないように）
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    if (want !== (cur ? cur.name : null)) { stopSong(cur); cur = want ? startSong(want) : null; }
    if (!cur) return;
    if (cur.t < ctx.currentTime - .1) cur.t = ctx.currentTime + .05;   // 止まっていたら、今から続ける
    if (!LEVEL[lv.bgm]) return;
    while (cur.t < ctx.currentTime + .15) { playStep(cur, cur.step, cur.t); cur.t += cur.dt; cur.step = (cur.step + 1) % cur.len; }
  }
  // 勝ち・負けの短い曲（BGM の音量で鳴らす）
  const JINGLE = {
    win: [[72, 0, .12], [76, .12, .12], [79, .24, .12], [84, .36, .3], [79, .7, .12], [84, .84, .6]],
    lose: [[67, 0, .3], [64, .32, .3], [60, .64, .3], [59, .98, .7]],
  };

  return {
    has: n => !!SE[n],   // その名前の音があるか（テスト用）
    // vol：0〜1（遠い音は小さく）、pan：-1（左）〜1（右）
    play(name, vol = 1, pan = 0) {
      if (!ctx || ctx.state !== 'running' || !LEVEL[lv.se] || !SE[name] || vol < .02) return;
      const t = ctx.currentTime;
      if (last[name] !== undefined && t - last[name] < .045) return;
      if (voices > (/^([eh]l?e?_|sw|step|jump|burn)/.test(name) ? 18 : 32)) return;   // 込み合っている時は、振る音・属性の重ねなど軽い音から休む（スマホの重さのため）
      last[name] = t;
      const v = ctx.createGain(); v.gain.value = vol; let p = null;
      if (pan && ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); v.connect(p); p.connect(bus.se); } else v.connect(bus.se);
      const w = FX.vary(name); PK = w ? Math.pow(2, (Math.random() - .5) * w) : 1;   // 毎回少し高さを変える
      const len = SE[name](v, t + .005) || .5; PK = 1;
      voices++;
      setTimeout(() => { voices--; v.disconnect(); if (p) p.disconnect(); }, (len + .3) * 1000);
    },
    // BGM を切り替える（'home'・'battle'・1人用の 'room'・'boss'・null で止める）。音を出せるようになったら鳴り始める
    bgm(name, k = 1) { want = name || null; pace = clamp(+k || 1, .8, 1.4); if (cur && cur.name === want) cur.dt = 60 / cur.S.bpm / 4 / pace; },   // k：速さ（1＝ふつう）
    jingle(name) {
      want = null;
      if (!ctx || ctx.state !== 'running' || !JINGLE[name]) return;
      const t = ctx.currentTime + .25, I = name === 'win' ? INST.lead : INST.bell;
      const g = ctx.createGain(); g.gain.value = name === 'win' ? 1.6 : 2.4; g.connect(bus.bgm); setTimeout(() => g.disconnect(), 3000);
      for (const [m, at, d] of JINGLE[name]) { note(g, t + at, m, d, I); if (name === 'win') note(g, t + at, m - 12, d, INST.bell); }
    },
    setVol(k, i) { if (k in lv) { lv[k] = clamp(i | 0, 0, 3); applyVol(); } },
    get on() { return !!ctx && ctx.state === 'running'; },
    get ok() { return !!AC; },
    _songs: SONGS, _compile: compile,
    // 画面なしで1つの音を計算する（tools/test/snd.js が大きさ・長さ・高さを測る）
    _names: () => Object.keys(SE),
    _render(name, dur = 2.4) {
      const k = [ctx, NB, RM, bus.se], c = new OfflineAudioContext(1, 44100 * dur, 44100), v = c.createGain(); ctx = c; NB = noiseBuf(c); RM = null; bus.se = c.destination; v.connect(c.destination);
      try { SE[name](v, .02); } finally { [ctx, NB, RM, bus.se] = k; } return c.startRendering();
    },
  };
})();
