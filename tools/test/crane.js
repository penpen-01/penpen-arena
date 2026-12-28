// ビー玉の塔・区間2「クレーンゲーム」の見本（js/solo.js の buildCrane・本体の「つるす」PenGame.carry・js/trial.js の台「クレーン」）。
// argv：num（数字で確かめる：つかまれる・はなれる・ゆれる・乗りつぐ・敵もつかまれる・落ちる・片づく）・bot（ロボットが登る。はまらないことを見るだけで、難しさの証拠ではない）・cam（カメラ）・shot（見た目。描く回数も）・vid（試合の画面の動画）。何も書かないと num＋bot＋cam（約20秒）
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process'), out = __dirname + '/out/crane';
const only = process.argv.slice(2).find(a => /^(num|bot|cam|shot|vid)$/.test(a)), run = k => only ? only === k : /num|bot|cam/.test(k);
let ng = 0; const ok = (p, l, v = '') => { console.log(p ? 'OK' : 'NG', l, v === '' ? '' : JSON.stringify(v).slice(0, 1500)); if (!p) ng++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), W = 844, H = 390;
  const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: only === 'shot' ? 2 : 1, hasTouch: true, ...(only === 'vid' ? { recordVideo: { dir: out + '-vid', size: { width: W, height: H } } } : {}) }), born = Date.now(), page = await c.newPage(), errs = [], ev = (f, a) => page.evaluate(f, a);
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (/\[solo\.js\]|\[1人用\]/.test(m.text()) || (m.type() === 'error' && !/Failed to load|fonts/.test(m.text()))) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' })); await require('./font.js')(page);
  await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 180000 });
  await ev(() => { const G = PenGame, start = G.solo.start; G.solo.start = run => { window.__run = run; return start(run); }; const m = PenGuard.crane; PenGuard.crane = (...a) => window.__m = m(...a); });
  await page.click('#t-tap'); await page.waitForTimeout(300); await page.click('#h-solo'); await page.waitForTimeout(200); await page.click('[data-st=trial]'); await page.click('#trial-go');
  await page.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo', null, { timeout: 60000 });
  await ev(() => {
    const D = __dbg, G = PenGame; D.freeze(true);
    window.__tick = (inp, n = 1) => { for (let i = 0; i < n; i++) { D.step(1, inp || {}); __run.update(1 / 60, G); D.fx(1 / 60); } };
    window.__in = () => { const P = G.player; P.pos.set(0, 0, 0); P.vy = 0; __tick({}, 2); P.pos.set(7, 0, 2.4); __tick({}, 2); return P; };
    window.__y0 = () => __m.entry.y;
    window.__put = (u, v, y) => { const P = G.player; P.pos.set(__m.map.X(u), __y0() + y, __m.map.Z(v)); P.vy = 0; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); P.cv.set(0, 0, 0); };
    window.__uv = p => [+(p.x - __m.map.X(0)).toFixed(2), +(p.y - __y0()).toFixed(2), +(p.z - __m.map.Z(0)).toFixed(2)];
    window.__until = (f, n = 900, inp) => { let i = 0; for (; i < n && !f(); i++) __tick(inp && inp()); return i; };
    window.__arm = id => __m.arms.find(a => a.id === id);
    window.__alone = () => { for (const e of [...__m.squad]) e.remove(); };
    // アーム id の影に立って、つかまれるまで
    window.__ride = (id, n = 900) => { const a = __arm(id), y = [0, 2.8, 5.6][a.on]; return __until(() => { if (!a.held) __put(a.u, a.v, y); G.player.hp = 100; return a.held === 'me'; }, n); };
  });

  // ロボットの考え方（bot・cam・vid で使う）。good：全部うまくやる・sloppy：ジャンプが早い／おそい・ゆれを気にしない・slow：影のそばで待つだけ。返す物 { x, z, jump }（世界の向き）
  await ev(() => {
    const G = PenGame, M = __m, A = __arm, S = { pick: 0, at: {}, held: null }; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    window.__brain = mode => {
      const P = G.player, u = P.pos.x - M.map.X(0), v = P.pos.z - M.map.Z(0), y = P.pos.y - __y0(), h = M.arms.find(a => a.held === 'me'), o = { x: 0, z: 0, jump: false }, wild = mode === 'sloppy';
      const go = (a, b, near = .3) => { const dx = a - u, dz = b - v, L = Math.hypot(dx, dz); if (L > near) { o.x = dx / L; o.z = dz / L; } return L; };
      if (h && S.held !== h.id) { S.held = h.id; S.err = wild ? (rnd() - .5) * 9 : 0; S.lean = wild ? rnd() * 2 - 1 : 0; S.t = G.clock; }
      if (!h && P.ground) S.held = null;
      if (h) {
        if (h.id === 'A') o.jump = h.v < -4.5 + S.err;
        if (h.id === 'B') { o.x = wild ? S.lean : h.v < 1.4 ? 1 : h.v < 5.8 ? -1 : 1; if (h.v > 11.5 + S.err) { o.x = 1; o.jump = h.du > .3 || wild || h.v > 16; } }
        if (h.id === 'C' && h.phase === 'end') { const d = A('D'); if (wild ? G.clock - S.t > 5 + S.err * .3 : Math.abs(d.u - h.u) < 1.2) { o.z = -1; o.jump = true; } }
        return o;
      }
      if (!P.ground) { if (S.held === 'B') o.x = 1; if (S.held === 'C') { o.z = -1; o.x = Math.sign(A('D').u - u) * .4; } return o; }
      if (y > 8) return o;
      const a = A(y < 1.5 ? 'A' : y < 4.5 ? 'B' : 'C');
      if (a.id === 'B' && v < -11.5 && u > 3.4 && u < 7.6) go(3, -11); else if (a.id === 'A' && u < 4 && v > 17) go(5.5, 17);
      else { const L = go(a.u, a.held || a.phase === 'back' ? a.spots[0] : a.v, .25); if (L < 1 && a.phase === 'seek') { const w = Math.max(.35, Math.min(1, L)); o.x *= w; o.z *= w; } }
      return o;
    };
  });

  if (run('shot') && only) {
    const wide = async (name, w, h, from, to, fov) => { const r = await ev(({ w, h, from, to, fov }) => { const { renderer, scene, THREE: T } = PenGame, X = __m.map.X, Z = __m.map.Z, fog = scene.fog, s = renderer.getSize(new T.Vector2()), pr = renderer.getPixelRatio(), cam = new T.PerspectiveCamera(fov, w / h, .1, 260); cam.position.set(X(from[0]), from[1], Z(from[2])); cam.lookAt(X(to[0]), to[1], Z(to[2]));
      scene.fog = null; renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, cam); renderer.info.autoReset = true; const u = renderer.domElement.toDataURL(), info = [renderer.info.render.calls, renderer.info.render.triangles]; renderer.setPixelRatio(pr); renderer.setSize(s.x, s.y, false); scene.fog = fog; return [u, info]; }, { w, h, from, to, fov }); fs.writeFileSync(`${out}-${name}.png`, Buffer.from(r[0].split(',')[1], 'base64')); console.log('  ', name, '描く回数・三角形', ...r[1]); };
    const snap = async n => { const r = await ev(() => { __dbg.camTick(90); const { renderer, scene, camera } = PenGame; renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, camera); renderer.info.autoReset = true; return renderer.info.render.calls; }); await page.waitForTimeout(150); await page.screenshot({ path: `${out}-${n}.png` }); console.log('  ', n, '描く回数', r); };
    const cam = y => ev(y => { PenGame.player.yaw = y; __dbg.setCamYaw(y); }, y);
    await ev(() => { __in(); __tick({}, 60); }); await wide('far', 1500, 850, [44, 15, 12], [7, 6, 0], 44);
    await cam(Math.PI); await snap('p0');
    await ev(() => { __ride('A'); __until(() => __arm('A').phase === 'go' && __arm('A').v < 2); }); await cam(Math.PI); await snap('p1');
    const hv = await ev(() => __arm('A').v); await wide('hang', 900, 900, [10.4, 5.6, hv - 3.2], [5.5, 5.4, hv], 42);
    await ev(() => { __until(() => __arm('A').v < -5); __tick({ jump: true }); __until(() => PenGame.player.ground); __ride('B'); __until(() => __arm('B').v > -5, 300, () => ({ move: { x: 1, z: 0 } })); }); await cam(0); await snap('p2');
    await ev(() => { __until(() => __arm('B').v > 9, 300, () => ({ move: { x: __arm('B').v < 1.5 ? 1 : -1, z: 0 } })); }); await cam(0); await snap('p3');
    await ev(() => { PenGame.carry.drop({}); __put(10.5, 17.5, 5.6); __ride('C'); __until(() => __arm('C').v < 4); }); await cam(Math.PI); await snap('p4');
    await ev(() => { PenGame.carry.drop({}); __put(8, -18, 8.4); __tick({}, 30); }); await cam(0); await snap('p5');
  }

  if (run('num')) {
    const r = await ev(() => {
      const G = PenGame, P = __in(), R = {}, M = __m; R.live = M.live; R.warp = __uv(P.pos); const fresh = () => { M.clear(); __put(7, 19, 0); P.hp = 100; P.state = 'idle'; M.start(); __alone(); __tick({}, 3); };
      const wait = (f, n, inp) => { let i = 0; for (; i < n && !f(); i++) { __tick(inp && inp()); P.hp = 100; } return i; }, ground = () => wait(() => P.ground, 240), land = () => { ground(); return __uv(P.pos); };
      // 影に立つと つかまれる（A・B・C）。つかまれるまでの秒・運ばれる高さ
      R.grab = ['A', 'B', 'C'].map(id => { fresh(); const a = __arm(id), n = __ride(id); wait(() => a.phase === 'go', 200); return [id, +(n / 60).toFixed(1), G.carry.active, +(a.y).toFixed(2), __uv(P.pos)[1]]; });
      // 影に立たなければ つかまれない・通りぬけただけでは つかまれない
      fresh(); for (let i = 0; i < 600; i++) { __put(9, 19, 0); __tick(); } R.none = G.carry.active;
      // A に最後まで乗る → 落とし口 → とりだし口
      fresh(); __ride('A'); wait(() => !G.carry.active, 900); wait(() => M.stats.hole > 0, 200); ground(); R.hole = [M.stats.hole, __uv(P.pos)];
      // A からジャンプ：はなれた v と、おりた所
      R.dropA = [1, 0, -2, -4, -6, -8, -10, -11.5].map(v => { fresh(); __ride('A'); wait(() => __arm('A').v < v, 600); __tick({ jump: true }); return [v, ...land()]; });
      // B：何もしないと ほしに2回当たって落ちる。スティックでよける。左右に固定した場合も
      const rideB = f => { fresh(); __put(2.5, -6, 2.8); __ride('B'); const a = __arm('B'); wait(() => !G.carry.active || a.phase === 'end', 900, () => ({ move: { x: f(a), z: 0 } })); return [M.stats.bump, +a.v.toFixed(1), G.carry.active]; };
      R.stars = { none: rideB(() => 0), east: rideB(() => 1), west: rideB(() => -1), dodge: rideB(a => a.v < 1.4 ? 1 : -1), late: rideB(a => a.v < -1.5 ? 0 : a.v < 2 ? 1 : -1) };
      // B から棚2へ：[はなれる v, 前のゆれ（こぐ）, 空中のスティック] → おりた高さ
      const leapB = (v, pump, steer) => { fresh(); __put(2.5, -6, 2.8); __ride('B'); const a = __arm('B'); wait(() => a.v > v, 900, () => ({ move: { x: a.v < 1.4 ? 1 : a.v < 5.8 ? -1 : pump, z: 0 } })); const s = [+a.du.toFixed(2), +a.vu.toFixed(1)]; __tick({ jump: true, move: { x: steer, z: 0 } }); wait(() => P.ground, 200, () => ({ move: { x: steer, z: 0 } })); return [v, pump, steer, ...s, ...__uv(P.pos)]; };
      R.leapB = [[7, 1, 1], [8.5, 1, 1], [10, 1, 1], [12, 1, 1], [14, 1, 1], [16, 1, 1], [18, 1, 1], [12, 0, 1], [12, 1, 0], [12, 0, 0]].map(a => leapB(...a));
      // C → D：とびうつる時の D の位相を変えて。先に走りながら（C が着く前）と、着いてから待って
      const leapC = (t, wait0, steer) => { fresh(); __put(10.5, 17.5, 5.6); __ride('C'); const a = __arm('C'), d = __arm('D'); wait(() => a.phase === 'end', 900); wait(() => 0, Math.round(t * 60)); if (wait0) wait(() => Math.abs(d.u - 10.5) < 1.2, 400); const u = +d.u.toFixed(1); __tick({ jump: true, move: { x: 0, z: -steer } }); wait(() => P.ground || d.held === 'me', 200, () => ({ move: { x: 0, z: -steer } })); return [t, u, d.held === 'me', __uv(P.pos)[1]]; };
      R.leapC = [0, .6, 1.2, 1.8, 2.4, 3, 3.6, 4.2].map(t => leapC(t, false, 1)); R.waitC = [0, 1, 2].map(t => leapC(t, true, 1)); R.noSteer = leapC(0, true, 0);
      // C で何もしないと、しばらくして はなされる
      fresh(); __put(10.5, 17.5, 5.6); __ride('C'); const t0 = wait(() => !G.carry.active, 1500); R.hangC = [+(t0 / 60).toFixed(1), land()];
      // D に乗ると てっぺんへ → おわり
      fresh(); __put(10.5, 17.5, 5.6); __ride('C'); wait(() => __arm('C').phase === 'end', 900); wait(() => Math.abs(__arm('D').u - 10.5) < 1.2, 400); __tick({ jump: true, move: { x: 0, z: -1 } }); wait(() => __arm('D').held === 'me', 100, () => ({ move: { x: 0, z: -1 } })); wait(() => !G.carry.active, 900); R.top = [land(), !!M.stats.done, +(M.stats.t).toFixed(1)];
      // つかまれている間：体のかたむき・武器をしまう・はなれたら もどる
      fresh(); __ride('A'); wait(() => __arm('A').phase === 'go', 200, () => ({ move: { x: 1, z: 0 } })); wait(() => 0, 20, () => ({ move: { x: 1, z: 0 } })); const up = new G.THREE.Vector3(0, 1, 0).applyQuaternion(P.p.model.getWorldQuaternion(new G.THREE.Quaternion())); R.tilt = [+__arm('A').du.toFixed(2), +up.x.toFixed(2), P.p.wpn.visible]; __tick({ jump: true }); wait(() => P.ground, 200); __tick({}, 5); R.back = [P.p.wpn.visible, +P.p.model.rotation.z.toFixed(3), P.state];
      // 当たると落ちる（アームは もどる）
      fresh(); __ride('A'); wait(() => __arm('A').v < 4, 600); G.enemy.area(P.pos.clone(), 3, { dmg: 5, kb: 3, up: 0, hgt: 3, from: P.pos }); __tick({}, 2); R.hurt = [G.carry.active, __arm('A').held]; const again = wait(() => __arm('A').phase === 'stay', 900); R.again = again;
      // 兵も つかまれて、落とし口で おしまい
      M.clear(); __put(7, 19, 0); M.start(); const e = M.squad[0], a = __arm('A'), h0 = e.hp; __until(() => { __put(11, 20, 5.6); P.hp = 100; if (!e.data.lifted && e.alive && a.phase !== 'back') { e.pos.set(M.map.X(a.u), __y0(), M.map.Z(a.v)); e.data.asleep = true; } return M.stats.got > 0; }, 1500); R.foe = [e.alive, M.stats.got, h0];
      // はなれると片づく
      P.pos.set(0, 0, 0); __tick({}, 5); R.gone = [M.live, G.enemy.list.length, G.carry.active]; return R;
    });
    ok(r.live && Math.abs(r.warp[0] - 7) < .5, '台に乗ると入口へ', r.warp);
    for (const g of r.grab) ok(g[2] && g[1] < 8, `${g[0]}：影に立つと つかまれて上がる [秒, つかまれた, 高さ]`, g.slice(1)); ok(!r.none, '影の外では つかまれない');
    ok(r.hole[0] === 1 && r.hole[1][1] < .1 && r.hole[1][2] > 15, '最後まで乗ると 落とし口 → とりだし口（始めの床）', r.hole);
    ok(r.dropA.filter(d => d[2] > 2.7 && d[2] < 3).length >= 5, 'A からジャンプ → 棚1 [はなれる v, おりた所]', r.dropA);
    ok(r.stars.none[0] === 2 && !r.stars.none[2] && r.stars.dodge[0] === 0 && r.stars.dodge[2], 'B：よけないと ほしに2回当たって落ちる・ゆれて よけられる [当たった, 落ちた v, 乗っている]', r.stars);
    ok(r.leapB.filter(l => l[1] && l[2] && l[6] > 5.5).length >= 5, 'B → よこの棚2へ [はなれる v, こぐ, 空中のスティック, ゆれ, 速さ, おりた所]', r.leapB);
    ok(r.waitC.every(l => l[2]) && r.leapC.some(l => l[2]) && r.leapC.some(l => !l[2]), 'C → D：近くに来た時に飛べば つかんでくれる（いつでもではない）[待つ秒, D の u, つかんだ, 高さ]', { any: r.leapC, wait: r.waitC, noSteer: r.noSteer });
    ok(r.hangC[0] < 20 && r.hangC[1][1] < 3, 'C で待ちすぎると はなされる', r.hangC); ok(r.top[0][1] > 8.3 && r.top[1], 'D に乗ると てっぺんに着いて おわり', r.top);
    ok(r.tilt[0] > .6 && r.tilt[1] < -.1 && !r.tilt[2] && r.back[0] && Math.abs(r.back[1]) < .05, 'つるされている間は かたむく・武器をしまう。おりると元どおり', [r.tilt, r.back]);
    ok(!r.hurt[0] && !r.hurt[1] && r.again < 600, '当たると落ちる。アームは もどって また動く', [r.hurt, r.again]); ok(!r.foe[0] && r.foe[1] === 1, '兵も つかまれて 落とし口へ', r.foe); ok(!r.gone[0] && r.gone[1] === 0 && !r.gone[2], 'はなれると片づく', r.gone);
  }

  if (run('bot')) {
    const r = await ev(() => {
      const G = PenGame, P = G.player, M = __m;
      const go = (mode, max = 150) => {
        M.clear(); __put(7, 19, 0); __in(); let t = 0, stuck = 0; const last = P.pos.clone(), bad = [], fall = [];
        for (; t < max * 60 && !M.stats.done; t++) {
          const b = __brain(mode); __tick({ move: { x: b.x, z: b.z }, jump: b.jump }); P.hp = Math.max(P.hp, 40);
          if (![P.pos.x, P.pos.y, P.pos.z].every(isFinite) || P.pos.y < -1) { bad.push(['NaN', t]); break; }
          if (t % 60 === 0) { if (P.pos.distanceTo(last) < .3 && !G.carry.active && Math.hypot(b.x, b.z) > .5) stuck++; else stuck = 0; if (stuck > 5) { bad.push(__uv(P.pos)); stuck = 0; } last.copy(P.pos); }
        }
        const s = M.stats; return { mode, done: !!s.done, time: +(s.done ? s.t : t / 60).toFixed(1), grab: s.grab, bump: s.bump, catch: s.catch, hole: s.hole, got: s.got, at: __uv(P.pos), bad };
      };
      return [go('good'), go('good'), go('good'), go('sloppy'), go('sloppy'), go('sloppy')];
    });
    r.forEach(v => console.log('  ', JSON.stringify(v)));
    ok(r.slice(0, 3).every(v => v.done), 'うまくやれば 登りきれる'); ok(r.every(v => !v.bad.length), 'はまる所がない');
  }

  // カメラ：うまいロボットが登る間、近すぎ（2.2m 未満）と急な動き（1コマ 0.6m より大きい。とりだし口のワープは除く）がないか
  if (run('cam')) {
    const r = await ev(() => {
      const G = PenGame, P = __in(), M = __m, was = new G.THREE.Vector3(), at = {}; __dbg.setCamYaw(Math.PI); __dbg.camTick(60); was.copy(G.camera.position); let n = 0, near = 0, min = 99, jump = [], hid = 0;
      for (let t = 0; t < 7200 && !M.stats.done; t++) { const b = __brain('good'); __tick({ move: { x: b.x, z: b.z }, jump: b.jump }); P.hp = 100; __dbg.camTick(1); const d = G.camera.position.distanceTo(P.pos), mv = G.camera.position.distanceTo(was); if (mv > .6) jump.push([__uv(P.pos), +mv.toFixed(2)]); was.copy(G.camera.position); n++; min = Math.min(min, d); if (d < 2.2) near++; }
      return [n, +(near / n * 100).toFixed(1), jump.length, +min.toFixed(2), jump.slice(0, 4), !!M.stats.done];
    });
    ok(r[5] && r[1] <= 10 && r[2] === 0, 'カメラ [コマ, 近すぎ%, 急な動き, いちばん近い]', r);
  }

  if (run('vid') && only) {
    await ev(() => { __in(); __dbg.setCamYaw(Math.PI); __dbg.freeze(false); });
    await ev(() => {
      const G = PenGame, P = G.player, held = new Set(), key = (c, on) => { if (held.has(c) === on) return; on ? held.add(c) : held.delete(c); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })); }; let last = 0;
      setInterval(() => {
        const now = __dbg.clock; if (now <= last) return; last = now; const b = __brain('good'), w = G.camera.getWorldDirection(new G.THREE.Vector3()), n = Math.hypot(w.x, w.z) || 1, f = (b.x * w.x + b.z * w.z) / n, r = (b.z * w.x - b.x * w.z) / n;
        key('KeyW', f > .38); key('KeyS', f < -.38); key('KeyD', r > .38); key('KeyA', r < -.38); key('Space', b.jump);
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
