// 監修用：ペンペンマークの見本。お腹のマーク（本物）と、武器につけるマーク（js/weapons2.js の mark）を並べる。出力 out/mark.png（日本語は IPAゴシック）
const SP = __dirname + '/out', { chromium } = require('playwright'), fs = require('fs'), S = 420;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 400, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 30000 });
  const got = await p.evaluate(S => {
    const D = __dbg, T = THREE, R = D.renderer, N = S * 2, rt = new T.WebGLRenderTarget(N, N), out = [], M = D.WK.MAT, K = D.WK.K2.parts, f = D.player; D.freeze(true); let ol = null;
    f.p.root.traverse(m => { if (m.userData.ol && !m.userData.sh && !m.isSkinnedMesh) ol = m.material; });
    const shot = (name, o, c, dir, r, bg) => {
      const sc = new T.Scene(), cam = new T.PerspectiveCamera(18, 1, .05, 60), par = o.parent; sc.fog = new T.Fog(0, 1e4, 2e4); sc.add(o); cam.position.copy(c).addScaledVector(new T.Vector3(...dir).normalize(), r / Math.tan(9 * Math.PI / 180)); cam.lookAt(c);
      const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(), uk = ol.uniforms.uK.value; ol.uniforms.uK.value = 2 * Math.tan(9 * Math.PI / 180) / S * 1.8;
      R.setRenderTarget(rt); R.setClearColor(bg || 0xdfe5ef, 1); R.clear(); R.render(sc, cam); const px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearColor(cc, ca); ol.uniforms.uK.value = uk; if (par) par.add(o);
      const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), I = g.createImageData(N, N); for (let y = 0; y < N; y++) I.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); g.putImageData(I, 0, 0);
      const w = document.createElement('canvas'); w.width = w.height = S; const x = w.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, S, S); out.push([name, w.toDataURL('image/png')]);
    };
    f.setGear('none', 'none'); f.setWeapon('none', true); f.yaw = 0; for (let i = 0; i < 60; i++) { f.anim(1 / 60, 0); f.sync(); }
    shot('本物：お腹のマーク', f.p.root, f.pos.clone().add(new T.Vector3(0, .42, 0)), [0, 0, 1], .34);
    const sh = D.WK.build('iron_sword').off; shot('アイアンソードの盾（割れている）', sh, new T.Vector3(0, -.04, 0), [0, 0, 1], .17);
    const mk = (name, mt, o) => { for (const [s, dir] of [['', [0, 0, 1]], ['・ななめ', [-.8, .45, 1]]]) { const B = K.Bag(), m = (x, y, d) => [x, y, d]; m.f = [0, 0, 1]; const X = K.Tris(), pl = o.pl || M.navy; X.quad([-.125, -.12, .004], [.125, -.12, .004], [.125, .12, .004], [-.125, .12, .004], pl.c); B.on(pl).add(X.geo()); K.mark(B, m, .2, mt, o); shot(name + s, D.WK.meshes(B.done()), new T.Vector3(0, 0, .01), dir, .145); } };
    mk('A 金の1枚板', M.gold, {}); mk('B まん中で折る', M.gold, { fold: true }); mk('C 紺をはめこむ', M.gold, { face: M.navy, pl: M.dark });
    mk('D 溶岩（光る）をはめこむ', M.iron, { face: M.lava, pl: M.crimson }); mk('E 氷をはめこむ', M.silver, { face: M.aqua, pl: M.glacier });
    return out;
  }, S);
  const q = await b.newPage({ viewport: { width: 6 * (S + 8), height: 400 } });
  await q.setContent(`<body style="margin:0;background:#faf7ef;font:24px IPAGothic"><div style="display:grid;grid-template-columns:repeat(6,${S}px);gap:8px">${got.map(o => `<div><div style="padding:6px 8px">${o[0]}</div><img src="${o[1]}" width=${S} style="display:block"></div>`).join('')}</div></body>`);
  await q.screenshot({ path: `${SP}/mark.png`, fullPage: true }); console.log(`sheet: ${SP}/mark.png`); console.log(errs.join('\n') || 'NO ERRORS'); await b.close();
})();
