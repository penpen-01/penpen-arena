// 乗って動く床（PenGame.col.mover）と道にそった滑り台（PenGame.col.slider・spiral・path）。v6。2026-12-19
// ためしのコースを PenGame で作り、時計を止めて1コマずつ（1人用の update も呼んで）動かし、数字で確かめる：
// リフトで上下（乗ったまま運ばれる）・列車のように回りながら動く（床の中の同じ所にいる・向きも回る）・跳んでも置いていかれない・
// 横からぶつかると押される・敵も運ぶ・らせんスライダーを最後まで滑る（外へ飛び出さない・つなぎ目で止まらない・左右に曲げても）・ためしの部屋に置いてある
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g|動く床を作れません/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300);
  ok(await ev(() => PenGame.v >= 6 && ['mover', 'path', 'spiral', 'slider'].every(k => typeof PenGame.col[k] === 'function')), '窓口 v6（col.mover・path・spiral・slider）');
  ok(await ev(() => PenGame.col.mover({ parts: [{ w: 1, d: 1, h: 1 }] }) === null), '1人用の回の外では動く床を作れない');

  // ためしのコース：リフト（0,_,5）・車（10,_,0）・らせんスライダー（x 30 のあたり。ためしの部屋と同じ形）
  await ev(() => {
    window.__S = {};
    PenGame.solo.start({
      sky: 0xcfe6ff, map: 40, spawn: { x: 0, z: -4, yaw: 0 },
      build(G) {
        const C = G.col, S = window.__S;
        S.lift = C.mover({ x: 0, y: 0, z: 5, parts: [{ w: 2.4, d: 2.4, h: .3 }] });
        S.car = C.mover({ x: 10, y: 0, z: 0, yaw: Math.PI / 2, parts: [{ w: 1.3, d: 2, h: .9, ledge: true }] });
        const X = 30, T = { x: X, z: 8, h: 6 }, SPc = { x: X + 3.2, z: 14.6 };
        C.box({ x: T.x, z: T.z, w: 4, d: 4, h: T.h });
        const sp = C.spiral({ x: SPc.x, z: SPc.z, r: 3.2, y1: T.h - .5, y0: .35, turns: 2, a0: -Math.PI / 2 });
        S.pts = [[T.x, T.h, T.z + 1.4], [T.x, T.h - .25, SPc.z - 2.2]].concat(sp, [[T.x, .12, SPc.z + 2.4], [T.x, 0, SPc.z + 5.6]]);
        S.sl = C.slider({ pts: S.pts, w: 2.2, wall: .8 }); S.sl.mesh();
        S.path = C.path([[0, 0, 0], [4, 0, 0], [4, 0, 4], [0, 0, 4]], { loop: true });
      },
      update() { if (window.__u) window.__u(); },
    });
  });
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await ev(() => __dbg.freeze(true));
  // 道：輪の長さと、ぐるっと回ると同じ所
  let r = await ev(() => { const P = __S.path, a = P.at(1), c = P.at(1 + P.len); return { len: +P.len.toFixed(2), same: Math.hypot(a.x - c.x, a.z - c.z) < 1e-6 }; });
  ok(r.len > 13 && r.len < 17 && r.same, '道（path）：輪の長さ ' + r.len + '・ぐるっと回ると同じ所');

  // 1 リフト：乗ったまま上がる（3m/秒で 6m）・下がる（5m/秒。速く下がっても浮かない）
  r = await ev(() => {
    const P = PenGame.player, L = __S.lift; P.pos.set(0, .3, 5); P.vy = 0; __u = null; __dbg.step(10, {}, true);
    let gap = 0, air = 0, y = 0; __u = () => { y = Math.min(6, y + 3 / 60); L.set(0, y, 5, 0); };
    for (let i = 0; i < 150; i++) { __dbg.step(1, {}, true); gap = Math.max(gap, Math.abs(P.pos.y - (L.y + .3))); if (!P.ground) air++; }
    const top = +P.pos.y.toFixed(2);
    __u = () => { y = Math.max(0, y - 5 / 60); L.set(0, y, 5, 0); };
    let gap2 = 0, air2 = 0;
    for (let i = 0; i < 90; i++) { __dbg.step(1, {}, true); gap2 = Math.max(gap2, Math.abs(P.pos.y - (L.y + .3))); if (!P.ground) air2++; }
    __u = null; return { top, gap: +gap.toFixed(3), air, gap2: +gap2.toFixed(3), air2, end: +P.pos.y.toFixed(2), riders: L.riders.length };
  });
  console.log(JSON.stringify(r));
  ok(r.top > 6.2 && r.gap < .05 && r.air === 0, 'リフトが上がると、乗ったまま運ばれる（上で ' + r.top + 'm・ずれ ' + r.gap + '）');
  ok(r.gap2 < .05 && r.air2 === 0 && Math.abs(r.end - .3) < .05, 'リフトが速く下がっても浮かない（ずれ ' + r.gap2 + '）');

  // 2 列車のように回りながら動く（半径 6 の円を 0.4 rad/秒）：床の中の同じ所にいて、向きも同じだけ回る
  r = await ev(() => {
    const P = PenGame.player, C = __S.car; C.set(10, 0, 0, Math.PI / 2); P.pos.set(10.3, .9, .2); P.vy = 0; P.yaw = 0; __u = null; __dbg.step(10, {}, true);
    const loc = () => { const dx = P.pos.x - C.x, dz = P.pos.z - C.z, c = Math.cos(C.yaw), s = Math.sin(C.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
    const l0 = loc(), y0 = P.yaw - C.yaw; let a = Math.PI, drift = 0, ydr = 0, air = 0;
    __u = () => { a += .4 / 60; C.set(10 + Math.sin(a) * 6, 0, 6 + Math.cos(a) * 6, a + Math.PI / 2); };
    for (let i = 0; i < 180; i++) { __dbg.step(1, {}, true); const l = loc(); drift = Math.max(drift, Math.hypot(l[0] - l0[0], l[1] - l0[1])); ydr = Math.max(ydr, Math.abs(P.yaw - C.yaw - y0)); if (!P.ground) air++; }
    return { drift: +drift.toFixed(3), ydr: +ydr.toFixed(3), air, turned: +(C.yaw - Math.PI * 1.5).toFixed(2), on: __S.car.has(P) };
  });
  console.log(JSON.stringify(r));
  ok(r.drift < .03 && r.ydr < .01 && r.air === 0 && r.on && r.turned > 1, '回りながら動く床：床の中の同じ所（ずれ ' + r.drift + '）・向きも同じだけ回る');

  // 3 動いている床の上で真上に跳ぶ → 床の速さを引きついで、また床に下りる（置いていかれない）
  r = await ev(() => {
    const P = PenGame.player, C = __S.car; let air = 0, land = false;
    __dbg.step(1, { jump: true }, true);
    for (let i = 0; i < 90; i++) { __dbg.step(1, {}, true); if (!P.ground) air++; else if (air > 5) { land = true; break; } }
    const on = C.has(P); __dbg.step(20, {}, true);
    return { air, land, on, y: +P.pos.y.toFixed(2) };
  });
  console.log(JSON.stringify(r));
  ok(r.air > 20 && r.land && r.on && Math.abs(r.y - .9) < .05, '動いている床の上で跳ぶと、床の速さを引きついで床に下りる');
  // 4 床から飛び降りて動かない床に下りると、引きついだ速さは消える
  r = await ev(() => {
    const P = PenGame.player, C = __S.car;
    const out = { x: P.pos.x - C.x, z: P.pos.z - C.z }, n = Math.hypot(out.x, out.z) || 1;
    const cv0 = +P.cv.length().toFixed(2);
    __dbg.step(1, { jump: true, move: { x: out.x / n, z: out.z / n } }, true);
    let landed = 0; for (let i = 0; i < 120; i++) { __dbg.step(1, { move: { x: out.x / n, z: out.z / n } }, true); if (P.ground && P.pos.y < .05) { landed = i; break; } }
    __dbg.step(3, {}, true);
    return { cv0, landed, cv: +P.cv.length().toFixed(3), y: +P.pos.y.toFixed(2) };
  });
  console.log(JSON.stringify(r));
  ok(r.cv0 > 2 && r.landed > 0 && r.cv === 0, '飛び降りて床に下りると、引きついだ速さは消える（乗っている間 ' + r.cv0 + 'm/秒）');

  // 5 横からぶつかる：止まっている自分に車が 3m/秒でぶつかると、押されて中に入らない（ダメージなし）
  r = await ev(() => {
    __u = null; const P = PenGame.player, C = __S.car, hp = P.hp; C.set(10, 0, 0, Math.PI / 2, true); P.pos.set(12.2, 0, 0); P.vy = 0; __dbg.step(5, {}, true);
    let x = 10, inside = 0;
    __u = () => { x += 3 / 60; C.set(x, 0, 0, Math.PI / 2); };
    for (let i = 0; i < 90; i++) { __dbg.step(1, {}, true); if (P.pos.x - C.x < 1 + .5 - .06 && Math.abs(P.pos.z) < .65 + .5 - .06) inside++; }
    __u = null; return { px: +P.pos.x.toFixed(2), cx: +C.x.toFixed(2), inside, hp: P.hp === hp, ride: C.has(P) };
  });
  console.log(JSON.stringify(r));
  ok(r.inside === 0 && r.px > 15 && r.hp && !r.ride, '横からぶつかると押される（中に入らない・ダメージなし） ' + JSON.stringify(r));

  // 5' 動いている車の横から押しつけてよじ登る → 登り終わると車の上（登る間も車といっしょに動く）
  r = await ev(() => {
    const P = PenGame.player, C = __S.car; let x = 10, clb = 0; C.set(x, 0, 0, Math.PI / 2, true); P.pos.set(10, 0, -1.4); P.vy = 0; P.yaw = 0; __dbg.step(5, {}, true);
    __u = () => { x += 2 / 60; C.set(x, 0, 0, Math.PI / 2); };
    for (let i = 0; i < 120; i++) { __dbg.step(1, { move: clb && !P.clb ? { x: 0, z: 0 } : { x: 0, z: 1 } }, true); if (P.clb) clb++; if (clb && !P.clb && i > 60) break; }
    const out = { clb, on: C.has(P), y: +P.pos.y.toFixed(2), dx: +(P.pos.x - C.x).toFixed(2) };
    __u = null; return out;
  });
  console.log(JSON.stringify(r));
  ok(r.clb > 10 && r.on && Math.abs(r.y - .9) < .05, '動いている車によじ登ると、登り終わって車の上にいる ' + JSON.stringify(r));
  // 6 敵も運ぶ（リフトに乗った敵）
  r = await ev(() => {
    const P = PenGame.player, L = __S.lift; P.pos.set(-6, 0, -4); __u = null; L.set(0, 0, 5, 0, true);
    const e = PenGame.enemy.add({ name: 'のる敵', x: .4, z: 5.3, r: .5, h: 1.2, hp: 50 }); __dbg.step(5, {}, true);
    let y = 0, gap = 0; __u = () => { y = Math.min(4, y + 3 / 60); L.set(0, y, 5, .3 * y); };
    for (let i = 0; i < 100; i++) { __dbg.step(1, {}, true); gap = Math.max(gap, Math.abs(e.pos.y - (L.y + .3))); }
    const out = { gap: +gap.toFixed(3), y: +e.pos.y.toFixed(2), r: Math.hypot(e.pos.x - L.x, e.pos.z - L.z) };
    __u = null; e.remove(); L.set(0, 0, 5, 0, true); return out;
  });
  console.log(JSON.stringify(r));
  ok(r.gap < .05 && r.y > 4 && Math.abs(r.r - .5) < .05, '敵も乗ったまま運ばれる（ずれ ' + r.gap + '）');

  // 7 らせんスライダー：上から最後まで滑る。外へ飛び出さない・つなぎ目で止まらない。スティックを左右に倒したままでも
  const slide = mv => ev(mv => {
    const P = PenGame.player, S = __S.sl, D = [];
    for (let d = 0; d <= S.len; d += .05) D.push(S.at(d));
    P.pos.set(__S.pts[0][0], 0, 10.8); P.pos.y = PenGame.col.groundAt(P.pos.x, P.pos.z); P.vy = 0; P.sldV = 0; P.sldT = 0; P.yaw = 0;
    let n = 0, slid = 0, air = 0, lat = 0, high = 0, minV = 99, far = 0, i = 0;
    for (; i < 60 * 20; i++) {
      __dbg.step(1, { move: mv }, true);
      if (P.slOn) slid++; if (!P.ground) air++;
      // いちばん近い道の点：よこのずれ・道より上（跳ね上がり）
      let best = 1e9, bk = 0; for (let k = Math.max(0, far - 80); k < Math.min(D.length, far + 160); k++) { const q = D[k], dd = (q.x - P.pos.x) ** 2 + (q.z - P.pos.z) ** 2 + 4 * (q.y - P.pos.y) ** 2; if (dd < best) { best = dd; bk = k; } }
      far = Math.max(far, bk); const q = D[bk];
      if (bk > 0 && bk < D.length - 1) { lat = Math.max(lat, Math.hypot(q.x - P.pos.x, q.z - P.pos.z)); high = Math.max(high, P.pos.y - q.y); }
      if (i > 30 && bk < D.length - 20) minV = Math.min(minV, P.sldV);
      if (far >= D.length - 2 && P.pos.y < .2) break;
    }
    return { t: +(i / 60).toFixed(2), slid, air, lat: +lat.toFixed(2), high: +high.toFixed(2), minV: +minV.toFixed(1), end: far >= D.length - 2, y: +P.pos.y.toFixed(2), len: +S.len.toFixed(1) };
  }, mv);
  for (const [mv, name] of [[{ x: 0, z: 0 }, 'スティックなし'], [{ x: 1, z: 0 }, 'スティック +x'], [{ x: -1, z: 0 }, 'スティック -x'], [{ x: 0, z: -1 }, 'スティック うしろ']]) {
    r = await slide(mv); console.log(name, JSON.stringify(r));
    ok(r.end && r.lat < .7 && r.high < .25 && r.air < 12 && r.minV > 2.5, `らせんスライダー（${name}）：最後まで ${r.t}秒・道の中（よこ ${r.lat}m）・浮かない（${r.high}m・空中 ${r.air}コマ）・止まらない（いちばん遅くて ${r.minV}）`);
  }
  // 当たりを色で見る（動く床は水色。床といっしょに動く）
  await ev(() => { __u = null; PenGame.col.view(true); __S.lift.set(0, 2, 5, .4); const P = PenGame.player; P.pos.set(26, 0, 2); P.yaw = .6; __dbg.setCam(c => { c.position.set(18, 12, -4); c.lookAt(26, 2, 10); }); });
  await ev(() => new Promise(r => { __dbg.freeze(false); requestAnimationFrame(() => requestAnimationFrame(() => { __dbg.freeze(true); r(); })); }));
  await p.screenshot({ path: `${SP}/tmover-view.png` });
  ok(await ev(() => PenGame.scene.getObjectByName('colview').children.some(c => c.type === 'Group' && Math.abs(c.position.y - 2) < 1e-6)), '当たりを見せると、動く床の当たりも床といっしょに動く');
  await ev(() => { __dbg.setCam(null); PenGame.col.view(false); __dbg.freeze(false); PenGame.solo.end('quit'); });
  await p.waitForFunction(() => __dbg.gs === 'home', null, { timeout: 10000 });
  ok(await ev(() => !PenGame.col.list.some(c => c.mv)), '回が終わると動く床は消える');

  // 8 ためしの部屋：リフト・らせんスライダー・列車が置いてあって動く
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300); await p.click('#h-solo'); await p.waitForTimeout(200); await p.click('[data-st=trial]'); await p.click('#trial-go');
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  const at = () => ev(() => PenGame.col.list.filter(c => c.mv).map(c => [+c.cx.toFixed(2), +c.h.toFixed(2), +c.cz.toFixed(2)]));
  const a0 = await at(); const c0 = await ev(() => __dbg.clock);
  await p.waitForFunction(c => __dbg.clock > c, c0 + 2.5, { timeout: 60000 });
  const a1 = await at();
  r = { n: a0.length, moved: a0.filter((q, i) => a1[i] && (q[0] !== a1[i][0] || q[1] !== a1[i][1] || q[2] !== a1[i][2])).length, slide: await ev(() => PenGame.col.list.filter(c => c.slide).length) };
  ok(r.n === 4 && r.moved === 4 && r.slide > 200, 'ためしの部屋にリフトと列車（3両）が動いていて、らせんスライダーがある ' + JSON.stringify(r));
  // 9 高いらせん（30m）：台に乗ると、その周の数に作りなおして塔の上へ。前へ倒したまま下まで滑る（外へ出ない・止まらない・秒）
  await ev(() => __dbg.freeze(true));
  for (const [i, n] of [[0, 1.5], [1, 2], [2, 3], [3, 4]]) {
    r = await ev(([i, n]) => {
      const P = PenGame.player, X = [-7, -10, -13, -16][i];
      P.pos.set(X + 2.5, 0, 4); P.vy = 0; __dbg.step(60, {}, true);   // 台の外（前の回の滑りが終わるまで）→ 台の上
      P.pos.set(X, 0, 4); __dbg.step(3, {}, true);
      const up = P.pos.y > 29.5, top = PenGame.solo.top; const fw = { x: Math.sin(P.yaw), z: Math.cos(P.yaw) };   // 入口の向き（周の数で変わる。step の move は世界の向き）
      let t = 0, maxY = 0, out = 0, k = 0, slow = 99, lx = P.pos.x, lz = P.pos.z;
      for (; k < 60 * 30; k++) {
        __dbg.step(1, { move: fw }, true);
        const rr = Math.hypot(P.pos.x + 13, P.pos.z - 20);
        if (P.pos.y > 1 && P.pos.y < 29 && (rr > 6.5 + 1.55 || rr < 6.5 - 1.55)) out++;   // 幅 3（2026-12-20）
        if (k > 20 && P.pos.y > 1) { const sp = Math.hypot(P.pos.x - lx, P.pos.z - lz) * 60; if (sp < slow) slow = sp; }   // 引っかかり：いちばん遅い（よこの速さ）
        lx = P.pos.x; lz = P.pos.z;   // 道の外（半径 5.35〜7.65 の外）
        if (P.pos.y < .2 && P.pos.x < -19) break;
      }
      return { up, top, t: +(k / 60).toFixed(1), out, slow: +slow.toFixed(1), x: +P.pos.x.toFixed(1), slide: PenGame.col.list.filter(c => c.slide).length };
    }, [i, n]);
    console.log(n + '周', JSON.stringify(r));
    ok(r.up && r.top.includes(n + '周') && r.out === 0 && r.t < 25 && r.slow > 2, `高いらせん ${n}周：台で入口へ・下まで ${r.t}秒・道の外 ${r.out}コマ・引っかからない（いちばん遅くて ${r.slow}m/秒）`);
  }
  await ev(() => { __dbg.freeze(false); PenGame.solo.end('quit'); });
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); console.log(ng.length ? 'NG ' + ng.length : 'ALL OK');
  await b.close();
})();
