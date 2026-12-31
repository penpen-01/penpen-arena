// 城のひみつの部屋「たいこの まねっこ」（js/solo.js の buildDrumRoom・MAP.drums）。約25秒
// argv：shot（画像 out/drums-*.png）。何も書かないと数字のテスト
const room = require('./solo-room.js'), fs = require('fs'), shots = process.argv[2] === 'shot';

room(async (page, ok) => {
  await page.evaluate(() => {
    const G = PenGame;
    window.__room = () => G.solo.root.getObjectByName('drum-room').userData.room;
    window.__tk = (inp = {}, n = 1) => { for (let i = 0; i < n; i++) { __dbg.step(1, { move: { x: 0, z: 0 }, ...inp }); __run.update(1 / 60, G); if (G.cine.active) __dbg.cineTick(1 / 60); __dbg.camTick(1); } };
    window.__till = (f, n = 900, inp) => { let i = 0; for (; i < n && !f(); i++) __tk(inp ? inp() : {}); return i; };
    // 部屋に入る（vid：ムービーも見る）
    window.__in = vid => { const P = __start(26.1, 50); G.enemy.clear(); P.pos.set(26.1, .02, 45.6); P.vy = 0; __tk({}, 2); if (!vid && G.cine.active) G.cine.end(); return P; };
    // 当てる：たいこ i へ歩いて、向いて、1回ふる
    window.__beat = (i, warp, far = 1.45) => { const P = G.player, R = __room(), a = R.drums[i].at, D = [26.1, 44.7], l = Math.hypot(a.x - D[0], a.z - D[1]), x = a.x + (D[0] - a.x) / l * far, z = a.z + (D[1] - a.z) / l * far, k = R.step, was = R.phase, rd = R.round;
      if (warp) { P.pos.set(x, .02, z); P.vel.set(0, 0, 0); } else __till(() => { const u = x - P.pos.x, v = z - P.pos.z; return Math.hypot(u, v) < .25; }, 240, () => { const u = x - P.pos.x, v = z - P.pos.z, n = Math.hypot(u, v) || 1; return { move: { x: u / n, z: v / n } }; });
      P.yaw = Math.atan2(a.x - P.pos.x, a.z - P.pos.z); P.sta = 100; __tk({ attack: true }); __tk({ attackUp: true }); __till(() => R.step !== k || R.phase !== was || R.round !== rd, 90); const hit = R.step !== k || R.phase !== was || R.round !== rd; __till(() => P.state !== 'attack', 90); return hit; };
    window.__copy = () => __till(() => __room().phase === 'copy', 900);
  });
  if (shots) {
    const OUT = __dirname + '/out/'; fs.mkdirSync(OUT, { recursive: true });
    const shot = async (n, from, look, fov = 58) => { await page.evaluate(([f, l, v]) => { const c = __dbg.camera; if (f) { c.position.set(...f); c.fov = v; c.updateProjectionMatrix(); c.lookAt(...l); c.updateMatrixWorld(); } __dbg.fx(0); __dbg.updateHud(); __dbg.updateHud(); PenGame.renderer.render(PenGame.scene, c); }, [from, look, fov]); await page.screenshot({ path: OUT + 'drums-' + n + '.png' }); };
    await page.evaluate(() => { __in(); __till(() => __room().phase === 'show'); __tk({}, 34); }); await shot('play');
    await page.evaluate(() => { __copy(); const R = __room(), n = (R.seq[0] + 1) % 4; __beat(n, true); }); await shot('wrong', [26.1, 2.4, 46.5], [26.1, .7, 42.4]);
    await page.evaluate(() => { for (let q = 0; q < 3; q++) { __copy(); const R = __room(); for (const i of [...R.seq]) __beat(i, true); } if (PenGame.cine.active) PenGame.cine.end(); __till(() => __room().chest.c.live, 300); __tk({}, 8); }); await shot('open', [27.6, 2.1, 46.2], [26.1, .8, 41.6]);
    return;
  }
  const r = await page.evaluate(() => {
    const G = PenGame, out = {}; let P = __start(26.1, 53); G.enemy.clear(); __tk({}, 5);
    // 外から：のれんをくぐって歩いて入れる（ほふく）。コインが道しるべ。始めはムービー
    { const bg = Snd.bgm.bind(Snd); Snd.bgm = (n, k) => { window.__bgm = n; bg(n, k); }; }
    const peso = G.loot.peso, foes0 = G.enemy.list.length; __till(() => P.pos.z < 45.8, 400, () => ({ move: { x: 0, z: -1 }, crouch: true })); out.walk = [+P.pos.z.toFixed(1), G.loot.peso - peso, foes0, G.cine.active]; __till(() => !G.cine.active, 400); __copy(); out.greet = [__room().phase, __room().seq.length, G.enemy.list.length, G.solo.top];
    // 全部まねできると、おりが開いて、宝箱が開く
    const t0 = G.clock; out.beats = []; for (let q = 0; q < 3; q++) { __copy(); const R = __room(), S = [...R.seq]; out.beats.push(S.map(i => __beat(i))); } out.sec = +(G.clock - t0).toFixed(1); out.won = [__room().won, G.cine.active, P.hp]; if (G.cine.active) G.cine.end(); __till(() => __room().chest.c.live, 300); const p0 = G.loot.peso;
    __till(() => __room().chest.opened, 300, () => { const u = 26.1 - P.pos.x, v = 41.1 - P.pos.z, n = Math.hypot(u, v) || 1; return { move: { x: u / n, z: v / n } }; }); __tk({}, 200); out.chest = [__room().chest.opened, G.loot.peso - p0 > 200, G.enemy.list.length]; const again = __room(); __tk({}, 300); out.after = [again.phase, G.solo.top];
    // 部屋のカメラ：どこに立っても、4つの たいこが画面に入る（右のボタンの列にも重ならない高さ）。出ると、ふつうのカメラにもどる
    P = __in(); __copy(); out.eye = []; for (const [x, z] of [[26.1, 46.2], [26.1, 44.7], [26.1, 43], [23.6, 44], [28.6, 44]]) { P.pos.set(x, .02, z); __tk({}, 60); G.camera.updateMatrixWorld(); out.eye.push(Math.max(...__room().drums.map(d => { const q = new G.THREE.Vector3(d.at.x, .8, d.at.z).project(G.camera); return Math.max(Math.abs(q.x) / .85, Math.abs(q.y) / .85, q.y < -.12 ? 2 : 0); }))); } out.eyeOff = (() => { P.pos.set(26.1, .02, 52); __tk({}, 90); return +G.camera.position.distanceTo(P.pos).toFixed(1); })();
    // まちがえると なぐられて、新しい お手本
    P = __in(); __copy(); let R = __room(), S = [...R.seq]; const hp = P.hp, w = (S[0] + 2) % 4; __beat(w); __tk({}, 20); out.wrong = [P.hp - hp, R.phase]; __till(() => R.phase === 'show', 200); out.new = [R.round, R.seq.length, P.hp - hp]; __copy();
    // 手が止まると、お手本をもう一度（同じ順）
    S = R.seq.join(); __till(() => R.phase === 'show', 700); out.idle = [R.phase, S === R.seq.join()]; __copy();
    // 出ると終わる。入りなおすと1回目から（ムービーなし）
    for (const i of [...R.seq]) __beat(i); __till(() => R.round === 1 && R.phase === 'copy', 900); const mid = R.round, song = [__bgm]; P.pos.set(26.1, .02, 52); __tk({}, 200); song.push(__bgm); out.song = song; out.leave = [mid, R.phase, G.enemy.list.filter(e => e.name === 'たいこ').length]; P.pos.set(26.1, .02, 45.6); __tk({}, 3); out.back = [G.cine.active, R.phase, R.round];
    // 武器ごと：ねらった たいこだけが鳴る
    const kit = w => ({ weapon: w, sub: null, head: null, body: null }); out.arms = ['iron_sword', 'heavy_blade', 'twin_fang', 'blue_blaster', 'blue_sniper', 'iron_knuckle'].map(w => { P.refit(kit(w)); __copy(); let n = ''; for (let i = 0; i < 4; i++) { __copy(); const S2 = R.seq; S2.splice(0, S2.length, i, (i + 1) % 4, i); P.hp = 100; const k = R.step; __beat(i, true, w === 'blue_sniper' ? 2.6 : 1.45); n += R.phase === 'copy' && R.step === k + 1 ? 1 : R.phase === 'copy' ? '-' : 0; P.pos.set(26.1, .02, 45); __till(() => R.phase !== 'copy', 700); } return [w, n]; });
    // 重さ
    P.refit(kit('burning_sword')); __copy(); __dbg.fx(3); __tk({}, 60); const I = G.renderer.info; out.cost = [0, 1, 2, 3].map(i => { __dbg.setCamYaw(i * Math.PI / 2); __dbg.camTick(60); I.autoReset = false; I.reset(); G.renderer.render(G.scene, G.camera); I.autoReset = true; return [I.render.calls, I.render.triangles]; });
    return out;
  });
  ok(r.walk[0] < 46 && r.walk[1] >= 4 && r.walk[3], '中庭からコインをたどって、のれんの下をほふくで入れる。はじめはムービー', r.walk);
  ok(r.greet[0] === 'copy' && r.greet[1] === 3 && r.greet[2] === 4, 'お手本 → まねする番', r.greet);
  ok(r.beats.every(b => b.every(Boolean)) && r.beats.map(b => b.length).join() === '3,4,5' && r.won[0] && r.sec < 75, 'ロボットが 3・4・5つを まねして、おりが開く（秒）', [r.beats, r.sec, r.won]);
  ok(r.chest.join() === 'true,true,0' && r.after[0] === 'won', '金の宝箱が開く。終わったあとは たいこが的でなくなる', [r.chest, r.after]);
  ok(r.wrong[0] === -12 && r.new.join() === '0,3,-12', 'まちがえると 12 ダメージで、新しい お手本', [r.wrong, r.new]);
  ok(r.idle.join() === 'show,true', '手が止まると、同じ お手本をもう一度', r.idle);
  ok(r.eye.length === 5 && r.eye.every(v => v < 1) && r.eyeOff < 6, '部屋のカメラ：どこに立っても4つの たいこが見える。出ると もどる', [r.eye.map(v => +v.toFixed(2)), r.eyeOff]);
  ok(r.song[0] === null && r.song[1] === 'room', '遊んでいる間は曲を止めて、出るともどす', r.song);
  ok(r.leave.join() === '1,sleep,0' && !r.back[0] && r.back[2] === 0, '出ると終わる。入りなおすと1回目から', [r.leave, r.back]);
  ok(r.arms.every(a => a[1] === '1111'), '武器6種類：ねらった たいこだけが鳴る（1.45m から。スナイパーは部屋のまん中から）', r.arms);
  ok(r.cost.every(([c, t]) => c <= 400 && t <= 150000), '重さ', r.cost);
});
