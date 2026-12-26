// 監修用：武器を作り直したとき、前の形と新しい形を同じカメラで並べる（前の形は git の前の版のコードをそのまま読んで撮る）
// argv: 武器 出力の頭 [前の版（git のコミット。なしは HEAD）] [まとまり only,wear,near,cam]
//   前の版は layWeapon のある版から（2026-12-27 の公開より後）。盾のない武器の only は、ずかんと同じ置き方で撮る
//   only 武器だけ・wear 装備をつけたペンペン（いくつかの組）・near 寄り・cam 試合のカメラ。NEW=1 で新しい形だけ（作っている途中に早く見る）。DIRS='[[x,y,z],...]' で only の向きを変える
// 出力：out/<頭>-only.png・-wear.png・-near.png・-cam.png（日本語は IPAゴシック）。何も動かさないので、いつも同じ絵になる
const THREE_JS = __dirname + '/.cache/three.min.js', SP = __dirname + '/out', ROOT = __dirname + '/../..';
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process');
const [id = 'iron_sword', pre = 'wcmp', rev = 'HEAD', sets = 'only,wear,near,cam'] = process.argv.slice(2), S = +process.env.SIZE || 620, ONE = !!process.env.NEW;
// 装備の組 [頭, 体, 名前]
const SETS = [['none', 'none', '装備なし'], ['crown', 'cape', '王様の王冠＋赤マント'], ['knight', 'armor', 'ナイトヘルム＋鎧'], ['viking', 'kcape', 'バイキング＋青マント']];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [], got = {};
  fs.mkdirSync(`${SP}/pose`, { recursive: true });
  for (const v of ONE ? ['new'] : ['old', 'new']) {
    const p = await (await b.newContext({ viewport: { width: 400, height: 300 } })).newPage();
    p.on('pageerror', e => errs.push(v + ' PAGEERR ' + e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(v + ' ' + m.text().slice(0, 400)); });
    if (v === 'old') await p.route('http://localhost:8765/js/**', r => { const f = new URL(r.request().url()).pathname.slice(1); try { r.fulfill({ contentType: 'application/javascript', body: execFileSync('git', ['show', `${rev}:${f}`], { cwd: ROOT, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }) }); } catch (e) { r.fulfill({ contentType: 'application/javascript', body: '' }); } });
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
    await require('./font.js')(p);
    await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
    await p.click('#t-tap'); await p.waitForTimeout(200); await p.click('#h-eq'); await p.waitForFunction(() => __dbg.gs === 'equip');
    got[v] = await p.evaluate(([id, S, sets, SETS, DIRS]) => {
      const D = __dbg, T = THREE, R = D.renderer, rt = new T.WebGLRenderTarget(S * 2, S * 2), f = D.player, out = {}; D.freeze(true);
      let ol = null; f.p.root.traverse(m => { if (m.userData.ol && !m.userData.sh && !m.isSkinnedMesh) ol = m.material; });
      const scn = () => { const s = new T.Scene(); s.fog = new T.Fog(0, 1e4, 2e4); return s; };
      // 1枚：場面 sc を点 c から dir の向きに d はなれて撮る（ol の太さは画面で 1.1〜1.7 点）
      const shot = (sc, c, dir, d, fov, up, bg = 0x9fb6d6) => {
        const cam = new T.PerspectiveCamera(fov, 1, .05, 60); cam.up.set(...(up || [0, 1, 0])); cam.position.copy(c).addScaledVector(new T.Vector3(...dir).normalize(), d); cam.lookAt(c);
        const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(), uk = ol.uniforms.uK.value; ol.uniforms.uK.value = 2 * Math.tan(fov * Math.PI / 360) / S * 1.1;
        R.setRenderTarget(rt); R.setClearColor(bg, 1); R.clear(); R.render(sc, cam);
        const N = S * 2, px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearColor(cc, ca); ol.uniforms.uK.value = uk;
        const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), I = g.createImageData(N, N); for (let i = 0; i < N; i++) I.data.set(px.subarray((N - 1 - i) * N * 4, (N - i) * N * 4), i * N * 4); g.putImageData(I, 0, 0);
        const o = document.createElement('canvas'); o.width = o.height = S; const ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(cv, 0, 0, S, S); return o.toDataURL('image/png');
      };
      const nt = g => (g.index ? g.index.count : g.attributes.position.count) / 3, cnt = { t: 0, all: 0, n: 0 };
      { f.setWeapon(id, true); for (const w of [f.p.wpn, f.p.off]) if (w) w.traverse(m => { if (!m.isMesh) return; const t = nt(m.geometry); cnt.n++; cnt.all += t; if (!m.userData.ol) { cnt.t += t; } if (m.castShadow && !m.userData.sh) { cnt.n++; cnt.all += D.shLite ? nt(D.shLite(m.geometry)) : t; } }); }
      if (sets.includes('only')) {
        out.only = []; const w = D.WK.build(id), LAY = D.layWeapon && (!w.off || w.pair || w.glove);
        if (LAY) {   // 剣＋盾のほか：ずかんと同じ置き方（layWeapon）で 正面・ななめ・うしろ・寄り
          const sc = scn(), o = D.layWeapon(id), z = D.tightBox(o).getSize(new T.Vector3()), r = Math.max(z.x, z.y), o0 = new T.Vector3(); sc.add(o);
          for (const [l, dir, k] of [['正面', [0, 0, 1], 1], ['ななめ', [.8, .4, 1], 1], ['うしろ', [-.3, .15, -1], 1], ['寄り', [.3, .25, 1], .5]]) out.only.push([l, shot(sc, o0, dir, r * .55 * k / Math.tan(9 * Math.PI / 180), 18, [0, 1, 0], 0xe3e8f1)]);
        } else for (const [o, blade] of [[w.g, 1], [w.pair ? null : w.off, 0]]) if (o) {
          const sc = scn(), hold = new T.Group(); hold.add(o); sc.add(hold); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); hold.updateMatrixWorld(true);
          const bx = new T.Box3().setFromObject(hold), c = bx.getCenter(new T.Vector3()), z = bx.getSize(new T.Vector3()), r = Math.max(z.x, z.y, z.z), d = r * .56 / Math.tan(9 * Math.PI / 180), up = blade ? [0, 0, 1] : [0, 1, 0];
          const V = DIRS ? DIRS.map(d => [d.join(' '), d]) : blade ? [['平らな面', [-1, 0, 0]], ['ななめ', [-1, -.6, .3]], ['刃の側', [0, -1, 0]]] : [['おもて', [0, 0, 1]], ['ななめ', [-.75, .3, 1]], ['うら', [.25, .2, -1]]];
          for (const [l, dir] of V) out.only.push([(blade ? '武器：' : '盾：') + l, shot(sc, c, dir, d, 18, up, 0xe3e8f1)]);
          // 寄り：剣はつばのまわり、盾はまん中
          if (blade) { const q = new T.Vector3(0, 0, .12); out.only.push(['武器：つばの寄り', shot(sc, q, [-1, -.25, .25], .66 / 2 / Math.tan(9 * Math.PI / 180), 18, up, 0xe3e8f1)]); }
          else out.only.push(['盾：寄り', shot(sc, c, [.55, .35, 1], r * .4 / Math.tan(9 * Math.PI / 180), 18, up, 0xe3e8f1)]);
        }
      }
      const V = { wear: [['ななめ前', -.62, .14, 3.75, .8, 30], ['ななめ前（盾の側）', .62, .14, 3.75, .8, 30]], near: [['剣の寄り', -.75, .12, 2.1, .72, 30], ['盾の寄り', .45, .12, 2.1, .66, 30]], cam: [['試合のカメラの向き（寄せた）', 3.35, .3, 4.9, .85, 26]] };
      const par = f.p.root.parent, sc = scn();
      for (const k of ['wear', 'near', 'cam']) if (sets.includes(k)) { out[k] = [];
        for (const [h, bd, nm] of SETS) { if (k === 'near' && nm !== SETS[1][2] && nm !== SETS[2][2]) continue;
          f.setGear(h, bd); f.setWeapon(id, true); f.yaw = 0; f.state = 'idle'; f.exprT = 0; for (let i = 0; i < 170; i++) { f.blinkT = 9; f.anim(1 / 60, 0); f.sync(); f.gearTick(1 / 60); }
          sc.add(f.p.root);
          for (const [l, a, e, d, y, fov] of V[k]) { const c = f.pos.clone(); c.y += y; if (k === 'near') { f.p.root.updateMatrixWorld(true); const q = new T.Vector3(); (l[0] === '盾' && f.p.off ? f.p.off : f.p.wpn).getWorldPosition(q); c.copy(q); if (l[0] === '剣') c.y += .12; } out[k].push([`${nm}・${l}`, shot(sc, c, [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], d, fov)]); }
          par.add(f.p.root); } }
      return { out, cnt };
    }, [id, S, sets.split(','), SETS, JSON.parse(process.env.DIRS || 'null')]);
    await p.close();
  }
  const J = {}; for (const v in got) { const c = got[v].cnt; console.log(v, `見える形 ${Math.round(c.t)}・輪郭線と影こみ ${Math.round(c.all)}・描く回数 ${c.n}`); for (const k in got[v].out) { (J[k] = J[k] || {})[v] = got[v].out[k].map(([l, u], i) => { const f = `${SP}/pose/${pre}-${v}-${k}-${i}.png`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); return [l, f]; }); } }
  const sub = v => { const c = got[v].cnt; return `三角形 ${Math.round(c.t)}（輪郭線と影こみ ${Math.round(c.all)}）・描く回数 ${c.n}`; };
  fs.writeFileSync(`${SP}/pose/${pre}.json`, JSON.stringify({ J, sub: Object.fromEntries(Object.keys(got).map(v => [v, sub(v)])), out: `${SP}/${pre}`, S }));
  execFileSync('python3', ['-c', `
import json, sys
from PIL import Image, ImageDraw, ImageFont
Q = json.load(open(sys.argv[1])); P = '/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf'; F = ImageFont.truetype(P, 26); FS = ImageFont.truetype(P, 20); S = Q['S']; L = 34; T = 44
NM = {'old': '前の形', 'new': '新しい形'}
for k, vs in Q['J'].items():
    rows = []
    for v, cells in vs.items():
        for i in range(0, len(cells), 4): rows.append((v, cells[i:i + 4], i == 0))
    if k in ('only', 'wear') and 'old' in vs and len(vs['old']) > 4: rows.sort(key=lambda r: (vs[r[0]].index(r[1][0]) // 4, r[0] == 'new'))
    w = max(len(r[1]) for r in rows); im = Image.new('RGB', (w * S, len(rows) * (S + L + T)), (250, 248, 240)); d = ImageDraw.Draw(im)
    for j, (v, cells, _) in enumerate(rows):
        y = j * (S + L + T); col = (150, 40, 30) if v == 'new' else (70, 75, 90)
        d.text((12, y + 9), NM[v] + '　' + Q['sub'][v], fill=col, font=F)
        for i, (lab, f) in enumerate(cells): d.text((i * S + 12, y + T + 5), lab, fill=(40, 40, 50), font=FS); im.paste(Image.open(f).convert('RGB').crop((0, 0, S - 6, S)), (i * S, y + T + L))
    im.save(f"{Q['out']}-{k}.png"); print(f"sheet: {Q['out']}-{k}.png")
`, `${SP}/pose/${pre}.json`], { stdio: 'inherit' });
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
