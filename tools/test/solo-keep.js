// タンス（js/solo.js の buildDresser・buildKeep）。argv：climb（引き出しの道・カメラ・鍵なしの守り）・fight（天板の大将の戦い。ロボットが12回あそぶ）・shot（画像 out/keep-*.png）。vid（道を上がる動画 out/keep.mp4）。何も書かないと climb と fight
const fs = require('fs'), { chromium } = require('playwright'), { prepare } = require('./solo-room.js');
const only = process.argv.slice(2).find(a => /^(fight|shot|climb|vid)$/.test(a)), run = k => !only || only === k, H = 26;
let ng = 0; const ok = (v, name, info) => { if (!v) ng++; console.log(v ? 'OK' : 'NG', name, info === undefined ? '' : JSON.stringify(info).slice(0, 1600)); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: only === 'shot' ? 2 : 1, ...(only === 'vid' ? { recordVideo: { dir: __dirname + '/out/keep-vid', size: { width: 844, height: 390 } } } : {}) }), born = Date.now(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if ((m.type() === 'error' && !/ERR_|403/.test(m.text())) || m.text().includes('[solo.js]')) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
  await prepare(page); await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
  await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go');
  await page.evaluate(() => {
    const G = PenGame, D = __dbg, start = G.solo.start; D.freeze(true); G.solo.start = run => { window.__run = run; run.spawn = window.__spawn; return start(run); };
    window.__tick = (inp, n = 1) => { for (let i = 0; i < n; i++) { D.step(1, inp || {}); __run.update(1 / 60, G); D.fx(1 / 60); } };
    // タンスのふもと（または x, z, y）から始める。床の敵は消す（遠くで戦いに入らないように）
    window.__go = (x = 68, z = 21.4, y = 0, seed = 3080) => { if (G.solo.running) G.solo.end('quit'); window.__soloSeed = seed; window.__spawn = { x: -24, z: 0, y: 0, yaw: 0 }; document.querySelector('#solo-go').click(); for (const e of [...G.enemy.list]) e.damage(100); __tick({}, 125);
      const P = G.player; P.pos.set(x, 0, z); P.vy = 0; __tick({}, 4); for (const e of [...G.enemy.list]) if (e.pos.y < 20) e.remove(); P.pos.set(x, y, z); P.vy = 0; __tick({}, 2); return P; };
    window.__foe = () => G.enemy.list.find(e => e.name === 'ダンボール大将'); window.__obj = n => G.solo.root.getObjectByName(n); window.__keyN = () => document.querySelector('#solo-key')?.textContent;
    window.__at = () => G.player.pos.toArray().map(v => +v.toFixed(2)); window.__until = (f, n = 900, inp) => { let i = 0; for (; i < n && !f(); i++) __tick(inp && inp()); return i; };
    // ロボット：予告を見て skill の割合でよける。すきができたら うしろへ回って切る
    let rnd = 1, id = '', dodge = false, pick = null; const rr = () => (rnd = rnd * 16807 % 2147483647) / 2147483647; window.__seed = v => { rnd = v; id = ''; pick = null; window.__log = {}; };
    window.__bot = (skill, n) => {
      const P = G.player, p = P.pos, e = __foe(), inp = { move: { x: 0, z: 0 } }, go = (x, z, near = .3) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1; if (l > near) inp.move = { x: dx / l, z: dz / l }; return l; };
      const mob = e && e.data.mobs.filter(m => m.alive).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0], cut = (t, r) => { const l = go(t.pos.x, t.pos.z, r + 1.2); if (l < r + 1.5) { inp.move = { x: (t.pos.x - p.x) / l * .1, z: (t.pos.z - p.z) / l * .1 }; if (n % 14 === 0) inp.attack = true; } return inp; };
      if (!e || !e.alive) return mob ? cut(mob, .5) : inp; const a = e.data.act; if (a + '|' + Math.round(e.hp / 40) !== id.split('#')[0]) { if (a !== id.split('|')[0]) __log[a] = (__log[a] || 0) + 1; id = a + '|' + Math.round(e.hp / 40) + '#'; dodge = rr() < skill; }
      const cx = p.x - e.pos.x, cz = p.z - e.pos.z, l = Math.hypot(cx, cz) || 1, fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), side = cx * fz - cz * fx, ahead = cx * fx + cz * fz, k = side >= 0 ? 1 : -1;
      if (/point|rush|skid/.test(a) && dodge && ahead > -1 && Math.abs(side) < 2.8) { inp.move = { x: fz * k, z: -fx * k }; if (a === 'rush' && ahead < 7) inp.dodge = true; return inp; }
      if (a === 'wind' && dodge && l < 4.6) { inp.move = { x: cx / l, z: cz / l }; return inp; }
      if (a === 'air' && dodge) { const q = __obj2('taisho-mark'); if (q) { const mx = p.x - q.position.x, mz = p.z - q.position.z, m = Math.hypot(mx, mz) || 1; if (m < 3.6) { const s = Math.atan2(81 - p.x, 38 - p.z); inp.move = { x: Math.sin(s), z: Math.cos(s) }; if (e.pos.y > 30 && n % 8 === 0) inp.dodge = true; return inp; } } return inp; }
      if (a === 'hide') { const L = e.data.boxes(); if (L.some(b => b.iT > 0)) { pick = null; return inp; } if (!pick || !L.includes(pick)) { const w = L.filter(b => !b.data.real); pick = rr() < skill || !w.length ? L.find(b => b.data.real) : w[0]; } return cut(pick, 1.15); }
      if (/stick|daze|tired|pull/.test(a)) { const s = e.yaw + Math.PI, bx = e.pos.x + Math.sin(s) * 1.9, bz = e.pos.z + Math.cos(s) * 1.9; if (ahead > -.6 && a !== 'daze') { go(e.pos.x + fz * k * 2.4 - fx * 1.2, e.pos.z - fx * k * 2.4 - fz * 1.2); return inp; } return cut(e, 1.15); }
      if (mob) return cut(mob, .5); if (l < 6.5) inp.move = { x: cx / l * .7 + fz * .5, z: cz / l * .7 - fx * .5 }; const m = 2.5; if (p.x < 73 + m) inp.move.x = Math.max(.6, inp.move.x); if (p.x > 89 - m) inp.move.x = Math.min(-.6, inp.move.x); if (p.z < 23 + m) inp.move.z = Math.max(.6, inp.move.z); if (p.z > 49 - m) inp.move.z = Math.min(-.6, inp.move.z); return inp; };
    window.__obj2 = n => { let r = null; G.solo.root.traverse(o => { if (o.name === n && o.visible) r = o; }); return r; };
  });

  if (run('fight')) {
    const before = await page.evaluate(H => {
      const G = PenGame, P = __go(), o = {}, e = __foe(), hit = (a, d = 10) => { const hp = e.hp; e.hurt(d, P, false, new G.THREE.Vector3(-Math.sin(e.yaw + a), 0, -Math.cos(e.yaw + a)), null, 1, false, { pos: { x: e.pos.x + Math.sin(e.yaw + a) * 3, y: e.pos.y, z: e.pos.z + Math.cos(e.yaw + a) * 3 } }); return hp - e.hp; };
      o.at = e && [e.pos.x, e.pos.y, e.pos.z, e.data.act]; o.guard = hit(Math.PI); P.pos.set(81, H, 51.6); P.vy = 0; __tick({}, 1); o.key = [__keyN(), __obj('dresser-key').visible];
      P.pos.set(73.5, H, 26); P.vy = 0; __tick({}, 5); o.top = G.solo.top; __until(() => e.data.act === 'walk'); o.back = hit(Math.PI); let n = 0; for (let x = 72.6; x < 89.6; x += .25) for (let z = 22.6; z < 54.6; z += .25) if (Math.abs(G.col.groundAt(x, z, H + .3) - H) < .05) n++; o.area = Math.round(n / 16); return o; }, H);
    ok(before.at?.join() === `81,${H},41,ready` && before.guard === 0 && before.key.join() === '0/3,true' && before.top === 'ダンボール大将を たおそう' && before.back === 10, '始まる前：大将がいる・当てても効かない・鍵はかごの中。登りきると始まる', before); ok(before.area > 380, '戦える広さ（m²）', before.area);
    const wall = await page.evaluate(H => { const G = PenGame, P = G.player, e = __foe(), R = []; for (const [x, z, px, pz, name] of [[76, 38, 72.9, 38, '西の木わく'], [81, 27, 81, 22.9, '北の木わく'], [86, 38, 89.3, 38, '東の壁'], [77, 49, 77, 54, '奥の壁']]) { __until(() => e.data.act === 'walk'); e.pos.set(x, H, z); e.data.next = 'rush'; __until(() => { P.pos.set(px, H, pz); P.vy = 0; P.hp = 100; return e.data.act === 'rush'; }); P.pos.set(81, H, 45); __until(() => e.data.act === 'stick'); let t = 0; __until(() => { t++; return e.data.act === 'pull'; }); R.push([name, +(t / 60).toFixed(1), +e.pos.y.toFixed(1)]); } return R; }, H);
    ok(wall.every(w => w[1] > 2.9 && w[2] === H), 'ふちの木わく・壁に突進をぶつけると、長くすきができる・落ちない', wall);
    const reset = await page.evaluate(H => { const P = PenGame.player, e = __foe(); e.damage(100, P); P.pos.set(68, 0, 21); P.vy = 0; for (let i = 0; i < 60 * 46; i++) { P.hp = 100; __tick(); } const f = __foe(); return [f !== e, f.hp, f.data.act, PenGame.solo.top]; }, H); ok(reset[0] && reset[1] === 260 && reset[2] === 'ready', '離れて45秒で はじめにもどる', reset);
    const fall = await page.evaluate(H => { const P = PenGame.player, e = __foe(); P.pos.set(74, H, 26); P.vy = 0; __until(() => e.data.act === 'walk'); e.pos.set(68, 10, 21); e.ground = false; __tick({}, 60); return [e.pos.y, e.data.act, e.ground]; }, H); ok(fall[0] === H, 'もし落ちても、天板へもどってくる', fall);
    const games = await page.evaluate(H => { const R = []; for (const [name, skill] of [['うまい', .92], ['ふつう', .65], ['へた', .3]]) for (let k = 0; k < 4; k++) { const P = __go(73.6, 26, H, 100 + k), G = PenGame; __seed(7 + k * 311 + Math.round(skill * 100)); const t0 = G.clock; let i = 0, fell = 0, low = 100; for (; i < 60 * 200 && P.alive && G.solo.running && __foe()?.alive; i++) { __tick(__bot(skill, i)); low = Math.min(low, P.hp); if (P.pos.y < H - 2) { fell++; P.pos.set(73.6, H, 26); P.vy = 0; } }
      const win = P.alive && !__foe()?.alive; if (win) { __tick({}, 80); P.pos.set(81, H, 51.6); P.vy = 0; __tick({}, 2); } R.push({ name, win, t: +(G.clock - t0).toFixed(0), hp: Math.round(P.hp), low: Math.round(low), fell, key: __keyN(), log: Object.entries(__log).filter(([k]) => /rush|spin|air|hide$|daze|stick/.test(k)).map(a => a.join('')).join(' ') }); } return R; }, H);
    for (const g of games) console.log('  ', JSON.stringify(g)); ok(games.every(g => g.win ? g.key === '1/3' : true) && games.filter(g => g.win).length >= 8, 'ロボットが12回：倒すと かごが開いて鍵が取れる・落ちた回数', games.map(g => g.fell).join());
    const again = await page.evaluate(() => { __go(); return [__foe()?.hp, __obj('dresser-cage').visible, __keyN()]; }); ok(again[0] === 260 && again[1] && again[2] === '0/3', '始め直すと元どおり', again);
  }

  if (run('climb')) {
    await page.evaluate(require('./solo-climb.js'));
    const c = await page.evaluate(() => { const P = __go(66, 44); let low = 1e9, squeeze = 0; const step = (x, z, jump) => { P.hp = 100; __tick({ move: { x, z }, jump }); if (P.pos.x > 72.05 && P.pos.y < 25.5 || P.pos.x < 66.3 && P.pos.y > .5 && !(P.pos.y > 8.4 && P.pos.y < 15)) squeeze++; }; const t0 = PenGame.clock, log = __drawers(step); return { log, t: +(PenGame.clock - t0).toFixed(1), at: __at(), squeeze }; });
    ok(c.at[1] === H && !c.squeeze, '引き出しの道を上がりきる（段ごとの 秒・やり直し）', c);
    // 出入りする引き出しの上に立ちっぱなし：タンスの中にめりこまない・壁の中で止まらない（下の段か床まで落ちる）
    const s = await page.evaluate(() => { const P = __go(66, 44), R = []; const all = []; PenGame.solo.root.traverse(o => { if (o.name === 'dresser-drawer') all.push(o); });
      for (const m of all) { const y = m.position.y; let in0 = 0; __until(() => m.position.x < 71, 900); __tick({}, 5); P.pos.set(71.2, y + 1.6, m.position.z); P.vy = 0; for (let i = 0; i < 420; i++) { P.hp = 100; __tick(); if (P.pos.x > 72.05) in0++; } R.push([+m.position.z.toFixed(1), +y.toFixed(1), +P.pos.y.toFixed(2), in0, +(P.pos.x).toFixed(2)]); } return R; });
    ok(s.length === 14 && s.every(r => r[2] <= r[1] + 1.6 && !r[3]), '引っこむ引き出しに立ちっぱなしでも、めりこまない', s);
    // 横のしかけ：はたきに当たると落ちる・外の宝箱へ行ってもどれる・落ちると痛い・はしご・柵のこわれた所で押されると下まで落ちる
    const g = await page.evaluate(() => {
      const G = PenGame, P = __go(66, 30), p = P.pos, H = [], all = [], o = {}; G.solo.root.traverse(q => { if (q.name === 'dresser-hanger') H.push(q); if (q.name === 'dresser-drawer') all.push(q); }); const at = () => p.toArray().map(v => +v.toFixed(1));
      const wait = (f, n = 900) => { let i = 0; for (; i < n && !f(); i++) __tick(); return i < n; }, board = () => { P.hp = 100; p.set(68.6, 8.7, 32.7); P.vy = 0; __tick({}, 3); let h; wait(() => h = H.find(q => Math.abs(q.position.x - 66.6) < .01 && q.position.z < 33 && q.position.z > 32.4 && q.position.y < 8.6)); p.set(h.position.x, h.position.y + .24, h.position.z); P.vy = 0; __tick({}, 2); return h; };
      let h = board(); wait(() => p.y < h.position.y - 3, 700); wait(() => P.ground, 200); __tick({}, 20); o.bar = [...at(), P.hp];
      h = board(); for (let i = 0; i < 900; i++) { const q = h.position, dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz), out = Math.abs(q.x - 61) < .01, b = 33.9 - q.z; if (out && q.z > 35.4) break; __tick({ move: { x: l > .15 ? dx / l * Math.min(1, l * 1.5) : 0, z: l > .15 ? dz / l * Math.min(1, l * 1.5) : 0 }, jump: out && b > 1.15 && b < 1.35 && P.ground }); }
      for (let i = 0; i < 60; i++) __tick({ move: { x: p.x > 57.9 ? -1 : 0, z: 0 }, jump: !i }); o.hat = at(); __tick({}, 200); wait(() => H.some(q => Math.abs(q.position.x - 61) < .01 && Math.abs(q.position.z - 35.6) < .1)); p.set(58.2, p.y, 36); for (let i = 0; i < 60; i++) __tick({ move: { x: p.x < 61 ? 1 : 0, z: 0 }, jump: !i }); o.back = at();
      P.hp = 100; p.set(69.6, 13, 24.6); P.vy = 0; __tick({}, 90); p.set(64.5, 0, 23.4); P.vy = 0; __tick({}, 60); for (let i = 0; i < 700 && !(p.y >= 12.99 && P.ground); i++) __tick({ move: { x: 1, z: 0 } }); o.ladder = at();
      o.push = [[52 / 3, 33.6, 4.7], [65 / 3, 33.6, 4.4], [65 / 3, 30, 4.4]].map(([y, z, d]) => { const m = all.find(q => Math.abs(q.position.z - z) < .1 && Math.abs(q.position.y - y) < .2); wait(() => m.position.x > 73.2); P.hp = 100; p.set(72 - d + 1.2, y + .05, z); P.vy = 0; wait(() => p.y < y - 3, 400); wait(() => P.ground, 200); __tick({}, 10); return [+(y - p.y).toFixed(1), P.hp]; }); return o; });
    ok(g.bar[1] < 3 && g.bar[3] < 100, 'ハンガー：跳ばないと はたきに当たって落ちる・痛い', g.bar); ok(g.hat[1] > 10.5 && g.back[1] > 10.5, '外の ぼうしかけ（宝箱）へ跳び移って、もどれる', [g.hat, g.back]);
    ok(g.ladder[1] === 13, '踊り場に着くと はしごが下りて、床から 13m へもどれる', g.ladder); ok(g.push.every(q => q[0] > 7 && q[1] < 100), '柵のこわれた所で押されると、下まで落ちて痛い', g.push);
    const guard = await page.evaluate(() => { const P = __go(66, 44), R = []; for (const [x, z] of [[60, 70], [85, 62], [70, 95]]) { P.pos.set(x, 6, z); P.vy = 0; __tick({}, 60); R.push([P.pos.x < 52, P.pos.y]); } P.pos.set(66, 0, 50); P.vy = 0; __tick({}, 5); R.push([P.pos.x > 60, 0]); return R; }); ok(guard.every(g => g[0]), '鍵なしで闘技場に飛びこむと、門の前へもどる', guard);
  }

  if (run('climb')) {
    // カメラ：歩く向きをなめらかに追って、近すぎ（2.2m 未満）と急な動き（1コマ .4m）を数える
    const cam = await page.evaluate(() => {
      const D = __dbg, G = PenGame, P = __go(57, 46), p = P.pos; let yaw = Math.PI / 2, last = null, n = 0, near = 0, jump = 0, at = {}, big = [];
      const look = (x, z) => { if (Math.hypot(x, z) > .1) yaw += ((Math.atan2(x, z) - yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * .05; D.setCamYaw(yaw); D.camTick(1); const q = Math.hypot(G.camera.position.x - p.x, G.camera.position.y - p.y - 1.38, G.camera.position.z - p.z), s = last === null ? 0 : Math.abs(q - last); last = q; n++; if (q < 2.2) { near++; const k = Math.floor((p.y + .3) / (26 / 6)); at[k] = (at[k] || 0) + 1; } if (s > .4) { jump++; big.push([...__at(), +s.toFixed(1), +q.toFixed(1), +P.vy.toFixed(1), +D.cam?.d?.toFixed(1)]); } };
      for (let i = 0; i < 90; i++) { __tick(); look(1, 0); } last = null; n = near = jump = 0; at = {}; big = [];
      const step = (x, z, j) => { P.hp = 100; __tick({ move: { x, z }, jump: j }); look(x, z); };
      for (const [x, z] of [[65, 46], [68.4, 42.2]]) for (let i = 0; i < 400; i++) { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); if (l < .2) break; step(dx / l, dz / l, false); }
      __drawers(step); return { near: Math.round(near / n * 100), jump, at, big }; });
    ok(cam.near <= 10 && !cam.jump, 'カメラ：近すぎ 10% まで・急に動いた 0回', cam);
  }

  if (run('shot') && only) {
    const wide = async (name, w, h, from, to, fov) => { const r = await page.evaluate(({ w, h, from, to, fov }) => { const { renderer, scene, THREE: T, solo } = PenGame, fog = scene.fog, s = renderer.getSize(new T.Vector2()), pr = renderer.getPixelRatio(), cam = new T.PerspectiveCamera(fov, w / h, .1, 260); cam.position.set(...from); cam.lookAt(...to);
      scene.fog = null; renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, cam); renderer.info.autoReset = true; const u = renderer.domElement.toDataURL(), info = [renderer.info.render.calls, renderer.info.render.triangles]; renderer.setPixelRatio(pr); renderer.setSize(s.x, s.y, false); scene.fog = fog; return [u, info]; }, { w, h, from, to, fov }); fs.writeFileSync(`${__dirname}/out/keep-${name}.png`, Buffer.from(r[0].split(',')[1], 'base64')); console.log('  ', name, '描く回数・三角形', ...r[1]); };
    const snap = async (n, free) => { const r = await page.evaluate(free => { const P = PenGame.player, e = __foe(); if (e?.alive && !free) __dbg.setLock(e); __dbg.camTick(90); const { renderer, scene, camera } = PenGame; renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, camera); renderer.info.autoReset = true; return renderer.info.render.calls; }, free); await page.waitForTimeout(150); await page.screenshot({ path: `${__dirname}/out/keep-${n}.png` }); console.log('  ', n, '描く回数', r); };
    await page.addStyleTag({ content: '#toast,#top{visibility:hidden!important}' });
    await page.evaluate(() => { __go(60, 22, 0); }); await wide('far', 1500, 1100, [44, 15, 30], [74, 13.5, 34], 56); await wide('top', 1500, 1000, [63, 41, 20], [82, 25, 41], 52);
    for (const [n, x, z, y, yaw] of [['in0', 58, 46, 0, 1.4], ['in1', 65.6, 46.5, 0, 2.6], ['in2', 68.4, 42.2, 0, Math.PI / 2], ['way1', 67.6, 25, 26 / 6, 1.2], ['way2', 68, 39, 26 / 3, 1.57], ['way3', 68.3, 33, 26 / 3, 2.9]]) { await page.evaluate(({ x, z, y, yaw }) => { const P = PenGame.player; P.pos.set(x, y, z); P.vy = 0; P.yaw = yaw; __tick({}, 6); P.yaw = yaw; __dbg.setCamYaw(yaw); __dbg.setLock(null); }, { x, z, y, yaw }); await snap(n, true); }
    await page.evaluate(H => { const P = __go(73.6, 26, H); P.yaw = .5; __tick({}, 30); }, H); await snap('start');
    await page.evaluate(() => { const e = __foe(), P = PenGame.player; e.data.next = 'rush'; P.pos.set(79, 26, 31); P.vy = 0; __until(() => { P.hp = 100; return e.data.act === 'point' && !(__pt = (window.__pt || 0) + 1) || (window.__pt || 0) > 24; }); }); await snap('rush');
    await page.evaluate(() => { const e = __foe(), P = PenGame.player; __until(() => e.data.act === 'walk'); e.data.next = 'press'; __until(() => { P.pos.set(79, 26, 32); P.vy = 0; P.hp = 100; return e.data.act === 'air'; }); __tick({}, 60); }); await snap('press');
    await page.evaluate(() => { const e = __foe(), P = PenGame.player; __until(() => { P.hp = 100; return e.data.act === 'walk'; }); e.hp = 125; P.pos.set(80, 26, 31); __until(() => { P.pos.set(80, 26, 31); P.vy = 0; P.hp = 100; return e.data.act === 'hide'; }); __tick({}, 50); }); await snap('hide');
    await page.evaluate(() => { const e = __foe(), P = PenGame.player, L = e.data.boxes(), b = L.find(q => q.data.real); __until(() => { P.hp = 100; return b.iT <= 0; }); b.hurt(10, P, false, new PenGame.THREE.Vector3(1, 0, 0), null, 1, false, null); __until(() => { e.damage(999, P); return !e.alive; }, 300); P.pos.set(80, 26, 45); P.vy = 0; P.yaw = 0; __dbg.setLock(null); __tick({}, 80); P.pos.set(79.6, 26, 46.5); P.yaw = .2; __tick({}, 1); P.yaw = .2; __dbg.setCamYaw(.2); }); await snap('key');
  }
  if (only === 'vid') {
    // ロボットの道のりを、1コマごとに画面へ出しながら録る（本当の速さになおす）
    await page.evaluate(require('./solo-climb.js')); await page.addStyleTag({ content: '#top{visibility:hidden!important}' });
    await page.evaluate(() => { const P = __go(60, 45.6); P.yaw = 1.4; __tick({}, 5); P.yaw = 1.4; __dbg.setCamYaw(1.4); __dbg.camTick(90); });
    const a = Date.now(), sim = await page.evaluate(async () => {
      const src = __drawers.toString().replace('(step = (x,z,j) => __step(1,x,z,j)) =>', 'async step =>').replace(/const (go|hop) = \(/g, 'const $1 = async (').replace('const ready = m =>', 'const ready = async m =>').replace(/\b(go|hop|ready|step)\(/g, 'await $1(').replace('[pair,pair,big,pair,big,pair].forEach((list,i) => {', 'for (const [i,list] of [pair,pair,big,pair,big,pair].entries()) {').replace(/\}\);(\s*return log)/, '}$1');
      const G = PenGame, D = __dbg, P = G.player; let yaw = 1.4, n = 0; const step = async (x, z, jump) => { P.hp = 100; __tick({ move: { x, z }, jump }); yaw += (Math.PI / 2 - .12 + .5 * -z * (Math.hypot(x, z) > .5) - yaw) * .025; D.setCamYaw(yaw); D.camTick(1); if (++n % 2 === 0) { G.renderer.render(G.scene, G.camera); await new Promise(r => requestAnimationFrame(r)); } };
      const t = G.clock; for (const [x, z] of [[65, 45.6], [68.4, 42.2]]) for (let i = 0; i < 400; i++) { const dx = x - P.pos.x, dz = z - P.pos.z, l = Math.hypot(dx, dz); if (l < .2) break; await step(dx / l, dz / l, false); }
      await (0, eval)('(' + src + ')')(step); for (let i = 0; i < 100; i++) await step(i < 25 ? 1 : 0, i < 25 ? .4 : 0, false); return G.clock - t; });
    const z = Date.now(), v = page.video(); await page.close(); const f = await v.path(), o = __dirname + '/out/keep.mp4', run = require('child_process').execFileSync;
    run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String((a - born) / 1000), '-t', String((z - a) / 1000), '-i', f, '-vf', `setpts=PTS*${(sim / ((z - a) / 1000)).toFixed(4)},fps=30`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-movflags', '+faststart', o]); fs.rmSync(__dirname + '/out/keep-vid', { recursive: true });
    run('ffmpeg', ['-y', '-loglevel', 'error', '-i', o, '-vf', 'fps=1,scale=300:-1,tile=6x6', '-frames:v', '1', __dirname + '/out/keep-frames.png']); console.log('試合の秒', sim.toFixed(1), '録った秒', ((z - a) / 1000).toFixed(1));
  }
  console.log(errs.join('\n') || 'NO ERRORS', ng ? `NG ${ng}件` : '全部合格'); if (ng || errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
