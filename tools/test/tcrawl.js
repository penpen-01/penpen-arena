// 地形の動きのモーション（1人用）：ほふく（CRW。お餅の形で頭を起こして前を向き、ヒレを左右かわりばんこに床について進む）と はねる（BNC。はね台で前へ1回転）。
// ためしの部屋で1コマずつ動かして確かめ、監修のシートを撮る（out/tmo-crawl.png：ほふく。うしろ・横・前／out/tmo-bounce.png：はねる。うしろ・横）
// 数字：ほふくは武器をしまう・体がいちばん低い隙間（0.8）の天井に入らない・顔が前を向く（ふつうの丸い目）・ヒレが左右かわりばんこに床につく（ついている間は床から浮かない）・
// 止まるとヒレも止まる・出ると武器が戻り形が元どおり／はねるは1回転して着地・形が元どおり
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
  await p.click('#t-tap'); await p.waitForTimeout(300);
  // ためしの部屋（はね台 z 26.5〜29.5・高さ 0.35／低い隙間 z 43〜47・天井 1.0）
  await ev(() => { const d = document.createElement('div'); window.PenTrial.button(d, PenGame); d.querySelector('button').click(); });
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await p.addStyleTag({ content: 'body > *:not(#game), #game > *:not(#c) { visibility: hidden !important; }' });
  await ev(() => {
    __dbg.freeze(true);
    const P = PenGame.player, _v = new THREE.Vector3();
    P.setWeapon('iron_sword', true); P.setGear('none', 'none');
    const upd = () => { const r = P.p.root; r.position.copy(P.pos); r.rotation.y = P.yaw; r.updateMatrixWorld(true); };
    // 見えている形の点（骨つきの形は骨で曲げた点）
    const pts = f => { upd(); P.p.root.traverseVisible(m => { if (!m.isMesh || m.userData.ol) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 3) { _v.fromBufferAttribute(a, i); if (m.isSkinnedMesh) m.boneTransform(i, _v); _v.applyMatrix4(m.matrixWorld); f(m, _v); } }); };
    // 見えている形のいちばん高い所（ペンペン全体）
    window.__top = () => { let t = -9; pts((m, v) => { t = Math.max(t, v.y); }); return t; };
    // ヒレのいちばん低い所（床から。右・左）と、顔の向き（下へ何度。頭の骨についていく組 up の前の向き）
    // ヒレのいちばん前（体のまん中から。向きは +z）も
    window.__crw = () => { const lo = [9, 9], fz = [-9, -9]; pts((m, v) => { const i = P.p.flips.findIndex(F => F.mesh === m); if (i >= 0) { lo[i] = Math.min(lo[i], v.y - P.pos.y); fz[i] = Math.max(fz[i], v.z - P.pos.z); } });
      const u = P.p.up, a = new THREE.Vector3(0, .9, 0).applyMatrix4(u.matrixWorld), d = new THREE.Vector3(0, .9, .6).applyMatrix4(u.matrixWorld).sub(a);
      return { lo, fz, face: Math.atan2(-d.y, Math.hypot(d.x, d.z)) * 180 / Math.PI }; };
    // 目（右・左）：絵の丸のふちの点の高さ÷横の幅と、目のいちばん下とくちばしのいちばん上の差（+ ですきま）
    window.__eye = () => { upd(); let bk = -9; P.p.jaw.traverse(m => { if (m.isMesh && !m.userData.ol) { const b = new THREE.Box3().setFromObject(m); bk = Math.max(bk, b.max.y); } });
      return P.p.eyes.map(e => { const g = e.geometry, A = g.attributes.position; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
        for (let i = 129; i < 161; i++) { _v.fromBufferAttribute(A, i).applyMatrix4(e.matrixWorld); x0 = Math.min(x0, _v.x); x1 = Math.max(x1, _v.x); y0 = Math.min(y0, _v.y); y1 = Math.max(y1, _v.y); }
        return { asp: +((y1 - y0) / (x1 - x0)).toFixed(2), gap: +(y0 - bk).toFixed(3) }; }); };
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
        const P = PenGame.player, lo = P.crawl, c = new THREE.Vector3(P.pos.x, P.pos.y + (lo ? .4 : .6), P.pos.z);
        const o = new THREE.Vector3(...(lo ? { b: [-.5, 1.4, -4.2], B: [-.3, 1.4, -3.4], s: [3.6, .3, .4], f: [.3, .2, 3.2] } : { b: [-.5, 1.2, -4.2], s: [4.4, .4, .2], f: [.4, .6, 3.6] })[v]);
        window.__hid = [];
        if (v !== 'b') { const box = new THREE.Box3(); __dbg.scene.traverse(o => { if (!o.isMesh || !o.visible) return; let a = o; while (a && a !== P.p.model) a = a.parent; if (a) return; box.setFromObject(o); if (((v === 's' && box.min.x > P.pos.x + .4 && box.max.y > .1) || (box.min.y > .05 && box.min.y < 1.5)) && box.max.z > P.pos.z - 3 && box.min.z < P.pos.z + 3) { o.visible = false; __hid.push(o); } }); }
        cam.clearViewOffset(); cam.fov = 40; cam.aspect = 4 / 3; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.position.copy(c).add(o); cam.lookAt(c);
      }, v);
      await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      await p.screenshot({ path: `${SP}/pose/tmo-crawl${name}-${v}.png` });
      await ev(() => { (window.__hid || []).forEach(o => o.visible = true); __dbg.camera.copy(window.__cs); __dbg.camera.updateProjectionMatrix(); });
    }
  };
  // 数字は .06 までの違いを同じとみなす（構えの息〔js/motion.js〕で、立っていても毎コマ少し動くため。2026-12-31）
  const same = (a, b) => typeof a === 'number' ? Math.abs(a - b) < .06 : a && typeof a === 'object' ? !!b && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => same(a[k], b[k])) : a === b;
  const UP = { x: 0, z: 1 };
  await ev(() => { __at(38); __go(60); });
  const r0 = await ev(() => __rest());
  const eye0 = await ev(() => __eye());   // 立っているときの目（くらべる元）

  // ---- ほふく ----
  let n = await ev(() => __go(200, { x: 0, z: 1 }, P => P.crawl));
  ok(n < 200, '低い隙間でほふくになる（' + n + ' コマ）');
  if (SHOT) for (const [d, nm] of [[14, 'c1'], [6, 'c2'], [6, 'c3'], [6, 'c4']]) { await ev(d => __go(d, { x: 0, z: 1 }), d); await shot(nm, ['b', 'B', 's', 'f']); }
  // 1周ちょっと（隙間の中）：いちばん上・顔の向き・ヒレ（床についている間の床からの高さのいちばん大きい所・浮かせている間のいちばん高い所・床に入る深さ）
  await ev(() => { __at(42); __go(30); __go(200, { x: 0, z: 1 }, P => P.crawl && P.slOn && P.crK >= 1); });
  let s = await ev(() => { const P = PenGame.player, D = __dbg.CRW.duty; let top = 0, hid = true, fr = 0, face = [99, -99], st = [0, 0], sw = [0, 0], dn = 9, both = 0, ex = {};
    __go(48, { x: 0, z: 1 }, P => { if (P.crawl && P.slOn) { fr++; top = Math.max(top, __top() - P.pos.y); hid = hid && !P.p.wpn.visible && !P.p.off.visible; ex[P.p.expr] = (ex[P.p.expr] || 0) + 1; const c = __crw(); face[0] = Math.min(face[0], c.face); face[1] = Math.max(face[1], c.face);
      let on = 0; for (let i = 0; i < 2; i++) { const q = ((P.crP + i * .5) % 1 + 1) % 1, y = c.lo[i]; dn = Math.min(dn, y); if (q < D - .02 && q > .02) { st[i] = Math.max(st[i], y); on++; } else if (Math.abs(q - (1 + D) / 2) < .05) sw[i] = Math.max(sw[i], y); } if (on === 2) both++; } return false; });
    const r = v => +v.toFixed(3); return { fr, top: r(top), hid, ex, face: face.map(v => +v.toFixed(1)), st: st.map(r), sw: sw.map(r), dn: r(dn), both, z: r(P.pos.z) }; });
  console.log('ほふくの姿勢 ' + JSON.stringify(s));
  ok(s.fr > 40 && s.z < 47 && s.hid, 'ほふく：武器をしまう（' + s.fr + ' コマ）');
  ok(s.top <= .8, 'ほふく：体がいちばん低い隙間（0.8）の天井に入らない（いちばん上 ' + s.top + '）');
  ok(s.face[0] > -15 && s.face[1] < 25, 'ほふく：顔が前を向く（下へ ' + s.face.join('〜') + '°）');
  ok(Object.keys(s.ex).every(e => /^(normal|blink)$/.test(e)), 'ほふく：進む間もふつうの丸い目 ' + JSON.stringify(s.ex));
  // 頭はつぶさない（holdHead。2026-12-31）：目もくちばしも立っている時の物のまま
  const eye = await ev(() => __eye());
  ok(eye.every((e, i) => e.asp > eye0[i].asp * .9 && e.asp < eye0[i].asp * 1.2 && e.gap > 0), 'ほふく：目が立っているときと同じくらい丸く見えて、くちばしにかぶらない ' + JSON.stringify({ eye, stand: eye0 }));
  ok(Math.max(...s.st) < .03 && s.dn > -.06, 'ほふく：ヒレが床についている間は床から浮かない・床に深く入らない ' + JSON.stringify({ st: s.st, dn: s.dn }));
  ok(Math.min(...s.sw) > .06 && s.both > 0, 'ほふく：ヒレを浮かせて前へもどす・両方ついている時がある（左右かわりばんこ） ' + JSON.stringify({ sw: s.sw, both: s.both }));
  // 止まる：両方のヒレを前へそろえてつき（床の上ですべらない）、ゆっくり息をする（1回 約2.6秒）。かく回数は進まない
  s = await ev(() => { const P = PenGame.player, c0 = P.crP; __go(30, { x: 0, z: 0 }); const c1 = __crw(); let top = 0, lo = [-9, 9], fz = [9, -9], sy = [9, 0], ex = {};
    __go(160, { x: 0, z: 0 }, P => { const c = __crw(); top = Math.max(top, __top() - P.pos.y); lo = [Math.max(lo[0], ...c.lo), Math.min(lo[1], ...c.lo)]; fz = [Math.min(fz[0], ...c.fz), Math.max(fz[1], ...c.fz)];
      const y = P.p.model.scale.y; sy = [Math.min(sy[0], y), Math.max(sy[1], y)]; ex[P.p.expr] = 1; return false; });
    const r = v => +v.toFixed(3); return { sl: P.slOn, dP: r(P.crP - c0), top: r(top), lo: lo.map(r), fz: fz.map(r), fz1: c1.fz.map(r), br: r(sy[1] - sy[0]), ex: Object.keys(ex) }; });
  console.log('ほふくで止まる ' + JSON.stringify(s));
  ok(s.sl && s.dP === 0 && s.ex.every(e => /^(normal|blink)$/.test(e)), 'ほふく：止まるとヒレも止まる（ふつうの顔のまま） ' + JSON.stringify({ sl: s.sl, dP: s.dP, ex: s.ex }));
  ok(s.lo[0] < .03 && s.lo[1] > -.06 && s.fz[0] > .6 && s.fz[1] - s.fz[0] < .04 && Math.abs(s.fz1[0] - s.fz1[1]) < .03, 'ほふく：止まると両方のヒレを前へそろえてつく（床から浮かない・すべらない） ' + JSON.stringify({ lo: s.lo, fz: s.fz, fz1: s.fz1 }));
  ok(s.br > .004 && s.top <= .8, 'ほふく：止まっている間はゆっくり息をする（天井に入らない） ' + JSON.stringify({ br: s.br, top: s.top }));
  s = await ev(() => { const P = PenGame.player; __go(120, { x: 0, z: 1 }, P => !P.crawl && P.pos.z > 47.5); __go(40, { x: 0, z: 0 }); return { sl: P.slOn, vis: P.p.wpn.visible && P.p.off.visible }; });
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
def sheet(out, title, cols, rows, W=280, H=210, L=110, T=64):
    im = Image.new('RGB', (L + W * len(cols), T + H * len(rows)), (250, 248, 240)); d = ImageDraw.Draw(im)
    d.text((10, 6), title, fill=(30, 30, 30), font=F)
    for i, (n, lab) in enumerate(cols): d.text((L + i * W + 8, 34), lab, fill=(30, 30, 30), font=F)
    for j, (v, lab) in enumerate(rows):
        d.text((8, T + j * H + H // 2 - 40), lab, fill=(30, 30, 30), font=F)
        for i, (n, _) in enumerate(cols):
            try: t = Image.open(f'{SP}tmo-crawl{n}-{v}.png').convert('RGB').resize((W, H))
            except FileNotFoundError: continue
            im.paste(t, (L + i * W, T + j * H))
    im.save(sys.argv[1] + '/' + out)
sheet('tmo-crawl.png', 'ほふく（低い隙間・天井1.0）：お餅の形で頭を起こし、ヒレを左右かわりばんこに床について進む・アイアンソード',
      [('c1', 'ほふく'), ('c2', '+0.1秒'), ('c3', '+0.2秒'), ('c4', '+0.3秒')],
      [('b', 'うしろ\\n(試合の\\nカメラ)'), ('B', 'うしろ\\n(天井を\\nかくす)'), ('s', '横'), ('f', '前')])
sheet('tmo-bounce.png', 'はねる（はね台で前へ1回転）・アイアンソード',
      [('b0', 'はね台へ'), ('b1', 'はねる'), ('b2', '+0.13秒'), ('b3', '+0.27秒')],
      [('b', 'うしろ\\n(試合の\\nカメラ)'), ('s', '横')])
`;
    execFileSync('python3', ['-c', py, SP]);
    console.log('画像 out/tmo-crawl.png・out/tmo-bounce.png');
  }
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); console.log(ng.length ? 'NG ' + ng.length : 'ALL OK');
  await b.close();
})();
