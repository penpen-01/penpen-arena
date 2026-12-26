// 武器の三面図（正面・横・上＋ななめ）。同じ縮尺・ゆがみのない描き方（平行投影）・白い背景。作者が Gemini に新しい見た目を描いてもらうときの元の絵
// argv: [武器の id ...]（なしは種類ごとの代表 7本）。出力は out/w3v-<id>.png と、全部をならべた out/w3v-all.png
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const OUT = __dirname + '/out', TMP = OUT + '/pose';
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['iron_sword', 'heavy_blade', 'twin_fang', 'blue_blaster', 'blue_sniper', 'crown_bazooka', 'iron_knuckle'];
// 向き：[ラベル, 見る向き（武器から見て、カメラのある方）, 画面の上]。武器の座標：刃物は z が刃先・y が刃の側・x が平らな面。盾は z がおもて。銃は z が銃口・y が上・-x が右。グローブは -y が拳の先・+x が手の外
const V = {
  blade: [['正面（平らな面）', [-1, 0, 0], [0, 0, 1]], ['横（刃の側から）', [0, -1, 0], [0, 0, 1]], ['上（刃先から）', [0, 0, 1], [0, -1, 0]], ['ななめ', [-1, -.55, .35], [0, 0, 1]]],
  shield: [['正面', [0, 0, 1], [0, 1, 0]], ['横', [-1, 0, 0], [0, 1, 0]], ['うしろ', [0, 0, -1], [0, 1, 0]], ['ななめ', [-.9, .3, 1], [0, 1, 0]]],
  gun: [['横（右がわ）', [-1, 0, 0], [0, 1, 0]], ['上', [0, 1, 0], [-1, 0, 0]], ['正面（口のほう）', [0, 0, 1], [0, 1, 0]], ['ななめ', [-1, .5, .8], [0, 1, 0]]],
  glove: [['手の甲', null, [0, -1, 0]], ['横', null, [0, -1, 0]], ['拳の先から', [0, -1, 0], null], ['ななめ', null, [0, -1, 0]]],
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 400, height: 400 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  fs.mkdirSync(TMP, { recursive: true }); const sheets = [];
  for (const id of ids) {
    const r = await p.evaluate(([id, V]) => {
      const w = __dbg.WK.build(id), W = __dbg.WEAPONS ? __dbg.WEAPONS[id] : null; if (!w) return null;
      const R = __dbg.renderer, rt = new THREE.WebGLRenderTarget(2048, 2048), out = [];
      const parts = w.glove ? [['', w.off, 'glove']] : w.gun || w.snipe || w.rocket ? [['', w.g, 'gun']] : w.off && !w.pair ? [['剣', w.g, 'blade'], ['盾', w.off, 'shield']] : [['', w.g, 'blade']];
      const cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha();
      for (const [name, o, kind] of parts) {
        const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0xffffff, 1e4, 2e4); const root = new THREE.Group(); root.add(o); sc.add(root); if (w.gun) root.rotation.x = -Math.PI / 2;   // 銃は手に合わせて回してあるのを、もどす
        root.updateMatrixWorld(true); let ol = null; root.traverse(m => { if (m.userData.ol && !m.userData.sh) ol = m.material; });
        const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
        let vs = V[kind];
        if (kind === 'glove') vs = [['手の甲', [1, 0, 0], [0, -1, 0]], ['横', [0, 0, 1], [0, -1, 0]], ['拳の先から', [0, -1, 0], [1, 0, 0]], ['ななめ', [1, -.45, .8], [0, -1, 0]]];
        const H = Math.max(s.x, s.y, s.z) * (kind === 'shield' ? .8 : .56), uk = ol && ol.uniforms.uK.value; if (ol) ol.uniforms.uK.value = Math.max(.006, H * .0042) / 1.7 / 20;
        const cam = new THREE.OrthographicCamera(-H, H, H, -H, .1, 60), shots = [];
        for (const [label, d, u] of vs) {
          const dv = new THREE.Vector3(...d).normalize(); cam.up.set(...u); cam.position.copy(c).addScaledVector(dv, 20); cam.lookAt(c); cam.updateMatrixWorld(true);
          R.setRenderTarget(rt); R.setClearColor(0xffffff, 1); R.clear(); R.render(sc, cam);
          const S = 2048, px = new Uint8Array(S * S * 4); R.readRenderTargetPixels(rt, 0, 0, S, S, px);
          const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), img = g.createImageData(S, S);
          for (let i = 0; i < S; i++) img.data.set(px.subarray((S - 1 - i) * S * 4, (S - i) * S * 4), i * S * 4);
          g.putImageData(img, 0, 0); shots.push([label, cv.toDataURL('image/png')]);
        }
        if (ol) ol.uniforms.uK.value = uk; out.push([name, shots, s.toArray().map(v => +v.toFixed(2)), H]);
      }
      R.setRenderTarget(null); R.setClearColor(cc, ca); return { out, len: w.len };
    }, [id, V]);
    if (!r) { console.log('NG no recipe ' + id); continue; }
    const cells = []; r.out.forEach(([name, shots, size, H], i) => shots.forEach(([label, url], j) => { const f = `${TMP}/w3v-${id}-${i}${j}.png`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); cells.push([f, (name ? name + '：' : '') + label, i]); }));
    sheets.push([id, cells]); console.log(id, JSON.stringify(r.out.map(o => [o[0], o[2]])));
  }
  fs.writeFileSync(`${TMP}/w3v.json`, JSON.stringify(sheets));
  execFileSync('python3', ['-c', `
import json, sys
from PIL import Image, ImageDraw, ImageFont, ImageChops
out, js = sys.argv[1], sys.argv[2]
N = {'iron_sword': '片手剣＋盾（アイアンソード）', 'heavy_blade': '大剣（ヘビーブレード）', 'twin_fang': '双剣（ツインファング。左右とも同じ形）', 'blue_blaster': '銃（ブルーブラスター）', 'blue_sniper': 'スナイパー（ブルースナイパー）', 'crown_bazooka': 'ロケットランチャー（クラウンバズーカ）', 'iron_knuckle': 'グローブ（アイアンナックル。左手。右手は鏡うつし）'}
F = lambda n: ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', n)
def bbox(im):
    return ImageChops.difference(im, Image.new('RGB', im.size, (255, 255, 255))).getbbox()
ov = []
for id, cells in json.load(open(js)):
    groups = {}
    for f, label, i in cells: groups.setdefault(i, []).append((Image.open(f).convert('RGB'), label))
    rows = []
    for g in groups.values():
        # 三面は同じ縮尺（1枚 2048 を 1/2 に）。何もない所は切る。ななめも同じ縮尺
        cr = []
        for im, label in g:
            b = bbox(im); c = im.crop(b); cr.append((c.resize((max(1, c.width // 2), max(1, c.height // 2)), Image.LANCZOS), label))
        rows.append(cr)
    P, L = 60, 46
    wide = rows[0][0][0].width > rows[0][0][0].height * 1.5
    if wide:   # 長い銃：左に 横・上、右に 正面・ななめ
        a, b2, c, d = rows[0]; W1 = max(a[0].width, b2[0].width); W2 = max(c[0].width, d[0].width)
        top = max(b2[0].height, d[0].height); bot = max(a[0].height, c[0].height)
        W, H = P * 3 + W1 + W2, 90 + (L + P) * 2 + top + bot
        im = Image.new('RGB', (W, H), (255, 255, 255)); dr = ImageDraw.Draw(im)
        for (pic, lab), x, y, h, w in [(b2, P, 90, top, W1), (d, P * 2 + W1, 90, top, W2), (a, P, 90 + L + P + top, bot, W1), (c, P * 2 + W1, 90 + L + P + top, bot, W2)]:
            dr.text((x, y), lab, fill=(40, 40, 50), font=F(28)); im.paste(pic, (x + (w - pic.width) // 2, y + L + (h - pic.height) // 2))
    else:
        W = max(sum(max(p.width, 230) for p, _ in r) + P * 5 for r in rows); H = 90 + sum(max(p.height for p, _ in r) + L + P for r in rows)
        im = Image.new('RGB', (W, H), (255, 255, 255)); dr = ImageDraw.Draw(im); y = 90
        for r in rows:
            x, h = P, max(p.height for p, _ in r)
            for pic, lab in r:
                w = max(pic.width, 230); dr.text((x, y), lab, fill=(40, 40, 50), font=F(28)); im.paste(pic, (x + (w - pic.width) // 2, y + L + (h - pic.height) // 2)); x += w + P
            y += h + L + P
    dr.text((P, 24), N.get(id, id), fill=(20, 25, 45), font=F(40)); im.save(f'{out}/w3v-{id}.png'); ov.append(im)
TW = 1000; th = [i.resize((TW, i.height * TW // i.width), Image.LANCZOS) for i in ov]
cols = [[], []]
for t in th: min(cols, key=lambda c: sum(x.height for x in c)).append(t)
A = Image.new('RGB', (TW * 2, max(sum(x.height for x in c) for c in cols)), (255, 255, 255))
for k, c in enumerate(cols):
    y = 0
    for t in c: A.paste(t, (k * TW, y)); y += t.height
A.save(f'{out}/w3v-all.png')
`, OUT, `${TMP}/w3v.json`]);
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
