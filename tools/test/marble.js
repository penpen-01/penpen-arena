// ビー玉の塔・区間1「ビー玉の坂」の見本（js/solo.js の buildMarbleRun・js/trial.js の台「ビー玉」）。
// argv：num（数字で確かめる：当たる・よける・うちかえす・兵をはねる・はまらない）・bot（ロボットが登る。はまらないことを見るだけで、難しさの証拠ではない）・cam（カメラ）・shot（画像 out/marble-*.png）・vid（試合の画面の動画 out/marble.mp4）。何も書かないと num と bot と cam
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process'), out = __dirname + '/out/marble';
const only = process.argv.slice(2).find(a => /^(num|bot|cam|shot|vid)$/.test(a)), run = k => only ? only === k : /num|bot|cam/.test(k);
let ng = 0; const ok = (p, l, v = '') => { console.log(p ? 'OK' : 'NG', l, v === '' ? '' : JSON.stringify(v).slice(0, 1500)); if (!p) ng++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), W = 844, H = 390;
  const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: only === 'shot' ? 2 : 1, hasTouch: true, ...(only === 'vid' ? { recordVideo: { dir: out + '-vid', size: { width: W, height: H } } } : {}) }), born = Date.now(), page = await c.newPage(), errs = [], ev = (f, a) => page.evaluate(f, a);
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (/\[solo\.js\]|\[1人用\]/.test(m.text()) || (m.type() === 'error' && !/Failed to load|fonts/.test(m.text()))) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' })); await require('./font.js')(page);
  await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 180000 });
  await ev(() => { const G = PenGame, start = G.solo.start; G.solo.start = run => { window.__run = run; return start(run); }; const m = PenGuard.marble; PenGuard.marble = (...a) => window.__m = m(...a); });
  await page.click('#t-tap'); await page.waitForTimeout(300); await page.click('#h-solo'); await page.waitForTimeout(200); await page.click('[data-st=trial]'); await page.click('#trial-go');
  await page.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo', null, { timeout: 60000 });
  await ev(() => {
    const D = __dbg, G = PenGame; D.freeze(true);
    window.__tick = (inp, n = 1) => { for (let i = 0; i < n; i++) { if (window.__glass) for (const m of __m.marbles) m.iron = false; D.step(1, inp || {}); __run.update(1 / 60, G); D.fx(1 / 60); } };
    // __glass を true にすると、鉄の玉もただのビー玉として測る
    window.__in = () => { const P = G.player; P.pos.set(0, 0, 0); P.vy = 0; __tick({}, 2); P.pos.set(4.4, 0, 2.4); __tick({}, 2); return P; };
    // 図面の (u, v) へ。y を書かなければ、その所の床
    window.__put = (u, v, y) => { const P = G.player, k = u > 9.3 ? 0 : u > 4.7 ? 1 : 2; P.pos.set(__m.map.X(u), y === undefined ? __m.level(k, v) : y, __m.map.Z(v)); P.vy = 0; if (P.vel) P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); };
    window.__uv = p => [+(p.x - __m.map.X(0)).toFixed(2), +p.y.toFixed(2), +(p.z - __m.map.Z(0)).toFixed(2)];
    window.__until = (f, n = 900, inp) => { let i = 0; for (; i < n && !f(); i++) __tick(inp && inp()); return i; };
  });

  if (run('shot') && only) {
    const wide = async (name, w, h, from, to, fov) => { const r = await ev(({ w, h, from, to, fov }) => { const { renderer, scene, THREE: T } = PenGame, X = __m.map.X, Z = __m.map.Z, fog = scene.fog, s = renderer.getSize(new T.Vector2()), pr = renderer.getPixelRatio(), cam = new T.PerspectiveCamera(fov, w / h, .1, 260); cam.position.set(X(from[0]), from[1], Z(from[2])); cam.lookAt(X(to[0]), to[1], Z(to[2]));
      scene.fog = null; renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, cam); renderer.info.autoReset = true; const u = renderer.domElement.toDataURL(), info = [renderer.info.render.calls, renderer.info.render.triangles]; renderer.setPixelRatio(pr); renderer.setSize(s.x, s.y, false); scene.fog = fog; return [u, info]; }, { w, h, from, to, fov }); fs.writeFileSync(`${out}-${name}.png`, Buffer.from(r[0].split(',')[1], 'base64')); console.log('  ', name, '描く回数・三角形', ...r[1]); };
    const snap = async (n, u, v, y, yaw, wait = 6) => { const r = await ev(({ u, v, y, yaw, wait }) => { const P = PenGame.player; for (let i = 0; i < wait; i++) { if (y !== null) __put(u, v, y === undefined ? undefined : y); __tick(); P.hp = 100; } P.yaw = yaw; __dbg.setCamYaw(yaw); __dbg.camTick(90); const { renderer, scene, camera } = PenGame; renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, camera); renderer.info.autoReset = true; return renderer.info.render.calls; }, { u, v, y, yaw, wait }); await page.waitForTimeout(150); await page.screenshot({ path: `${out}-${n}.png` }); console.log('  ', n, '描く回数', r); };
    await ev(() => { __in(); __tick({}, 60); }); await wide('far', 1500, 950, [47, 17, -10], [7, 5, 1], 46); await wide('north', 1200, 900, [22, 9, -42], [8, 5, -10], 46); await wide('top', 1200, 900, [20, 24, -2], [4, 9, 12], 50);
    await snap('p0', 11.6, -20, 0, 0, 1); await snap('p1', 11.6, -12, undefined, 0, 1); await snap('p2', 11.2, 15.9, 3.4, -Math.PI / 2, 1); await snap('p3', 7, 12, undefined, Math.PI, 1); await snap('p4', 2.4, -13, undefined, 0, 70); await snap('p5', 7.6, 17, 10.2, Math.PI, 1);
    await snap('n1', 8.2, -7.6, undefined, 0, 1); await snap('n2', 14.9, 0, undefined, 0, 1);
  }
  if (run('num')) {
    const r = await ev(() => {
      const G = PenGame, P = __in(), R = {}, M = __m, solo0 = () => { for (const e of [...M.squad]) e.remove(); }, big = () => M.marbles.filter(m => !m.small), { x, w } = { x: [11.6, 7, 2.4], w: 4.6 }, fresh = () => { M.clear(); __put(11.6, -25, 0); P.hp = 100; P.state = 'idle'; P.st = 0; P.stun = 0; __tick({}, 20); M.start(); }, end = () => { P.hp = 100; };
      R.live = M.live; R.warp = __uv(P.pos); R.first = big().length;
      // 玉が道の終わりまで転がるか・変な数にならないか（45秒）
      let top = 0, bad = 0, row = 0; for (let i = 0; i < 2700; i++) { __tick(); __put(20, -20, 0); end(); top = Math.max(top, ...M.marbles.map(m => m.s)); row = Math.max(row, M.marbles.filter(m => m.small).length); if (M.marbles.some(m => !isFinite(m.s + m.pos.x + m.pos.y))) bad++; } R.roll = [+top.toFixed(1), +M.total.toFixed(1), row, bad, G.enemy.list.length];
      // くぼみ8か所：まん中に 12秒 立っていて当たらない・そこから出されない
      R.niche = [[0, -1, -7.6], [0, 1, 0], [0, 1, 7.6], [1, -1, 7.6], [1, 1, 0], [1, 1, -7.6], [2, 1, 0], [2, 1, 7.6]].map(([k, sd, v]) => { fresh(); for (const e of [...M.squad]) e.remove(); const u = x[k] + sd * 3.2, y = M.level(k, v); __tick({}, 200); P.pos.set(M.map.X(u), y, M.map.Z(v)); P.vy = 0; let near = 9; for (let i = 0; i < 720; i++) { __tick(); for (const m of M.marbles) near = Math.min(near, m.pos.distanceTo(P.pos) - m.r); } const at = __uv(P.pos); return [k, sd, v, M.stats.hit, +near.toFixed(2), +Math.hypot(at[0] - u, at[2] - v).toFixed(2)]; });
      // 坂のまん中に立っていると当たる。当たったあと どこに落ちるか（1本下より下に落ちたら NG。1本目は床まで）
      R.fall = []; for (const k of [0, 1, 2]) for (const [du, v] of [[0, -4], [0, 4], [1.3, 0], [-1.3, 0], [1.3, 11], [-1.3, -11]]) { fresh(); for (const e of [...M.squad]) e.remove(); __put(x[k] + du, v); const y = P.pos.y; let n = 0; while (!M.stats.hit && n++ < 900) { __tick(); if (!M.stats.hit) { __put(x[k] + du, v); } } const hp = P.hp, th = [0, 0]; let low = 99; for (let i = 0; i < 150; i++) { __tick(); th[0] = Math.max(th[0], P.pos.y - y); low = Math.min(low, P.pos.y); } R.fall.push([k, du, v, M.stats.hit, 100 - hp, +th[0].toFixed(1), +(y - low).toFixed(1), __uv(P.pos), +low.toFixed(1)]); }
      // 折り返しの広場の、曲がり角で飛ばされても外へ落ちない
      R.turn = []; for (let s = 36; s < 80; s += 1) { const w = M.where(s); if (w.lane >= 0) continue; for (const o of [-1, 0, 1]) { fresh(); solo0(); const u = w.u + w.dv * o, v = w.v - w.du * o, at = () => { P.pos.set(M.map.X(u), w.y, M.map.Z(v)); P.vy = 0; P.kb.set(0, 0, 0); }; at(); let n = 0, low = 99; while (!M.stats.hit && n++ < 700) { __tick(); if (!M.stats.hit) at(); } for (let i = 0; i < 150; i++) { __tick(); low = Math.min(low, P.pos.y); } R.turn.push([s, o, M.stats.hit, +(w.y - low).toFixed(1), __uv(P.pos)]); } }
      window.__glass = true;
      // うちかえす：玉が近づいたら 攻撃1回。前にふる早さ（玉との距離）ごとに
      R.back = [2, 2.6, 3.2, 3.8, 4.4, 5].map(d => { fresh(); for (const e of [...M.squad]) e.remove(); __put(7, 6); P.yaw = Math.PI; __until(() => { __put(7, 6); P.yaw = Math.PI; P.hp = 100; return M.marbles.some(m => !m.small && m.at.lane === 1 && P.pos.z - m.pos.z > 0 && P.pos.z - m.pos.z < d); }, 900); const h0 = M.stats.hit; M.stats.hit = 0; __tick({ attack: true }); __tick({ attackUp: true }); let up = 0; for (let i = 0; i < 90; i++) { __tick(); up = Math.min(up, ...M.marbles.map(m => m.v)); } return [d, M.stats.back, M.stats.hit, +up.toFixed(1)]; });
      // 武器の種類ごと：大玉との距離を変えて1回ふる。どれかの距離で打ち返せるか
      const kit = w => ({ weapon: w, sub: null, head: null, body: null }), solo = () => { for (const e of [...M.squad]) e.remove(); };
      R.arms = ['iron_sword', 'heavy_blade', 'twin_fang', 'blue_blaster', 'blue_sniper', 'iron_knuckle'].map(w => { P.refit(kit(w)); return [w, [2.4, 3, 3.6, 4.2, 5, 6, 7].map(d => { fresh(); solo(); __until(() => { __put(7, 6); P.yaw = Math.PI; P.hp = P.sta = 100; return M.marbles.some(m => !m.small && m.at.lane === 1 && P.pos.z - m.pos.z > 0 && P.pos.z - m.pos.z < d); }, 900); { const m = big().filter(m => m.at.lane === 1 && P.pos.z > m.pos.z).sort((a, b) => b.pos.z - a.pos.z)[0]; if (m) P.yaw = Math.atan2(m.pos.x - P.pos.x, m.pos.z - P.pos.z); } M.stats.hit = 0; __tick({ attack: true }); __tick({ attackUp: true }); __tick({}, 70); return M.stats.back && !M.stats.hit ? 1 : 0; }).join('')]; }); P.refit(kit('burning_sword'));
      // ガード（盾）：ダメージなしで、玉が押しもどされる距離。回避：通りぬけられるか（回避を始める距離ごと）
      const wait2 = d => __until(() => { __put(7, 6); P.yaw = Math.PI; P.hp = P.sta = 100; return M.marbles.some(m => !m.small && m.at.lane === 1 && P.pos.z - m.pos.z > 0 && P.pos.z - m.pos.z < d); }, 900);
      fresh(); solo(); wait2(6); const mg = M.marbles.find(m => !m.small && m.at.lane === 1 && P.pos.z - m.pos.z > 0); let s0 = 0, s1 = 1e9; for (let i = 0; i < 150; i++) { __tick({ guard: true }); if (mg.v < 0) { s0 = s0 || mg.s; s1 = Math.min(s1, mg.s); } } R.guard = [100 - P.hp, +(s0 - s1).toFixed(1), M.stats.hit, +P.sta.toFixed(0)];
      R.dodge = [2, 2.6, 3.2, 3.8].map(d => { fresh(); solo(); wait2(d); M.stats.hit = 0; __tick({ dodge: true, move: { x: 0, z: -1 } }); __tick({}, 50); return [d, M.stats.hit]; });
      // 柵の上を歩く抜け道がないか：[坂, u] の柵の上（3本目は西の壁の上に乗れないか）
      R.rail = [[0, 9.45], [0, 13.75], [1, 4.85], [1, 9.15], [2, 4.55], [2, .8]].map(([k, u]) => { fresh(); solo(); const d = k === 1 ? -1 : 1; __put(u, -14 * d, M.level(k, -14 * d) + .85); M.stats.hit = 0; let high = 0; for (let t = 0; t < 720; t++) { const v = P.pos.z - M.map.Z(0), uu = P.pos.x - M.map.X(0), g = P.pos.y - M.level(k, v), mx = (u - uu) * 2, L = Math.hypot(mx, 1); if (v * d > 14) break; if (P.ground) high = Math.max(high, g); __tick({ move: { x: mx / L, z: d / L }, jump: P.ground && g < .3 }); P.hp = 100; } return [k, u, M.stats.hit, +high.toFixed(1)]; });
      // よける：近づいてくる玉と反対の側へ動くだけ（鉄の玉はぬく）。小玉は あいている所へ
      R.side = [0, 1, 2].map(k => { fresh(); solo(); __put(x[k], 2); M.stats.hit = 0; let n = 0; const seen = new Set(), z0 = P.pos.z; for (let i = 0; i < 2400; i++) { for (const m of big()) if (m.iron) m.dead = 'out'; const c = M.marbles.filter(m => m.at.lane === k && m.v > 0 && (P.pos.x - m.pos.x) * m.at.du + (P.pos.z - m.pos.z) * m.at.dv > -1 && Math.abs(m.pos.z - P.pos.z) < 14).sort((a, b) => Math.abs(a.pos.z - z0) - Math.abs(b.pos.z - z0))[0]; let to = M.map.X(x[k]);
        if (c) { seen.add(c); if (c.small) { const row = M.marbles.filter(m => m.small && Math.abs(m.s - c.s) < 1).map(m => m.pos.x), slot = [-1.35, 0, 1.35].map(o => M.map.X(x[k]) + o).find(q => row.every(a => Math.abs(a - q) > .7)); to = slot === undefined ? to : slot; } else to = M.map.X(x[k]) - Math.sign(c.pos.x - M.map.X(x[k])) * 1.25; }
        const dx = to - P.pos.x, dz = z0 - P.pos.z; __tick({ move: { x: Math.abs(dx) > .08 ? Math.max(-1, Math.min(1, dx * 3)) : 0, z: Math.abs(dz) > .3 ? Math.sign(dz) * .4 : 0 } }); P.hp = 100; n = seen.size; } return [k, M.stats.hit, n]; });
      { fresh(); solo(); const w = [[12.8, -14, 0], [12.8, 14.5, 0], [11.6, 18.4], [7, 18.4], [5.8, 14.5, 1], [5.8, -14.5, 1], [4.7, -18.4], [2.4, -18], [3.6, -14.5, 2], [3.6, 16.5, 2], [7.5, 17.5]]; let i = 0, t = 0; __put(12.8, -16); for (; t < 60 * 60 && i < w.length; t++) { for (const m of big()) if (m.iron) m.dead = 'out'; const [u, , v] = __uv(P.pos), dx = w[i][0] - u, dz = w[i][1] - v, L = Math.hypot(dx, dz); if (L < .6) { i++; continue; } __tick({ move: { x: dx / L, z: dz / L } }); P.hp = 100; } R.calm = [+(t / 60).toFixed(1), M.stats.hit, i]; }
      // うちかえした玉が 次の玉にぶつかって割れる
      fresh(); for (const e of [...M.squad]) e.remove(); const m0 = big().find(m => m.at.lane === 1) || big()[0]; __until(() => { __put(20, -20, 0); P.hp = 100; return m0.at.lane === 1 && m0.at.left < 14; }); const n0 = big().length; m0.v = -13; R.crash = [__until(() => { __put(20, -20, 0); return !M.marbles.includes(m0); }, 300), m0.dead, M.stats.crash || 0];
      // 兵をはねる
      fresh(); const e0 = M.squad[0], hp0 = e0.hp; e0.pos.set(M.map.X(7), M.level(1, 0), M.map.Z(0)); __until(() => { __put(20, -20, 0); P.hp = 100; if (e0.hp === hp0) e0.pos.set(M.map.X(7), M.level(1, 0), M.map.Z(0)); return e0.hp < hp0; }, 900); R.bowl = [M.stats.bowl, +(hp0 - e0.hp).toFixed(0)];
      // 鉄の玉：たたいても もどらない・ガードしても当たる・回避でぬけられる・打ち返した玉だけが割れる・3つに1つ出る
      window.__glass = false; const ironAt = d => __until(() => { __put(7, 6); P.yaw = Math.PI; P.hp = P.sta = 100; for (const m of big()) if (!m.iron) m.dead = 'out'; return M.marbles.some(m => m.iron && m.at.lane === 1 && P.pos.z - m.pos.z > 0 && P.pos.z - m.pos.z < d); }, 1800);
      const ironTry = (d, inp, up) => { fresh(); solo(); ironAt(d); const m = M.marbles.find(m => m.iron && m.at.lane === 1); M.stats.hit = 0; for (let i = 0; i < 60; i++) __tick(i && inp.guard ? inp : i === 0 ? inp : i === 1 && up ? up : {}); return [M.stats.back, M.stats.hit, 100 - P.hp, +m.v.toFixed(1)]; };
      R.iron = { hit: ironTry(4, { attack: true }, { attackUp: true }), guard: ironTry(6, { guard: true }), dodge: ironTry(3, { dodge: true, move: { x: 0, z: -1 } }) };
      fresh(); solo(); __until(() => { __put(20, -20, 0); return big().some(m => m.iron && m.s > 6 && m.s < 12); }, 2400); const fe = big().filter(m => m.iron).sort((a, b) => a.s - b.s)[0], gl = big().filter(m => !m.iron && m.s > fe.s).sort((a, b) => a.s - b.s)[0]; gl.v = -13; R.iron.crash = [__until(() => { __put(20, -20, 0); return !M.marbles.includes(gl); }, 300), gl.dead, M.marbles.includes(fe), M.stats.iron];
      let seen = [], last = null; fresh(); solo(); for (let i = 0; i < 60 * 40; i++) { __put(20, -20, 0); __tick(); const m = big().at(-1); if (m && m !== last && m.s < 3) { last = m; seen.push(m.iron ? 1 : 0); } } R.iron.row = seen.join(''); window.__glass = true;
      // 小玉：立っていると当たる・跳べば当たらない（跳びはじめの距離ごと）
      R.small = [0, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6].map(d => { fresh(); for (const e of [...M.squad]) e.remove(); __put(2.4, 6); let j = 0, seen = null; const px = () => { const s = M.marbles.find(m => m.small && m.at.lane === 2); if (s) P.pos.x = s.pos.x; }; M.stats.hit = 0; for (let i = 0; i < 1500; i++) { for (const m of big()) if (m.at.lane === 2 && m.pos.z < P.pos.z + 9 && m.pos.z > P.pos.z - 4) m.dead = 'out'; if (!seen) px(); const s = M.marbles.find(m => m.small && m.pos.z > P.pos.z); if (s) seen = s; const go = d && !j && s && s.pos.z - P.pos.z < d; if (go) j = 1; __tick(go ? { jump: true } : {}); P.hp = 100; if (seen && (seen.dead || seen.pos.z < P.pos.z - 3)) break; } return [d, M.stats.hit]; });
      // 家まで転がし返す → つまる
      fresh(); for (const e of [...M.squad]) e.remove(); const m1 = __until(() => { __put(20, -20, 0); return big().some(m => m.s < 6 && m.s > 3); }, 600); const mh = big().find(m => m.s < 6); mh.v = -14; const c0 = M.marbles.length; __until(() => { __put(20, -20, 0); return !M.marbles.includes(mh); }, 120); const t0 = __dbg.clock; let gap = 0; __until(() => { __put(20, -20, 0); return M.marbles.some(m => m.s < 3 && m !== mh); }, 900); R.jam = [mh.dead, +(__dbg.clock - t0).toFixed(1)];
      // はなれると片づく
      P.pos.set(0, 0, 0); __tick({}, 5); R.gone = [M.live, G.enemy.list.length]; return R;
    });
    ok(r.live && r.first >= 3 && Math.abs(r.warp[0] - 11.6) < .5, '台に乗ると塔の入口へ・はじめから大玉がある', [r.warp, r.first]);
    ok(r.roll[0] > r.roll[1] - .3 && r.roll[2] >= 2 && !r.roll[3], '大玉が道の終わりまで転がる・小玉が2つならんで出る（1つ分は あいている）', r.roll);
    for (const n of r.niche) ok(n[3] === 0 && n[4] > .5 && n[5] < .3, `くぼみ ${n.slice(0, 3)}：12秒 立っていて当たらない`, n.slice(3));
    for (const f of r.fall) ok(f[3] === 1 && f[4] > 0 && f[8] > f[0] * 3.4 - 3.5, `坂${f[0] + 1} (${f[1]}, ${f[2]}) に立つと当たる・1本下より下に落ちない`, { hit: f[3], dmg: f[4], up: f[5], down: f[6], at: f[7] });
    ok(r.turn.length > 20 && r.turn.every(t => t[2] && t[3] < 1.6), `折り返しの広場 ${r.turn.length}か所：飛ばされても外へ落ちない`, r.turn.filter(t => !t[2] || t[3] >= 1.6));
    ok(r.back.filter(b => b[1] && !b[2]).length >= 3, '攻撃で大玉を打ち返せる [玉との距離, 打ち返し, 当たった, 速さ]', r.back);
    for (const a of r.arms) ok((a[1].match(/1/g) || []).length >= 2, `${a[0]} でも打ち返せる（玉との距離 2.4・3・3.6・4.2・5・6・7m）`, a[1]);
    ok(!r.guard[2] && r.guard[1] > 4, 'ガードすると玉を押しもどす [減った体力, もどった m, 当たった, のこりスタミナ]', r.guard); ok(r.dodge.some(d => !d[1]), '回避で通りぬけられる [始める距離, 当たった]', r.dodge);
    ok(!r.iron.hit[0] && r.iron.hit[1] && r.iron.hit[3] > 0 && r.iron.guard[1] && !r.iron.dodge[1], '鉄の玉：たたいても・ガードしても止まらない。回避でぬけられる [打ち返し, 当たった, 減った体力, 速さ]', r.iron); ok(r.iron.crash[1] === 'smash' && r.iron.crash[2] && /00010001/.test(r.iron.row), '打ち返した玉だけが割れて、鉄の玉は残る・4つに1つ出る', [r.iron.crash, r.iron.row]);
    ok(r.rail[5][3] < 1.5, '3本目の西の壁の上には乗れない [坂, u, 当たった, 高さ]', r.rail);
    ok(r.side.every(v => v[1] === 0), '赤い帯のない側へ寄るだけで、ビー玉には1つも当たらない（40秒ずつ）[坂, 当たった, 来た玉]', r.side);
    ok(r.calm[1] <= 3, '道のはしを ふつうに歩いて登るだけ（よけない・鉄の玉なし）で当たる回数 [かかった秒, 当たった]', r.calm);
    ok(r.crash[1] === 'smash', '打ち返した玉が次の玉とぶつかって割れる', r.crash); ok(r.bowl[1] > 0, '大玉が兵をはねる', r.bowl);
    ok(r.small[0][1] > 0 && r.small.slice(1).filter(b => !b[1]).length >= 3, '小玉：立っていると当たる・跳べばよけられる [跳ぶ距離, 当たった]', r.small);
    ok(r.jam[0] === 'home' && r.jam[1] > 5, '家まで転がし返すと しばらく出ない', r.jam); ok(!r.gone[0] && r.gone[1] === 0, 'はなれると片づく', r.gone);
  }

  // ロボット：玉の間を見て 次のくぼみまで進む（safe）・何も見ないで歩く（walk）・攻撃を連打しながら歩く（mash）・大玉が近づいたら1回だけふる（hit）・ビー玉は打ち返して鉄の玉はくぼみでよける（both）・走る（dash）。難しさの証拠にはしない（はまる所がないかと、連打だけで抜けられないかを見る）
  if (run('bot')) {
    const r = await ev(() => {
      const G = PenGame, P = G.player, M = __m, x = [11.6, 7, 2.4], N = [[0, -1, -7.6], [0, 1, 0], [0, 1, 7.6], [1, -1, 7.6], [1, 1, 0], [1, 1, -7.6], [2, 1, 0], [2, 1, 7.6]];
      // 登る道：[u, v, 坂, くぼみ番号]
      const way = [[11.6, -17, 0], [11.6, -7.6, 0, 0], [11.6, 0, 0, 1], [11.6, 7.6, 0, 2], [11.6, 16, 0], [9.3, 18.6, 0], [7, 16, 1], [7, 7.6, 1, 3], [7, 0, 1, 4], [7, -7.6, 1, 5], [7, -16, 1], [4.7, -18.6, 1], [2.4, -16, 2], [2.4, 0, 2, 6], [2.4, 7.6, 2, 7], [2.4, 15.5, 2], [7.5, 18, 2]];
      const go = (mode, max = 150) => {
        M.clear(); P.pos.set(0, 0, 0); P.state = 'idle'; P.kb.set(0, 0, 0); P.hp = 100; __tick({}, 30); __in(); let i = 1, hold = null, stuck = 0, hits = 0, t = 0, deaths = 0; const last = P.pos.clone(), bad = [];
        const uv = () => [P.pos.x - M.map.X(0), P.pos.z - M.map.Z(0)], sOf = () => { let b = 0, bd = 1e9; const [u, v] = uv(); for (let s = 0; s < M.total; s += .5) { const p = M.where(s), d = (p.u - u) ** 2 + (p.v - v) ** 2 + 4 * (p.y - P.pos.y) ** 2; if (d < bd) { bd = d; b = s; } } return b; };
        for (; t < max * 60 && !M.stats.done; t++) {
          let [u, v] = uv();
          // 落ちた・飛ばされた：今いる高さの坂の、いちばん近い点から やりなおす
          if (t % 20 === 0) { let bi = i, bd = 1e9; way.forEach((w, n) => { const y = w[2] === 0 && n === 5 ? 3.4 : n === 11 ? 6.8 : M.level(w[2], w[1]), d = Math.hypot(w[0] - u, w[1] - v) + 5 * Math.abs(y - P.pos.y); if (d < bd) { bd = d; bi = n; } }); if (Math.abs(bi - i) > 1) i = bi; }
          const [tu, tv, , nk] = way[Math.min(i, way.length - 1)], inp = { move: { x: 0, z: 0 } }; let aim = [tu, tv];
          if (mode === 'safe' || mode === 'both') {
            const risk = m => mode === 'safe' || m.iron, s = sOf(), balls = M.marbles.filter(m => risk(m) && m.v > 0 && m.s < s + 1.5).map(m => (s - m.s) / m.v), eta = balls.length ? Math.min(...balls) : 99, small = M.marbles.find(m => m.small && m.s < s && s - m.s < 2.4 && s - m.s > 1.5);
            const near = N.map((n, j) => [j, x[n[0]] + n[1] * 3.2, n[2], n[0]]).filter(n => Math.abs(M.level(n[3], n[2]) - P.pos.y) < 1.6).sort((a, b) => Math.hypot(a[1] - u, a[2] - v) - Math.hypot(b[1] - u, b[2] - v))[0], inside = near && Math.hypot(near[1] - u, near[2] - v) < 1.1;
            // 次のくぼみに着くまでに玉が来ないか
            const ahead = Math.max(...M.marbles.filter(m => risk(m) && m.v > 0 && !m.small && m.s < s).map(m => m.s), -1e3), need = 9.5 / 6.4 + .3, free = (s - 9.5 - ahead) / 7.5 > need || s - ahead > 26;
            if (hold !== null) { if (inside && free && eta > .5) hold = null; else aim = [near ? near[1] : u, near ? near[2] : v]; }
            else if (near && nk !== undefined && Math.hypot(near[1] - u, near[2] - v) < 3.6 && !free && eta < 2.4) { hold = near[0]; aim = [near[1], near[2]]; }
            if (small && hold === null) inp.jump = true;
          }
          const dx = aim[0] - u, dz = aim[1] - v, L = Math.hypot(dx, dz); if (hold === null && L < .8) { i = Math.min(i + 1, way.length - 1); }
          if (L > .25) inp.move = { x: dx / L, z: dz / L };
          if (mode === 'hit' || (mode === 'both' && hold === null)) { const s = sOf(), m = M.marbles.find(m => !m.small && !(mode === 'both' && m.iron) && m.v > 0 && s - m.s > 1 && s - m.s < 4.2); if (m && P.state !== 'attack') { P.yaw = Math.atan2(m.pos.x - P.pos.x, m.pos.z - P.pos.z); inp.attack = true; } if (P.state === 'attack') inp.attackUp = true; if (M.marbles.some(m => m.small && m.s < s && s - m.s < 2.4 && s - m.s > 1.5)) inp.jump = true; }
          if (mode === 'mash') { if (t % 14 === 0) inp.attack = true; if (t % 14 === 2) inp.attackUp = true; } if (mode === 'dash') inp.dash = true;
          __tick(inp); if (!P.alive || P.hp <= 0) { deaths++; } P.hp = Math.max(P.hp, 40);
          if (t % 60 === 0) { if (P.pos.distanceTo(last) < .3 && hold === null) stuck++; else stuck = 0; if (stuck > 5) { bad.push(__uv(P.pos)); stuck = 0; } last.copy(P.pos); }
        }
        const s = M.stats; return { mode, done: !!s.done, time: +(s.done ? s.t : t / 60).toFixed(1), hit: s.hit, back: s.back, bowl: s.bowl, crash: s.crash, iron: s.iron, at: __uv(P.pos), bad };
      };
      return [go('safe'), go('safe'), go('safe'), go('walk'), go('mash'), go('hit'), go('both'), go('both'), go('dash')];
    });
    r.forEach(v => console.log('  ', JSON.stringify(v)));
    ok(r.slice(0, 3).every(v => v.done), 'くぼみを使えば 登りきれる'); ok(r.every(v => !v.bad.length), 'はまる所がない');
  }

  // カメラ：坂をまっすぐ登る・くぼみに入る・折り返す間に、近すぎ（2.2m 未満）と急な動きがないか
  if (run('cam')) {
    const r = await ev(() => {
      const G = PenGame, P = __in(), M = __m, T = G.THREE, was = new T.Vector3(), out = {}; for (const e of [...M.squad]) e.remove();
      const go = (name, pts, yawOf) => { let near = 0, n = 0, jump = 0, min = 99; __put(...pts[0]); __dbg.setCamYaw(yawOf(0)); __dbg.camTick(60); was.copy(G.camera.position); let first = true;
        for (let k = 1; k < pts.length; k++) for (let i = 0; i < 260; i++) { const [u, v] = pts[k], x = M.map.X(u) - P.pos.x, z = M.map.Z(v) - P.pos.z, L = Math.hypot(x, z); if (L < .3) break; for (const m of M.marbles) if (m.pos.distanceTo(P.pos) < 5) m.dead = 'out'; __tick({ move: { x: x / L, z: z / L } }); P.hp = 100; __dbg.setCamYaw(yawOf(k)); __dbg.camTick(1); const d = G.camera.position.distanceTo(P.pos), mv = G.camera.position.distanceTo(was); if (!first && mv > .6) jump++; first = false; was.copy(G.camera.position); n++; min = Math.min(min, d); if (d < 2.2) near++; }
        out[name] = [n, +(near / n * 100).toFixed(1), jump, +min.toFixed(2)]; };
      go('坂1（くぼみに寄る）', [[11.6, -14], [11.6, -7.6], [8.2, -7.6], [11.6, -7.6], [11.6, 0], [14.9, 0], [11.6, 0], [11.6, 14]], () => 0);
      go('坂2（くぼみに寄る）', [[7, 14], [7, 7.6], [3.6, 7.6], [7, 7.6], [7, 0], [10.3, 0], [7, 0], [7, -14]], () => Math.PI);
      go('坂3（くぼみに寄る）', [[2.4, -14], [2.4, 0], [5.7, 0], [2.4, 0], [2.4, 14]], () => 0); return out;
    });
    for (const k in r) ok(r[k][0] > 200 && r[k][1] <= 10 && r[k][2] === 0, `カメラ ${k} [コマ, 近すぎ%, 急な動き, いちばん近い]`, r[k]);
  }

  if (run('vid') && only) {
    // 試合の画面のまま、キーで登る：1本目はくぼみでよける → 2本目は打ち返して兵をはねる → 3本目は小玉を跳びこえる
    await ev(() => { __in(); __dbg.freeze(false); }); await page.addStyleTag({ content: '#toast{opacity:1}' });
    await ev(() => {
      const G = PenGame, P = G.player, M = __m, held = new Set(), key = (c, on) => { if (held.has(c) === on) return; on ? held.add(c) : held.delete(c); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })); };
      const way = [[11.6, -9], [8.2, -7.6, 'cave'], [11.6, -5], [11.6, 16], [9.3, 18.6], [7, 16], [7, -16], [4.7, -18.6], [2.4, -16], [2.4, 15.5], [7.6, 18.4]]; let i = 0, yaw = 0, last = 0, tap = 0; __put(11.6, -21, 0); P.yaw = 0; window.__way = () => i;
      setInterval(() => {
        const now = __dbg.clock, dt = Math.min(.1, now - last); last = now; if (dt <= 0) return; const u = P.pos.x - M.map.X(0), v = P.pos.z - M.map.Z(0), lane = [11.6, 7, 2.4].find(x => Math.abs(x - u) < 3.3), off = Math.abs(v) < 15 && lane && Math.abs(u - lane) > 1 && way[i][0] === lane, [a, b, cave] = off ? [lane, v] : way[i]; let L = Math.hypot(a - u, b - v);
        const up = m => (P.pos.x - m.pos.x) * m.at.du + (P.pos.z - m.pos.z) * m.at.dv, near = M.marbles.filter(m => m.at.lane >= 0 && Math.abs(m.pos.y - P.pos.y - 1) < 2.6 && Math.abs(m.pos.x - P.pos.x) < 4);
        if (L < .7 && !off) { if (cave) { if (!window.__pass) window.__pass = near.some(m => up(m) > 0 && up(m) < 12) ? 1 : 0; if (window.__pass === 1 && !near.some(m => up(m) > -1.5 && up(m) < 12)) i++; L = 0; } else i = Math.min(i + 1, way.length - 1); }
        const want = i < 4 ? 0 : i < 6 ? -Math.PI / 2 : i < 7 ? -Math.PI : i < 8 ? -Math.PI * 1.5 : i < 10 ? -Math.PI * 2 : -Math.PI * 1.5; yaw += (want - yaw) * Math.min(1, dt * 3); __dbg.setCamYaw(yaw);
        const ball = i > 2 && near.find(m => !m.small && m.v > 0 && up(m) > 1.2 && up(m) < 4.6), row = near.find(m => m.small && up(m) > 0 && up(m) < 2.4);
        if (ball && now > tap && P.state === 'idle') { tap = now + .7; key('KeyJ', true); } else if (held.has('KeyJ')) key('KeyJ', false); key('Space', !!row && P.ground);
        const go = L > .3 && P.state !== 'attack', d = go ? [(a - u) / L, (b - v) / L] : [0, 0], w = G.camera.getWorldDirection(new G.THREE.Vector3()), n = Math.hypot(w.x, w.z) || 1, f = (d[0] * w.x + d[1] * w.z) / n, r = (d[1] * w.x - d[0] * w.z) / n;
        key('KeyW', f > .38); key('KeyS', f < -.38); key('KeyD', r > .38); key('KeyA', r < -.38);
      }, 12);
    });
    const clk = () => ev(() => __dbg.clock), a = Date.now(), k0 = await clk(); await page.waitForFunction(() => __m.stats.done, null, { timeout: 90000, polling: 100 }).catch(() => console.log('とちゅうで止まった')); const k = await clk(); await page.waitForFunction(v => __dbg.clock > v, k + 1.2, { polling: 50 });
    const z = Date.now(), k1 = await clk(); console.log('  時計', (k1 - k0).toFixed(1), '本当の秒', ((z - a) / 1000).toFixed(1), JSON.stringify(await ev(() => [__m.stats, __way(), PenGame.player.hp])));
    const v = await page.video(); await c.close(); const f = await v.path(), sp = (k1 - k0) / ((z - a) / 1000);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String((a - born) / 1000), '-t', String((z - a) / 1000), '-i', f, '-vf', `setpts=PTS*${sp.toFixed(4)},fps=30`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-movflags', '+faststart', out + '.mp4']); fs.rmSync(out + '-vid', { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out + '.mp4', '-vf', 'fps=1.5,scale=320:-1,tile=6x8', '-frames:v', '1', out + '-frames.png']);
  }

  console.log(errs.join('\n') || 'NO ERRORS', ng ? `NG ${ng}件` : '全部合格'); if (ng || errs.length) process.exitCode = 1; await c.close().catch(() => 0); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
