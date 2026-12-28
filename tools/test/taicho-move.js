// 城の番人「みはりの たいちょう」の動き（js/solo.js の drumMotion）。argv：strip（コマ送りのシート out/tcmove-strip.png。うしろに roll・hit・call・walk・back・die で1つだけ）・vid（試合の画面の動画 out/tcmove.mp4）
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process'), { prepare } = require('./solo-room.js');
const mode = process.argv[2] || 'strip', only = process.argv[3], out = __dirname + '/out/tcmove', W = 844, H = 390;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, ...(mode === 'vid' ? { recordVideo: { dir: out + '-vid', size: { width: W, height: H } } } : {}) }), t0 = Date.now(), page = await c.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.text().includes('[solo.js]')) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
  await prepare(page); await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 180000 });
  await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go');
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => {
    const G = PenGame, D = __dbg, start = G.solo.start; D.freeze(true); G.solo.start = run => { window.__run = run; run.spawn = { x: -24, z: 0, y: 0, yaw: 0 }; return start(run); };
    window.__tick = inp => { D.step(1, inp || {}); __run.update(1 / 60, G); }; window.__cap = () => G.enemy.list.find(e => e.name === 'みはりの たいちょう');
    window.__soloSeed = 101; document.querySelector('#solo-go').click(); for (const e of [...G.enemy.list]) e.damage(100); for (let i = 0; i < 125; i++) __tick();
    // 見晴らし台に立って戦いを始める。手下は消す
    window.__put = (x, z) => { G.player.pos.set(x, 11.4, z); G.player.vy = 0; G.player.hp = 100; };
    __put(22, 47.5); for (let i = 0; i < 8; i++) __tick(); G.enemy.list.filter(e => e !== __cap()).forEach(e => e.remove());
    // 隊長のまわりから撮る（fwd は隊長の向きからの角度）
    window.__shot = (n, yaw, high = 5.4) => { const r = G.renderer, T = G.THREE, e = window.__e, s = r.getSize(new T.Vector2()), pr = r.getPixelRatio(), cam = new T.PerspectiveCamera(30, 1, .1, 90), a = yaw, d = high / 2 / Math.tan(15 * Math.PI / 180), fog = G.scene.fog;
      const y = e.pos.y + 1.7; cam.position.set(e.pos.x + d * Math.sin(a), y + d * .22, e.pos.z + d * Math.cos(a)); cam.lookAt(e.pos.x, y, e.pos.z); D.fx(1 / 60); G.scene.fog = null; r.setPixelRatio(1); r.setSize(n, n, false); r.render(G.scene, cam); const u = r.domElement.toDataURL(); G.scene.fog = fog; r.setPixelRatio(pr); r.setSize(s.x, s.y, false); return u; };
  });
  if (mode === 'strip') {
    const S = { roll: [[22, 37], 'wind', 22, .1], hit: [[27.4, 43.2], 'spinWind', 16, .083], call: [[21.5, 48], 'call', 18, .1], walk: [[20.6, 49.4], 'rest', 16, .1], back: [[24, 45], 'back', 32, .1], die: [[27, 44], 'rest', 8, .1] };
    for (const k in S) {
      if (only && only !== k) continue;
      const [at, act, n, gap] = S[k], fr = [];
      await ev(({ k, at, act }) => { const e = __cap(), P = PenGame.player; e.hp = k === 'call' ? 100 : 220; let i = 0; if (k === 'hit') { e.pos.set(29.6, 11.4, 41.6); while (e.data.act !== 'rest') { __put(...at); __tick(); } e.pos.set(29.6, 11.4, 41.6); } for (; i < 900 && e.data.act !== act; i++) { __put(...at); __tick(); if (k === 'call' && i === 40) break; } if (k === 'walk') e.data.t = 9; if (k === 'back') { e.pos.set(17, 9.5, 45); e.ground = false; } if (k === 'die') e.damage(999, P); window.__view = null; window.__e = e; }, { k, at, act });
      for (let i = 0; i < n; i++) { const r = await ev(({ gap, at, k }) => { const e = __e, a0 = e.yaw; if (__view === null) __view = a0 + (k === 'roll' ? 1.15 : k === 'hit' ? .6 : .45); const u = __shot(300, __view), t = e.data.act + ' ' + e.data.t.toFixed(2); for (let j = 0; j < Math.round(gap * 60); j++) { __put(...at); __tick(); } return [u, t]; }, { gap, at, k }); fr.push(r); }
      fr.forEach(([u], i) => fs.writeFileSync(`${out}-${k}-${String(i).padStart(2, '0')}.png`, Buffer.from(u.split(',')[1], 'base64')));
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}-${k}-%02d.png`, '-vf', `tile=8x${Math.ceil(n / 8)}`, '-frames:v', '1', `${out}-strip-${k}.png`]); fr.forEach((_, i) => fs.unlinkSync(`${out}-${k}-${String(i).padStart(2, '0')}.png`));
      console.log(k, fr.map(f => f[1]).join(' | '));
    }
  }
  if (mode === 'vid') {
    // ロックして、ころがりを横へよける → 目を回した所を切る → おなかを打つ技から はなれる → 体力が半分で なかまをよぶ。キーで動かし、画面をそのまま録る
    await ev(() => {
      const held = new Set(), G = PenGame, P = G.player, key = (c, on) => { if (held.has(c) === on) return; on ? held.add(c) : held.delete(c); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })); };
      setInterval(() => { const g = window.__goal && __goal(), d = g && { x: g.x - P.pos.x, z: g.z - P.pos.z }, L = d ? Math.hypot(d.x, d.z) : 0; let f = 0, s = 0; if (L > .3) { const v = G.camera.getWorldDirection(new G.THREE.Vector3()), n = Math.hypot(v.x, v.z) || 1; f = (d.x * v.x + d.z * v.z) / n / L; s = (d.z * v.x - d.x * v.z) / n / L; } key('KeyW', f > .38); key('KeyS', f < -.38); key('KeyD', s > .38); key('KeyA', s < -.38); }, 16);
      window.__by = (o, r) => () => { const a = Math.atan2(P.pos.x - o.pos.x, P.pos.z - o.pos.z); return { x: o.pos.x + Math.sin(a) * r, z: o.pos.z + Math.cos(a) * r }; };
      window.__side = m => { const e = __cap(), k = [1, -1].map(q => ({ x: P.pos.x + q * m * Math.cos(e.yaw), z: P.pos.z - q * m * Math.sin(e.yaw) })).sort((a, b) => Math.hypot(a.x - 27.7, a.z - 42.3) - Math.hypot(b.x - 27.7, b.z - 42.3))[0]; return () => k; };
      __put(22.4, 45.5); __cap().data.t = 1.2; P.yaw = Math.atan2(29.6 - 22.4, 41.6 - 45.5); __dbg.setCamYaw(P.yaw); __dbg.freeze(false);
    });
    await page.addStyleTag({ content: '#toast{visibility:hidden}' }); await page.keyboard.press('KeyL', { delay: 80 });
    const clk = () => ev(() => __dbg.clock), wait = async s => { const k = await clk(); await page.waitForFunction(v => __dbg.clock > v, k + s, { timeout: 30000, polling: 16 }); }, a = Date.now(), k0 = await clk();
    const act = (n, t = 9) => page.waitForFunction(([n, t]) => __cap().data.act === n && __cap().data.t <= t, [n, t], { timeout: 40000, polling: 16 }), roll = () => page.keyboard.press('ShiftLeft', { delay: 60 });
    const cut = async n => { for (let j = 0; j < n; j++) { await page.keyboard.press('KeyJ', { delay: 50 }); await wait(.28); } }, near = d => page.waitForFunction(d => Math.hypot(PenGame.player.pos.x - __cap().pos.x, PenGame.player.pos.z - __cap().pos.z) < d, d, { timeout: 20000, polling: 16 });
    await act('wind', .32); await ev(() => { __goal = __side(4.5); }); await wait(.05); await roll();
    await act('dizzy'); await ev(() => { __goal = __by(__cap(), 1.9); }); await near(2.3); await cut(4);
    await act('spinWind', .5); await ev(() => { __goal = __by(__cap(), 6.5); }); await wait(.05); await roll(); await act('spin'); await wait(.3); await page.addStyleTag({ content: '#toast{visibility:visible!important;opacity:1}' });
    await ev(() => { __cap().hp = Math.min(__cap().hp, 105); __goal = __by(__cap(), 5); }); await act('call'); await page.waitForFunction(() => PenGame.enemy.list.filter(e => e.name === 'ダンボール兵' && e.ground && e.pos.y > 11).length > 1, null, { timeout: 40000, polling: 16 }); await wait(.5);
    const z = Date.now(), k1 = await clk(); console.log('時計', (k1 - k0).toFixed(1), '本当の秒', ((z - a) / 1000).toFixed(1), 'のこりHP', JSON.stringify(await ev(() => [__cap().hp, PenGame.player.hp])));
    const v = await page.video(); await c.close(); const f = await v.path(), sp = (k1 - k0) / ((z - a) / 1000);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String((a - t0) / 1000), '-t', String((z - a) / 1000), '-i', f, '-vf', `setpts=PTS*${sp.toFixed(4)},fps=30`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', out + '.mp4']); fs.rmSync(out + '-vid', { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out + '.mp4', '-vf', 'fps=2.5,scale=420:-1,tile=5x9', '-frames:v', '1', out + '-frames.png']);
  }
  console.log(errs.join('\n') || 'NO ERRORS'); if (errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
