// 地形の動きのモーション（1人用）：はしご（LAD・ladderAnim）。本物の試合の画面に はしご（高さ 6・段は 0.4 から 0.45 ごと）と上の床を置き、
// 時計を止めて1コマずつ登らせ、数字で確かめて監修のシートを撮る（out/tmo-ladder.png：コマ送り。アイアンソード）
// 数字：つかまる間は武器をしまう・体と足と頭の装備が はしごに入らない・ヒレの先が はしごの前の面につく・いつも片方のヒレはつかんでいる・
//       止まると両方のヒレでつかむ・登る速さと上の床へ乗る所は前と同じ・下りる・下に着くと武器が戻り形が元どおり（武器の種類ごと）・当たると落ちてすぐ元の姿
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

  // はしご：x = 0・z = 5.9（前の面 5.8。奥行き 0.2）・高さ 6。うしろに上の床（高さ 6）。z = 2.6 から +z へ歩いてつかまる
  const FRONT = 5.8, TOP = 6;
  await ev(T => {
    PenGame.solo.start({
      sky: 0xf3e6cf, map: 22, spawn: { x: 0, z: 0, yaw: 0 },
      build(G) {
        const C = G.col, U = G.util, THREE = G.THREE, root = G.solo.root;
        U.add(new THREE.Mesh(U.BX(40, .1, 40), U.M(0xc99b6b)), 0, -.05, 4, root);   // 床（見た目だけ）
        window.__box = [U.add(new THREE.Mesh(U.BX(4, T, 4), U.M(0xb98a5a)), 0, T / 2, 8, root)]; C.box({ x: 0, z: 8, w: 4, d: 4, h: T });
        C.ladder({ x: 0, z: 5.9, w: 1, yaw: 0, h: T });
        const lm = U.M(0x8f6a45);
        for (const s of [-1, 1]) U.add(new THREE.Mesh(U.BX(.08, T, .08), lm), s * .45, T / 2, 5.85, root);
        for (let y = .4; y < T; y += .45) U.add(new THREE.Mesh(U.BX(.9, .06, .06), lm), 0, y, 5.85, root);
      },
    });
  }, TOP);
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await p.addStyleTag({ content: 'body > *:not(#game), #game > *:not(#c) { visibility: hidden !important; }' });
  await ev(F => {
    __dbg.freeze(true);
    const P = PenGame.player, _v = new THREE.Vector3();
    const upd = () => { const r = P.p.root; r.position.copy(P.pos); r.rotation.y = P.yaw; r.updateMatrixWorld(true); };
    // o の見えている形の、いちばん奥（+z）の点が はしごの前の面からどれだけ奥か（はしごの幅の中・高さ 0〜6 だけ）
    window.__dz = (o, ev) => { let d = -9; upd(); o.traverseVisible(m => { if (!m.isMesh || m.userData.ol) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += ev || 1) { _v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); if (Math.abs(_v.x) < .5) d = Math.max(d, _v.z - F); } }); return d; };
    // 上の床の箱（x -2〜2・z 6〜10・高さ F2）にどれだけ入っているか（いちばん深い所。外なら 0）
    window.__in = (o, H, ev) => { let d = 0; upd(); o.traverseVisible(m => { if (!m.isMesh || m.userData.ol) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += ev || 1) { _v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); if (Math.abs(_v.x) < 2 && _v.z > 6 && _v.z < 10 && _v.y < H) d = Math.max(d, Math.min(_v.z - 6, H - _v.y, 2 - Math.abs(_v.x))); } }); return d; };
    // 体（胴）の見えている位置が その1コマだけ飛んだ量のいちばん大きい所（前後のコマの動きの平均からのずれ。速さが変わるだけなら小さい）。
    // lab の頭の字（L はしご・C よじ登り）が変わるコマのまわりだけ max に（よじ登りの中の動きは all。縁をこえるときに体を少し上げる所がある：作者OKの よじ登りと同じ）
    window.__jerk = () => { const r = { p0: null, d: [], l: [], max: 0, at: '' }; return lab => { upd(); const p = P.p.torso.getWorldPosition(new THREE.Vector3()); r.l.push(lab); if (r.l.length > 3) r.l.shift(); if (r.p0) { r.d.push(p.clone().sub(r.p0)); if (r.d.length > 3) r.d.shift(); if (r.d.length === 3) { const v = r.d[1].clone().sub(r.d[0].clone().add(r.d[2]).multiplyScalar(.5)).length(); r.all = Math.max(r.all || 0, v); if (new Set(r.l.map(x => x[0])).size > 1 && v > r.max) { r.max = v; r.at = r.l.join(' '); } } } r.p0 = p; return r; }; };
    // ヒレの先（ヒレの形のいちばん遠い点）
    window.__tip = Fl => { upd(); const m = Fl.pivot.children[0].children[0], a = m.geometry.attributes.position, pv = Fl.pivot.getWorldPosition(new THREE.Vector3()); let best = null, bd = -1; for (let i = 0; i < a.count; i++) { _v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); const d = _v.distanceTo(pv); if (d > bd) { bd = d; best = _v.clone(); } } return best; };
    window.__at = () => { P.pos.set(0, 0, 2.6); P.yaw = 0; P.vy = 0; P.ground = true; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); Object.assign(P, { state: 'idle', st: 0, clb: null, lad: null, sld: null, sldT: 0, gc: null, iT: 0, hp: P.max, flash: 0 }); };
    window.__go = (n, mv, opt, stop) => { for (let i = 0; i < n; i++) { __dbg.step(1, Object.assign({ move: mv || { x: 0, z: 0 } }, i === 0 ? opt || {} : {})); __dbg.cam(1 / 60); __dbg.fx(1 / 60); if (stop && stop(P)) return i + 1; } return n; };
    window.__rest = () => { const p = P.p, r = a => a.map(v => +v.toFixed(3)), o = {};
      p.flips.forEach((Fl, i) => { const pv = Fl.pivot; o['f' + i] = r([...pv.position.toArray(), ...pv.quaternion.toArray(), ...pv.scale.toArray(), pv.children[0].rotation.z, Fl.ext]); });
      p.feet.forEach((f, i) => { o['ft' + i] = r([...f.position.toArray(), f.rotation.x, f.rotation.y, f.rotation.z]); });
      o.m = r([p.model.position.x, p.model.position.y, p.model.position.z, p.model.rotation.x, p.model.rotation.y, p.model.rotation.z]); o.tail = r(p.tail.quaternion.toArray()); o.vis = [p.wpn, p.off].filter(Boolean).map(w => w.visible); o.two = p.two;
      return o; };
    // はしごへ歩いて、つかまるまで
    window.__toLad = () => { __at(); __go(30); return __go(120, { x: 0, z: 1 }, null, P => !!P.lad); };
    // 1コマずつ動かしながら測る（n コマ・入力 mv）。体・足・ヒレ・頭の装備の奥・ヒレの先・いつも片方はつかんでいるか
    window.__meas = (n, mv) => {
      const p = P.p, r = { body: -9, feet: -9, flip: -9, head: -9, tipZ: [9, -9], tipY: 0, free: 0, hid: true, expr: {}, frames: 0, maxS: 0 };
      for (let i = 0; i < n && P.lad; i++) {
        __go(1, mv);
        if (!P.ldOn) break;
        r.body = Math.max(r.body, __dz(p.torso.children[0], 3)); r.feet = Math.max(r.feet, __dz(p.feet[0]), __dz(p.feet[1]));
        r.flip = Math.max(r.flip, __dz(p.flips[0].pivot), __dz(p.flips[1].pivot)); r.head = Math.max(r.head, __dz(p.head));
        const S = P.ldS;
        if (S.k >= 1) {
          if (S.h[0].u < 1 && S.h[1].u < 1) r.free++;
          p.flips.forEach((Fl, j) => { const H = S.h[j]; r.maxS = Math.max(r.maxS, Fl.pivot.scale.y); if (H.u < 1) return; const t = __tip(Fl); r.tipZ[0] = Math.min(r.tipZ[0], t.z - F); r.tipZ[1] = Math.max(r.tipZ[1], t.z - F); r.tipY = Math.max(r.tipY, Math.abs(t.y - H.y)); });
        }
        r.hid = r.hid && [p.wpn, p.off].filter(Boolean).every(w => !w.visible); r.expr[p.expr] = 1; r.frames++;
      }
      for (const k of ['body', 'feet', 'flip', 'head', 'tipY', 'maxS']) r[k] = +r[k].toFixed(3);
      r.tipZ = r.tipZ.map(v => +v.toFixed(3)); r.y = +P.pos.y.toFixed(2);
      return r;
    };
  }, FRONT);
  // 1コマ撮る：うしろ（試合のカメラの向き）・前（上の床の箱はうすく）・横。ペンペンの高さについていく
  const shot = async (name, views = ['b', 'f', 's']) => {
    if (!SHOT) return;
    for (const v of views) {
      await ev(v => {
        const cam = __dbg.camera; window.__cs = window.__cs || cam.clone(); window.__cs.copy(cam);
        const P = PenGame.player, c = v === 'g' || v === 'l' ? new THREE.Vector3(P.pos.x, P.pos.y + .7, P.pos.z) : new THREE.Vector3(P.pos.x, P.pos.y + .85, v === 's' && P.pos.z > 5.5 ? P.pos.z : 5.3);
        // b うしろ（はしごを登るときの試合のカメラ）・f 前・s 横・g 上の床から（下りるときの試合のカメラ）・l はしごの下の方から
        const o = new THREE.Vector3(...{ b: [-.6, .9, -4.4], f: [.6, .5, 4.5], s: [4.6, .3, .1], g: [.6, 1.9, 4.2], l: [-.6, .2, -4.6] }[v]);
        if (v === 'f') for (const m of __box) { m.material.transparent = true; m.material.opacity = .25; m.material.depthWrite = false; }
        cam.clearViewOffset(); cam.fov = 40; cam.aspect = 4 / 3; cam.updateProjectionMatrix();
        cam.up.set(0, 1, 0); cam.position.copy(c).add(o); cam.lookAt(c);
      }, v);
      await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      await p.screenshot({ path: `${SP}/pose/tmo-ladder${name}-${v}.png` });
      await ev(() => { __dbg.camera.copy(window.__cs); __dbg.camera.updateProjectionMatrix(); for (const m of __box) { m.material.transparent = false; m.material.opacity = 1; m.material.depthWrite = true; } });
    }
  };
  const rest = () => ev(() => __rest());
  // 数字は .06 までの違いを同じとみなす（構えの息〔js/motion.js〕で、立っていても毎コマ少し動くため。2026-12-31）
  const same = (a, b) => typeof a === 'number' ? Math.abs(a - b) < .06 : a && typeof a === 'object' ? !!b && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => same(a[k], b[k])) : a === b;
  const UP = { x: 0, z: 1 }, DOWN = { x: 0, z: -1 };

  // ---- コマ送り（アイアンソード・装備なし）：つかまる → 登る → 止まる ----
  await ev(() => { PenGame.player.setWeapon('iron_sword', true); PenGame.player.setGear('none', 'none'); __at(); __go(90); });
  const r0 = await rest();
  ok(r0.vis.length === 2 && r0.vis.every(Boolean), '片手剣と盾を持っている ' + JSON.stringify(r0.vis));
  await ev(() => { __at(); __go(30); __go(60, { x: 0, z: 1 }, null, P => P.pos.z > 4.4); });
  await shot('0walk');
  let n = await ev(() => __go(120, { x: 0, z: 1 }, null, P => !!P.lad));
  ok(n < 120, 'はしごへ進むと つかまる（' + n + ' コマ）');
  // はしごの下では、はしごへ押している間だけつかまる（はなすと下に着いて はなれる）ので、押したまま登らせる
  await ev(() => __go(3, { x: 0, z: 1 })); await shot('1grab');
  await ev(() => __go(5, { x: 0, z: 1 })); await shot('2hold');
  const CY = [[4, '3c'], [3, '4c'], [3, '5c'], [3, '6c'], [3, '7c'], [3, '8c']];
  for (const [d, nm] of CY) { await ev(d => __go(d, { x: 0, z: 1 }), d); await shot(nm); }
  await ev(() => __go(30)); await shot('9stop');
  let s = await ev(() => { const S = PenGame.player.ldS; return { u: S.h.map(H => H.u), mv: S.mv, expr: PenGame.player.p.expr }; });
  ok(s.u.every(u => u >= 1) && s.mv === 0 && s.expr !== 'angry', '止まると両方のヒレでつかまる・ふつうの顔 ' + JSON.stringify(s));

  // ---- 登る：下から上の床へ（数字） ----
  n = await ev(() => __toLad());
  let r = await ev(() => __meas(200, { x: 0, z: 1 }));
  console.log('登る ' + JSON.stringify(r));
  ok(r.hid && r.expr.angry, '登る間は武器をしまう・がんばる顔 ' + JSON.stringify(r.expr));
  ok(r.body <= .01 && r.feet <= .03 && r.head <= .01, '体・足・頭が はしごに入らない（体 ' + r.body + '・足 ' + r.feet + '・頭 ' + r.head + '）');
  ok(r.tipZ[0] > -.06 && r.tipZ[1] < .12 && r.tipY < .12, 'つかんだヒレの先が はしごの前の面につく（奥 ' + r.tipZ + '・段から ' + r.tipY + '）');
  ok(r.free === 0, 'いつも片方のヒレはつかんでいる（両方はなれたコマ ' + r.free + '）');
  ok(r.maxS <= 1.45, 'ヒレは 1.45倍までしかのびない（' + r.maxS + '）');
  // 上まで：よじ登りのモーションで上の床へ（はしごの形から飛ばずにつながる）
  s = await ev(() => { let on = 0, body = 0; const J = __jerk(); let j = 0; const n = __go(200, { x: 0, z: 1 }, null, P => { if (P.clOn) { on++; body = Math.max(body, __in(P.p.torso.children[0], 6, 3)); } if (P.pos.y > 4.4) j = J((P.ldOn ? 'L' : P.clOn ? 'C' : '-') + (P.clb ? P.clb.t.toFixed(2) : '')); return P.pos.y > 5.9 && !P.lad && !P.clb; }); const P = PenGame.player; return { n, on, y: +P.pos.y.toFixed(2), vis: P.p.wpn.visible, ld: P.ldOn, body: +body.toFixed(3), jerk: +j.max.toFixed(3), at: j.at, all: +j.all.toFixed(3) }; });
  ok(s.n < 200 && s.on > 25 && s.y === 6 && s.vis && !s.ld && s.body < .03, '上で上の床へ乗る（よじ登りのモーション。体は上の床に入らない）・武器が戻る ' + JSON.stringify(s));
  ok(s.jerk < .02, 'はしごから よじ登りへ 体が飛ばずにつながる（切りかわり ' + s.jerk + '・' + s.at + '。よじ登りの中 ' + s.all + '）');
  // 登る秒（下でつかまってから、上の床へ乗り始めるまで）：前と同じ 1秒に 2.6
  s = await ev(() => { __toLad(); return __go(400, { x: 0, z: 1 }, null, P => !!P.clb); });
  ok(Math.abs(s - Math.round((TOP - 1) / 2.6 * 60)) <= 2, '登る速さは前と同じ（' + s + ' コマ）');

  // ---- 下りる：まん中まで登ってから下へ ----
  await ev(() => { __toLad(); __go(60, { x: 0, z: 1 }); });
  r = await ev(() => __meas(200, { x: 0, z: -1 }));
  console.log('下りる ' + JSON.stringify(r));
  ok(r.body <= .01 && r.feet <= .03 && r.free === 0 && r.tipZ[1] < .12, '下りる：体と足が はしごに入らない・いつも片方のヒレはつかんでいる ' + JSON.stringify(r));
  s = await ev(() => { const P = PenGame.player; __go(20, { x: 0, z: -1 }); return { lad: !!P.lad, ld: P.ldOn, y: P.pos.y, vis: P.p.wpn.visible }; });
  ok(!s.lad && !s.ld && s.y === 0 && s.vis, '下に着くと はしごから はなれて武器が戻る ' + JSON.stringify(s));
  await ev(() => { __at(); __go(90); });
  ok(same(r0, await rest()), 'はしごのあとの形は前と同じ（片手剣）');

  // ---- 上から下りる：上の床で はしごの縁へ歩くと、ふり返って はしごへ下り、下まで下りる ----
  await ev(() => { __at(); PenGame.player.pos.set(0, 6, 7.6); PenGame.player.yaw = Math.PI; __go(30); });
  await shot('d0', ['g', 'l', 's']);
  s = await ev(() => __go(60, { x: 0, z: -1 }, null, P => !!P.clb));
  ok(s < 60 && await ev(() => !!PenGame.player.clb.rev), '上の床で はしごの縁へ歩くと 下り始める（' + s + ' コマ）');
  if (SHOT) for (const [d, nm] of [[4, 'd1'], [5, 'd2'], [8, 'd3'], [8, 'd4'], [8, 'd5'], [14, 'd6'], [8, 'd7'], [8, 'd8']]) { await ev(d => __go(d, { x: 0, z: -1 }), d); await shot(nm, ['g', 'l', 's']); }
  await ev(() => { __at(); PenGame.player.pos.set(0, 6, 7.6); PenGame.player.yaw = Math.PI; __go(30); __go(60, { x: 0, z: -1 }, null, P => !!P.clb); });
  s = await ev(() => {
    const P = PenGame.player, p = P.p, J = __jerk(); let body = 0, feet = 0, hid = true, n = 0, yaw = 0, j = 0;
    n = __go(120, { x: 0, z: -1 }, null, P => { body = Math.max(body, __in(p.torso.children[0], 6, 3)); feet = Math.max(feet, __in(p.feet[0], 6), __in(p.feet[1], 6)); hid = hid && !p.wpn.visible && !p.off.visible; j = J((P.ldOn ? 'L' : P.clOn ? 'C' : '-') + (P.clb ? P.clb.t.toFixed(2) : '')); return P.ldOn; });
    yaw = +P.yaw.toFixed(3);
    return { n, y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), yaw, body: +body.toFixed(3), feet: +feet.toFixed(3), hid, jerk: +j.max.toFixed(3), at: j.at, all: +j.all.toFixed(3) };
  });
  ok(s.n >= 44 && s.n <= 48 && s.y === 5 && Math.abs(s.z - 5.35) < .01 && Math.abs(s.yaw) < .01, 'ふり返って（0.16秒）縁から下りて（0.6秒）はしごにつかまる（' + s.n + ' コマ）' + JSON.stringify(s));
  ok(s.body < .03 && s.feet < .03 && s.hid, '下りる間 体と足が上の床に入らない・武器はしまう ' + JSON.stringify(s));
  ok(s.jerk < .02, '上から はしごへ下りて体が飛ばずにつながる（切りかわり ' + s.jerk + '・' + s.at + '。よじ登りの中 ' + s.all + '）');
  r = await ev(() => __meas(240, { x: 0, z: -1 }));
  console.log('上から下りる ' + JSON.stringify(r));
  ok(r.body <= .01 && r.feet <= .03 && r.free === 0 && r.y === 0, '上から下まで はしごを下りる（体と足が入らない・いつも片方のヒレはつかんでいる）' + JSON.stringify(r));
  s = await ev(() => { const P = PenGame.player; __go(10, { x: 0, z: -1 }); return { lad: !!P.lad, ld: P.ldOn, vis: P.p.wpn.visible }; });
  ok(!s.lad && !s.ld && s.vis, '下に着くと武器が戻る ' + JSON.stringify(s));
  // ジャンプで縁から出ると今までどおり飛び降りる（はしごにつかまらない）
  s = await ev(() => { __at(); const P = PenGame.player; P.pos.set(0, 6, 7.6); P.yaw = Math.PI; __go(30); __go(6, { x: 0, z: -1 }, null, P => !!P.clb); __go(1, { x: 0, z: -1 }, { jump: true }); let c = 0; __go(90, { x: 0, z: -1 }, null, P => { if (P.clb || P.lad) c++; return P.ground && P.pos.y < .1; }); return { c, y: +P.pos.y.toFixed(2) }; });
  ok(s.c === 0 && s.y === 0, 'ジャンプで縁から出ると飛び降りる（はしごにつかまらない） ' + JSON.stringify(s));
  await ev(() => { __at(); __go(60); });
  ok(same(r0, await rest()), '上から下りたあとの形も前と同じ（片手剣）');

  // ---- 武器の種類ごと：しまう・もどる・形が元どおり ----
  for (const id of ['heavy_blade', 'twin_fang', 'blue_blaster', 'blue_sniper', 'iron_knuckle', 'crown_bazooka', 'iron_spear', 'none']) {
    await ev(id => { PenGame.player.setWeapon(id, true); __at(); __go(90); }, id);
    const a = await rest();
    n = await ev(() => __toLad());
    const hid = await ev(() => { __go(40, { x: 0, z: 1 }); const p = PenGame.player.p; return [p.wpn, p.off].filter(Boolean).every(w => !w.visible) && PenGame.player.ldOn; });
    await ev(() => { __go(200, { x: 0, z: -1 }, null, P => !P.ldOn); __at(); __go(90); });
    const c = await rest();
    ok(n < 120 && hid && same(a, c), id + '：つかまる間はしまい、下りたあとの形は前と同じ' + (same(a, c) ? '' : ' ' + JSON.stringify(a) + ' → ' + JSON.stringify(c)));
  }
  await ev(() => PenGame.player.setWeapon('iron_sword', true));

  // ---- 当たると落ちて、すぐ元の姿 ----
  await ev(() => __toLad());
  s = await ev(() => { __go(40, { x: 0, z: 1 }); const P = PenGame.player; P.hurt(5, null, false, new THREE.Vector3(0, 0, -1)); __go(1); return { lad: !!P.lad, ld: P.ldOn, th: +P.p.model.rotation.x.toFixed(3), sc: P.p.flips[0].pivot.scale.y, vis: P.p.wpn.visible }; });
  ok(!s.lad && !s.ld && Math.abs(s.th) < .05 && s.sc === 1 && s.vis, 'はしごの途中で当たると落ちて、すぐ元の姿にもどる ' + JSON.stringify(s));
  // ジャンプで手をはなす
  await ev(() => { __at(); __go(10); });
  await ev(() => __toLad());
  s = await ev(() => { __go(30, { x: 0, z: 1 }); const P = PenGame.player; __go(1, { x: 0, z: 0 }, { jump: true }); __go(1); return { lad: !!P.lad, ld: P.ldOn, vis: P.p.wpn.visible }; });
  ok(!s.lad && !s.ld && s.vis, 'ジャンプで手をはなすと元の姿 ' + JSON.stringify(s));
  await ev(() => { __at(); __go(60); });

  // ---- 頭と体の装備 ----
  for (const [h, bd] of [['knight', 'none'], ['crown', 'cape'], ['wizard', 'pack']]) {
    await ev(([h, bd]) => PenGame.player.setGear(h, bd), [h, bd]);
    await ev(() => __toLad());
    const m = await ev(() => __meas(80, { x: 0, z: 1 }));
    ok(m.head <= .03 && m.frames > 70, h + '・' + bd + '：頭の装備が はしごに入らない（' + m.head + '）');
    await ev(() => { __at(); __go(30); });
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
    W, H, L, T = 240, 180, 96, 64
    im = Image.new('RGB', (L + W * len(cols), T + H * len(rows)), (250, 248, 240)); d = ImageDraw.Draw(im)
    d.text((10, 6), title, fill=(30, 30, 30), font=F)
    for i, (n, lab) in enumerate(cols): d.text((L + i * W + 8, 34), lab, fill=(30, 30, 30), font=F)
    for j, (v, lab) in enumerate(rows):
        d.text((8, T + j * H + H // 2 - 30), lab, fill=(30, 30, 30), font=F)
        for i, (n, _) in enumerate(cols):
            t = Image.open(f'{SP}tmo-ladder{n}-{v}.png').convert('RGB').resize((W, H))
            im.paste(t, (L + i * W, T + j * H))
    im.save(out)
rows = [('b', 'うしろ\\n(試合の\\nカメラ\\nの向き)'), ('f', '前\\n(箱は\\nうすく)'), ('s', '横')]
sheet(sys.argv[1] + '/tmo-ladder-down.png', [('d0', '縁へ歩く'), ('d1', 'ふり返る'), ('d2', '0.15秒'), ('d3', '0.28秒'), ('d4', '0.42秒'), ('d5', '0.55秒'), ('d6', 'つかまる'), ('d7', '下りる'), ('d8', '+0.13秒')], [('g', '上の床\\nから\\n(試合の\\nカメラ\\nの向き)'), ('l', 'はしご\\nの方\\nから'), ('s', '横')], 'はしごを上から下りる（ふり返る 0.16秒 → 縁から下りる 0.6秒 → はしごを下りる・アイアンソード）')
sheet(sys.argv[1] + '/tmo-ladder.png', [('0walk', 'はしごへ'), ('1grab', 'つかむ 0.05秒'), ('2hold', '0.13秒'), ('3c', '0.2秒'), ('4c', '0.25秒'), ('5c', '0.3秒'), ('6c', '0.35秒'), ('7c', '0.4秒'), ('8c', '0.45秒'), ('9stop', '止まる')], rows, 'はしご（つかまる → 登る〔左右のヒレで1まわり 約0.3秒〕→ 止まる・アイアンソード）')
`;
    execFileSync('python3', ['-c', py, SP]);
    console.log('画像 out/tmo-ladder.png・out/tmo-ladder-down.png');
  }
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); console.log(ng.length ? 'NG ' + ng.length : 'ALL OK');
  await b.close();
})();
