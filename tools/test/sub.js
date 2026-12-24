// サブ武器：そうびの枠（選ぶ・入れかえ・見せる）・試合中の持ち替え（武器のマス／1キー・0.3秒・ポン・技を出せない・止まっている時だけ）・銃の弾は武器ごと・CPUはなし
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  const wait = async t => { const c0 = await ev(() => __dbg.clock); await p.waitForFunction(c => __dbg.clock > c, c0 + t, { timeout: 120000 }); };
  const shot = n => p.screenshot({ path: `${SP}/sub-${n}.png` });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.tap('#title'); await p.waitForTimeout(300);
  // そうび：サブ武器の枠
  await p.tap('#h-eq'); await p.waitForTimeout(300);
  ok(await p.$$eval('#e-slots .eslot', a => a.length) === 4 && await p.$eval('[data-k="sub"]', e => e.textContent.includes('なし')), 'そうび：サブ武器の枠（初めはなし）');
  await p.tap('[data-k="sub"]'); await p.waitForTimeout(200);
  ok(!(await p.$$eval('#e-pick [data-id]', a => a.map(e => e.dataset.id))).includes('burning_sword'), 'サブの一覧にメインの武器は出ない');
  await p.tap('#e-pick [data-id="blue_blaster"]'); await p.waitForTimeout(300);
  let r = await ev(() => [__dbg.save.eq.sub, __dbg.player.weapon]);
  ok(r.join() === 'blue_blaster,blue_blaster', 'サブを選ぶと保存・サブの枠ではサブを持って見せる ' + r);
  await shot('equip');
  await p.tap('[data-k="weapon"]'); await p.waitForTimeout(200);
  ok(await ev(() => __dbg.player.weapon) === 'burning_sword', 'メインの枠ではメインを持つ');
  await p.tap('#e-pick [data-id="blue_blaster"]'); await p.waitForTimeout(200);
  r = await ev(() => [__dbg.save.eq.weapon, __dbg.save.eq.sub]);
  ok(r.join() === 'blue_blaster,burning_sword', 'メインにサブの武器を選ぶと入れかわる ' + r);
  await p.tap('#e-pick [data-id="burning_sword"]'); await p.waitForTimeout(200);
  ok((await ev(() => [__dbg.save.eq.weapon, __dbg.save.eq.sub])).join() === 'burning_sword,blue_blaster', 'もう一度入れかえてもどす');
  await p.tap('[data-back]'); await p.waitForTimeout(300);
  // れんしゅうで持ち替え
  await p.tap('#h-vs'); await p.tap('#t-prac'); await p.waitForSelector('#prac'); await p.tap('#prac'); await p.waitForFunction(() => __dbg.gs === 'play');
  await wait(.5);
  r = await ev(() => [__dbg.player.weapons.join(), !!document.querySelector('.wslot em.sw'), __dbg.fighters.filter(f => !f.isPlayer).every(f => f.weapons[1] === null)]);
  ok(r[0] === 'burning_sword,blue_blaster' && r[1] && r[2], '試合：2本持つ・武器のマスに⇄・CPUはサブなし ' + r);
  // 毎コマ、武器の大きさと持ち替えの残りをおぼえる
  await ev(() => { window.__smp = []; const f = () => { const P = __dbg.player; if (P && P.p.wpn) __smp.push([__dbg.clock, P.weapon, P.swapT, P.p.wpn.scale.x / P.p.wpn.userData.s0.x, P.state]); if (__smp.length < 4000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await p.keyboard.press('Digit1');
  await p.waitForFunction(() => __dbg.player.weapon === 'blue_blaster' && __dbg.player.swapT === 0, null, { timeout: 20000 });
  r = await ev(() => { const a = __smp.filter(x => x[1] === 'blue_blaster' && x[2] > 0); return [a.length, Math.min(...a.map(x => x[3])).toFixed(2), Math.max(...a.map(x => x[3])).toFixed(2), a.every(x => x[4] === 'idle')]; });
  ok(r[0] >= 2 && +r[1] < .7 && +r[2] > 1.02 && r[3], '1キーで持ち替え：0.3秒の持ち替え・ポン（小さい所から少し大きくなる）・その間は止まっている ' + r);
  r = await ev(() => [document.querySelector('#b-wpn').textContent.startsWith('リロード'), __dbg.player.p.wpn.scale.x / __dbg.player.p.wpn.userData.s0.x]);
  ok(r[0] && Math.abs(r[1] - 1) < .01, '持ち替えのあと：武器ボタンが銃の技・大きさはもとどおり ' + r);
  // 持ち替え中は武器のマスが光る・技は出ず、終わってから出る（押しおき）
  await ev(() => __dbg.player.doSwap());
  ok(await p.waitForFunction(() => __dbg.player.swapT > 0 && document.querySelector('.wslot').classList.contains('swapping'), null, { timeout: 5000 }).then(() => true, () => false), '持ち替え中は武器のマスが光る');
  await p.waitForFunction(() => __dbg.clock - __dbg.player.popAt > .13, null, { polling: 'raf' }); await ev(() => __dbg.freeze(true)); await shot('pop'); await ev(() => __dbg.freeze(false));
  await p.waitForFunction(() => __dbg.player.swapT === 0 && !document.querySelector('.wslot').classList.contains('swapping'));
  await ev(() => { window.__smp = []; const P = __dbg.player; P.doSwap(); __dbg.freeze(true); });
  await p.keyboard.press('KeyJ');
  await ev(() => { window.__smp = []; __dbg.freeze(false); });
  await p.waitForFunction(() => __dbg.player.state === 'attack', null, { timeout: 20000 });
  r = await ev(() => [__smp.filter(x => x[2] > 0).every(x => x[4] === 'idle'), __smp.filter(x => x[2] > 0).length]);
  ok(r[0] && r[1] >= 1, '持ち替え中は技が出ず、終わってから出る ' + r);
  // 弾は武器ごと
  await wait(1.2);
  await ev(() => { const P = __dbg.player; P.state = 'idle'; P.ammo = 5; P.swapT = 0; });
  await p.keyboard.press('Digit1'); await p.waitForFunction(() => __dbg.player.weapon === 'burning_sword', null, { timeout: 20000 });
  await wait(.4);
  await p.keyboard.press('Digit1'); await p.waitForFunction(() => __dbg.player.weapon === 'blue_blaster', null, { timeout: 20000 });
  ok(await ev(() => __dbg.player.ammo) === 5, '銃の弾は持ち替えても残る（リロードされない）');
  // 攻撃中は替えない
  await wait(.4);
  await ev(() => { const P = __dbg.player; P.state = 'idle'; P.doAttack(null); });
  await p.keyboard.press('Digit1'); await wait(.05);
  r = await ev(() => [__dbg.player.state, __dbg.player.weapon]);
  ok(r.join() === 'attack,blue_blaster', '攻撃の最中は持ち替えない ' + r);
  console.log('NG:', ng.length); console.log(errs.join('\n') || 'NO ERRORS'); await b.close();
})();
