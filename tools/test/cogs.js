// ビー玉の塔・区間3「はぐるま」の見本（js/solo.js の buildCogs・js/trial.js の台「はぐるま」）。
// argv：num（数字で確かめる：玉がとどく・歯車で上がる・おさらと橋・あふれた玉・階段との競走・近道できない・はさまれない・片づく）・bot（ロボットが登る。はまらないことを見るだけで、難しさの証拠ではない）・cam（カメラ）・shot（見た目。描く回数も）・vid（試合の画面の動画）。何も書かないと num＋bot＋cam（約15秒）
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process'), out = __dirname + '/out/cogs';
const only = process.argv.slice(2).find(a => /^(num|bot|cam|shot|vid)$/.test(a)), run = k => only ? only === k : /num|bot|cam/.test(k);
let ng = 0; const ok = (p, l, v = '') => { console.log(p ? 'OK' : 'NG', l, v === '' ? '' : JSON.stringify(v).slice(0, 1500)); if (!p) ng++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), W = 844, H = 390;
  const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: only === 'shot' ? 2 : 1, hasTouch: true, ...(only === 'vid' ? { recordVideo: { dir: out + '-vid', size: { width: W, height: H } } } : {}) }), born = Date.now(), page = await c.newPage(), errs = [], ev = (f, a) => page.evaluate(f, a);
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (/\[solo\.js\]|\[1人用\]/.test(m.text()) || (m.type() === 'error' && !/Failed to load|fonts/.test(m.text()))) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' })); await require('./font.js')(page);
  await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 180000 });
  await ev(() => { const G = PenGame, start = G.solo.start; G.solo.start = run => { window.__run = run; return start(run); }; const m = PenGuard.cogs; PenGuard.cogs = (...a) => window.__m = m(...a); });
  await page.click('#t-tap'); await page.waitForTimeout(300); await page.click('#h-solo'); await page.waitForTimeout(200); await page.click('[data-st=trial]'); await page.click('#trial-go');
  await page.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo', null, { timeout: 60000 });
  await ev(() => {
    const D = __dbg, G = PenGame; D.freeze(true);
    window.__tick = (inp, n = 1) => { for (let i = 0; i < n; i++) { D.step(1, inp || {}); __run.update(1 / 60, G); D.fx(1 / 60); } };
    window.__in = () => { const P = G.player; P.pos.set(0, 0, 0); P.vy = 0; __tick({}, 2); P.pos.set(9.6, 0, 2.4); __tick({}, 2); return P; };
    window.__y0 = () => __m.entry.y;
    window.__put = (u, v, y) => { const P = G.player; P.pos.set(__m.map.X(u), __y0() + y, __m.map.Z(v)); P.vy = 0; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); P.cv.set(0, 0, 0); };
    window.__uv = p => [+(p.x - __m.map.X(0)).toFixed(2), +(p.y - __y0()).toFixed(2), +(p.z - __m.map.Z(0)).toFixed(2)];
    window.__until = (f, n = 900, inp) => { let i = 0; for (; i < n && !f(); i++) __tick(inp && inp()); return i; };
    window.__alone = () => { for (const e of [...__m.squad]) e.remove(); };
    // 段 i の玉のうしろ（北 1.4m）に立って、南へたたく。玉が走り出すまでのコマ
    window.__hit = i => { const [u, v] = [[2.2, -9.6], [7, -1.5], [1.9, 5.3]][i], y = [0, 2.7, 5.4][i], P = G.player, b = __m.balls[i]; __until(() => b.state === 'tee', 600); __put(u, v - 1.4, y); P.yaw = 0; P.state = 'idle'; __tick({ attack: true }); return __until(() => b.state !== 'tee', 90); };
    window.__lever = () => { const P = G.player, d = __m.dir; __put(3.3, -2.9, 2.7); P.yaw = 0; P.state = 'idle'; __tick({ attack: true }); __until(() => __m.dir !== d, 90); __until(() => P.state === 'idle', 90); return __m.dir; };
  });

  // ロボットの考え方（bot・cam・vid で使う）。good：まっすぐ・slow：1つするごとに 1.5秒 ぼんやりする。返す物 { x, z, jump, attack }（世界の向き）
  await ev(() => {
    const G = PenGame, M = __m, S = { t: 0, atk: 0, step: '', idle: 0 };
    window.__brain = mode => {
      const P = G.player, u = P.pos.x - M.map.X(0), v = P.pos.z - M.map.Z(0), y = P.pos.y - __y0(), o = { x: 0, z: 0, jump: false, attack: false }, now = G.clock;
      const go = (a, b, near = .25) => { const dx = a - u, dz = b - v, L = Math.hypot(dx, dz); if (L > near) { o.x = dx / L; o.z = dz / L; } return L; };
      const phase = s => { if (S.step !== s) { S.step = s; S.idle = now + (mode === 'slow' ? 1.5 : 0); } return now < S.idle; };
      const strike = (a, b) => { const L = go(a, b - 1.3, .3); if (L < .45) { const d = Math.abs(P.yaw % (2 * Math.PI)); if (d > .3 && d < 6) { o.x = 0; o.z = .2; } else { o.x = o.z = 0; if (now > S.atk && P.state === 'idle') { S.atk = now + .6; o.attack = true; } } } };
      if (y > 7.9 && v > 8.4) { go(5.4, 10.7); return o; }
      if (v < -4 || y < 2.3) {                                   // 1段目
        if (y > 2.6 && u > 8.2) { if (phase('balcony')) return o; go(9.4, -3); return o; }
        const t = M.trays.find(t => t.mv.has(P));
        if (t) { if (t.y > 2.45) go(9.6, -5.2); else go(t.u, -5.25, .3); return o; }
        if (M.wheel.on || /run|fall/.test(M.balls[0].state)) { if (phase('ride')) return o; if (v > -7.4 && (u < 5.2 || u > 6.8)) go(6, -7.8); else if (v < -7.3 && Math.abs(u - 6) > .4) go(6, -7.9); else { const t = M.trays.find(t => Math.abs(t.u - 6) < .75 && t.y < 1); if (t && t.y < .75) go(6, -5.2, .1); else go(6, -6.9, .2); } return o; }
        if (phase('tee1')) return o; strike(2.2, -9.6); return o;
      }
      if (y < 5.3 && v < 3.2) {                                  // 2段目
        if (M.bridge.state === 'down') { if (phase('bridge')) return o; if (y > 2.8 || (Math.abs(u - 1.7) < .5 && v < -2)) go(1.7, 4.4); else if (v > -2.8 && u < 3.2) go(1.7, -3.1); else go(1.7, -3.2); return o; }
        const E = M.cups[0].full, w = M.cups[1].full;
        if (E && !w && M.dir === 0) { if (phase('lever')) return o; strike(3.3, -1.4); return o; }
        if (M.balls[1].state === 'tee') { if (phase('tee2')) return o; strike(7, -1.5); } return o;
      }
      const b = M.balls[2], on = M.steps[0].k > .6 && b.state === 'run', L = M.steps.findIndex(s => Math.abs(u - s.u) < .95 && Math.abs(v - 7.4) < 1);   // 3段目
      if (L >= 0 && y > 5.7) { if (L === 2) { go(9.8, 10); return o; } const n = M.steps[L + 1]; go(n.u, 7.4); if (P.ground && u > M.steps[L].u + .45) o.jump = true; return o; }
      if (!P.ground) { const n = M.steps.find(s => s.u > u + .1); if (n) go(n.u, 7.4); return o; }
      if (on || b.state === 'run') { if (phase('race')) return o; if (v < 6.8 && u < 3.4) go(3.4, 7.3); else { go(4.6, 7.4); if (u > 3.05 && on) o.jump = true; } return o; }
      if (phase('tee3')) return o; if (u > 3 && v > 6) go(3.4, 5); else strike(1.9, 5.3); return o;
    };
  });

  if (run('shot') && only) {
    const wide = async (name, w, h, from, to, fov) => { const r = await ev(({ w, h, from, to, fov }) => { const { renderer, scene, THREE: T } = PenGame, X = __m.map.X, Z = __m.map.Z, fog = scene.fog, s = renderer.getSize(new T.Vector2()), pr = renderer.getPixelRatio(), cam = new T.PerspectiveCamera(fov, w / h, .1, 260); cam.position.set(X(from[0]), from[1], Z(from[2])); cam.lookAt(X(to[0]), to[1], Z(to[2]));
      scene.fog = null; renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, cam); renderer.info.autoReset = true; const u = renderer.domElement.toDataURL(), info = [renderer.info.render.calls, renderer.info.render.triangles]; renderer.setPixelRatio(pr); renderer.setSize(s.x, s.y, false); scene.fog = fog; return [u, info]; }, { w, h, from, to, fov }); fs.writeFileSync(`${out}-${name}.png`, Buffer.from(r[0].split(',')[1], 'base64')); console.log('  ', name, '描く回数・三角形', ...r[1]); };
    const snap = async n => { const r = await ev(() => { __dbg.camTick(90); const { renderer, scene, camera } = PenGame; renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, camera); renderer.info.autoReset = true; return renderer.info.render.calls; }); await page.waitForTimeout(150); await page.screenshot({ path: `${out}-${n}.png` }); console.log('  ', n, '描く回数', r); };
    const cam = y => ev(y => { PenGame.player.yaw = y; __dbg.setCamYaw(y); }, y);
    await ev(() => { __in(); __tick({}, 60); }); await wide('far', 1500, 850, [22, 13, -22], [5.6, 4.2, 1], 44);
    await cam(0); await snap('p0');
    await ev(() => { __hit(0); __until(() => __m.balls[0].s > 4.5); __put(4.2, -9.6, 0); __tick({}, 1); }); await cam(0); await snap('p1');
    await ev(() => { __until(() => __m.wheel.on); __until(() => { const t = __m.trays.find(t => t.a === 30); __put(t.u, -5.25, t.y); return t.y > 1.9; }, 400); __tick({}, 2); }); await cam(0); await snap('p2');
    await ev(() => { __alone(); __put(9.2, -3.4, 2.7); __tick({}, 4); }); await cam(0); await snap('p3');
    await ev(() => { __hit(1); __until(() => __m.cups[0].full); __lever(); __until(() => __m.balls[1].state === 'tee'); __put(5.4, -3, 2.7); __tick({}, 30); }); await cam(0); await snap('p4');
    await ev(() => { __hit(1); __until(() => __m.bridge.state === 'down'); __put(1.7, -3.3, 2.7); __tick({}, 40); }); await cam(0); await snap('p5');
    await ev(() => { __hit(2); __until(() => __m.steps[2].k >= 1); __put(4.6, 7.4, 6.32); __tick({}, 2); }); await cam(0); await snap('p6');
    await wide('top', 1500, 850, [-3, 16, -9], [6, 5.5, 5], 50);
  }

  if (run('num')) {
    const r = await ev(() => {
      const G = PenGame, P = __in(), R = {}, M = __m; R.live = M.live; R.warp = __uv(P.pos); const fresh = () => { M.clear(); __put(1.6, -11.2, 0); P.hp = 100; P.state = 'idle'; M.start(); __alone(); __tick({}, 40); };
      const wait = (f, n, inp) => { let i = 0; for (; i < n && !f(); i++) { __tick(inp && inp()); P.hp = 100; } return i; }, sec = n => +(n / 60).toFixed(1);
      // 1段目：たたく → パイプ → 台に落ちる → 歯車が1/3回る → 玉が台へ帰る
      fresh(); const b = M.balls[0]; R.hit = __hit(0); __put(9, -10, 0); let top = 0; R.fly = sec(wait(() => { top = Math.max(top, b.mesh.position.y); return M.wheel.on; }, 600)); R.top = +top.toFixed(1); R.wheel = sec(wait(() => !M.wheel.on, 900)); R.home = [sec(wait(() => b.state === 'tee', 600)), ...['x', 'y', 'z'].map(k => +b.mesh.position[k].toFixed(2))]; R.angle = +M.wheel.a.toFixed(1);
      // 下の台に乗っていると、東の台（2.75m）を通る。そのまま乗っていても落ちない
      fresh(); __hit(0); const t = M.trays.find(t => t.a === 30); __put(t.u, -5.25, t.y + .02); __tick({}, 5); let slip = 0, off = 0, high = 0; wait(() => { if (M.wheel.on || M.balls[0].state !== 'home') { slip = Math.max(slip, Math.abs(P.pos.x - M.map.X(t.u))); if (!t.mv.has(P) && M.wheel.on) off++; high = Math.max(high, __uv(P.pos)[1]); } return b.state === 'home'; }, 900); R.ride = [+slip.toFixed(2), off, high];
      // よこの台から、東の台へ歩いて下りられる時間（秒）
      let ok = 0; fresh(); __hit(0); wait(() => M.wheel.on, 600); wait(() => { if (Math.abs(t.y - 2.7) < .4 && t.u + .85 > 7.8) ok++; return !M.wheel.on; }, 900); R.window = sec(ok);
      // 歯車のすきま（台と壁の間）のどこに立っていても、はさまれない・めりこまない
      const stuck = []; for (let u = 1.8; u <= 8.1; u += .7) for (const v of [-5.9, -5.2, -4.5]) { fresh(); __hit(0); wait(() => b.state === 'fall', 600); __put(u, v, .02); let bad = 0, k = 0; wait(() => { const q = __uv(P.pos), t = G.col.insideSolid ? G.col.insideSolid(P.pos.x, P.pos.y + .6, P.pos.z) : (q[1] < 2.3 && q[0] > 8.4 && q[0] < 10.5 && q[2] > -6.1 && q[2] < -4) || (q[2] > -3.9 && q[1] < 2.5); if (t) bad++; return b.state === 'home'; }, 700); if (bad > 6) stuck.push([+u.toFixed(1), v, bad, __uv(P.pos)]); } R.stuck = stuck;
      // 2段目：東のおさら → やじるし → 西のおさら → 橋
      const b2 = M.balls[1]; fresh(); __hit(1); R.east = [sec(wait(() => M.cups[0].full, 600)), M.bridge.state]; __put(7, -3, 2.7); wait(() => b2.state === 'tee', 600); R.half = +M.bridge.a.toFixed(2); R.lever = __lever(); __hit(1); wait(() => M.cups[1].full, 600); __put(5, -3, 2.7); R.fall = sec(wait(() => M.bridge.state === 'down', 600)); wait(() => 0, 120); R.none = b2.state;
      __put(1.7, -3.4, 2.7); R.walk = [sec(wait(() => __uv(P.pos)[1] > 5.35 && __uv(P.pos)[2] > 3.4, 400, () => ({ move: { x: 0, z: 1 } }))), __uv(P.pos)];
      // 橋の下にいたら、橋の上へ
      fresh(); M.cups.forEach(c => c.full = true); M.bridge.wait = 0; wait(() => M.bridge.state === 'fall', 300); __put(1.7, .5, 2.7); wait(() => M.bridge.state === 'down', 300); wait(() => P.ground, 200); R.under = __uv(P.pos);
      // やじるしを変えないと、2つ目はあふれて、兵をはねて、また玉が出る
      fresh(); __hit(1); wait(() => M.cups[0].full, 600); wait(() => b2.state === 'tee', 600); __hit(1); __put(2, -3.4, 2.7); let rolled = 0; wait(() => { if (b2.state === 'roll') rolled++; return M.stats.spill && b2.state === 'tee'; }, 900); R.spill = [M.stats.spill, sec(rolled), b2.state, M.cups.map(c => c.full)];
      M.clear(); __put(1.6, -11.2, 0); M.start(); __tick({}, 2); const e1 = M.squad[1]; for (const e of [...M.squad]) if (e !== e1) e.remove(); e1.pos.set(M.map.X(11), __y0(), M.map.Z(-11)); e1.update = null; M.cups[0].full = true; __hit(1); __put(1, 1, 2.7); e1.pos.set(M.map.X(9.5), __y0() + 2.7, M.map.Z(-1.5)); wait(() => b2.state === 'off', 900); R.bowl = M.stats.bowl;
      // 3段目：階段が出ている秒・歩いて間に合う・待つと引っこむ・玉はまた出る
      fresh(); __hit(2); __put(1, 4, 5.4); wait(() => M.steps[0].k >= 1, 300); R.steps = [sec(wait(() => M.steps[2].k < .98 && M.balls[2].state !== 'run', 900)), M.steps.map(s => s.h)]; wait(() => M.balls[2].state === 'tee', 600); R.again = [M.balls[2].state, M.steps.map(s => +s.k.toFixed(2))];
      // 台に乗ったまま引っこむと、床へもどる
      __hit(2); wait(() => M.steps[1].k >= 1, 300); __put(7.2, 7.4, 7.2); wait(() => M.steps[1].k <= 0 && M.balls[2].state !== 'run', 900); wait(() => 0, 20); R.down = __uv(P.pos);
      // 近道：しかけを使わずに上がれないか（止まった歯車・おさら・台のない所から跳ぶ）
      const jumpTo = (u0, v0, y0, dx, dz) => { __put(u0, v0, y0 + .02); __tick({}, 6); __tick({ move: { x: dx, z: dz }, jump: true }); let m = 0; wait(() => { m = Math.max(m, P.ground ? __uv(P.pos)[1] : 0); return P.ground && 1; }, 120, () => ({ move: { x: dx, z: dz } })); wait(() => 0, 20, () => ({ move: { x: dx, z: dz } })); return +Math.max(m, __uv(P.pos)[1]).toFixed(2); };
      fresh(); R.cheat = { '1 下の台から東へ': jumpTo(6.4, -5.25, .6, 1, 0), '1 床から壁へ': jumpTo(11.2, -5, 0, 0, 1), '2 おさらの下から': jumpTo(9.5, 1, 2.7, 0, 1), '3 1つ目の台から上へ': 0, '3 2つ目の台から上へ': 0 };
      __hit(2); wait(() => M.steps[1].k >= 1, 300); R.cheat['3 1つ目の台から上へ'] = jumpTo(4.6, 7.4, 6.33, 0, 1); __until(() => M.balls[2].state === 'tee', 900); __hit(2); wait(() => M.steps[1].k >= 1, 300); R.cheat['3 2つ目の台から上へ'] = jumpTo(7.2, 7.4, 7.18, 0, 1);
      // 最後の台から上へ → おわり。はなれると片づく
      __until(() => M.balls[2].state === 'tee', 900); __hit(2); wait(() => M.steps[2].k >= 1, 300); __put(9.8, 7.4, 8.05); wait(() => M.stats.done, 200, () => ({ move: { x: 0, z: 1 } })); R.done = [!!M.stats.done, G.solo.top]; P.pos.set(0, 0, 0); __tick({}, 5); R.left = [M.live, G.enemy.list.filter(e => e.alive).length, M.group.visible]; return R;
    });
    for (const k in r) console.log('  ', k, JSON.stringify(r[k]));
    ok(r.live && Math.abs(r.warp[0] - 4.4) < .2, '台に乗ると始まる'); ok(r.hit < 60 && r.fly < 4, '玉をたたくと、パイプを通って台に落ちる', [r.fly, r.top]); ok(Math.abs(r.wheel - 6.4) < .2 && r.angle === 120, '歯車が 1/3 回る'); ok(r.home[0] < 4 && Math.abs(r.home[1] - 2.2) < .05 && Math.abs(r.home[3] + 9.6) < .05, '玉が台へ帰る', r.home);
    ok(r.ride[0] < .15 && r.ride[1] < 3 && r.ride[2] > 4, '台に乗って上がれる（ずれ・はなれたコマ・高さ）', r.ride); ok(r.window >= .8, '東の台へ下りられる秒', r.window); ok(!r.stuck.length, '歯車のすきまで はさまれない', r.stuck);
    ok(r.east[0] < 4 && r.east[1] !== 'fall' && r.half > .5, '1つ目で橋が半分'); ok(r.lever === 1 && r.fall < 4 && r.none === 'off', '2つ目で橋がおりる・玉はもう出ない', [r.lever, r.fall, r.none]); ok(r.walk[1][1] > 5.35, '橋を歩いて上がれる', r.walk); ok(r.under[1] > 3, '橋の下にいたら 橋の上へ', r.under);
    ok(r.spill[0] === 1 && r.spill[2] === 'tee', 'いっぱいのおさらでは あふれて、また玉が出る', r.spill); ok(r.bowl >= 1, 'あふれた玉が兵をはねる', r.bowl);
    ok(r.steps[0] > 3.2, '階段が出ている秒', r.steps); ok(r.again[0] === 'tee' && r.again[1].every(k => k === 0), '引っこんで、また玉が出る'); ok(Math.abs(r.down[1] - 5.43) < .06, '乗ったまま引っこむと床へ', r.down);
    ok(r.cheat['1 下の台から東へ'] < 2.6 && r.cheat['1 床から壁へ'] < 2.6 && r.cheat['2 おさらの下から'] < 5.3 && r.cheat['3 1つ目の台から上へ'] < 7.9 && r.cheat['3 2つ目の台から上へ'] < 7.9, '近道できない', r.cheat); ok(r.done[0], 'おわり', r.done); ok(!r.left[0] && r.left[1] === 0, 'はなれると片づく', r.left);
  }

  if (run('bot')) {
    const r = await ev(() => {
      const G = PenGame, P = G.player, M = __m;
      const go = (mode, foes, max = 120) => {
        M.clear(); __put(1.6, -11.2, 0); __in(); if (!foes) __alone(); let t = 0, stuck = 0, last = P.pos.clone(), bad = [], marks = {}, hp = 0;
        for (; t < max * 60 && !M.stats.done; t++) { const b = __brain(mode); __tick({ move: { x: b.x, z: b.z }, jump: b.jump, attack: b.attack }); if (P.hp < 100) { hp += 100 - P.hp; P.hp = 100; } const q = __uv(P.pos); for (const [k, h] of [['1', 2.65], ['2', 5.35], ['3', 7.95]]) if (q[1] >= h && P.ground && !marks[k]) marks[k] = +(t / 60).toFixed(1); if (t % 60 === 0) { if (P.pos.distanceTo(last) < .3 && Math.hypot(b.x, b.z) > .5) stuck++; else stuck = 0; if (stuck > 5) { bad.push(q); stuck = 0; } last.copy(P.pos); } }
        const s = M.stats; return { mode, foes, done: !!s.done, time: +(s.done ? s.t : t / 60).toFixed(1), marks, hit: s.hit, race: s.race, spill: s.spill, hp: Math.round(hp), at: __uv(P.pos), bad };
      };
      return [go('good'), go('slow'), go('good', true), go('slow', true)];
    });
    r.forEach(v => console.log('  ', JSON.stringify(v)));
    ok(r.slice(0, 2).every(v => v.done), 'ロボットが登りきれる'); ok(r.every(v => !v.bad.length), 'はまる所がない');
  }

  // カメラ：南を向いたまま ロボットが登る間、近すぎ（2.2m 未満）と急な動き（1コマ 0.6m より大きい）がないか
  if (run('cam')) {
    const r = await ev(() => {
      const G = PenGame, P = __in(), M = __m, was = new G.THREE.Vector3(); __alone(); __dbg.setCamYaw(0); __dbg.camTick(60); was.copy(G.camera.position); let n = 0, near = 0, min = 99, jump = [];
      for (let t = 0; t < 7200 && !M.stats.done; t++) { const b = __brain('good'); __tick({ move: { x: b.x, z: b.z }, jump: b.jump, attack: b.attack }); P.hp = 100; __dbg.setCamYaw(0); __dbg.camTick(1); const d = G.camera.position.distanceTo(P.pos), mv = G.camera.position.distanceTo(was); if (mv > .6) jump.push([__uv(P.pos), +mv.toFixed(2)]); was.copy(G.camera.position); n++; min = Math.min(min, d); if (d < 2.2) near++; }
      return [n, +(near / n * 100).toFixed(1), jump.length, +min.toFixed(2), jump.slice(0, 4), !!M.stats.done];
    });
    ok(r[5] && r[1] <= 10 && r[2] === 0, 'カメラ [コマ, 近すぎ%, 急な動き, いちばん近い]', r);
  }

  if (run('vid') && only) {
    await ev(() => { __in(); __alone(); __dbg.setCamYaw(0); __dbg.freeze(false); });
    await ev(() => {
      const G = PenGame, P = G.player, held = new Set(), key = (c, on) => { if (held.has(c) === on) return; on ? held.add(c) : held.delete(c); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })); }; let last = 0;
      setInterval(() => {
        const now = __dbg.clock; if (now <= last) return; last = now; const b = __brain('good'), w = G.camera.getWorldDirection(new G.THREE.Vector3()), n = Math.hypot(w.x, w.z) || 1, f = (b.x * w.x + b.z * w.z) / n, r = (b.z * w.x - b.x * w.z) / n;
        key('KeyW', f > .15 && f > Math.abs(r) * .4); key('KeyS', f < -.38); key('KeyD', r > .38); key('KeyA', r < -.38); key('Space', b.jump); key('KeyJ', b.attack);
      }, 12);
    });
    const clk = () => ev(() => __dbg.clock), a = Date.now(), k0 = await clk(); await page.waitForFunction(() => __m.stats.done, null, { timeout: 90000, polling: 100 }).catch(() => console.log('とちゅうで止まった')); const k = await clk(); await page.waitForFunction(v => __dbg.clock > v, k + 1.5, { polling: 50 });
    const z = Date.now(), k1 = await clk(); console.log('  時計', (k1 - k0).toFixed(1), '本当の秒', ((z - a) / 1000).toFixed(1), JSON.stringify(await ev(() => [__m.stats, PenGame.solo.top])));
    const v = await page.video(); await c.close(); const f = await v.path(), sp = (k1 - k0) / ((z - a) / 1000);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String((a - born) / 1000), '-t', String((z - a) / 1000), '-i', f, '-vf', `setpts=PTS*${sp.toFixed(4)},fps=30`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-movflags', '+faststart', out + '.mp4']); fs.rmSync(out + '-vid', { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out + '.mp4', '-vf', 'fps=1.5,scale=320:-1,tile=6x8', '-frames:v', '1', out + '-frames.png']);
  }

  console.log(errs.join('\n') || 'NO ERRORS', ng ? `NG ${ng}件` : '全部合格'); if (ng || errs.length) process.exitCode = 1; await c.close().catch(() => 0); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
