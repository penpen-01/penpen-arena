// 本物の部屋に置いたドールハウス（MAP.cubby・js/solo.js の buildDollhouse の room）。中の遊びそのものは doll.js（ためしの部屋）。
// argv：in（入る・出る・つづき・上から入る・屋上の通り道・宝箱・もう一度・遠いとき。数字）・way（ロボットが床から屋上まで。カメラの近すぎ・急な動き・描く回数も。難しさの証拠ではない）・
//       view <名前>（決まった場所から撮る。before・after を並べる。描く回数も出す）。何も書かないと in＋way
const room = require('./solo-room.js'), fs = require('fs');
const args = process.argv.slice(2), only = args.find(a => /^(way|in|view)$/.test(a)), run = k => only ? only === k : /way|in/.test(k);

room(async (page, ok) => {
  await page.evaluate(require('./solo-climb.js')); await page.evaluate(require('./doll-bot.js'));
  await page.evaluate(() => {
    window.__doll = () => PenGame.solo.root.getObjectByName('dollhouse').userData.doll;
    window.__uv = (M, p = PenGame.player.pos) => [+(p.x - M.map.X(0)).toFixed(2), +p.y.toFixed(2), +(p.z - M.map.Z(0)).toFixed(2)];
    window.__until = (f, n = 900, inp = () => [0, 0]) => { let i = 0; for (; i < n && !f(); i++) __step(1, ...inp()); return i; };
    window.__put = (M, u, v, y) => { const P = PenGame.player; P.pos.set(M.map.X(u), y, M.map.Z(v)); P.vy = 0; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); P.cv.set(0, 0, 0); };
    // 前の床から歩いて入る
    window.__enter = M => { __put(M, 13, 13.5, 0); __step(2); __until(() => M.live, 200, () => [0, -1]); return M.live; };
    // 今の階の道具を全部ひろってわたす（場所は飛ばす。音楽の間だけ）
    window.__give = M => { const n = M.cur, S = M.storeys[n], d = S.F.doll, w = S.F.start, play = () => { __until(() => M.phase !== 'play', 400); __until(() => M.phase === 'play', 400); }; for (const q of S.goods) { __until(() => M.phase === 'play', 400); __put(M, q.u, q.v, n * 4 + q.h + .05); __until(() => q.st === 1, 60); } play(); __put(M, d[0] + Math.sign(w[0] - d[0]) * 1.5, d[1] + Math.sign(w[1] - d[1]) * 1.5, n * 4 + .05); __until(() => M.cur > n || M.won, 900); __until(() => !M.trip && PenGame.player.ground, 300); };
  });

  if (run('in')) {
    const r = await page.evaluate(() => {
      const G = PenGame, R = {}, seen = M => M.storeys.map(S => S.g.visible), on = M => M.storeys.map(S => !!S.on); let P = __start(-24, 0), M = __doll(), p = P.pos;
      // 屋上の通り道：床からのはしご → 屋上 → 本の道への板 → もどって えんぴつの橋 → 机
      const at = []; for (const [x, z] of [[-29, 0], [-42, 6], [-42, 10.2], [-42, 5], [-30, 3.5], [-21, 3.5]]) { try { __walk(x, z); at.push(+p.y.toFixed(2)); } catch (e) { at.push(e.message); break; } } R.road = at;
      // 柵：切れ目のほかでは落ちない
      R.rail = [[-36, 0, 0, -1], [-30, 6, 0, 1], [-30, -9, 1, 0]].map(([x, z, a, b]) => { p.set(x, 12, z); P.vy = 0; for (let i = 0; i < 200; i++) __step(1, a, b); return +p.y.toFixed(2); });
      // 前に立つと案内 → 入ると始まって、上の階が消える
      P = __start(-31, 14); M = __doll(); p = P.pos; G.enemy.clear(); __step(3); R.hint = G.solo.top; const cols = G.col.list.length; R.idle = [seen(M), on(M)]; R.in = __enter(M); __step(3); R.play = [seen(M), on(M), G.solo.top, document.querySelector('#toast').textContent]; R.where = __uv(M);
      __until(() => M.phase === 'look', 900); let s = M.stats.seen; __put(M, 9.6, 2.6, .05); __until(() => M.trip, 90, () => [1, 0]); __until(() => !M.trip && P.ground, 300); R.caught = [M.stats.seen - s, __uv(M)];
      // 前へ出ると終わって、元どおり
      __until(() => !M.live, 300, () => [0, 1]); __step(2); R.out = [M.live, seen(M), on(M), G.col.list.length - cols, __uv(M)];
      // 1階を終えて2階へ。2階の前から飛び下りると、次は2階から
      __enter(M); __give(M); R.up = [M.cur, __uv(M), M.squad.length]; __put(M, 6, 10.4, 4.05); __step(1, 0, 1, true); __until(() => !M.live, 200, () => [0, 1]); R.jump = [M.live, M.saved, G.enemy.list.filter(e => e.alive && Math.abs(e.pos.y - 4) < 1 && e.pos.x < -27 && e.pos.z < 12).length]; __until(() => P.ground, 200, () => [0, 1]); __step(2); R.fell = __uv(M)[1]; __put(M, 13, 13.5, 0); __step(2); R.hint2 = G.solo.top;
      __enter(M); R.worn = Object.values(M.storeys[0].doll.worn).every(m => m.visible); __until(() => !M.trip && P.ground, 300); R.again = [M.cur, __uv(M), seen(M), on(M)];
      __give(M); R.third = [M.cur, __uv(M)]; __put(M, 9.3, 3.8, 8.3); s = M.stats.fall; __until(() => M.stats.fall > s, 200); __until(() => P.ground, 90); R.hole = __uv(M);
      __give(M); __step(2); R.done = [M.live, M.won, __uv(M), seen(M), on(M), G.solo.top, M.gift.chest.until]; P.hp = 10; const g = [9.5, 2.6]; __walk(M.map.X(g[0]), M.map.Z(g[1])); __until(() => M.gift.chest.until, 60, () => [0, -1]); R.gift = [P.hp, !!M.gift.chest.until];
      __put(M, 13, 13.5, 0); __step(2); __until(() => __uv(M)[2] < 6, 200, () => [0, -1]); __step(120); R.after = [M.live, __uv(M)[2]];
      // 上の階の前から入ったら、手が始めへ運ぶ（新しい回）
      P = __start(-31, 14); M = __doll(); p = P.pos; __put(M, 9, 9.6, 8.1); __until(() => M.live, 60); const y = []; __until(() => { y.push(p.y); return !M.trip && P.ground; }, 300); R.above = [M.live, M.cur, __uv(M)];
      // ほかの敵は眠る・遠いとき
      const foe = G.enemy.list.filter(e => e.alive && !M.squad.includes(e) && e.pos.x > -31 && e.pos.z < 70); R.tower = __tower().run.live; R.sleep = [foe.length, foe.filter(e => !e.data.asleep).length];
      __until(() => !M.live, 300, () => [0, 1]); p.set(20, 0, 46); P.vy = 0; __step(3); let n = 0; M.group.traverse(m => { if (!m.isMesh) return; for (let a = m; a; a = a.parent) if (!a.visible) return; n++; }); R.far = n; return R;
    });
    const J = JSON.stringify, T4 = J([true, true, true, true]);
    ok(J(r.road) === J([12, 12, 12, 12, 12, 12]), '屋上の通り道：はしご → 本の道への板 → えんぴつの橋 → 机', r.road); ok(r.rail.every(y => y === 12), '屋上の柵で止まる（北・南・東）', r.rail);
    ok(/はいってみよう/.test(r.hint) && J(r.idle) === J([[true, true, true, true], [true, true, true, true]]), '前に立つと案内が出る', [r.hint, r.idle]);
    ok(r.in && J(r.play[0]) === J([true, false, false, false]) && J(r.play[0]) === J(r.play[1]) && /リビング/.test(r.play[2]), '前から入ると始まって、上の階が消える', r.play); ok(r.caught[0] === 1 && Math.hypot(r.caught[1][0] - 16, r.caught[1][2] - 8.9) < .6, '見つかると始めへもどる', r.caught);
    ok(!r.out[0] && J(r.out[1]) === T4 && J(r.out[2]) === T4 && r.out[3] === 0, '前へ出ると終わって、元どおり（当たりの数の差）', r.out); ok(r.up[0] === 1 && Math.abs(r.up[1][1] - 4) < .1 && r.up[2] === 2, '1階を終えると2階へ', r.up);
    ok(!r.jump[0] && r.jump[1] === 1 && r.jump[2] === 0 && r.fell < .1 && /つづきは 2かい/.test(r.hint2), '2階の前から飛び下りると やめられる', [r.jump, r.fell, r.hint2]); ok(r.worn && r.again[0] === 1 && Math.abs(r.again[1][1] - 4) < .1 && J(r.again[2]) === J([true, true, false, false]) && J(r.again[2]) === J(r.again[3]), '入りなおすと2階から', r.again);
    ok(r.third[0] === 2 && Math.abs(r.third[1][1] - 8) < .1 && Math.abs(r.hole[1] - 8) < .1, '3階：穴に落ちたら3階の始めへ', [r.third, r.hole]); ok(!r.done[0] && r.done[1] && Math.abs(r.done[2][1] - 12) < .1 && J(r.done[3]) === T4 && J(r.done[4]) === T4 && /かんりょう/.test(r.done[5]) && !r.done[6], '屋上でおわり', r.done);
    ok(r.gift[0] === 100 && r.gift[1], '屋上の宝箱で全回復', r.gift); ok(!r.after[0] && r.after[1] < 6, 'おわったあとは、中を歩いても始まらない', r.after); ok(r.above[0] && r.above[1] === 0 && Math.abs(r.above[2][1]) < .1, '3階の前から入ると、手が1階の始めへ運ぶ', r.above); ok(r.sleep[0] > 0 && !r.sleep[1] && !r.tower, '遊んでいる間は、ほかの敵が眠る・塔の玉も止まる [数, 起きている数]', [r.sleep, r.tower]); ok(r.far <= 2, '遠いときは かんたんな形だけ（描く形の数）', r.far);
  }

  if (run('way')) {
    const r = await page.evaluate(() => {
      const G = PenGame, P = __start(-31, 16), M = __doll(), C = G.camera, D = __dbg, info = G.renderer.info, brain = __dollBrain(M), by = [0, 1, 2].map(() => ({ n: 0, near: 0, min: 9, at: null, jump: 0, max: 0, calls: 0, tri: 0 })); G.enemy.clear(); let yaw = Math.PI, skip = 30, last = P.pos.clone(), stuck = 0; const bad = [], old = P.pos.clone(), was = C.position.clone(); D.setCamYaw(yaw); D.camTick(60); __until(() => M.live, 200, () => [0, -1]); const t0 = G.clock; let n = 0;
      for (; n < 150 * 60 && !M.won; n++) {
        const b = brain('good'), k = M.cur; __step(1, b.x, b.z, !!b.jump); P.hp = 100; if (M.won) break; const dx = P.pos.x - old.x, dz = P.pos.z - old.z; if (Math.hypot(dx, dz) > .03 && !M.trip) yaw += ((Math.atan2(dx, dz) - yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * .03; if (M.trip) { yaw = C.rotation ? D.camYaw ?? yaw : yaw; skip = 20; } else D.setCamYaw(yaw); old.copy(P.pos); D.camTick(1);
        const s = by[k], d = Math.hypot(C.position.x - P.pos.x, C.position.z - P.pos.z), mv = C.position.distanceTo(was); was.copy(C.position); s.n++; if (!M.trip) { if (d < 2.4) s.near++; s.min = Math.min(s.min, +d.toFixed(2)); } if (skip-- < 0) { if (mv > .8) s.jump++; s.max = Math.max(s.max, mv); }
        if (n % 40 === 0) { info.autoReset = false; info.reset(); G.renderer.render(G.scene, C); info.autoReset = true; if (info.render.calls > s.calls) s.at = [M.phase, __uv(M), +yaw.toFixed(1), P.hp]; s.calls = Math.max(s.calls, info.render.calls); s.tri = Math.max(s.tri, info.render.triangles); }
        if (n % 120 === 0) { if (last.distanceTo(P.pos) < .3 && Math.hypot(b.x, b.z) > .5) { if (++stuck > 3) { bad.push(__uv(M)); break; } } else stuck = 0; last.copy(P.pos); }
      }
      return { won: M.won, sec: +(G.clock - t0).toFixed(1), seen: M.stats.seen, bad, by };
    });
    ok(r.won && !r.bad.length, 'ロボットが床から屋上まで', { sec: r.sec, seen: r.seen, bad: r.bad }); r.by.forEach((s, i) => ok(s.near / s.n < .1 && !s.jump && s.calls <= 450 && s.tri <= 150000, `${i + 1}階のカメラ：近すぎ ${Math.round(s.near / s.n * 100)}%（いちばん近い ${s.min}m）・急な動き ${s.jump}回（最大 ${s.max.toFixed(2)}m）・描く回数 ${s.calls}・三角形 ${s.tri}`, s.at));
  }
  if (only === 'view') {
    const tag = args[args.indexOf('view') + 1] || 'after'; await page.setViewportSize({ width: 844, height: 390 });
    // [名前, 立つ所, 向き（0＝+z、PI/2＝+x）, 見上げ]
    const spots = [['desk', [-15, 12, 1], -Math.PI / 2], ['bridge', [-21, 12, 3.5], -Math.PI / 2], ['ground', [-24, 0, 24], Math.PI + .55], ['front', [-31, 0, 17], Math.PI + .1], ['tower', [-34.1, 0, 30], Math.PI + .05], ['roof', [-37, 12, 5], 0], ['high', [-28, 30, 60], Math.PI + .12]];
    for (const [name, at, yaw] of spots) {
      const r = await page.evaluate(([at, yaw]) => { const G = PenGame, P = __start(...[at[0], at[2], at[1]]), D = __dbg; for (const e of [...G.enemy.list]) e.remove(); P.yaw = yaw; for (let i = 0; i < 40; i++) __step(1); for (const e of [...G.enemy.list]) e.remove(); D.setCamYaw(yaw); D.camTick(90); __step(1); const I = G.renderer.info; I.autoReset = false; I.reset(); G.renderer.render(G.scene, G.camera); I.autoReset = true; return { c: I.render.calls, t: I.render.triangles, u: G.renderer.domElement.toDataURL('image/jpeg', .88) }; }, [at, yaw]);
      fs.writeFileSync(`${__dirname}/out/sdoll-${tag}-${name}.jpg`, Buffer.from(r.u.split(',')[1], 'base64')); console.log('  ', name, r.c, r.t);
    }
    // 遊んでいるところ：各階の始め・2階から部屋を見る・手で運ぶ・屋上の宝箱（after だけ）
    if (tag !== 'before') {
      const urls = await page.evaluate(() => {
        const G = PenGame, D = __dbg, out = {}, shot = k => { G.renderer.render(G.scene, G.camera); out[k] = G.renderer.domElement.toDataURL('image/jpeg', .88); }, snap = (k, yaw) => { D.setCamYaw(yaw ?? G.player.yaw); for (let i = 0; i < 70; i++) { __step(1); D.camTick(1); } shot(k); };
        __start(-31, 14); const M = __doll(); G.enemy.clear(); __enter(M); snap('play1'); __until(() => M.phase === 'look', 900); __put(M, 9.6, 2.6, .05); __until(() => M.trip, 90, () => [1, 0]); D.setCamYaw(G.player.yaw); for (let i = 0; i < 80; i++) { __step(1); D.camTick(1); } shot('hand');
        __until(() => !M.trip, 300); __give(M); snap('play2'); __put(M, 9, 9.6, 4.05); snap('look2', 0); __give(M); snap('play3'); __give(M); __step(5); snap('done'); __put(M, 9.5, 13.5, 0); snap('won', Math.PI); return out;
      });
      for (const [k, u] of Object.entries(urls)) fs.writeFileSync(`${__dirname}/out/sdoll-${tag}-${k}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
    }
  }
}).catch(e => { console.error(e); process.exitCode = 1; });
