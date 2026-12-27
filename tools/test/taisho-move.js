// ダンボール大将の突進の見本（js/solo.js の addTaisho・js/trial.js の台「大将」）。argv：num（数字で確かめる。既定）・strip（コマ送りのシート out/tmove-strip.png）・vid（試合の画面の動画 out/tmove.mp4）
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process'), out = __dirname + '/out/tmove', mode = process.argv[2] || 'num';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), W = 844, H = 390;
  const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, ...(mode === 'vid' ? { recordVideo: { dir: out + '-vid', size: { width: W, height: H } } } : {}) }), t0 = Date.now(), page = await c.newPage(), errs = []; let ng = 0;
  const ok = (p, l, v = '') => { console.log(p ? 'OK' : 'NG', l, v === '' ? '' : JSON.stringify(v)); if (!p) ng++; };
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (/\[solo\.js\]|\[1人用\]/.test(m.text()) || (m.type() === 'error' && !/Failed to load|fonts/.test(m.text()))) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' })); await require('./font.js')(page);
  await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 180000 });
  await page.evaluate(() => { const G = PenGame, start = G.solo.start; G.solo.start = run => { window.__run = run; return start(run); }; });
  await page.click('#t-tap'); await page.waitForTimeout(300); await page.click('#h-solo'); await page.waitForTimeout(200); await page.click('[data-st=trial]'); await page.click('#trial-go');
  await page.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo', null, { timeout: 60000 });
  await page.evaluate(() => {
    if (true) __dbg.freeze(true);
    window.__tick = (n = 1, input) => { for (let i = 0; i < n; i++) { __dbg.step(1, input); __run.update(1 / 60, PenGame); __dbg.fx(1 / 60); } };
    window.__in = () => { PenGame.player.pos.set(0, 0, 0); __tick(2); PenGame.player.pos.set(-4.4, 0, 2.4); __tick(2); return window.__foe = PenGame.enemy.list[0]; };
    window.__until = (f, n = 900, input) => { let i = 0; for (; i < n && !f(); i++) __tick(1, input && input()); return i; };
    window.__act = a => __foe.data.act === a;
  });
  const ev = (f, a) => page.evaluate(f, a);
  if (mode === 'num') {
    const r = await ev(() => {
      const G = PenGame, P = G.player, R = {}, hit = (a, d = 10) => { const s = { pos: { x: __foe.pos.x + Math.sin(a) * 3, y: 0, z: __foe.pos.z + Math.cos(a) * 3 }, alive: true }; const V = G.THREE.Vector3, h = __foe.hp; __foe.hurt(d, Object.assign(s, { pos: new V(s.pos.x, 0, s.pos.z) }), false, new V(-Math.sin(a) * 3, 0, -Math.cos(a) * 3), null, 1, false, null); return h - __foe.hp; };
      const e = __in(); R.in = !!e && P.pos.z < -4; R.top = G.solo.top;
      __until(() => __act('walk')); __tick(5); R.front = hit(e.yaw); R.back = hit(e.yaw + Math.PI); R.side = hit(e.yaw + Math.PI / 2);
      // 1. よけない：当たる
      __until(() => __act('raise')); const c0 = G.clock, hp = P.hp; __until(() => __act('rush')); R.tell = +(G.clock - c0).toFixed(2); __until(() => __act('stick')); R.hurt = hp - P.hp;
      // 2. よける：横へ動けば当たらない・背中があく
      __until(() => __act('raise')); P.hp = 100; P.pos.set(e.pos.x + Math.sin(e.yaw) * 7, 0, e.pos.z + Math.cos(e.yaw) * 7); __until(() => __act('point') && __foe.data.act === 'point'); __until(() => __act('rush')); P.pos.x += 3.2 * Math.cos(e.yaw); P.pos.z -= 3.2 * Math.sin(e.yaw); const x0 = e.pos.clone();
      __until(() => __act('stick')); R.miss = 100 - P.hp; R.len = +x0.distanceTo(e.pos).toFixed(1); R.sFront = hit(e.yaw); R.sBack = hit(e.yaw + Math.PI); const c1 = G.clock; __until(() => __act('pull')); R.open = +(G.clock - c1).toFixed(2);
      // 3. 壁：奥の壁へ突進させると、ぶつかってはね返る
      __until(() => __act('walk')); e.pos.set(-14, 0, -20); P.hp = 100; P.pos.set(-14, 0, -26.5); __until(() => __act('rush')); P.pos.set(-8, 0, -24); __until(() => __act('stick')); const c2 = G.clock; R.wall = +e.pos.z.toFixed(1); __until(() => __act('pull')); R.wallOpen = +(G.clock - c2).toFixed(2);
      // 4. 1分ほうっておいても、体が床や壁にもぐらない
      let low = 0; for (let i = 0; i < 1800; i++) { P.hp = 100; if (i % 240 === 0) { P.pos.set(-14 + 6 * Math.sin(i), 0, -16 + 8 * Math.cos(i * 1.7)); P.vy = 0; } __tick(); if (e.pos.y < -.01 || e.pos.z < -28.1) low++; } R.low = low;
      R.live = e.alive; e.damage(999, P); __tick(90); R.dead = !e.alive; R.topEnd = G.solo.top; P.pos.set(0, 0, 0); __tick(3); return R;
    });
    console.log(JSON.stringify(r));
    ok(r.in, '台に乗ると大将の前へワープする', r.top); ok(r.front === 0 && r.back === 10 && r.side === 10, '前からは効かない・うしろと横は当たる', [r.front, r.back, r.side]);
    ok(r.tell > 1 && r.tell < 1.3, '予告は約1.1秒', r.tell); ok(r.hurt > 0, 'よけないと当たる', r.hurt); ok(r.miss === 0, '横へよけると当たらない', r.miss); ok(r.len > 11 && r.len < 16, '走る長さ', r.len);
    ok(r.sFront === 0 && r.sBack === 15 && r.open > 2.2, '盾が刺さっている間は背中が1.5倍（前は効かないまま）', [r.sFront, r.sBack, r.open]); ok(r.wallOpen > 2.9, '壁にぶつかると長くあく', [r.wall, r.wallOpen]);
    ok(!r.low && r.live && r.dead && /たおした/.test(r.topEnd), '30秒ほうっておいてもはまらない・倒せる', r.topEnd);
  }
  if (mode === 'strip') {
    const shots = await ev(() => {
      const G = PenGame, T = G.THREE, P = G.player, e = __in(), R = G.renderer, list = [], s0 = R.getSize(new T.Vector2()), pr = R.getPixelRatio(); document.body.setAttribute('data-x', 1);
      const snap = name => { const w = 480, h = 420, o = []; for (const [a, d, y, fov] of [[.62, 8.6, 2.6, 34], [Math.PI / 2, 8.6, 1.7, 34], [Math.PI, 7.4, 3.6, 46]]) { const cam = new T.PerspectiveCamera(fov, w / h, .1, 200), A = e.yaw + a; cam.position.set(e.pos.x + Math.sin(A) * d, y, e.pos.z + Math.cos(A) * d); cam.lookAt(e.pos.x, 1.75, e.pos.z); R.setPixelRatio(1); R.setSize(w, h, false); R.render(G.scene, cam); o.push(R.domElement.toDataURL('image/jpeg', .9)); } R.setPixelRatio(pr); R.setSize(s0.x, s0.y, false); list.push([name, o]); };
      const at = (act, t, name) => { __until(() => __act(act)); __tick(Math.round(t * 60)); snap(name); };
      at('walk', .5, '歩く'); at('raise', .2, 'ふり上げる 0.2秒'); at('raise', .27, 'ふり上げきる'); at('point', .1, 'ふり下ろす 0.1秒'); at('point', .22, '指す・かがむ'); at('point', .24, '足で床をかく');
      __until(() => __act('rush')); P.pos.x += 5 * Math.cos(e.yaw); P.pos.z -= 5 * Math.sin(e.yaw); __tick(5); snap('走りだし 0.1秒'); __tick(20); snap('突進'); at('skid', .16, '止まりきれない'); at('stick', .06, '盾が刺さる'); at('stick', .5, '背中があく'); at('stick', .2, '引っぱる 1'); at('stick', .55, '引っぱる 2'); at('pull', .14, '引きぬく'); at('pull', .28, 'かぶとを上げる'); at('walk', .4, '構えなおす');
      return list; });
    shots.forEach(([n, o], i) => o.forEach((u, j) => fs.writeFileSync(`${out}-${i}-${j}.jpg`, Buffer.from(u.split(',')[1], 'base64')))); fs.writeFileSync(out + '.txt', shots.map(s => s[0]).join('\n'));
    execFileSync('python3', [__dirname + '/taisho.py', 'strip']);
  }
  if (mode === 'vid') {
    // ロックして、突進を横へ回避 → うしろから3回切る。キーで動かし、画面をそのまま録る
    await ev(() => { __dbg.freeze(false); PenGame.player.pos.set(-4.4, 0, 2.4); });
    await page.waitForFunction(() => PenGame.enemy.list.length && (window.__foe = PenGame.enemy.list[0])); await page.addStyleTag({ content: '#toast{opacity:1}' });
    await page.waitForFunction(() => Math.hypot(PenGame.player.pos.x - __foe.pos.x, PenGame.player.pos.z - __foe.pos.z) < 14.5, null, { timeout: 60000 }); await page.keyboard.press('KeyL', { delay: 80 });
    const clk = () => ev(() => __dbg.clock), a = Date.now(), k0 = await clk(), act = n => page.waitForFunction(n => __foe.data.act === n, n, { timeout: 120000, polling: 16 }), wait = async s => { const k = await clk(); await page.waitForFunction(v => __dbg.clock > v, k + s, { timeout: 120000, polling: 16 }); };
    for (let i = 0; i < 2; i++) {
      await act('point'); await wait(.45); await page.keyboard.down('KeyD'); await page.keyboard.press('ShiftLeft', { delay: 60 }); await wait(.35); await page.keyboard.up('KeyD'); await act('stick');
      await page.keyboard.down('KeyW'); await page.waitForFunction(() => Math.hypot(PenGame.player.pos.x - __foe.pos.x, PenGame.player.pos.z - __foe.pos.z) < 2.6 || __foe.data.act !== 'stick', null, { timeout: 60000, polling: 16 }); await page.keyboard.up('KeyW');
      for (let j = 0; j < 4; j++) { await page.keyboard.press('KeyJ', { delay: 50 }); await wait(.3); }
      await act('walk');
    }
    await wait(.6); const z = Date.now(), k1 = await clk(); console.log('時計', (k1 - k0).toFixed(1), '本当の秒', ((z - a) / 1000).toFixed(1), 'のこりHP', await ev(() => [__foe.hp, PenGame.player.hp]));
    const v = await page.video(); await c.close(); const f = await v.path(), sp = (k1 - k0) / ((z - a) / 1000);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String((a - t0) / 1000), '-t', String((z - a) / 1000), '-i', f, '-vf', `setpts=PTS*${sp.toFixed(4)},fps=30`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', out + '.mp4']); fs.rmSync(out + '-vid', { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out + '.mp4', '-vf', 'fps=2,scale=420:-1,tile=5x6', '-frames:v', '1', out + '-frames.png']);
  }
  console.log(errs.join('\n') || 'NO ERRORS', ng ? `NG ${ng}件` : ''); if (ng || errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
