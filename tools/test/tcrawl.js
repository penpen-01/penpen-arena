// 地形の動きのモーション（1人用）：ほふく（CRW。お腹で滑る形を平らな床で）と はねる（BNC。はね台で前へ1回転）。ためしの部屋で1コマずつ動かして確かめ、
// 監修のシートを撮る（out/tmo-crawl.png：ほふく・はねる。うしろ・横）
// 数字：ほふくは武器をしまう・体が低い隙間の天井に入らない・ヒレで床をかく・出ると武器が戻り形が元どおり／はねるは1回転して着地・形が元どおり
// SHOT=0 で画像を撮らない
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const SP = __dirname + '/out', SHOT = process.env.SHOT !== '0';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 480 } });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#title'); await p.waitForTimeout(300);
  // ためしの部屋（はね台 z 26.5〜29.5・高さ 0.35／低い隙間 z 43〜47・天井 1.0）
  await ev(() => { const d = document.createElement('div'); window.PenTrial.button(d, PenGame); d.querySelector('button').click(); });
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await p.addStyleTag({ content: 'body > *:not(#game), #game > *:not(#c) { visibility: hidden !important; }' });
  await ev(() => {
    __dbg.freeze(true);
    const P = PenGame.player, _v = new THREE.Vector3();
    P.setWeapon('iron_sword', true); P.setGear('none', 'none');
    const upd = () => { const r = P.p.root; r.position.copy(P.pos); r.rotation.y = P.yaw; r.updateMatrixWorld(true); };
    // 見えている形のいちばん高い所（ペンペン全体）
    window.__top = () => { let t = -9; upd(); P.p.root.traverseVisible(m => { if (!m.isMesh || m.userData.ol) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 3) { _v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); t = Math.max(t, _v.y); } }); return t; };
    window.__at = z => { P.pos.set(0, 0, z); P.yaw = 0; P.vy = 0; P.ground = true; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); Object.assign(P, { state: 'idle', st: 0, clb: null, lad: null, sld: null, sldT: 0, gc: null, iT: 0, hp: P.max, flash: 0 }); };
    window.__go = (n, mv, stop) => { for (let i = 0; i < n; i++) { __dbg.step(1, { move: mv || { x: 0, z: 0 } }); __dbg.cam(1 / 60); __dbg.fx(1 / 60); if (stop && stop(P)) return i + 1; } return n; };
    window.__rest = () => { const p = P.p, r = a => a.map(v => +v.toFixed(3)), o = {};
      p.flips.forEach((Fl, i) => { const pv = Fl.pivot; o['f' + i] = r([...pv.position.toArray(), ...pv.quaternion.toArray(), ...pv.scale.toArray()]); });
      p.feet.forEach((f, i) => { o['ft' + i] = r([...f.position.toArray(), f.rotation.x, f.rotation.y]); });
      o.m = r([...p.model.position.toArray(), p.model.rotation.x, p.model.rotation.y, p.model.rotation.z]); o.ts = r(p.torso.scale.toArray()); o.vis = [p.wpn, p.off].map(w => w.visible);
      return o; };
  });
  const shot = async (name, views) => {
    if (!SHOT) return;
    for (const v of views) {
      await ev(v => {
        const cam = __dbg.camera; window.__cs = window.__cs || cam.clone(); window.__cs.copy(cam);
        const P = PenGame.player, c = new THREE.Vector3(P.pos.x, P.pos.y + .6, P.pos.z);
        const o = new THREE.Vector3(...{ b: [-.5, 1.2, -4.2], s: [4.4, .4, .2], f: [.4, .6, 3.6] }[v]);
        window.__hid = [];
        if (v !== 'b') { const box = new THREE.Box3(); __dbg.scene.traverse(o => { if (!o.isMesh || !o.visible) return; let a = o; while (a && a !== P.model) a = a.parent; if (a) return; box.setFromObject(o); if (((v === 's' && box.min.x > P.pos.x + .4 && box.max.y > .1) || (box.min.y > .05 && box.min.y < 1.5)) && box.max.z > P.pos.z - 3 && box.min.z < P.pos.z + 3) { o.visible = false; __hid.push(o); } }); }
        cam.clearViewOffset(); cam.fov = 40; cam.aspect = 4 / 3; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.position.copy(c).add(o); cam.lookAt(c);
      }, v);
      await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      await p.screenshot({ path: `${SP}/pose/tmo-crawl${name}-${v}.png` });
      await ev(() => { (window.__hid || []).forEach(o => o.visible = true); __dbg.camera.copy(window.__cs); __dbg.camera.updateProjectionMatrix(); });
    }
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const UP = { x: 0, z: 1 };
  await ev(() => { __at(38); __go(60); });
  const r0 = await ev(() => __rest());

  // ---- ほふく ----
  let n = await ev(() => __go(200, { x: 0, z: 1 }, P => P.crawl));
  ok(n < 200, '低い隙間でほふくになる（' + n + ' コマ）');
  if (SHOT) for (const [d, nm] of [[14, 'c1'], [8, 'c2'], [8, 'c3']]) { await ev(d => __go(d, { x: 0, z: 1 }), d); await shot(nm, ['b', 's', 'f']); }
  let s = await ev(() => { const P = PenGame.player; let top = 0, hid = true, fl = [9, -9], fr = 0; const n = __go(300, { x: 0, z: 1 }, P => { if (P.crawl && P.slOn) { fr++; top = Math.max(top, __top()); hid = hid && !P.p.wpn.visible && !P.p.off.visible; const q = P.p.flips[0].pivot.quaternion; fl[0] = Math.min(fl[0], q.y); fl[1] = Math.max(fl[1], q.y); } return !P.crawl && P.pos.z > 47.5; }); return { n, fr, top: +top.toFixed(3), hid, fl: +(fl[1] - fl[0]).toFixed(2) }; });
  ok(s.fr > 30 && s.top <= 1.0 && s.hid, 'ほふく：武器をしまう・体が天井（1.0）に入らない（いちばん上 ' + s.top + '）');
  ok(s.fl > .2, 'ほふく：ヒレで床をかく（ヒレの動き ' + s.fl + '）');
  s = await ev(() => { const P = PenGame.player; __go(40, { x: 0, z: 0 }); return { sl: P.slOn, vis: P.p.wpn.visible && P.p.off.visible }; });
  ok(!s.sl && s.vis, 'ほふくから出ると起きて武器が戻る ' + JSON.stringify(s));
  await ev(() => { __at(38); __go(60); });
  ok(same(r0, await ev(() => __rest())), 'ほふくのあとの形は前と同じ');

  // ---- はねる ----
  await ev(() => { __at(23); __go(60); });
  await shot('b0', ['b', 's']);
  n = await ev(() => __go(120, { x: 0, z: 1 }, P => P.flipT >= 0));
  ok(n < 120, 'はね台で はね上がると1回転が始まる（' + n + ' コマ）');
  if (SHOT) for (const [d, nm] of [[8, 'b1'], [8, 'b2'], [8, 'b3']]) { await ev(d => __go(d, { x: 0, z: 0 }), d); await shot(nm, ['b', 's']); }
  await ev(() => { __at(23); __go(60); __go(120, { x: 0, z: 1 }, P => P.flipT >= 0); });
  s = await ev(() => { const P = PenGame.player; let max = 0; const n = __go(200, { x: 0, z: 0 }, P => { max = Math.max(max, P.flA || 0); return P.ground && P.flipT < 0; }); return { n, max: +max.toFixed(2), vis: P.p.wpn.visible }; });
  ok(s.max > 6 && s.vis, 'はねる：前へ1回転して着地（武器は持ったまま） ' + JSON.stringify(s));
  await ev(() => { __at(38); __go(60); });
  ok(same(r0, await ev(() => __rest())), 'はねたあとの形は前と同じ');

  if (SHOT) {
    const py = `
import sys
from PIL import Image, ImageDraw, ImageFont
SP = sys.argv[1] + '/pose/'
F = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', 20)
cols = [('c1', 'ほふく'), ('c2', '+0.13秒'), ('c3', '+0.27秒'), ('b0', 'はね台へ'), ('b1', 'はねる'), ('b2', '+0.13秒'), ('b3', '+0.27秒')]
rows = [('b', 'うしろ\\n(試合の\\nカメラ\\nの向き)'), ('s', '横'), ('f', '前')]
W, H, L, T = 240, 180, 96, 64
im = Image.new('RGB', (L + W * len(cols), T + H * len(rows)), (250, 248, 240)); d = ImageDraw.Draw(im)
d.text((10, 6), 'ほふく（低い隙間・天井1.0）と はねる（はね台で前へ1回転）・アイアンソード', fill=(30, 30, 30), font=F)
for i, (n, lab) in enumerate(cols): d.text((L + i * W + 8, 34), lab, fill=(30, 30, 30), font=F)
for j, (v, lab) in enumerate(rows):
    d.text((8, T + j * H + H // 2 - 30), lab, fill=(30, 30, 30), font=F)
    for i, (n, _) in enumerate(cols):
        try: t = Image.open(f'{SP}tmo-crawl{n}-{v}.png').convert('RGB').resize((W, H))
        except FileNotFoundError: continue
        im.paste(t, (L + i * W, T + j * H))
im.save(sys.argv[1] + '/tmo-crawl.png')
`;
    execFileSync('python3', ['-c', py, SP]);
    console.log('画像 out/tmo-crawl.png');
  }
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); console.log(ng.length ? 'NG ' + ng.length : 'ALL OK');
  await b.close();
})();
