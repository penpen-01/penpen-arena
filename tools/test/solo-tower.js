// ビー玉の塔（js/solo.js の buildTower。区間は marble.js・crane.js・cogs.js、番人は hocho-move.js でくわしく見る）。ここは、塔に積んでからの つながり。
// argv：way（ロボットが床から屋上まで登り、番人をたおして鍵を取る。はまらないことを見るだけで、難しさの証拠ではない）・fall（落ちたら もどる・片づけ）・cam（登る間のカメラ）・cost（描く回数）・vid（試合の画面の動画 out/tower.mp4）。何も書かないと way＋fall＋cost
const room = require('./solo-room.js'), bots = require('./tower-bot.js'), fs = require('fs'), { execFileSync } = require('child_process'), film = __dirname + '/out/tower-vid';
const only = process.argv.slice(2).find(a => /^(way|fall|cam|cost|vid)$/.test(a)), run = k => only ? only === k : /way|fall|cost/.test(k);

// 使う前に solo-climb.js と tower-bot.js も page.evaluate する
function paths() {
  // 床の入口から、3つの区間を順に登って屋上の口まで。each は毎コマ呼ぶ
  window.__climb = (each = () => {}) => {
    const G = PenGame, P = G.player, p = P.pos, T = __tower(), log = {}; let t0 = G.clock, last = p.clone(), stuck = 0, n = 0; const bad = [];
    const step = (x, z, o = {}) => {
      if (G.gameOver) throw Error('試合が終わった'); __dbg.step(1, { move: { x, z }, jump: !!o.jump, attack: !!o.attack, dodge: !!o.dodge }); __run.update(1 / 60, G); __dbg.fx(1 / 60); if (P.hp < 60) P.hp = 100; each();
      if (++n % 60 === 0) { if (p.distanceTo(last) < .3 && Math.hypot(x, z) > .5 && !G.carry.active) stuck++; else stuck = 0; if (stuck > 6) { bad.push(p.toArray().map(v => +v.toFixed(1)).concat(G.solo.top)); stuck = 0; } last.copy(p); }
    };
    const go = (x, z, done = () => false, near = .2, max = 900) => { for (let i = 0; i < max; i++) { const dx = x - p.x, dz = z - p.z, L = Math.hypot(dx, dz); if (done() || (L < near && P.ground && !P.lad && !P.clb)) return; step(L < .05 ? 0 : dx / L, L < .05 ? 0 : dz / L); } throw Error('進めない ' + [x, z] + ' いま ' + p.toArray().map(v => +v.toFixed(2)) + ' ' + G.solo.top); };
    const play = (q, brain, name, max = 180) => { let i = 0; for (; i < max * 60 && !q.stats.done; i++) { const o = brain('good'); step(o.x, o.z, o); } if (!q.stats.done) throw Error(name + ' を登れない ' + p.toArray().map(v => +v.toFixed(2)) + ' ' + G.solo.top); };
    const lap = k => { log[k] = [+(G.clock - t0).toFixed(1), +p.y.toFixed(2), G.solo.top]; t0 = G.clock; };
    window.__at = step;
    go(-34.1, 31); play(T.run, __bots.run(T.run), '区間1'); step(0, 0); lap('run');
    go(-38.6, 73.8); go(-38.6, 76.9); go(-44, 76.9, () => p.y > 13.5 && P.ground && !P.lad, .01); lap('ladder');
    play(T.crane, __bots.crane(T.crane), '区間2'); step(0, 0); lap('crane');
    go(-31, 38.2); step(0, 0); lap('door');
    play(T.cogs, __bots.cogs(T.cogs), '区間3'); step(0, 0); lap('cogs'); go(-26, 63); step(0, 0); lap('roof');
    return { log, bad, step, go, play, lap, T };
  };
  // 番人をたおして、かごが開くのを待って、鍵を取る
  window.__guardFight = (c, max = 150) => {
    const G = PenGame, P = G.player, T = c.T; c.go(-33.4, 64, () => T.busy); if (!T.busy) throw Error('戦いが始まらない ' + G.solo.top); const e = T.boss, brain = __bots.hocho(e), at = G.clock; let low = 99, wide = 0;
    for (let i = 0; i < max * 60 && e.alive; i++) { const o = brain('good'); __dbg.step(1, o); __run.update(1 / 60, G); __dbg.fx(1 / 60); if (P.hp < 60) P.hp = 100; low = Math.min(low, P.pos.y, e.pos.y); wide = Math.max(wide, e.pos.x); }
    if (e.alive) throw Error('番人をたおせない ' + e.hp); const time = +(G.clock - at).toFixed(1), say = []; for (let i = 0; i < 150; i++) { c.step(0, 0); if (say.at(-1) !== G.solo.top) say.push(G.solo.top); }
    c.go(-39, 62); c.go(-39, 48); c.step(0, 0); return { time, low, wide: +wide.toFixed(1), say, key: document.querySelector('#solo-key').textContent, top: G.solo.top };
  };
}
module.exports = paths;

const born = Date.now();
if (require.main === module) room(async (page, ok) => {
  await page.evaluate(require('./solo-climb.js')); await page.evaluate(bots); await page.evaluate(paths);
  if (run('way')) {
    const r = await page.evaluate(() => { const P = __start(-34.1, 26); try { const c = __climb(), f = __guardFight(c); return { log: c.log, bad: c.bad, f }; } catch (e) { return { err: e.message }; } });
    ok(!r.err, '床から登る', r);
  }
  // 登る間、うしろについてくるカメラ（進む向きへゆっくり回す）が、近すぎ（2.2m 未満）・急に動く ことがないか。床から屋上まで
  if (run('cam') || run('cost')) {
    const r = await page.evaluate(() => {
      const G = PenGame, P = __start(-34.1, 26), D = __dbg, C = G.camera, was = C.position.clone(), old = P.pos.clone(), seg = {}, { renderer, scene } = G, info = renderer.info; let yaw = 0, n = 0, skip = 60, k = 'run'; D.setCamYaw(0); D.camTick(60);
      try { __climb(() => {
        const dx = P.pos.x - old.x, dz = P.pos.z - old.z, T = __tower(); if (Math.hypot(dx, dz) > .03) yaw += ((Math.atan2(dx, dz) - yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * .03; if (P.pos.distanceTo(old) > 1) skip = 30; old.copy(P.pos);
        D.setCamYaw(yaw); D.camTick(1); const d = C.position.distanceTo(P.pos), mv = C.position.distanceTo(was); was.copy(C.position); k = P.pos.y > 29.5 ? 'roof' : T.cogs.live && P.pos.y > 21 ? 'cogs' : P.pos.y > 13.4 ? 'crane' : 'run';
        const s = seg[k] = seg[k] || { n: 0, near: 0, jump: 0, max: 0, calls: 0, tri: 0 }; s.n++; if (d < 2.2) s.near++; if (skip-- < 0) { if (mv > .8) s.jump++; s.max = Math.max(s.max, mv); } if (n++ % 45 === 0) { info.autoReset = false; info.reset(); renderer.render(scene, C); info.autoReset = true; s.calls = Math.max(s.calls, info.render.calls); s.tri = Math.max(s.tri, info.render.triangles); }
      }); } catch (e) { return { err: e.message, seg }; } return { seg };
    });
    ok(!r.err, 'カメラをつけて登る', r.err); for (const [k, s] of Object.entries(r.seg)) { ok(s.near / s.n < .1 && !s.jump, `カメラ ${k}：近すぎ ${Math.round(s.near / s.n * 100)}%・急な動き ${s.jump}回（1コマの最大 ${s.max.toFixed(2)}m）`); ok(s.calls <= 450 && s.tri <= 150000, `描く回数・三角形のいちばん多い所 ${k}`, [s.calls, s.tri]); }
  }
  if (run('fall')) {
    const r = await page.evaluate(() => {
      const G = PenGame, R = {}, at = p => p.toArray().map(v => +v.toFixed(1)), wait = (f, n = 600) => { let i = 0; for (; i < n && !f(); i++) __step(1); return i; };
      let P = __start(-28, 37, 22), T = __tower(), p = P.pos; wait(() => P.ground); __step(1); R.cogsLive = T.cogs.live; for (const e of [...T.cogs.squad]) e.remove();
      // 区間3の外へ → 始めへもどる
      p.set(-18.5, 22.4, 45); __step(1); R.cogsLow = 99; wait(() => { R.cogsLow = Math.min(R.cogsLow, p.y); return P.ground; }); R.cogs = at(p); R.toast = document.querySelector('#toast')?.textContent;
      // 番人の戦いの前の屋上から → ふつうに床まで落ちる
      P = __start(-26, 63, 30); T = __tower(); p = P.pos; wait(() => P.ground); __step(1); { const z = [52, 48, 56, 44, 60, 40].find(z => G.col.groundAt(-14, z, 30) < .1); p.set(-14, 30, z); } __step(1); wait(() => P.ground); R.free = at(p);
      // 戦いの間の屋上から → 屋上の口へ。戦いは続く
      P = __start(-26, 63, 30); T = __tower(); p = P.pos; wait(() => P.ground); p.set(-31, 30, 64); wait(() => T.busy); for (let i = 0; i < 5; i++) __step(1); R.fight = T.busy; T.boss.data.clear(); p.set(-19, 30, 72); __step(1); R.topLow = 99; wait(() => { R.topLow = Math.min(R.topLow, p.y); return P.ground; }); R.top = at(p); R.still = T.busy; R.boss = T.boss.alive;
      // 戦いの間は、ほかの敵が眠る・区間3は片づく
      R.sleep = G.enemy.list.filter(e => e.alive && e !== T.boss && !e.data?.ball && !e.data?.asleep && e.name !== 'けしごむ砲兵長').map(e => e.name); R.cogsOff = !T.cogs.live;
      // 遠くへ行くと、塔の動く物が全部片づく
      p.set(20, 0, 86); P.vy = 0; for (let i = 0; i < 1500; i++) __step(1); R.gone = [T.run.live, T.crane.live, T.cogs.live, T.busy, T.run.marbles.length]; R.foes = G.enemy.list.filter(e => e.pos.x < -20 && e.pos.y > 2 && e.alive).map(e => [e.name, +e.pos.y.toFixed(1), !!e.data?.asleep]);
      // 床を歩いて通っても、玉は待っている（入口の近くだけ動く）
      p.set(-24, 0, 34); for (let i = 0; i < 600; i++) __step(1); R.wake = [T.run.live, T.run.marbles.length, T.crane.live, T.cogs.live];
      return R;
    });
    console.log('  ', JSON.stringify(r));
    ok(r.cogsLive && r.cogs[1] === 22 && r.cogsLow > 17, '区間3から落ちたら、区間3の始めへもどる', r.cogs); ok(r.free[1] < 1, '戦っていない屋上からは、ふつうに落ちる', r.free);
    ok(r.fight && r.top[1] === 30 && r.topLow > 25 && r.still && r.boss, '戦いの間に屋上から落ちたら、屋上の口へもどる（戦いは続く）', r.top); ok(!r.sleep.length && r.cogsOff, '戦いの間は ほかの敵が眠り、区間3は片づく', r.sleep);
    ok(r.gone.every(v => !v), '遠くへ行くと片づく', r.gone); ok(r.wake[0] && r.wake[1] > 1 && !r.wake[2] && !r.wake[3], '入口に近づくと区間1だけ動く', r.wake);
  }
  // 動画：場面ごとに始めの場所へ移して、ロボットに遊ばせる（全部つなぐと100秒をこえるので、つなぎ目を中心に）
  if (only === 'vid') {
    await page.evaluate(() => {
      const G = PenGame, P = __start(-30, 24), p = P.pos, T = __tower(), to = (x, z) => () => { const a = x - p.x, b = z - p.z, L = Math.hypot(a, b); return L < .25 ? {} : { move: { x: a / L, z: b / L } }; }, bot = b => () => { const o = b('good'); return { ...o, move: { x: o.x, z: o.z } }; }, path = pts => { let i = 0; return () => { while (i < pts.length - 1 && Math.hypot(pts[i][0] - p.x, pts[i][1] - p.z) < .4) i++; return to(...pts[i])(); }; };
      const run = bot(__bots.run(T.run)), crane = bot(__bots.crane(T.crane)), cogs = bot(__bots.cogs(T.cogs)); let boss;
      window.__scenes = [[[-34.1, 0, 26], 0, 11, () => p.z < 30.8 && p.y < .2 ? to(-34.1, 31.5)() : run()], [[-38.6, 10.3, 72.4], 0, 4.6, path([[-38.6, 76.9], [-44, 76.9]])], [[-39, 13.7, 74], Math.PI, 10, crane], [[-37, 22.1, 37], Math.PI / 2, 9, () => p.x < -31.2 ? to(-30.8, 38.2)() : cogs()], [[-26.5, 30.1, 62], -1.6, 11, () => { if (!T.busy) return to(-33.4, 64)(); if (!boss) { boss = __bots.hocho(T.boss); __dbg.setLock(T.boss.e || T.boss); } return boss('good'); }]];
      for (const e of G.enemy.list) if (p.distanceTo(e.pos) < 14) e.remove(); document.querySelector('#toast').style.visibility = 'hidden';
    });
    await page.waitForTimeout(300); const t0 = (Date.now() - born) / 1000;
    const clock = await page.evaluate(() => new Promise(done => {
      const G = PenGame, P = G.player, D = __dbg, c0 = G.clock, old = P.pos.clone(); let k = -1, end = 0, yaw = 0, last = performance.now(), acc = 0;
      const next = () => { const s = __scenes[++k]; if (!s) return false; if (G.carry.active) G.carry.drop(); D.setLock(null); P.pos.set(...s[0]); P.vy = 0; P.vel.set(0, 0, 0); P.yaw = yaw = s[1]; P.hp = 100; old.copy(P.pos); __step(2); D.setCamYaw(yaw); D.camTick(90); end = G.clock + s[2]; return true; }; next();
      const step = now => { acc += Math.min(.1, (now - last) / 1000); last = now; while (acc > 1 / 60) { acc -= 1 / 60; D.step(1, __scenes[k][3]()); __run.update(1 / 60, G); D.fx(1 / 60); P.hp = Math.max(P.hp, 50); const dx = P.pos.x - old.x, dz = P.pos.z - old.z; if (Math.hypot(dx, dz) > .03) yaw += ((Math.atan2(dx, dz) - yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * .03; old.copy(P.pos); D.setCamYaw(yaw); D.camTick(1); if (G.clock > end && !next()) return done(G.clock - c0); } G.renderer.render(G.scene, G.camera); requestAnimationFrame(step); }; requestAnimationFrame(step);
    }));
    const t1 = (Date.now() - born) / 1000, file = await page.video().path(); await page.close(); console.log('  ゲームの秒', clock.toFixed(1), '本当の秒', (t1 - t0).toFixed(1));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t0 + .1), '-i', file, '-t', String(t1 - t0), '-vf', `setpts=PTS*${(clock / (t1 - t0)).toFixed(3)}`, '-r', '30', '-pix_fmt', 'yuv420p', '-crf', '24', __dirname + '/out/tower.mp4']);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', __dirname + '/out/tower.mp4', '-vf', 'fps=0.5,scale=420:-1,tile=5x5', '-frames:v', '1', __dirname + '/out/tower-frames.png']);
  }
}, only === 'vid' ? film : undefined).catch(e => { console.error(e); process.exitCode = 1; });
