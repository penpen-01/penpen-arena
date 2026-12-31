// 1人用のムービー（js/solo.js の MAP.films・buildFilms）。node solo-film.js [出力の頭]（約50秒。頭をつけると画像も撮る）
// 入ったときの全体紹介（1回目は長い・2回目からは短い・スキップ）・重さ・はじめての場所は1回だけ・番人は紹介が終わるまで動かない・鍵と門の星。
// ほかのテストでは流れない（window.__soloSeed があるときは、__films を立てたときだけ流す）
const room = require('./solo-room.js'), out = process.argv[2];
room(async (page, ok) => {
  await page.evaluate(require('./solo-climb.js'));
  await page.evaluate(() => {
    const G = PenGame; localStorage.removeItem('penpen-solo-films'); window.__F = () => G.solo.root.userData.films; window.__txt = () => document.querySelector('#cine-t b').textContent;
    window.__adv = n => { for (let i = 0; i < n; i++) { __step(1); __dbg.cineTick(1 / 60); } }; window.__until = (f, n = 300) => { let i = 0; while (!f() && i++ < n) __adv(1); return f(); };
    window.__draw = () => { __dbg.camTick(1); __dbg.fx(2); const i = G.renderer.info; i.autoReset = false; i.reset(); G.renderer.render(G.scene, G.camera); i.autoReset = true; return [i.render.calls, i.render.triangles]; };
    window.__at = (x, z, y = 0) => { const P = __start(-16.5, 35); __adv(3); while (G.cine.active) G.cine.end(); P.pos.set(20, 0, 56); __adv(3); while (G.cine.active) G.cine.end(); for (const e of [...G.enemy.list]) if (e.pos.y < 8) e.remove(); P.pos.set(x, y, z); P.vy = 0; return P; };
  });
  const off = await page.evaluate(() => { __start(-15, 1, 12, true); __adv(3); return PenGame.cine.active; }); ok(!off, 'テストでは、立てないと流れない');
  // 全体紹介：カットごとに、始め・まん中・終わりの重さと、カメラが壁の中でないか
  const tour = await page.evaluate(() => { const G = PenGame, r = { cuts: [], names: [] }; window.__films = true; const P = __start(-15, 1, 12, true); const hp = P.hp; __adv(1); r.on = G.cine.active; let t = 0, last = -1, k = 0;
    while (G.cine.active && t < 3000) { const c = __F().cut; if (c !== last) { last = c; k = 0; r.names.push(__txt()); } if (k % 60 === 20) r.cuts.push([c, ...__draw(), G.col.list.some(q => q.k !== 2 && (() => { const p = G.camera.position, dx = p.x - q.cx, dz = p.z - q.cz; return Math.abs(dx * q.c - dz * q.s) < q.hw && Math.abs(dx * q.s + dz * q.c) < q.hd && p.y > q.lo && p.y < q.h && !(q.ta !== undefined && q.ta !== q.tb); })())]); __adv(1); t++; k++; }
    r.sec = t / 60; r.hp = P.hp === hp; r.seen = JSON.parse(localStorage.getItem('penpen-solo-films')); const z = P.pos.x; for (let i = 0; i < 30; i++) __step(1, 1); r.move = Math.abs(P.pos.x - z) > 1; return r; });
  ok(tour.on && tour.sec > 9 && tour.sec < 16 && new Set(tour.cuts.map(c => c[0])).size === 6, '入ったときの全体紹介（秒・6カット）', [tour.sec, tour.names]); ok(tour.cuts.every(c => c[1] <= 400 && c[2] <= 150000), '紹介の重さ（400回・15万まで）', tour.cuts.map(c => c.slice(0, 3).join('/')).join(' ')); ok(tour.cuts.every(c => !c[3]), 'カメラが壁の中に入らない', tour.cuts.filter(c => c[3])); ok(tour.hp && tour.move && tour.seen.includes('tour'), '終わると動ける・ダメージなし・見たことを覚える');
  const again = await page.evaluate(() => { const G = PenGame; __start(-15, 1, 12, true); __adv(3); const on = G.cine.active; localStorage.setItem('penpen-solo-films', '[]'); __start(-15, 1, 12, true); __adv(5); const on2 = G.cine.active; G.cine.end(); __adv(2); return [on, on2, G.cine.active, __F().on]; }); ok(again.join() === 'false,true,false,false', '2回目からは出ない・途中でやめられる', again);
  // 名所：止めないで、名前だけを出す（1回の冒険で1回ずつ）
  const place = await page.evaluate(() => { const G = PenGame, r = [], el = document.querySelector('#place'), name = () => (el.querySelector('b') || {}).textContent; for (const [x, z, want] of [[-32.4, 33, 'ビー玉の とう'], [47, 18, 'おもちゃの まち'], [63, 24, 'ゆれる タンス'], [26, 50, 'つみきの おしろ'], [45, 85, 'ひかる もん']]) { __at(x, z); el.innerHTML = ''; const P = G.player; __adv(4); const a = name(), stop = G.cine.active; el.innerHTML = ''; P.pos.set(20, 0, 56); __adv(3); P.pos.set(x, 0, z); __adv(4); r.push([want, a, stop, name() === want]); } return r; });
  ok(place.every(p => p[0] === p[1] && !p[2] && !p[3]), '名所は 止めないで名前だけ・1回だけ [名前, 出た名前, 止まった, 2回目]', place);
  // 番人：紹介の間は動かない・攻撃しない → 終わると戦いが始まる → たおすと、かぎ（階段）を見せる
  for (const [n, name, x, z, y] of [['captain', 'みはりの たいちょう', 21.3, 47.5, 11.5], ['taisho', 'ダンボール大将', 74, 40, 26.1], ['hocho', 'けしごむ砲兵長', -34, 66, 30.1]]) {
    const r = await page.evaluate(([name, x, z, y]) => { const G = PenGame, P = __at(x, z, y), on = __until(() => G.cine.active, 60), e = G.enemy.list.find(e => e.name === name), r = { on }; __adv(1); const q = e.pos.clone(), hp = P.hp; __adv(100); r.title = __txt(); r.still = e.pos.distanceTo(q) < .05 && P.hp === hp && e.state !== 'attack'; return r; }, [name, x, z, y]);
    if (out) { await page.evaluate(() => __draw()); await page.screenshot({ path: `${out}-${n}.png` }); }
    Object.assign(r, await page.evaluate(name => { const G = PenGame, P = G.player, r = {}; __until(() => !G.cine.active, 400); const e = G.enemy.list.find(e => e.name === name); __adv(30); r.once = !G.cine.active; for (let i = 0; i < 300 && e.alive; i++) { P.hp = 100; for (const f of [...G.enemy.list]) if (f.pos.y > 10 && Math.hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z) < 30) f.damage(9999, P); __adv(1); } r.dead = !e.alive; r.show = G.cine.active; __adv(60); return r; }, name));
    if (out) { await page.evaluate(() => __draw()); await page.screenshot({ path: `${out}-${n}-open.png` }); }
    ok(r.on && r.title === name && r.still && r.once && r.dead && !r.show, name + '：紹介の間は動かない・たおしても ムービーで止めない', r);
  }
  // 鍵：門と星。3つ目は言葉が変わる
  const key = await page.evaluate(() => { const G = PenGame, r = []; __at(20, 14); for (const f of [__towerKey, __dresserKey, __castleKey]) { let n = 0; window.__films = false; f(); window.__films = true; __F().key({ count: (r.length + 1) + '/3', rest: 'x', complete: r.length === 2 }); __adv(30); const L = []; G.solo.root.traverse(m => { if (m.name === 'gate-star') L.push(m.material.color.getHex() === 0xffdf4a); }); r.push([(document.querySelector('#place b') || {}).textContent, L.filter(Boolean).length, G.cine.active, __txt()]); document.querySelector('#place').innerHTML = ''; while (G.cine.active) G.cine.end(); __adv(2); } return r; });
  ok(key[0][0] === 'かぎを とった！ 1/3' && key.map(k => k[1]).join() === '1,2,3' && !key[0][2] && !key[1][2] && key[2][2] && key[2][3] === 'かぎが そろった！', '鍵を取ると門の星が光る（1・2本目は名前だけ、3本目はムービー）', key);
  if (out) for (const c of [0, 1, 2, 3, 4, 5]) { await page.evaluate(c => { const G = PenGame; localStorage.setItem('penpen-solo-films', '[]'); __start(-15, 1, 12, true); __adv(1); __until(() => __F().cut === c, 2000); __adv(80); __draw(); }, c); await page.screenshot({ path: `${out}-tour${c}.png` }); }
});
