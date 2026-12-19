// ボス戦の見上げるカメラ（js/game.js の BCAM・bossCamera）：ためしの部屋のボスの台で高さ 約10m のためしのボスを出し、
// ① 体力の棒が出ていてボスが前にいると見上げる（ボスのてっぺんとペンペンの足が両方画面に入る）② 近づいても入る（少し引く）
// ③ ロックしても入る ④ うしろを向くと元のカメラにもどる ⑤ 倒すと元にもどる。ふつうと肩ごしの両方。
// 画像：out/bcam-far.png・out/bcam-near.png・out/bcam-lock.png（ふつう）・out/bcam-tps.png（肩ごし）
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  const wait = async t => { const c0 = await ev(() => __dbg.clock); await p.waitForFunction(c => __dbg.clock > c, c0 + t, { timeout: 120000 }); };
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#title'); await p.waitForTimeout(300);
  await p.click('#h-solo'); await p.waitForTimeout(200);
  await p.click('#trial-go');
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await wait(.3);
  // ボスの台に乗る → ムービーを飛ばす → 体力の棒
  await ev(() => { PenGame.player.pos.set(1.8, 0, 2.4); });
  await p.waitForFunction(() => PenGame.cine.active && PenGame.enemy.list.length === 1, null, { timeout: 10000 });
  await ev(() => PenGame.cine.end());
  await p.waitForFunction(() => !PenGame.cine.active && PenGame.boss.enemy, null, { timeout: 10000 });
  const boss = await ev(() => { const e = PenGame.boss.enemy; return { h: +e.h.toFixed(1), z: e.pos.z, r: e.r }; });
  ok(boss.h >= 10 && boss.h < 11, 'ためしのボスは高さ 約10m ' + JSON.stringify(boss));
  // 画面の中の位置（-1〜1。上が +）：ボスのてっぺん・ペンペンの足と頭
  const frame = () => ev(() => {
    const C = __dbg.camera, P = PenGame.player, e = PenGame.boss.enemy || __dbg.foes[0], V = PenGame.THREE.Vector3;
    C.updateMatrixWorld(); const y = v => +v.project(C).y.toFixed(2);
    return { top: y(new V(e.pos.x, e.pos.y + e.h, e.pos.z)), feet: y(P.pos.clone()), head: y(P.pos.clone().setY(P.pos.y + 1.6)), k: +__dbg.bcam.k.toFixed(2), fov: +C.fov.toFixed(1), camY: +C.position.y.toFixed(2), d: +P.pos.distanceTo(e.pos).toFixed(1) };
  });
  const fits = f => f.top < .5 && f.top > .1 && f.feet > -.6 && f.head < f.top;   // 上の体力の棒より下・下のアイテムの欄より上
  // ペンペンをボスの前（+z）に置いて、ボスの方（-z）を向かせる。カメラはペンペンのうしろ
  const place = (z, cm) => ev(([z, cm]) => {
    __dbg.save.opt.cam = cm; const P = PenGame.player; P.pos.set(0, 0, z); P.yaw = Math.PI; P.vel && P.vel.set(0, 0, 0);
  }, [z, cm]);
  for (const cm of ['std', 'tps']) {
    // 遠く（ボスの前の面から 約12m）
    await place(boss.z + boss.r + 12, cm); await ev(() => __dbg.setCamYaw(Math.PI)); await wait(1.6);
    let f = await frame();
    ok(f.k > .95 && fits(f), `[${cm}] 遠く：見上げて、ボスのてっぺんとペンペンの足が両方入る ` + JSON.stringify(f));
    if (cm === 'std') await p.screenshot({ path: `${SP}/bcam-far.png` });
    // 近く（3m）
    await place(boss.z + boss.r + 3, cm); await wait(1.6);
    f = await frame();
    ok(f.k > .95 && fits(f) && f.camY > .3, `[${cm}] 近く（3m）：入る・カメラは床より上 ` + JSON.stringify(f));
    await p.screenshot({ path: `${SP}/${cm === 'std' ? 'bcam-near' : 'bcam-tps'}.png` });
  }
  await ev(() => { __dbg.save.opt.cam = 'std'; });
  // ロック（体力の棒を消してロックだけでも効く）
  await ev(() => { PenGame.boss.hide(); __dbg.setLock(__dbg.foes[0]); });
  await place(boss.z + boss.r + 6, 'std'); await wait(1.6);
  let f = await frame();
  ok(f.k > .95 && fits(f), 'ロックだけでも見上げる ' + JSON.stringify(f));
  await p.screenshot({ path: `${SP}/bcam-lock.png` });
  // うしろを向く（ロックを外し、体力の棒は出したまま）→ もどる
  await ev(() => { __dbg.setLock(null); PenGame.boss.show(__dbg.foes[0], {}); __dbg.setCamYaw(0); });
  await wait(2.5);
  f = await frame();
  ok(f.k < .05 && Math.abs(f.fov - 55) < .2, 'ボスに背を向けると元のカメラにもどる ' + JSON.stringify(f));
  // ボスの方を向き直す → 倒す → もどる
  await ev(() => __dbg.setCamYaw(Math.PI)); await wait(1.6);
  const kb = (await frame()).k;
  await ev(() => { const e = __dbg.foes[0]; __dbg.applyHit(e, 9999, __dbg.player, null); });
  await wait(2.5);
  f = await ev(() => ({ k: +__dbg.bcam.k.toFixed(2), alive: __dbg.foes.filter(e => e.alive).length }));
  ok(kb > .95 && f.k < .05, '倒すと元のカメラにもどる ' + JSON.stringify({ kb, ...f }));
  // ふつうの対戦では効かない（1人用だけ）
  ok(await ev(() => __dbg.BCAM && __dbg.BCAM.big === 4), 'BCAM がある');
  if (errs.length) console.log(errs.join('\n'));
  ok(!errs.length, 'エラーなし');
  console.log(ng.length ? 'FAIL ' + ng.length : 'ALL OK');
  await b.close(); process.exit(ng.length ? 1 : 0);
})();
