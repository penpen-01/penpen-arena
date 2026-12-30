// 本物の部屋に置いたドールハウス（MAP.cubby・js/solo.js の buildDollhouse の room）。中の遊びそのものは doll.js（ためしの部屋）。
// argv：in（ドアだけから入る・始めのムービー・出る・つまみ出される・クリアする前の屋上・宝箱・クリア後に開く道と はしご・遠いとき。数字）・flick（同じ所に色ちがいの面が重なって ちらつく所。家ぜんぶと、まわりの壁・床。0件が合格）・way（ロボットが床から屋上まで。カメラの近すぎ・急な動き・描く回数も。難しさの証拠ではない）・
//       view <名前>（決まった場所から撮る。before・after を並べる。描く回数も出す）。何も書かないと in＋way＋flick
const room = require('./solo-room.js'), fs = require('fs');
const args = process.argv.slice(2), only = args.find(a => /^(way|in|flick|view)$/.test(a)), run = k => only ? only === k : /way|in|flick/.test(k);

room(async (page, ok) => {
  await page.evaluate(require('./solo-climb.js')); await page.evaluate(require('./doll-bot.js'));
  await page.evaluate(() => {
    window.__doll = () => PenGame.solo.root.getObjectByName('dollhouse').userData.doll;
    window.__uv = (M, p = PenGame.player.pos) => [+(p.x - M.map.X(0)).toFixed(2), +p.y.toFixed(2), +(p.z - M.map.Z(0)).toFixed(2)];
    window.__until = (f, n = 900, inp = () => [0, 0]) => { let i = 0; for (; i < n && !f(); i++) __step(1, ...inp()); return i; };
    window.__put = (M, u, v, y) => { const P = PenGame.player; P.pos.set(M.map.X(u), y, M.map.Z(v)); P.vy = 0; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); P.cv.set(0, 0, 0); };
    // 前の床から、ドアを歩いて入る。film：始めのムービーも見る（ふだんは飛ばす）
    window.__enter = (M, film) => { if (!film) M.shown = true; __put(M, 16, 14.5, 0); __step(2); __until(() => M.live, 200, () => [0, -1]); return M.live; };
    // 今の階の道具を全部ひろってわたす（場所は飛ばす。音楽の間だけ）
    window.__give = M => { const n = M.cur, S = M.storeys[n], d = S.F.doll, w = S.F.start, play = () => { __until(() => M.phase !== 'play', 400); __until(() => M.phase === 'play', 400); }; for (const q of S.goods) { __until(() => M.phase === 'play', 400); __put(M, q.u, q.v, n * 4 + q.h + .05); __until(() => q.st === 1, 60); } play(); __put(M, d[0] + Math.sign(w[0] - d[0]) * 1.5, d[1] + Math.sign(w[1] - d[1]) * 1.5, n * 4 + .05); __until(() => M.cur > n || M.won, 900); __until(() => !M.trip && PenGame.player.ground, 300); };
  });

  if (run('in')) {
    const r = await page.evaluate(() => {
      const G = PenGame, R = {}, seen = M => M.storeys.map(S => S.g.visible), on = M => M.storeys.map(S => !!S.on); let P = __start(-24, 0), M = __doll(), p = P.pos;
      // クリアする前：東の はしごの所を登ろうとしても、屋上へは行けない
G.enemy.clear(); for (let i = 0; i < 160; i++) __step(1, -1, 0, i % 40 === 0); R.road = [+p.y.toFixed(2), !!P.lad, M.live];
      // 柵：切れ目のほかでは落ちない
      R.rail = [[-36, 0, 0, -1], [-30, 6, 0, 1], [-30, -9, 1, 0]].map(([x, z, a, b]) => { p.set(x, 12, z); P.vy = 0; for (let i = 0; i < 200; i++) __step(1, a, b); return +p.y.toFixed(2); });
      // 前に立つと案内 → ドアの外からは入れない → ドアから入ると、上の階を手が持ち上げるムービー → 始まる
      P = __start(-31, 14); M = __doll(); p = P.pos; G.enemy.clear(); __step(3); R.hint = G.solo.top; const cols = G.col.list.length, ours = () => G.col.list.filter(c => Math.abs(c.x + 35.8) < 10 && Math.abs(c.z + 2) < 11.5).length, own0 = ours(); R.idle = [seen(M), on(M)];
      R.wall = [2.2, 9.5, 13.6, 18.4].map(u => { __put(M, u, 14, 0); __step(1, 0, -1, true); for (let i = 0; i < 150; i++) __step(1, 0, -1, i % 40 === 0); return [M.live, __uv(M)[2]]; });
      R.in = __enter(M, true); __step(20); R.film = [M.phase, G.cine.active, seen(M), M.storeys[1].g.position.y]; __until(() => M.trip && M.trip.kind === 'show', 300); R.up = [seen(M), on(M)]; __until(() => M.phase === 'play', 300); __step(3); R.play = [seen(M), on(M), G.solo.top, document.querySelector('#toast').textContent, G.cine.active]; R.where = __uv(M);
      __until(() => M.phase === 'look', 900); let s = M.stats.seen; __put(M, 9.6, 2.6, .05); __until(() => M.trip, 90, () => [1, 0]); __until(() => !M.trip && P.ground, 300); R.caught = [M.stats.seen - s, __uv(M), P.hp];
      // ドアから出ると終わって、元どおり。入りなおすと、ムービーなしで始まる
      __until(() => !M.live, 300, () => [0, 1]); __step(2); R.out = [M.live, seen(M), on(M), ours() - own0, __uv(M)]; __step(30); R.y1 = M.storeys.map(S => +(S.g.position.y - S.home.y).toFixed(2));
      M.shown = true; __enter(M); R.quick = [M.phase, G.cine.active]; __step(60); __give(M); R.second = [M.cur, __uv(M), M.mice.length, G.cine.active];
      // 2階の前はガラス（飛び下りられない）・ぜんまいが切れると つまみ出されて、次は1階から
      __put(M, 6, 10.2, 4.05); for (let i = 0; i < 90; i++) { M.wind = 40; __step(1, 0, 1, i % 40 === 0); if (M.trip) break; } R.glass = [M.live, __uv(M)]; __until(() => !M.trip && P.ground, 300); M.wind = .05; __until(() => M.phase === 'over', 30); __until(() => !M.live && P.ground, 600); __step(30); R.over = [M.live, __uv(M), seen(M), on(M), document.querySelector('#toast').textContent, G.carry.active, G.cine.active];
      // スキップ：始めのムービー・次の階へのムービー
      M.shown = false; __enter(M, true); __step(10); G.cine.end(); __step(3); R.skip = [M.phase, seen(M), __uv(M)];
      P.hp = 100; __give(M); __until(() => M.phase === 'play', 300); __give(M); R.third = [M.cur, __uv(M)]; __put(M, 9.3, 3.8, 8.3); s = M.stats.fall; __until(() => M.stats.fall > s, 200); __until(() => P.ground, 90); R.hole = [__uv(M), P.hp];
      __give(M); __step(2); R.done = [M.live, M.won, __uv(M), seen(M), on(M), G.solo.top, M.gift.chest.until]; P.hp = 10; const g = [9.5, 2.6]; __walk(M.map.X(g[0]), M.map.Z(g[1])); __until(() => M.gift.chest.until, 60, () => [0, -1]); R.gift = [P.hp, !!M.gift.chest.until];
      // クリアから少しすると道が開くムービー → 本の道への板をわたれる → 床へ下りても、はしごで屋上へもどれる。中を歩いても始まらない
      const west = () => G.solo.root.getObjectByName('doll-board').rotation.x, wasShut = west(); __until(() => G.cine.active, 200); const t0 = G.clock; R.film2 = G.cine.active; for (let i = 0; i < 400 && (G.cine.active || G.clock - t0 < 3.3); i++) { __step(1); __dbg.cineTick(1 / 60); } R.open = [wasShut > 1, west(), G.solo.top, +(G.clock - t0).toFixed(1)]; __walk(-42, 6); __walk(-42, 10.2); R.board = +p.y.toFixed(2); __walk(-42, 6); __walk(-29, 0); __walk(-25, 0); R.down = +p.y.toFixed(2); __until(() => /もどれる/.test(G.solo.top), 600); R.tip = G.solo.top; __walk(-29, 0); R.back = +p.y.toFixed(2);
      __put(M, 16, 13.5, 0); __step(2); __until(() => __uv(M)[2] < 6, 200, () => [0, -1]); __step(120); R.after = [M.live, __uv(M)[2]];
      P = __start(-31, 14); M = __doll(); p = P.pos; __enter(M); __step(30);
      // ほかの敵は眠る・遠いとき
      const foe = G.enemy.list.filter(e => e.alive && !false && e.pos.x > -31 && e.pos.z < 70); R.tower = __tower().run.live; R.sleep = [foe.length, foe.filter(e => !e.data.asleep).length];
      __until(() => !M.live, 300, () => [0, 1]); p.set(20, 0, 46); P.vy = 0; for (let i = 0; i < 8; i++) __step(5); let n = 0; M.group.traverse(m => { if (!m.isMesh) return; for (let a = m; a; a = a.parent) if (!a.visible) return; n++; }); R.far = n; return R;
    });
    const J = JSON.stringify, T4 = J([true, true, true, true]);
    ok(J(r.road) === J([0, false, false]), 'クリアする前は、床から屋上へ登れない [高さ, はしご, 始まった]', r.road); ok(r.rail.every(y => y === 12), '屋上の柵で止まる（北・南・東）', r.rail);
    ok(/ドアから/.test(r.hint) && J(r.idle) === J([[true, true, true, true], [true, true, true, true]]), '前に立つと案内が出る', [r.hint, r.idle]); ok(r.wall.every(q => !q[0] && q[1] > 11), 'ドアのほかからは入れない [始まった, v]', r.wall);
    ok(r.in && r.film[0] === 'open' && r.film[1] && J(r.film[2]) === T4 && J(r.up[0]) === J([true, false, false, false]), '初めて入ると、手が上の階を持ち上げるムービー', [r.film, r.up]); ok(J(r.play[0]) === J([true, false, false, false]) && J(r.play[0]) === J(r.play[1]) && /リビング/.test(r.play[2]) && !r.play[4] && Math.hypot(r.where[0] - 16, r.where[2] - 8.9) < .5, 'ムービーのあと、始めの場所から', [r.play, r.where]); ok(r.caught[0] === 1 && Math.hypot(r.caught[1][0] - 16, r.caught[1][2] - 8.9) < .6 && r.caught[2] === 85, '見つかると 15 ダメージで始めへもどる', r.caught);
    ok(!r.out[0] && J(r.out[1]) === T4 && J(r.out[2]) === T4 && r.out[3] === 0 && r.y1.every(y => !y), 'ドアから出ると終わって、元どおり（当たりの数の差）', [r.out, r.y1]); ok(r.quick.join() === 'play,false', '2回目からはムービーなし', r.quick); ok(r.second[0] === 1 && Math.abs(r.second[1][1] - 4) < .1 && r.second[2] === 2 && !r.second[3], '1階を終えると2階へ', r.second);
    ok(r.glass[0] && r.glass[1][1] > 3.9, '2階の前はガラスで落ちない', r.glass); ok(!r.over[0] && r.over[1][2] > 12 && r.over[1][1] < .1 && J(r.over[2]) === T4 && J(r.over[3]) === T4 && /1かいから/.test(r.over[4]) && !r.over[5] && !r.over[6], '時間切れで ドアの外へ つまみ出される', r.over); ok(r.skip[0] === 'play' && J(r.skip[1]) === J([true, false, false, false]), 'ムービーをスキップしても始まる', r.skip);
    ok(r.third[0] === 2 && Math.abs(r.third[1][1] - 8) < .1 && Math.abs(r.hole[0][1] - 8) < .1 && r.hole[1] === 85, '3階：穴に落ちたら 15 ダメージで3階の始めへ', [r.third, r.hole]); ok(!r.done[0] && r.done[1] && Math.abs(r.done[2][1] - 12) < .1 && J(r.done[3]) === T4 && J(r.done[4]) === T4 && /かんりょう/.test(r.done[5]) && !r.done[6], '屋上でおわり', r.done);
    ok(r.gift[0] === 10 && r.gift[1], '屋上の金の宝箱が開く（回復はしない）', r.gift); ok(r.film2 && r.open[0] && r.open[1] === 0 && r.open[3] < 5 && /ひらいた/.test(r.open[2]) && r.board === 12, 'クリアすると、ムービーで道が開いて本の道へわたれる', [r.film2, r.open, r.board]); ok(r.down === 0 && r.back === 12 && /はしごで/.test(r.tip), '床へ下りても、はしごで屋上へもどれる', [r.down, r.back, r.tip]); ok(!r.after[0] && r.after[1] < 6, 'おわったあとは、中を歩いても始まらない', r.after); ok(r.sleep[0] > 0 && !r.sleep[1] && !r.tower, '遊んでいる間は、ほかの敵が眠る・塔の玉も止まる [数, 起きている数]', [r.sleep, r.tower]); ok(r.far <= 2, '遠いときは かんたんな形だけ（描く形の数）', r.far);
  }

  if (run('way')) {
    const r = await page.evaluate(() => {
      const G = PenGame, P = __start(-31, 16), M = __doll(), C = G.camera, D = __dbg, info = G.renderer.info, brain = __dollBrain(M), by = [0, 1, 2].map(() => ({ n: 0, near: 0, min: 9, at: null, jump: 0, max: 0, calls: 0, tri: 0 })); G.enemy.clear(); let yaw = Math.PI, skip = 30, last = P.pos.clone(), stuck = 0; const bad = [], old = P.pos.clone(), was = C.position.clone(); D.setCamYaw(yaw); D.camTick(60); __enter(M); const t0 = G.clock; let n = 0;
      for (; n < 150 * 60 && !M.won && M.live; n++) {
        const b = brain('good'), k = M.cur; __step(1, b.x, b.z, !!b.jump); P.hp = 100; if (M.won) break; const dx = P.pos.x - old.x, dz = P.pos.z - old.z; if (Math.hypot(dx, dz) > .03 && !M.trip) yaw += ((Math.atan2(dx, dz) - yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * .03; if (M.trip) { yaw = C.rotation ? D.camYaw ?? yaw : yaw; skip = 20; } else D.setCamYaw(yaw); old.copy(P.pos); D.camTick(1);
        const s = by[k], d = Math.hypot(C.position.x - P.pos.x, C.position.z - P.pos.z), mv = C.position.distanceTo(was); was.copy(C.position); s.n++; if (!M.trip) { if (d < 2.4) s.near++; s.min = Math.min(s.min, +d.toFixed(2)); } if (skip-- < 0) { if (mv > .8) s.jump++; s.max = Math.max(s.max, mv); }
        if (n % 40 === 0) { info.autoReset = false; info.reset(); G.renderer.render(G.scene, C); info.autoReset = true; if (info.render.calls > s.calls) s.at = [M.phase, __uv(M), +yaw.toFixed(1), P.hp]; if (info.render.triangles > s.tri) s.atT = [M.phase, M.trip && M.trip.kind, M.cur, __uv(M), +yaw.toFixed(1), info.render.triangles, +(G.clock - t0).toFixed(1)]; s.calls = Math.max(s.calls, info.render.calls); s.tri = Math.max(s.tri, info.render.triangles); }
        if (n % 120 === 0) { if (last.distanceTo(P.pos) < .3 && Math.hypot(b.x, b.z) > .5) { if (++stuck > 3) { bad.push(__uv(M)); break; } } else stuck = 0; last.copy(P.pos); }
      }
      return { won: M.won, sec: +(G.clock - t0).toFixed(1), seen: M.stats.seen, rest: M.stats.rest, bad, by };
    });
    ok(r.won && !r.bad.length, 'ロボットが床から屋上まで', { sec: r.sec, seen: r.seen, rest: r.rest, bad: r.bad }); r.by.forEach((s, i) => ok(s.near / s.n < .1 && !s.jump && s.calls <= 400 && s.tri <= 150000, `${i + 1}階のカメラ：近すぎ ${Math.round(s.near / s.n * 100)}%（いちばん近い ${s.min}m）・急な動き ${s.jump}回（最大 ${s.max.toFixed(2)}m）・描く回数 ${s.calls}・三角形 ${s.tri}`, [s.at, s.atT]));
  }
  // 同じ平らな面に、色のちがう面が重なっている所（見る角度で ちらつく）。家ぜんぶ（遊んでいない時の形・遊んでいる時の形）と、家のまわりの部屋の壁・床
  if (run('flick')) {
    const r = await page.evaluate(() => {
      const G = PenGame, T = THREE, P = __start(-31, 14), M = __doll(), box = new T.Box3(new T.Vector3(M.map.X(-.65), -.2, M.map.Z(-12)), new T.Vector3(M.map.X(20), 13.3, M.map.Z(14))); G.enemy.clear(); __step(3); G.scene.updateMatrixWorld(true);
      const clip = (S, A, B) => { const o = [], s = P => (B[0] - A[0]) * (P[1] - A[1]) - (B[1] - A[1]) * (P[0] - A[0]); S.forEach((p, i) => { const q = S[(i + 1) % S.length], a = s(p), c = s(q); if (a >= 0) o.push(p); if (a * c < 0) { const t = a / (a - c); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); return o; }, area = S => S.reduce((a, p, i) => { const q = S[(i + 1) % S.length]; return a + (p[0] * q[1] - p[1] * q[0]) / 2; }, 0);
      const scan = () => {
        const planes = new Map(), list = []; G.scene.updateMatrixWorld(true);
        G.scene.traverseVisible(m => { if (!m.isMesh || m.userData.ol || !m.geometry.attributes.position || (m.material.transparent && m.material.depthWrite === false) || m.name === 'glass') return; if (m.isSkinnedMesh || (m.parent && G.player.g && false)) return; let own = false; for (let a = m; a; a = a.parent) if (a === G.player.p.root) own = true; if (own) return;
          const g = m.geometry, I = g.index ? g.index.array : null, A = g.attributes.position, C = g.attributes.tcol, n = I ? I.length : A.count, N = m.isInstancedMesh ? m.count : 1, X = new T.Matrix4(), Q = new T.Matrix4(), col = new T.Color(), v = [new T.Vector3(), new T.Vector3(), new T.Vector3()]; if (!g.boundingSphere) g.computeBoundingSphere();
          for (let k = 0; k < N; k++) { if (m.isInstancedMesh) { m.getMatrixAt(k, Q); X.multiplyMatrices(m.matrixWorld, Q); } else X.copy(m.matrixWorld); const s = g.boundingSphere.clone().applyMatrix4(X); if (!box.intersectsSphere(s)) continue; if (m.isInstancedMesh && m.instanceColor) m.getColorAt(k, col); else col.copy(m.material.color || col.set(0xffffff));
            for (let i = 0; i < n; i += 3) { for (let e = 0; e < 3; e++) v[e].fromBufferAttribute(A, I ? I[i + e] : i + e).applyMatrix4(X); const nn = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])); if (nn.length() < 4e-3) continue; nn.normalize(); if (!box.containsPoint(v[0]) && !box.containsPoint(v[1]) && !box.containsPoint(v[2]) && !new T.Box3().setFromPoints(v).intersectsBox(box)) continue; const d = nn.dot(v[0]);
              const c0 = C ? [C.getX(I ? I[i] : i), C.getY(I ? I[i] : i), C.getZ(I ? I[i] : i)] : [col.r, col.g, col.b], t = { v: v.map(q => q.clone()), n: nn, d, c: c0, mesh: m.name || (m.parent && m.parent.name) || '' }; list.push(t); const base = [nn.x, nn.y, nn.z].map(q => Math.round(q * 50)).join(); for (const o of [0, 1]) { const key = base + ':' + (Math.floor(d / .012) + o); if (!planes.has(key)) planes.set(key, []); planes.get(key).push(t); } } } });
        const out = {}; let sum = 0, done = new Set(); const id = new Map(list.map((t, i) => [t, i]));
        for (const L of planes.values()) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i], B = L[j]; if (Math.hypot(...A.c.map((x, k) => x - B.c[k])) < .03 || Math.abs(A.d - B.d) > .009) continue; const u = Math.abs(A.n.x) < .9 ? new T.Vector3(1, 0, 0).cross(A.n).normalize() : new T.Vector3(0, 1, 0).cross(A.n).normalize(), w = A.n.clone().cross(u), flat = t => { const q = t.v.map(p => [p.dot(u), p.dot(w)]); return area(q) < 0 ? q.reverse() : q; }, a = flat(A), b = flat(B);
          if (Math.max(...a.map(q => q[0])) <= Math.min(...b.map(q => q[0])) || Math.max(...b.map(q => q[0])) <= Math.min(...a.map(q => q[0])) || Math.max(...a.map(q => q[1])) <= Math.min(...b.map(q => q[1])) || Math.max(...b.map(q => q[1])) <= Math.min(...a.map(q => q[1]))) continue; let S = a; for (let k = 0; k < 3 && S.length; k++) S = clip(S, b[k], b[(k + 1) % 3]); const o = S.length > 2 ? area(S) : 0; if (o < .004) continue;
          const key = Math.min(id.get(A), id.get(B)) + ',' + Math.max(id.get(A), id.get(B)); if (done.has(key)) continue; done.add(key); const m = u.clone().multiplyScalar(S.reduce((s, p) => s + p[0], 0) / S.length).addScaledVector(w, S.reduce((s, p) => s + p[1], 0) / S.length).addScaledVector(A.n, A.d); if (!box.containsPoint(m) || Math.abs(B.n.dot(m) - B.d) > .0025) continue;
          // 上に別の面がかぶさっているか、ほかの箱の中（同じ向きの面が外がわにある）なら見えない
          const ray = new T.Ray(m.clone().addScaledVector(A.n, .004), A.n), hit = new T.Vector3(); if (list.some(t => t !== A && t !== B && Math.abs(t.n.dot(A.n)) > .3 && ray.intersectTriangle(...t.v, false, hit) && hit.distanceTo(m) < (t.n.dot(A.n) > 0 ? .45 : .06))) continue;
          sum += o; const at = [m.x - M.map.X(0), m.y, m.z - M.map.Z(0)].map(q => q.toFixed(2)).join(' ') + ' 向き ' + [A.n.x, A.n.y, A.n.z].map(q => q.toFixed(1)).join(',') + ' ' + A.mesh + '×' + B.mesh; out[at] = (out[at] || 0) + o; }
        return { n: list.length, sum: +sum.toFixed(2), worst: Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 12).map(e => e[0] + ' = ' + e[1].toFixed(2)) };
      };
      const R = { idle: scan() }; __enter(M); __step(60); R.floor1 = scan(); __give(M); R.floor2 = scan(); __until(() => M.phase === 'play', 300); __give(M); R.floor3 = scan(); return R;
    });
    for (const [k, q] of Object.entries(r)) { ok(q.sum < .02 && q.n > 1000, `ちらつく所がない（${{ idle: '遊んでいない時', floor1: '1階', floor2: '2階', floor3: '3階' }[k]}。三角形 ${q.n}）重なり ${q.sum}m²`); for (const w of q.worst) console.log('     ', w); }
  }
  if (only === 'view') {
    const tag = args[args.indexOf('view') + 1] || 'after'; await page.setViewportSize({ width: 844, height: 390 });
    // [名前, 立つ所, 向き（0＝+z、PI/2＝+x）, 見上げ]
    const spots = [['desk', [-15, 12, 1], -Math.PI / 2], ['west', [-20, 12, 3.5], -Math.PI / 2], ['ground', [-24, 0, 24], Math.PI + .55], ['front', [-31, 0, 17], Math.PI + .1], ['tower', [-34.1, 0, 30], Math.PI + .05], ['roof', [-37, 12, 5], 0], ['high', [-28, 30, 60], Math.PI + .12]];
    for (const [name, at, yaw] of spots) {
      const r = await page.evaluate(([at, yaw]) => { const G = PenGame, P = __start(...[at[0], at[2], at[1]]), D = __dbg; for (const e of [...G.enemy.list]) e.remove(); P.yaw = yaw; for (let i = 0; i < 40; i++) __step(1); for (const e of [...G.enemy.list]) e.remove(); D.setCamYaw(yaw); D.camTick(90); __step(1); const I = G.renderer.info; I.autoReset = false; I.reset(); G.renderer.render(G.scene, G.camera); I.autoReset = true; return { c: I.render.calls, t: I.render.triangles, u: G.renderer.domElement.toDataURL('image/jpeg', .88) }; }, [at, yaw]);
      fs.writeFileSync(`${__dirname}/out/sdoll-${tag}-${name}.jpg`, Buffer.from(r.u.split(',')[1], 'base64')); console.log('  ', name, r.c, r.t);
    }
    // 遊んでいるところ：各階の始め・2階から部屋を見る・手で運ぶ・屋上の宝箱（after だけ）
    if (tag !== 'before') {
      const urls = await page.evaluate(() => {
        const G = PenGame, D = __dbg, out = {}, shot = k => { G.renderer.render(G.scene, G.camera); out[k] = G.renderer.domElement.toDataURL('image/jpeg', .88); }, snap = (k, yaw) => { D.setCamYaw(yaw ?? G.player.yaw); for (let i = 0; i < 70; i++) { __step(1); D.camTick(1); } shot(k); };
        const P0 = __start(-31, 14), M = __doll(); G.enemy.clear(); M.shown = false; __enter(M, true); const film = (k, t) => { const t0 = G.clock; for (let i = 0; i < 400 && G.clock - t0 < t; i++) { __step(1); D.cineTick(1 / 60); D.camTick(1); } shot(k); }; film('open1', 1); film('open2', 1.6); film('open3', 1.2); __until(() => M.phase === 'play', 300); snap('play1'); __until(() => M.phase === 'look', 900); __put(M, 9.6, 2.6, .05); __until(() => M.trip, 90, () => [1, 0]); D.setCamYaw(G.player.yaw); for (let i = 0; i < 80; i++) { __step(1); D.camTick(1); } shot('hand');
        __until(() => !M.trip, 300); P0.hp = 100; const go = () => { const S = M.storeys[M.cur]; for (const q of S.goods) { __until(() => M.phase === 'play', 900); __put(M, q.u, q.v, M.cur * 4 + q.h + .05); __until(() => q.st === 1, 60); } __until(() => M.phase === 'play', 900); __put(M, S.F.doll[0] + Math.sign(S.F.start[0] - S.F.doll[0]) * 1.5, S.F.doll[1] + Math.sign(S.F.start[1] - S.F.doll[1]) * 1.5, M.cur * 4 + .05); __until(() => M.trip, 900); }; go(); film('up1', 1.75); film('up2', .8); __until(() => M.phase === 'play', 300); snap('play2'); __put(M, 9, 9.6, 4.05); snap('look2', 0); __give(M); snap('play3'); __give(M); __step(5); snap('done'); __until(() => G.cine.active, 200); film('way1', .8); { const c = G.camera, keep = [c.position.clone(), c.quaternion.clone()]; c.position.set(-15, 14, 9); c.lookAt(-26, 7, 0); c.updateMatrixWorld(); shot('ladder'); c.position.copy(keep[0]); c.quaternion.copy(keep[1]); } film('way2', .75); film('way3', .8); film('way4', 1.1); G.cine.end(); D.camTick(60); snap('way5', 0); __put(M, 25, 6, 0); snap('way6', -Math.PI / 2 - .5); __put(M, 9.5, 13.5, 0); snap('won', Math.PI); return out;
      });
      for (const [k, u] of Object.entries(urls)) fs.writeFileSync(`${__dirname}/out/sdoll-${tag}-${k}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
    }
  }
}).catch(e => { console.error(e); process.exitCode = 1; });
