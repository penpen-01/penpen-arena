// 監修用：武器を全部、同じ光・同じカメラで1枚に並べる（見た目のクオリティがそろっているかを見る。作り直しの前と後に使う）
// argv: [武器,武器,…（省くと全部）] [出力の頭 wall] [向き front,side,back]
// 出力：out/<頭>.png（置き方はずかんと同じ layWeapon。文字は IPAゴシック）。名前の横は 見える三角形／輪郭線と影こみ／描く回数
const SP = __dirname + '/out', { chromium } = require('playwright'), fs = require('fs');
const [ids = '', pre = 'wall', dirs = 'front'] = process.argv.slice(2), S = +process.env.SIZE || 560, COLS = +process.env.COLS || 5;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 400, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 30000 });
  const got = await p.evaluate(([ids, S, dirs]) => {
    const D = __dbg, T = THREE, R = D.renderer, N = S * 2, rt = new T.WebGLRenderTarget(N, N), out = []; D.freeze(true);
    const nt = g => (g.index ? g.index.count : g.attributes.position.count) / 3, DIR = { front: [0, 0, 1], side: [.8, .35, 1], back: [-.35, .2, -1] };
    for (const id of ids.length ? ids : Object.keys(D.WK.RECIPES)) {
      const o = D.layWeapon(id), sc = new T.Scene(), c = { t: 0, all: 0, n: 0 }; sc.fog = new T.Fog(0, 1e4, 2e4); sc.add(o); let ol = null;
      o.traverse(m => { if (!m.isMesh) return; const t = nt(m.geometry); c.n++; c.all += t; if (!m.userData.ol) c.t += t; else if (!m.userData.sh) ol = m.material; });
      const z = D.tightBox(o).getSize(new T.Vector3()), k = 1 / Math.max(z.x, z.y); o.scale.setScalar(k);
      for (const d of dirs) {
        const cam = new T.PerspectiveCamera(18, 1, .1, 60); cam.position.set(...DIR[d]).normalize().multiplyScalar(.545 / Math.tan(9 * Math.PI / 180)); cam.lookAt(0, 0, 0);
        const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(), uk = ol.uniforms.uK.value; ol.uniforms.uK.value = 2 * Math.tan(9 * Math.PI / 180) / S * 1.5;
        R.setRenderTarget(rt); R.setClearColor(0xdfe5ef, 1); R.clear(); R.render(sc, cam); const px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearColor(cc, ca); ol.uniforms.uK.value = uk;
        const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), I = g.createImageData(N, N); for (let y = 0; y < N; y++) I.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); g.putImageData(I, 0, 0);
        const w = document.createElement('canvas'); w.width = w.height = S; const x = w.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, S, S);
        out.push({ name: D.WEAPONS[id].name, c, url: w.toDataURL('image/png') });
      }
    }
    return out;
  }, [ids ? ids.split(',') : [], S, dirs.split(',')]);
  const q = await b.newPage({ viewport: { width: COLS * (S + 8), height: 400 } });
  await q.setContent(`<body style="margin:0;background:#faf7ef;font:22px IPAGothic"><div style="display:grid;grid-template-columns:repeat(${COLS},${S}px);gap:8px">${got.map(o => `<div><div style="padding:6px 8px">${o.name} <small style="color:#667">${Math.round(o.c.t)}／${Math.round(o.c.all)}／${o.c.n}回</small></div><img src="${o.url}" width=${S} style="display:block"></div>`).join('')}</div></body>`);
  await q.screenshot({ path: `${SP}/${pre}.png`, fullPage: true });
  console.log(`sheet: ${SP}/${pre}.png（${got.length}枚）`); console.log(errs.join('\n') || 'NO ERRORS'); await b.close();
})();
