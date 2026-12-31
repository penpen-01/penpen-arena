// ペンペンの骨（BONE。体：お腹・胸・頭、ヒレ：付け根・中ほど）。そうび画面のペンペンで数字を確かめる（画像は撮らない）
// 骨が 0 なら今までと同じ形（骨の計算あり／なしで描いた絵が同じ・点の位置が同じ・頭の骨についていく部品が今までの置き方）・
// 曲げると体が曲がり、目・くちばし・ヒレの付け根が曲げた体についていく・ヒレの中ほどが曲がり手の点もついていく（曲げられる角まで）・
// ヒレをのばしても（グローブのパンチ）骨が合う・ふだんの動き（anim）で骨が 0 にもどる・骨の組は1羽に1つ（7本）。約10秒
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 480 } });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300);
  await p.click('#h-eq'); await p.waitForTimeout(500);
  await ev(() => {
    const D = __dbg, f = D.player, P = f.p, _v = new THREE.Vector3(), _w = new THREE.Vector3();
    f.update = function () {};   // そうび画面のふだんの動きを止める（骨は自分で動かす）
    window.__P = P;
    for (const b of [P.bc, P.bh, P.flips[0].fm, P.flips[1].fm]) b.quaternion.identity();   // 立っている時の息（js/motion.js）で少し曲がっているので、骨を 0 にしてから見る
    // 形の点のずれ（骨の計算をした点と元の点。形の座標）のいちばん大きい値
    window.__rest = m => { m.updateMatrixWorld(true); const a = m.geometry.attributes.position; let d = 0; for (let i = 0; i < a.count; i++) d = Math.max(d, m.boneTransform(i, _v).distanceTo(_w.fromBufferAttribute(a, i))); return d; };
    // 2つの置き方（世界の座標の行列）のちがい
    window.__md = (a, b) => { let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(a.elements[i] - b.elements[i])); return d; };
    // 試合のカメラのように、うしろ上から見て描いた絵（256×256 の色）
    window.__draw = () => {
      const r = D.renderer, cam = new THREE.PerspectiveCamera(40, 1, .1, 50), c = f.pos.clone(); c.y += .8;
      cam.position.set(c.x + 1.2, c.y + .9, c.z + 3.2); cam.lookAt(c);
      const rt = new THREE.WebGLRenderTarget(256, 256), px = new Uint8Array(256 * 256 * 4);
      D.scene.updateMatrixWorld(true); r.setRenderTarget(rt); r.render(D.scene, cam); r.readRenderTargetPixels(rt, 0, 0, 256, 256, px); r.setRenderTarget(null); rt.dispose();
      return px;
    };
    window.__cmp = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 8) n++; return n; };
    // 骨つきの材質の骨の計算を切りかえる（false：形をそのまま描く）
    window.__skin = on => { const ms = new Set(); P.root.traverse(o => { if (o.isSkinnedMesh) ms.add(o.material); }); for (const m of ms) { m.skinning = on; m.needsUpdate = true; } return ms.size; };
  });

  // ---- 骨の組 ----
  let s = await ev(() => { const P = __P, B = P.torso.children[0]; let sk = 0; P.root.traverse(o => { if (o.isSkinnedMesh) sk++; });
    return { body: B.isSkinnedMesh && B.material === P.mats[0], bones: P.skel.bones.length, sk, same: [P.flips[0].mesh, P.flips[1].mesh].every(m => m.skeleton === P.skel) && B.skeleton === P.skel }; });
  ok(s.body && s.bones === 7 && s.sk === 6 && s.same, '骨の組は1羽に1つ（7本）・骨つきの形は体とヒレ（と輪郭線）の6つ ' + JSON.stringify(s));

  // ---- 骨が 0：今までと同じ ----
  s = await ev(() => { const P = __P; return { body: __rest(P.torso.children[0]), r: __rest(P.flips[0].mesh), l: __rest(P.flips[1].mesh), ol: __rest(P.torso.children[0].children[0]) }; });
  ok(Object.values(s).every(v => v < 1e-5), '骨が 0 なら、体とヒレと輪郭線の点は元の形のまま ' + JSON.stringify(s));
  s = await ev(() => { const P = __P; P.root.updateMatrixWorld(true);
    return { up: __md(P.up.matrixWorld, P.torso.matrixWorld), ff: Math.max(...P.flips.map(F => __md(F.ff.matrixWorld, F.pivot.children[0].matrixWorld))) }; });
  ok(s.up < 1e-6 && s.ff < 1e-6, '骨が 0 なら、頭の骨についていく組（目・くちばし・ヒレ・装備）と手の点の組は今までと同じ置き方 ' + JSON.stringify(s));
  s = await ev(() => { const P = __P, a = __draw(); const n = __skin(false); const b = __draw(); __skin(true); const c = __draw(); return { n, d: __cmp(a, b), back: __cmp(a, c) }; });
  ok(s.n === 3 && s.d <= 3 && s.back === 0, '骨が 0 なら、骨の計算あり／なしで描いた絵が同じ（ちがう点 ' + s.d + '）' + JSON.stringify(s));
  // ヒレをのばしても（グローブのパンチ）骨が合う
  s = await ev(() => { const P = __P, F = P.flips[0]; __dbg.flipExt(F, 1.45); P.root.updateMatrixWorld(true);
    const r = { pt: __rest(F.mesh), ol: __rest(F.mesh.children[0]), hand: +F.hand.getWorldPosition(new THREE.Vector3()).distanceTo(F.pivot.children[0].localToWorld(new THREE.Vector3(0, -.44 * 1.45, 0))).toFixed(6) };
    __dbg.flipExt(F, 1); P.root.updateMatrixWorld(true); r.back = __rest(F.mesh); return r; });
  ok(s.pt < 1e-5 && s.ol < 1e-5 && s.hand < 1e-6 && s.back < 1e-5, 'ヒレを 1.45倍にのばしても骨が合う（もどしても） ' + JSON.stringify(s));

  // ---- 曲げる ----
  s = await ev(() => {
    const P = __P, B = P.torso.children[0], a = B.geometry.attributes.position, W = B.geometry.attributes.skinWeight, v = new THREE.Vector3(), w = new THREE.Vector3();
    P.root.updateMatrixWorld(true); const top0 = B.localToWorld(v.set(0, 1.42, 0)).clone(), eye0 = P.eyes[0].getWorldPosition(new THREE.Vector3());
    __dbg.bendBody(P, -.35, -.65); P.root.updateMatrixWorld(true);
    // 頭の骨だけが効く点は、頭の骨についていく組と同じに動く（目・くちばしが顔からずれない）。くちばしの付け根の下の体のずれも小さい
    let head = 0, beak = 0, top = 0, it = 0;
    for (let i = 0; i < a.count; i++) {
      B.boneTransform(i, v).applyMatrix4(B.matrixWorld); w.fromBufferAttribute(a, i).applyMatrix4(P.up.matrixWorld);
      const hw = W.getZ(i), y = a.getY(i);
      if (hw > .999) head = Math.max(head, v.distanceTo(w));
      if (Math.abs(a.getX(i)) < .14 && a.getZ(i) > .3 && y > .825 && y < .99) beak = Math.max(beak, v.distanceTo(w));   // くちばしの付け根（高さ 0.826〜0.983）の下の体   // くちばしの付け根の下の体
      if (y > 1.419) { top = Math.max(top, v.distanceTo(top0)); it = i; }
    }
    const eye = P.eyes[0].getWorldPosition(new THREE.Vector3()).distanceTo(eye0);
    return { head: +head.toFixed(6), beak: +beak.toFixed(4), top: +top.toFixed(3), eye: +eye.toFixed(3), bent: P.bent };
  });
  ok(s.bent && s.top > .4 && s.eye > .3, '胸と頭の骨を起こすと、頭のてっぺんと目が動く ' + JSON.stringify(s));
  ok(s.head < 1e-5 && s.beak < .005, '曲げても目・くちばし・ヒレの付け根は顔の上にのったまま（頭の骨だけの点のずれ ' + s.head + '・くちばしのまわり ' + s.beak + '）');
  s = await ev(() => { const P = __P, a = __draw(); __dbg.unbend(P); const b = __draw(); return { d: __cmp(a, b) }; });
  ok(s.d > 200, '曲げた絵は曲げない絵とちがう（骨の計算が絵に効いている。ちがう点 ' + s.d + '）');

  // ---- ヒレの中ほど ----
  s = await ev(() => {
    const P = __P, F = P.flips[0], M = F.mesh, a = M.geometry.attributes.position, v = new THREE.Vector3();
    P.root.updateMatrixWorld(true); const h0 = F.hand.getWorldPosition(new THREE.Vector3());
    // 手の点にいちばん近い、ヒレの先の点
    let ti = 0, td = 9; for (let i = 0; i < a.count; i++) { const d = M.localToWorld(v.fromBufferAttribute(a, i)).distanceTo(h0); if (d < td) { td = d; ti = i; } }
    __dbg.bendFlip(P, F, .5); P.root.updateMatrixWorld(true);
    const h1 = F.hand.getWorldPosition(new THREE.Vector3()), t1 = M.boneTransform(ti, v).applyMatrix4(M.matrixWorld);
    // 内側（ベージュ）は体の方：右のヒレを内へ巻くと、手は体のまん中に近づく
    const c = P.torso.getWorldPosition(new THREE.Vector3()), inn = Math.hypot(h1.x - c.x, h1.z - c.z) < Math.hypot(h0.x - c.x, h0.z - c.z);
    __dbg.bendFlip(P, F, 3); const ang = +(2 * Math.acos(Math.min(1, Math.abs(F.fm.quaternion.w)))).toFixed(3);
    return { move: +h1.distanceTo(h0).toFixed(3), tip: +Math.abs(t1.distanceTo(h1) - td).toFixed(4), inn, ang };
  });
  ok(s.move > .05 && s.tip < .01 && s.inn, 'ヒレの中ほどを曲げると手の点もついていく（ヒレの先と手の点の間が変わらない）・+ は内側へ ' + JSON.stringify(s));
  ok(Math.abs(s.ang - .6) < .001, 'ヒレの中ほどは BONE.fmax（0.6）までしか曲がらない ' + s.ang);

  // ---- ふだんの動きで 0 にもどる ----
  s = await ev(() => { const P = __P, f = __dbg.player; __dbg.bendBody(P, -.3, -.4); __dbg.bendFlip(P, P.flips[1], .4);
    Object.assign(f, { state: 'idle', st: 0 }); f.anim(1 / 60, 0);
    return { deg: Math.max(...[P.bc, P.bh, P.flips[0].fm, P.flips[1].fm].map(b => +(2 * Math.acos(Math.min(1, Math.abs(b.quaternion.w))) * 180 / Math.PI).toFixed(2))) }; });
  ok(s.deg < 4, 'ふだんの動き（anim）の始めに骨は 0 にもどる（残るのは立っている時の息だけ。4° まで） ' + JSON.stringify(s));

  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); console.log(ng.length ? 'NG ' + ng.length : 'ALL OK');
  await b.close();
})();
