// Gemini などに渡す資料：ペンペンの三面図（何も着けていない）・装備を着けられる場所・着けた例の三面図・今ある装備の一覧
// out/gemini-1-sanmen.png・-2-basho.png・-3-kita.png・-4-ichiran.png（日本語は IPAゴシック）。望遠（画角3度）で撮るので、ほとんどゆがまない。約15秒
const THREE_JS = __dirname + '/.cache/three.min.js', SP = __dirname + '/out';
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const VIEW = { front: 0, side: Math.PI / 2, back: Math.PI, diag: .55, bdiag: Math.PI - .55 }, SH = { side: .24, diag: .1, bdiag: -.1 }, // 横は、うしろへ広がる物が切れないように少しずらす
  W = 840, H = 840, CY = .93, HH = 2.16;
const SHOTS = [['none', 'none', 'front'], ['none', 'none', 'side'], ['none', 'none', 'back'], ['none', 'none', 'diag'], ['crown', 'cape', 'front'], ['crown', 'cape', 'side'], ['crown', 'cape', 'back'], ['crown', 'cape', 'diag'],
  ...['crown', 'wizard', 'valkyrie', 'viking', 'goggle', 'silk', 'explorer', 'knight', 'box', 'robo'].map(h => [h, 'none', 'diag']), ['none', 'kcape', 'diag'], ...['kcape', 'pack', 'zenmai', 'jet', 'wings', 'scarf', 'robe'].map(b => ['none', b, 'bdiag']), ...['armor', 'boxarmor', 'tread'].map(b => ['none', b, 'diag'])];
// 場所の図で使う点（体の座標。y 0 が体の底・1.42 が頭のてっぺん）
const PT = { top: [0, 1.42, 0], horn: [.395, 1.564, 0], hat: [0, 1.93, 0], hatL: [-.68, 1.3, 0], hatR: [.68, 1.3, 0], hatB: [0, 1.13, 0], neck: [0, .97, 0], bot: [0, .1, 0], bodL: [-.6, .5, 0], bodR: [.6, .5, 0], back: [0, .5, -.42], back2: [0, .5, -1], fr: [0, .5, .62], eye: [.19, 1.01, .4], beak: [0, .87, .52], face0: [-.42, 1.1, .3], face1: [.42, .76, .3], fin: [.62, .5, 0], foot: [.24, -.1, .2] };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 400, height: 300 } })).newPage(), errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(200); await p.click('#h-eq'); await p.waitForFunction(() => __dbg.gs === 'equip');
  const pts = {};
  for (const [head, body, view] of SHOTS) {
    const r = await p.evaluate(([head, body, a, W, H, CY, HH, PT, sh]) => {
      const D = __dbg, T = THREE, R = D.renderer, f = D.player, S = 2, fov = 3, cam = new T.PerspectiveCamera(fov, W / H, 1, 100), rt = new T.WebGLRenderTarget(W * S, H * S), sc = new T.Scene(), par = f.p.root.parent; D.freeze(true); sc.fog = new T.Fog(0, 1e4, 2e4);
      let ol = null; f.p.root.traverse(m => { if (m.userData.ol && !m.isSkinnedMesh) ol = m.material; });
      f.setGear(head, body); f.setWeapon('none', true); f.yaw = 0; f.state = 'idle'; f.exprT = 0; for (let i = 0; i < 90; i++) { f.blinkT = 9; f.anim(1 / 60, 0); f.sync(); f.gearTick(1 / 60); }
      sc.add(f.p.root); const h = Math.tan(fov / 2 * Math.PI / 180), d = HH / 2 / h, c = f.pos.clone(); c.y += CY; c.x += Math.cos(a) * sh; c.z -= Math.sin(a) * sh; cam.near = d - 6; cam.far = d + 6; cam.updateProjectionMatrix(); cam.position.set(c.x + Math.sin(a) * d, c.y, c.z + Math.cos(a) * d); cam.lookAt(c); cam.updateMatrixWorld();
      const uk = ol.uniforms.uK.value; ol.uniforms.uK.value = 2 * h / H * 1.3; R.setRenderTarget(rt); const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(); R.setClearColor(0xb9cbe6, 1); R.clear(); R.render(sc, cam);
      const w = W * S, q = H * S, px = new Uint8Array(w * q * 4); R.readRenderTargetPixels(rt, 0, 0, w, q, px); R.setRenderTarget(null); R.setClearColor(cc, ca); ol.uniforms.uK.value = uk;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = q; const g = cv.getContext('2d'), I = g.createImageData(w, q); for (let i = 0; i < q; i++) I.data.set(px.subarray((q - 1 - i) * w * 4, (q - i) * w * 4), i * w * 4); g.putImageData(I, 0, 0);
      const o = document.createElement('canvas'); o.width = W; o.height = H; const ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(cv, 0, 0, W, H);
      const P = {}; for (const k in PT) { const v = f.p.torso.localToWorld(new T.Vector3(...PT[k])).project(cam); P[k] = [Math.round((v.x + 1) / 2 * W), Math.round((1 - v.y) / 2 * H)]; }
      par.add(f.p.root); rt.dispose(); return { im: o.toDataURL('image/png'), P, n: [PP.HEADS[head].name, PP.BODIES[body].name] };
    }, [head, body, VIEW[view], W, H, CY, HH, PT, SH[view] || 0]);
    const k = `${head}-${body}-${view}`; fs.writeFileSync(`${SP}/pose/gref-${k}.png`, Buffer.from(r.im.split(',')[1], 'base64')); pts[k] = { P: r.P, n: r.n };
  }
  fs.writeFileSync(`${SP}/pose/gref.json`, JSON.stringify({ pts, W, H, SP })); execFileSync('python3', [__dirname + '/gref.py', `${SP}/pose/gref.json`], { stdio: 'inherit' });
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
