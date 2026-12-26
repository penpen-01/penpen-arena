// 監修用：武器だけを4つの向き（右の横・左の横・ななめ前・ななめうしろ）から撮って、1枚のシートにする
// argv: 武器 出力の頭 [タイトル] [向き(JSON)]。向きは [[名前, ラベル, x, y, z], ...]（武器の座標で、武器の中心から見る向き）
// ふだんの向きは、z が前（銃口・筒の口）、y が上、-x が右の武器（銃・スナイパー・ロケットランチャー）に合わせてある
// 画像は out/pose/<頭>-<名前>.png、シートは out/<頭>-sheet.png（日本語は IPAゴシック）
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const SP = __dirname + '/out';
const id = process.argv[2] || 'crown_bazooka', pre = process.argv[3] || 'ws', title = process.argv[4] || id;
const views = JSON.parse(process.argv[5] || JSON.stringify([
  ['r', '右の横（外の側）', -1, .12, 0], ['l', '左の横（内の側）', 1, .12, 0],
  ['f', 'ななめ前', -.75, .45, 1], ['b', 'ななめうしろ（試合のカメラに近い）', .5, .55, -1],
]));
const S = 640;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 400, height: 400 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  // 武器だけの場面を作り、向きごとに描いて画素を読む（本編の描き方〔輪郭線・霧〕のまま。背景はうすい灰色）
  const shots = await p.evaluate(([id, views, S]) => {
    const r = __dbg.WK.build(id); if (!r) return { err: 'no recipe ' + id };
    const R = __dbg.renderer, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .05, 50), rt = new THREE.WebGLRenderTarget(S, S);
    sc.fog = new THREE.Fog(0, 1e4, 2e4); sc.add(r.g); r.g.updateMatrixWorld(true);
    let ol = null; r.g.traverse(m => { if (m.userData.ol && !m.userData.sh) ol = m.material; });
    // 向きごとに、箱の8つの角が画面の中に入るいちばん近い距離にする（1割の余白）
    const box = new THREE.Box3().setFromObject(r.g), c = box.getCenter(new THREE.Vector3()), tn = Math.tan(12 * Math.PI / 180);
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c));
    const fit = d => { const up = Math.abs(d.y) > .99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), rx = up.clone().cross(d).normalize(), uy = d.clone().cross(rx);
      let D = 0; for (const q of corners) D = Math.max(D, Math.max(Math.abs(q.dot(rx)), Math.abs(q.dot(uy))) / tn * 1.1 + q.dot(d)); return D; };
    let tri = 0, calls = 0; r.g.traverse(m => { if (m.isMesh && !m.userData.ol) { calls++; tri += m.geometry.attributes.position.count / 3; } });
    const cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha(), uk = ol && ol.uniforms.uK.value, out = {};
    if (ol) ol.uniforms.uK.value = 2 * Math.tan(12 * Math.PI / 180) / S * 1.3;
    for (const [n, , x, y, z] of views) {
      const d = new THREE.Vector3(x, y, z).normalize();
      cam.position.copy(c).addScaledVector(d, fit(d)); cam.lookAt(c);
      R.setRenderTarget(rt); R.setClearColor(0xe3e8f1, 1); R.clear(); R.render(sc, cam);
      const px = new Uint8Array(S * S * 4); R.readRenderTargetPixels(rt, 0, 0, S, S, px);
      const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), img = g.createImageData(S, S);
      for (let i = 0; i < S; i++) img.data.set(px.subarray((S - 1 - i) * S * 4, (S - i) * S * 4), i * S * 4);
      g.putImageData(img, 0, 0); out[n] = cv.toDataURL('image/png');
    }
    R.setRenderTarget(null); R.setClearColor(cc, ca); if (ol) ol.uniforms.uK.value = uk;
    return { out, tri: Math.round(tri), calls, len: r.len };
  }, [id, views, S]);
  if (shots.err) { console.log('NG ' + shots.err); await b.close(); return; }
  fs.mkdirSync(`${SP}/pose`, { recursive: true });
  for (const [n] of views) fs.writeFileSync(`${SP}/pose/${pre}-${n}.png`, Buffer.from(shots.out[n].split(',')[1], 'base64'));
  // シート（2列）。上にタイトルと三角形の数
  const py = `
import sys
from PIL import Image, ImageDraw, ImageFont
out, title, sub = sys.argv[1], sys.argv[2], sys.argv[3]
cells = [(sys.argv[i], sys.argv[i + 1]) for i in range(4, len(sys.argv), 2)]
F = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', 26); FS = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', 18)
C, T, L = 560, 64, 38; cols = 2; rows = (len(cells) + 1) // 2
im = Image.new('RGB', (cols * C, T + rows * (C + L)), (250, 248, 240)); d = ImageDraw.Draw(im)
d.text((14, 10), title, fill=(25, 30, 50), font=F); d.text((16, 40), sub, fill=(90, 90, 100), font=FS)
for i, (path, label) in enumerate(cells):
    x, y = (i % cols) * C, T + (i // cols) * (C + L)
    d.text((x + 12, y + 6), label, fill=(30, 30, 30), font=F)
    im.paste(Image.open(path).convert('RGB').resize((C, C)), (x, y + L))
im.save(out)
`;
  const args = [`${SP}/${pre}-sheet.png`, title, `三角形 ${shots.tri}・描く回数 ${shots.calls}（輪郭線をのぞく）・長さ ${shots.len.toFixed(2)}`];
  for (const [n, label] of views) args.push(`${SP}/pose/${pre}-${n}.png`, label);
  execFileSync('python3', ['-c', py, ...args]);
  console.log(`sheet: ${SP}/${pre}-sheet.png  tri ${shots.tri}  calls ${shots.calls}`);
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
