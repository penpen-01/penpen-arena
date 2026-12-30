// ビー玉の塔を登るロボットの考え方（crane.js・cogs.js・solo-tower.js で使う）。難しさの証拠ではない。page.evaluate(require('./tower-bot.js')) のあと、
// __bots.crane(区間)・__bots.cogs(区間) が、mode を渡すと入力 { x, z, jump, attack }（世界の向き）を返す関数になる。__bots.run(区間) は大玉をたたきながら坂を登る
module.exports = () => {
  window.__bots = {};
  // ロボットの考え方（区間2）。good：全部うまくやる・sloppy：ジャンプが早い／おそい・ゆれを気にしない・slow：影のそばで待つだけ。返す物 { x, z, jump }（世界の向き）
  __bots.crane = M => {
    const G = PenGame, A = id => M.arms.find(a => a.id === id), S = { pick: 0, at: {}, held: null }; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    return mode => {
      const P = G.player, u = P.pos.x - M.map.X(0), v = P.pos.z - M.map.Z(0), y = P.pos.y - M.entry.y, h = M.arms.find(a => a.held === 'me'), o = { x: 0, z: 0, jump: false }, wild = mode === 'sloppy';
      const go = (a, b, near = .3) => { const dx = a - u, dz = b - v, L = Math.hypot(dx, dz); if (L > near) { o.x = dx / L; o.z = dz / L; } return L; };
      if (h && S.held !== h.id) { S.held = h.id; S.err = wild ? (rnd() - .5) * 9 : 0; S.lean = wild ? rnd() * 2 - 1 : 0; S.t = G.clock; }
      if (!h && P.ground) S.held = null;
      if (h) {
        if (h.id === 'A') o.jump = h.v < -4.5 + S.err;
        if (h.id === 'B') { o.x = wild ? S.lean : h.v < 1.4 ? 1 : h.v < 5.8 ? -1 : 1; if (h.v > 11.5 + S.err) { o.x = 1; o.jump = h.du > .3 || wild || h.v > 16; } }
        if (h.id === 'C' && h.phase === 'end') { const d = A('D'); if (wild ? G.clock - S.t > 5 + S.err * .3 : Math.abs(d.u - h.u) < 1.2) { o.z = -1; o.jump = true; } }
        return o;
      }
      if (!P.ground) { if (S.held === 'B') o.x = 1; if (S.held === 'C') { o.z = -1; o.x = Math.sign(A('D').u - u) * .4; } return o; }
      if (y > 8) return o;
      const a = A(y < 1.5 ? 'A' : y < 4.5 ? 'B' : 'C');
      if (a.id === 'B' && v < -11.5 && u > 3.4 && u < 7.6) go(3, -11); else if (a.id === 'A' && u < 4 && v > 17) go(5.5, 17);
      else { const L = go(a.u, a.held || a.phase === 'back' ? a.spots[0] : a.v, .25); if (L < 1 && a.phase === 'seek') { const w = Math.max(.35, Math.min(1, L)); o.x *= w; o.z *= w; } }
      return o;
    };
  };

  // ロボットの考え方（区間3）。good：まっすぐ・slow：1つするごとに 1.5秒 ぼんやりする。返す物 { x, z, jump, attack }（世界の向き）
  __bots.cogs = M => {
    const G = PenGame, S = { t: 0, atk: 0, step: '', idle: 0 };
    return mode => {
      const P = G.player, u = P.pos.x - M.map.X(0), v = P.pos.z - M.map.Z(0), y = P.pos.y - M.entry.y, o = { x: 0, z: 0, jump: false, attack: false }, now = G.clock;
      const go = (a, b, near = .25) => { const dx = a - u, dz = b - v, L = Math.hypot(dx, dz); if (L > near) { o.x = dx / L; o.z = dz / L; } return L; };
      const phase = s => { if (S.step !== s) { S.step = s; S.idle = now + (mode === 'slow' ? 1.5 : 0); } return now < S.idle; };
      const strike = (a, b) => { const L = go(a, b - 1.3, .3); if (L < .45) { const d = Math.abs(P.yaw % (2 * Math.PI)); if (d > .3 && d < 6) { o.x = 0; o.z = .2; } else { o.x = o.z = 0; if (now > S.atk && P.state === 'idle') { S.atk = now + .6; o.attack = true; } } } };
      if (y > 7.9 && v > 8.4) { go(5.4, 10.7); return o; }
      if (v < -4 || y < 2.3) {                                   // 1段目
        if (y > 2.6 && u > 8.2) { if (phase('balcony')) return o; go(9.4, -3); return o; }
        const t = M.trays.find(t => t.mv.has(P));
        if (t) { if (t.y > 2.45) go(9.6, -5.2); else go(t.u, -5.25, .3); return o; }
        if (M.wheel.on || /run|fall/.test(M.balls[0].state)) { if (phase('ride')) return o; if (v > -7.4 && (u < 5.2 || u > 6.8)) go(6, -7.8); else if (v < -7.3 && Math.abs(u - 6) > .4) go(6, -7.9); else { const t = M.trays.find(t => Math.abs(t.u - 6) < .75 && t.y < 1); if (t && t.y < .75) go(6, -5.2, .1); else go(6, -6.9, .2); } return o; }
        if (phase('tee1')) return o; strike(2.2, -9.6); return o;
      }
      if (y < 5.3 && v < 3.2) {                                  // 2段目
        if (M.bridge.state === 'down') { if (phase('bridge')) return o; if (y > 2.8 || (Math.abs(u - 1.7) < .5 && v < -2)) go(1.7, 4.4); else if (v > -2.8) { if (u < 3.2 && v > -2) go(4.2, v); else go(3.8, -3.3); } else go(1.7, -3.2); return o; }   // 橋の下に落ちたら、横へ出てから回りこむ
        const E = M.cups[0].full, w = M.cups[1].full;
        if (E && !w && M.dir === 0) { if (phase('lever')) return o; strike(3.3, -1.4); return o; }
        if (M.balls[1].state === 'tee') { if (phase('tee2')) return o; strike(7, -1.5); } return o;
      }
      const b = M.balls[2], on = M.steps[0].k > .6 && b.state === 'run', L = M.steps.findIndex(s => Math.abs(u - s.u) < .95 && Math.abs(v - 7.4) < 1);   // 3段目
      if (L >= 0 && y > 5.7) { if (L === 2) { go(9.8, 10); return o; } const n = M.steps[L + 1]; go(n.u, 7.4); if (P.ground && u > M.steps[L].u + .45) o.jump = true; return o; }
      if (!P.ground) { const n = M.steps.find(s => s.u > u + .1); if (n) go(n.u, 7.4); return o; }
      if (on || b.state === 'run') { if (phase('race')) return o; if (v < 6.8 && u < 3.4) go(3.4, 7.3); else { go(4.6, 7.4); if (u > 3.05 && on) o.jump = true; } return o; }
      if (phase('tee3')) return o; if (u > 3 && v > 6) go(3.4, 5); else strike(1.9, 5.3); return o;
    };
  };

  // 区間1：まん中を登る。青い大玉はたたき返す。落ちたら、いる高さの近くの点からやりなおす
  __bots.run = M => {
    const G = PenGame, way = [[11.9, -23, 0, 0], [11.9, -17, 0, 0], [11.9, 0, 0], [11.9, 16, 0], [9.9, 18.6, 0, 3.4], [7.9, 16, 1], [7.9, 0, 1], [7.9, -16, 1], [5.9, -18.6, 1, 6.8], [3.9, -16, 2], [3.9, 0, 2], [3.9, 15.5, 2], [7.5, 18, 2, 10.2]]; let i = 0, t = 0;
    return () => {
      const P = G.player, u = P.pos.x - M.map.X(0), v = P.pos.z - M.map.Z(0), o = { x: 0, z: 0, jump: false, attack: false };
      if (t++ % 20 === 0) { let bi = i, bd = 1e9; way.forEach((w, n) => { const y = w[3] ?? M.level(w[2], w[1]), d = Math.hypot(w[0] - u, w[1] - v) + 5 * Math.abs(y - P.pos.y); if (d < bd) { bd = d; bi = n; } }); if (Math.abs(bi - i) > 1) i = bi; }
      const w = way[i], dx = w[0] - u, dz = w[1] - v, L = Math.hypot(dx, dz); if (L < .8) i = Math.min(i + 1, way.length - 1); if (L > .25) { o.x = dx / L; o.z = dz / L; }
      const m = M.marbles.map(m => ({ m, d: m.pos.distanceTo(P.pos) })).filter(q => q.m.v > 0 && q.d < 4.4).sort((a, b) => a.d - b.d)[0];
      if (m) { if (m.m.small) o.jump = m.d < 3.9; else if (m.m.iron) { if (m.d < 3.2) o.dodge = true; } else if (P.state !== 'attack') { P.yaw = Math.atan2(m.m.pos.x - P.pos.x, m.m.pos.z - P.pos.z); o.attack = true; } }
      return o;
    };
  };

  // 番人 けしごむ砲兵長：青い玉は打ち返す・黒い玉は横へ回避・近づきすぎない・目を回したら なぐる。mash はずっと近くで なぐるだけ。返す物は __dbg.step の入力
  __bots.hocho = e => {
    const G = PenGame;
    return mode => { const P = G.player, d = e.data, dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, L = Math.hypot(dx, dz), to = { x: dx / L, z: dz / L }; let bt = window.__bt = (window.__bt || 0) + 1;
      const press = on => on ? (bt % 14 === 0 ? { attack: true } : bt % 14 === 2 ? { attackUp: true } : {}) : {}, near = d.balls.filter(m => !m.by && m.t > .1).map(m => { const x = P.pos.x - m.pos.x, z = P.pos.z - m.pos.z; return { m, s: x * m.fx + z * m.fz, o: Math.abs(x * m.fz - z * m.fx) }; }).filter(q => q.s > -.3 && q.o < 1.3).sort((a, b) => a.s - b.s)[0];
      if (mode !== 'mash') { if (near && near.s < (near.m.iron ? 3 : 3.6)) return near.m.iron ? (P.state === 'idle' || P.state === 'move' ? { dodge: true, move: { x: -near.m.fz, z: near.m.fx } } : { move: { x: -near.m.fz, z: near.m.fx } }) : P.state === 'attack' ? {} : (P.yaw = Math.atan2(-near.m.fx, -near.m.fz), window.__sw = !window.__sw) ? { attack: true } : { attackUp: true };
        if (/squat|air/.test(d.act) && L < 5) return { move: { x: -to.x, z: -to.z }, dash: true }; if (d.act !== 'daze') return L < 6 ? { move: { x: -to.x, z: -to.z } } : L > 9 ? { move: to } : {}; }
      return L > 2 ? { move: to, dash: true } : press(true); };
  };
};
