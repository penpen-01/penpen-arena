// 照準（2027-01-01 作者「ロックオンしていない時に、今攻撃したらどこに当たる・撃つ・切るかの印がほしい」）
// ロックしていない間だけ出る。オートロックではない（カメラは動かない）。せってい「照準」で消せる（消しても、ねらい方は同じ）
//  遠い武器（銃・スナイパー・杖・パチンコ・ロケラン）：カメラの向いている方をねらう。印は「今撃った弾が当たる所」＝相手・壁・床。印の近くに相手がいれば、その相手に吸いついて赤くなる（弾もそこへ飛ぶ）
//  近い武器：床に「刃の届く広さ」の弧。ふり向いて切る相手がいれば、その相手に枠が付く。今ふれば当たる距離なら、弧も枠も赤くなる
window.AimKit = K => {
  const { THREE, SHARED, V3, clamp, WT, MOVES, segHit, groundAt, hitList, ally, aimOk, midOf, xr, angDiff, toScreen, GIM } = K, { sin, cos, tan, atan2, abs, hypot, max, min, PI } = Math;
  // dead 上下のねらいの遊び（ふだんのカメラの傾きから この分までは水平に撃つ）・up/dn 上下の限り・y0 ねらいの線の高さ・w 角度とのちがいと近さの重み・keep 今の相手を少しひいき（行ったり来たりしない）
  const N = { dead: .1, up: .55, dn: -.5, y0: .95, ang: 12, len: .3, keep: .8, far: .09 };
  const shoots = h => !!h && !!(h.shot || h.rkt || h.orb || h.mb), man = f => f === K.player() && f.manual && !K.menu();
  const aimed = f => man(f) && !!WT[f.wt].ranged && !f.inAim;   // 遠い武器を、ロックせずに自分で動かしている
  const sees = (o, t) => [.85, 1.35].some(h => { const q = V3(t.pos.x, midOf(t, h), t.pos.z).sub(o), L = q.length(); return L < .3 || segHit(o, q.multiplyScalar(1 / L), L) > L - xr(t) - .25; });
  let last = null;
  // 今撃ったら どこへ飛ぶか。T 相手（いなければ null）・p 当たる所・dir 向き（ねらいの線）・yaw 体の向き・far 印の先の相手が遠すぎる
  function solve(f) {
    const W = WT[f.wt], C = K.cam(), cp = K.camera.position, o = V3(f.pos.x, f.pos.y + N.y0, f.pos.z), R = W.aim, RB = min(R, K.reach(f)), F = K.camera.getWorldDirection(V3(0, 0, 1)).setY(0).normalize(), al = (o.x - cp.x) * F.x + (o.z - cp.z) * F.z;
    const q = K.pitch - C.pitch, pt = clamp(abs(q) < N.dead ? 0 : q - Math.sign(q) * N.dead, N.dn, N.up), P = V3(cp.x + F.x * (al + RB), o.y + tan(pt) * RB, cp.z + F.z * (al + RB)), y0 = atan2(P.x - o.x, P.z - o.z);
    let T = null, bs = 1e9, far = false;
    const look = (yaw, scr) => { for (const t of hitList()) {
      if (t === f || !t.alive || ally(t, f) || !aimOk(t)) continue; const dx = t.pos.x - o.x, dz = t.pos.z - o.z, L = hypot(dx, dz), a = abs(angDiff(yaw, atan2(dx, dz))); if (a > W.cone) continue;
      if (L - xr(t) > R) { if (a < N.far) far = true; continue; } if (scr && !toScreen(V3(t.pos.x, midOf(t, .85), t.pos.z)).in) continue; const s = a * N.ang + L * N.len - (t === last ? N.keep : 0); if (s < bs && sees(o, t)) { bs = s; T = t; } } };
    look(y0, false); if (!T && f.inMv) look(atan2(f.inMv.x, f.inMv.z), true);   // 印のまわりにいなければ、スティックを倒している方の（画面に見えている）相手
    T = GIM.lure(f, T) || T; last = T;
    if (T) { const p = V3(T.pos.x, midOf(T, .85), T.pos.z), d = p.clone().sub(o); return { T, p, dir: d.clone().normalize(), yaw: atan2(d.x, d.z), far: hypot(d.x, d.z) - xr(T) - .5 > RB }; }   // far：弾がとどかない
    const M = MOVES[f.wt], ja = !f.ground && M && M.ja && M.ja.hits[0].down, d = ja ? V3(sin(y0), -ja, cos(y0)).normalize() : P.sub(o).normalize(), g = f.wt === 'sling' && !ja ? K.drop(f) : null; let p;
    if (g) { if (!pt) d.setY(.04).normalize(); const v = d.clone().multiplyScalar(g[0]); p = o.clone(); const a = V3(0, 0, 0); for (let t = 0; t < g[2]; t += .04) { a.copy(p); p.addScaledVector(v, .04); v.y -= g[1] * .04; const s = p.clone().sub(a), L = s.length(), h = segHit(a, s.multiplyScalar(1 / L), L); if (h < L) { p.copy(a).addScaledVector(s, h); break; } if (p.y < groundAt(p.x, p.z, a.y) + .05) { p.y = groundAt(p.x, p.z, a.y) + .05; break; } } }
    else { let L = segHit(o, d, RB); if (d.y < 0) L = min(L, (o.y - .03) / -d.y); p = o.clone().addScaledVector(d, L); }
    return { T: null, p, dir: d, yaw: y0, far };
  }
  // 撃つ瞬間（銃口 o から）。ねらいを今の印に合わせなおして、弾の向きを返す（相手がいる時は null＝今までどおり相手の体へ）
  function shot(f, o) { if (!f.aimQ || !aimed(f)) return null; const q = solve(f); f.aimF = q.T; f.yaw = q.yaw; if (q.T) return null; if (f.wt === 'sling') return q.dir; const d = q.p.clone().sub(o); return d.length() > 1.2 && d.x * q.dir.x + d.z * q.dir.z > .6 ? d.normalize() : q.dir; }
  // 近い武器：次の一ふりの届く広さと、ふり向いて切る相手
  function melee(f) {
    const M = MOVES[f.wt]; if (!M || !M.a1) return null; const m = f.state === 'attack' ? f.mvD() : null, mv = f.ground ? (m && m.next && M[m.next]) || M.a1 : M.ja || M.a1, h = mv.hits[0]; if (shoots(h)) return null;
    let go = 0; for (const [a, b, v] of mv.go || []) go += v * max(0, min(b, h.t) - a); const R = (h.r || 2) + .4 + go * .9, k = f.aimF, a = f.autoAim((h.r || 2) + 1.6, f.inMv), T = a ? f.aimF : null; f.aimF = k;
    const d = a || f.inMv || f.fwd(); return { T, R, arc: h.arc || 90, yaw: atan2(d.x, d.z), hot: !!T && hypot(T.pos.x - f.pos.x, T.pos.z - f.pos.z) - xr(T) <= R && T.pos.y - f.pos.y < 1.9 && f.pos.y - T.pos.y < 2.2 };
  }
  // ---------- 見た目 ----------
  const INK = 0x14213d, arcs = {}; let fan = null, mat = null, op = .28;
  // 床の弧：紺のふち＋中の色（明るい床でも見える）。両はしに短い線
  function arcGeo(R, deg, hot) {
    const key = `${R.toFixed(1)}|${deg}|${hot ? 1 : 0}`; if (arcs[key]) return arcs[key]; const pos = [], col = [], idx = [], c = [new THREE.Color(INK), new THREE.Color(hot ? 0xff3a22 : 0xffffff)], A = deg * PI / 360, n = max(10, Math.round(deg / 7)), full = deg >= 359;
    const quad = (p, q) => { const i = pos.length / 3; for (const v of p) { pos.push(v[0], v[2] || 0, v[1]); col.push(q.r, q.g, q.b); } idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); }, at = (r, a) => [sin(a) * r, cos(a) * r];
    const band = (r0, r1, q, y) => { for (let i = 0; i < n; i++) { const a = -A + 2 * A * i / n, b = -A + 2 * A * (i + 1) / n; quad([[...at(r0, a), y], [...at(r1, a), y], [...at(r0, b), y], [...at(r1, b), y]], q); } };
    band(R - .2, R + .03, c[0], 0); band(R - .155, R - .015, c[1], .006);
    if (!full) for (const s of [-1, 1]) for (const [w, r0, q, y] of [[.07, R * .66, c[0], 0], [.035, R * .66 + .035, c[1], .006]]) { const a = s * A, u = at(1, a), v = [u[1], -u[0]]; quad([[u[0] * r0 - v[0] * w, u[1] * r0 - v[1] * w, y], [u[0] * (R - .05) - v[0] * w, u[1] * (R - .05) - v[1] * w, y], [u[0] * r0 + v[0] * w, u[1] * r0 + v[1] * w, y], [u[0] * (R - .05) + v[0] * w, u[1] * (R - .05) + v[1] * w, y]], q); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); SHARED.add(g); return arcs[key] = g;
  }
  // 画面の印（武器ごとの形）：紺の太い線の上に、色の線
  const SHAPE = { gun: 'M30 8v11M30 41v11M8 30h11M41 30h11', snipe: 'M30 2v14M30 44v14M2 30h14M44 30h14', staff: 'M30 9l4 7h-8zM30 51l4-7h-8zM9 30l7 4v-8zM51 30l-7 4v-8z', sling: 'M16 19l-6 11 6 11M44 19l6 11-6 11M25 46l5 5 5-5', rocket: 'M12 20v-8h8M48 20v-8h-8M12 40v8h8M48 40v8h-8M30 21v4M30 35v4M21 30h4M35 30h4', near: 'M13 22v-9h9M47 22v-9h-9M13 38v9h9M47 38v9h-9' };
  const el = document.createElement('div'); el.id = 'aim'; el.innerHTML = '<svg viewBox="0 0 60 60"><circle class="s" cx="30" cy="30" r="0"/><g><path class="o"/><path class="i"/></g><circle class="d" cx="30" cy="30" r="2.6"/></svg>';
  const ring = el.querySelector('.s'), po = el.querySelectorAll('path'), dot = el.querySelector('.d'); let shape = '', off = [0, 0], was = null, wasT = null; K.box.append(el);
  const hide = () => { if (el.style.display !== 'none') el.style.display = 'none'; was = null; }; hide();
  const A = { N, solve, melee, aimed, shot, q: null,
    tick(dt) {
      const f = K.player(), ok = K.on() && f && f.alive && !K.menu() && f.state !== 'special' && f.state !== 'dead' && f.state !== 'stun' && !f.lad && !f.clb && !f.sld && !f.crawl && !f.hng && !(f.heldT > 0), W = ok && WT[f.wt], far = ok && W.ranged, q = A.q = !ok ? null : far ? solve(f) : melee(f);
      if (fan) fan.visible = false; if (!q) { hide(); return; }
      if (!far) {
        if (!fan) { mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); SHARED.add(mat); fan = new THREE.Mesh(arcGeo(2, 120, false), mat); fan.renderOrder = 2; K.scene.add(fan); }
        if (!fan.parent) K.scene.add(fan); fan.geometry = arcGeo(q.R, q.arc, q.hot); fan.position.set(f.pos.x, groundAt(f.pos.x, f.pos.z, f.pos.y + .3) + .05, f.pos.z); fan.rotation.y = q.yaw; fan.visible = true; { const nr = q.T || hitList().some(t => t !== f && t.alive && !ally(t, f) && hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z) < 8); op += ((q.hot ? .9 : nr ? .7 : .28) - op) * min(1, dt * 8); mat.opacity = op; /* 近くに相手がいない時は うすく */ } if (!q.T) { hide(); return; }
      }
      const s = toScreen(far ? q.p : V3(q.T.pos.x, midOf(q.T, .8), q.T.pos.z)); if (!s.ok) { hide(); return; } const k = far ? f.wt : 'near', hot = far ? !!q.T && !q.far : q.hot;
      // ねらう相手が変わったら、印は前の場所からすばやくすべって移る
      if (was && wasT !== q.T) off = [was[0] - s.x, was[1] - s.y]; else if (!was) off = [0, 0]; const e = Math.exp(-20 * dt); off[0] *= e; off[1] *= e; wasT = q.T; was = [s.x + off[0], s.y + off[1]];
      if (shape !== k) { shape = k; for (const p of po) p.setAttribute('d', SHAPE[k] || SHAPE.gun); dot.style.display = k === 'near' ? 'none' : ''; }
      const M = MOVES[f.wt], h = far && M && (M[f.ground ? 'a1' : 'ja'] || M.a1).hits[0], sp = h && h.spr && f.state !== 'charge' ? tan(h.spr * .8) / tan(K.camera.fov * PI / 360) * K.H() / 2 * 60 / 60 : 0; ring.setAttribute('r', sp.toFixed(0));   // スコープなしのスナイパー：弾がばらける広さの輪
      el.className = (hot ? 'hot' : '') + (q.far ? ' far' : ''); el.style.display = 'block'; el.style.transform = `translate(${was[0].toFixed(1)}px,${was[1].toFixed(1)}px)`;
    } };
  return A;
};
