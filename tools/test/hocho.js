// 塔の番人「けしごむ砲兵長」（js/solo.js の makeHocho）の監修シート。argv：sheet（既定）・one <横の角度> <たての角度> <写す高さ> <まん中の高さ> <名前> <形の数字 JSON>
const { chromium } = require('playwright'), fs = require('fs'), out = __dirname + '/out/hocho-';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, deviceScaleFactor: 2 }), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.text().includes('[solo.js]')) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
  await require('./font.js')(page);
  await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 180000 });
  await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go'); await page.evaluate(() => { __dbg.freeze(true); }); await page.click('#solo-go');
  await page.waitForFunction(() => PenGame.solo.running && PenGame.solo.root.getObjectByName('taisho'), null, { timeout: 180000 });
  const info = await page.evaluate(() => {
    const G = PenGame, T = G.THREE, S = new T.Scene(), M = PenGuard.hocho(G).model; S.background = new T.Color(0x9fb0bd);
    const L = new T.DirectionalLight(0xffffff, .8); L.position.set(5, 10, 6); S.add(L, new T.AmbientLight(0xffffff, .7));
    S.add(new T.Mesh(new T.CircleGeometry(40, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xb98a52 })));
    const blob = (x, z, r) => { const m = new T.Mesh(new T.CircleGeometry(r, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x7d5a34 })); m.position.set(x, .01, z); S.add(m); return m; };
    S.add(M); window.__S = S; window.__M = M; window.__blob = blob; blob(0, 0, 1.1);
    window.__snap = (w, h, yaw, pitch, mid, high, persp) => {
      const r = G.renderer, s = r.getSize(new T.Vector2()), pr = r.getPixelRatio(), a = yaw * Math.PI / 180, p = pitch * Math.PI / 180, d = high / 2 / Math.tan(14 * Math.PI / 180);
      const c = new T.PerspectiveCamera(28, w / h, .1, 300), k = persp || [0, mid, 0]; c.position.set(k[0] + d * Math.sin(a) * Math.cos(p), k[1] + d * Math.sin(p), k[2] + d * Math.cos(a) * Math.cos(p)); c.lookAt(...k);
      r.setPixelRatio(1); r.setSize(w, h, false); r.render(S, c); const o = { url: r.domElement.toDataURL() }; r.setPixelRatio(pr); r.setSize(s.x, s.y, false); return o; };
    let parts = 0, tri = 0, ol = 0; M.traverse(m => { if (!m.isMesh) return; const n = (m.geometry.index || m.geometry.attributes.position).count / 3; if (m.userData.ol) ol++; else parts++; tri += n; });
    const bb = new T.Box3().setFromObject(M); return { parts, outlines: ol, tri, size: bb.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2)) };
  });
  console.log('部品', JSON.stringify(info));
  const save = async (n, ...a) => { const r = await page.evaluate(a => __snap(...a), a); fs.writeFileSync(out + n + '.png', Buffer.from(r.url.split(',')[1], 'base64')); };
  const A = process.argv.slice(3);
  const stand = o => page.evaluate(o => __M.stand(o), o || {});
  // 技の形：つめる・ねらう・うつ・どすん・ばらまく・目を回す
  const POSE = { load: { pitch: -.1, gp: 1.0, tall: 1.02, look: -.3, nod: -.2, b0: 1.5, b1: -.3 }, aim: { pitch: .1, tall: .9, gp: .02, nod: .06, a1: 1.3, b0: .5, b1: 1.2, scrape: .3 },
    fire: { pitch: -.3, tall: 1.08, gp: .22, gk: .5, hat: .9, b0: 1.2, b1: .3, nod: -.1 }, stomp: { tall: .66, pitch: .1, b0: 1.3, a0: .6, hat: .8 },
    spill: { pitch: .2, gp: -.75, twist: .25, tall: .95, b0: 1.2, b1: .6 }, dizzy: { pitch: -.12, roll: .16, tilt: .16, gp: -.5, hat: .9, tall: .92, a0: .3, a1: .3, b0: .3, b1: 0 } }, LOAD = { load: [0, .45], aim: [1, 1], fire: [null], stomp: [null], spill: [0, 1], dizzy: [null] };
  if (process.argv[2] === 'one') { await stand(POSE[A[5]] || JSON.parse(A[5] || '{}')); await page.evaluate(l => __M.load(...l), LOAD[A[5]] || [0, 1]); await save(A[4] || 'one', 900, 900, +(A[0] || 0), +(A[1] || 6), +(A[3] || 1.8), +(A[2] || 4.6)); }
  else {
    await page.evaluate(() => __M.load(0, 1));
    for (const [n, y, p] of [['front', 0, 4], ['side', -90, 4], ['back', 180, 4], ['q1', 32, 10], ['q2', 212, 14], ['q3', -38, 10]]) await save(n, 902, 1120, y, p, 1.65, 4.2);
    await save('face', 1120, 1280, -8, 3, 2.35, 2.3);
    for (const n in POSE) { await stand(POSE[n]); await page.evaluate(([l, d]) => { __M.load(...l); __M.dizzy(d, 0); }, [LOAD[n], n === 'dizzy']); await save(n, 902, 1000, -34, 10, 1.7, 4.6); }
    await stand(); await page.evaluate(() => { __M.load(0, 1); __M.dizzy(false, 0); });
    // 大きさ：ペンペン・砲兵長・ダンボール大将
    await page.evaluate(() => {
      const G = PenGame, R = G.solo.root; window.__cmp = [];
      for (const [m, x, r] of [[R.getObjectByName('taisho'), 4.6, 1.25]]) { const c = m.clone(); c.visible = true; c.traverse(o => o.visible = !/warning|stars|open\d|cover/.test(o.name)); c.position.set(x, 0, 0); c.rotation.y = 0; __S.add(c); __cmp.push(c, __blob(x, 0, r)); }
      const P = G.player.p.root; window.__home = [P.parent]; __S.add(P); P.position.set(-3, 0, .3); P.rotation.y = 0; P.visible = true; __cmp.push(__blob(-3, .3, .55)); });
    await save('size', 2352, 700, 0, 5, 1.95, 4.9, [2, 1.95, 0]);
    // 試合の画面：城の見晴らし台（11.4m）。自分のうしろから
    await page.evaluate(() => {
      const G = PenGame, P = G.player.p.root, y = 11.4, x = 27.6, z = 43.6, px = 22.6, pz = 46.6, a = Math.atan2(x - px, z - pz); __cmp.forEach(m => __S.remove(m)); __home[0].add(P);
      G.solo.root.add(__M); __M.position.set(x, y, z); __M.rotation.y = a + Math.PI + .15; window.__put = () => { G.player.pos.set(px, y, pz); G.player.vy = 0; G.player.yaw = a; };
      __put(); __dbg.step(3, {}); __put(); __dbg.setCamYaw(a); __dbg.camTick(90); __dbg.fx(1 / 60); });
    await page.addStyleTag({ content: '#joy,#slots,#toast,#top{visibility:hidden!important}' });
    await page.evaluate(() => { __dbg.camTick(30); PenGame.solo.root.traverse(o => { if (o.name === 'captain' && o !== __M) o.visible = false; }); PenGame.renderer.render(PenGame.scene, PenGame.camera); }); await page.screenshot({ path: out + 'game.png' });
    require('child_process').execFileSync('python3', [__dirname + '/hocho.py']);
  }
  console.log(errs.join('\n') || 'NO ERRORS'); if (errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
