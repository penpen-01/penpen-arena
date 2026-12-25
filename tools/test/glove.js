// グローブ（アイアンナックル）の仕組み：6段・のけぞり・ガード崩し・ためのアーマー・ためきり・つかみ投げ・ジャンプのたたきつけ・遠くからのダッシュ攻撃・ロケットパンチ・百裂パンチ・CPU
const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright');
const fs = require('fs');
const SC = __dirname + '/out/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(1200);
  await p.evaluate(() => { for (const f of __dbg.fighters) f.setGear('none', 'none'); });   // 頭の装備で数字（ダメージ・スタミナなど）が変わるので外す（武器の数字だけを見る）
  const E = (f, a) => p.evaluate(f, a);
  const W = async s => { const c0 = await E(() => __dbg.clock); await p.waitForFunction(c => __dbg.clock >= c, c0 + s / 1000, { timeout: 60000, polling: 16 }); };
  const ok = [], bad = [];
  const check = (name, c, info) => (c ? ok : bad).push(name + (info !== undefined ? ' ' + JSON.stringify(info) : ''));
  // 的（fighters[1]）は止めておく。ほかの CPU は遠くへどかす
  await E(() => { for (const o of __dbg.fighters.slice(1)) { o.__u = o.update; o.update = function (dt) { this.__u(dt, Object.assign({ move: { x: 0, z: 0 }, face: null }, this.__inp)); }; } });   // __inp：的の入力（ガードさせるとき）
  // 自分をグローブにして z=14、的を z=14-L に置く
  const set = (L, g, lock) => E(([L, g, lock]) => {
    const me = __dbg.player, o = __dbg.fighters[1]; if (!o.alive) o.revive();
    if (me.weapon !== 'iron_knuckle') me.setWeapon('iron_knuckle');
    me.sta = 100; me.hp = me.max; me.state = 'idle'; me.st = 0; me.iT = 0; me.pos.set(0, 0, 14); me.vy = 0; me.yaw = Math.PI; me.gauge = g; me.kb.set(0, 0, 0); me.combo = 0; me.held = null;
    o.hp = o.max; o.iT = 0; o.state = 'idle'; o.st = 0; o.combo = 0; o.kb.set(0, 0, 0); o.vy = 0; o.stunDur = 0; o.heldT = 0; o.heldBy = null; o.sta = 100; o.staT = 0; o.pos.set(0, 0, 14 - L); o.yaw = 0; o.__inp = null; __dbg.setLock(lock ? o : null);
    for (const c of __dbg.fighters.slice(2)) { if (!c.alive) c.revive(); c.pos.set(c === __dbg.fighters[2] ? -16 : 16, 0, -6); }
  }, [L, g, !!lock]);
  const lost = () => E(() => Math.round((__dbg.fighters[1].max - __dbg.fighters[1].hp) * 10) / 10);
  const track = () => E(() => { window.__mv = []; const me = __dbg.player; window.__iv = setInterval(() => { const k = me.state + ':' + me.mv; if (window.__mv[window.__mv.length - 1] !== k) window.__mv.push(k); }, 5); });
  const stop = () => E(() => { clearInterval(window.__iv); return window.__mv; });

  // 1) 6段：攻撃6回で a1→a6。武器ボタンの名前は「つかむ」
  await set(6, 0); await W(200); await track();
  for (const mv of ['a1', 'a2', 'a3', 'a4', 'a5', 'a6']) { await p.keyboard.press('KeyJ'); await p.waitForFunction(m => __dbg.player.state === 'attack' && __dbg.player.mv === m, mv, { timeout: 60000, polling: 16 }); }
  await W(900);
  const c1 = [await stop(), await E(() => [document.querySelector('#b-wpn').firstChild.textContent, document.querySelector('#b-wpn').hidden])];
  check('glove combo a1-a6', c1[0].join(',').includes('attack:a1,attack:a2,attack:a3,attack:a4,attack:a5,attack:a6') && c1[1][0] === 'つかむ' && !c1[1][1], c1);

  // 2) 当たり：1〜5段（9回）はダウンせずに全部入って長めにのけぞる（0.34秒）。6段目のアッパーで打ち上げてダウン
  await set(1.2, 0);
  const ch = await E(() => {
    const me = __dbg.player, o = __dbg.fighters[1], r = []; me.mvLv = 1;
    for (const mv of ['a1', 'a2', 'a3', 'a4', 'a5', 'a6']) { const M = me.mvD(mv); for (const h of M.hits) { o.pos.set(0, 0, 12.8); o.iT = 0; const vy0 = o.vy; me.moveHit(M, h); r.push(o.state + (o.iT > 0 ? '!' : '') + (o.vy > vy0 + 1 ? '^' : '')); } }
    return [r, Math.round(o.max - o.hp), o.stunDur];
  });
  const st1 = await E(() => { const me = __dbg.player, o = __dbg.fighters[1]; o.state = 'idle'; o.combo = 0; o.iT = 0; o.pos.set(0, 0, 12.8); me.moveHit(me.mvD('a1'), me.mvD('a1').hits[0]); return o.stunDur; });
  check('glove hits chain + uppercut', ch[0].length === 10 && ch[0].slice(0, 9).every(x => x === 'stun') && /^stun!/.test(ch[0][9]) && ch[0][9].includes('^') && st1 === .34, [ch, st1]);

  // 3) ガード崩し：同じダメージでも剣よりスタミナを多く減らす（1.8倍）。ためうち（brk）はガードを一撃で崩す
  await set(1.2, 0); await W(60);
  const gb = await E(() => {
    const me = __dbg.player, o = __dbg.fighters[1], r = [];
    const guard = () => { o.state = 'guard'; o.st = .5; o.sta = 100; o.staT = 0; o.pos.set(0, 0, 12.8); o.yaw = 0; o.iT = 0; o.guardT = 1; };
    guard(); me.swing(1.6, 100, 4, 1, null, 'slash', null, null); r.push(100 - o.sta);
    guard(); me.swing(1.6, 100, 4, 1, null, 'slash', null, { gbk: 1.8 }); r.push(100 - o.sta);
    guard(); me.mvLv = 1; const M = me.mvD('cs'); me.moveHit(M, M.hits[0]); r.push(o.state, Math.round(o.sta), o.max - o.hp);
    return r;
  });
  check('glove guard break', gb[0] > 0 && Math.abs(gb[1] / gb[0] - 1.8) < .05 && gb[2] === 'stun' && gb[3] <= 0, gb);

  // 4) ため：ためている間は攻撃を受けてもひるまない（ダメージは受ける）
  await set(4, 0); await W(60);
  await p.keyboard.down('KeyJ'); await W(500);
  const ca = await E(() => { const me = __dbg.player, o = __dbg.fighters[1], s0 = me.state, hp0 = me.hp; me.hurt(6, o, false, new THREE.Vector3(0, 0, 2), null); return [s0, me.state, hp0 - me.hp]; });
  await W(800); await p.keyboard.up('KeyJ'); await W(60);
  const ca2 = await E(() => [__dbg.player.state, __dbg.player.mv, __dbg.player.mvLv]);
  check('glove charge armor', ca[0] === 'charge' && ca[1] === 'charge' && ca[2] === 6 && ca2[0] === 'attack' && ca2[1] === 'cs' && ca2[2] === 2, [ca, ca2]);
  await W(900);

  // 5) ためきり：踏みこんで遠くまで届く（ふつうの1.3倍）。ガードしている相手のガードを崩してダメージ
  await set(3.3, 0); await W(60);
  await E(() => { __dbg.fighters[1].__inp = { guard: true }; });
  await p.keyboard.down('KeyJ'); await W(1300); await E(() => { const o = __dbg.fighters[1]; o.sta = 100; o.pos.set(0, 0, 10.7); }); const cf0 = await E(() => __dbg.fighters[1].state); await p.keyboard.up('KeyJ');
  await W(500);
  const cf = [cf0, await E(() => [__dbg.fighters[1].state, Math.round(__dbg.fighters[1].sta)]), await lost()];
  check('glove full charge breaks guard', cf[0] === 'guard' && cf[1][0] === 'stun' && cf[1][1] <= 1, cf);
  await W(700);

  // 6) つかみ投げ：ガードしている相手もつかむ（持ち上げて動けない）→ 前へ投げてダウン（ダメージ 2+10 に「なし」の1.1倍）
  await set(1.1, 0); await W(60);
  await E(() => { __dbg.fighters[1].__inp = { guard: true }; }); await W(100); const g0 = await E(() => __dbg.fighters[1].state);
  await track(); await p.keyboard.press('KeyI');
  await p.waitForFunction(() => __dbg.fighters[1].heldT > 0 || __dbg.player.st > .3, null, { timeout: 20000, polling: 16 });
  await W(120);
  const g1 = await E(() => { const me = __dbg.player, o = __dbg.fighters[1]; return [me.mv, me.held === o, o.heldBy === me, o.state, Math.round((o.pos.y) * 10) / 10]; });
  await W(1000);
  const g2 = [await stop(), await E(() => { const o = __dbg.fighters[1]; return [o.heldT > 0, o.iT > 0, o.stunDur, Math.round(o.pos.distanceTo(__dbg.player.pos))]; }), await lost()];
  check('glove grab and throw (through guard)', g0 === 'guard' && g1[0] === 'gr' && g1[1] && g1[2] && g1[3] === 'stun' && g1[4] > .2 && !g2[1][0] && g2[1][1] && g2[1][2] === .6 && g2[2] >= 13, [g0, g1, g2]);
  // つかめなかったら空ぶり（相手がいない）
  await W(900); await set(6, 0); await W(60); await p.keyboard.press('KeyI'); await W(800);
  const gm = await E(() => [__dbg.player.held, __dbg.fighters[1].heldT]);
  check('glove grab whiff', gm[0] === null && !(gm[1] > 0), gm);
  await W(400);

  // 7) ジャンプ攻撃：空中で攻撃すると真下へ落ちて、着地で両手をたたきつける（まわりの相手がダウン）
  await set(1.4, 0); await W(60);
  await p.keyboard.press('Space'); await W(160); const j0 = await E(() => [__dbg.player.ground, Math.round(__dbg.player.pos.y * 10) / 10]); await p.keyboard.press('KeyJ');
  await p.waitForFunction(() => __dbg.player.state === 'attack', null, { timeout: 20000, polling: 16 });
  const j1 = [await E(() => __dbg.player.mv), j0[0], j0[1] > .3];
  await W(600);
  const j2 = [await lost(), await E(() => __dbg.fighters[1].stunDur)];
  check('glove jump slam', j1[0] === 'ja' && !j1[1] && j1[2] && j2[0] > 0 && j2[1] === .6, [j1, j2]);
  await W(800);

  // 8) ロック中のダッシュ攻撃：ほかの武器より遠く（11）からでも走りこんで殴る
  await set(11, 0, true); await W(100); await track();
  await p.keyboard.press('KeyJ'); await W(60);
  const r1 = await E(() => [__dbg.player.state, __dbg.player.rushTo === __dbg.fighters[1]]);
  await W(1400);
  const r2 = [await stop(), await lost()];
  check('glove long dash attack', r1[0] === 'rush' && r1[1] && r2[0].includes('attack:ra') && r2[1] > 0, [r1, r2]);
  await W(500);

  // 9) ロケットパンチ（スキル）：左・右の順にグローブが飛んで（拳が飛ぶ向き・手の甲が上）、当たった相手を手前へ引きよせ、もどってくる
  await set(7, 1.2, true); await W(100);
  await E(() => { window.__fo = []; window.__fiv = setInterval(() => { for (const q of __dbg.projs) if (q.fist && !q.back && !q.__seen) {
    q.__seen = 1; const g = q.g, o = g.position, k = g.localToWorld(new THREE.Vector3(0, -1, 0)).sub(o).normalize(), bk = g.localToWorld(new THREE.Vector3(q.h === 'L' ? 1 : -1, 0, 0)).sub(o).normalize(), v = q.vel.clone().normalize();
    window.__fo.push([q.h, Math.round(k.dot(v) * 100) / 100, Math.round(bk.y * 100) / 100]); } }, 5); });
  await p.keyboard.press('KeyK'); await W(40);
  const rp1 = await E(() => [__dbg.player.state, Math.round(__dbg.player.gauge * 10) / 10]);
  await p.waitForFunction(() => __dbg.projs.filter(q => q.fist).length === 2, null, { timeout: 20000, polling: 16 });
  const rp2 = await E(() => [__dbg.player.p.wpn.visible, __dbg.player.p.off.visible]);
  await p.screenshot({ path: SC + 'gl-rp.png' });
  await p.waitForFunction(() => !__dbg.projs.some(q => q.fist), null, { timeout: 30000, polling: 16 });
  const rp3 = [await lost(), await E(() => [Math.round(__dbg.fighters[1].pos.distanceTo(__dbg.player.pos) * 10) / 10, __dbg.player.p.wpn.visible, __dbg.player.p.off.visible]), await E(() => { clearInterval(window.__fiv); return window.__fo; })];
  check('glove rocket punch (both fists, facing, pull + return)', rp1[0] === 'skill' && rp1[1] < 1 && !rp2[0] && !rp2[1] && rp3[0] >= 10 && rp3[1][0] < 4 && rp3[1][1] && rp3[1][2]
    && rp3[2].length === 2 && rp3[2][0][0] === 'L' && rp3[2][1][0] === 'R' && rp3[2].every(x => x[1] > .95 && x[2] > .9), [rp1, rp2, rp3]);
  await W(500);

  // 10) 百裂パンチ（必殺技）：近くの相手へ走りより、20発 → アッパー → とどめのストレート（ダウン）
  await set(4, 3, true); await W(100);
  await p.keyboard.down('KeyK'); await W(600);
  const bz1 = await E(() => [__dbg.player.state, __dbg.player.SP.kind]);
  await p.keyboard.up('KeyK'); await W(700);
  await p.screenshot({ path: SC + 'gl-bar.png' });
  await p.waitForFunction(() => __dbg.player.state !== 'special', null, { timeout: 30000, polling: 16 });
  const bz2 = [await lost(), await E(() => [__dbg.fighters[1].stunDur, __dbg.fighters[1].alive])];
  check('glove barrage', bz1[0] === 'special' && bz1[1] === 'barrage' && bz2[0] >= 25 && bz2[1][0] === .6, [bz1, bz2]);
  await W(500);

  await E(() => { for (const o of __dbg.fighters.slice(1)) { o.update = o.__u; delete o.__u; o.__inp = null; } __dbg.setLock(null); __dbg.player.setWeapon('iron_sword'); });
  console.log('OK:', ok.length, '\n  ' + ok.join('\n  '));
  console.log('NG:', bad.length, '\n  ' + bad.join('\n  '));
  console.log(errs.filter(e => !/GPU stall/.test(e)).join('\n') || 'NO ERRORS'); await b.close();
})();
