// 1人用の城（js/solo.js の buildCastle・buildGarrison・buildLift）。argv：walk（歩く・ひみつの部屋・リフト・はまる所）・fight（隊長の戦い。ロボットが12回あそぶ）・shot（画像 out/castle-*.png）。cam（カメラの揺れを測る。急に動いた 0回・近すぎ（頭から 2.2m より近い）10% までが合格）。なし＝cam のほか全部
const PI2 = Math.PI / 2, fs = require('fs'), { chromium } = require('playwright'), { prepare } = require('./solo-room.js');
const only = process.argv.slice(2).find(a => /^(walk|fight|shot|cam)$/.test(a)), run = k => !only || only === k;
let ng = 0; const ok = (v, name, info) => { if (!v) ng++; console.log(v ? 'OK' : 'NG', name, info === undefined ? '' : JSON.stringify(info).slice(0, 420)); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: only === 'walk' ? 1 : 2 }), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if ((m.type() === 'error' && !/ERR_|403/.test(m.text())) || m.text().includes('[solo.js]')) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
  await prepare(page); await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
  await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go');
  await page.evaluate(() => {
    const G = PenGame, D = __dbg, start = G.solo.start; D.freeze(true); G.solo.start = run => { window.__run = run; run.spawn = window.__spawn; return start(run); };
    // 1コマ：peace なら敵を消しながら（＝隊長たちも倒れたことになり、塔の階段が出る）
    window.__tick = (inp, peace = true) => { D.step(1, inp || {}); __run.update(1 / 60, G); if (peace && G.enemy.list.length) G.enemy.clear(); };
    window.__go = (x, z, y = 0, peace = true, seed = 3080) => { if (G.solo.running) G.solo.end('quit'); window.__soloSeed = seed; window.__spawn = peace ? { x, z, y, yaw: 0 } : { x: -24, z: 0, y: 0, yaw: 0 }; document.querySelector('#solo-go').click(); for (const e of [...G.enemy.list]) e.damage(100); for (let i = 0; i < 125; i++) __tick({}, true); G.player.pos.set(x, y, z); G.player.vy = 0; for (let i = 0; i < 3; i++) __tick({}, peace); return G.player; };
    window.__to = (x, z, n = 500, peace = true) => { const p = G.player.pos; for (let i = 0; i < n; i++) { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); if (l < .15) return true; __tick({ move: { x: dx / l, z: dz / l } }, peace); } return false; };
    window.__at = () => G.player.pos.toArray().map(v => +v.toFixed(2)); window.__obj = n => G.solo.root.getObjectByName(n); window.__keyN = () => document.querySelector('#solo-key')?.textContent;
    window.__teeth = () => G.col.list.filter(c => Math.abs(c.lo - 11.4) < .01 && Math.abs(c.h - 12.45) < .01).length;       // ふちに残っているぎざぎざの数
    window.__stairs = () => G.col.groundAt(31.3, 34, 30) > 13;                                                            // 塔の階段が出ているか
    window.__cap = () => G.enemy.list.find(e => e.name === 'みはりの たいちょう'); window.__mobs = () => G.enemy.list.filter(e => e.name !== 'みはりの たいちょう' && e.alive && e.pos.y > 10 && e.pos.x > 19 && e.pos.x < 37);
  });

  if (run('walk')) {
    const route = await page.evaluate(() => {
      const P = __go(7.5, 46), t0 = PenGame.clock, R = []; let wait = 0;
      for (const [name, x, z, y] of [['門', 17, 46, 0], ['', 17.6, 49.2, 0], ['階段の下', 20.3, 48.6, 0], ['城壁', 20.3, 38.3, 6], ['', 31.7, 38.3, 6], ['次の階段', 31.8, 51.9, 6], ['', 21.3, 51.9, 11.4], ['見晴らし台', 21.3, 48.4, 11.4], ['', 31.3, 39.6, 11.4],
        ['塔の階段', 31.3, 32.3, 15.2], ['', 37.6, 32.3, 18.31], ['', 37.6, 35.5, 18.65], ['鍵', 34.5, 35.5, 19]]) {
        const good = __to(x, z); R.push([name, +(PenGame.clock - t0 - wait).toFixed(1), __at(), good && Math.abs(P.pos.y - y) < .06]); if (!good) break;
        if (name === '見晴らし台') { const t = PenGame.clock; for (let i = 0; i < 200 && !__stairs(); i++) __tick(); for (let i = 0; i < 40; i++) __tick(); wait = PenGame.clock - t; }
      }
      __tick(); return { R, key: __keyN(), seen: __obj('castle-key').visible };
    });
    ok(route.R.length === 13 && route.R.every(r => r[3]) && route.key === '1/3' && !route.seen, '門から鍵まで歩くだけで登れて、鍵が取れる', route.R.map(r => r[0] + r[1]).join(' ') + ' ' + route.key);
    if (route.R.some(r => !r[3])) console.log(JSON.stringify(route.R));
    const hall = await page.evaluate(() => { const P = __go(26.1, 50.5); let crawl = 0; for (let i = 0; i < 260 && P.pos.z > 44; i++) { __tick({ move: { x: 0, z: -1 } }); if (P.crawl) crawl++; } return [PenGame.col.ceilAt(26.1, 47.1, 0), __at(), crawl > 5, __to(26.1, 50.5)]; });
    ok(hall[0] === 1.2 && hall[1][2] < 44.1 && hall[2] && hall[3], 'ひみつの部屋へ ほふくで入って出られる', hall);
    const chest = await page.evaluate(() => { const G = PenGame, C = __dbg.COOL, got = [], g0 = C.gain; const own = {...__dbg.save.ice.own}; __dbg.save.ice.own = {}; __go(31.7, 50, 6); const p0 = G.loot.peso, n0 = G.loot.found; __to(31.7, 55.7); for (let i = 0; i < 130; i++) __tick(); if (C.open) C.close(); const one = G.loot.found - n0; __to(31.7, 52); __to(31.7, 55.7); for (let i = 0; i < 60; i++) __tick(); return [one, G.loot.found - n0]; });
    ok(chest.join() === '1,1', '南東の塔の宝箱は一度だけ（はじめの1つは冷凍アイテム）', chest);
    const lift = await page.evaluate(() => {
      const G = PenGame, P = __go(13.6, 51, 6), o = {}, m = __obj('high-lift'), wait = (f, n = 4000) => { let i = 0; for (; i < n && !f(); i++) __tick(); return i; }, top = () => m.position.x < -22.19, low = () => m.position.x > 10.79;
      const ride = () => { P.pos.set(24, 6, 38); P.vy = 0; wait(top); P.pos.set(-22.2, 30, 63); P.vy = 0; wait(low); };
      wait(() => false, 600); o.stay = top(); o.hint = G.solo.top; ride(); o.down = __at(); o.off = __to(13.6, 51, 90); o.y = P.pos.y; o.hop = [];
      // もどっていくリフトに、いろいろな時に跳び乗る。上へは運ばれない
      for (let t = 0; t <= 60; t += 6) { ride(); __to(15.4, 51, 120); wait(() => !low(), 300); for (let i = 0; i < t; i++) __tick(); let hi = 0; for (let i = 0; i < 900 && P.pos.y > 3; i++) { const X = m.position.x; __tick({ move: { x: P.pos.x > X + .3 ? -1 : P.pos.x < X - .3 ? 1 : 0, z: 0 }, jump: P.pos.x < 13.2 && P.ground && i % 20 === 0, dodge: P.pos.x < 12.7 && i % 40 === 9 }); hi = Math.max(hi, P.pos.y); } o.hop.push(+hi.toFixed(1)); }
      return o;
    });
    ok(lift.stay && lift.down[1] === 6 && lift.off && lift.y === 6 && lift.hop.every(h => h > 5 && h < 16) && lift.hint === 'リフトは うえから のる', 'リフトは テラス → 城壁の一方通行。もどるリフトに跳び乗っても上へ行けない', lift);
    // 塔の上から走って跳ぶ：闘技場の囲い（高さ 10m。塔から約28m）を越えられない
    const leap = await page.evaluate(() => { const P = __go(34.5, 35.5, 19), p = P.pos, R = []; let far = 0, over = false; for (const a of [.45, .6, .75, .9]) for (const dodge of [4, 14, 28]) { p.set(33.8, 19, 34.2); P.vy = 0; P.sta = P.maxSta || 100; let t = -1; for (let i = 0; i < 260; i++) { const jump = t < 0 && P.ground && (p.z > 36.2 || p.x > 36); if (jump) t = i; __tick({ move: { x: Math.sin(a), z: Math.cos(a) }, run: true, dash: true, jump, dodge: t >= 0 && i === t + dodge }); if (p.y >= 10) far = Math.max(far, Math.hypot(p.x - 34.5, p.z - 35.5)); if (p.x > 51 && p.z > 59) over = true; if (t >= 0 && i > t + 10 && P.ground) break; } R.push([p.x, p.y, p.z].map(Math.round).join()); } return { far: +far.toFixed(1), over, R }; });
    ok(!leap.over && leap.far > 6 && leap.far < 22 && leap.R.every(r => +r.split(',')[1] < 10), '塔の上から跳んでも、闘技場の囲いを越えられない', leap);
    const free = await page.evaluate(() => {
      const G = PenGame, P = __go(21.3, 48, 11.4), p = P.pos, bad = []; let n = 0; for (let i = 0; i < 260; i++) __tick();
      p.set(14.1, 6, 51); P.vy = 0; const loop = [[14.1, 38.3], [31.8, 38.3], [31.8, 55.9], [14.1, 55.9], [14.1, 51]].every(([x, z]) => __to(x, z) && Math.abs(p.y - 6) < .05);
      for (let x = 11.5; x <= 39; x += .75) for (let z = 31; z <= 58.5; z += .75) { const seen = new Set(); for (const y of [0, 6, 11.4, 15, 19, 30]) { const g = G.col.groundAt(x, z, y + .3); if (seen.has(g) || G.col.ceilAt(x, z, g) - g < 1.7) continue; seen.add(g); n++; let out = false;
        for (let k = 0; k < 8 && !out; k++) { p.set(x, g + .01, z); P.vy = 0; P.ground = true; for (let i = 0; i < 45 && !out; i++) { __dbg.step(1, { move: { x: Math.sin(k * Math.PI / 4), z: Math.cos(k * Math.PI / 4) }, jump: i === 2 }); if (Math.hypot(p.x - x, p.z - z) > 1.6) out = true; } } if (!out) bad.push([x, z, +g.toFixed(2)]); } }
      return { loop, n, bad: bad.slice(0, 8), stairs: __stairs() }; });
    ok(free.loop && free.stairs && !free.bad.length, '城壁の上を1周できる・はまって出られない所がない', free);
  }

  if (run('fight') || run('shot')) await page.evaluate(() => {
    // ロボット：目を回した隊長 → 近い手下 → 隊長 の順にねらう。skill は突進と回転をよける割合
    let rnd = 1, dec, dodge, n = 0, act; const rr = () => (rnd = rnd * 16807 % 2147483647) / 2147483647;
    window.__log = { rush: 0, crash: 0, fell: 0 }; window.__seed = v => { rnd = v; dec = act = null; Object.assign(__log, { rush: 0, crash: 0, fell: 0 }); };
    window.__bot = skill => {
      const P = PenGame.player, p = P.pos, c = __cap(), d = c?.data, inp = { move: { x: 0, z: 0 } };
      if (d && d.act !== act) { act = d.act; if (act === 'rush') __log.rush++; if (act === 'dizzy') __log.crash++; if (act === 'back') __log.fell++; }
      let t = d?.act === 'dizzy' && c.alive ? c : __mobs().sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0] || (c?.alive ? c : null); if (!t) return inp;
      if (c?.alive) {
        const cx = p.x - c.pos.x, cz = p.z - c.pos.z, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), side = cx * fz - cz * fx, ahead = cx * fx + cz * fz, l = Math.hypot(cx, cz) || 1, id = d.act + __log.rush + Math.round(c.hp);
        const line = (d.act === 'rush' || (d.act === 'wind' && d.t < .45)) && ahead > -1 && Math.abs(side) < 2.2, spin = d.act === 'spinWind' && l < 4.2;
        if (line || spin) { if (dec !== id) { dec = id; dodge = rr() < skill; } if (dodge) { const k = side >= 0 ? 1 : -1; inp.move = spin ? { x: cx / l, z: cz / l } : { x: fz * k, z: -fx * k }; if ((spin && d.t < .2) || (d.act === 'rush' && ahead < 5)) inp.dodge = true; return inp; } }
      }
      const dx = t.pos.x - p.x, dz = t.pos.z - p.z, l = Math.hypot(dx, dz) || 1, k = l > 1.3 + t.r ? 1 : .1; inp.move = { x: dx / l * k, z: dz / l * k }; if (k < 1 && ++n % 14 === 0) inp.attack = true; return inp; };
  });
  if (run('fight')) {
    const before = await page.evaluate(() => {
      const G = PenGame, P = __go(21.3, 53, 11.4, false), o = {}, hit = e => { const hp = e.hp; __dbg.applyHit(e, 20, P, G.util.V3(0, 0, 1), null, 1); return hp - e.hp; }; for (let i = 0; i < 60; i++) __tick({}, false);
      o.list = [__cap()?.name, __mobs().length, __stairs(), __teeth()]; o.guard = [hit(__cap()), hit(__mobs()[0])];
      let n = 0; for (let x = 19.2; x < 36.2; x += .25) for (let z = 33.8; z < 53; z += .25) if (Math.abs(G.col.groundAt(x, z, 11.7) - 11.4) < .05 && G.col.ceilAt(x, z, 11.4) > 13) n++; o.area = Math.round(n / 16);
      P.pos.set(34.5, 19, 35.5); P.vy = 0; for (let i = 0; i < 30; i++) __tick({}, false); o.key = [__keyN(), __obj('castle-key').visible];
      P.pos.set(21.3, 11.4, 48); P.vy = 0; for (let i = 0; i < 10; i++) __tick({}, false); o.top = G.solo.top; o.hit = hit(__cap()); return o; });
    ok(before.list.join() === `みはりの たいちょう,2,false,${before.list[3]}` && before.list[3] > 20 && before.guard.join() === '0,0' && before.key.join() === '0/3,true' && before.top === 'みはりの たいちょうを たおそう' && before.hit > 0, '始まる前：隊長と砲兵2・階段は出ていない・当てても効かない・鍵は取れない。台に乗ると始まる', before);
    ok(before.area >= 230, '戦える広さ（m²）', before.area);
    const reset = await page.evaluate(() => { const P = PenGame.player, c = __cap(); c.damage(150, P); for (let i = 0; i < 120; i++) __tick({}, false); const called = __mobs().map(e => e.name); P.pos.set(16, 0, 52); P.vy = 0; for (let i = 0; i < 60 * 21; i++) { P.pos.set(16, 0, 60); P.hp = 100; __tick({}, false); } return { called, hp: __cap().hp, mobs: __mobs().length, teeth: __teeth(), top: PenGame.solo.top }; });
    ok(reset.called.filter(n => n === 'ダンボール兵').length === 2 && reset.hp === 220 && reset.mobs === 2 && reset.teeth === before.list[3], '半分で兵を2人よぶ・台を離れて20秒ではじめにもどる', reset);
    const fall = await page.evaluate(() => { const P = PenGame.player; P.pos.set(21.3, 11.4, 48); P.vy = 0; for (let i = 0; i < 10; i++) __tick({}, false); const c = __cap(), m = __mobs()[0], hp = c.hp; c.pos.set(17.5, 11, 45); c.ground = false; m.pos.set(17.5, 11, 48); m.ground = false; for (let i = 0; i < 40; i++) { P.pos.set(21.3, 11.4, 48); __tick({}, false); } const low = c.hp; for (let i = 0; i < 160; i++) { P.pos.set(21.3, 11.4, 48); __tick({}, false); } return { lost: hp - low, dead: !m.alive, back: c.pos.y >= 11.4 && c.ground }; });
    ok(fall.lost === 80 && fall.dead && fall.back, '落とすと 隊長は大ダメージで もどってくる・手下は一撃', fall);
    const games = await page.evaluate(() => { const R = []; for (const [name, skill] of [['うまい', .92], ['ふつう', .65], ['へた', .3]]) for (let k = 0; k < 4; k++) { const P = __go(21.3, 50.5, 11.4, false, 100 + k); __seed(7 + k * 311 + Math.round(skill * 100)); const by = {}, hurt = P.hurt; P.hurt = function (d, src, ...r) { const hp = P.hp, v = hurt.call(P, d, src, ...r), n = src?.name || '?'; by[n] = Math.round((by[n] || 0) + hp - P.hp); return v; }; const t0 = PenGame.clock, all = __teeth(); let i = 0, fell = 0, back = 0; for (; i < 60 * 150 && !__stairs() && P.alive && PenGame.solo.running; i++) { let inp = i < 30 ? { move: { x: 0, z: -1 } } : __bot(skill); if (P.pos.y < 11) { inp = {}; if (!back) { fell++; back = 480; } if (--back === 0) { P.pos.set(21.3, 11.4, 49.5); P.vy = 0; } } else back = 0; __tick(inp, false); } R.push({ name, win: __stairs(), t: +(PenGame.clock - t0).toFixed(0), hp: Math.round(P.hp), fell, broke: all - __teeth(), ...__log, by }); delete P.hurt; } return R; });
    for (const g of games) console.log('  ', JSON.stringify(g));
    ok(games.filter(g => g.win).length >= 10 && games.every(g => g.crash > 0 && g.broke > 0), 'ロボットが12回：10回以上勝てる（弾はよけず、ガードもしない）。突進は毎回どこかで ふちにぶつかって、ぎざぎざが飛ぶ');
    const again = await page.evaluate(() => { __go(21.3, 53, 11.4, false); for (let i = 0; i < 20; i++) __tick({}, false); return [__cap().hp, __mobs().length, __stairs(), __teeth(), __keyN() ?? '']; });
    ok(again[0] === 220 && again[1] === 2 && !again[2] && again[3] === before.list[3], '始め直すと元どおり', again);
  }

  if (run('shot')) {
    // 遠くからの絵：main・nw・top・over（戦いのとちゅう）。描く回数は、影こみ
    const wide = async (name, w, h, from, to, fov) => { const r = await page.evaluate(({ w, h, from, to, fov }) => { const { renderer, scene, THREE: T, solo } = PenGame, fog = scene.fog, s = renderer.getSize(new T.Vector2()), pr = renderer.getPixelRatio(), hid = []; let cam; if (from) { cam = new T.PerspectiveCamera(fov, w / h, .1, 260); cam.position.set(...from); cam.lookAt(...to); } else { cam = new T.OrthographicCamera(-fov / 2, fov / 2, fov / 2 * h / w, -fov / 2 * h / w, 69.4, 200); cam.position.set(23, 90, 47); cam.up.set(0, 0, -1); cam.lookAt(23, 0, 47); }
      scene.fog = null; solo.root.traverse(o => { if (/arrow|crown|exit|warning$/.test(o.name) && o.visible && !(o.name === 'warning')) { hid.push(o); o.visible = false; } }); renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, cam); renderer.info.autoReset = true; const u = renderer.domElement.toDataURL(), info = [renderer.info.render.calls, renderer.info.render.triangles]; hid.forEach(o => o.visible = true); renderer.setPixelRatio(pr); renderer.setSize(s.x, s.y, false); scene.fog = fog; return [u, info]; }, { w, h, from, to, fov }); fs.writeFileSync(`${__dirname}/out/castle-${name}.png`, Buffer.from(r[0].split(',')[1], 'base64')); console.log('  ', name, '描く回数・三角形', ...r[1]); };
    const snap = async n => { await page.evaluate(() => { __dbg.camTick(90); __dbg.fx(2); const { renderer, scene, camera } = PenGame; renderer.render(scene, camera); }); await page.screenshot({ path: `${__dirname}/out/castle-${n}.png` }); };
    await page.evaluate(() => { const P = __go(21.3, 48, 11.4); for (let i = 0; i < 260; i++) __tick(); P.pos.set(23, .2, 60.4); P.vy = 0; P.yaw = -.5; __tick(); __dbg.fx(2); });
    await wide('main', 1600, 1200, [-9, 27, 83], [22.8, 12.6, 47], 46); await wide('nw', 1600, 1000, [4, 17, 15.5], [22.8, 11.5, 47], 58); await wide('top', 1200, 1200, null, null, 34);
    await page.addStyleTag({ content: '#joy,#slots,#toast,#top{visibility:hidden!important}' });
    for (const [name, x, z, y, yaw] of [['g-gate', 5, 46, 0, PI2], ['g-yard', 21.2, 51.2, 0, Math.PI * .86], ['g-wall', 25, 38.2, 6, PI2], ['g-tower', 31.2, 37.2, 13.5, Math.PI * .97], ['g-key', 37.4, 35.7, 18.7, -PI2]]) { await page.evaluate(({ x, z, y, yaw }) => { const P = PenGame.player; P.pos.set(x, y, z); P.vy = 0; P.yaw = yaw; for (let i = 0; i < 4; i++) __tick(); P.yaw = yaw; __dbg.setCamYaw(yaw); }, { x, z, y, yaw }); await snap(name); }
    // 戦い：始まり・突進の予告・ぶつかって目を回した・仲間をよんだ・階段が出てくる
    const until = (cond, n = 1500) => page.evaluate(({ cond, n }) => { const f = new Function('c', 'P', 'return ' + cond); let i = 0; for (; i < n && !f(__cap(), PenGame.player); i++) { const P = PenGame.player; if (P.pos.y < 11) { P.pos.set(22, 11.4, 48.5); P.vy = 0; } __tick(__bot(1), false); } return i; }, { cond, n });
    const face = (n, code = '') => page.evaluate(code => { const P = PenGame.player, c = __cap(); if (code) new Function('c', 'P', code)(c, P); const a = Math.atan2(c.pos.x - P.pos.x, c.pos.z - P.pos.z); P.yaw = a; __dbg.step(1, {}); P.yaw = a; __dbg.setCamYaw(a); }, code).then(() => snap(n));
    await page.evaluate(() => { __go(21.3, 48, 11.4, false, 101); __seed(5); for (let i = 0; i < 40; i++) __tick({ move: { x: .3, z: -1 } }, false); }); await face('f-start');
    await until("c.data.act === 'wind' && c.data.t < .3 && Math.hypot(P.pos.x - c.pos.x, P.pos.z - c.pos.z) < 10"); await face('f-rush'); await wide('f-over', 1600, 1000, [9, 27, 62], [26.6, 10.6, 44.4], 44);
    await until("c.data.act === 'dizzy' && c.data.t < 2.05"); await face('f-dizzy', "const a = Math.atan2(26 - c.pos.x, 45 - c.pos.z); P.pos.set(c.pos.x + 3.4 * Math.sin(a), 11.4, c.pos.z + 3.4 * Math.cos(a)); P.vy = 0;");
    await until("__mobs().filter(m => m.name === 'ダンボール兵' && m.ground).length > 1"); await face('f-call'); await page.evaluate(() => { for (const e of [...PenGame.enemy.list]) e.damage(999, PenGame.player); const P = PenGame.player; P.pos.set(24, 11.4, 47.5); P.vy = 0; for (let i = 0; i < 70; i++) __tick({}, false); P.yaw = 2.62; __dbg.setCamYaw(2.62); }); await snap('f-stairs');
  }
  if (only === 'cam') {
    // 歩く向きをなめらかに追うカメラで、頭からの距離を毎コマ測る。1コマに .4m より動いたら「急に動いた」
    const cam = await page.evaluate(() => {
      const D = __dbg, G = PenGame, p = __go(7.5, 46).pos, R = []; let yaw = 0;
      const seg = (name, at, pts) => {
        if (at) { p.set(...at); G.player.vy = 0; } yaw = Math.atan2(pts[0][0] - p.x, pts[0][1] - p.z); for (let i = 0; i < 40; i++) { __tick(); D.setCamYaw(yaw); D.camTick(1); }
        let last = null, lv = null, n = 0, near = 0, jump = 0, big = 0, sw = 0, see = 0;
        for (const [x, z] of pts) for (let i = 0; i < 300; i++) { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); if (l < .2) break; __tick({ move: { x: dx / l, z: dz / l } }); yaw += ((Math.atan2(dx, dz) - yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * .05; D.setCamYaw(yaw); D.camTick(1);
          const q = Math.hypot(G.camera.position.x - p.x, G.camera.position.y - p.y - 1.38, G.camera.position.z - p.z), s = last === null ? 0 : Math.abs(q - last); v = G.camera.position.clone().sub(p); if (lv) sw = Math.max(sw, v.distanceTo(lv)); lv = v; if (D.SEE && D.SEE.k > .5) see++; n++; if (q < 2.2) near++; if (s > .4) jump++; big = Math.max(big, s); last = q; }
        R.push({ near: Math.round(near / n * 100), jump, text: `${name}：近すぎ ${Math.round(near / n * 100)}%・急に動いた ${jump}回・1コマの最大 ${big.toFixed(2)}m（向きも入れて ${sw.toFixed(2)}m）・透かした ${Math.round(see / n * 100)}%` }); };
      seg('床の道（くらべる用）', [40, 0, 12], [[52, 12], [52, 30]]); seg('城 門→階段', [7.5, 0, 46], [[17, 46], [17.6, 49.2], [20.3, 48.6], [20.3, 38.3]]); seg('城壁の上', null, [[31.7, 38.3], [31.8, 51.9]]);
      p.set(21.3, 11.4, 48); for (let i = 0; i < 230; i++) __tick(); seg('塔の階段', [31.3, 11.4, 39.2], [[31.3, 32.3], [37.6, 32.3], [37.6, 35.5], [34.5, 35.5]]);
      seg('ひみつの部屋', [26.1, 0, 45], [[24, 42], [28.5, 42], [26.1, 45]]); seg('ベッドの下（入る→宝箱→出る）', [66, 0, 23], [[66, 15], [65, 8], [71, 8], [65, 8], [66, 15], [66, 23]]); seg('机の下', [-8, 0, 2], [[0, 2], [0, 7], [-7, 7]]);
      return R; });
    cam.forEach(l => ok(!l.jump && l.near <= 10, l.text));
  }
  console.log(errs.join('\n') || 'NO ERRORS', ng ? `NG ${ng}件` : '全部合格'); if (ng || errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
