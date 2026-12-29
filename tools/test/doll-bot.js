// ドールハウスのロボットの考え方（doll.js で使う。page.evaluate に渡す）。good：音楽がおそくなったら止まる・かげなら見られていても歩く／late：音では気づかず、ふり向いてから 0.25秒で止まる／slip：3回に1回 0.6秒おくれて見つかる／dash：止まらない
module.exports = () => {
  window.__dollBrain = (M, one = false) => {   // one：1つひろうごとに、すぐ運ぶ
    const G = PenGame, W = 19, D = 22; let path = null, at = -1;
    const uv = p => [p.x - M.map.X(0), p.z - M.map.Z(0)], idx = (i, j) => j * W + i;
    const free = (S, u, v) => u > .4 && u < W - .4 && v > -D / 2 + .4 && v < D / 2 - .5 && !S.blocks.some(([a, b, c, d]) => u > a - .5 && u < b + .5 && v > c - .5 && v < d + .5) && !S.F.holes.some(([a, b, c, d]) => u > a - .55 && u < b + .55 && v > c - .55 && v < d + .55);
    // 1m のマスで、いちばん近い道具までの道（はば優先）
    function plan(S, u, v) {
      const from = [Math.min(W - 1, Math.max(0, Math.floor(u))), Math.min(D - 1, Math.max(0, Math.floor(v + D / 2)))], rest = S.goods.filter(q => q.st === 0), full = one ? S.goods.some(q => q.st === 1) : !rest.length, goals = full ? (S.goods.some(q => q.st === 1) ? [{ u: S.F.doll[0], v: S.F.doll[1], h: 0, r: 2.3 }] : []) : rest; if (!goals.length) return null;
      const prev = new Map([[idx(...from), -1]]), q = [from]; let best = null;
      for (let n = 0; n < q.length && !best; n++) { const [i, j] = q[n], cu = i + .5, cv = j + .5 - D / 2, g = goals.find(g => Math.hypot(g.u - cu, g.v - cv) < (g.r || (g.h ? 2.4 : .75))); if (g) { best = [i, j, g]; break; }
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= W || y >= D || prev.has(idx(x, y))) continue; const f = (p, q) => free(S, p + .5, q + .5 - D / 2); if (!f(x, y) || (a && b && (!f(i, y) || !f(x, j)))) continue; prev.set(idx(x, y), idx(i, j)); q.push([x, y]); } }
      if (!best) return null; const out = []; let k = idx(best[0], best[1]); while (k >= 0) { out.unshift([k % W + .5, Math.floor(k / W) + .5 - D / 2]); k = prev.get(k); } if (!best[2].r) out.push([best[2].u, best[2].v, best[2].h]); return out.slice(1);
    }
    return (mode = 'good') => {
      const P = G.player, S = M.storeys[M.cur], none = { x: 0, z: 0 }; if (!M.live || !S || !S.F || M.trip || M.phase === 'glad' || M.phase === 'done') { path = null; return none; }
      const [u, v] = uv(P.pos), got = S.goods.map(q => q.st).join('') + M.cur; if (!path || at !== got) { path = plan(S, u, v); at = got; } if (!path || !path.length) return none;
      while (path.length > 1 && Math.hypot(path[0][0] - u, path[0][1] - v) < .3) path.shift(); if (path.length === 1 && !path[0][2] && Math.hypot(path[0][0] - u, path[0][1] - v) < .2) { path = null; return none; }
      const [a, b, h] = path[0], L = Math.hypot(a - u, b - v) || 1, x = (a - u) / L, z = (b - v) / L, hid = !M.sees(S, u, 0, v) && !M.sees(S, u + x * .5, 0, v + z * .5);
      // ネズミ：このまま進むとぶつかるなら待つ。立っていてもぶつかるなら とびこす。通り道の上では止まらない
      const hit = (sx, sz) => (M.mice || []).some(m => [.1, .25, .4, .55].some(t => { const q = m.L.at(m.s + 3.1 * m.dir * t); return Math.hypot(q.u - (u + sx * 5 * t), q.v - (v + sz * 5 * t)) < 1.05; }));
      const lane = (M.mice || []).some(m => { for (let s = 0; s < m.L.len; s += .5) { const q = m.L.at(s); if (Math.hypot(q.u - u, q.v - v) < .95) return true; } return false; });
      if (P.ground && hit(x, z)) { if (!hit(0, 0)) return none; if (M.phase !== 'look') return { x, z, jump: true }; }
      const stop = mode === 'dash' ? false : mode === 'late' ? M.phase === 'look' && M.since > .25 : mode === 'slip' && (M.stats.look + M.stats.seen) % 3 === 2 ? M.phase === 'look' && M.since > .6 : (M.phase === 'warn' && M.left < (lane ? .1 : .55)) || M.phase === 'look';
      if (stop && !hid) return none; if (h && P.ground && P.pos.y - S.y0 < h - .2 && L < 2.1) return stop || (M.phase === 'play' && M.left < .5) || M.phase === 'warn' ? none : { x, z, jump: true }; return { x, z };
    };
  };
};
