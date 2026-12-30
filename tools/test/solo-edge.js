// 敵が自分から高い所を降りない（js/solo.js の atEdge・holdEdge・mindEdge、js/game.js の G.col.drop）。高い所8か所 × 敵3種 × まわりの相手の場所12通りで、落ちた数を数える。
// 追うのをやめて持ち場へもどる・ゼンマイはふちでよろける・ペンペンの攻撃では落ちる・平らな所と坂では今までどおり追う。PORT=8766 で別の版も測れる
const { chromium } = require('playwright'), { prepare } = require('./solo-room.js');
(async () => {
  let ng = 0; const ok = (v, name, info) => { if (!v) ng++; console.log(v ? 'OK' : 'NG', name, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); };
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 }), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if ((m.type() === 'error' && !/ERR_|403/.test(m.text())) || m.text().includes('[solo.js]')) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
  await prepare(page); await page.goto(`http://localhost:${process.env.PORT || 8765}/index.html?mock`); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
  await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go');
  await page.evaluate(() => {
    const G = PenGame, D = __dbg, start = G.solo.start, add = G.enemy.add; D.freeze(true); window.__kinds = {};
    G.enemy.add = o => { if (o.mesh) __kinds[o.name] = o; return add(o); };   // 出てきた敵の中身を覚えて、好きな所に同じ敵を出す
    G.solo.start = run => { window.__run = run; run.spawn = { x: -10, z: 14, y: 0, yaw: 0 }; return start(run); };
    window.__soloSeed = 3080; document.querySelector('#solo-go').click(); for (const e of [...G.enemy.list]) e.damage(100);
    for (let i = 0; i < 130; i++) { D.step(1); __run.update(1 / 60, G); } G.player.pos.set(2, 0, 60); for (let i = 0; i < 5; i++) { D.step(1); __run.update(1 / 60, G); }
    G.enemy.clear();
    const cp = v => typeof v === 'object' && v && v.isVector3 ? v.clone() : v;
    window.__put = (name, x, z, y) => {
      const o = __kinds[name], mesh = o.mesh.clone(); mesh.outlines = []; mesh.shadows = []; mesh.visible = true; const d = {}; for (const k in o.data) d[k] = cp(o.data[k]);
      for (const k in d) if (d[k] && d[k].isObject3D && k !== 'bullet') { const m = mesh.getObjectByName(d[k].name); if (m) d[k] = m; }
      Object.assign(d, { x, z, tx: x, tz: z, squad: [], returning: false, detour: 0, wait: .4, wind: 0, rush: 0, dizzy: 0, rest: 0, cool: 0, swing: 0, asleep: false, room: null, edge: 0, give: 0, rand: Math.random });
      return add({ ...o, mesh, data: d, x, z, y, onDie: undefined });
    };
    // n 秒すすめる。相手は at の場所に浮かせておく（ジャンプ中や、となりの足場にいるのと同じ）
    window.__sim = (sec, at, each) => { const P = G.player; for (let i = 0; i < sec * 60; i++) { if (at) { P.pos.set(...at); P.vy = 0; P.hp = 100; P.kb.set(0, 0, 0); P.state = 'idle'; } D.step(1); if (each) each(i); } };
  });
  const r = await page.evaluate(() => {
    const G = PenGame, names = Object.keys(__kinds).filter(n => !/たいちょう|大将|砲兵長/.test(n)), out = {}, S = [['城壁 北', 16.8, 37.9, 6], ['城壁 南', 27.8, 56.2, 6], ['見晴らし台の落とし口', 21, 45.1, 11.4], ['塔の屋上', -30, 62, 30], ['飾り棚', -42, 28, 22], ['ベッドの上', 66, 4, 10], ['タンスの上', 81, 39, 26], ['机の上', 0, 6, 12]];
    let all = 0; const fell = [];
    for (const [w, x, z, y] of S) for (const n of names) for (let k = 0; k < 12; k++) {
      G.enemy.clear(); const y0 = G.col.groundAt(x, z, y); if (Math.abs(y0 - y) > .3) { out[w] = '立てない ' + y0; continue; }
      const e = __put(n, x, z, y), a = k * Math.PI / 6 + .2, R = [3, 7, 10][k % 3]; all++; __sim(5, [x + Math.cos(a) * R, y + (k % 2 ? .3 : 1.5), z + Math.sin(a) * R]);
      if (e.pos.y < y - 1.2) { fell.push(w + '/' + n); }
    }
    const by = {}; for (const f of fell) by[f] = (by[f] || 0) + 1;
    return { all, fell: fell.length, by, out, names };
  });
  ok(r.names.length === 3 && !Object.keys(r.out).length && r.fell === 0, `高い所の敵が自分から落ちた：${r.all}回のうち ${r.fell}回`, { by: r.by, out: r.out });
  if (process.env.PORT) { await b.close(); return; }
  let q = await page.evaluate(() => {
    const G = PenGame; G.enemy.clear(); const e = __put('ダンボール兵', 22, 45.1, 11.4), at = [13.5, 11.8, 45.1]; let far = 0, back = 1e9, gave = false;
    __sim(9, at, () => { far = Math.max(far, 22 - e.pos.x); if (e.data.give > 0) { gave = true; back = Math.min(back, Math.hypot(e.pos.x - 22, e.pos.z - 45.1)); } });
    return { far: +far.toFixed(2), gave, back: +back.toFixed(2), y: e.pos.y };
  });
  ok(q.y === 11.4 && q.gave && q.back < .5, '段差の向こうの相手は、少し待ってから追うのをやめて持ち場へもどる', q);
  q = await page.evaluate(() => { const G = PenGame; G.enemy.clear(); const e = __put('ゼンマイ歯車ペンギン', 63.6, 13, 10); let rush = 0, teeter = 0, stars = false; __sim(6, [63.6, 10.4, 22], () => { if (e.armor) rush++; if (e.data.teeter > 0) { teeter++; stars = stars || e.data.stars.visible; } }); return { rush, teeter, stars, y: +e.pos.y.toFixed(2), z: +e.pos.z.toFixed(1) }; });
  ok(q.rush > 5 && q.teeter > 40 && q.stars && q.y > 9.9, 'ゼンマイの突進は、ふちで急に止まってよろける', q);
  q = await page.evaluate(() => { const G = PenGame; return Object.keys(__kinds).filter(n => !/たいちょう|大将|砲兵長/.test(n)).map(n => { G.enemy.clear(); const e = __put(n, 20.6, 45.1, 11.4), at = [23, 11.4, 45.1]; __sim(.2, at); for (let i = 0; i < 3; i++) { __dbg.applyHit(e, 1, G.player, G.util.V3(-14, 0, 0), null, 3); __sim(.5, at); } __sim(1.5, at); return +e.pos.y.toFixed(1); }); });
  ok(q.every(y => y < 9), 'ペンペンの攻撃でふっとばすと、今までどおり落ちる', q);
  q = await page.evaluate(() => { const G = PenGame, R = {}; const go = (k, n, x, z, y, at, s) => { G.enemy.clear(); const e = __put(n, x, z, y); let m = 1e9; __sim(s, at, () => { m = Math.min(m, Math.hypot(e.pos.x - at[0], e.pos.z - at[2])); }); R[k] = [+m.toFixed(1), +e.pos.y.toFixed(1)]; };
    go('床', 'ダンボール兵', 2, 60, 0, [2, 0, 52], 5); go('階段を下りて追う', 'ダンボール兵', 20.3, 39.6, 6, [20.3, 0, 49.5], 7); go('階段を登って追う', 'ダンボール兵', 20.3, 48.9, 0, [20.3, 6, 38.6], 7); return R; });
  ok(q['床'][0] < 2.2 && q['階段を下りて追う'][0] < 2.6 && q['階段を下りて追う'][1] < 1 && q['階段を登って追う'][1] > 4, '床と階段では、今までどおり追いかける', q);
  // よろけている所の絵
  await page.evaluate(() => { const G = PenGame, D = __dbg; G.enemy.clear(); const e = __put('ゼンマイ歯車ペンギン', 66, 13, 10); e.mesh.traverse(m => { m.visible = true; }); e.data.warning.visible = false; for (let i = 0; i < 360 && !(e.data.teeter > 0 && e.data.teeter < .9); i++) __sim(1 / 60, [66, 10.4, 22]); D.setCam(c => { c.fov = 45; c.updateProjectionMatrix(); c.position.set(e.pos.x + 4.4, e.pos.y + 1.6, e.pos.z - .6); c.lookAt(e.pos.x, e.pos.y + .6, e.pos.z); }); });
  await page.evaluate(() => { __dbg.freeze(false); }); await page.waitForTimeout(120); await page.evaluate(() => { __dbg.freeze(true); }); await page.waitForTimeout(150); await page.screenshot({ path: __dirname + '/out/edge-teeter.png' });
  console.log(errs.join('\n') || 'NO ERRORS', ng ? `NG ${ng}件` : '全部合格'); if (ng || errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
