// ボス戦の窓口（PenGame v4〜）：ムービー（G.cine）。カメラのカット・名前・操作を止める・無敵・HUD を隠す・スキップ・ひとりでに終わる・回の片づけ
// v5〜：ボスの体力の棒（G.boss）。名前・区切りの線・頭の上の札を出さない・減った分の白い残り・ムービーの間は隠れる・倒すと消える・回の片づけ
// 画像：out/boss-cine.png（ムービーの途中。名前と黒い帯）・out/boss-bar.png（ボスの体力の棒）
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g|ムービーを始めて|ムービーは1人用|ボスの体力の棒/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  const wait = async t => { const c0 = await ev(() => __dbg.clock); await p.waitForFunction(c => __dbg.clock > c, c0 + t, { timeout: 120000 }); };
  await p.addInitScript(() => localStorage.getItem('penpen-save') || localStorage.setItem('penpen-save', JSON.stringify({ eq: { head: 'none', body: 'none', weapon: 'burning_sword', sub: 'none' } })));   // 装備なしで測る（装備の効果と形の細かさが混ざらないように）
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300);
  ok(await ev(() => PenGame.v >= 4 && typeof PenGame.cine.start === 'function' && !PenGame.cine.active), '窓口がある（v4 から）');
  ok(await ev(() => PenGame.cine.start({}) === false && !PenGame.cine.active), '1人用の回の外ではムービーを始められない');

  // ためしの部屋：平らな床と、ボスの代わりの大きい箱（z 14）
  const BOSS = { x: 0, y: 2, z: 14 };
  await ev(B => {
    window.__log = [];
    window.__run = () => PenGame.solo.start({
      sky: 0xcfe6ff, spawn: { x: 0, z: 0, yaw: 1.57 },   // 横を向いて出る（終わるとボスの方〔yaw 0〕を向くか見る）
      build(G) {
        const U = G.util;
        U.add(new G.THREE.Mesh(U.BX(40, .2, 40), U.M(0xd8c49a)), 0, -.1, 6, G.solo.root);
        U.add(new G.THREE.Mesh(U.BX(3, 4, 3), U.M(0xd04040)), B.x, B.y, B.z, G.solo.root);
        G.col.box({ x: B.x, z: B.z, w: 3, d: 3, h: 4 });
      },
      onEnd(why) { __log.push('end:' + why); },
    });
    __run();
  }, BOSS);
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo'); await wait(.5);
  ok(await ev(() => PenGame.cine.shot({ t: 1 }) === false), '始める前にカットは足せない');

  // 1. 始める：カット2つ（寄りながらボスを映す → 少し上へ）と名前
  const A = { x: 6, y: 2, z: 6 }, B2 = { x: 3, y: 3, z: 8 }, C2 = { x: 2, y: 5, z: 7 };
  const r0 = await ev(([A, B2, C2, BOSS]) => {
    const G = PenGame, pos0 = G.player.pos.clone();
    window.__pos0 = pos0;
    const s = G.cine.start({ face: { x: BOSS.x, z: BOSS.z }, onEnd(sk) { __log.push('cine:' + sk); } });
    const a = G.cine.shot({ from: A, to: B2, look: BOSS, t: 1.2 }), c = G.cine.shot({ to: C2, t: .8, fovTo: 45 });
    const t = G.cine.title('おもちゃ箱キング', '子供部屋の王さま', 2.4);
    return { s, a, c, t, act: G.cine.active, left: +G.cine.left.toFixed(2), attr: document.body.hasAttribute('data-cine') };
  }, [A, B2, C2, BOSS]);
  ok(r0.s && r0.a && r0.c && r0.t && r0.act && r0.attr && Math.abs(r0.left - 2) < .05, '始まる（カット2つ・名前。残り 2 秒） ' + JSON.stringify(r0));
  const vis = async sel => ev(s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && !e.hidden; }, sel);
  const hud = { hp: await vis('#hp'), joy: await vis('#joy'), atk: await vis('#b-atk'), map: await vis('#map'), quit: await vis('#pausebtn'), skip: await vis('#cine-skip'), bar: await vis('#cine .cbar') };
  ok(!hud.hp && !hud.joy && !hud.atk && !hud.map && !hud.quit && hud.skip && hud.bar, 'HUD とボタンを隠し、黒い帯とスキップを出す ' + JSON.stringify(hud));

  // 2. 操作できない（前へ歩くキーを押しても動かない）・無敵
  await p.keyboard.down('KeyW'); await wait(.5);
  let r = await ev(() => ({ d: +PenGame.player.pos.distanceTo(__pos0).toFixed(3), hit: __dbg.applyHit(__dbg.player, 30, null, null), hp: PenGame.player.hp }));
  ok(r.d < .05 && r.hit === false && r.hp === 100, 'ムービーの間は動かない・ダメージを受けない ' + JSON.stringify(r));
  await p.keyboard.up('KeyW');

  // 3. カメラはカットどおり（1つ目の終わりで B2 からボスを見る）。名前が出ている
  await p.waitForFunction(() => PenGame.cine.left < .75, null, { timeout: 60000 });
  r = await ev(([B2, BOSS]) => {
    const c = __dbg.camera, d = new PenGame.THREE.Vector3(); c.getWorldDirection(d);
    const to = new PenGame.THREE.Vector3(BOSS.x, BOSS.y, BOSS.z).sub(c.position).normalize();
    return { far: +c.position.distanceTo(new PenGame.THREE.Vector3(B2.x, B2.y, B2.z)).toFixed(2), dot: +d.dot(to).toFixed(3), t: getComputedStyle(document.querySelector('#cine-t')).opacity > .5, name: document.querySelector('#cine-t b').textContent };
  }, [B2, BOSS]);
  ok(r.far < 1.2 && r.dot > .99 && r.t && r.name === 'おもちゃ箱キング', 'カメラがカットどおりにボスを映す・名前が出る ' + JSON.stringify(r));
  await ev(() => __dbg.freeze(true)); await p.screenshot({ path: SP + '/boss-cine.png' }); await ev(() => __dbg.freeze(false));

  // 4. カットと名前が終わると、ひとりでに終わる → ボスの方を向き、カメラはペンペンのうしろへもどる
  await p.waitForFunction(() => !PenGame.cine.active, null, { timeout: 60000 });
  r = await ev(() => ({ attr: document.body.hasAttribute('data-cine'), log: __log.join(), hp: getComputedStyle(document.querySelector('#hp')).display !== 'none', yaw: +PenGame.player.yaw.toFixed(2) }));
  ok(!r.attr && r.log === 'cine:false' && r.hp && Math.abs(r.yaw) < .05, 'ひとりでに終わる（onEnd(false)・HUD がもどる・ボスの方を向く） ' + JSON.stringify(r));
  await wait(1);
  r = await ev(() => { const P = PenGame.player, c = __dbg.camera, h = P.pos.clone(); h.y += 1.5; return { d: +c.position.distanceTo(h).toFixed(2), behind: +(P.pos.z - c.position.z).toFixed(2), fov: +c.fov.toFixed(1) }; });
  ok(r.d > 4 && r.d < 8 && r.behind > 3 && r.fov === 60, 'カメラはペンペンのうしろへもどる ' + JSON.stringify(r));
  await p.keyboard.down('KeyW'); await wait(.5); await p.keyboard.up('KeyW');
  r = await ev(() => +PenGame.player.pos.distanceTo(__pos0).toFixed(2));
  ok(r > .5, '終わると動ける ' + r);

  // 5. スキップ（ボタン・Esc キー）
  await ev(() => { __log.length = 0; const G = PenGame; G.cine.start({ onEnd(sk) { __log.push('cine:' + sk); } }); G.cine.shot({ from: { x: 5, y: 3, z: 0 }, look: { x: 0, y: 1, z: 14 }, t: 20 }); });
  await wait(.3); await p.click('#cine-skip'); await wait(.1);
  r = await ev(() => ({ act: PenGame.cine.active, log: __log.join(), gs: PenGame.gs }));
  ok(!r.act && r.log === 'cine:true' && r.gs === 'play', 'スキップのボタンで終わる（onEnd(true)） ' + JSON.stringify(r));
  await ev(() => { __log.length = 0; PenGame.cine.start({ onEnd(sk) { __log.push('cine:' + sk); } }); PenGame.cine.shot({ t: 20 }); });
  await wait(.2); await p.keyboard.press('Escape'); await wait(.1);
  r = await ev(() => ({ act: PenGame.cine.active, log: __log.join(), gs: PenGame.gs, quit: !document.querySelector('#pause').hidden }));
  ok(!r.act && r.log === 'cine:true' && r.gs === 'play' && !r.quit, 'Esc キーでもスキップ（ポーズにはならない） ' + JSON.stringify(r));

  // 6. skip: false（ボタンを出さない）・auto: false（カットが終わっても続く → end で終わる）
  await ev(() => { __log.length = 0; PenGame.cine.start({ skip: false, auto: false, onEnd(sk) { __log.push('cine:' + sk); } }); PenGame.cine.shot({ t: .2 }); });
  ok(!(await vis('#cine-skip')), 'skip: false ならスキップを出さない');
  await wait(.6);
  r = await ev(() => { const a = PenGame.cine.active; PenGame.cine.end(); return { a, b: PenGame.cine.active, log: __log.join() }; });
  ok(r.a && !r.b && r.log === 'cine:false', 'auto: false ならカットが終わっても続き、end で終わる ' + JSON.stringify(r));

  // 7. ボスの体力の棒（v5）
  ok(await ev(() => PenGame.v >= 5 && typeof PenGame.boss.show === 'function' && PenGame.boss.enemy === null), 'ボスの体力の棒の窓口がある（v5 から）');
  ok(await ev(() => PenGame.boss.show(null) === false && PenGame.boss.show({ hp: 5 }) === false && !document.body.hasAttribute('data-boss')), '敵でない物には出せない');
  await ev(BOSS => {
    window.__boss = PenGame.enemy.add({ name: 'おもちゃ箱キング', x: BOSS.x, z: BOSS.z - 4, r: 1.2, h: 3, hp: 200, weight: 100, armor: true });
    PenGame.boss.show(__boss, { sub: '子供部屋の王さま', marks: [.5, 2, 'x'] });
  }, BOSS);
  await wait(.6);
  const bar = () => ev(() => {
    const e = document.querySelector('#boss'), r = e.getBoundingClientRect(), w = s => parseFloat(document.querySelector('#boss ' + s).style.width);
    return { vis: getComputedStyle(e).display !== 'none', name: e.querySelector('b').textContent, sub: e.querySelector('small').textContent, marks: e.querySelectorAll('.bm').length,
      f: w('.bf'), t: w('.bt'), top: Math.round(r.top), w: Math.round(r.width), cx: Math.round(r.left + r.width / 2), tag: __boss.tag ? __boss.tag.style.display : '-', me: PenGame.boss.enemy === __boss };
  });
  r = await bar();
  ok(r.vis && r.me && r.name === 'おもちゃ箱キング' && r.sub === '子供部屋の王さま' && r.marks === 1 && r.f === 100 && r.t === 100, '名前・上の小さい文字・区切りの線（0〜1 だけ）・満タンで出る ' + JSON.stringify(r));
  ok(r.top > 30 && r.top < 70 && Math.abs(r.cx - 422) < 3, '画面の上のまん中 ' + JSON.stringify(r));
  // 当てる：棒が減る・白い残りは少しおくれて減る・頭の上の札は出ない
  await ev(() => { __dbg.applyHit(__boss, 50, __dbg.player, null); });
  await wait(.15);
  r = await bar();
  ok(Math.abs(r.f - 75) < .5 && r.t > 99 && r.tag === 'none', '当てると減り、白い残りはすぐには減らない・頭の上の札は出ない ' + JSON.stringify(r));
  await wait(2.2);
  r = await bar();
  ok(Math.abs(r.f - 75) < .5 && Math.abs(r.t - 75) < .5, '白い残りは少しおくれて追いつく ' + JSON.stringify(r));
  await ev(() => { __dbg.applyHit(__boss, 2, __dbg.player, null); __dbg.freeze(true); }); await p.screenshot({ path: SP + '/boss-bar.png' }); await ev(() => __dbg.freeze(false));
  // ムービーの間は隠れる → 終わるともどる
  await ev(() => { PenGame.cine.start({}); PenGame.cine.shot({ t: 20 }); });
  await wait(.1);
  const shown = () => ev(() => getComputedStyle(document.querySelector('#boss')).display !== 'none');
  const inCine = await shown(); await ev(() => PenGame.cine.end()); await wait(.1);
  ok(!inCine && await shown(), 'ムービーの間は隠れて、終わるともどる');
  // 倒すと 0 になって少しして消える
  await ev(() => { __dbg.applyHit(__boss, 500, __dbg.player, null); });
  await wait(.2);
  r = await bar();
  ok(r.vis && r.f === 0, '倒すと 0 ' + JSON.stringify(r));
  await wait(2);
  r = await ev(() => ({ vis: getComputedStyle(document.querySelector('#boss')).display !== 'none', attr: document.body.hasAttribute('data-boss'), e: PenGame.boss.enemy }));
  ok(!r.vis && !r.attr && r.e === null, '倒れて少しすると消える ' + JSON.stringify(r));
  // 倒れずに消えた敵・hide
  await ev(BOSS => { window.__boss = PenGame.enemy.add({ name: 'B', x: BOSS.x + 4, z: BOSS.z - 4, hp: 50 }); PenGame.boss.show(__boss); }, BOSS);
  await wait(.1);
  const n1 = await ev(() => document.querySelector('#boss b').textContent === 'B' && document.body.hasAttribute('data-boss'));
  await ev(() => __boss.remove()); await wait(.1);
  ok(n1 && !(await ev(() => document.body.hasAttribute('data-boss'))), '名前がなければ敵の名前・敵が消えると棒も消える');
  await ev(BOSS => { window.__boss = PenGame.enemy.add({ name: 'C', x: BOSS.x + 4, z: BOSS.z - 4, hp: 50 }); PenGame.boss.show(__boss); }, BOSS);
  r = await ev(() => { const a = PenGame.boss.hide(), b = PenGame.boss.hide(); return { a, b, attr: document.body.hasAttribute('data-boss') }; });
  ok(r.a && !r.b && !r.attr, 'hide で消える ' + JSON.stringify(r));
  await ev(() => PenGame.boss.show(__boss));

  // 8. ムービーの途中で回が終わる → 片づけ（帯が残らない・onEnd は呼ばない）
  await ev(() => { __log.length = 0; PenGame.cine.start({ onEnd(sk) { __log.push('cine:' + sk); } }); PenGame.cine.shot({ t: 20 }); });
  await wait(.2); await ev(() => PenGame.solo.end('clear'));
  await p.waitForFunction(() => PenGame.gs === 'home');
  r = await ev(() => ({ act: PenGame.cine.active, attr: document.body.hasAttribute('data-cine'), log: __log.join(), boss: document.body.hasAttribute('data-boss'), be: PenGame.boss.enemy }));
  ok(!r.act && !r.attr && r.log === 'end:clear', '回が終わるとムービーも片づく ' + JSON.stringify(r));
  ok(!r.boss && r.be === null, '回が終わるとボスの体力の棒も消える ' + JSON.stringify(r));

  ok(errs.length === 0, 'エラーなし ' + errs.slice(0, 3).join(' | '));
  console.log(ng.length ? `NG ${ng.length}こ` : 'ALL OK');
  await b.close();
})();
