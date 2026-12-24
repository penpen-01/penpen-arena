// 監修用：装備のまとまりを、お手本の絵と同じ向き・同じ大きさで並べる（1つが1行）
// argv: head か body、出力の頭、題、装備の id（いくつでも）。3つごとに1枚：out/<頭>-1.png・-2.png …（日本語は IPAゴシック）
const THREE_JS = __dirname + '/.cache/three.min.js', SP = __dirname + '/out', REF = __dirname + '/../../docs/mockups/gear/';
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const [kind = 'head', pre = 'gset', title = '装備', ...ids] = process.argv.slice(2), S = +process.env.SIZE || 440;
// 絵の中の場所（左から何番目・上の段か下の段か）
const AT = { head: [['crown', 'wizard', 'valkyrie', 'viking', 'knight'], ['goggle', 'silk', 'robo', 'explorer', 'box']], body: [['cape', 'wings', 'armor', 'robe', 'scarf'], ['tread', 'jet', 'zenmai', 'pack', 'boxarmor']] }[kind];
// [見出し, 角, 見下ろす角, 高さ, 画角の中の大きさ]。頭の絵は 正面から 0.26 左へまわった向き
const V = kind === 'head' ? [['同じ向き', .26, .13, 1.225, 1.43], ['反対のななめ前', -.65, .15, 1.25, 1.5], ['横', -1.571, .1, 1.25, 1.5], ['うしろ（試合のカメラ）', 3.35, .3, 1.1, 1.75]]
  : [['同じ向き', .3, .1, .85, 1.9], ['反対のななめ前', -.65, .15, .85, 2.1], ['横', -1.571, .1, .85, 2.1], ['うしろ（試合のカメラ）', 3.35, .3, .85, 2.1]];
const ZOOM = { zenmai: 1.12, jet: 1.05, scarf: 1.35, wings: process.env.FLY ? 1.5 : 1 }, FLY = +process.env.FLY || 0;   // 枠からはみ出す物は少し遠くから。FLY=1 で飛んでいる形（翼を広げる・大きな炎）
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 400, height: 300 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(200); await p.click('#h-eq'); await p.waitForFunction(() => __dbg.gs === 'equip');
  const cells = [];
  for (const id of ids) {
    const r = await p.evaluate(([kind, id, V, S, zm, fly]) => {
      const D = __dbg, T = THREE, R = D.renderer, f = D.player, cam = new T.PerspectiveCamera(20, 1, 1.5, 12), rt = new T.WebGLRenderTarget(S * 2, S * 2), sc = new T.Scene(), par = f.p.root.parent; D.freeze(true); sc.fog = new T.Fog(0, 1e4, 2e4);
      let ol = null; f.p.root.traverse(m => { if (m.userData.ol && !m.isSkinnedMesh) ol = m.material; });
      f.setGear(kind === 'head' ? id : 'none', kind === 'body' ? id : 'none'); f.setWeapon('none', true); f.yaw = 0; f.state = 'idle'; f.exprT = 0; f.fly = fly;
      for (let i = 0; i < 170; i++) { f.blinkT = 9; f.anim(1 / 60, 0); f.sync(); f.gearTick(1 / 60); }
      let tri = 0, calls = 0; for (const g of f.p.gear) for (const k in g.parts) g.parts[k].traverse(m => { if (m.isMesh && !m.userData.ol) { calls++; tri += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } });
      sc.add(f.p.root); const im = V.map(([, a, e, y, w]) => {
        const d = w * zm / 2 / Math.tan(10 * Math.PI / 180), c = f.pos.clone(); c.y += y; cam.position.set(c.x + Math.sin(a) * Math.cos(e) * d, c.y + Math.sin(e) * d, c.z + Math.cos(a) * Math.cos(e) * d); cam.lookAt(c);
        const uk = ol.uniforms.uK.value; ol.uniforms.uK.value = 2 * Math.tan(10 * Math.PI / 180) / S * 1.1; R.setRenderTarget(rt); const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(); R.setClearColor(0x9fb6d6, 1); R.clear(); R.render(sc, cam);
        const N = S * 2, px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearColor(cc, ca); ol.uniforms.uK.value = uk;
        const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), I = g.createImageData(N, N); for (let i = 0; i < N; i++) I.data.set(px.subarray((N - 1 - i) * N * 4, (N - i) * N * 4), i * N * 4); g.putImageData(I, 0, 0);
        const o = document.createElement('canvas'); o.width = o.height = S; const ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(cv, 0, 0, S, S); return o.toDataURL('image/png');
      }); par.add(f.p.root); rt.dispose(); return { im, tri: Math.round(tri), calls, name: (kind === 'head' ? PP.HEADS : PP.BODIES)[id].name };
    }, [kind, id, V, S, ZOOM[id] || 1, FLY]);
    console.log(id, '三角形', r.tri, '描く回数', r.calls);
    const row = AT.findIndex(l => l.includes(id)), files = r.im.map((u, i) => { const f = `${SP}/pose/${pre}-${id}-${i}.png`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); return f; });
    cells.push({ name: `${r.name}（三角形 ${r.tri}・描く回数 ${r.calls}）`, col: AT[row].indexOf(id), row, files });
  }
  fs.writeFileSync(`${SP}/pose/${pre}.json`, JSON.stringify({ cells, title, S, V: V.map(v => v[0]), refs: kind === 'head' ? ['head.jpg'] : ['body-front.jpg', 'body-back.jpg'], REF, out: `${SP}/${pre}` }));
  execFileSync('python3', ['-c', `
import json, sys
from PIL import Image, ImageDraw, ImageFont
J = json.load(open(sys.argv[1])); P = '/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf'; F = ImageFont.truetype(P, 24); FS = ImageFont.truetype(P, 19)
S, T, L = J['S'], 44, 62; R = [Image.open(J['REF'] + r).convert('RGB') for r in J['refs']]; heads = ['お手本の絵', 'お手本の背面'][:len(R)] + J['V']
for k in range(0, len(J['cells']), 3):
    c = J['cells'][k:k + 3]; im = Image.new('RGB', (S * len(heads), T + len(c) * (S + L)), (250, 248, 240)); d = ImageDraw.Draw(im); d.text((12, 9), J['title'], fill=(25, 30, 50), font=F)
    for j, e in enumerate(c):
        y = T + j * (S + L); d.text((12, y + 6), e['name'], fill=(150, 40, 30), font=F); x0 = 88 + round(371.4 * e['col']); y0 = (203, 691)[e['row']]
        tiles = [r.crop((x0, y0, x0 + 339, y0 + 338)).resize((S, S), 3) for r in R] + [Image.open(f).convert('RGB') for f in e['files']]
        for i, t in enumerate(tiles): d.text((i * S + 12, y + 37), heads[i], fill=(60, 60, 70), font=FS); im.paste(t.crop((0, 0, S - 6, S)), (i * S, y + L))
    im.save(f"{J['out']}-{k // 3 + 1}.png"); print(f"sheet: {J['out']}-{k // 3 + 1}.png")
`, `${SP}/pose/${pre}.json`], { stdio: 'inherit' });
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
