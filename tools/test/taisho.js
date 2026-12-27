// タンスの番人「ダンボール大将」（js/solo.js の makeTaisho）の監修シート。argv：sheet（まわり5方向・大きさ・箱・盾をかまえた形。既定）・one <横の角度> <たての角度>（1枚だけ）
const { chromium } = require('playwright'), fs = require('fs'), out = __dirname + '/out/taisho-';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, deviceScaleFactor: 2 }), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.text().includes('[solo.js]')) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
  await require('./font.js')(page);
  await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 180000 });
  await page.evaluate(() => document.fonts.load('900 20px "M PLUS Rounded 1c"', '大将号外強いぞあけぐち'));
  await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go'); await page.evaluate(() => { window.__taisho = true; __dbg.freeze(true); }); await page.click('#solo-go');
  await page.waitForFunction(() => PenGame.solo.running && PenGame.solo.root.getObjectByName('taisho'), null, { timeout: 180000 });
  const info = await page.evaluate(() => {
    const G = PenGame, T = G.THREE, root = G.solo.root, tex = new Set(); root.traverse(m => { const t = m.material && (m.material.map || (m.material.uniforms && m.material.uniforms.tMap && m.material.uniforms.tMap.value)); if (t) tex.add(t); });
    const S = new T.Scene(), M = root.getObjectByName('taisho'); S.background = new T.Color(0x8fa3b4);
    const L = new T.DirectionalLight(0xffffff, .8); L.position.set(5, 10, 6); S.add(L, new T.AmbientLight(0xffffff, .7));
    const floor = new T.Mesh(new T.CircleGeometry(40, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x774429 })); S.add(floor);
    const blob = (x, z, r) => { const m = new T.Mesh(new T.CircleGeometry(r, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x4a2616 })); m.position.set(x, .01, z); S.add(m); return m; };
    M.visible = true; S.add(M); window.__S = S; window.__M = M; window.__blob = blob; window.__b0 = blob(0, 0, 1.25);
    // yaw：0 が正面・90 が（大将の）左
    window.__snap = (w, h, yaw, pitch, mid, high, persp) => {
      const r = G.renderer, s = r.getSize(new T.Vector2()), pr = r.getPixelRatio(), a = yaw * Math.PI / 180, p = pitch * Math.PI / 180, d = high / 2 / Math.tan(14 * Math.PI / 180);
      const c = new T.PerspectiveCamera(28, w / h, .1, 300), k = persp || [0, mid, 0]; c.position.set(k[0] + d * Math.sin(a) * Math.cos(p), k[1] + d * Math.sin(p), k[2] + d * Math.cos(a) * Math.cos(p)); c.lookAt(...k);
      const auto = r.shadowMap.enabled; r.setPixelRatio(1); r.setSize(w, h, false); r.info.autoReset = false; r.info.reset(); r.render(S, c); const o = { url: r.domElement.toDataURL(), calls: r.info.render.calls, tri: r.info.render.triangles }; r.info.autoReset = true; r.setPixelRatio(pr); r.setSize(s.x, s.y, false); return o; };
    let parts = 0, tri = 0, ol = 0; M.traverse(m => { if (!m.isMesh) return; const n = (m.geometry.index || m.geometry.attributes.position).count / 3; if (m.userData.ol) ol++; else parts++; tri += n; });
    const bb = new T.Box3().setFromObject(M); return { textures: tex.size, parts, outlines: ol, tri, size: bb.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2)) };
  });
  console.log('部品', JSON.stringify(info));
  const save = async (n, ...a) => { const r = await page.evaluate(a => __snap(...a), a); fs.writeFileSync(out + n + '.png', Buffer.from(r.url.split(',')[1], 'base64')); };
  const mode = process.argv[2] || 'sheet';
  if (mode === 'one') await save('one' + (process.argv[7] || ''), 900, 900, +(process.argv[3] || 0), +(process.argv[4] || 6), +(process.argv[6] || 1.95), +(process.argv[5] || 4.8));
  else {
    const W = 1120, H = 1280;
    for (const [n, y, p] of [['front', 0, 4], ['side', 90, 4], ['back', 180, 4], ['q1', 32, 10], ['q2', 212, 14], ['q3', -38, 10]]) await save(n, 902, 1120, y, p, 2.1, 5.8);
    await save('face', W, H, -8, 3, 2.75, 2.7);
    // 盾をかまえた形
    await page.evaluate(() => __M.stand(1)); await save('guard', W, H, 0, 4, 2, 4.9); await page.evaluate(() => __M.stand(0));
    // ふたを閉めた箱。3つ並べると、どれも同じ
    await page.evaluate(() => { __M.shut(true); window.__more = [-2.7, 2.7].map((x, i) => { const m = __M.clone(); m.position.set(x, 0, 0); m.rotation.y = [.3, -.35][i]; __S.add(m); return [m, __blob(x, 0, 1.2)]; }).flat(); __M.rotation.y = .05; });
    await save('box', W * 2, H, 0, 24, .75, 4.6);
    await page.evaluate(() => { __more.forEach(m => __S.remove(m)); __M.shut(false); __M.rotation.y = 0; });
    // 大きさ：ペンペン・ダンボール兵・見はりの隊長
    await page.evaluate(() => {
      const G = PenGame, R = G.solo.root; let man = null; R.traverse(o => { if (!man && o.getObjectByName && o.getObjectByName('shield') && o.getObjectByName('spear') && o.getObjectByName('body') && o.name !== 'taisho' && o.parent === R) man = o; });
      window.__cmp = [[man, 2.5], [R.getObjectByName('captain'), 5.2]].map(([m, x]) => { const c = m.clone(); c.visible = true; c.traverse(o => o.visible = !/warning|stars/.test(o.name)); c.position.set(x, 0, .3); __S.add(c); return [c, __blob(x, .3, x > 4 ? .9 : .5)]; }).flat();
      const P = G.player.p.root; window.__home = [P.parent, P.position.clone(), P.rotation.y]; __S.add(P); P.position.set(-3.6, 0, .3); P.rotation.y = 0; P.visible = true; __cmp.push(__blob(-3.6, .3, .55)); });
    await save('size', 2352, 700, 0, 5, 1.95, 5, [1, 2, 0]);
    // 試合の画面：タンスの上（26m）。自分のうしろから
    await page.evaluate(() => {
      const G = PenGame, P = G.player.p.root; __cmp.forEach(m => __S.remove(m)); __home[0].add(P); G.solo.root.add(__M); __M.position.set(81.2, 26, 37.4); __M.rotation.y = -.12; __M.stand(.15);
      G.player.pos.set(80.6, 26, 42.5); G.player.vy = 0; G.player.yaw = Math.PI; __dbg.step(3, {}); G.player.yaw = Math.PI; __dbg.setCamYaw(Math.PI); __dbg.camTick(90); __dbg.fx(1 / 60); for (const g of G.solo.root.children) if (g.name === 'dresser') g.visible = true; });
    await page.addStyleTag({ content: '#joy,#slots,#toast,#top{visibility:hidden!important}' });
    await page.evaluate(() => { __dbg.camTick(30); PenGame.renderer.render(PenGame.scene, PenGame.camera); }); await page.screenshot({ path: out + 'game.png' });
    require('child_process').execFileSync('python3', [__dirname + '/taisho.py']);
  }
  console.log(errs.join('\n') || 'NO ERRORS'); if (errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
