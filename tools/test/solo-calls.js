// 鍵を取るたびに床へ来る敵の組（MAP.calls・buildCalls）と、番人の手前の回復3つ、上の帯の案内。node solo-calls.js [出力の頭]（約25秒）
const room = require('./solo-room.js'), fs = require('fs'), out = process.argv[2];
room(async (page, ok) => {
  await page.evaluate(require('./solo-climb.js'));
  const r = await page.evaluate(() => {
    const G = PenGame, D = __dbg, R = {}, live = () => G.enemy.list.filter(e => e.alive), top = () => (__step(1), G.solo.top), names = l => l.map(e => e.name.slice(0, 4)).sort().join();
    // 立っている敵の足もと：床にいる・当たりにめりこんでいない（壁に押されて動かない）・どの組とも重ならない
    const bad = list => list.filter(e => !(() => { const q = e.pos; return Math.abs(q.y) < .05 && [0, 1, 2, 3, 4, 5, 6, 7].every(k => G.col.groundAt(q.x + .45 * Math.sin(k * Math.PI / 4), q.z + .45 * Math.cos(k * Math.PI / 4), 1.6) < .05); })()).map(e => [e.name.slice(0, 3), +e.pos.x.toFixed(2), +e.pos.z.toFixed(2)]);
    const orders = [['tower', 'castle', 'dresser'], ['castle', 'dresser', 'tower'], ['dresser', 'tower', 'castle']], take = { tower: __towerKey, castle: __castleKey, dresser: __dresserKey };
    R.orders = orders.map(order => {
      const P = __start(-16.5, 35), log = []; __step(30); const first = top();
      for (const n of order) {
        for (const e of G.enemy.list) e.damage(1000, P); __step(100); const had = new Set(G.enemy.list); take[n](); __step(2);
        const from = P.pos.clone(), born = live().filter(e => !had.has(e) && e.pos.y < 1), near = Math.min(99, ...born.map(e => e.pos.distanceTo(from)));
        // 取ったあと、床のまん中へ。離れるまで待っていた組も、ここで出る
        P.pos.set(20, 0, 14); __step(40); const all = live().filter(e => !had.has(e) && e.pos.y < 1), at = all.map(e => [e.name.slice(0, 2), +e.pos.x.toFixed(1), +e.pos.z.toFixed(1)]);
        __step(130); log.push({ n, born: born.length, near: +near.toFixed(1), all: all.length, kinds: names(all), bad: bad(all), awake: live().filter(e => !e.data.asleep).length, top: G.solo.top, at });
      }
      return { first, log };
    });
    // 回復3つ：立てる所から開いて、HP がもどる
    R.chests = [['塔', -26.4, 65.7, 30], ['タンス', 69.6, 32.5, 13], ['門', 48.3, 88.4, 0]].map(([n, x, z, y]) => { const P = __start(-16.5, 35); __step(5); P.pos.set(x, y + .05, z); P.vy = 0; P.hp = 40; __step(12); const lid = Math.max(...['tower-lid', 'dresser-lid', 'arena-lid'].map(k => G.solo.root.getObjectByName(k).rotation.z)); return [n, Math.round(P.hp), +P.pos.y.toFixed(2), lid > 1, G.solo.top]; });
    // 案内：入口の前の言葉は、その鍵がまだのときだけ
    R.hints = {}; { __start(-16.5, 35); __step(5); const P = G.player, look = (x, z) => { P.pos.set(x, 0, z); return top(); }; R.hints.tower = look(-31, 27); R.hints.dresser = look(65, 41); R.hints.mid = look(20, 14); __towerKey(); __step(140); R.hints.after = look(-31, 27); R.hints.rest = look(20, 14); }
    return R;
  });
  for (const o of r.orders) {
    const a = o.log; ok(o.first === 'へやを たんけんしよう' || /とうを/.test(o.first), '始めの案内', o.first);
    ok(a[0].all === 4 && a[1].all === 3 && a[2].all === 4, '敵の組は 4・3・4体 ' + a.map(v => v.n), a.map(v => v.at)); ok(a.every(v => v.near >= 23.5), '目の前にはわかない（いちばん近い m）', a.map(v => v.near));
    ok(a.every(v => !v.bad.length), '床に立てて、壁にめりこんでいない', a.map(v => v.bad)); ok(a.every(v => v.awake <= 10), '同時に動くのは10体まで', a.map(v => v.awake)); ok(/^のこりの かぎ：/.test(a[0].top) && /^のこりの かぎ：[^・]+$/.test(a[1].top) && a[2].top === 'かぎが そろった！ ひかる もんへ', '取ったあとの案内', a.map(v => v.top));
  }
  ok(r.chests.every(c => c[3] && c[1] >= 70 && c[4] === 'たからばこを あけた！') && r.chests[2][1] === 100, '番人の手前の回復が開く（HP 40 から）', r.chests);
  ok(r.hints.tower === 'ビー玉の とうを のぼろう' && r.hints.dresser === 'タンスの ひきだしを のぼろう' && r.hints.after !== r.hints.tower && r.hints.rest === 'のこりの かぎ：タンス・おしろ', '入口の前の案内は、その鍵がまだのときだけ', r.hints);
  // 長い案内が、体力の棒・ポーズのボタンに重ならない（小さい横・ふつう・縦持ち）。字は 9px より小さくしない
  for (const [w, h] of [[667, 375], [844, 390], [568, 320], [375, 667]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(150);
    const bad = await page.evaluate(() => { const G = PenGame, L = [], box = q => document.querySelector(q).getBoundingClientRect(); __start(20, 14); __step(3);
      for (const t of ['へやを たんけんしよう', 'おにんぎょうの いえを クリアすると ひらく', 'あと 1つ！ やじるしを たたいて はんたいの おさらへ']) { G.solo.top = t; __dbg.updateHud(); const b = box('#top'), hit = ['#hp', '#pausebtn'].filter(q => { const a = box(q); return a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1; }), px = parseFloat(getComputedStyle(document.querySelector('#top')).fontSize); if (hit.length || px < 9 || b.right > innerWidth + 1 || b.left < -1) L.push([t, hit, px, Math.round(b.left), Math.round(b.right)]); } return L; });
    ok(!bad.length, `長い案内が重ならない ${w}×${h}`, bad);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  if (out) for (const [n, x, z, y, yaw] of [['castle', -8, 51, 0, 1.57], ['dresser', 48, 43, 0, 1.57], ['gate', 35, 85, 0, 1.57], ['c-tower', -29.5, 64.5, 30, 1.1], ['c-dresser', 70, 28, 13, 0], ['c-gate', 41, 86, 0, 1.45]]) {
    await page.evaluate(([n, x, z, y, yaw]) => { const P = __start(-16.5, 35); __step(5); if (n === 'gate') { __towerKey(); __castleKey(); __dresserKey(); } else if (!/^c-/.test(n)) __towerKey(); P.pos.set(20, 0, 14); __step(40); P.pos.set(x, y + .05, z); P.vy = 0; P.hp = 100; P.yaw = yaw; __dbg.setCamYaw(yaw); __step(4); __dbg.camTick(60); __step(1); __dbg.camTick(2); }, [n, x, z, y, yaw]);
    await page.waitForTimeout(120); await page.screenshot({ path: `${out}-${n}.png` });
  }
});
