// ボス戦の見上げるカメラ（js/game.js の BCAM・bossCamera）：ためしの部屋のボスの台で高さ 約10m のためしのボスを出し、
// ① ロック中は見上げる（ボスのてっぺんとペンペンの足が両方画面に入る。遠く・近く。ふつうと肩ごし）② ロックを外すと体力の棒が出ていても元のカメラ
// ③ ロックなしでは上下を広く動かせる（見上げても床にもぐらない）④ 倒すと元にもどる ⑤ 回す速さのせってい
// 画像：out/bcam-far.png・out/bcam-near.png（ふつう）・out/bcam-tps.png（肩ごし）・out/bcam-free-up.png（ロックなしで見上げた所）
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
  // ロックする（2026-12-19 作者：見上げるのはロック中だけ）
  await ev(() => __dbg.setLock(__dbg.foes[0]));
  for (const cm of ['std', 'tps']) {
    // 遠く（ボスの前の面から 約12m）
    await place(boss.z + boss.r + 12, cm); await wait(1.6);
    let f = await frame();
    ok(f.k > .95 && fits(f), `[${cm}] ロック・遠く：見上げて、ボスのてっぺんとペンペンの足が両方入る ` + JSON.stringify(f));
    if (cm === 'std') await p.screenshot({ path: `${SP}/bcam-far.png` });
    // 近く（3m）
    await place(boss.z + boss.r + 3, cm); await wait(1.6);
    f = await frame();
    ok(f.k > .95 && fits(f) && f.camY > .3, `[${cm}] ロック・近く（3m）：入る・カメラは床より上 ` + JSON.stringify(f));
    await p.screenshot({ path: `${SP}/${cm === 'std' ? 'bcam-near' : 'bcam-tps'}.png` });
  }
  await ev(() => { __dbg.save.opt.cam = 'std'; });
  // ロックを外す（体力の棒は出したまま）→ 元のカメラ。上下は好きに動かせる：いちばん上まで見上げるとボスのてっぺんが見え、カメラは床の上
  await place(boss.z + boss.r + 6, 'std');
  await ev(() => { __dbg.setLock(null); __dbg.setCamYaw(Math.PI); });
  await wait(1.6);
  let f = await frame();
  ok(f.k < .05 && Math.abs(f.fov - 55) < .2, 'ロックを外すと（体力の棒が出ていても）元のカメラにもどる ' + JSON.stringify(f));
  await ev(() => __dbg.setCamPitch(-5)); await wait(.6);
  f = await frame(); const pu = await ev(() => +__dbg.camPitch.toFixed(2));
  ok(pu <= -.85 && f.top < 1 && f.top > -1 && f.camY >= .29 && f.head > -.75, 'ロックなし：いちばん上まで見上げられる（ボスのてっぺんが映る・カメラは床の上・ペンペンの頭は画面に残る） ' + JSON.stringify({ pu, ...f }));
  await p.screenshot({ path: `${SP}/bcam-free-up.png` });
  await ev(() => __dbg.setCamPitch(5)); await wait(.6);
  const pd = await ev(() => +__dbg.camPitch.toFixed(2));
  ok(pd >= 1.15, 'ロックなし：見下ろす方も広い ' + pd);
  await ev(() => __dbg.setCamPitch(.38));
  // ロックして、倒す → もどる
  await ev(() => __dbg.setLock(__dbg.foes[0])); await wait(1.6);
  const kb = (await frame()).k;
  await ev(() => { const e = __dbg.foes[0]; __dbg.applyHit(e, 9999, __dbg.player, null); });
  await wait(2.5);
  f = await ev(() => ({ k: +__dbg.bcam.k.toFixed(2), alive: __dbg.foes.filter(e => e.alive).length }));
  ok(kb > .95 && f.k < .05, '倒すと元のカメラにもどる ' + JSON.stringify({ kb, ...f }));
  // せってい：カメラを回す速さ（1〜5）
  const sp = await ev(() => { __dbg.save.opt.camSpd = 4; const a = __dbg.camSpd(); __dbg.save.opt.camSpd = 0; const b = __dbg.camSpd(); __dbg.save.opt.camSpd = 2; return [a, b, __dbg.camSpd()]; });
  ok(sp[0] > 1.5 && sp[1] < .6 && sp[2] === 1, 'カメラを回す速さ（5・1・3） ' + JSON.stringify(sp));
  // ふつうの対戦では効かない（1人用だけ）
  ok(await ev(() => __dbg.BCAM && __dbg.BCAM.big === 4), 'BCAM がある');
  if (errs.length) console.log(errs.join('\n'));
  ok(!errs.length, 'エラーなし');
  console.log(ng.length ? 'FAIL ' + ng.length : 'ALL OK');
  await b.close(); process.exit(ng.length ? 1 : 0);
})();
