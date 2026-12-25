// 監修用：2回目の装備15種（js/gear2.js・お手本 docs/mockups/gear2/）を、お手本の三面図と並べる。1つの装備が1枚（上の段がお手本・下の段が今の形）
// HEAD=1 頭だけを大きく8方向（下から見上げる向きも。目の上の線はこの向きで見つかる）（体の装備は外す）→ out/gh-<名前>.png。細かい粗（すき間・ぎざぎざ・左右の違い）はこれで見る
// ANG="角,見下ろす角 …" で見る向きを自分で決める（HEAD=1 なら8つまで。例 ANG="1.2,-.6 2.6,-.5"）
// argv: セットの名前（いくつでも。なしなら全部）。出力 out/g2-<名前>.png。ALL=1 で全部を縦につないだ out/g2-all-1.png … も作る（日本語は IPAゴシック）
const THREE_JS = __dirname + '/.cache/three.min.js', SP = __dirname + '/out', REF = __dirname + '/../../docs/mockups/gear2/';
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const S = +process.env.SIZE || 420, FLY = +process.env.FLY || 0, RUN = +process.env.RUN || 0, HEAD = +process.env.HEAD || 0;   // RUN=6.4 で走っているときの布の形
// 名前: [題, 頭, 体, お手本の紙, 枠の並び（n 真四角3つ・c 真ん中よせ・w 横長・t 縦長）, 上の段 0 か下の段 1]
const SETS = {
  propeller: ['プロペラ・パイロットキャップ', 'head_propeller_cap', 'none', '2-propeller-soldier', 'c', 0], soldier: ['おもちゃの兵隊セット', 'head_toy_soldier', 'body_toy_soldier', '2-propeller-soldier', 'c', 1],
  bulb: ['ぴかぴかワーク・電球メット', 'head_bulb_helmet', 'none', '4-bulb-radar', 'n', 0], radar: ['スペース・レーダーヘルメット', 'head_space_radar', 'none', '4-bulb-radar', 'n', 1],
  origami: ['おりがみ侍セット', 'head_origami_samurai', 'body_origami_samurai', '5-origami-block', 'w', 0], block: ['つみきビルド・アーマー', 'head_block_crown', 'body_block_armor', '5-origami-block', 'w', 1],
  artist: ['芸術家セット', 'head_artist_beret', 'body_artist_smock', '6-artist-pirate', 'n', 0], pirate: ['海賊セット', 'head_pirate_hat', 'body_pirate_vest', '6-artist-pirate', 'n', 1],
  ninja: ['忍者セット', 'head_ninja_band', 'body_ninja_dogi', '7-ninja-rescue', 'w', 0], rescue: ['レスキューセット', 'head_rescue_helmet', 'body_rescue_vest', '7-ninja-rescue', 'w', 1],
  cowboy: ['カウボーイセット', 'head_cowboy_hat', 'body_cowboy_vest', '8-cowboy-chef', 'w', 0], chef: ['コックさんセット', 'head_chef_hat', 'body_chef_apron', '8-cowboy-chef', 'w', 1],
  diver: ['ダイバー・マリンセット', 'head_diver_cap', 'body_marine_gear', '9-diver-matsuri', 'n', 0], matsuri: ['おまつりハッピセット', 'head_matsuri_hachimaki', 'body_matsuri_happi', '9-diver-matsuri', 'n', 1],
  roller: ['ローラーダッシュ・ギア', 'none', 'body_roller_dash', '10-roller', 't', 0],
};
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SETS);
// [見出し, 角, 見下ろす角]。はじめの3つがお手本と同じ向き
const V = process.env.ANG ? process.env.ANG.split(' ').map(q => { const [a, e] = q.split(',').map(Number); return [`角 ${a}・見下ろし ${e}`, a, e]; }) : HEAD ? [['正面', 0, .08], ['ななめ前', .5, .1], ['横（左がわ）', 1.571, .06], ['背面', 3.1416, .06], ['試合のカメラ', 3.35, .3], ['反対のななめ前', -.5, .1], ['前の下から', .3, -.32], ['前の上から', .25, .75]] : [['ななめ前', .5, .1], ['横（左がわ）', 1.571, .06], ['背面', 3.1416, .06], ['試合のカメラ', 3.35, .3], ['反対のななめ前', -.75, .15]];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 400, height: 300 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(200); await p.click('#h-eq'); await p.waitForFunction(() => __dbg.gs === 'equip');
  fs.mkdirSync(`${SP}/pose`, { recursive: true }); const cells = [];
  for (const id of ids) {
    const [title, head, body0, ref, lay, row] = SETS[id], body = HEAD ? 'none' : body0, zoom = HEAD ? 2 : body === 'none' ? 1 : 0;
    const r = await p.evaluate(([head, body, V, S, fly, zoom, run]) => {
      const D = __dbg, T = THREE, R = D.renderer, f = D.player, cam = new T.PerspectiveCamera(20, 1, 1.5, 14), rt = new T.WebGLRenderTarget(S * 2, S * 2), sc = new T.Scene(), par = f.p.root.parent; D.freeze(true); sc.fog = new T.Fog(0, 1e4, 2e4);
      let ol = null; f.p.root.traverse(m => { if (m.userData.ol && !m.isSkinnedMesh) ol = m.material; });
      f.setGear('none', 'none'); f.setGear(head, body); f.setWeapon('none', true); f.yaw = 0; f.state = 'idle'; f.exprT = 0; f.fly = fly;
      for (let i = 0; i < 100; i++) { f.blinkT = 9; f.pos.z += run / 60; f.anim(1 / 60, 0); f.sync(); f.gearTick(1 / 60); }
      const n = f.p.gear.map(g => { let tri = 0, calls = 0; for (const k in g.parts) g.parts[k].traverse(m => { if (m.isMesh && !m.userData.ol && m.visible) { calls++; tri += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } }); return `三角形 ${Math.round(tri)}・描く回数 ${calls}`; });
      sc.add(f.p.root); const im = V.map(([, a, e]) => {
        const w = [2.12, 1.5, 1.42][zoom], y = [.95, 1.3, 1.42][zoom], d = w / 2 / Math.tan(10 * Math.PI / 180), c = f.pos.clone(); c.y += y; cam.position.set(c.x + Math.sin(a) * Math.cos(e) * d, c.y + Math.sin(e) * d, c.z + Math.cos(a) * Math.cos(e) * d); cam.lookAt(c);
        const uk = ol.uniforms.uK.value; ol.uniforms.uK.value = 2 * Math.tan(10 * Math.PI / 180) / S * 1.1; R.setRenderTarget(rt); const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(); R.setClearColor(0x8fa9cf, 1); R.clear(); R.render(sc, cam);
        const N = S * 2, px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearColor(cc, ca); ol.uniforms.uK.value = uk;
        const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), I = g.createImageData(N, N); for (let i = 0; i < N; i++) I.data.set(px.subarray((N - 1 - i) * N * 4, (N - i) * N * 4), i * N * 4); g.putImageData(I, 0, 0);
        const o = document.createElement('canvas'); o.width = o.height = S; const ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(cv, 0, 0, S, S); return o.toDataURL('image/png');
      }); par.add(f.p.root); rt.dispose(); f.fly = 0; return { im, n };
    }, [head, body, V, S, FLY, zoom, RUN]);
    console.log(id, r.n.join(' ／ '));
    cells.push({ id, body: body0 !== 'none', title: `${title}（${r.n.join(' ／ ')}）`, ref, lay, row, files: r.im.map((u, i) => { const f = `${SP}/pose/g2-${id}-${i}.png`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); return f; }) });
  }
  fs.writeFileSync(`${SP}/pose/g2-${process.pid}.json`, JSON.stringify({ cells, S, V: V.map(v => v[0]), REF, SP, all: +process.env.ALL || 0, head: HEAD }));
  execFileSync('python3', ['-c', `
import json, sys
from PIL import Image, ImageDraw, ImageFont
J = json.load(open(sys.argv[1])); P = '/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf'; F = ImageFont.truetype(P, 24); FS = ImageFont.truetype(P, 19); S = J['S']; out = []
for c in J['cells']:
    if J['head']:
        R = Image.open(J['REF'] + c['ref'] + '.jpg').convert('RGB'); k = R.width / 2000; H = 380; im = Image.new('RGB', (S * 4, 40 + H + 26 + 2 * (S + 26)), (250, 248, 240)); d = ImageDraw.Draw(im); d.text((12, 8), c['title'], fill=(150, 40, 30), font=F)
        xs = {'n': (85, 828, 1571), 'c': (457, 828, 1200), 'w': (207, 828, 1450), 't': (87, 708, 1330)}[c['lay']]; y = (198, 687)[c['row']]; z = c['body']   # 体もかいた絵は、頭のあたりだけを大きく
        for i, x in enumerate(xs):
            t = R.crop([round(v * k) for v in ((x + 60, y + 4, x + 284, y + 184) if z else (x, y, x + 344, y + 344))]); f = H / t.height; t = t.resize((round(t.width * f), H), 3); im.paste(t, (i * (S * 4 // 3) + 20, 66)); d.text((i * (S * 4 // 3) + 20, 43), 'お手本：' + ('ななめ前', '横（左がわ）', '背面')[i], fill=(60, 60, 70), font=FS)
        for i, f in enumerate(c['files']):
            t = Image.open(f).convert('RGB'); x, y = i % 4 * S, 40 + H + 26 + i // 4 * (S + 26); im.paste(t.crop((0, 0, S - 4, S)), (x, y + 26)); d.text((x + 12, y + 4), J['V'][i], fill=(60, 60, 70), font=FS)
        im.save(f"{J['SP']}/gh-{c['id']}.png"); continue
    R = Image.open(J['REF'] + c['ref'] + '.jpg').convert('RGB'); k = R.width / 2000; im = Image.new('RGB', (S * 5, 40 + 2 * (S + 26)), (250, 248, 240)); d = ImageDraw.Draw(im); d.text((12, 8), c['title'], fill=(150, 40, 30), font=F)
    xs = {'n': (85, 828, 1571), 'c': (457, 828, 1200), 'w': (207, 828, 1450), 't': (87, 708, 1330)}[c['lay']]; w = 584 if c['lay'] == 't' else 344
    for i, x in enumerate(xs):
        y = (198, 687)[c['row']] + (40 if c['lay'] == 't' else 0); h = 790 if c['lay'] == 't' else 344
        t = R.crop([round(v * k) for v in (x, y, x + w, y + h)]); z = min(S / t.width, S / t.height); t = t.resize((round(t.width * z), round(t.height * z)), 3); im.paste(t, (i * S + (S - t.width) // 2, 40 + 26)); d.text((i * S + 12, 43), 'お手本：' + J['V'][i], fill=(60, 60, 70), font=FS)
    for i, f in enumerate(c['files']):
        t = Image.open(f).convert('RGB'); x, y = i * S, 40 + S + 26; im.paste(t.crop((0, 0, S - 4, S)), (x, y + 26)); d.text((x + 12, y + 4), J['V'][i], fill=(60, 60, 70), font=FS)
    im.save(f"{J['SP']}/g2-{c['id']}.png"); out.append(im)
if J['all']:
    for a in range(0, len(out), 3):
        L = out[a:a + 3]; q = Image.new('RGB', (L[0].width, sum(i.height for i in L)), (250, 248, 240)); y = 0
        for i in L: q.paste(i, (0, y)); y += i.height
        q.save(f"{J['SP']}/g2-all-{a // 3 + 1}.png")
`, `${SP}/pose/g2-${process.pid}.json`], { stdio: 'inherit' });
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
