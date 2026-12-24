// ロケットランチャー（宝箱武器）：そうびでは選べない・ずかん（宝箱）・4つ目のマス（持っている時だけ）・持ち替え（0.3秒・ポン・止まっている時だけ）・
// かつぎ方（両手が持ち手に届く・体にめりこまない）・1発ずつ（約1秒）・弾3発とランプ・筒の口のロケット・爆風（ダウン・自分にも当たる）・空中は ななめ下・
// 撃ちきったら元の武器へもどって消える・もう一度押す／武器のマスでもどる（弾は残る）・ため・スキル・必殺技なし・宝箱から出る・倒れたらなくなる・CPUも使う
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
  const until = (f, a, t = 30000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false);
  const shot = n => p.screenshot({ path: `${SP}/rk-${n}.png` });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.tap('#title'); await p.waitForTimeout(300);
  // そうび：メイン・サブの一覧に出ない
  await p.tap('#h-eq'); await p.waitForTimeout(300);
  await p.tap('[data-k="weapon"]'); await p.waitForTimeout(200);
  let r = await p.$$eval('#e-pick [data-id]', a => a.map(e => e.dataset.id));
  ok(r.length > 5 && !r.includes('crown_bazooka') && !(await p.$$eval('#e-pick [data-f]', a => a.map(e => e.dataset.f))).includes('rocket'), 'そうび：メインの一覧・種類のボタンに出ない');
  await p.tap('[data-k="sub"]'); await p.waitForTimeout(200);
  ok(!(await p.$$eval('#e-pick [data-id]', a => a.map(e => e.dataset.id))).includes('crown_bazooka'), 'そうび：サブの一覧に出ない');
  await p.locator('[data-back]:visible').first().tap(); await p.waitForTimeout(300);
  // ずかん：宝箱のしるし・そうびするボタンなし・ペンペンに持たせられる
  await p.$eval('#h-zukan', e => e.click()); await p.waitForTimeout(400);
  await p.tap('#z-list [data-id="crown_bazooka"]'); await p.waitForTimeout(400);
  r = await ev(() => [!!document.querySelector('#z-info .tg .box'), !document.querySelector('#z-eq'), !!document.querySelector('#z-hold'), document.querySelector('#z-info').textContent.includes('宝箱でしか'), !!document.querySelector('#z-list [data-id="crown_bazooka"] em.box')]);
  ok(r.every(Boolean), 'ずかん：宝箱のしるし・そうびできない・説明 ' + r);
  await shot('zukan');
  await p.tap('#z-hold'); await p.waitForTimeout(400);
  r = await ev(() => { const P = __dbg.player; return [P.weapon, P.p.two, P.p.wpn.userData.shell.visible, P.p.wpn.userData.lamps.filter(l => l.visible).length]; });
  ok(r.join() === 'crown_bazooka,true,true,3', 'ずかん：ペンペンに持たせる（両手・ロケットとランプ3つが見える） ' + r);
  await shot('zukan-hold');
  await p.locator('[data-back]:visible').first().tap(); await p.waitForTimeout(300);

  // ----- れんしゅう：最初から3発持っている -----
  await p.tap('#h-vs'); await p.tap('#t-prac'); await p.waitForSelector('#prac'); await p.tap('#prac'); await p.waitForFunction(() => __dbg.gs === 'play');
  await wait(.4);
  const W0 = await ev(() => __dbg.player.weapon);
  r = await ev(() => { const b = document.querySelector('.slot.bslot'); return [__dbg.player.inv.rocket, b && !b.hidden, b && b.querySelector('em').textContent, __dbg.fighters.filter(f => !f.isPlayer).every(f => f.inv.rocket === 0)]; });
  ok(r[0] === 3 && r[1] && r[2] === '3発' && r[3], 'れんしゅう：4つ目のマスが出る（3発）・CPUは持っていない ' + r);
  // 4キーで持ち替え：0.3秒・ポン・その間は止まっている
  await ev(() => { window.__smp = []; const f = () => { const P = __dbg.player; if (P && P.p.wpn) __smp.push([__dbg.clock, P.weapon, P.swapT, P.p.wpn.scale.x / P.p.wpn.userData.s0.x, P.state]); if (__smp.length < 4000) requestAnimationFrame(f); }; f(); });
  await p.keyboard.press('Digit4');
  ok(await until(() => __dbg.player.weapon === 'crown_bazooka' && __dbg.player.swapT === 0), '4キーでロケランに持ち替え');
  r = await ev(() => { const a = __smp.filter(x => x[1] === 'crown_bazooka' && x[2] > 0); return [a.length, Math.min(...a.map(x => x[3])).toFixed(2), Math.max(...a.map(x => x[3])).toFixed(2), a.every(x => x[4] === 'idle')]; });
  ok(r[0] >= 2 && +r[1] < .7 && +r[2] > 1.02 && r[3], '持ち替え：0.3秒・ポン・止まっている ' + r);
  r = await ev(() => { const P = __dbg.player, ws = document.querySelector('.wslot'), bs = document.querySelector('.slot.bslot');
    return [P.p.two, !ws.classList.contains('on'), bs.classList.contains('on'), document.querySelector('#b-skl').classList.contains('off'), document.querySelector('#b-wpn').hidden, P.ammo]; });
  ok(r.slice(0, 5).every(Boolean) && r[5] === 3, 'マス：ロケランが光り、武器のマスは消える・スキルボタンが暗い・武器ボタンなし・弾3 ' + r);
  // かつぎ方：両方のヒレが持ち手に届く（1.45倍まで）・筒が体にめりこまない
  r = await ev(() => {
    const P = __dbg.player, p = P.p, T = __dbg.WK && p.wpn.userData.hands, V = THREE.Vector3;
    const out = []; for (let i = 0; i < 2; i++) { const g = new V(...T[i]); p.wpn.localToWorld(g); const h = (i ? p.lhand : p.hand).getWorldPosition(new V()); out.push(g.distanceTo(h).toFixed(3), p.flips[i].pivot.scale.y.toFixed(2)); }
    return out;
  });
  ok(+r[0] < .06 && +r[2] < .06 && +r[1] <= 1.45 && +r[3] <= 1.45, 'かつぎ方：右手・左手が持ち手に届く（ずれ・伸び） ' + r);
  r = await ev(() => {
    // 筒の点が体（卵形）の中に入っていないか：高さごとの体の半分の幅（cer.js と同じ測り方）
    const P = __dbg.player, p = P.p, V = THREE.Vector3, W = [[.8, .501], [.9, .481], [1, .457], [1.05, .447], [1.1, .424], [1.2, .38], [1.3, .297], [1.4, .159]];
    const half = y => { if (y <= W[0][0] || y >= 1.5) return y >= 1.5 ? 0 : .5; for (let i = 1; i < W.length; i++) if (y < W[i][0]) { const a = W[i - 1], b = W[i], k = (y - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * k; } return .1; };
    let deep = 0; const inv = new THREE.Matrix4().copy(p.root.matrixWorld).invert();
    p.wpn.children[0].traverse(m => { if (!m.isMesh || m.userData.ol) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 3) { const q = new V().fromBufferAttribute(a, i); m.localToWorld(q); q.applyMatrix4(inv); const h = half(q.y), d = h - Math.hypot(q.x, q.z * .95); if (q.y > .6 && q.y < 1.5) deep = Math.max(deep, d); } });
    return deep.toFixed(3);
  });
  ok(+r < .02, 'かつぎ方：筒が体にめりこまない（いちばん深い所） ' + r);
  await shot('hold');
  // ため・スキル・必殺技は出ない
  await ev(() => { const P = __dbg.player; P.gauge = 3; });
  await p.keyboard.press('KeyK'); await wait(.3);
  r = await ev(() => [__dbg.player.state, __dbg.player.gauge]);
  ok(r[0] === 'idle' && r[1] >= 2.99, 'スキルは出ない（ゲージも減らない） ' + r);
  await p.keyboard.down('KeyJ'); await wait(.5); r = await ev(() => __dbg.player.state); await p.keyboard.up('KeyJ');
  ok(r !== 'charge', 'ためにならない（長押し） ' + r);
  await until(() => __dbg.player.state === 'idle'); await wait(.2);
  await ev(() => { const P = __dbg.player; P.inv.rocket = P.ammo = 3; P.gauge = 1; __dbg.projs.length = 0; });
  // 1発：前の練習相手へ。反動でうしろへ下がる・弾2・ランプ2・筒の口のロケットは撃ってすぐ消えて、あとで出る
  const D1 = await ev(() => { const P = __dbg.player, d = __dbg.fighters[2]; d.pos.set(P.pos.x + Math.sin(P.yaw) * 7, d.pos.y, P.pos.z + Math.cos(P.yaw) * 7); d.home.copy(d.pos); d.hp = d.max; d.state = 'idle'; return d.hp; });
  await ev(() => { window.__p0 = __dbg.player.pos.clone(); window.__rk = null; const f = () => { const r = __dbg.projs.find(x => x.rk); if (r && !__rk) __rk = { t: __dbg.clock, v: r.vel.toArray() }; if (!window.__rkStop) requestAnimationFrame(f); }; f(); });
  await p.keyboard.press('KeyJ');
  ok(await until(() => __dbg.projs.some(x => x.rk)), '攻撃でロケットが飛ぶ');
  r = await ev(() => { const P = __dbg.player, U = P.p.wpn.userData; return [P.state, P.mv, P.ammo, P.inv.rocket, U.lamps.filter(l => l.visible).length, U.shell.visible, document.querySelector('.slot.bslot em').textContent, Math.hypot(...__rk.v).toFixed(1)]; });
  ok(r[0] === 'attack' && r[1] === 'a1' && r[2] === 2 && r[3] === 2 && r[4] === 2 && !r[5] && r[6] === '2発' && Math.abs(+r[7] - 13) < .5, '1発：弾2・ランプ2・筒の口のロケットが消える・マス2発・速さ13 ' + r);
  await shot('fire');
  ok(await until(() => __dbg.fighters[2].hp < __dbg.fighters[2].max, null, 8000), '前の相手に当たって爆発する');
  r = await ev(() => { const d = __dbg.fighters[2], P = __dbg.player; return [d.max - d.hp, d.state, d.stunDur, P.pos.distanceTo(__p0).toFixed(2), P.hp]; });
  ok(r[0] > 20 && r[1] === 'stun' && r[2] >= .6 && +r[3] > .6 && r[4] === 100, '爆発：大きなダメージ・ダウン・撃った羽は反動で下がる・遠いので自分は無傷 ' + r);
  ok(await until(() => __dbg.player.p.wpn.userData.shell.visible), '次のロケットが筒の口に出る');
  r = await ev(() => __dbg.clock - __rk.t);
  ok(r > .3, '次のロケットが出るのは撃ってから少したってから ' + r.toFixed(2));
  // 押しっぱなしでも、次の1発は約1秒あと
  await until(() => __dbg.player.state === 'idle');
  r = await ev(() => __dbg.clock - __rk.t);
  ok(r > .8, '次を撃てるまで約1秒 ' + r.toFixed(2));
  // 近くで撃つと自分も巻きこまれる（半分のダメージ・ダウン）
  await ev(() => { const P = __dbg.player, d = __dbg.fighters[1]; d.pos.set(P.pos.x + Math.sin(P.yaw) * 1.6, d.pos.y, P.pos.z + Math.cos(P.yaw) * 1.6); d.home.copy(d.pos); d.hp = d.max; d.state = 'idle'; d.iT = 0; P.iT = 0; });
  await p.keyboard.press('KeyJ');
  ok(await until(() => __dbg.player.hp < 100, null, 8000), '近くで撃つと自分の爆風を受ける');
  r = await ev(() => { const P = __dbg.player, d = __dbg.fighters[1]; return [100 - P.hp, d.max - d.hp, P.state, P.ammo]; });
  ok(r[0] > 8 && r[0] < r[1] && r[2] === 'stun' && r[3] === 1, '自分：相手より小さいダメージでダウン・弾1 ' + r);
  await until(() => __dbg.player.state === 'idle'); await wait(.3);
  // 4キーでもどる（弾は残る）→ もう一度でロケラン（弾1のまま）
  await p.keyboard.press('Digit4');
  ok(await until(w => __dbg.player.weapon === w && __dbg.player.swapT === 0, W0), 'もう一度4キーで元の武器へもどる');
  r = await ev(() => [__dbg.player.inv.rocket, !document.querySelector('.slot.bslot').hidden, document.querySelector('.wslot').classList.contains('on'), document.querySelector('#b-skl').classList.contains('off')]);
  ok(r[0] === 1 && r[1] && r[2] && !r[3], 'もどっても弾は残る・マスも残る・スキルボタンが明るい ' + r);
  await p.keyboard.press('Digit4'); ok(await until(() => __dbg.player.weapon === 'crown_bazooka' && __dbg.player.swapT === 0), 'もう一度ロケランへ');
  r = await ev(() => [__dbg.player.ammo, __dbg.player.p.wpn.userData.lamps.filter(l => l.visible).length]);
  ok(r.join() === '1,1', '弾1・ランプ1のまま ' + r);
  // 武器のマス（1キー）でもどる（サブ武器へは替わらない）
  await p.keyboard.press('Digit1');
  ok(await until(w => __dbg.player.weapon === w && __dbg.player.swapT === 0 && __dbg.player.wi === 0, W0), '武器のマスでも元の武器へもどる（サブへは替えない）');
  await p.keyboard.press('Digit4'); await until(() => __dbg.player.weapon === 'crown_bazooka' && __dbg.player.swapT === 0);
  // 空中：ななめ下へ撃つ（ジャンプ攻撃）
  await ev(() => { __rk = null; __dbg.projs.length = 0; });
  await p.keyboard.press('Space'); await until(() => !__dbg.player.ground && __dbg.player.vy < 4);
  await p.keyboard.press('KeyJ');
  ok(await until(() => !!__rk), '空中で撃てる');
  r = await ev(() => [__dbg.player.mv, (__rk.v[1] / Math.hypot(...__rk.v)).toFixed(2)]);
  ok(r[0] === 'ja' && +r[1] < -.15, '空中は ななめ下へ ' + r);
  await ev(() => __dbg.freeze(true)); await shot('air'); await ev(() => __dbg.freeze(false));
  // 撃ちきった：動きが終わったら元の武器へもどる（れんしゅうでは、また3発もらえる）
  ok(await until(w => __dbg.player.weapon === w, W0, 10000), '撃ちきったら元の武器へもどる');
  r = await ev(() => [__dbg.player.inv.rocket, document.querySelector('.slot.bslot em').textContent]);
  ok(r[0] === 3 && r[1] === '3発', 'れんしゅうでは、また3発 ' + r);
  await ev(() => { window.__rkStop = true; });
  await p.tap('#quit'); await p.waitForTimeout(300); if (await p.$('#quit') && await ev(() => __dbg.gs) === 'play') { await p.tap('#quit'); await p.waitForTimeout(300); }
  await p.waitForFunction(() => __dbg.gs === 'home', null, { timeout: 10000 }).catch(() => {});

  // ----- CPUと対戦：宝箱・撃ちきると消える・倒れるとなくなる・CPUも使う -----
  await p.tap('#h-vs'); await p.waitForSelector('#cpu'); await p.tap('#cpu'); await p.waitForSelector('#cpugo');
  await p.tap('[data-k="rule:surv"]').catch(() => {}); await p.waitForTimeout(150);
  await p.tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play');
  await wait(.3);
  r = await ev(() => [__dbg.player.inv.rocket, document.querySelector('.slot.bslot').hidden]);
  ok(r[0] === 0 && r[1], 'CPU戦：最初は持っていない・マスを出さない ' + r);
  // 宝箱（出る確率を1にして、さわる）
  await ev(() => { __dbg.RKT.chest = 1; for (const f of __dbg.fighters) if (!f.isPlayer) { f.iT = 99; f.ai.blind = 99; } const c = __dbg.chests.find(c => c.active); __dbg.player.pos.set(c.x, __dbg.player.pos.y, c.z + .5); });
  ok(await until(() => __dbg.player.inv.rocket === 3), '宝箱からロケランが出る');
  r = await ev(() => [!document.querySelector('.slot.bslot').hidden, document.querySelector('#toast') ? document.querySelector('#toast').textContent : '']);
  ok(r[0], '4つ目のマスが出る ' + r[1]);
  await shot('chest');
  // 持っている間は、宝箱から出ない
  await ev(() => { const c = __dbg.chests.find(c => c.active); __dbg.player.pos.set(c.x, __dbg.player.pos.y, c.z + .5); window.__inv = Object.assign({}, __dbg.player.inv); });
  await until(() => __dbg.player.inv.potion + __dbg.player.inv.bomb > __inv.potion + __inv.bomb, null, 8000);
  r = await ev(() => [__dbg.player.inv.rocket, __dbg.player.inv.potion + __dbg.player.inv.bomb - __inv.potion - __inv.bomb]);
  ok(r.join() === '3,1', '持っている間は回復薬か爆弾が出る ' + r);
  await ev(() => { __dbg.RKT.chest = .15; });
  // 撃ちきると消える
  await ev(() => { __dbg.player.inv.rocket = 1; });
  await p.tap('.slot.bslot'); await until(() => __dbg.player.weapon === 'crown_bazooka' && __dbg.player.swapT === 0);
  ok(await ev(() => __dbg.player.ammo === 1), 'マスをタップで持ち替え（弾1）');
  await p.keyboard.press('KeyJ');
  ok(await until(w => __dbg.player.weapon === w, W0, 10000), '撃ちきったら元の武器へ');
  r = await ev(() => [__dbg.player.inv.rocket, document.querySelector('.slot.bslot').hidden]);
  ok(r[0] === 0 && r[1], '撃ちきるとロケランは消える（マスもなくなる） ' + r);
  // 倒れるとなくなる（持ったまま倒れても、元の武器で復活）
  await ev(() => { __dbg.player.inv.rocket = 2; __dbg.player.setWeapon('crown_bazooka', true); __dbg.player.revive(); });
  r = await ev(() => [__dbg.player.weapon, __dbg.player.inv.rocket]);
  ok(r[0] === W0 && r[1] === 0, '倒れるとなくなる・元の武器で復活 ' + r);
  // CPU：宝箱で拾ったら、爆風より遠い相手にロケランを撃つ
  r = await ev(() => {
    const P = __dbg.player, c = __dbg.fighters.find(f => f.cpu && f.alive); window.__cpu = c;
    c.ai.blind = 0; c.iT = 0; c.inv.rocket = 3; c.agg = 2; c.ai.target = P; c.ai.t = 99; P.iT = 99;
    c.pos.set(P.pos.x + 8, c.pos.y, P.pos.z); return c.name;
  });
  ok(await until(() => __cpu.wt === 'rocket', null, 40000), 'CPUがロケランに持ち替える ' + r);
  ok(await until(() => __cpu.inv.rocket < 3, null, 40000), 'CPUがロケランを撃つ');
  await ev(() => __dbg.freeze(true)); await shot('cpu'); await ev(() => __dbg.freeze(false));
  ok(await until(() => __cpu.inv.rocket === 0 && __cpu.wt !== 'rocket', null, 60000), 'CPUも撃ちきると元の武器へ ' + await ev(() => __cpu.weapon));
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS');
  console.log(ng.length ? `NG ${ng.length}` : 'NG 0');
  await b.close();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
