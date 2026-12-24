// 監修用：頭と体の装備のシート。装備だけ（正面・横・背面・ななめ）と、ペンペンに着けた形（同じ4つ＋試合のカメラ・動いているところ）を撮る
// argv: 頭 体 出力の頭 [タイトル] [まとまり]。まとまりは only（装備だけ）・wear（着けて止まった形）・move（動き）を , でつなぐ（なしなら全部）
// 止まった形は武器なし（WPN=武器 で持たせる）。動きは片手剣と盾を持つ
// 画像は out/<頭>-<まとまり>.png（日本語は IPAゴシック）。動きは時間を止めて1コマずつ進めるので、いつも同じ絵になる
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const SP = __dirname + '/out';
const [head = 'crown', body = 'cape', pre = 'gear', title = `${head}＋${body}`, sets = 'only,wear,move'] = process.argv.slice(2);
const S = 640;
const V4 = [['正面', 0, .12], ['ななめ前', .5, .2], ['横', -1.571, .12], ['背面', 3.1416, .12], ['ななめうしろ', 2.45, .3], ['上から', 2.8, .95]];
// 動き：[名前, 秒, 1コマの入力 {v 前への速さ, w 回る速さ, y 上への動き}, 状態, 見る角, 高さ, 距離]
const MV = [
  ['走る（試合のカメラ）', 1.2, 'run', 3.35, .27, 4.6], ['走る（横）', 1.25, 'run', -1.571, .1, 3.6], ['走る（ななめ前）', 1.3, 'run', -.6, .15, 3.6],
  ['走って曲がる', 1.2, 'turn', 3.14, .27, 4.2], ['ダッシュ・ステップの速さ', .5, 'dash', -1.571, .1, 4], ['落ちる', .45, 'fall', 2.7, .1, 4],
  ['攻撃（1段目）', .16, 'atk', 2.7, .25, 4.2], ['止まったところ', .22, 'stop', 2.7, .2, 4.2], ['勝利（バンザイ）', 1.3, 'cer', -.5, .1, 3.8],
];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 400, height: 400 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300); await p.click('#h-eq'); await p.waitForFunction(() => __dbg.gs === 'equip');
  await p.evaluate(([S]) => {
    const D = __dbg, T = THREE, R = D.renderer, cam = new T.PerspectiveCamera(30, 1, .05, 60), rt = new T.WebGLRenderTarget(S * 2, S * 2);
    D.freeze(true);
    let ol = null; D.player.p.root.traverse(m => { if (m.userData.ol && !m.isSkinnedMesh) ol = m.material; });
    // 1枚撮る：場面 sc を、点 c のまわりの角 a・見下ろす角 e・距離 d から
    window.__shot = (sc, c, a, e, d, fov = 30) => {
      cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(c.x + Math.sin(a) * Math.cos(e) * d, c.y + Math.sin(e) * d, c.z + Math.cos(a) * Math.cos(e) * d); cam.lookAt(c);
      const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(), uk = ol.uniforms.uK.value; ol.uniforms.uK.value = 2 * Math.tan(fov * Math.PI / 360) / S * 1.1;
      R.setRenderTarget(rt); R.setClearColor(0x9fb6d6, 1); R.clear(); R.render(sc, cam);
      const N = S * 2, px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearColor(cc, ca); ol.uniforms.uK.value = uk;
      const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), img = g.createImageData(N, N);
      for (let i = 0; i < N; i++) img.data.set(px.subarray((N - 1 - i) * N * 4, (N - i) * N * 4), i * N * 4);
      g.putImageData(img, 0, 0); const o = document.createElement('canvas'); o.width = o.height = S; const ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(cv, 0, 0, S, S); return o.toDataURL('image/png');
    };
    window.__sc = () => { const s = new T.Scene(); s.fog = new T.Fog(0, 1e4, 2e4); return s; };
    window.__count = g => { let tri = 0, calls = 0; g.traverse(m => { if (m.isMesh && !m.userData.ol) { calls++; const G = m.geometry; tri += (G.index ? G.index.count : G.attributes.position.count) / 3; } }); return [Math.round(tri), calls]; };
  }, [S]);
  fs.mkdirSync(`${SP}/pose`, { recursive: true });
  const sheet = (name, sub, cells, cols) => {
    const files = cells.map(([label, url], i) => { const f = `${SP}/pose/${pre}-${name}-${i}.png`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); return [f, label]; });
    execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageDraw, ImageFont
out, title, sub, cols = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
cells = [(sys.argv[i], sys.argv[i + 1]) for i in range(5, len(sys.argv), 2)]
P = '/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf'; F = ImageFont.truetype(P, 24); FS = ImageFont.truetype(P, 17)
C, T, L = 480, 62, 34; rows = (len(cells) + cols - 1) // cols
im = Image.new('RGB', (cols * C, T + rows * (C + L)), (250, 248, 240)); d = ImageDraw.Draw(im)
d.text((14, 8), title, fill=(25, 30, 50), font=F); d.text((16, 38), sub, fill=(90, 90, 100), font=FS)
for i, (path, label) in enumerate(cells):
    x, y = (i % cols) * C, T + (i // cols) * (C + L)
    d.text((x + 12, y + 5), label, fill=(30, 30, 30), font=F)
    im.paste(Image.open(path).convert('RGB').resize((C, C), 3), (x, y + L))
im.save(out)
`, `${SP}/${pre}-${name}.png`, title, sub, String(cols), ...files.flat()]);
    console.log(`sheet: ${SP}/${pre}-${name}.png`);
  };
  if (sets.includes('only')) for (const [kind, id] of [['head', head], ['body', body]]) {
    if (id === 'none') continue;
    const r = await p.evaluate(([kind, id, V]) => {
      const T = THREE, g = new T.Group(), sc = __sc(); __dbg.buildGear({ head: g, back: g, torso: g }, { head: kind === 'head' ? id : 'none', body: kind === 'body' ? id : 'none' }); sc.add(g); g.updateMatrixWorld(true);
      const bx = new T.Box3().setFromObject(g), c = bx.getCenter(new T.Vector3()), s = bx.getSize(new T.Vector3()).length();
      return { n: __count(g), im: V.map(([l, a, e]) => [l, __shot(sc, c, a, e, s / 2 / Math.tan(15 * Math.PI / 180) * .84)]) };
    }, [kind, id, V4]);
    console.log(kind, id, '三角形', r.n[0], '描く回数', r.n[1]);
    sheet('only-' + kind, `装備だけ・三角形 ${r.n[0]}・描く回数 ${r.n[1]}（輪郭線をのぞく）`, r.im, 3);
  }
  await p.evaluate(([h, b, w]) => { const f = __dbg.player; f.setGear(h, b); f.setWeapon(w, true); f.exprT = 0; }, [head, body, process.env.WPN || 'none']);
  if (sets.includes('wear')) {
    const im = await p.evaluate(V => {
      const f = __dbg.player, sc = __sc(), par = f.p.root.parent; f.yaw = 0; f.state = 'idle'; f.sync(); f.blinkT = 9;
      for (let i = 0; i < 150; i++) { f.blinkT = 9; f.anim(1 / 60, 0); f.sync(); f.gearTick(1 / 60); }
      sc.add(f.p.root); const c = f.pos.clone(); c.y += .84; const out = V.map(([l, a, e]) => [l, __shot(sc, c, a, e, 4.2)]);
      c.y += .1; out.push(['前の布', __shot(sc, c.clone().setZ(c.z + .1), -.3, .12, 2.2)], ['肩（横）', __shot(sc, c, -1.75, .25, 2.2)], ['裏と足もと', __shot(sc, c.clone().setY(c.y - .5), -.75, -.02, 2.6)]); out.push(['試合のカメラ', __shot(sc, c, 3.35, .27, 4.6, 45)]); c.y += .5; out.push(['頭（ななめ前）', __shot(sc, c.clone().setY(c.y - .2), .45, .15, 2.4)], ['頭（うしろ）', __shot(sc, c, 2.8, .3, 1.9)]); par.add(f.p.root); return out;
    }, V4);
    sheet('wear', '着けて止まった形', im, 3);
  }
  if (sets.includes('move')) {
    await p.evaluate(w => __dbg.player.setWeapon(w, true), process.env.WPN || 'iron_sword');
    const im = await p.evaluate(MV => MV.map(([label, T0, k, a, e, d]) => {
      const f = __dbg.player, sc = __sc(), par = f.p.root.parent, H = f.home, h = 1 / 60; f.cerA = null; f.state = 'idle'; f.dash = false; f.ground = true; f.phase = 0; f.pos.copy(H); f.yaw = 0; f.restPose(true); f.st = 0; f.snap();
      const go = (n, v, w, y) => { for (let i = 0; i < n; i++) { f.yaw += w * h; f.pos.x += Math.sin(f.yaw) * v * h; f.pos.z += Math.cos(f.yaw) * v * h; f.pos.y += (y || 0) * h; f.st += h; f.blinkT = 9; if (v > .5 && f.ground) f.phase += h * 13; else f.calm(h); f.anim(h, v); f.sync(); f.gearTick(h); } };
      go(90, 0, 0);
      const n = Math.round(T0 / h);
      if (k === 'run') go(n, 6.4, 0); else if (k === 'turn') { go(40, 6.4, 0); go(n, 6.4, 2.4); } else if (k === 'dash') { f.dash = true; go(n, 11, 0); f.dash = false; }
      else if (k === 'fall') { f.ground = false; for (let i = 0; i < n; i++) go(1, 2, 0, -i * h * 18); f.ground = true; }
      else if (k === 'atk') { go(30, 0, 0); f.state = 'attack'; f.mv = 'a1'; f.mvLv = 1; f.st = 0; go(n, 3, 0); f.state = 'idle'; }
      else if (k === 'stop') { go(60, 6.4, 0); go(n, 0, 0); }
      else if (k === 'cer') { f.stow(); f.cerA = { k: 'banzai', t: 0, nofx: true }; go(n, 0, 0); f.cerA = null; }
      sc.add(f.p.root); const c = f.pos.clone(); c.y += .85; const r = [label, __shot(sc, c, a + f.yaw, e, d)]; par.add(f.p.root); f.restPose(true); f.pos.copy(H); return r;
    }), MV);
    sheet('move', '動いているところ（1コマ）', im, 3);
  }
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
