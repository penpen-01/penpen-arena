// 「ボスだけ ためす」（ためしの部屋の帯のボタン。solo.js の makeRun('king'|'beast')。2026-12-31）：ボタンは ためしの部屋を選んだときだけ・すぐボス・倒すとカードへもどる・ペソと箱と記録は変わらない・倒れてもつづけられる・小さい画面ではみ出さない。約25秒
const room = require('./solo-room.js');
room(async (page, ok) => {
  await page.evaluate(() => {
    window.__tick = n => { for (let i = 0; i < n && PenGame.solo.running; i++) { if (__dbg.SHOP.open) return; __dbg.step(1, window.__go || {}); __dbg.soloTick(1 / 60); __dbg.cineTick(1 / 60); if (!window.__hurt) PenGame.player.hp = 999; } };
    window.__till = (f, n) => { let i = 0; while (!f() && i < n && PenGame.solo.running) { __tick(1); i++; } return i / 60; };
    window.__save = () => JSON.stringify([__dbg.save.peso, __dbg.save.ice, __dbg.save.solo, __dbg.save.shop, __dbg.save.own]);
    window.__start0 = PenGame.solo.start; PenGame.solo.start = run => { window.__spawn = run.spawn; return __start0(run); };   // 始める場所は、テストの道具（__spawn）ではなく本物を使う
  });
  const bar = await page.evaluate(() => { if (PenGame.solo.running) PenGame.solo.end('quit'); const on = () => ['duel-king', 'duel-beast', 's-ice', 's-shop'].map(i => +(document.getElementById(i).getBoundingClientRect().width > 0)).join(''), a = on(); document.querySelector('[data-st=trial]').click(); return [a, on()]; });
  ok(bar.join() === '0011,1100', 'ボタンは、ためしの部屋を選んだときだけ（クーラーボックスとショップと入れかわる）', bar);
  for (const [width, height] of [[568, 320], [667, 375], [844, 390], [1280, 720]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(150);
    const r = await page.evaluate(() => { const q = [...document.querySelectorAll('.vbar button')].filter(b => b.getBoundingClientRect().width).map(b => b.getBoundingClientRect()).sort((a, b) => a.left - b.left), out = []; q.forEach((a, i) => { if (a.left < 0 || a.right > innerWidth) out.push('はみ出し'); if (i && a.left < q[i - 1].right - 1) out.push('重なり' + i); }); for (const s of document.querySelectorAll('.duel span')) if (s.scrollWidth > s.clientWidth + 1) out.push('文字切れ'); return out; });
    ok(!r.length, `${width}x${height} 帯のボタンが重ならない`, r);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  const run = await page.evaluate(() => {
    const G = PenGame, R = {}, was = __save();
    const go = (id, name, walk) => {
      document.getElementById('duel-' + id).click(); __run = PenGame.solo.running && __run; const P = G.player, r = {}; r.top = G.solo.top; r.items = [P.inv.potion, P.inv.bomb]; r.foes = G.enemy.list.length; __tick(60); r.at = P.pos.toArray().map(v => +v.toFixed(1)); r.point = G.solo.at.name;
      window.__go = walk; r.sec = +__till(() => G.boss.enemy, 1200).toFixed(1); window.__go = null; const e = G.boss.enemy; r.boss = e && e.name; if (G.cine.active) G.cine.end(); __tick(30);
      return [r, e];
    };
    // キング：まず1回倒れて、門からもう1回 → 倒す
    { const [r, e] = go('king', 'キング', { move: { x: 1, z: 0 } }); r.max = e.max; window.__hurt = 1; const P = G.player; P.iT = 0; P.hurt(9999, e, false); __tick(150); r.dead = !P.alive; r.tries = G.solo.tries; window.__hurt = 0; R.kingDown = r;
      r.btn = [...document.querySelectorAll('button')].filter(b => b.getBoundingClientRect().width && /つづける|もういちど|から/.test(b.textContent)).map(b => b.id + ':' + b.textContent.trim().slice(0, 20)); { const b = document.querySelector('#d-point'); if (b) b.click(); } __tick(60); r.back = [P.alive, +P.pos.x.toFixed(0), G.solo.tries]; window.__go = { move: { x: 1, z: 0 } }; __till(() => G.boss.enemy, 1200); window.__go = null; const k = G.boss.enemy; r.again = k ? +(k.hp / k.max).toFixed(2) : null; if (G.cine.active) G.cine.end(); __tick(60); for (let i = 0; i < 40 && k && k.alive; i++) { k.damage(99999, P); __tick(30); } r.end = +__till(() => false, 900).toFixed(1); r.running = G.solo.running; r.card = [__dbg.gs, (document.querySelector('#msg') || {}).textContent, +!!(document.getElementById('duel-king') || { getBoundingClientRect: () => ({}) }).getBoundingClientRect().width];}
    { const [r, e] = go('beast', 'ホッチキス', { move: { x: 1, z: 0 } }); if (e) { __tick(60); for (let i = 0; i < 40 && e.alive; i++) { e.damage(99999, G.player); __tick(30); } } r.end = +__till(() => false, 1200).toFixed(1); r.running = G.solo.running; r.card = [__dbg.gs, (document.querySelector('#msg') || {}).textContent]; R.beast = r; }
    // ホッチキス獣と戦っている途中で倒れて、もどる → 始めから戦いなおし。めざましどけい（買った物）は ここでは減らせない
    { __dbg.SHOP.item.clock = 1; const [r, e] = go('beast', 'ホッチキス', { move: { x: 1, z: 0 } }); __tick(30); e.damage(200, G.player); __tick(10); const hp = e.hp / e.max; window.__hurt = 1; G.player.iT = 0; G.player.hurt(9999, e, false); __tick(150); r.clock = document.querySelector('#d-clock')?.disabled; window.__hurt = 0; const b = document.querySelector('#d-point'); if (b) b.click(); __tick(2); r.gone = !G.enemy.list.includes(e); window.__go = { move: { x: 1, z: 0 } }; __till(() => G.boss.enemy && G.boss.enemy !== e, 1200); window.__go = null; if (G.cine.active) G.cine.end(); __tick(20); const k = G.boss.enemy; r.hp = [+hp.toFixed(2), k && k.hp / k.max]; r.item = __dbg.SHOP.item.clock; G.solo.end('quit'); __dbg.SHOP.item.clock = 0; R.beastDown = r; }
    R.same = was === __save(); R.save = [was, __save()].map(s => s.slice(0, 200)); return R;
  });
  ok(await page.evaluate(() => { __dbg.RES.i = 1; document.getElementById('duel-king').click(); const r = __dbg.RES.i === 0; PenGame.solo.end('quit'); return r; }), '画質は回の始めで元にもどる');
  const k = run.kingDown, b = run.beast;
  ok(k.boss === 'おもちゃ箱キング' && k.sec < 12 && k.foes === 0 && k.items.join() === '3,3', 'キング：門の前から始まって、すぐ戦い', k);
  ok(k.dead && k.back[0] && k.again < 1, '倒れたら門からつづけられて、キングも つかれている', [k.btn, k.back, k.again]);
  ok(!k.running && /たおした/.test(k.card[1]) && k.card[2] === 1, '倒すと、ためしの部屋のカードへもどる（結果の画面は出さない）', k.card);
  ok(/ホッチキス/.test(b.boss) && b.sec < 8 && b.at[1] === 10 && !b.running && /たおした/.test(b.card[1]), 'ホッチキス獣：ベッドの上から始まって、いきなりボス。倒すともどる', b);
  { const d = run.beastDown; ok(d.clock === true && d.item === 1 && d.gone && d.hp[0] < 1 && d.hp[1] === 1, 'ホッチキス獣で倒れると、体力まんたんの獣と始めから・買った めざましどけい は減らない', d); }
  ok(run.same, 'ペソ・冷凍アイテム・持ち物・記録は変わらない', run.same ? '' : run.save);
});
