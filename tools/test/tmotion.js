// 地形の動きのモーション（1人用）：お腹で滑る（SLD）。本物の試合の画面に定規の坂（30°・幅 3.2m。仕事2の定規と同じかたむき）を置き、
// 時計を止めて1コマずつ滑らせ、数字で確かめて監修のシートを撮る（out/tmo-slide.png：コマ送り、out/tmo-slide-gear.png：頭と体の装備）
// 数字：滑っている間は武器をしまう・お腹が坂にふれる（めりこまない・浮かない）・ヒレと足と頭の装備が坂に入らない・体の傾き・表情・
//       滑り終わると起き上がって武器が戻り、ヒレ・足・体が滑る前と同じ（武器の種類ごと）・当たるとすぐ起き上がる・ジャンプで飛び出す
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

  // 机の上（高さ 6）から 30° の定規の坂で床へ。自分は机の上で -z を向いて始める
  await ev(() => {
    const T = Math.tan(Math.PI / 6), H = 6, L = H / T, z1 = 15, z0 = z1 - L;
    window.__C = { H, T, z0, z1 };
    PenGame.solo.start({
      sky: 0xf3e6cf, map: 22, spawn: { x: 0, z: 17, y: H, yaw: Math.PI },
      build(G) {
        const C = G.col, U = G.util, THREE = G.THREE, root = G.solo.root;
        U.add(new THREE.Mesh(U.BX(40, .1, 50), U.M(0xc99b6b)), 0, -.05, 5, root);                    // 床（見た目だけ）
        U.add(new THREE.Mesh(U.BX(6, H, 6), U.M(0xb98a5a)), 0, H / 2, 18, root); C.box({ x: 0, z: 18, w: 6, d: 6, h: H });   // 机
        const r = U.add(new THREE.Mesh(U.BX(3.2, .3, H * 2), U.M(0xf2c94c)), 0, H / 2 - .15 * Math.cos(Math.PI / 6), (z0 + z1) / 2 - .15 * Math.sin(Math.PI / 6), root);
        r.rotation.x = -Math.PI / 6;                                                                       // 定規（板。下をくぐれる）
        C.ramp({ x: 0, z: (z0 + z1) / 2, w: 3.2, d: L, h: 0, h1: H, thick: .3, slide: true });
      },
    });
  });
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await p.addStyleTag({ content: 'body > *:not(#game), #game > *:not(#c) { visibility: hidden !important; }' });
  await ev(() => {
    __dbg.freeze(true);
    const P = PenGame.player, C = __C, _v = new THREE.Vector3();
    // 坂（または机・床）の面からの高さ。坂の上は面にそった向きで測る
    window.__h = v => v.z > C.z0 && v.z < C.z1 && Math.abs(v.x) < 1.6 ? (v.y - (v.z - C.z0) * C.T) * Math.cos(Math.PI / 6) : v.y - (v.z >= C.z1 && Math.abs(v.x) < 3 ? C.H : 0);
    // 形のいちばん低い点（面からの高さ）
    // 骨つきの形（体とヒレ）は骨の計算をした点で
    window.__low = (o, ev) => { let lo = 9; o.updateMatrixWorld(true); o.traverseVisible(m => { if (!m.isMesh || !m.visible) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += ev || 1) { (m.isSkinnedMesh ? m.boneTransform(i, _v) : _v.fromBufferAttribute(a, i)).applyMatrix4(m.matrixWorld); lo = Math.min(lo, __h(_v)); } }); return lo; };
    window.__at = () => { P.pos.set(0, C.H, 17); P.yaw = Math.PI; P.vy = 0; P.ground = true; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); Object.assign(P, { state: 'idle', st: 0, sld: null, sldT: 0, sldV: 0, gc: null, iT: 0, hp: P.max, flash: 0 }); };
    // n コマ（1/60 秒）すすめる。カメラと火花・砂ぼこりも試合と同じに動かす。opt は最初のコマだけ。stop(P) が true で止める（止めたコマの数を返す）
    window.__go = (n, mv, opt, stop) => { for (let i = 0; i < n; i++) { __dbg.step(1, Object.assign({ move: mv || { x: 0, z: 0 } }, i === 0 ? opt || {} : {})); __dbg.cam(1 / 60); __dbg.fx(1 / 60); if (stop && stop(P)) return i + 1; } return n; };
    // 止まって立っているときの形（滑る前と後でくらべる）
    window.__rest = () => { const p = P.p, r = a => a.map(v => +v.toFixed(3)), o = {};
      p.flips.forEach((F, i) => { const pv = F.pivot; o['f' + i] = r([...pv.position.toArray(), ...pv.quaternion.toArray(), ...pv.scale.toArray(), pv.children[0].rotation.z, F.ext]); });
      p.feet.forEach((f, i) => { o['ft' + i] = r([...f.position.toArray(), f.rotation.x, f.rotation.y, f.rotation.z]); });
      o.m = r([p.model.position.x, p.model.position.z, p.model.rotation.x, p.model.rotation.y]); o.tail = r(p.tail.quaternion.toArray()); o.vis = [p.wpn, p.off].filter(Boolean).map(w => w.visible); o.two = p.two;
      return o; };
  });
  // 1コマ撮る：うしろ（試合のカメラの向き）・前・横。坂の面にそった向きで、自分の近くから撮る（坂の上でカメラが定規の下に入らないように）。撮ったら試合のカメラに戻す
  const shot = async (name, views = ['b', 'f', 's']) => {
    if (!SHOT) return;
    for (const v of views) {
      await ev(v => {
        const cam = __dbg.camera; window.__cs = window.__cs || cam.clone(); window.__cs.copy(cam);
        const P = PenGame.player, n = P.sldNw.clone(), t = P.fwd(); t.addScaledVector(n, -t.dot(n)).normalize();   // 坂の面の向き・坂を下る向き（前）
        const sd = new THREE.Vector3().crossVectors(t, n), c = P.pos.clone().addScaledVector(n, .5);                  // sd：右
        const o = v === 'b' ? t.clone().multiplyScalar(-3.4).addScaledVector(n, 1.5) : v === 'f' ? t.clone().multiplyScalar(3.2).addScaledVector(n, .55) : sd.clone().multiplyScalar(3.4).addScaledVector(n, .3);
        cam.clearViewOffset(); cam.fov = 40; cam.aspect = 4 / 3; cam.updateProjectionMatrix();
        cam.up.set(0, 1, 0); cam.position.copy(c).add(o); cam.lookAt(c);
      }, v);
      await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      await p.screenshot({ path: `${SP}/pose/tmo-${name}-${v}.png` });
      await ev(() => { __dbg.camera.copy(window.__cs); __dbg.camera.updateProjectionMatrix(); });
    }
  };
  const rest = () => ev(() => __rest());
  // 数字は .06 までの違いを同じとみなす（構えの息〔js/motion.js〕で、立っていても毎コマ少し動くため。2026-12-31）
  const same = (a, b) => typeof a === 'number' ? Math.abs(a - b) < .06 : a && typeof a === 'object' ? !!b && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => same(a[k], b[k])) : a === b;
  // 机の上から坂へ歩いて、滑り始めるまで（最大 2 秒）
  const toSlope = () => ev(() => { __at(); __go(60); return __go(120, { x: 0, z: -1 }, null, P => P.slOn); });

  // ---- 片手剣（アイアンソード）：コマ送りを撮りながら確かめる（装備なし） ----
  await ev(() => { PenGame.player.setWeapon('iron_sword', true); PenGame.player.setGear('none', 'none'); __at(); __go(90); });
  const r0 = await rest();
  ok(r0.vis.length === 2 && r0.vis.every(Boolean), '片手剣と盾を持っている ' + JSON.stringify(r0.vis));
  await ev(() => { __at(); __go(60); __go(14, { x: 0, z: -1 }); });
  await shot('0walk');
  const SLDlean = await ev(() => __dbg.SLD.lean * 180 / Math.PI);
  let n = await ev(() => __go(120, { x: 0, z: -1 }, null, P => P.slOn));
  ok(n < 120, '坂に乗ると滑る姿勢になる（' + n + ' コマ）');
  ok(await ev(() => !PenGame.player.p.wpn.visible && !PenGame.player.p.off.visible), '滑っている間は武器と盾をしまう');
  await shot('1in');                               // 乗った瞬間
  // 坂の面の向きのつぶれ（model の大きさ y）を毎コマ記録する（乗った瞬間の ぽよん）
  await ev(() => { window.__sy = []; window.__rec = P => { __sy.push(P.p.model.scale.y); }; });
  await ev(() => __go(5, null, null, __rec)); await shot('2in');      // 0.1 秒
  await ev(() => __go(6, null, null, __rec)); await shot('3in');      // 0.2 秒
  await ev(() => __go(24, null, null, __rec));                        // 0.6 秒：まっすぐ滑る
  let s = await ev(() => { const P = PenGame.player, p = P.p, S = __dbg.SLD;
    const n = new THREE.Vector3(0, Math.cos(Math.PI / 6), -Math.sin(Math.PI / 6));
    // 体の長い軸（足もと → 頭）の、坂の面の向きからの角（倒した角とつぶれを合わせた、見た目の倒れ）
    p.model.updateMatrixWorld(true); const ax = new THREE.Vector3(0, 1, 0).transformDirection(p.sl.matrixWorld);
    let hi = -9; const _v = new THREE.Vector3(), b = p.torso.children[0], a = b.geometry.attributes.position;
    for (let i = 0; i < a.count; i += 3) hi = Math.max(hi, __h(b.boneTransform(i, _v).applyMatrix4(b.matrixWorld)));
    return { body: __low(p.torso.children[0], 3), fl: Math.min(__low(p.flips[0].pivot), __low(p.flips[1].pivot)), ft: Math.min(__low(p.feet[0]), __low(p.feet[1])), head: __low(p.head), hi: +hi.toFixed(3),
      lean: +(2 * Math.acos(Math.min(1, p.sl.quaternion.w)) * 180 / Math.PI).toFixed(1), tilt: +(Math.acos(ax.dot(n)) * 180 / Math.PI).toFixed(1),
      sc: p.model.scale.toArray().map(v => +v.toFixed(3)), sq: S.sq, pk: +Math.min(...__sy).toFixed(3), sq0: +__sy[__sy.length - 1].toFixed(3),
      expr: p.expr, v: +P.sldV.toFixed(1), z: +P.pos.z.toFixed(2), on: P.slOn }; });
  console.log('滑っている姿勢 ' + JSON.stringify(s));
  ok(s.on && s.body > -.03 && s.body < .06, 'お腹が坂にふれる（めりこまない・浮かない） ' + s.body.toFixed(3));
  ok(s.fl > 0 && s.ft > -.02, 'ヒレと足が坂に入らない（ヒレ ' + s.fl.toFixed(3) + '・足 ' + s.ft.toFixed(3) + '）');
  ok(Math.abs(s.sc[1] - s.sq[1]) < .06 && s.sc[0] > 1.15, '体は坂の面にそって低く・横に広くつぶれる（お餅） ' + JSON.stringify(s.sc));
  ok(s.hi < .92, '体は低い（坂からいちばん高い所 ' + s.hi + '。立つと 1.5 くらい）');
  ok(s.pk < s.sq[1] - .04 && Math.abs(s.sq0 - s.sq[1]) < .06, '乗った瞬間は つぶれすぎてから もどる（ぽよん） いちばん ' + s.pk + ' → ' + s.sq0);
  ok(Math.abs(s.lean - SLDlean) < 3 && s.tilt > 75 && s.tilt < 90, '体は前へ倒れ（' + s.lean + '°）、つぶれて坂にそう（長い軸と坂の面の向きの角 ' + s.tilt + '°）');
  ok(s.expr === 'happy', '滑っている顔 ' + s.expr);
  await shot('4slide');
  await ev(() => __go(14, { x: -1, z: 0 }));       // スティックをよこへ：曲がる
  s = await ev(() => ({ body: __low(PenGame.player.p.torso.children[0], 3), fl: Math.min(__low(PenGame.player.p.flips[0].pivot), __low(PenGame.player.p.flips[1].pivot)), x: +PenGame.player.pos.x.toFixed(2), b: +PenGame.player.slB.toFixed(2) }));
  ok(s.body > -.04 && s.fl > -.01 && Math.abs(s.b) > .5, '曲がるときは体をかたむける（お腹とヒレは坂に入らない） ' + JSON.stringify(s));
  await shot('5turn');
  // 床まで滑って、止まったら起き上がる
  n = await ev(() => __go(400, null, null, P => P.slK < 1));
  ok(n < 400, '坂を出て少し滑ったら起き上がり始める（' + n + ' コマ）');
  await ev(() => __go(5)); await shot('6up');      // 起き上がりの途中
  n = await ev(() => __go(60, null, null, P => !P.slOn));
  ok(n <= 14, '起き上がりは 0.2 秒くらい（' + n + ' コマ）');
  ok(await ev(() => PenGame.player.p.wpn.visible && PenGame.player.p.off.visible), '起き上がると武器と盾がもどる');
  await ev(() => __go(6)); await shot('7stand');   // 武器がポンと出る
  await ev(() => __go(90));
  let r1 = await rest();
  ok(same(r0, r1), '滑ったあとの形は滑る前と同じ（片手剣）' + (same(r0, r1) ? '' : ' ' + JSON.stringify(r0) + ' → ' + JSON.stringify(r1)));

  // ---- 武器の種類ごと：しまう・もどる・形が元どおり ----
  for (const id of ['heavy_blade', 'twin_fang', 'blue_blaster', 'blue_sniper', 'iron_knuckle', 'crown_bazooka', 'iron_spear', 'none']) {
    await ev(id => { PenGame.player.setWeapon(id, true); __at(); __go(90); }, id);
    const a = await rest();
    n = await toSlope();
    const hid = await ev(() => { __go(30); const p = PenGame.player.p; return [p.wpn, p.off].filter(Boolean).every(w => !w.visible) && PenGame.player.slOn; });
    await ev(() => { __go(400, null, null, P => !P.slOn); __at(); __go(90); });
    const c = await rest();
    ok(n < 120 && hid && same(a, c), id + '：滑る間はしまい、滑ったあとの形は滑る前と同じ' + (same(a, c) ? '' : ' ' + JSON.stringify(a) + ' → ' + JSON.stringify(c)));
  }
  await ev(() => PenGame.player.setWeapon('iron_sword', true));

  // ---- 当たるとすぐ起き上がる・ジャンプで飛び出す ----
  await toSlope();
  n = await ev(() => { __go(20); const P = PenGame.player; Object.assign(P, { state: 'stun', st: 0, stunDur: .5 }); return __go(30, null, null, P => !P.slOn); });
  ok(n <= 8, 'ひるむとすぐ起き上がる（' + n + ' コマ）');
  await toSlope();
  s = await ev(() => { __go(20); __go(1, null, { jump: true }); __go(8); const P = PenGame.player; const air = !P.ground && P.slOn; const k = __go(200, null, null, P => !P.slOn && P.ground); return { air, k }; });
  ok(s.air && s.k < 200, 'ジャンプで飛び出す（空中でもお腹から）→ 着いたら起き上がる ' + JSON.stringify(s));

  // ---- 頭と体の装備（作者の心配：頭の装備がこわれないか） ----
  const gear = [['knight', 'none'], ['crown', 'cape'], ['wizard', 'pack']];
  for (const [h, bd] of gear) {
    await ev(([h, bd]) => PenGame.player.setGear(h, bd), [h, bd]);
    await toSlope(); await ev(() => __go(36));
    const lo = await ev(() => ({ head: __low(PenGame.player.p.head), body: __low(PenGame.player.p.torso, 5) }));
    ok(lo.head > 0, h + '：頭の装備が坂に入らない ' + lo.head.toFixed(3) + '（体ぜんぶ ' + lo.body.toFixed(3) + '）');
    await shot('g-' + h);
    await ev(() => __go(400, null, null, P => !P.slOn));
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
    W, H, L, T = 300, 225, 96, 64
    im = Image.new('RGB', (L + W * len(cols), T + H * len(rows)), (250, 248, 240)); d = ImageDraw.Draw(im)
    d.text((10, 6), title, fill=(30, 30, 30), font=F)
    for i, (n, lab) in enumerate(cols): d.text((L + i * W + 8, 34), lab, fill=(30, 30, 30), font=F)
    for j, (v, lab) in enumerate(rows):
        d.text((8, T + j * H + H // 2 - 10), lab, fill=(30, 30, 30), font=F)
        for i, (n, _) in enumerate(cols):
            t = Image.open(f'{SP}tmo-{n}-{v}.png').convert('RGB').resize((W, H))
            im.paste(t, (L + i * W, T + j * H))
    im.save(out)
rows = [('b', 'うしろ\\n(試合の\\nカメラ\\nの向き)'), ('f', '前'), ('s', '横')]
sheet(sys.argv[1] + '/tmo-slide.png', [('0walk', '坂へ歩く'), ('1in', '乗った瞬間'), ('2in', '0.1秒'), ('3in', '0.2秒'), ('4slide', '滑る'), ('5turn', '曲がる'), ('6up', '起き上がり'), ('7stand', '立った')], rows, 'お腹で滑る（30°の定規・アイアンソード）')
sheet(sys.argv[1] + '/tmo-slide-gear.png', [('g-knight', 'かぶと'), ('g-crown', '王冠＋マント'), ('g-wizard', '魔女の帽子＋リュック')], rows, 'お腹で滑る：頭と体の装備')
`;
    execFileSync('python3', ['-c', py, SP]);
    console.log('画像 out/tmo-slide.png・out/tmo-slide-gear.png');
  }
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); console.log(ng.length ? 'NG ' + ng.length : 'ALL OK');
  await b.close();
})();
