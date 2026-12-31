// ドールハウスの見本（js/solo.js の buildDollhouse・js/trial.js の台「ドールハウス」）。
// argv：num（数字で確かめる：止まれば見つからない・動くと見つかる・かげなら動ける・ダメージ・ぜんまい・つまみ出される・道具と人形・手で運ぶ・ネズミ・穴・外へ出る・片づく）・bot（ロボットが3階まで。はまらないことを見るだけで、難しさの証拠ではない）・cam（カメラと描く回数）・shot（見た目）・vid（試合の画面の動画）。何も書かないと num＋bot＋cam
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process'), out = __dirname + '/out/doll';
const only = process.argv.slice(2).find(a => /^(num|bot|cam|shot|vid)$/.test(a)), run = k => only ? only === k : /num|bot|cam/.test(k);
let ng = 0; const ok = (p, l, v = '') => { console.log(p ? 'OK' : 'NG', l, v === '' ? '' : JSON.stringify(v).slice(0, 1500)); if (!p) ng++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), W = 844, H = 390;
  const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: only === 'shot' ? 2 : 1, hasTouch: true, ...(only === 'vid' ? { recordVideo: { dir: out + '-vid', size: { width: W, height: H } } } : {}) }), born = Date.now(), page = await c.newPage(), errs = [], ev = (f, a) => page.evaluate(f, a);
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (/\[solo\.js\]|\[1人用\]/.test(m.text()) || (m.type() === 'error' && !/Failed to load|fonts/.test(m.text()))) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' })); await require('./font.js')(page);
  await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 180000 });
  await ev(() => { const G = PenGame, start = G.solo.start; G.solo.start = run => { window.__run = run; return start(run); }; const m = PenGuard.doll; PenGuard.doll = (...a) => window.__m = m(...a); });
  await page.click('#t-tap'); await page.waitForTimeout(300); await page.click('#h-solo'); await page.waitForTimeout(200); await page.click('[data-st=trial]'); await page.click('#trial-go');
  await page.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo', null, { timeout: 60000 });
  await ev(() => {
    const D = __dbg, G = PenGame; D.freeze(true);
    window.__tick = (inp, n = 1) => { for (let i = 0; i < n; i++) { D.step(1, inp || {}); __run.update(1 / 60, G); D.fx(1 / 60); } };
    // 台に乗る。film：上の階を外すムービーから（ふだんは飛ばす）
    window.__in = film => { const P = G.player; __m.clear(); P.pos.set(0, 0, 0); P.vy = 0; __tick({}, 2); __m.shown = !film; P.pos.set(14.8, 0, 2.4); __tick({}, 2); return P; };
    window.__y0 = () => __m.map && __m.storeys[0].y0;
    window.__put = (u, v, y) => { const P = G.player; P.pos.set(__m.map.X(u), __y0() + y, __m.map.Z(v)); P.vy = 0; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); P.cv.set(0, 0, 0); };
    window.__uv = p => [+(p.x - __m.map.X(0)).toFixed(2), +(p.y - __y0()).toFixed(2), +(p.z - __m.map.Z(0)).toFixed(2)];
    window.__until = (f, n = 900, inp) => { let i = 0; for (; i < n && !f(); i++) { if (window.__wound && __m.live && __m.wind) __m.wind = 40; __tick(inp && inp()); } return i; };   // __wound：長いテストの間、ぜんまいを巻いておく
    // 階 n の道具を全部ひろって、人形にわたす（場所は飛ばす。見られていない時に）
    window.__give = n => { const S = __m.storeys[n], d = S.F.doll, w = S.F.start; for (const q of S.goods) { __until(() => __m.phase === 'play', 400); __put(q.u, q.v, n * 4 + q.h + .05); __until(() => q.st === 1, 60); } __until(() => __m.phase !== 'play', 400); __until(() => __m.phase === 'play', 400); __put(d[0] + Math.sign(w[0] - d[0]) * 1.5, d[1] + Math.sign(w[1] - d[1]) * 1.5, n * 4 + .05); __until(() => S.goods.every(q => q.st === 3), 120); };
    // 階 k まで進める（道具を全部ひろったことにする）
    window.__floor = k => { while (__m.cur < k) { const n = __m.cur; __give(n); __until(() => __m.cur > n, 900); __until(() => !__m.trip && G.player.ground, 200); } };
  });
  await ev(require('./doll-bot.js')); await ev(() => { window.__brain = __dollBrain(__m); });

  if (run('shot') && only) {
    const shot = async (name, f, a) => { const url = await ev(f, a); fs.writeFileSync(`${out}-${name}.jpg`, Buffer.from(url.split(',')[1], 'base64')); };
    // cam：[x, y, z]（u・階の高さ・v）から look へ。k 階、phase を待ってから撮る
    const view = ({ cam, look, k, phase, u, v }) => { const G = PenGame, C = G.camera, M = __m; if (k === undefined) { G.player.pos.set(0, 0, 0); __tick({}, 3); M.group.visible = true; } else { __in(); __floor(k); if (u !== undefined) __put(u, v, k * 4 + .05); if (phase) { __until(() => M.phase !== phase, 900); __until(() => M.phase === phase && M.since > .3, 900); } __dbg.setCamYaw(G.player.yaw); for (let i = 0; i < 90; i++) { __tick({}, 1); __dbg.camTick(1); } } if (cam) { C.position.set(M.map.X(cam[0]), __y0() + cam[1], M.map.Z(cam[2])); C.lookAt(M.map.X(look[0]), __y0() + look[1], M.map.Z(look[2])); C.updateMatrixWorld(); M.group.visible = true; } G.renderer.render(G.scene, C); return G.renderer.domElement.toDataURL('image/jpeg', .85); };
    const list = [['out', { cam: [24, 13, 30], look: [9, 5, 0] }], ['front', { cam: [9.5, 7, 32], look: [9.5, 6, 0] }], ['f0', { k: 0, cam: [17, 11, 19], look: [9, 0, -1] }], ['f1', { k: 1, cam: [2, 15, -19], look: [10, 4, 1] }], ['f2', { k: 2, cam: [17, 19, 19], look: [9, 8, -1] }],
      ['p0', { k: 0, phase: 'play' }], ['p0l', { k: 0, u: 10, v: -2.6, phase: 'look' }], ['p1', { k: 1, phase: 'play' }], ['p1l', { k: 1, u: 11, v: 5.5, phase: 'look' }], ['p2', { k: 2, phase: 'look' }], ['fridge', { k: 0, u: 17.3, v: -2.4 }], ['shelf', { k: 1, u: 12.6, v: -3 }], ['doll', { k: 0, phase: 'look', cam: [5.6, 3.2, -4.6], look: [3.2, 1.9, -9] }], ['dollp', { k: 0, phase: 'play', cam: [5.6, 3.2, -4.6], look: [3.2, 1.9, -9] }]];
    const pickN = process.argv.slice(3); for (const [n, a] of list) if (!pickN.length || pickN.includes(n)) await shot(n, view, a);
    // 手がつまんで ふりまわして運ぶところ・上の階を外すムービー・次の階へ・つまみ出される
    const grab = ([kind, t]) => { const G = PenGame, D = __dbg; if (!(kind + t in window)) { window[kind + t] = 1; }
      if (kind === 'open') { __in(true); } else { __in(); if (kind === 'up') __give(0); __put(kind === 'out' ? 12 : 8.6, kind === 'out' ? 7 : 3, .05); if (kind === 'out') G.player.hp = 9; if (kind !== 'up') { __until(() => __m.phase === 'look' && __m.since > .3, 900); __until(() => __m.trip, 60, () => ({ move: { x: -1, z: 0 } })); } else __until(() => __m.trip, 400); }
      D.setCamYaw(G.player.yaw); for (let i = 0; i < 30; i++) D.camTick(1); const t0 = G.clock; __until(() => { D.cineTick && D.cineTick(1 / 60); D.camTick(1); return G.clock - t0 > t; }, 400); G.renderer.render(G.scene, G.camera); return G.renderer.domElement.toDataURL('image/jpeg', .85); };
    for (const [n, a] of [['hand1', ['back', .3]], ['hand2', ['back', .75]], ['hand3', ['back', 1.0]], ['hand4', ['back', 1.6]], ['hand5', ['back', 2.4]], ['out1', ['out', 1.1]], ['out2', ['out', 2]], ['out3', ['out', 3]], ['open1', ['open', .5]], ['open2', ['open', 1.2]], ['open3', ['open', 1.6]], ['open4', ['open', 2.8]], ['up1', ['up', .5]], ['up2', ['up', 1.3]], ['up3', ['up', 1.75]], ['up4', ['up', 2.4]], ['up5', ['up', 3.1]]]) if (!pickN.length || pickN.includes(n) || pickN.includes(n.replace(/\d/, ''))) await shot(n, grab, a);
  }
  if (run('num')) {
    const r = await ev(() => {
      window.__wound = true; const G = PenGame, P = __in(), M = __m, R = {}, look = () => { __until(() => M.phase !== 'look', 400); return __until(() => M.phase === 'look', 1200); }, lit = [9.6, 2.6], shade = [13.5, 6.6];
      R.warp = [M.live, __uv(P.pos)]; R.hush = M.cur === 0;
      // 見える所で、音楽が止まるまで走りつづけて、合図（warn）で手をはなす → 見つからない
      R.stop = [0, 1, 2].map(() => { __put(...lit, .05); __until(() => M.phase === 'play', 400); __put(...lit, .05); let d = 1; __until(() => M.phase === 'look', 1200, () => { const u = __uv(P.pos)[0]; if (u > 11) d = -1; if (u < 8.6) d = 1; return M.phase === 'play' ? { move: { x: d, z: 0 } } : {}; }); const n = M.stats.seen; __until(() => M.phase !== 'look', 400); return M.stats.seen - n; });
      // ふり向いてから手をはなす（人の おくれ。秒ごと）
      R.late = [0, .1, .2, .3, .5].map(t => { P.hp = 100; __put(...lit, .05); __until(() => M.phase === 'play', 400); __until(() => M.phase === 'look', 1200); __until(() => M.phase === 'play', 400); __put(...lit, .05); let d = 1; const n = M.stats.seen; __until(() => M.phase === 'look', 1200, () => { const u = __uv(P.pos)[0]; if (u > 11) d = -1; if (u < 8.6) d = 1; return { move: { x: d, z: 0 } }; }); __until(() => M.phase !== 'look', 400, () => M.since < t ? { move: { x: d, z: 0 } } : {}); const hit = M.stats.seen - n; __until(() => !M.trip && P.ground, 400); return [t, hit]; });
      // 見られている時の動き：歩く・ジャンプ・攻撃・回避は見つかる／ガード・かげの中を歩くのは見つからない
      const act = (at, inp) => { P.hp = 100; __put(...at, .05); look(); __put(...at, .05); P.yaw = Math.PI / 2; __tick({}, 2); __until(() => M.since > .5, 60); const n = M.stats.seen, end = 30; for (let i = 0; i < end && M.phase === 'look'; i++) __tick(inp); const hit = M.stats.seen - n; if (window.__why) R.why = (R.why || []).concat([[P.state, M.phase, +M.since.toFixed(2), __uv(P.pos)]]); __until(() => !M.trip && P.ground, 500); return hit; };
      R.walk = act(lit, { move: { x: 1, z: 0 } }); R.jump = act(lit, { jump: true }); window.__why = 1; R.attack = act(lit, { attack: true }); window.__why = 0; R.dodge = act(lit, { dodge: true, move: { x: 1, z: 0 } }); R.guard = act(lit, { guard: true }); R.still = act(lit, {}); R.shade = act(shade, { move: { x: 1, z: 0 } });
      // つままれて、この階の始めへもどる（秒）
      P.hp = 100; __put(...lit, .05); look(); __put(...lit, .05); __until(() => M.trip, 90, () => ({ move: { x: 1, z: 0 } })); const t0 = G.clock, hy = []; __until(() => { hy.push(P.pos.y); return !M.trip && P.ground; }, 500); R.back = [+(G.clock - t0).toFixed(2), +(Math.max(...hy) - __y0()).toFixed(1), __uv(P.pos), G.carry.active];
      // ダメージ（1回 15。最後まで倒れない）・体力が少ない時は つまみ出される・ぜんまいが切れても つまみ出される
      P.hp = 100; const nab = () => { __put(...lit, .05); look(); __put(...lit, .05); __until(() => M.trip, 90, () => ({ move: { x: 1, z: 0 } })); const k = M.trip && M.trip.kind; __until(() => !M.trip && P.ground, 500); return [k, P.hp, M.live, __uv(P.pos)]; };
      R.hurt = [nab(), nab()]; P.hp = 14; R.weak = nab(); __in(); P.hp = 100; window.__wound = false; const w0 = M.wind; __until(() => M.phase === 'look', 900); R.wind = [M.storeys[0].F.time, +(w0 - M.wind).toFixed(1), document.querySelector('#boss b').textContent, document.body.hasAttribute('data-boss')];
      __put(...shade, .05); M.wind = .05; __until(() => M.phase === 'over', 60); R.over = [M.phase]; __until(() => !M.live && P.ground, 600); R.over.push(P.hp, __uv(P.pos), document.querySelector('#toast').textContent, document.body.hasAttribute('data-boss'), G.carry.active); __in(); window.__wound = true;
      return R;
    });
    ok(r.warp[0] && Math.abs(r.warp[1][0] - 16) < .2, '台に乗ると入口へ', r.warp); ok(r.stop.every(n => !n), '合図（音がおそくなる）で手をはなせば見つからない', r.stop); ok(!r.late[0][1] && !r.late[1][1] && !r.late[2][1] && r.late[4][1] === 1, 'ふり向いてから 0.2秒までは見のがす・0.5秒は見つかる [秒, 見つかった]', r.late);
    ok(r.walk && r.jump && r.attack && r.dodge && !r.guard && !r.still && !r.shade, '見られている時：歩く・ジャンプ・攻撃・回避は見つかる／ガード・じっとする・かげは平気', [r.walk, r.jump, r.attack, r.dodge, r.guard, r.still, r.shade, r.why]); ok(r.back[0] < 3.4 && !r.back[3] && Math.hypot(r.back[2][0] - 16, r.back[2][2] - 8.9) < .5, '手が この階の始めへもどす [秒, 高さ, 場所]', r.back);
    ok(r.hurt[0].slice(0, 3).join() === 'back,85,true' && r.hurt[1].slice(0, 3).join() === 'back,70,true', '見つかるたびに 15 ダメージで始めへ [手, 体力, 続く]', r.hurt); ok(r.weak[0] === 'out' && r.weak[1] === 14 && !r.weak[2] && r.weak[3][2] > 12, '体力が少ない時に見つかると、ドアの外へ つまみ出される', r.weak);
    ok(r.wind[1] > 1 && r.wind[2] === 'ぜんまい' && r.wind[3], 'ぜんまい（残り時間）が画面の上に出る', r.wind); ok(r.over[0] === 'over' && r.over[1] === 100 && r.over[2][2] > 12 && /1かいから/.test(r.over[3]) && !r.over[4] && !r.over[5], 'ぜんまいが切れると つまみ出される', r.over);
    const q = await ev(() => {
      const G = PenGame, P = __in(), M = __m, R = {};
      // どの道具も、床のタイル（人が通れる所）からとどく。かげの割合
      R.floors = M.storeys.slice(0, 3).map(S => { const c = S.tiles.cells; return [S.F.name, c.length, +(c.filter(t => t.safe).length / c.length).toFixed(2)]; });
      R.hang = [__uv(P.pos)[1]]; const S = M.storeys[0]; { const g = S.goods[0]; __until(() => M.phase === 'play', 400); __put(g.u, g.v, .05); __until(() => g.st === 1, 60); const a = g.st; __until(() => M.phase === 'look', 900); __put(8.6, 3, .05); __until(() => M.trip, 90, () => ({ move: { x: 1, z: 0 } })); __until(() => !M.trip && g.st === 0, 300); R.drop = [a, g.st, +Math.hypot(g.q.position.x - g.u, g.q.position.z - g.v).toFixed(2), g.q.children[1].visible]; } __give(0); R.worn = Object.values(S.doll.worn).every(m => m.visible); R.glad = M.phase; const t0 = G.clock; __until(() => M.cur === 1 && !M.trip && P.ground, 900); R.up = [+(G.clock - t0).toFixed(1), __uv(P.pos), M.mice.length];
      // ネズミ：見られている間も走る・音楽の間に当たると小さいダメージ・見られている時に当たると見つかる・とびこせる
      const e = M.mice[0], on = d => { const q = e.L.at(e.s + d * e.dir); return [q.u, q.v, 4.05]; }; __put(3, -8.6, 4.05); __until(() => M.phase === 'look' && M.since > .1, 900); const p0 = [e.u, e.v]; __until(() => M.phase !== 'look', 300); R.run = +Math.hypot(e.u - p0[0], e.v - p0[1]).toFixed(1);
      P.hp = 100; __until(() => M.phase === 'play', 300); __put(...on(1.4)); __until(() => P.hp < 100, 60); R.bump = [P.hp, M.stats.bump, !!M.trip]; __put(3, -8.6, 4.05); P.hp = 100; __until(() => M.phase !== 'look', 400); __until(() => M.phase === 'look' && M.since > .5 && M.sees(M.storeys[1], ...(q => [q[0], 0, q[1]])(on(1.2))), 3000); const s0 = M.stats.seen; __put(...on(1.2)); __until(() => M.trip, 60); R.nab = [M.stats.seen - s0, M.trip && M.trip.kind]; __until(() => !M.trip && P.ground, 400);
      P.hp = 100; __until(() => M.phase === 'play' && M.since < .1, 900); __put(...on(3)); const b0 = M.stats.bump, back = () => { const a = on(-1), L = Math.hypot(e.u - a[0], e.v - a[1]) || 1; return { x: (a[0] - e.u) / L, z: (a[1] - e.v) / L }; }; P.yaw = Math.atan2(back().x, back().z); __tick({ jump: true, move: back() }, 1); __until(() => P.ground, 90, () => ({ move: back() })); R.hop = [M.stats.bump - b0, P.hp]; __put(3, -8.6, 4.05);
      __floor(2); R.top = [__uv(P.pos), M.mice.length]; P.hp = 100; __put(9.3, 3.8, 8.4); const f = M.stats.fall; __until(() => M.stats.fall > f, 200); __until(() => P.ground, 90); R.fall = __uv(P.pos); R.fhp = P.hp;
      __put(9.5, 13.5, 8.4); __until(() => M.stats.fall > f + 1, 200); __until(() => P.ground, 90); R.off = __uv(P.pos);
      __floor(3); R.done = [M.phase, __uv(P.pos), G.solo.top]; P.pos.set(0, 0, 0); __tick({}, 5); R.gone = [M.live, M.mice.length, M.hand.visible]; const n = G.enemy.list.length; __in(); __tick({}, 5); R.again = [M.live, M.cur, M.storeys[0].goods.every(g => !g.st && g.q.visible), Object.values(M.storeys[0].doll.worn).some(m => m.visible)]; P.pos.set(0, 0, 0); __tick({}, 5); R.left = [M.live, G.enemy.list.length === n];
      return R;
    });
    ok(q.drop.join() === '1,0,0,true', '持っている時に見つかると、道具は元の場所へもどる', q.drop); ok(q.worn && q.glad === 'glad', '道具を全部わたすと 人形が着けて よろこぶ', [q.worn, q.glad]); ok(q.up[0] < 6 && Math.abs(q.up[1][1] - 4) < .1 && q.up[2] === 2, '手が2階を積んで運ぶ [秒, 場所, ネズミ]', q.up); ok(q.run > 1.5 && q.bump[0] === 94 && !q.bump[2] && q.nab.join() === '1,back' && !q.hop[0], 'ネズミ：見られている間も走る・当たると 6 ダメージ・見られている時に当たると見つかる・とびこせる', [q.run, q.bump, q.nab, q.hop]);
    ok(Math.abs(q.top[0][1] - 8) < .1 && Math.abs(q.fall[1] - 8) < .1 && Math.abs(q.off[1] - 8) < .1, '3階：穴に落ちても・外へ落ちても 3階の始めへ', [q.top, q.fall, q.off]); ok(q.fhp === 85, '穴に落ちると 15 ダメージ', q.fhp); ok(q.done[0] === 'done' && Math.abs(q.done[1][1] - 12) < .1, '屋上でおわり', q.done); ok(!q.gone[0] && !q.gone[1] && !q.gone[2] && q.again[0] && q.again[1] === 0 && q.again[2] && !q.again[3] && !q.left[0] && q.left[1], 'はなれると片づく・もう一度乗ると始めから', [q.gone, q.again, q.left]); console.log('  かげの割合', JSON.stringify(q.floors));
  }

  // 本物の流れ（止めない）で、画面の上の文字と BGM。step だけでは画面の文字は変わらない
  if (run('num')) {
    await ev(() => { PenGame.player.pos.set(0, 0, 0); __tick({}, 5); window.__bgm = ['（呼ばれていない）']; const b = window.Snd && Snd.bgm; if (b) Snd.bgm = n => { __bgm.push(n); return b(n); }; __in(); __dbg.freeze(false); }); const seen = new Set(), t = Date.now();
    while (Date.now() - t < 9000 && ![/リビング/, /とまれ/, /うごくな/].every(r => [...seen].some(s => r.test(s)))) { seen.add(await ev(() => document.body.innerText.split('\n').filter(s => /リビング|とまれ|うごくな/.test(s)).join('|'))); await page.waitForTimeout(80); }
    const quiet = await ev(() => { const a = __bgm.slice(-1)[0]; __dbg.freeze(true); return a; }), back = await (async () => { await ev(() => { __bgm.push('（呼ばれていない）'); PenGame.player.pos.set(0, 0, 0); __tick({}, 5); __dbg.freeze(false); }); await page.waitForTimeout(500); return ev(() => { __dbg.freeze(true); return __bgm.slice(-1)[0]; }); })();
    await ev(() => { window.__wound = false; }); ok([/リビング/, /とまれ/, /うごくな/].every(r => [...seen].some(s => r.test(s))), '画面の上に「とまれ！」「うごくな！」が出る', [...seen].filter(Boolean)); const red = await ev(() => { __in(); __m.wind = 8; __dbg.freeze(false); return new Promise(f => setTimeout(() => { __dbg.freeze(true); f([document.querySelector('#boss').classList.contains('warn'), document.querySelector('#boss small').textContent]); }, 400)); }); ok(red[0] && /^あと \dびょう$/.test(red[1]), 'ぜんまいは残り10秒で赤くなる', red);
    ok(quiet === null && back === 'battle', '遊んでいる間は BGM を止めて、はなれるともどす', [quiet, back]);
  }

  // good が1回まで見つかるのはよい：音楽が止まる寸前に跳んだ時と、ネズミの通り道で止まった時（見られている間も走る仕様）。12回に2回ほどある
  if (run('bot')) for (const mode of ['good', 'one', 'late', 'slip', 'dash']) {
    const r = await ev(mode => { const G = PenGame, P = __in(), M = __m, brain = __dollBrain(M, mode === 'one'); let last = P.pos.clone(), stuck = 0; const bad = []; let n = 0; for (; n < 200 * 60 && !M.stats.done && M.live; n++) { const b = brain(mode === 'one' ? 'good' : mode); __tick({ move: { x: b.x, z: b.z }, jump: !!b.jump }); if (n % 120 === 0) { if (last.distanceTo(P.pos) < .3 && Math.hypot(b.x, b.z) > .5) { if (++stuck > 3) { bad.push(__uv(P.pos)); break; } } else stuck = 0; last.copy(P.pos); } } return { sec: +(n / 60).toFixed(1), ...M.stats, bad, hp: P.hp }; }, mode);
    ok((mode === 'dash' ? !r.done : /good|one/.test(mode) ? r.done : true) && !r.bad.length && (mode !== 'good' || r.seen <= 1), `ロボット ${mode}${mode === 'dash' ? '（止まらないと進めない）' : ''}`, { sec: r.sec, seen: r.seen, drop: r.drop, fall: r.fall, bump: r.bump, laps: r.laps, rest: r.rest, hp: r.hp, bad: r.bad, done: !!r.done });
  }

  if (run('cam')) {
    const r = await ev(() => {
      const G = PenGame, P = __in(), M = __m, C = G.camera, was = C.position.clone(), info = G.renderer.info, by = [0, 1, 2, 3].map(() => ({ n: 0, near: 0, jump: 0, max: 0, calls: 0, tri: 0 })); let yaw = P.yaw, skip = 30; __dbg.setCamYaw(yaw); __dbg.camTick(60); was.copy(C.position);
      for (let n = 0; n < 120 * 60 && !M.stats.done; n++) { const b = __brain('good'); __tick({ move: { x: b.x, z: b.z }, jump: !!b.jump }); P.hp = 100; __dbg.camTick(1); const s = by[M.cur], d = Math.hypot(C.position.x - P.pos.x, C.position.z - P.pos.z), mv = C.position.distanceTo(was); was.copy(C.position); s.n++; if (d < 2.4 && !M.trip) s.near++; if (skip-- < 0 && mv > .8) s.jump++; s.max = Math.max(s.max, mv); if (n % 40 === 0) { info.autoReset = false; info.reset(); G.renderer.render(G.scene, C); info.autoReset = true; s.calls = Math.max(s.calls, info.render.calls); s.tri = Math.max(s.tri, info.render.triangles); } }
      return [by, !!M.stats.done];
    });
    ok(r[1], 'カメラをつけて登る'); r[0].slice(0, 3).forEach((s, i) => ok(s.near / s.n < .02 && !s.jump && s.calls < 450 && s.tri < 150000, `${i + 1}階：近すぎ ${Math.round(s.near / s.n * 100)}%・急な動き ${s.jump}回（最大 ${s.max.toFixed(2)}m）・描く回数 ${s.calls}・三角形 ${s.tri}`));
  }
  // 動画：わざと1回見つかってから、ふつうに進む（1階ぜんぶと、2階の始め）
  if (run('vid') && only) {
    await ev(() => { __in(); __dbg.setCamYaw(PenGame.player.yaw); __dbg.camTick(60); PenGame.renderer.render(PenGame.scene, PenGame.camera); }); await page.waitForTimeout(300); const t0 = (Date.now() - born) / 1000;
    const clock = await ev(() => new Promise(done => { const G = PenGame, P = G.player, M = __m, D = __dbg, c0 = G.clock, brain = __dollBrain(M); let last = performance.now(), acc = 0, f1 = 0; const top = document.querySelector('#top'), ts = document.querySelector('#toast'); let msg = '', at = 0;
      const step = now => {   // 画面の文字（上の帯・2.2秒で消えるお知らせ）は、止めたままだと本体が変えないので、ここで同じように変える
         acc += Math.min(.1, (now - last) / 1000); last = now; while (acc > 1 / 60) { acc -= 1 / 60; const b = brain(M.stats.seen ? 'good' : 'dash'); __tick({ move: { x: b.x, z: b.z }, jump: !!b.jump }); D.cineTick(1 / 60); D.camTick(1); D.updateLabels(1 / 60); if (M.cur === 1 && !f1) f1 = G.clock; } D.updateHud(); top.textContent = G.solo.top; if (ts.textContent !== msg) { msg = ts.textContent; at = G.clock; } ts.style.opacity = G.clock - at < 2.2 ? 1 : 0; G.renderer.render(G.scene, G.camera); (f1 && G.clock - f1 > 7) || G.clock - c0 > 45 ? done(G.clock - c0) : requestAnimationFrame(step); }; requestAnimationFrame(step); }));
    const t1 = (Date.now() - born) / 1000; await c.close(); const file = fs.readdirSync(out + '-vid').map(n => out + '-vid/' + n).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; console.log('  ゲームの秒', clock.toFixed(1), '本当の秒', (t1 - t0).toFixed(1));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t0 + .1), '-i', file, '-t', String(t1 - t0), '-vf', `setpts=PTS*${(clock / (t1 - t0)).toFixed(3)}`, '-r', '30', '-pix_fmt', 'yuv420p', '-crf', '24', out + '.mp4']);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out + '.mp4', '-vf', 'fps=0.5,scale=420:-1,tile=4x6', '-frames:v', '1', out + '-frames.png']);
  }
  console.log(errs.length ? errs.slice(0, 5).join('\n') : 'NO ERRORS', ng || errs.length ? 'NG ' + (ng + errs.length) : '全部合格'); if (ng || errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
