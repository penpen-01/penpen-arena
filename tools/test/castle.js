// 城の案（docs/solo-ref/castle-mock.js）を、ゲームの部屋に置いて歩いて登り、画像を撮る。argv：walk（歩くだけ）・shot（撮るだけ）・now（今の城を撮る）
// js/solo.js は書きかえない（読みこむときに buildCastle だけ差しかえる）
const PI2 = Math.PI / 2, fs = require('fs'), { chromium } = require('playwright'), { prepare } = require('./solo-room.js'), A = process.argv.slice(2), now = A.includes('now');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 844, height: 390 } }), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if ((m.type() === 'error' && !/ERR_|403/.test(m.text())) || m.text().includes('[solo.js]')) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
  if (!now) await page.route('**/js/solo.js*', r => {
    let s = fs.readFileSync(__dirname + '/../../js/solo.js', 'utf8'); const rep = (a, c) => { if (!s.includes(a)) throw Error('差しかえる所がない：' + a); s = s.replace(a, c); };
    rep('function buildCastle(G, materials) {', "function buildCastle(G, materials) { const g0 = CASTLE.group(G, 'castle'); window.__castle = castleMock(G, g0, CASTLE, boxes); return g0;");
    rep('const low = MAP.castle.tower', 'const low = MAP.castle.wall'); rep('tower:[x,z]', 'tower:[,]'), rep('const low = MAP.castle.wall', 'const x = 10.8, z = 51, low = MAP.castle.wall'); rep('[[21, 55], [20, 44]]', '[[16.5, 52.5], [22, 52.5]]');
    r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/../../docs/solo-ref/castle-mock.js', 'utf8') + '\n' + s });
  });
  if (A.includes('cost')) await page.addInitScript(() => { window.__cost = true; });   // ペンペンと鍵を置かずに、今の城と描く重さを比べる
  await prepare(page); await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
  await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go');
  await page.evaluate(() => { const G = PenGame, start = G.solo.start; __dbg.freeze(true); window.__soloSeed = 3080; G.solo.start = run => { window.__run = run; run.spawn = window.__spawn; return start(run); };
    window.__go = (x, z, y = 0) => { if (G.solo.running) G.solo.end('quit'); window.__spawn = { x, z, y, yaw: 0 }; document.querySelector('#solo-go').click(); G.enemy.clear(); for (let i = 0; i < 121; i++) { __dbg.step(1, { move: { x: 0, z: 0 } }); __run.update(1 / 60, G); } G.enemy.clear(); return G.player; };
    window.__st = (x, z) => { __dbg.step(1, { move: { x, z } }); __run.update(1 / 60, G); if (G.enemy.list.length) G.enemy.clear(); }; });
  if (!now && !A.includes('shot')) {
    const r = await page.evaluate(() => { const P = __go(7.5, 46), p = P.pos, R = []; let n = 0; for (const q of __castle.route) { let i = 0; for (; i < 900; i++) { const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz); if (l < .15) break; __st(dx / l, dz / l); n++; } R.push([q.t || '', +(n / 60).toFixed(1), p.toArray().map(v => +v.toFixed(2)), Math.abs(p.y - q.y) < .06 && i < 900]); if (i >= 900) break; } return R; });
    for (const v of r) console.log(v[3] ? 'OK' : 'NG', ...v.slice(0, 3).map(x => JSON.stringify(x))); console.log(r.length === 14 && r.every(v => v[3]) ? '床から鍵の場所まで 歩くだけで登れた' : 'NG 登れない');
  }
  if (!now && !A.includes('shot')) {   // リフトで城壁へ・ひみつの部屋へ ほふく・下へ落ちても戻れる
    const r = await page.evaluate(() => { const G = PenGame, o = {}; const wk = (P, x, z, n = 400) => { for (let i = 0; i < n; i++) { const dx = x - P.pos.x, dz = z - P.pos.z, l = Math.hypot(dx, dz); if (l < .15) return true; __st(dx / l, dz / l); } return false; }, at = P => P.pos.toArray().map(v => +v.toFixed(2));
      let P = __go(26.1, 50.5), c = 0; o.room = [ceil(26.1, 47.1)]; function ceil(x, z) { return G.col.ceilAt(x, z, 0); } for (let i = 0; i < 260 && P.pos.z > 44; i++) { __st(0, -1); if (P.crawl) c++; } o.room.push(at(P), c > 5, wk(P, 26.1, 50.5));
      P = __go(13.5, 51, 6); const lift = G.solo.root.getObjectByName('high-lift'); let i = 0; for (; i < 4000 && !(lift.position.x > 10.7 && i > 5); i++) __st(0, 0); o.board = wk(P, 10.8, 51, 90); let hi = 0; for (i = 0; i < 2400 && lift.position.x > -22.1; i++) { __st(0, 0); hi = Math.max(hi, P.pos.y); } o.up = at(P); for (i = 0; i < 2400 && lift.position.x < 10.79; i++) __st(0, 0); o.back = [wk(P, 13.6, 51, 90), at(P)]; o.gate = wk(P, 13.9, 46) && wk(P, 13.9, 38); o.north = at(P); return o; });
    console.log(r.room[0] === 1.2 && r.room[2] && r.room[3] && r.room[1][2] < 44.1 ? 'OK' : 'NG', 'ひみつの部屋へ ほふくで入って出られる', JSON.stringify(r.room)); console.log(r.board && r.up[1] > 29.5 && r.back[0] && r.back[1][1] === 6 && r.gate ? 'OK' : 'NG', 'リフトで 城壁 ↔ テラス、門の上を通って北の壁へ', JSON.stringify(r));
  }
  if (!now && !A.includes('shot')) {   // 城壁の上を1周・いろいろな所に置いて、はまって出られない所がないか
    const r = await page.evaluate(() => { const G = PenGame, P = __go(13.5, 51, 6), p = P.pos, bad = []; let n = 0, t = 0, loop = true;
      for (const [x, z] of [[14.1, 51], [14.1, 38.1], [31.9, 38.1], [31.9, 55.9], [14.1, 55.9], [14.1, 51]]) { let i = 0; for (; i < 500; i++) { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); if (l < .15) break; __st(dx / l, dz / l); t++; } if (i >= 500 || Math.abs(p.y - 6) > .05) loop = [x, z, p.toArray()]; }
      const st = (x, z, jump) => __dbg.step(1, { move: { x, z }, jump });
      for (let x = 11.5; x <= 34.5; x += .75) for (let z = 35.5; z <= 58.5; z += .75) { const seen = new Set(); for (const y of [0, 6, 11.4, 19, 30]) { const g = G.col.groundAt(x, z, y + .3); if (seen.has(g) || G.col.ceilAt(x, z, g) - g < 1.7) continue; seen.add(g); n++; let ok = false;
        for (let k = 0; k < 8 && !ok; k++) { p.set(x, g + .01, z); P.vy = 0; P.ground = true; const a = k * Math.PI / 4; for (let i = 0; i < 45 && !ok; i++) { st(Math.sin(a), Math.cos(a), i === 2); if (Math.hypot(p.x - x, p.z - z) > 1.6) ok = true; } } if (!ok) bad.push([x, z, +g.toFixed(2)]); } }
      return { loop, t: +(t / 60).toFixed(1), n, bad }; });
    console.log(r.loop === true ? 'OK' : 'NG', '城壁の上を1周できる', r.t + '秒', JSON.stringify(r.loop)); console.log(r.bad.length ? 'NG' : 'OK', `はまって出られない所 ${r.bad.length}（${r.n}か所に置いた）`, JSON.stringify(r.bad.slice(0, 12)));
  }
  if (!A.includes('walk')) {
    const views = JSON.parse(process.env.VIEWS || 'null') || [['main', 1600, 1200, [-9, 27, 83], [22.8, 12.6, 47], 46], ['nw', 1600, 1000, [4, 17, 15.5], [22.8, 11.5, 47], 58], ['top', 1200, 1200, null, null, 34]];
    for (const [name, w, h, from, to, fov] of views) {
      const url = await page.evaluate(({ w, h, from, to, fov, first }) => { const G = PenGame, { renderer, scene, THREE: T } = G; if (first) { const P = __go(-16.5, 37), lift = G.solo.root.getObjectByName('high-lift'); for (let i = 0; i < 3000 && lift.position.x > -15; i++) __st(0, 0); if (window.__castle && !window.__cost) { const k = G.solo.root.getObjectByName('shelf-key').clone(), q = __castle.key; k.name = 'castle-key'; k.visible = true; k.position.set(q.x, q.h + 1.3, q.z); G.solo.root.add(k); k.rotation.y = -Math.PI / 4; P.pos.set(23, .2, 60.4); P.yaw = -.5; __st(0, 0); } } __dbg.fx(2); const fog = scene.fog; let cam; if (from) { cam = new T.PerspectiveCamera(fov, w / h, .1, 260); cam.position.set(...from); cam.lookAt(...to); } else { cam = new T.OrthographicCamera(-fov / 2, fov / 2, fov / 2 * h / w, -fov / 2 * h / w, .1, 200); cam.near = 69.4; cam.updateProjectionMatrix(); cam.position.set(23, 90, 47); cam.up.set(0, 0, -1); cam.lookAt(23, 0, 47); }
        scene.fog = null; const s = renderer.getSize(new T.Vector2()), pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, h, false); const root = G.solo.root, hid = []; root.traverse(o => { if (o.name && /arrow|crown|exit/.test(o.name) && o.visible) { hid.push(o); o.visible = false; } }); renderer.render(scene, cam); const u = renderer.domElement.toDataURL(), info = [renderer.info.render.calls, renderer.info.render.triangles]; cam.updateMatrixWorld(); const mk = {}; for (const [k, ...p] of [['門', 11.9, 4.7, 46], ['南の門', 23, 4.7, 58.1], ['塔', 14.3, 12.5, 55.7], ['中庭', 18.5, 0, 51.5], ['階段A', 20.2, 3, 43.2], ['城壁', 25.6, 6, 37.9], ['城壁2', 14, 6, 41.4], ['階段B', 27.4, 9, 48.7], ['見晴らし台', 23.4, 12, 44.6], ['階段C', 25.6, 14.5, 40.5], ['階段C2', 28.6, 17, 38.3], ['鍵', 28.6, 20.6, 41.4], ['屋根', 28.6, 26, 41.4], ['リフト', 12.6, 6.2, 51], ['ドミノ', 33.4, 6.2, 46], ['ひみつ', 26.1, 1, 47.7]]) { const v = new T.Vector3(...p).project(cam); mk[k] = [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h].map(Math.round); } if (window.__castle) mk.route = __castle.route.map(q => { const v = new T.Vector3(q.x, q.y, q.z).project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h].map(Math.round); }); hid.forEach(o => o.visible = true); renderer.setPixelRatio(pr); renderer.setSize(s.x, s.y, false); scene.fog = fog; return [u, info, mk]; }, { w, h, from, to, fov, first: name === views[0][0] });
      fs.writeFileSync(`${__dirname}/out/castle-${now ? 'now-' : ''}${name}.png`, Buffer.from(url[0].split(',')[1], 'base64')); console.log(name, '描く回数', ...url[1]); fs.writeFileSync(`${__dirname}/out/castle-${now ? 'now-' : ''}${name}.json`, JSON.stringify(url[2]));
    }
  }
  if (!now && !A.includes('walk')) {   // 試合のカメラ（HUD は消す）
    await page.addStyleTag({ content: '.ui,.btn,#joy,#slots,#solo-key,#toast,#labels{visibility:hidden!important}' });
    for (const [name, x, z, y, yaw] of [['g-gate', 5, 46, 0, PI2], ['g-yard', 21.2, 51.2, 0, Math.PI * .86], ['g-wall', 22.5, 38, 6, PI2], ['g-deck', 23.6, 45.6, 11.4, Math.PI * .72], ['g-tower', 27.5, 38.3, 16.6, PI2], ['g-key', 31.7, 40.3, 18.7, -PI2 * .93]]) {
      await page.evaluate(({ x, z, y, yaw }) => { const P = PenGame.player; PenGame.enemy.clear(); P.pos.set(x, y, z); P.vy = 0; P.yaw = yaw; for (let i = 0; i < 6; i++) __st(0, 0); __dbg.setCamYaw(yaw); __dbg.camTick(120); __dbg.fx(2); const { renderer, scene, camera } = PenGame; renderer.render(scene, camera); }, { x, z, y, yaw }); await page.screenshot({ path: `${__dirname}/out/castle-${name}.png` });
    }
  }
  console.log(errs.join('\n') || 'NO ERRORS'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
