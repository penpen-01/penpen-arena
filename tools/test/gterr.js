// 監修用：装備を着けて、ためしの部屋の地形の動き（はしご・滑る・はねる・よじ登り・ほふく）の途中を横とななめうしろから撮る。背中の物が体から外れないかを見る
// argv: 頭 体 出力の頭。out/<頭>-terr.png（日本語は IPAゴシック）
const THREE_JS = __dirname + '/.cache/three.min.js', SP = __dirname + '/out';
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const [head = 'none', body = 'pack', pre = 'gt'] = process.argv.slice(2), S = 440;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 360 } }); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p); await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300);
  await p.evaluate(() => { const d = document.createElement('div'); window.PenTrial.button(d, PenGame); d.querySelector('button').click(); });
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  const cells = await p.evaluate(([head, body, S]) => {
    const D = __dbg, T = THREE, R = D.renderer, P = PenGame.player, cam = new T.PerspectiveCamera(30, 1, .05, 60), rt = new T.WebGLRenderTarget(S * 2, S * 2); D.freeze(true); P.setWeapon('none', true); P.setGear(head, body);
    let ol = null; P.p.root.traverse(m => { if (m.userData.ol && !m.isSkinnedMesh) ol = m.material; });
    const shot = (a, e, d) => {
      const c = P.pos.clone(), par = P.p.root.parent, sc = new T.Scene(); c.y += .75; sc.fog = new T.Fog(0, 1e4, 2e4); sc.add(P.p.root); a += P.yaw;
      cam.position.set(c.x + Math.sin(a) * Math.cos(e) * d, c.y + Math.sin(e) * d, c.z + Math.cos(a) * Math.cos(e) * d); cam.lookAt(c); const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(), uk = ol.uniforms.uK.value; ol.uniforms.uK.value = 2 * Math.tan(15 * Math.PI / 180) / S * 1.1;
      R.setRenderTarget(rt); R.setClearColor(0x9fb6d6, 1); R.clear(); R.render(sc, cam); const N = S * 2, px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearColor(cc, ca); ol.uniforms.uK.value = uk; par.add(P.p.root);
      const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), I = g.createImageData(N, N); for (let i = 0; i < N; i++) I.data.set(px.subarray((N - 1 - i) * N * 4, (N - i) * N * 4), i * N * 4); g.putImageData(I, 0, 0); return cv.toDataURL('image/png');
    };
    P.pos.set(0, 0, 2); P.yaw = 0; const at = { はしご: [() => P.lad, 50], お腹で滑る: [() => P.sld, 30], はねる: [() => P.flipT >= 0, 12], よじ登り: [() => P.clb, 16], ほふく: [() => P.crawl, 40] }, n = {}, out = [];
    for (let i = 0; i < 2600; i++) { D.step(1, { move: { x: 0, z: 1 } }, true); P.hp = P.max; for (const k in at) if (at[k][0]() && (n[k] = (n[k] || 0) + 1) === at[k][1]) out.push([k + '（横）', shot(-1.571, .1, 4.2)], [k + '（ななめうしろ）', shot(2.6, .35, 4.2)]); }
    return out;
  }, [head, body, S]);
  fs.mkdirSync(SP + '/pose', { recursive: true }); const f = cells.map(([l, u], i) => { const q = `${SP}/pose/${pre}-terr-${i}.png`; fs.writeFileSync(q, Buffer.from(u.split(',')[1], 'base64')); return [q, l]; });
  execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageDraw, ImageFont
F = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', 24); c = [(sys.argv[i], sys.argv[i + 1]) for i in range(3, len(sys.argv), 2)]; C = 440; n = (len(c) + 1) // 2
im = Image.new('RGB', (n * C, 2 * (C + 34)), (250, 248, 240)); d = ImageDraw.Draw(im)
for i, (p, l) in enumerate(c): x, y = i // 2 * C, i % 2 * (C + 34); d.text((x + 10, y + 5), l, fill=(30, 30, 30), font=F); im.paste(Image.open(p).convert('RGB').resize((C, C), 1), (x, y + 34))
im.save(sys.argv[1]); print('sheet: ' + sys.argv[1], sys.argv[2])
`, `${SP}/${pre}-terr.png`, body, ...f.flat()], { stdio: 'inherit' });
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
