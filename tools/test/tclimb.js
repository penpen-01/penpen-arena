// 地形の動きのモーション（1人用）：よじ登り（CLB・climbAnim）。本物の試合の画面に よじ登れる縁（高さ 1.0・1.5・ジャンプして 2.6）とはしごを置き、
// 時計を止めて1コマずつ登らせ、数字で確かめて監修のシートを撮る（out/tmo-climb.png：コマ送り。高さ 1.5・アイアンソード）
// 数字：登る間は武器をしまう・体と足が縁に入らない・ヒレの先が縁につく（入りすぎない）・頭の装備が縁に入らない・表情・登る秒と乗る所は前と同じ・
//       登りおわると武器が戻り、ヒレ・足・体が登る前と同じ（武器の種類ごと）・当たると落ちてすぐ元の姿・はしごの上でもよじ登りのモーション
// SHOT=0 で画像を撮らない（数字だけ。速い）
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

  // 縁（よじ登れる箱）を x ごとに並べる。どれも z = 4 に壁の面があり、z = 0 から +z へ歩いて登る。はしごは x = 18（上の床 4）
  const LEDGES = [{ x: 0, h: 1.5 }, { x: 6, h: 1 }, { x: 12, h: 2.6 }];
  await ev(L => {
    window.__L = L;
    PenGame.solo.start({
      sky: 0xf3e6cf, map: 22, spawn: { x: 0, z: 0, yaw: 0 },
      build(G) {
        const C = G.col, U = G.util, THREE = G.THREE, root = G.solo.root;
        U.add(new THREE.Mesh(U.BX(60, .1, 40), U.M(0xc99b6b)), 9, -.05, 4, root);   // 床（見た目だけ）
        window.__box = [];
        for (const l of L) { const m = U.add(new THREE.Mesh(U.BX(4, l.h, 4), U.M(0xc49a62)), l.x, l.h / 2, 6, root); C.box({ x: l.x, z: 6, w: 4, d: 4, h: l.h, ledge: true }); __box.push(m); }
        __box.push(U.add(new THREE.Mesh(U.BX(4, 4, 4), U.M(0xb98a5a)), 18, 2, 8, root)); C.box({ x: 18, z: 8, w: 4, d: 4, h: 4 });
        C.ladder({ x: 18, z: 5.9, w: 1, yaw: 0, h: 4 });
        for (const s of [-1, 1]) U.add(new THREE.Mesh(U.BX(.08, 4, .08), U.M(0x8f6a45)), 18 + s * .45, 2, 5.85, root);
        for (let y = .4; y < 4; y += .45) U.add(new THREE.Mesh(U.BX(.9, .06, .06), U.M(0x8f6a45)), 18, y, 5.85, root);
      },
    });
  }, LEDGES);
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await p.addStyleTag({ content: 'body > *:not(#game), #game > *:not(#c) { visibility: hidden !important; }' });
  await ev(() => {
    __dbg.freeze(true);
    const P = PenGame.player, _v = new THREE.Vector3();
    // 縁の箱（x の中心 cx・高さ h。z0 から奥へ 4・はば 4）にどれだけ入っているか（いちばん深い所。外なら 0）
    // 時計を止めて1コマずつ動かすと画面を描かないので、体の位置（root）から行列を作りなおしてから測る
    const upd = () => { const r = P.p.root; r.position.copy(P.pos); r.rotation.y = P.yaw; r.updateMatrixWorld(true); };
    window.__in = (o, cx, h, ev, z0 = 4) => { let d = 0; upd(); o.traverseVisible(m => { if (!m.isMesh) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += ev || 1) { _v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); if (Math.abs(_v.x - cx) < 2 && _v.z > z0 && _v.z < z0 + 4 && _v.y < h) d = Math.max(d, Math.min(_v.z - z0, h - _v.y, 2 - Math.abs(_v.x - cx))); } }); return d; };
    // ヒレの先（ヒレの形のいちばん遠い点）
    window.__tip = F => { upd(); const m = F.pivot.children[0].children[0], a = m.geometry.attributes.position, pv = F.pivot.getWorldPosition(new THREE.Vector3()); let best = null, bd = -1; for (let i = 0; i < a.count; i++) { _v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); const d = _v.distanceTo(pv); if (d > bd) { bd = d; best = _v.clone(); } } return best; };
    window.__at = x => { P.pos.set(x, 0, 2.6); P.yaw = 0; P.vy = 0; P.ground = true; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); Object.assign(P, { state: 'idle', st: 0, clb: null, lad: null, sld: null, sldT: 0, gc: null, iT: 0, hp: P.max, flash: 0 }); };
    // n コマ（1/60 秒）すすめる。カメラと砂ぼこりも試合と同じに動かす。opt は最初のコマだけ。stop(P) が true で止める（止めたコマの数を返す）
    window.__go = (n, mv, opt, stop) => { for (let i = 0; i < n; i++) { __dbg.step(1, Object.assign({ move: mv || { x: 0, z: 0 } }, i === 0 ? opt || {} : {})); __dbg.cam(1 / 60); __dbg.fx(1 / 60); if (stop && stop(P)) return i + 1; } return n; };
    // 止まって立っているときの形（登る前と後でくらべる）
    window.__rest = () => { const p = P.p, r = a => a.map(v => +v.toFixed(3)), o = {};
      p.flips.forEach((F, i) => { const pv = F.pivot; o['f' + i] = r([...pv.position.toArray(), ...pv.quaternion.toArray(), ...pv.scale.toArray(), pv.children[0].rotation.z, F.ext]); });
      p.feet.forEach((f, i) => { o['ft' + i] = r([...f.position.toArray(), f.rotation.x, f.rotation.y, f.rotation.z]); });
      o.m = r([p.model.position.x, p.model.position.y, p.model.position.z, p.model.rotation.x, p.model.rotation.y]); o.tail = r(p.tail.quaternion.toArray()); o.vis = [p.wpn, p.off].filter(Boolean).map(w => w.visible); o.two = p.two;
      return o; };
    // 縁へ歩いて（ジャンプして）、よじ登り始めるまで
    window.__toLedge = (x, jump) => { __at(x); __go(30); if (jump) { __go(10, { x: 0, z: 1 }); __go(1, { x: 0, z: 1 }, { jump: true }); } return __go(120, { x: 0, z: 1 }, null, P => !!P.clb); };
  });
  // 1コマ撮る：うしろ（試合のカメラの向き）・前（縁の上から。箱はうすく）・横。撮ったら試合のカメラに戻す
  const shot = async (name, views = ['b', 'f', 's']) => {
    if (!SHOT) return;
    for (const v of views) {
      await ev(v => {
        const cam = __dbg.camera; window.__cs = window.__cs || cam.clone(); window.__cs.copy(cam);
        const P = PenGame.player, c = new THREE.Vector3(P.pos.x, 1.45, 3.9);   // 縁の高さ 1.5 のまわり（どのコマも同じ所から撮る）
        const o = v === 'b' ? new THREE.Vector3(-.5, 1.4, -4.6) : v === 'f' ? new THREE.Vector3(.5, 1.3, 4.6) : new THREE.Vector3(4.9, .2, .1);
        if (v === 'f') for (const m of __box) { m.material.transparent = true; m.material.opacity = .3; m.material.depthWrite = false; }
        cam.clearViewOffset(); cam.fov = 40; cam.aspect = 4 / 3; cam.updateProjectionMatrix();
        cam.up.set(0, 1, 0); cam.position.copy(c).add(o); cam.lookAt(c);
      }, v);
      await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      await p.screenshot({ path: `${SP}/pose/tmo-climb${name}-${v}.png` });
      await ev(() => { __dbg.camera.copy(window.__cs); __dbg.camera.updateProjectionMatrix(); for (const m of __box) { m.material.transparent = false; m.material.opacity = 1; m.material.depthWrite = true; } });
    }
  };
  const rest = () => ev(() => __rest());
  // 数字は .06 までの違いを同じとみなす（構えの息〔js/motion.js〕で、立っていても毎コマ少し動くため。2026-12-31）
  const same = (a, b) => typeof a === 'number' ? Math.abs(a - b) < .06 : a && typeof a === 'object' ? !!b && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => same(a[k], b[k])) : a === b;
  // 1コマずつ登り、いちばん深く縁に入った所などを数える（cx：縁の x）
  const measure = (cx, h) => ev(([cx, h]) => {
    const P = PenGame.player, p = P.p, r = { body: 0, feet: 0, flip: 0, head: 0, tipMax: 0, tipK: 0, maxTh: 0, frames: 0, expr: {}, hid: true, x: 0 };
    for (let i = 0; i < 80 && P.clb; i++) {
      const k = P.clb.t / 0.55;
      const mx = (key, v) => { if (v > r[key]) { r[key] = v; r[key + 'K'] = +k.toFixed(2); } };
      mx('body', __in(p.torso.children[0], cx, h, 3)); mx('feet', Math.max(__in(p.feet[0], cx, h), __in(p.feet[1], cx, h)));
      if (k >= .16) mx('flip', Math.max(__in(p.flips[0].pivot, cx, h), __in(p.flips[1].pivot, cx, h)));   // 縁についてから（始めは武器を持っていた形で、壁へ押しつけるともとから壁に入る） mx('head', __in(p.head, cx, h));
      // ヒレをついている間（縁を押す）：ヒレの先が縁の上の面にどれだけ近いか
      if (k > .3 && k < .65) for (const F of p.flips) { const t = __tip(F), d = Math.abs(t.y - h) + Math.max(0, 4 - t.z); if (d > r.tipMax) { r.tipMax = d; r.tipK = +k.toFixed(2); } }
      r.maxTh = Math.max(r.maxTh, p.model.rotation.x); r.expr[p.expr] = 1; r.hid = r.hid && [p.wpn, p.off].filter(Boolean).every(w => !w.visible);
      r.frames++; __go(1, { x: 0, z: 1 });
    }
    r.y = +P.pos.y.toFixed(3); r.z = +P.pos.z.toFixed(2); r.x = +P.pos.x.toFixed(2); r.clOn = P.clOn;
    for (const k of ['body', 'feet', 'flip', 'head', 'tipMax', 'maxTh']) r[k] = +r[k].toFixed(3);
    return r;
  }, [cx, h]);
  const report = (name, r, h) => {
    console.log(name + ' ' + JSON.stringify(r));
    ok(r.frames >= 32 && r.frames <= 34 && r.y === h && r.z > 4.5 && r.z < 5, name + '：登る秒（' + r.frames + ' コマ）と乗る所は前と同じ（高さ ' + r.y + '・z ' + r.z + '）');
    ok(r.body < .03 && r.feet < .02, name + '：体と足が縁に入らない（体 ' + r.body + '・足 ' + r.feet + '）');
    ok(r.flip < .07 && r.tipMax < .12, name + '：ヒレの先が縁につく（縁の面から ' + r.tipMax + '・' + r.tipK + '）・入りすぎない（' + r.flip + '）');
    ok(r.hid && r.expr.angry, name + '：登る間は武器をしまう・がんばる顔 ' + JSON.stringify(r.expr));
  };

  // ---- 高さ 1.5（歩いて登れるいちばん高い縁）：コマ送りを撮りながら確かめる（アイアンソード・装備なし） ----
  await ev(() => { PenGame.player.setWeapon('iron_sword', true); PenGame.player.setGear('none', 'none'); __at(0); __go(90); });
  const r0 = await rest();
  ok(r0.vis.length === 2 && r0.vis.every(Boolean), '片手剣と盾を持っている ' + JSON.stringify(r0.vis));
  await ev(() => { __at(0); __go(30); __go(8, { x: 0, z: 1 }); });
  await shot('0walk');
  let n = await ev(() => __go(120, { x: 0, z: 1 }, null, P => !!P.clb));
  ok(n < 120, '縁へ押すとよじ登る（' + n + ' コマ）');
  const KS = [[3, '1crouch'], [3, '2reach'], [5, '3pull'], [5, '4pull'], [4, '5over'], [5, '6over'], [5, '7land']];
  for (const [d, nm] of KS) { await ev(d => __go(d, { x: 0, z: 1 }), d); await shot(nm); }
  n = await ev(() => __go(30, { x: 0, z: 1 }, null, P => !P.clOn));
  ok(n <= 4, '登りおわると立つ（' + n + ' コマ）');
  ok(await ev(() => PenGame.player.p.wpn.visible && PenGame.player.p.off.visible), '立つと武器と盾がもどる');
  await ev(() => __go(6)); await shot('8stand');
  await ev(() => __go(90));
  let r1 = await rest();
  ok(same(r0, r1), '登ったあとの形は登る前と同じ（片手剣）' + (same(r0, r1) ? '' : ' ' + JSON.stringify(r0) + ' → ' + JSON.stringify(r1)));

  // ---- 高さごと：体・足・ヒレ・時間 ----
  for (const [x, h, jump, name] of [[0, 1.5, false, '高さ1.5'], [6, 1, false, '高さ1.0'], [12, 2.6, true, 'ジャンプして高さ2.6']]) {
    n = await ev(([x, j]) => __toLedge(x, j), [x, jump]);
    if (n >= 120) { ok(false, name + '：よじ登り始めない'); continue; }
    report(name, await measure(x, h), h);
  }

  // ---- 武器の種類ごと：しまう・もどる・形が元どおり ----
  for (const id of ['heavy_blade', 'twin_fang', 'blue_blaster', 'blue_sniper', 'iron_knuckle', 'crown_bazooka', 'iron_spear', 'none']) {
    await ev(id => { PenGame.player.setWeapon(id, true); __at(0); __go(90); }, id);
    const a = await rest();
    n = await ev(() => __toLedge(0));
    const hid = await ev(() => { __go(12, { x: 0, z: 1 }); const p = PenGame.player.p; return [p.wpn, p.off].filter(Boolean).every(w => !w.visible) && PenGame.player.clOn; });
    await ev(() => { __go(60, { x: 0, z: 1 }, null, P => !P.clOn); __at(0); __go(90); });
    const c = await rest();
    ok(n < 120 && hid && same(a, c), id + '：登る間はしまい、登ったあとの形は登る前と同じ' + (same(a, c) ? '' : ' ' + JSON.stringify(a) + ' → ' + JSON.stringify(c)));
  }
  await ev(() => PenGame.player.setWeapon('iron_sword', true));

  // ---- 当たると落ちて、すぐ元の姿 ----
  await ev(() => __toLedge(0));
  let s = await ev(() => { __go(12, { x: 0, z: 1 }); const P = PenGame.player; P.hurt(5, null, false, new THREE.Vector3(0, 0, -1)); __go(1); return { clb: !!P.clb, clOn: P.clOn, th: +P.p.model.rotation.x.toFixed(3), sc: P.p.flips[0].pivot.scale.y, vis: P.p.wpn.visible }; });
  ok(!s.clb && !s.clOn && Math.abs(s.th) < .05 && s.sc === 1 && s.vis, '登る途中で当たると落ちて、すぐ元の姿にもどる ' + JSON.stringify(s));

  // ---- はしごの上：上の床へ乗る所もよじ登りのモーション ----
  s = await ev(() => { __at(18); PenGame.player.pos.z = 4.8; __go(30); let on = 0, ang = 0, body = 0; const n = __go(400, { x: 0, z: 1 }, null, P => { if (P.clOn) { on++; ang = Math.max(ang, P.p.model.rotation.x); body = Math.max(body, __in(P.p.torso.children[0], 18, 4, 3, 6)); } return P.pos.y > 3.9 && !P.lad && !P.clb; }); const P = PenGame.player; return { n, on, ang: +ang.toFixed(2), body: +body.toFixed(3), y: +P.pos.y.toFixed(2), vis: P.p.wpn.visible }; });
  ok(s.n < 400 && s.on > 25 && s.ang > .3 && s.body < .03 && s.y === 4 && s.vis, 'はしごの上で上の床へ乗るときも、よじ登りのモーション（体は上の床に入らない） ' + JSON.stringify(s));

  // ---- 頭と体の装備 ----
  for (const [h, bd] of [['knight', 'none'], ['crown', 'cape'], ['wizard', 'pack']]) {
    await ev(([h, bd]) => PenGame.player.setGear(h, bd), [h, bd]);
    await ev(() => __toLedge(0));
    const r = await measure(0, 1.5);
    ok(r.head < .03 && r.frames >= 32, h + '・' + bd + '：頭の装備が縁に入らない（' + r.head + '）');
  }
  await ev(() => PenGame.player.setGear('none', 'none'));

  // ---- シートにまとめる ----
  if (SHOT) {
    const py = `
import sys
from PIL import Image, ImageDraw, ImageFont
SP = sys.argv[1] + '/pose/'
F = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', 20)
def sheet(out, cols, rows, title):
    W, H, L, T = 270, 203, 96, 64
    im = Image.new('RGB', (L + W * len(cols), T + H * len(rows)), (250, 248, 240)); d = ImageDraw.Draw(im)
    d.text((10, 6), title, fill=(30, 30, 30), font=F)
    for i, (n, lab) in enumerate(cols): d.text((L + i * W + 8, 34), lab, fill=(30, 30, 30), font=F)
    for j, (v, lab) in enumerate(rows):
        d.text((8, T + j * H + H // 2 - 30), lab, fill=(30, 30, 30), font=F)
        for i, (n, _) in enumerate(cols):
            t = Image.open(f'{SP}tmo-climb{n}-{v}.png').convert('RGB').resize((W, H))
            im.paste(t, (L + i * W, T + j * H))
    im.save(out)
rows = [('b', 'うしろ\\n(試合の\\nカメラ\\nの向き)'), ('f', '前\\n(箱は\\nうすく)'), ('s', '横')]
sheet(sys.argv[1] + '/tmo-climb.png', [('0walk', '縁へ歩く'), ('1crouch', '0.05秒'), ('2reach', '0.1秒'), ('3pull', '0.18秒'), ('4pull', '0.27秒'), ('5over', '0.33秒'), ('6over', '0.42秒'), ('7land', '0.5秒'), ('8stand', '立った')], rows, 'よじ登り（高さ1.5の縁・0.55秒・アイアンソード）')
`;
    execFileSync('python3', ['-c', py, SP]);
    console.log('画像 out/tmo-climb.png');
  }
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); console.log(ng.length ? 'NG ' + ng.length : 'ALL OK');
  await b.close();
})();
