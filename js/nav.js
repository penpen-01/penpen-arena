// ペンペン ジオラマバトルアリーナ：CPU の道案内（2027-01-02。高い所がある舞台「おもちゃの山」のため。docs/battle2.md の 6）
// 当たり（groundAt など）を 1.2m ごとに調べて、立てる所（点）と、となりへ行けるか（歩く・跳ぶ・下りる・はね台）を表にする。舞台ごとに1回だけ作る。
// 舞台の形を変えても、この表は自動で変わる（手で道を書かない）
//   make() → { find(自分の場所, 行き先) 道の点の一覧, clear(a, b) まっすぐ歩いて行けるか, near(場所) いちばん近い点 }
window.NavKit = K => {
  const { V3, groundAt, ceilAt, insideSolid, pushOut, fenceIn, hit, A, G, JUMP } = K, hyp = Math.hypot, ST = 1.2, N = Math.ceil(A / ST), v = V3();
  function make() {
    const cells = new Map(), nodes = [], key = (i, j) => (i + 99) * 512 + j + 99;
    const ok = (x, z, y) => ceilAt(x, z, y) - y >= 1.6 && !insideSolid({ x, y: y + .5, z }) && !insideSolid({ x, y: y + 1.2, z });
    for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
      let y = 30; for (let n = 0; n < 9; n++) {
        const g = groundAt(i * ST, j * ST, y), h = hit(); y = g - .42;
        if (!(h && h.slide)) { v.set(i * ST, g, j * ST); fenceIn(v, .6); pushOut(v, .5, g, 1.6); const g2 = groundAt(v.x, v.z, g), c = hit(); if (!(c && c.slide) && Math.abs(g2 - g) < .4 && hyp(v.x - i * ST, v.z - j * ST) < .75 && !fenceIn(v.clone(), .5) && ok(v.x, v.z, g2)) {
          let flat = 0; for (const [a, b] of [[.4, 0], [-.4, 0], [0, .4], [0, -.4]]) if (Math.abs(groundAt(v.x + a, v.z + b, g2 + .3) - g2) < .45) flat++;
          const L = cells.get(key(i, j)) || []; if (flat > 2 && !L.some(k => Math.abs(nodes[k].y - g2) < .4)) { L.push(nodes.length); cells.set(key(i, j), L); nodes.push({ id: nodes.length, x: v.x, y: g2, z: v.z, i, j, e: [], pad: c && c.bounce || 0 }); }
        } }
        if (g <= 0) break;
      }
    }
    // a から b へ：0 行けない・1 歩く・2 跳ぶ・3 下りる
    function step(a, b) {
      const d = hyp(b.x - a.x, b.z - a.z), n = Math.max(2, Math.ceil(d / .25)); let y = a.y, jump = 0, drop = 0;
      for (let i = 1; i <= n; i++) {
        const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; let g = groundAt(x, z, y); const h = hit(); if (h && h.slide) return 0;
        if (insideSolid({ x, y: Math.max(g, y) + .45, z }) || ceilAt(x, z, y) - y < 1.55) { if (jump) return 0; const g1 = groundAt(x, z, y + JUMP - .4); if (g1 <= y + .4 || insideSolid({ x, y: g1 + .5, z }) || ceilAt(x, z, y) - y < 3) return 0; jump = 1; g = g1; }
        if (y - g > .45 && y > b.y + .3) { drop += y - g; } else if (y - g > .45 && y <= b.y + .3) { if (jump) return 0; g = y; }   // 小さいすき間は 勢いでわたる
        y = g;
      }
      return Math.abs(y - b.y) > .5 ? 0 : jump ? 2 : drop > .45 ? 3 : 1;
    }
    for (const a of nodes) {
      if (!a.pad) for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; for (const k of cells.get(key(a.i + di, a.j + dj)) || []) { const b = nodes[k], m = b.y - a.y > 1.6 ? 0 : step(a, b); if (m) a.e.push([k, hyp(b.x - a.x, b.z - a.z) * (m === 1 ? 1 : 1.1) + (m === 2 ? 1.6 : m === 3 ? .5 : 0), m]); } }
      // はね台：ふれると必ずはねるので、歩いて出る道はない。はねて とどく所（空中で横へ動ける長さ）。ふちに引っかからないよう、1m 高く上がれる所だけ
      if (a.pad) { const top = a.pad * a.pad / (2 * G); for (const b of nodes) { const dy = b.y - a.y, d = hyp(b.x - a.x, b.z - a.z); if (dy < 1.5 || dy > top - .7 || d > 6) continue; const T = (a.pad + Math.sqrt(a.pad * a.pad - 2 * G * dy)) / G; if (d < T * 4.6 && d > .8) a.e.push([b.id, d + 1.2, 4]); } }
    }
    const near = (p, up = 1.3) => { const i = Math.round(p.x / ST), j = Math.round(p.z / ST); let best = null, bs = 1e9; for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) for (const k of cells.get(key(i + di, j + dj)) || []) { const n = nodes[k], dy = p.y - n.y; if (dy < -.9) continue; const s = hyp(n.x - p.x, n.z - p.z) + Math.abs(dy) * (dy > up ? 1.2 : .9); if (s < bs) { bs = s; best = n; } } return best; };
    // いちばん短い道（A*）。no：使わない動き（弱いCPUは はね台を使わない など）
    const gs = new Float32Array(nodes.length), from = new Int32Array(nodes.length), how = new Uint8Array(nodes.length), seen = new Uint32Array(nodes.length); let stamp = 0;
    function find(p, q, no) {
      const a = near(p), b = near(q); if (!a || !b) return null; stamp++; const H = [], f = n => hyp(n.x - b.x, n.z - b.z) * .9 + Math.abs(n.y - b.y) * .5;
      const push = (id, s) => { H.push([s, id]); let i = H.length - 1; while (i) { const m = (i - 1) >> 1; if (H[m][0] <= H[i][0]) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return r; };
      gs[a.id] = 0; from[a.id] = -1; how[a.id] = 1; seen[a.id] = stamp; push(a.id, f(a));
      while (H.length) { const [s, id] = pop(), n = nodes[id]; if (id === b.id) { const L = []; for (let k = id; k >= 0; k = from[k]) L.push({ n: nodes[k], m: how[k] }); return L.reverse(); } if (s > gs[id] + f(n) + 1e-3) continue; for (const [k, c, m] of n.e) { if (m === no) continue; const g = gs[id] + c; if (seen[k] !== stamp || g < gs[k] - 1e-4) { seen[k] = stamp; gs[k] = g; from[k] = id; how[k] = m; push(k, g + f(nodes[k])); } } }
      return null;
    }
    // まっすぐ歩いて行けるか（段差・壁・落ちる所がない）
    function clear(a, b) { const d = hyp(b.x - a.x, b.z - a.z), n = Math.ceil(d / .4); let y = a.y; for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, g = groundAt(x, z, y), h = hit(); if (h && (h.slide || h.bounce) || y - g > .5 || insideSolid({ x, y: g + .45, z }) || insideSolid({ x, y: g + 1.3, z })) return false; y = g; } return Math.abs(y - b.y) < .8; }
    return { nodes, find, clear, near };
  }
  return { make };
};
