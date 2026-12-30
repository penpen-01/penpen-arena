// にじの すべり台（MAP.slider・buildSlider・本体の RIDE/rideMove）：何もしなくても まん中・左右に寄れる・切れ目を飛びこえる・輪で加速・コイン・画面から出ない・重さ（約20秒）
const room = require('./solo-room.js');
room(async (page, ok) => {
  const run = way => page.evaluate(way => {
    const plan = way === 'coins', MAPS = [[8,18,0],[20,28,-1],[33,44,-1],[49,61,1],[64,77,'w'],[81,92,-1],[95,109,'a'],[112,118,-1],[118,124,1],[127,139,-1],[148.5,162,'a'],[165,173,-1],[176,186,'w'],[186,195,1]]; let side = plan ? 0 : way;
    const G = PenGame, P = __start(-26, 66, 30), S = G.solo.root.getObjectByName('spiral').userData.slider, I = G.renderer.info, v = new G.THREE.Vector3(); __step(5); G.enemy.clear();
    const o = { sec: 0, u: [9, -9], out: 0, fly: [], fast: 0, calls: 0, tri: 0, land: null }; let i = 0; for (; i < 200 && !P.rid; i++) { __step(1, 0, 1); __dbg.camTick(1); } const p0 = G.loot.peso; let was = true, t = 0;
    for (; t < 1500 && P.rid; t++) {
      const y = S.at(P.rid.d).yaw, d0 = P.rid.d; if (plan) { const a = MAPS.find(m => d0 < m[1]); side = a ? a[2] === 'w' ? Math.sin((d0 - a[0]) / (a[1] - a[0]) * Math.PI * 2.5) : a[2] === 'a' ? 0 : a[2] : 0; } __step(1, Math.cos(y) * side, -Math.sin(y) * side); __dbg.camTick(1); if (!P.rid) break; if (d0 > 20 && d0 < 185) { o.u[0] = Math.min(o.u[0], P.rid.u); o.u[1] = Math.max(o.u[1], P.rid.u); } o.fast = Math.max(o.fast, P.sldV);
      if (was && !P.ground) o.fly.push(Math.round(P.rid.d)); was = P.ground; v.copy(P.pos); v.y += .6; v.project(G.camera); if (Math.abs(v.x) > .8 || v.y < (d0 < 2 ? -.95 : -.85) || v.y > .8) o.out++;
      if (!way && t % 40 === 0) { I.autoReset = false; I.reset(); G.renderer.render(G.scene, G.camera); I.autoReset = true; o.calls = Math.max(o.calls, I.render.calls); o.tri = Math.max(o.tri, I.render.triangles); }
    }
    o.sec = +(t / 60).toFixed(1); __step(40); o.land = P.pos.toArray().map(n => +n.toFixed(1)); o.peso = G.loot.peso - p0; o.len = Math.round(S.len); o.gaps = S.gaps.map(g => g.map(Math.round)); return o;
  }, way);
  const mid = await run(0), a = await run(1), b = await run(-1), good = await run('coins');
  ok(mid.sec > 11 && mid.sec < 17 && mid.fast > 18 && mid.len > 180, '長さと速さ', [mid.len, mid.sec, mid.fast]);
  ok(mid.u.every(u => Math.abs(u) < .15), '何もしないと まん中を滑る（ずれ m）', mid.u); ok(a.u[0] > .8 && a.u[1] < 1.6 && b.u[1] < -.8 && b.u[0] > -1.6, 'スティックで左右の端まで寄って、ふちの中', [a.u, b.u]);
  ok([mid, a, b].every(r => r.fly.length >= 2 && mid.gaps.every(g => r.fly.some(d => Math.abs(d - g[0]) < 2)) && Math.hypot(r.land[0] - 46, r.land[2] - 87) < 5 && r.land[1] < .5), '切れ目を2つ飛びこえて、門の前に着く', [mid.fly, mid.land, a.land, b.land]);
  ok(![mid, a, b].some(r => r.out), 'ペンペンが画面から出ない', [mid.out, a.out, b.out]); ok(mid.peso >= 20 && good.peso >= mid.peso + 120 && good.peso > a.peso && good.peso > b.peso, 'コインと金の輪：左右に寄ると たくさん取れる（何もしない・右・左・コインを追う）', [mid.peso, a.peso, b.peso, good.peso]); ok(mid.calls <= 400 && mid.tri <= 150000, '滑っている間の重さ', [mid.calls, mid.tri]);
}).catch(e => { console.error(e); process.exitCode = 1; });
