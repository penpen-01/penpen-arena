// ペンペン ジオラマバトルアリーナ：戦いの効果音（2026-12-31 作り直し。docs/battle.md の 6）
// 武器の種類ごとの振る音・材質×属性の当たる音・銃・リロード・必殺技のかまえと発動など。js/sound.js の表 SE に合流する（同じ名前はこちらが勝つ）。
// 作り方の道具（下の whoosh〜room）だけで組み立てる。大きさは LV でそろえる（Claude は音を聞けないので、tools/test/snd.js が 大きさ・長さ・高さを数字で測る）
// どの音も (d, t) を受けて t 秒から鳴らし、鳴り終わるまでの秒数を返す。d はその音だけの出口
window.SfxKit = T => {
  const { osc, noise, mtof } = T, R = (a, b) => a + Math.random() * (b - a), S = {};
  // ----- 道具 -----
  // whoosh：風を切る音。大きさが山の形（だんだん大きく → すぎると消える）で、高さは f → m → e
  function whoosh(d, t, o) {
    const C = T.ctx(), k = T.pk(), { f = 600, m = 3000, e = 1000, dur, vol = 1, q = 1.4, at = .42, type = 'bandpass' } = o, s = C.createBufferSource(), fl = C.createBiquadFilter(), g = C.createGain(), p = t + dur * at;
    s.buffer = T.nb(); s.loop = true; fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f * k, t); fl.frequency.exponentialRampToValueAtTime(m * k, p); fl.frequency.exponentialRampToValueAtTime(e * k, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol * .3, t + dur * at * .55); g.gain.linearRampToValueAtTime(vol, p); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(d); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  // metal：金属のひびき（きれいに割り切れない高さの重なり）
  const metal = (d, t, { f, dur, vol, r = [1, 2.76, 5.4], a = .001 }) => r.forEach((m, i) => { if (f * m < 15000) osc(d, t, { f: f * m, dur: dur / (1 + i * .7), vol: vol / (1 + i * .6), a }); });
  // fm：電気・光線・鐘のような、にごった音。i がにごりの深さ（i2 へ変わる）
  function fm(d, t, { f, f2, ratio = 1.41, i = 2, i2 = .1, dur, vol = .3, a = .003, type = 'sine', lp }) {
    const C = T.ctx(), k = T.pk(), c = C.createOscillator(), m = C.createOscillator(), mg = C.createGain(), g = C.createGain(); c.type = type;
    c.frequency.setValueAtTime(f * k, t); m.frequency.setValueAtTime(f * ratio * k, t); if (f2) { c.frequency.exponentialRampToValueAtTime(f2 * k, t + dur); m.frequency.exponentialRampToValueAtTime(f2 * ratio * k, t + dur); }
    mg.gain.setValueAtTime(f * i, t); mg.gain.exponentialRampToValueAtTime(Math.max(.01, f * i2), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let n = c; if (lp) { const fl = C.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; c.connect(fl); n = fl; }
    m.connect(mg); mg.connect(c.frequency); n.connect(g); g.connect(d); c.start(t); m.start(t); c.stop(t + dur + .02); m.stop(t + dur + .02);
  }
  // crunch：つぶれた雑音（当たりの「ガッ」）。drive が大きいほどつぶれる
  const CV = {}, curve = k => { if (CV[k]) return CV[k]; const a = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 127.5 - 1; a[i] = Math.tanh(x * k); } return CV[k] = a; };
  function crunch(d, t, { f = 1800, f2 = 400, dur, vol = .8, drive = 6, a = .001 }) {
    const C = T.ctx(), k = T.pk(), s = C.createBufferSource(), fl = C.createBiquadFilter(), w = C.createWaveShaper(), g = C.createGain(); s.buffer = T.nb(); s.loop = true; fl.type = 'lowpass'; fl.Q.value = 2; w.curve = curve(drive);
    fl.frequency.setValueAtTime(f * k, t); fl.frequency.exponentialRampToValueAtTime(f2 * k, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol * .55, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(w); w.connect(g); g.connect(d); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  const thump = (d, t, f, f2, dur, vol) => { osc(d, t, { f, f2, dur, vol, a: .002 }); osc(d, t, { type: 'triangle', f: f * 2.6, f2: f2 * 2, dur: dur * .3, vol: vol * .3, a: .001 }); };   // 腹にひびく「ドン」
  const crackle = (d, t, n, dur, f, vol) => { for (let i = 0; i < n; i++) noise(d, t + R(0, dur), { type: 'highpass', f: f * R(.7, 1.5), dur: R(.012, .035), vol: vol * R(.5, 1), a: .001 }); };   // パチパチ
  const glass = (d, t, n, dur, f, vol) => { for (let i = 0; i < n; i++) osc(d, t + i / n * dur + R(0, .012), { f: f * [1, 1.26, 1.5, 1.68, 2, 2.24, 2.67][(i * 3) % 7] * R(.98, 1.02), dur: R(.08, .2), vol: vol * R(.6, 1), a: .001 }); };   // 氷・ガラスのキラキラ
  const debris = (d, t, n, dur, vol) => { for (let i = 0; i < n; i++) { const q = t + dur * Math.pow((i + 1) / n, 1.4); noise(d, q, { type: 'bandpass', f: R(350, 1300), q: 3, dur: R(.03, .07), vol: vol * (1 - i / n * .7), a: .001 }); } };   // 石がパラパラ落ちる
  const room = (d, k) => { const r = T.room(); if (!r) return; const g = T.ctx().createGain(); g.gain.value = k; d.connect(g); g.connect(r); };   // ひびき（大きい技だけ）
  const arp = (d, t, notes, gap, o) => notes.forEach((m, i) => osc(d, t + i * gap, Object.assign({ f: mtof(m) }, o)));

  // ----- 振る音（sw＋種類。H＝強い技・R＝ぐるっと回る技） -----
  // 剣：鋭く「シャッ」
  S.swSword = (d, t) => { whoosh(d, t, { f: 1100, m: 5200, e: 1700, q: 1.5, dur: .17, vol: 1.1 }); noise(d, t + .05, { type: 'highpass', f: 7000, dur: .06, vol: .28, a: .015 }); metal(d, t + .04, { f: 2900, dur: .13, vol: .035 }); return .2; };
  S.swSwordH = (d, t) => { whoosh(d, t, { f: 700, m: 4300, e: 900, q: 1.2, dur: .26, vol: 1.25 }); whoosh(d, t + .02, { f: 260, m: 900, e: 220, q: .9, dur: .26, vol: .7 }); metal(d, t + .08, { f: 2350, dur: .3, vol: .06 }); return .36; };
  S.swSwordR = (d, t) => { whoosh(d, t, { f: 700, m: 4200, e: 1000, q: 1.4, dur: .24, vol: 1.1 }); whoosh(d, t + .17, { f: 900, m: 3600, e: 500, q: 1.4, dur: .3, vol: 1 }); metal(d, t + .1, { f: 2500, dur: .35, vol: .045 }); return .5; };
  // 大剣：重く低く「ブォン」
  S.swGreat = (d, t) => { whoosh(d, t, { f: 170, m: 1050, e: 200, q: .8, dur: .36, vol: 1.35 }); whoosh(d, t + .03, { f: 700, m: 2600, e: 600, q: 1, dur: .28, vol: .45 }); osc(d, t + .03, { f: 82, f2: 46, dur: .34, vol: .5, a: .09 }); return .4; };
  S.swGreatH = (d, t) => { whoosh(d, t, { f: 130, m: 900, e: 140, q: .7, dur: .48, vol: 1.6 }); whoosh(d, t + .06, { f: 600, m: 2300, e: 420, q: .9, dur: .36, vol: .55 }); osc(d, t + .04, { f: 74, f2: 36, dur: .46, vol: .7, a: .12 }); metal(d, t + .16, { f: 1150, dur: .4, vol: .05 }); return .52; };
  S.swGreatR = (d, t) => { whoosh(d, t, { f: 150, m: 950, e: 260, q: .8, dur: .38, vol: 1.4 }); whoosh(d, t + .26, { f: 220, m: 1000, e: 130, q: .8, dur: .44, vol: 1.3 }); osc(d, t + .05, { f: 78, f2: 40, dur: .6, vol: .5, a: .12 }); return .72; };
  // 双剣：軽く速く「ヒュッ」
  S.swDual = (d, t) => { whoosh(d, t, { f: 1900, m: 7200, e: 3200, q: 2, dur: .1, vol: 1.05, at: .5 }); metal(d, t + .03, { f: 4200, dur: .07, vol: .03, r: [1, 2.76] }); return .12; };
  S.swDualH = (d, t) => { S.swDual(d, t); whoosh(d, t + .055, { f: 1300, m: 6000, e: 1600, q: 1.7, dur: .16, vol: 1.15 }); metal(d, t + .09, { f: 3500, dur: .18, vol: .045 }); return .24; };
  S.swDualR = (d, t) => { for (let i = 0; i < 3; i++) whoosh(d, t + i * .085, { f: 1500 + i * 200, m: 6200, e: 2000, q: 1.8, dur: .15, vol: 1 }); metal(d, t + .1, { f: 3700, dur: .3, vol: .035 }); return .36; };
  // 槍：風を切る「ヒュン」（細い口笛のような高い音がまじる）
  S.swSpear = (d, t) => { whoosh(d, t, { f: 1500, m: 6000, e: 4200, q: 3.2, dur: .14, vol: 1.6, at: .6 }); osc(d, t + .02, { f: 1500, f2: 3600, dur: .1, vol: .05, a: .04 }); return .16; };
  S.swSpearH = (d, t) => { whoosh(d, t, { f: 900, m: 5200, e: 2600, q: 2.4, dur: .22, vol: 1.7, at: .55 }); whoosh(d, t + .03, { f: 300, m: 1300, e: 500, q: 1, dur: .2, vol: .6 }); osc(d, t + .03, { f: 1100, f2: 3300, dur: .16, vol: .06, a: .06 }); metal(d, t + .12, { f: 3100, dur: .2, vol: .04 }); return .3; };
  S.swSpearR = (d, t) => { for (let i = 0; i < 3; i++) whoosh(d, t + i * .12, { f: 600, m: 2600 + i * 500, e: 800, q: 1.8, dur: .2, vol: 1.1 }); return .46; };
  // ハンマー：空気がうなる「グォン」
  const growl = (d, t, dur, v) => { const C = T.ctx(), g = C.createGain(), l = C.createOscillator(), lg = C.createGain(); g.gain.value = .6; l.frequency.value = 17; lg.gain.value = .4; l.connect(lg); lg.connect(g.gain); g.connect(d); l.start(t); l.stop(t + dur + .02); whoosh(g, t, { f: 110, m: 480, e: 100, q: 1.1, dur, vol: v, at: .55 }); osc(g, t, { type: 'sawtooth', f: 58, f2: 84, dur, vol: v * .22, a: dur * .5, lp: 260 }); };
  S.swHam = (d, t) => { growl(d, t, .44, 2); whoosh(d, t + .1, { f: 400, m: 1500, e: 300, q: .9, dur: .3, vol: .4 }); return .46; };
  S.swHamH = (d, t) => { growl(d, t, .58, 2.4); whoosh(d, t + .14, { f: 300, m: 1300, e: 220, q: .8, dur: .4, vol: .55 }); osc(d, t + .08, { f: 62, f2: 34, dur: .5, vol: .55, a: .18 }); return .62; };
  S.swHamR = (d, t) => { growl(d, t, .46, 2.1); growl(d, t + .3, .5, 2.1); return .84; };
  // こぶし・素手：「ボッ」「バフッ」
  S.swFist = (d, t) => { whoosh(d, t, { type: 'lowpass', f: 700, m: 2100, e: 400, q: .7, dur: .1, vol: 1, at: .5 }); osc(d, t + .02, { f: 170, f2: 85, dur: .08, vol: .4, a: .01 }); return .12; };
  S.swFistH = (d, t) => { whoosh(d, t, { type: 'lowpass', f: 500, m: 1900, e: 260, q: .8, dur: .2, vol: 1.3 }); osc(d, t + .05, { f: 140, f2: 58, dur: .16, vol: .6, a: .02 }); return .24; };
  S.swFistR = S.swFistH;
  // 杖・パチンコではたく：軽い木の棒＋きらっ
  S.swStaff = (d, t) => { whoosh(d, t, { f: 700, m: 2600, e: 900, q: 1.6, dur: .18, vol: 1 }); osc(d, t + .06, { type: 'triangle', f: 1760, dur: .16, vol: .06 }); return .24; };
  S.swStaffH = (d, t) => { whoosh(d, t, { f: 420, m: 2000, e: 500, q: 1.2, dur: .28, vol: 1.2 }); arp(d, t + .08, [88, 95], .05, { type: 'triangle', dur: .22, vol: .07 }); return .36; };
  S.swStaffR = S.swStaffH;
  // ヨーヨー（2027-01-01）：風を切る音に、歯車の回る「ルルル」がまじる。yoHook 糸が走る・yoCatch 引っかかる「ガキン」・yoSpin 床をけずる・yoEnd はじき飛ばす・yoBack 手にもどる「パシッ」・yoBig 巨大化
  const whirr = (d, t, f, f2, dur, vol, n = 26) => { const c = Math.max(3, Math.round(dur * n)); for (let i = 0; i < c; i++) { const u = i / c; osc(d, t + u * dur, { type: 'triangle', f: f * Math.pow(f2 / f, u) * (i % 2 ? 1.06 : 1), dur: dur / c * 1.5, vol: vol * Math.sin(Math.PI * (.12 + .86 * u)), a: .004 }); } };
  S.swYo = (d, t) => { whoosh(d, t, { f: 800, m: 3800, e: 1400, q: 1.9, dur: .2, vol: 1.1 }); whirr(d, t, 420, 760, .2, .11); return .24; };
  S.swYoH = (d, t) => { whoosh(d, t, { f: 420, m: 2500, e: 520, q: 1.3, dur: .32, vol: 1.3 }); whirr(d, t, 300, 640, .3, .14); osc(d, t + .05, { f: 120, f2: 62, dur: .26, vol: .3, a: .06 }); return .38; };
  S.swYoR = (d, t) => { whoosh(d, t, { f: 500, m: 2800, e: 900, q: 1.5, dur: .28, vol: 1.15 }); whoosh(d, t + .2, { f: 700, m: 2900, e: 420, q: 1.5, dur: .32, vol: 1.05 }); whirr(d, t, 340, 720, .46, .12); return .54; };
  S.yoHook = (d, t) => { whoosh(d, t, { f: 1300, m: 5600, e: 3600, q: 2.6, dur: .26, vol: 1.1, at: .3 }); whirr(d, t, 620, 1500, .26, .12, 60); return .3; };
  S.yoCatch = (d, t) => { crunch(d, t, { f: 3000, f2: 700, dur: .07, vol: .6, drive: 4 }); metal(d, t, { f: 1250, dur: .32, vol: .2, r: [1, 2.32, 3.9, 5.7] }); thump(d, t, 190, 80, .1, .4); return .36; };
  S.yoSpin = (d, t) => { crunch(d, t, { f: 2400, f2: 1300, dur: .15, vol: .4, drive: 3, a: .015 }); whirr(d, t, 520, 600, .16, .13, 48); crackle(d, t, 5, .14, 5200, .3); return .2; };
  S.yoEnd = (d, t) => { thump(d, t, 230, 68, .2, .8); crunch(d, t, { f: 2600, f2: 420, dur: .13, vol: .7, drive: 6 }); metal(d, t + .01, { f: 940, dur: .4, vol: .14 }); whoosh(d, t + .02, { f: 900, m: 3200, e: 600, dur: .26, vol: .6 }); return .44; };
  S.yoBack = (d, t) => { noise(d, t, { type: 'bandpass', f: 1900, q: 1.2, dur: .05, vol: .7, a: .001 }); osc(d, t, { f: 420, f2: 210, dur: .06, vol: .4, a: .001 }); return .08; };
  S.yoBig = (d, t) => { room(d, .25); thump(d, t, 120, 34, .6, 1); whirr(d, t, 110, 420, .9, .3, 22); whoosh(d, t, { f: 140, m: 1500, e: 200, q: .8, dur: .9, vol: 1.3 }); return 1.1; };

  // ----- 属性：出す時にのせる音（el_） -----
  S.el_fire = (d, t) => { whoosh(d, t, { type: 'lowpass', f: 300, m: 1500, e: 260, q: .8, dur: .42, vol: .8 }); osc(d, t, { type: 'sawtooth', f: 90, f2: 60, dur: .34, vol: .1, a: .08, lp: 420 }); crackle(d, t + .1, 7, .34, 3200, .35); return .5; };
  S.el_ice = (d, t) => { glass(d, t + .02, 7, .22, 2400, .075); noise(d, t, { type: 'highpass', f: 6500, dur: .26, vol: .2, a: .05 }); return .42; };
  S.el_thunder = (d, t) => { fm(d, t, { f: 140, f2: 90, ratio: 7.3, i: 9, i2: 3, dur: .24, vol: .2, type: 'square', lp: 5200 }); for (let i = 0; i < 6; i++) noise(d, t + i * .034 + R(0, .014), { type: 'highpass', f: R(2200, 5200), dur: R(.014, .03), vol: .5, a: .001 }); return .28; };
  S.el_wind = (d, t) => { whoosh(d, t, { f: 600, m: 1900, e: 800, q: 6, dur: .44, vol: 1.6 }); whoosh(d, t + .07, { f: 900, m: 2700, e: 1200, q: 7, dur: .36, vol: 1.1 }); return .5; };
  S.el_light = (d, t) => { arp(d, t, [93, 100, 105], .028, { type: 'triangle', dur: .26, vol: .09 }); noise(d, t, { type: 'highpass', f: 8000, dur: .14, vol: .16, a: .02 }); return .36; };
  S.el_dark = (d, t) => { fm(d, t, { f: 150, f2: 58, ratio: 1.02, i: 3, i2: .4, dur: .44, vol: .32, a: .05 }); whoosh(d, t, { f: 300, m: 800, e: 160, q: 3, dur: .4, vol: .6 }); return .48; };

  // ----- 当たる音：材質（剣・打撃・弾・魔法）。H＝強い当たり -----
  S.hitBlade = (d, t) => { crunch(d, t, { f: 5200, f2: 900, dur: .085, vol: 1, drive: 5 }); noise(d, t + .012, { f: 4200, f2: 1100, q: 1.1, dur: .12, vol: .75, a: .004 }); thump(d, t, 190, 62, .13, .75); metal(d, t, { f: 2300, dur: .11, vol: .06 }); return .18; };
  S.hitBladeH = (d, t) => { crunch(d, t, { f: 5600, f2: 500, dur: .15, vol: 1.2, drive: 8 }); noise(d, t + .02, { f: 3800, f2: 600, q: .9, dur: .22, vol: .9, a: .005 }); thump(d, t, 170, 42, .26, 1); metal(d, t, { f: 1750, dur: .3, vol: .09 }); room(d, .22); return .42; };
  S.hitBlunt = (d, t) => { crunch(d, t, { f: 2100, f2: 260, dur: .1, vol: 1.1, drive: 7 }); thump(d, t, 165, 48, .17, 1); return .2; };
  S.hitBluntH = (d, t) => { crunch(d, t, { f: 2600, f2: 160, dur: .2, vol: 1.3, drive: 10 }); thump(d, t, 150, 34, .34, 1.2); noise(d, t + .02, { type: 'lowpass', f: 900, f2: 160, dur: .26, vol: .7 }); room(d, .26); return .46; };
  S.hitShot = (d, t) => { noise(d, t, { type: 'highpass', f: 3400, dur: .035, vol: .9, a: .001 }); crunch(d, t, { f: 3600, f2: 700, dur: .06, vol: .8, drive: 5 }); thump(d, t, 260, 95, .09, .6); osc(d, t, { type: 'triangle', f: 1150, f2: 380, dur: .06, vol: .2, a: .001 }); return .12; };
  S.hitShotH = (d, t) => { S.hitShot(d, t); thump(d, t, 180, 44, .24, .9); crunch(d, t + .01, { f: 3000, f2: 260, dur: .16, vol: .9, drive: 8 }); room(d, .2); return .36; };
  S.hitMagic = (d, t) => { fm(d, t, { f: 900, f2: 260, ratio: 2.01, i: 2.4, i2: .2, dur: .2, vol: .36 }); crunch(d, t, { f: 3200, f2: 600, dur: .08, vol: .7, drive: 4 }); thump(d, t, 210, 70, .13, .6); return .24; };
  S.hitMagicH = (d, t) => { S.hitMagic(d, t); fm(d, t, { f: 420, f2: 90, ratio: 1.5, i: 3, i2: .2, dur: .4, vol: .45 }); thump(d, t, 150, 38, .3, .9); room(d, .28); return .48; };
  // 当たった時にのせる属性の音（he_）
  S.he_fire = (d, t) => { whoosh(d, t, { type: 'lowpass', f: 500, m: 1900, e: 220, q: .8, dur: .4, vol: .9, at: .2 }); crackle(d, t + .03, 10, .36, 2900, .45); return .46; };
  S.he_ice = (d, t) => { noise(d, t, { type: 'highpass', f: 5200, dur: .07, vol: .55, a: .001 }); glass(d, t + .015, 9, .24, 2100, .12); return .44; };
  S.he_thunder = (d, t) => { fm(d, t, { f: 210, f2: 70, ratio: 5.1, i: 11, i2: 2, dur: .22, vol: .3, type: 'square', lp: 6000 }); for (let i = 0; i < 8; i++) noise(d, t + i * .026 + R(0, .012), { type: 'highpass', f: R(1800, 5600), dur: R(.012, .03), vol: .7 * (1 - i * .08), a: .001 }); return .28; };
  S.he_wind = (d, t) => { whoosh(d, t, { f: 500, m: 2400, e: 700, q: 4, dur: .34, vol: 1.7, at: .3 }); whoosh(d, t + .06, { f: 800, m: 3300, e: 900, q: 5, dur: .3, vol: 1.1, at: .35 }); return .42; };
  S.he_light = (d, t) => { arp(d, t, [96, 103, 108], .02, { type: 'triangle', dur: .3, vol: .13 }); noise(d, t, { type: 'highpass', f: 7000, dur: .1, vol: .35, a: .001 }); return .36; };
  S.he_dark = (d, t) => { fm(d, t, { f: 190, f2: 48, ratio: 1.03, i: 4, i2: .3, dur: .4, vol: .5 }); return .42; };
  // 材質の分からない当たり（敵の体当たりなど）と、前からの名前
  S.hit = S.hitBlunt;
  S.hitFire = (d, t) => { S.hitBlunt(d, t); S.he_fire(d, t); return .46; };
  S.hitIce = (d, t) => { S.hitBlunt(d, t); S.he_ice(d, t); return .44; };
  S.hitShock = (d, t) => { S.hitBlunt(d, t); S.he_thunder(d, t); return .3; };
  // 守る：盾の金属・割れる・押す・カウンター
  S.guard = (d, t) => { metal(d, t, { f: 980, dur: .3, vol: .24, r: [1, 1.52, 2.76, 4.1] }); crunch(d, t, { f: 4200, f2: 900, dur: .05, vol: .7, drive: 5 }); thump(d, t, 210, 110, .09, .45); return .32; };
  S.guardBreak = (d, t) => { crunch(d, t, { f: 4600, f2: 220, dur: .34, vol: 1.3, drive: 9 }); metal(d, t, { f: 620, dur: .5, vol: .2, r: [1, 1.47, 2.09, 3.3] }); glass(d, t + .05, 8, .3, 1500, .1); thump(d, t, 150, 40, .3, .9); room(d, .25); return .6; };
  S.bash = (d, t) => { crunch(d, t, { f: 1900, f2: 260, dur: .11, vol: 1.1, drive: 7 }); thump(d, t, 175, 62, .15, .85); metal(d, t, { f: 760, dur: .14, vol: .07 }); return .18; };
  S.punch = S.swFist; S.swing = S.swSword; S.swingBig = S.swGreat; S.spin = S.swSwordR;

  // ----- ため・必殺技 -----
  S.charge = (d, t) => { fm(d, t, { f: 110, f2: 330, ratio: 1.005, i: 1.2, i2: 2, dur: .55, vol: .2, a: .12 }); whoosh(d, t, { f: 300, m: 1500, e: 1900, q: 3, dur: .5, vol: .5, at: .85 }); return .56; };
  S.chargeFull = (d, t) => { metal(d, t, { f: 1568, dur: .5, vol: .14, r: [1, 2, 3.01, 4.2] }); osc(d, t, { type: 'triangle', f: 784, f2: 1568, dur: .07, vol: .22, a: .002 }); noise(d, t, { type: 'highpass', f: 7000, dur: .12, vol: .25, a: .002 }); return .54; };
  // かまえ3段階：段が上がるたびに高く・厚くなる（1秒ずつなので、次の段まで うなりがつづく）
  [[45, .8], [50, 1], [57, 1.2]].forEach(([m, v], i) => { S['kama' + (i + 1)] = (d, t) => {
    const f = mtof(m); thump(d, t, 150 - i * 15, 40, .3, .7 + .15 * i); osc(d, t, { type: 'sawtooth', f, f2: f * 1.5, dur: .95, vol: .15 * v, a: .2, lp: 700 + i * 500 }); osc(d, t, { type: 'sawtooth', f: f * 1.007, f2: f * 1.507, dur: .95, vol: .13 * v, a: .24, lp: 700 + i * 500 });
    whoosh(d, t, { f: 300, m: 1400 + i * 900, e: 2200 + i * 900, q: 2.4, dur: .95, vol: .5 + .2 * i, at: .9 }); arp(d, t, [[64, 69], [69, 76], [76, 81, 88]][i], .05, { type: 'triangle', dur: .4, vol: .15 }); room(d, .14 + .05 * i); return 1; }; });
  S.special = S.kama1;
  S.kamaBreak = (d, t) => { S.guardBreak(d, t); osc(d, t, { type: 'sawtooth', f: 440, f2: 70, dur: .5, vol: .2, lp: 1600 }); return .6; };
  S.lockon = (d, t) => { for (let i = 0; i < 2; i++) osc(d, t + i * .09, { type: 'square', f: 1480, dur: .06, vol: .13, lp: 5000, a: .002 }); osc(d, t + .19, { type: 'square', f: 1976, dur: .16, vol: .15, lp: 5500, a: .002 }); return .36; };   // 印が止まった「ピピッ、ピーン」
  S.spGo = (d, t) => { thump(d, t, 210, 36, .5, 1.1); crunch(d, t, { f: 6000, f2: 240, dur: .28, vol: 1, drive: 8 }); whoosh(d, t, { f: 500, m: 3800, e: 400, q: .9, dur: .5, vol: 1.1, at: .15 }); arp(d, t, [81, 88, 93], .03, { type: 'triangle', dur: .4, vol: .12 }); room(d, .4); return .8; };   // 発動の「ドンッ！」
  // 地面をたたく・爆発・つらぬく・光線・火の玉
  S.slam = (d, t) => { crunch(d, t, { f: 2600, f2: 90, dur: .4, vol: 1.3, drive: 10 }); thump(d, t, 120, 28, .6, 1.3); noise(d, t, { type: 'lowpass', f: 700, f2: 80, dur: .7, vol: .8, a: .01 }); debris(d, t + .12, 9, .5, .5); room(d, .34); return .85; };
  S.boom = (d, t) => { crunch(d, t, { f: 5200, f2: 70, dur: .7, vol: 1.5, drive: 12 }); thump(d, t, 105, 24, .85, 1.5); noise(d, t + .03, { type: 'lowpass', f: 1400, f2: 110, dur: 1, vol: 1, a: .02 }); debris(d, t + .25, 8, .6, .4); room(d, .5); return 1.15; };
  S.pierce = (d, t) => { noise(d, t, { type: 'highpass', f: 2600, dur: .06, vol: 1.1, a: .001 }); crunch(d, t, { f: 7000, f2: 180, dur: .5, vol: 1.3, drive: 9 }); fm(d, t, { f: 1900, f2: 130, ratio: 1.5, i: 3, i2: .4, dur: .5, vol: .34 }); thump(d, t, 130, 26, .7, 1.3); whoosh(d, t + .05, { f: 4200, m: 3000, e: 500, q: 1.2, dur: .8, vol: .6, at: .1 }); room(d, .5); return 1; };
  S.beam = (d, t) => { const L = 1.9; for (const [m, v] of [[1, .15], [1.006, .15], [2.01, .07]]) osc(d, t, { type: 'sawtooth', f: 98 * m, f2: 92 * m, dur: L, vol: v, a: .05, lp: 1500 }); fm(d, t, { f: 620, f2: 560, ratio: .505, i: 1.6, i2: 1.2, dur: L, vol: .12, a: .05 }); noise(d, t, { f: 2100, f2: 1300, q: .7, dur: L, vol: .5, a: .06 }); osc(d, t, { f: 55, f2: 48, dur: L, vol: .5, a: .05 }); room(d, .25); return 1.95; };
  S.gunL = (d, t) => { fm(d, t, { f: 2600, f2: 90, ratio: 2, i: 2, i2: .3, dur: .4, vol: .4 }); thump(d, t, 160, 34, .5, 1.1); crunch(d, t, { f: 5000, f2: 300, dur: .2, vol: .9, drive: 7 }); room(d, .35); return .6; };   // 極太ビームの出はじめ
  S.starFall = (d, t) => { osc(d, t, { type: 'triangle', f: 3100, f2: 320, dur: .75, vol: .22, a: .05 }); fm(d, t, { f: 1500, f2: 160, ratio: 1.01, i: 2, i2: 4, dur: .75, vol: .16, a: .1 }); whoosh(d, t, { f: 3600, m: 1600, e: 500, q: .8, dur: .8, vol: .8, at: .8 }); glass(d, t, 7, .5, 2600, .05); return .82; };

  S.ready = (d, t) => { whoosh(d, t, { f: 700, m: 2600, e: 3600, q: 2.6, dur: .22, vol: .8, at: .8 }); osc(d, t, { type: 'triangle', f: 520, f2: 1560, dur: .2, vol: .1, a: .08 }); return .24; };   // スキルを出す時の「キュイッ」
  // スキル：飛ぶ斬撃・はさみ牙・回転斬り・槍投げ・竜巻・ロケットパンチ
  S.waveGo = (d, t) => { whoosh(d, t, { f: 900, m: 4600, e: 1500, q: 1.3, dur: .34, vol: 1.2, at: .2 }); fm(d, t, { f: 1250, f2: 420, ratio: 1.5, i: 1.6, i2: .3, dur: .3, vol: .2, a: .01 }); metal(d, t, { f: 2600, dur: .3, vol: .05 }); return .4; };
  S.fangX = (d, t) => { metal(d, t, { f: 3100, dur: .34, vol: .12, r: [1, 1.34, 2.4, 3.1] }); noise(d, t, { type: 'highpass', f: 5200, dur: .05, vol: .8, a: .001 }); whoosh(d, t, { f: 2200, m: 6200, e: 1500, q: 1.4, dur: .2, vol: 1, at: .25 }); thump(d, t, 220, 80, .12, .5); return .38; };   // 2本の刃がかみ合う「シャキンッ」
  S.lanceGo = (d, t) => { whoosh(d, t, { f: 700, m: 5200, e: 1900, q: 1.8, dur: .42, vol: 1.5, at: .25 }); osc(d, t, { f: 900, f2: 2600, dur: .16, vol: .08, a: .02 }); thump(d, t, 170, 70, .14, .6); return .46; };
  S.storm = (d, t) => { const C = T.ctx(), g = C.createGain(), l = C.createOscillator(), lg = C.createGain(); g.gain.value = .7; l.frequency.setValueAtTime(4, t); l.frequency.linearRampToValueAtTime(9, t + 1.7); lg.gain.value = .35; l.connect(lg); lg.connect(g.gain); g.connect(d); l.start(t); l.stop(t + 2); whoosh(g, t, { f: 350, m: 1500, e: 500, q: 1.6, dur: 1.9, vol: 1.5, at: .6 }); whoosh(g, t, { f: 1200, m: 3600, e: 1500, q: 3.5, dur: 1.8, vol: .9, at: .6 }); osc(g, t, { f: 60, f2: 90, dur: 1.8, vol: .4, a: .4 }); return 1.95; };
  S.jetFist = (d, t) => { crunch(d, t, { f: 3000, f2: 300, dur: .14, vol: 1, drive: 7 }); thump(d, t, 180, 60, .16, .8); whoosh(d, t + .02, { f: 800, m: 2500, e: 900, q: 1, dur: .36, vol: .8, at: .25 }); return .4; };
  // ----- 銃：撃つ音は銃ごとに変える（none ブルー＝きれいな「ピシュン」・light フラッシュ＝高く明るい・wind サイクロン＝空気の「ポシュッ」） -----
  const GUN = { none: [1750, 420, 1.5, 1.6], light: [2600, 900, 2.01, 1.2], wind: [900, 240, 1.41, .8] };
  for (const k in GUN) { const [f, f2, rt, ix] = GUN[k], w = k === 'wind', l = k === 'light';
    S['gun_' + k] = (d, t) => { noise(d, t, { type: 'highpass', f: 3800, dur: .018, vol: .7, a: .001 }); fm(d, t, { f, f2, ratio: rt, i: ix, i2: .1, dur: .1, vol: .3, a: .001 }); thump(d, t, 230, 90, .06, .4); if (w) whoosh(d, t, { f: 900, m: 2600, e: 700, q: 2, dur: .14, vol: 1.3, at: .2 }); if (l) osc(d, t + .02, { type: 'triangle', f: 3136, dur: .08, vol: .09, a: .001 }); return .14; };
    S['gunH_' + k] = (d, t) => { noise(d, t, { type: 'highpass', f: 3000, dur: .025, vol: .9, a: .001 }); fm(d, t, { f: f * .75, f2: f2 * .5, ratio: rt, i: ix * 1.6, i2: .2, dur: .18, vol: .38, a: .001 }); thump(d, t, 200, 60, .14, .8); crunch(d, t, { f: 3000, f2: 500, dur: .08, vol: .6, drive: 5 }); if (w) whoosh(d, t, { f: 600, m: 2200, e: 500, q: 2, dur: .22, vol: 1.6, at: .2 }); return .22; };
    S['gunC_' + k] = (d, t) => { crunch(d, t, { f: 5200, f2: 260, dur: .22, vol: 1.1, drive: 8 }); fm(d, t, { f: f * .6, f2: f2 * .25, ratio: rt, i: ix * 2.4, i2: .3, dur: .36, vol: .46, a: .002 }); thump(d, t, 170, 36, .36, 1.1); if (w) whoosh(d, t, { f: 400, m: 1900, e: 320, q: 1.6, dur: .4, vol: 1.8, at: .2 }); if (l) metal(d, t + .02, { f: 2093, dur: .3, vol: .08 }); room(d, .3); return .5; };
  }
  S.gun = S.gun_none; S.gunH = S.gunH_none; S.gunC = S.gunC_none;
  S.spread = (d, t) => { noise(d, t, { type: 'highpass', f: 2400, dur: .03, vol: 1.1, a: .001 }); crunch(d, t, { f: 6200, f2: 300, dur: .24, vol: 1.3, drive: 9 }); thump(d, t, 190, 44, .26, 1.1); fm(d, t, { f: 1200, f2: 160, ratio: 1.5, i: 2, i2: .2, dur: .16, vol: .24 }); room(d, .22); return .36; };
  // リロード：マガジンを抜く（カチャッ・スッ）→ 入れる（ガチッ＋光がともる）→ もどす（ジャキン）
  const click = (d, t, f, v) => { noise(d, t, { f, q: 2.5, dur: .022, vol: v, a: .001 }); osc(d, t, { type: 'square', f: f * .22, dur: .018, vol: v * .12, lp: 3500, a: .001 }); };
  S.reload = (d, t) => { click(d, t, 3200, 1); click(d, t + .055, 2200, 1.1); whoosh(d, t + .06, { f: 900, m: 2600, e: 1500, q: 2, dur: .14, vol: .55 }); return .22; };
  S.reloaded = (d, t) => { click(d, t, 1700, 1.4); thump(d, t, 260, 140, .05, .5); click(d, t + .06, 3000, .9); fm(d, t + .05, { f: 320, f2: 900, ratio: 2, i: 1, i2: .1, dur: .2, vol: .14, a: .06 }); return .28; };
  S.rack = (d, t) => { noise(d, t, { f: 2600, f2: 3600, q: 1.6, dur: .06, vol: .7, a: .012 }); click(d, t + .075, 4200, 1.3); metal(d, t + .075, { f: 2700, dur: .16, vol: .08 }); return .26; };
  S.empty = (d, t) => { click(d, t, 3600, 1); click(d, t + .05, 2600, .5); return .09; };
  // スナイパー：火薬の「ターン」＋遠くへぬけるひびき・ボルト（引く・もどす）
  S.snipe = (d, t) => { noise(d, t, { type: 'highpass', f: 2200, dur: .03, vol: 1.2, a: .001 }); crunch(d, t, { f: 6500, f2: 500, dur: .14, vol: 1.2, drive: 8 }); thump(d, t, 210, 52, .2, 1); room(d, .35); return .34; };
  S.snipeS = (d, t) => { noise(d, t, { type: 'highpass', f: 1900, dur: .045, vol: 1.4, a: .001 }); crunch(d, t, { f: 8000, f2: 260, dur: .34, vol: 1.5, drive: 11 }); thump(d, t, 170, 30, .5, 1.3); fm(d, t, { f: 1500, f2: 110, ratio: 1.5, i: 2.4, i2: .2, dur: .3, vol: .24 }); noise(d, t + .06, { type: 'bandpass', f: 1500, f2: 500, q: .6, dur: .7, vol: .3, a: .04 }); room(d, .6); return .9; };
  S.bolt = (d, t) => { click(d, t, 2300, 1.2); noise(d, t + .03, { f: 1800, f2: 2900, q: 2, dur: .09, vol: .5, a: .03 }); noise(d, t + .17, { f: 2900, f2: 1900, q: 2, dur: .07, vol: .5, a: .02 }); click(d, t + .24, 3400, 1.4); metal(d, t + .24, { f: 2300, dur: .12, vol: .06 }); return .36; };
  S.trap = (d, t) => { click(d, t, 1900, 1.2); click(d, t + .07, 3100, .9); fm(d, t + .1, { f: 520, f2: 1040, ratio: 3, i: 1.4, i2: .3, dur: .18, vol: .16, a: .03 }); return .3; };
  S.zap = (d, t) => { fm(d, t, { f: 120, f2: 85, ratio: 9.1, i: 14, i2: 5, dur: .38, vol: .34, type: 'square', lp: 6500 }); for (let i = 0; i < 12; i++) noise(d, t + i * .03 + R(0, .014), { type: 'highpass', f: R(1800, 6000), dur: R(.012, .035), vol: .8 * (1 - i * .05), a: .001 }); return .42; };
  S.rocket = (d, t) => { crunch(d, t, { f: 3400, f2: 200, dur: .22, vol: 1.2, drive: 8 }); thump(d, t, 150, 40, .3, 1.1); whoosh(d, t + .03, { f: 700, m: 2700, e: 1100, q: .7, dur: .65, vol: .8, at: .3 }); room(d, .25); return .7; };
  // 杖：玉が当たる・ワープ（大きい玉・火花は sound.js のまま）、パチンコ：玉の音（ビー玉の塔の marble・roll と名前がぶつかっていたので分けた）
  S.orbHit = S.hitMagic;
  S.ballHit = (d, t) => { osc(d, t, { f: 2900, f2: 2600, dur: .07, vol: .32, a: .001 }); osc(d, t, { f: 5100, dur: .045, vol: .16, a: .001 }); noise(d, t, { type: 'highpass', f: 5000, dur: .025, vol: .5, a: .001 }); thump(d, t, 300, 120, .07, .45); return .12; };
  S.roll = (d, t) => { noise(d, t, { type: 'lowpass', f: 520, f2: 300, dur: .24, vol: .8, a: .05 }); noise(d, t, { f: 900, f2: 620, q: 1.6, dur: .22, vol: .5, a: .05 }); osc(d, t, { f: 72, f2: 60, dur: .22, vol: .3, a: .05 }); return .25; };   // ビー玉の塔で転がる音：低い音だけだとスマホで聞こえないので、まん中の高さを足した
  S.block = (d, t) => { osc(d, t, { type: 'triangle', f: 780, f2: 620, dur: .06, vol: .6, a: .001 }); osc(d, t, { type: 'triangle', f: 1870, dur: .03, vol: .25, a: .001 }); noise(d, t, { f: 1500, q: 1.5, dur: .025, vol: .5, a: .001 }); return .08; };   // 積み木が床ではねる「コトッ」
  S.ballRoll = (d, t) => { noise(d, t, { type: 'lowpass', f: 420, f2: 260, dur: .5, vol: 1.1, a: .06 }); osc(d, t, { f: 74, f2: 60, dur: .5, vol: .6, a: .05 }); return .52; };
  // 動き：ダッシュ・よける・跳ぶ
  S.dash = (d, t) => { whoosh(d, t, { f: 400, m: 2000, e: 500, q: .9, dur: .32, vol: 1, at: .25 }); return .34; };
  S.dodge = (d, t) => { whoosh(d, t, { f: 2600, m: 1700, e: 500, q: 1, dur: .22, vol: 1, at: .15 }); return .24; };
  S.step = (d, t) => { whoosh(d, t, { f: 2200, m: 3600, e: 1300, q: 1.3, dur: .11, vol: .9, at: .3 }); return .13; };
  S.throw = (d, t) => { whoosh(d, t, { f: 500, m: 2000, e: 800, q: 1.2, dur: .24, vol: 1 }); return .26; };

  // 舞台「おもちゃ箱」：はね台のバネ・もっきんの坂（下から ド〜高いレ。木の板の「ポン」）
  S.hane = (d, t) => { osc(d, t, { type: 'triangle', f: 150, f2: 520, dur: .2, vol: .5, a: .003 }); fm(d, t, { f: 210, f2: 640, ratio: .5, i: 3, i2: .4, dur: .26, vol: .22, a: .003 }); thump(d, t, 170, 60, .12, .6); return .28; };
  [72, 74, 76, 77, 79, 81, 83, 84, 86].forEach((m, i) => { S['xylo' + i] = (d, t) => { const f = mtof(m); osc(d, t, { f, dur: .34, vol: .42, a: .001 }); osc(d, t, { f: f * 3.93, dur: .09, vol: .16, a: .001 }); osc(d, t, { f: f * 9.2, dur: .03, vol: .07, a: .001 }); noise(d, t, { f: 1700, q: 1.2, dur: .016, vol: .45, a: .001 }); return .36; }; });

  // 大きさ：tools/test/snd.js で測って、めあての大きさ（種類ごと）にそろえる倍率。書いてなければ 1
  // 剣・槍・ハンマー・こぶし・銃・盾・リロードは、波形から計算した音に入れかえる（js/foley.js。2027-01-01）
  const FO = window.FoleyKit ? FoleyKit(T) : null; if (FO) { Object.assign(S, FO.S); S.punch = S.swFist; S.swing = S.swSword; S.swingBig = S.swGreat; S.spin = S.swSwordR; S.swFistR = S.swFistH; S.hit = S.hitBlunt; S.gun = S.gun_none; S.gunH = S.gunH_none; S.gunC = S.gunC_none; }
  const LV = {
    hitFire: 1.19, hitShock: 1, guard: 0.54, guardBreak: 0.57, bash: 0.84, charge: 1.19, chargeFull: 1.2, starFall: 0.87, slam: 0.64, hitIce: 1.03,
    dash: 0.4, spread: 0.54, beam: 1.29, reload: 0.48, reloaded: 0.25, empty: 2.08, snipe: 0.52, snipeS: 0.69, bolt: 0.194, trap: 1.28, zap: 1,
    pierce: 0.68, dodge: 0.48, step: 0.56, throw: 0.44, rocket: 0.5, boom: 0.59, roll: 0.91, swSword: 0.33, swSwordH: 0.41, swSwordR: 0.4,
    swGreat: 0.45, swGreatH: 0.38, swGreatR: 0.47, swDual: 0.35, swDualH: 0.42, swDualR: 0.42, swSpear: 0.34, swSpearH: 0.39, swSpearR: 0.46,
    swHam: 0.53, swHamH: 0.56, swHamR: 0.55, swFist: 0.28, swFistH: 0.33, swStaff: 0.7, swStaffH: 0.68, el_fire: 0.47, el_ice: 0.88, el_thunder: 0.58,
    el_wind: 0.41, el_light: 0.97, el_dark: 0.73, hitBlade: 0.62, hitBladeH: 0.8, hitBlunt: 0.39, hitBluntH: 0.55, hitShot: 0.39, hitShotH: 0.57,
    hitMagic: 1.04, hitMagicH: 0.92, he_fire: 0.63, he_ice: 1.24, he_thunder: 0.59, he_wind: 0.58, he_light: 1.14, he_dark: 0.65, kama1: 1.39,
    kama2: 1.07, kama3: 0.96, kamaBreak: 0.96, lockon: 1.59, spGo: 1.03, gunL: 0.78, gun_none: 0.34, gunH_none: 0.45, gunC_none: 0.56,
    gun_light: 0.34, gunH_light: 0.43, gunC_light: 0.52, gun_wind: 0.38, gunH_wind: 0.48, gunC_wind: 0.65, rack: 0.198, ballHit: 1.27, ballRoll: 1.71,
    ready: 0.76, waveGo: 0.65, fangX: 0.95, lanceGo: 0.61, xylo0: 0.56, xylo1: 0.53, xylo2: 0.52, xylo3: 0.48, xylo4: 0.48, xylo5: 0.46, xylo6: 0.44,
    xylo7: 0.43, xylo8: 0.39, storm: 0.67, jetFist: 0.77, block: 0.7, swYo: 0.6, swYoH: 0.56, swYoR: 0.66, yoHook: 0.72, yoCatch: 0.74, yoEnd: 0.64,
    yoBig: 0.9, swStaffR: 1.36, hane: 1.09, hitGreat: 0.58, hitGreatH: 0.83, hitDual: 0.64, hitDualH: 0.8, hitStab: 0.53, hitStabH: 0.74,
    hitHam: 0.37, hitHamH: 0.45,
  };
  const done = new Map(); for (const k in S) { const f = S[k], g = LV[k] || LV[Object.keys(LV).find(n => S[n] === f)]; if (!g) continue; if (!done.has(f)) done.set(f, (d, t) => { const n = T.ctx().createGain(); n.gain.value = g; n.connect(d); return f(n, t); }); }
  for (const k in S) if (done.has(S[k])) S[k] = done.get(S[k]);   // 同じ音の別の名前も いっしょにそろえる
  // 毎回少し高さを変える音（同じ音が続くと機械っぽいため）。幅はオクターブ。ここにない音（画面・歌うような音）は変えない
  const VARY = /^(sw[A-Z]|wave|fang|lance|jet|storm|ready|zap|rocket|pierce|swing|spin|punch|hit|he_|el_|guard$|bash|gun|snipe|spread|slam|boom|dash|dodge|step|throw|reload|rack|bolt|ball|block|sling|boing|snap|orb|spark|burn|tip|jump|flat|slip|yo[A-Z])/;
  return { warm: () => FO && FO.warm(), SE: S, vary: n => VARY.test(n) ? (/^(sw|hit|gun_|ball|step|orb|spark)/.test(n) ? .2 : .12) : 0 };
};
