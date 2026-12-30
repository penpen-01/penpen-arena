// 1人用の部屋全体から「同じ所に、色のちがう面が重なってちらつく所」を探す（2026-12-31）。約30秒
// 同じ向き・同じ高さ（2mm 以内。奥行きの細かさは 60m 先で約 2mm）で重なる面の組を、面ごとの 2m のマス目で探す。上に物がかぶさって見えない所は数えない。
// argv：数（出す件数。なければ 25）
const room = require('./solo-room.js'), show = +process.argv[2] || 25;

room(async (page, ok) => {
  const r = await page.evaluate(deep => {
    const G = PenGame, T = G.THREE; __start(64, 18); const root = G.solo.root; G.enemy.clear(); __step(3); __loot().items.length = 0; __step(1);
    // 近くだけ描く物も出す（遠くの形の代わりになる物は のぞく）
    const skip = /^(doll-far|loot|coins|beam|marble|warning|glint|.*-far)$/, foe = new Set(); for (const e of G.enemy.list) e.mesh?.traverse(m => foe.add(m)); for (const g of root.children) if (!/^$|loot/.test(g.name)) g.visible = true; G.player.p.root.traverse(m => foe.add(m));
    root.updateMatrixWorld(true); const V = [], N = [], C = [], D = [], M = [], X = new T.Matrix4(), Q = new T.Matrix4(), c = new T.Color(), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), n = new T.Vector3(), u = new T.Vector3();
    root.traverse(m => {
      if (!m.isMesh || m.userData.ol || foe.has(m) || skip.test(m.name) || /laser|mark|glow|beam|wave/.test(m.name)) return; for (let q = m; q; q = q.parent) if (!q.visible || skip.test(q.name)) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material; if (mat.transparent && mat.depthWrite === false) return; if (mat.side === T.BackSide || mat.polygonOffset) return;
      const g = m.geometry, I = g.index?.array, P = g.attributes.position, K = g.attributes.tcol || g.attributes.color, cnt = I ? I.length : P.count; let name = m.name, q = m; while (!name && q.parent && q !== root) { q = q.parent; name = q.name; } let top = m; while (top.parent && top.parent !== root) top = top.parent; name = (top.name || '?') + '/' + (name || '?');
      for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) { if (m.isInstancedMesh) { m.getMatrixAt(k, Q); X.multiplyMatrices(m.matrixWorld, Q); } else X.copy(m.matrixWorld); if (m.isInstancedMesh && m.instanceColor) m.getColorAt(k, c); else c.copy(mat.color || c.set(0xffffff));
        for (let i = 0; i < cnt; i += 3) { const i0 = I ? I[i] : i, i1 = I ? I[i + 1] : i + 1, i2 = I ? I[i + 2] : i + 2; a.fromBufferAttribute(P, i0).applyMatrix4(X); b.fromBufferAttribute(P, i1).applyMatrix4(X); d.fromBufferAttribute(P, i2).applyMatrix4(X); n.subVectors(b, a).cross(u.subVectors(d, a)); if (n.length() < .02) continue; n.normalize();
          V.push([a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z]); N.push([n.x, n.y, n.z]); C.push(K ? [K.getX(i0) * c.r, K.getY(i0) * c.g, K.getZ(i0) * c.b] : [c.r, c.g, c.b]); D.push(n.dot(a)); M.push(name + (mat.map ? '*' : '') + (m.isInstancedMesh ? '#' : '') + new T.Color(...C[C.length - 1]).getHexString()); } }
    });
    // 面（向きと高さ）× 2m のマス目
    const cells = new Map(), flat = [], S = 2, G3 = new Map();
    for (let i = 0; i < V.length; i++) { const [nx, ny, nz] = N[i], v = V[i], s = Math.abs(nx) < .9 ? [0, nz, -ny] : [-nz, 0, nx], l = Math.hypot(...s), ux = s[0] / l, uy = s[1] / l, uz = s[2] / l, wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux, on = v => [0, 3, 6].map(e => [v[e] * ux + v[e + 1] * uy + v[e + 2] * uz, v[e] * wx + v[e + 1] * wy + v[e + 2] * wz]), f = on(v); flat.push([f, on]);
      const base = N[i].map(q => Math.round(q * 40)).join(), x0 = Math.floor(Math.min(f[0][0], f[1][0], f[2][0]) / S), x1 = Math.floor(Math.max(f[0][0], f[1][0], f[2][0]) / S), y0 = Math.floor(Math.min(f[0][1], f[1][1], f[2][1]) / S), y1 = Math.floor(Math.max(f[0][1], f[1][1], f[2][1]) / S); if ((x1 - x0) * (y1 - y0) > 900) { continue; }
      for (const o of [0, 1]) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const key = base + ':' + (Math.floor(D[i] / .02) + o) + ':' + x + ':' + y; let L = cells.get(key); if (!L) cells.set(key, L = []); L.push(i); }
      const lo = [0, 1, 2].map(k => Math.floor(Math.min(v[k], v[k + 3], v[k + 6]) / 3)), hi = [0, 1, 2].map(k => Math.floor(Math.max(v[k], v[k + 3], v[k + 6]) / 3)); if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) < 700) for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const key = x + ',' + y + ',' + z; let L = G3.get(key); if (!L) G3.set(key, L = []); L.push(i); } }
    const area = P => P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + (p[0] * q[1] - p[1] * q[0]) / 2; }, 0), clip = (P, A, B) => { const o = [], s = q => (B[0] - A[0]) * (q[1] - A[1]) - (B[1] - A[1]) * (q[0] - A[0]); P.forEach((p, i) => { const q = P[(i + 1) % P.length], e = s(p), g = s(q); if (e >= 0) o.push(p); if (e * g < 0) { const t = e / (e - g); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); return o; };
    const done = new Set(), spots = [], ray = new T.Ray(), hit = new T.Vector3();
    for (const L of cells.values()) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i], B = L[j]; if (Math.abs(C[A][0] - C[B][0]) + Math.abs(C[A][1] - C[B][1]) + Math.abs(C[A][2] - C[B][2]) < .06 && M[A].replace(/[0-9a-f]{6}$/, '') === M[B].replace(/[0-9a-f]{6}$/, '')) continue; if (Math.abs(D[A] - D[B]) > .02 || N[A][0] * N[B][0] + N[A][1] * N[B][1] + N[A][2] * N[B][2] < .9998) continue;
      const key = A < B ? A * 1e6 + B : B * 1e6 + A; if (done.has(key)) continue; done.add(key); let a2 = flat[A][0], b2 = flat[A][1](V[B]);   // どちらも A の面の上で くらべる
       if (area(a2) < 0) a2 = [...a2].reverse(); if (area(b2) < 0) b2 = [...b2].reverse(); let P = a2; for (let k = 0; k < 3 && P.length; k++) P = clip(P, b2[k], b2[(k + 1) % 3]); const o = P.length > 2 ? area(P) : 0; if (o < .015) continue; let far = 0; for (const p of P) for (const q of P) far = Math.max(far, Math.hypot(p[0] - q[0], p[1] - q[1])); if (o / far < .02) continue;   // はば 2cm 未満の すじは見えない
     
      const [nx, ny, nz] = N[A], s = Math.abs(nx) < .9 ? [0, nz, -ny] : [-nz, 0, nx], l = Math.hypot(...s), uu = s.map(q => q / l), ww = [ny * uu[2] - nz * uu[1], nz * uu[0] - nx * uu[2], nx * uu[1] - ny * uu[0]], f = P.reduce((q, p) => q + p[0], 0) / P.length, g = P.reduce((q, p) => q + p[1], 0) / P.length, m = [0, 1, 2].map(k => uu[k] * f + ww[k] * g + N[A][k] * D[A]); if (m[1] < .004 && ny < -.5) continue; if (Math.abs(N[B][0] * m[0] + N[B][1] * m[1] + N[B][2] * m[2] - D[B]) > .002) continue;   // その場所での面と面のすき間
      // 上に物がかぶさっている（同じ所の 0.5m 以内に、外向きの面）・ほかの物の中なら見えない
      ray.origin.set(m[0] + nx * .012, m[1] + ny * .012, m[2] + nz * .012); ray.direction.set(nx, ny, nz); let hid = ny < -.5 && m[1] < .3; const near = new Set(); for (let t = 0; t <= 45; t += 1.4) (G3.get([0, 1, 2].map(k => Math.floor((m[k] + N[A][k] * t) / 3)).join()) || []).forEach(q => near.add(q));
      // 外へのばした線が、物から「出る」面と「入る」面の数の差：0 より多ければ、何かの中
      let sum = 0; for (const t of near) { if (t === A || t === B) continue; const q = N[t][0] * nx + N[t][1] * ny + N[t][2] * nz; if (Math.abs(q) < .02) continue; const v = V[t]; a.set(v[0], v[1], v[2]); b.set(v[3], v[4], v[5]); d.set(v[6], v[7], v[8]); if (ray.intersectTriangle(a, b, d, false, hit)) { if (q < 0 && hit.y < .02) continue; if (q < 0 && Math.hypot(hit.x - m[0], hit.y - m[1], hit.z - m[2]) < .07) { hid = true; break; } sum += Math.sign(q); } }
      if (sum > 0) hid = true;
      if (hid) continue; spots.push([o, m, N[A], M[A], M[B], A, B]); }
    const out = new Map(); for (const [o, m, n2, p, q, A1, B1] of spots) { const key = [p, q].sort().join(' × ') + ' ' + [Math.round(m[0] / 3), Math.round(m[1] / 3), Math.round(m[2] / 3)] + n2.map(z => Math.round(z)); const e = out.get(key); if (e) { e.o += o; e.k++; } else out.set(key, { o, k: 1, m: m.map(z => +z.toFixed(2)), i: [A1, B1].map(z => V[z].map(e => +e.toFixed(2)).join(" ")).join(" | "), n: n2.map(z => +z.toFixed(1)).join(), p: [p, q].sort().join(' × ') }); }
    return { tri: V.length, list: [...out.values()].sort((x, y) => y.o - x.o).map(e => `${e.o.toFixed(2)}m² ${e.k}組 (${e.m}) 向き ${e.n} ${e.p}` + (deep ? "  " + e.i : "")) };
  }, process.argv[3] === "deep");
  ok(r.tri > 50000 && !r.list.length, `部屋全体で、面が重なってちらつく所がない（面 ${r.tri}）`, r.list.length); for (const l of r.list.slice(0, show)) console.log('   ' + l);
});
