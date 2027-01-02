// ペンペン ジオラマバトルアリーナ：対戦の舞台 2 番「おもちゃの山」（2027-01-02。docs/battle2.md の 6。作者が案Bをえらんだ）
// stage.js の道具（X）を使う。四角い広場をやめて、高さ 8.3m の山を1つ置く。180度まわすと同じ形（どの始まりの場所でも公平）
//   みぞの底 0 ・草地 1.3 ・オレンジの段 3.6 ・黄色の段 5.9 ・頂上 8.3
//   場所は「角度 t（度）と まん中からの長さ r」で決める。道は t=0 から 150 まで、山のまわりを回りながら登る（もう1本は 180 度むこう）
//   段のふちは、道がとなりを通る間は 道の内がわと同じ線（だから、道の高さが段と同じになる所で、段へ歩いて移れる）
window.StageKit2 = X => {
  const { T, V3, K, C, mix, lit, rbox, cyl, ball, lathe, tor, starS, bag, put, mesh, split, at, STD, tools, room, woodMap, clamp } = X, PI = Math.PI, RAD = PI / 180;
  const Y = { g: 1.3, a: 3.6, b: 5.9, c: 8.3 }, F0 = -98.667, TE = 150, RW = 3, LIP = .75, LT = .3, TUN = 96, TW = 2, CH = 3.6, CEIL = 3.2, DOME = 5.3;
  // ----- 線（角度 → 長さ）。180 度で同じ形 -----
  const dir = t => [Math.cos((t + F0) * RAD), Math.sin((t + F0) * RAD)], P = (t, r) => { const d = dir(t); return [d[0] * r, d[1] * r]; }, tOf = (x, z) => ((Math.atan2(z, x) / RAD - F0) % 360 + 360) % 360;
  const Ri = t => 11 - 7.2 * t / TE, H = t => Y.g + (Y.c - Y.g) * t / TE, TA = TE * 2.3 / 7, TB = TE * 4.6 / 7;   // Ri 道の内がわ・H 道の高さ・TA 道がオレンジの段と同じ高さになる角度・TB 黄色の段と同じ
  // なめらかにつなぐ（行きすぎない3次の線）
  function spl(pts) {
    const n = pts.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return t => { let i = 0; while (i < n - 2 && t > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], u = clamp((t - pts[i][0]) / h, 0, 1), a = u * u, b = a * u; return (2 * b - 3 * a + 1) * pts[i][1] + (b - 2 * a + u) * h * m[i] + (3 * a - 2 * b) * pts[i + 1][1] + (b - a) * h * m[i + 1]; };
  }
  const per = (f, t0) => t => f(((t - t0) % 180 + 180) % 180 + t0);
  const sA = spl([[TA, Ri(TA)], [58, 9.1], [68, 9.9], [78, 10.5], [95, 10.9], [118, 11.4], [140, 11.7], [160, 11.5], [172, 11.2], [180, 11]]), sB = spl([[TB, Ri(TB)], [115, 6.15], [135, 6.6], [150, 7], [170, 7.1], [195, 7.1], [212, 7.3], [222, 7.8], [180 + TA, Ri(TA)]]), sC = spl([[TE, Ri(TE)], [160, 3.9], [180, 3.95], [205, 4], [230, 4.15], [250, 4.6], [266, 5.3], [180 + TB, Ri(TB)]]);
  const Ra = per(t => t <= TA ? Ri(t) : sA(t), 0), Rb = per(t => t <= TB ? Ri(t) : sB(t), TA), Rc = per(t => t <= TE ? Ri(t) : sC(t), TB);   // オレンジ・黄色・頂上のふち
  const sM = spl([[-20, 14.2], [0, 14.35], [20, 13.8], [45, 13.3], [70, 13.2], [95, 13.2], [120, 13.4], [145, 13.7], [160, 14.2]]), Mi = per(t => sM(t), -20), Mo = t => Mi(t) + 2.7, Ro = t => 20.5 + .75 * Math.cos(8 * (t - 17) * RAD);   // みぞの内がわ・外がわ・草地の外のふち（花の形）
  const BR = []; for (let q = 0; q < 2; q++) for (const t of [0, 10, 20, 30, 40, 45, TA, 55, 62, 70, 78, 84, 90, TB, 106, 114, 122, 130, 140, 150, 160, 170]) BR.push(t + q * 180); BR.push(360);
  const FT = []; for (let t = 0; t < 360; t += 2.5) FT.push(t); for (const q of [0, 180]) FT.push(q + TA, q + TB); FT.sort((a, b) => a - b); FT.push(360);

  // ----- 多角形を切る（出っぱった形どうし） -----
  const cw = Q => { let a = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; a += p[0] * q[1] - q[0] * p[1]; } return a < 0 ? Q.slice().reverse() : Q; }, area = Q => { let a = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
  function half(Q, nx, nz, e, inside) { const o = [], f = p => (nx * p[0] + nz * p[1] - e) * (inside ? -1 : 1); for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], u = f(a), v = f(b); if (u >= 0) o.push(a); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const k = u / (u - v); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } } return o.length > 2 && area(o) > 1e-3 ? o : null; }
  function cut(list, hole) {   // hole を くりぬく → { out 残り, in くりぬいた分 }
    const Hh = cw(hole), out = [], inn = []; for (const Q0 of list) { let Q = Q0; for (let i = 0; i < Hh.length && Q; i++) { const p = Hh[i], q = Hh[(i + 1) % Hh.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l, e = nx * p[0] + nz * p[1], o = half(Q, nx, nz, e, false); if (o) out.push(o); Q = half(Q, nx, nz, e, true); } if (Q) inn.push(Q); } return { out, in: inn };
  }
  const sect = (t0, t1, a, b) => [P(t0, a(t0)), P(t0, b(t0)), P(t1, b(t1)), P(t1, a(t1))], k = c => () => c;
  const U = dir(TUN), N = [-U[1], U[0]], tun = (d, s) => [U[0] * d + N[0] * s, U[1] * d + N[1] * s], STRIP = [tun(-17, -TW), tun(17, -TW), tun(17, TW), tun(-17, TW)], ROOM = Array.from({ length: 16 }, (_, i) => P(TUN + 11.25 + i * 22.5, CH / Math.cos(PI / 16)));

  function mount() {
    const G = tools('stage-mount'), { B, cols, root, solid, round, plane, cell, dec, around, cube, decT } = G, poly = o => { const c = K.makePoly(o); cols.push(c); return c; }; B.turf = bag(); B.inn = bag(); B.glow = bag();
    const WD = (w, h, d, x, y, z, o = {}) => put(B.wood, o.r ? new T.BoxGeometry(w, h, d).translate(0, h / 2, 0) : rbox(w, h, d, .05), o.c || C.wood, x, y, z, o);

    // ===== 当たり：段・みぞ・トンネル =====
    for (let i = 0; i < BR.length - 1; i++) {
      const t0 = BR[i], t1 = BR[i + 1], S = (a, b) => [sect(t0, t1, a, b)], g = cut(cut(S(k(2.2), Mi), STRIP).out, ROOM).out; for (const Q of g) poly({ pts: Q, h: Y.g });
      const a0 = cut(S(k(2.2), Ra), ROOM).out, a1 = cut(a0, STRIP); for (const Q of a1.out) poly({ pts: Q, h: Y.a }); for (const Q of a1.in) poly({ pts: Q, h: Y.a, y0: CEIL });
      const b1 = cut(S(k(1.2), Rb), ROOM); for (const Q of b1.out) poly({ pts: Q, h: Y.b, y0: CEIL }); for (const Q of b1.in) poly({ pts: Q, h: Y.b, y0: DOME });
      poly({ pts: S(k(1.2), Rc)[0], h: Y.c, y0: DOME }); poly({ pts: S(Mo, t => Ro(t) + 1.2)[0], h: Y.g });
    }
    poly({ pts: Array.from({ length: 12 }, (_, i) => P(i * 30, 1.5)), h: Y.c, y0: DOME });
    // 道：5度ごとの板。下は地面（か オレンジの段）までつまっている。外がわに、落ちにくいように ふち
    const base = t => t < 77.9 ? Y.g : Y.a, lipH = t => LIP * Math.min(1, t / 5);
    for (const q of [0, 180]) for (let t = 0; t < TE; t += 5) {
      const t1 = t + 5, a = P(t, Ri(t) + RW / 2), b = P(t1, Ri(t1) + RW / 2), dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, dh = H(t1) - H(t), sg = q ? -1 : 1, L = (o = 0) => { const gx = dh * dx / l2, gz = dh * dz / l2, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; return [(H(t) + H(t1)) / 2 + o - gx * mx - gz * mz, gx * sg, gz * sg]; };
      const w = s => s.map(p => [p[0] * sg, p[1] * sg]); poly({ pts: w(sect(t, t1, t => Ri(t) - .02, t => Ri(t) + RW)), plane: L(), y0: base(t) }); poly({ pts: w(sect(t, t1, t => Ri(t) + RW - LT, t => Ri(t) + RW)), plane: L((lipH(t) + lipH(t1)) / 2), y0: base(t), see: true });
    }
    for (const q of [0, 180]) poly({ pts: [P(q + TE, 4.7), P(q + TE, Ri(TE) + RW), P(q + TE + 2.6, Ri(TE) + RW), P(q + TE + 3.7, 4.7)], h: Y.c + LIP, y0: Y.b, see: true });   // 道の終わりの ふち（ここで頂上へ曲がる）

    // ===== 見た目の道具 =====
    const nrm = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l); }, tc = new T.Color(), DU = cell('*dot'), du = (DU[0] + DU[2]) / 2, dv = (DU[1] + DU[3]) / 2;
    function tri(b, a, c, d, na, nc, nd, col, ks) { tc.set(col); const dd = b === B.dec; [[a, na, 0], [c, nc, 1], [d, nd, 2]].forEach(([p, n, i]) => { const q = ks ? ks[i] : 1; b.p.push(p[0], p[1], p[2]); b.n.push(n[0], n[1], n[2]); if (dd) b.u.push(du, dv); else b.u.push(p[0] / 5, p[2] / 5); b.c.push(tc.r * q, tc.g * q, tc.b * q); if (b.sh) b.sh.push(p[0], p[1], p[2]); }); }
    // face：平らな多角形。ref：面の向き（これに合わせて裏返す）
    function face(b, pts, col, ref, ks) { let Q = pts, n = null, K2 = ks; for (let i = 1; i < Q.length - 1; i++) { const m = nrm(Q[0], Q[i], Q[i + 1]); if (m.some(v => v)) { n = m; break; } } if (!n) return; if (n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2] < 0) { Q = Q.slice().reverse(); n = n.map(v => -v); K2 = ks && ks.slice().reverse(); } for (let i = 1; i < Q.length - 1; i++) tri(b, Q[0], Q[i], Q[i + 1], n, n, n, col, K2 && [K2[0], K2[i], K2[i + 1]]); }
    // wall：たての壁の帯。f(i) → [x, z]（外向き o）・y0..y1。なめらかな向き
    function band(b, n, f, g, col, o = {}) {   // f(i), g(i)：下の点と上の点 [x, y, z]・o.in 内向き・o.lo 下の暗さ。細い飾りは影を落とさない（軽くするため）
      const sh = b.sh; if (o.up || Math.abs(g(n >> 1)[1] - f(n >> 1)[1]) < .36) b.sh = null;
      const L = [], R = [], M = []; for (let i = 0; i <= n; i++) { L.push(f(i)); R.push(g(i)); } for (let i = 0; i <= n; i++) { const a = L[Math.max(0, i - 1)], c = L[Math.min(n, i + 1)]; let m = nrm(a, c, [R[i][0], R[i][1] + (Math.abs(R[i][1] - L[i][1]) < 1e-5 && Math.hypot(R[i][0] - L[i][0], R[i][2] - L[i][2]) < 1e-5 ? 1 : 0), R[i][2]]); M.push(m); }
      const mid = L[n >> 1], m0 = M[n >> 1], out = o.up ? m0[1] : (m0[0] * mid[0] + m0[2] * mid[2]) * (o.in ? -1 : 1), s = (o.ref ? o.ref[0] * m0[0] + o.ref[1] * m0[1] + o.ref[2] * m0[2] : out) < 0 ? -1 : 1; for (const m of M) for (let j = 0; j < 3; j++) m[j] *= s;
      for (let i = 0; i < n; i++) { if (o.skip && o.skip(i)) continue; const c = typeof col === 'function' ? col(i) : col, lo = o.lo == null ? 1 : o.lo, a = [L[i], M[i], lo], e = [L[i + 1], M[i + 1], lo], f2 = [R[i], M[i], 1], h = [R[i + 1], M[i + 1], 1]; for (const q of s > 0 ? [[a, e, h], [a, h, f2]] : [[a, h, e], [a, f2, h]]) tri(b, q[0][0], q[1][0], q[2][0], q[0][1], q[1][1], q[2][1], c, [q[0][2], q[1][2], q[2][2]]); }
      b.sh = sh;
    }
    const nF = FT.length - 1, up3 = (q, y) => [q[0], y, q[1]];
    // 段の壁：下から、角の丸いふちまで。col 壁・rim ふち
    const gate = (t, m) => { const p = P(t, Ra(t)); return Math.abs(p[0] * N[0] + p[1] * N[1]) < m; };   // トンネルの口の はばの中か
    const tier = (R, y0, y1, col, rim, lo = .74, skip) => { const e = 0; const at3 = (d, y) => i => up3(P(FT[i], R(FT[i]) + d), y); band(B.matte, nF, at3(0, y0), at3(0, y1 - .3), col, { lo, skip }); band(B.shiny, nF, at3(0, y1 - .3), at3(.07 + e, y1 - .27), rim, { lo: .8 }); band(B.shiny, nF, at3(.07 + e, y1 - .27), at3(.07 + e, y1 - .1), rim); band(B.shiny, nF, at3(.07 + e, y1 - .1), at3(-.03, y1), mix(rim, 0xffffff, .12)); };
    // 上の面：ふちの内がわに、こい帯を1本。holes は くりぬく形
    function cap(R0, R1, y, c1, c2, holes = [], b = B.turf) { for (let i = 0; i < nF; i++) { const t0 = FT[i], t1 = FT[i + 1]; for (const [a, e, c] of [[R0, t => Math.max(R0(t), R1(t) - .72), c1], [t => Math.max(R0(t), R1(t) - .72), t => Math.max(R0(t), R1(t) - .5), c2], [t => Math.max(R0(t), R1(t) - .5), t => R1(t) - .03, c1]]) { let L = [cw(sect(t0, t1, a, e))].filter(q => area(q) > 1e-3); for (const h of holes) L = cut(L, h).out; for (const q of L) face(b, q.map(p => up3(p, y)), c, [0, 1, 0]); } } }

    // ===== 草地とみぞ =====
    const GR = lit(0x86bf68), GR2 = lit(0x6ca954), WA = lit(0x4f9fcb), WA2 = lit(0x7cbfe0);
    cap(t => Math.max(2, Ra(t) - .2), Mi, Y.g, GR, GR2, [STRIP]); cap(t => Mo(t) + .03, Ro, Y.g, GR, GR2);
    for (let i = 0; i < nF; i++) { const t0 = FT[i], t1 = FT[i + 1], Q = (a, b, c) => face(B.turf, sect(t0, t1, a, b).map(p => up3(p, 0)), c, [0, 1, 0]), w = t => 1.35 + .3 * Math.sin(t * 24 * RAD * 1), u = (o, h) => t => Mi(t) + w(t) + o + h; Q(t => Mi(t) - .02, u(-.55, 0), WA); Q(u(-.55, 0), u(-.55, .14), WA2); Q(u(-.55, .14), u(.5, 0), WA); Q(u(.5, 0), u(.5, .14), WA2); Q(u(.5, .14), t => Mo(t) + .02, WA); }   // 青いフェルトの川：波の線2本
    for (const [R, inn] of [[Mi, 0], [Mo, 1]]) { const q = (d, y) => i => up3(P(FT[i], R(FT[i]) + d * (inn ? -1 : 1)), y), sk = { in: inn, skip: i => !inn && Math.abs(((FT[i] - TUN) % 180 + 270) % 180 - 90) < 7.5 }; band(B.matte, nF, q(0, 0), q(0, .95), 0x3f7f52, Object.assign({ lo: .7 }, sk)); band(B.shiny, nF, q(0, .95), q(.05, 1.0), 0xd9c38c, sk); band(B.shiny, nF, q(.05, 1.0), q(.05, 1.22), 0xe7d3a0, sk); band(B.shiny, nF, q(.05, 1.22), q(-.03, 1.3), 0xefdfb4, sk); }
    { const q = (d, y) => i => up3(P(FT[i], Ro(FT[i]) + d), y); band(B.matte, nF, q(0, -2.4), q(0, -.6), 0x3b7f4e, { lo: .6 }); band(B.matte, nF, q(0, -.6), q(.12, -.5), 0x4f9a58); band(B.matte, nF, q(.12, -.5), q(.12, 1.1), 0x6fb95e, { lo: .84 }); band(B.matte, nF, q(.12, 1.1), q(-.03, 1.3), 0x8ccc74); }

    // ===== 段3つ =====
    tier(Ra, Y.g, Y.a, C.org, C.crm, .74, i => gate((FT[i] + FT[i + 1]) / 2, 2.3)); tier(Rb, Y.a, Y.b, 0xe9b233, 0xf6dd96); tier(Rc, Y.b, Y.c, C.red, C.gold, .76);
    cap(t => Rb(t) - .2, Ra, Y.a, lit(0xeb9d54), lit(0xd9843a)); cap(t => Rc(t) - .2, Rb, Y.b, lit(0xeac253), lit(0xd6a532)); cap(k(0), Rc, Y.c, lit(0xe07a66), lit(0xc95442));
    // 段の壁のもよう。(t, y) の点を壁にはる
    const pat = (R, d, L, c, b = B.matte) => face(b, L.map(([t, y]) => up3(P(t, R(t) + d), y)), c, [...up3(dir(L[0][0]), 0)]);
    for (let i = 0; i < 48; i++) { const t = i * 7.5, a = i % 2 ? 1.62 : 3.02, b = i % 2 ? 3.02 : 1.62, w = .55; if (!gate(t + 3.75, 3.1)) pat(Ra, .03, [[t - w, a], [t + w, a], [t + 7.5 + w, b], [t + 7.5 - w, b]], C.crm); if (gate(t, 2.8)) continue; if (i % 2) put(B.shiny, ball(.13, 8, 6), C.gold, ...up3(P(t, Ra(t) + .05), 1.62), { lo: 1, sh: false }); else put(B.shiny, ball(.13, 8, 6), C.gold, ...up3(P(t, Ra(t) + .05), 3.02), { lo: 1, sh: false }); }   // オレンジの段＝たいこの ひも
    const onWall = (R, t, y, ch, s, c, d = .035) => { const p = P(t, R(t) + d), u = dir(t); dec(ch, s, s, c, p[0], y, p[1], { ry: PI / 2 - Math.atan2(u[1], u[0]) }); };
    for (let i = 0; i < 24; i++) { onWall(Rb, i * 15 + 4, 4.65, i % 2 ? '*star' : '*dot', i % 2 ? 1.15 : .7, i % 2 ? 0xfbeebf : 0xc98a1e); }
    for (let i = 0; i < 12; i++) { onWall(Rc, i * 30 + 10, 6.95, '*door', 1.5, 0xf2dca6); onWall(Rc, i * 30 + 10, 6.9, '*door', 1.18, 0x7c2622, .045); }

    // ===== ぐるぐる登る道（2本） =====
    const nR = 60, tR = i => i * TE / nR;
    for (const [q, c] of [[0, C.blu], [180, C.pur]]) {
      const pt = (d, h) => i => { const t = tR(i), p = P(t + q, Ri(t) + d); return [p[0], H(t) + (typeof h === 'function' ? h(t) : h), p[1]]; }, fl = lit(mix(c, 0xffffff, .22)), ed = mix(c, 0xffffff, .34), dk = mix(c, 0x10142a, .18), lp = f => t => lipH(t) * f;
      band(B.turf, nR, pt(-.03, 0), pt(RW - .62, 0), fl, { up: 1 }); band(B.turf, nR, pt(RW - .62, 0), pt(RW - .4, lp(.1)), fl, { up: 1 }); band(B.shiny, nR, pt(RW - .4, lp(.1)), pt(RW - LT, lp(.38)), ed, { in: 1 }); band(B.shiny, nR, pt(RW - LT, lp(.38)), pt(RW - LT, lp(.88)), ed, { in: 1 }); band(B.shiny, nR, pt(RW - LT, lp(.88)), pt(RW - LT + .07, lp(1)), ed, { up: 1 }); band(B.shiny, nR, pt(RW - LT + .07, lp(1)), pt(RW - .07, lp(1)), ed, { up: 1 }); band(B.shiny, nR, pt(RW - .07, lp(1)), pt(RW, lp(.88)), ed, { up: 1 });
      band(B.shiny, nR, i => { const p = pt(RW, 0)(i); p[1] = base(tR(i)) - .02; return p; }, pt(RW, lp(.05)), dk, { lo: .7 }); band(B.shiny, nR, pt(RW, lp(.05)), pt(RW + .05, lp(.1)), ed); band(B.shiny, nR, pt(RW + .05, lp(.1)), pt(RW + .05, lp(.3)), ed); band(B.shiny, nR, pt(RW + .05, lp(.3)), pt(RW, lp(.4)), ed, { up: 1 }); band(B.shiny, nR, pt(RW, lp(.4)), pt(RW, lp(.88)), c);
      // 登る向きの矢じるし
      for (let t = 7; t < TE - 8; t += 10.5) for (const s of [-1, 1]) { const m = Ri(t) + 1.25, v = (dt, d) => { const p = P(t + dt + q, m + d * s - 7.2 * dt / TE); return [p[0], H(t + dt) + .022, p[1]]; }; face(B.dec, [v(3, 0), v(0, .72), v(-1.7, .72), v(1.3, 0)], lit(mix(c, 0xffffff, .62)), [0, 1, 0]); }
      // 外がわの アーチのもよう（高くなるほど大きい）
      for (let t = 16; t < 74; t += 8) { const h = H(t) - Y.g, s = Math.min(1.5, h * .86), p = P(t + q, Ri(t) + RW + .05), u = dir(t + q); dec('*door', s, s, mix(c, 0x080a1c, .5), p[0], Y.g + s / 2 - .02, p[1], { ry: PI / 2 - Math.atan2(u[1], u[0]) }); }
      // 終わりのふち：ここで頂上へ
      { const A4 = [P(q + TE, 4.7), P(q + TE, Ri(TE) + RW), P(q + TE + 2.6, Ri(TE) + RW), P(q + TE + 3.7, 4.7)], y = Y.c + LIP; A4.forEach((p, i) => { const n2 = A4[(i + 1) % 4], m = [(p[0] + n2[0]) / 2 - (A4[0][0] + A4[2][0]) / 2, 0, (p[1] + n2[1]) / 2 - (A4[0][1] + A4[2][1]) / 2]; face(B.shiny, [up3(p, Y.b - .02), up3(n2, Y.b - .02), up3(n2, y), up3(p, y)], i ? dk : ed, m); }); face(B.shiny, A4.map(p => up3(p, y)), ed, [0, 1, 0]); }
      { const a = P(q + TE, Ri(TE)), b = P(q + TE, 4.72), u = dir(q + TE + 90); face(B.shiny, [up3(a, Y.b - .02), up3(b, Y.b - .02), up3(b, Y.c), up3(a, Y.c)], dk, [u[0], 0, u[1]]); }
    }

    // ===== 山をぬけるトンネルと、まん中の ひみつの部屋 =====
    const glow = (c, w, h, col, x, y, z, o = {}) => put(B.glow, plane, col, x, y, z, Object.assign({ lo: 1, uv: cell(c), s: [w, h, 1] }, o)), TF1 = 0x6f8be6, TF2 = 0xa9bcff, TO = lit(0x5f78c8), IN = 0x7488ea, IN2 = 0x5a68c8, j0 = CH * Math.cos(Math.asin(TW / CH));
    for (const s of [1, -1]) {
      const wOut = Ra(TUN + (s > 0 ? 0 : 180)), fw = (x0, x1, y0, y1, c, b = B.inn, sd) => face(b, [up3(tun(s * x0, sd * TW), y0), up3(tun(s * x1, sd * TW), y0), up3(tun(s * x1, sd * TW), y1), up3(tun(s * x0, sd * TW), y1)], c, [-N[0] * sd, 0, -N[1] * sd], [.72, .72, 1, 1]);
      for (const sd of [-1, 1]) {
        const e = t => { let a = 9, b = 16; for (let i = 0; i < 24; i++) { const m = (a + b) / 2, p = tun(s * m, sd * TW), r = Math.hypot(...p); if (r < t(tOf(p[0], p[1]))) a = m; else b = m; } return a; }, xa = e(Ra), xm = e(Mi);
        fw(j0 - .05, xa, 0, 1.3, IN, B.inn, sd); fw(j0 - .05, xa, 1.3, 1.5, C.gold, B.inn, sd); fw(j0 - .05, xa, 1.5, CEIL, IN, B.inn, sd); fw(xa - .02, xm, 0, .95, 0x3f7f52, B.matte, sd); fw(xa - .02, xm, .95, 1.3, 0xe7d3a0, B.shiny, sd);
        for (let i = 0; i < 4; i++) { const p = tun(s * (j0 + 1.1 + i * 1.75), sd * (TW - .03)); glow(i % 2 ? '*moon' : '*star', .8, .8, i % 2 ? 0xe4f0ff : 0xffe98a, p[0], 2.2, p[1], { ry: Math.atan2(-N[0] * sd, -N[1] * sd) }); }
      }
      const fl = (a, b, w, c, y) => face(c === TO ? B.turf : B.inn, [[a, -w], [b, -w], [b, w], [a, w]].map(([d, v]) => up3(tun(s * d, v), y)), c, [0, 1, 0]); const mi = Mi(TUN + (s > 0 ? 0 : 180)); fl(j0 - .4, wOut - .2, TW, TF1, .012); fl(wOut - .2, mi - .12, TW, TO, .012); for (let i = 0; i < 5; i++) fl(j0 + .6 + i * 2, j0 + 1.3 + i * 2, .8, TF2, .024);
      face(B.inn, [[j0 - .1, -TW], [wOut + .3, -TW], [wOut + .3, TW], [j0 - .1, TW]].map(([d, v]) => up3(tun(s * d, v), CEIL)), IN2, [0, -1, 0]);
      // 入口の門：積み木の柱2本と、のった板
      const a = Math.atan2(U[0] * s, U[1] * s), gp = (d, v) => tun(s * d, v); { const d = wOut - .05; for (const sd of [-1, 1]) { const p = gp(d, sd * (TW + .36)); at(p[0], 0, p[1], a, () => { put(B.shiny, rbox(.72, 2.15, .7, .08), sd > 0 ? C.teal : C.grn, 0, Y.g, 0); dec('*star', .5, .5, C.crm, 0, 2.35, .36, {}); solid({ x: 0, z: 0, w: .72, d: .7, h: 3.45, y0: Y.g, see: true }); }); } const p = gp(d + .02, 0); at(p[0], 0, p[1], a, () => { put(B.shiny, rbox(TW * 2 + 1.5, .5, .74, .09), C.yel, 0, CEIL - .06, 0); for (let i = -1; i < 2; i++) dec(['*moon', '*star', '*moon'][i + 1], .5, .5, C.crm, i * 1.2, CEIL + .19, .385); }); }
    }
    { const n = 32, a0 = Math.asin(TW / CH) / RAD, q = (y, d = 0) => i => up3(P(TUN + i * 360 / n, CH - d), y), open = i => Math.abs((((i + .5) * 360 / n) % 180 + 90) % 180 - 90) < a0 - 4; band(B.inn, n, q(0), q(CEIL), IN, { in: 1, lo: .72, skip: open }); band(B.inn, n, q(CEIL), q(DOME), 0x8698f2, { in: 1 }); band(B.shiny, n, q(CEIL - .02, .06), q(CEIL + .22, .06), C.gold, { in: 1 }); 
      face(B.inn, Array.from({ length: n }, (_, i) => up3(P(i * 360 / n, CH + .02), DOME)), IN2, [0, -1, 0]); for (const [r, c, y] of [[CH + .1, TF1, .012], [2.5, TF2, .02], [2.3, 0x9fb2f4, .026], [1.05, 0xffd978, .032]]) face(B.inn, Array.from({ length: n }, (_, i) => up3(P(i * 360 / n, r), y)), c, [0, 1, 0]);
      for (let i = 0; i < 10; i++) { const p = P(i * 36 + 8, 2.5); glow('*star', .6, .6, 0xffe98a, p[0], DOME - .02, p[1], { rx: PI / 2 }); } for (let i = 0; i < 8; i++) { const t = TUN + 52 + (i % 4) * 25.3 + (i > 3 ? 180 : 0); onWallIn(t, 1.7, i % 2 ? '*moon' : '*star', .9); }
      function onWallIn(t, y, ch, s) { const p = P(t, CH - .05), u = dir(t); glow(ch, s, s, ch === '*star' ? 0xffe98a : 0xe4f0ff, p[0], y, p[1], { ry: Math.atan2(-u[0], -u[1]) }); } }

    // 影だけの面：山の上の面は影を落とす形に入れていないので、トンネルの天井の高さに ふたをする（ないと、日の光が中にさしこむ）
    { const Q = Array.from({ length: 36 }, (_, i) => P(i * 10, Ra(i * 10) - .15)), y = CEIL + .05; Q.forEach((p, i) => { const q = Q[(i + 1) % 36]; B.matte.sh.push(0, y, 0, p[0], y, p[1], q[0], y, q[1]); }); }

    // ===== すべり台（頂上から 外の草地へ） =====
    const slides = [];
    for (const q of [0, 180]) {
      const S = K.slider({ pts: [[3.1, 166, 8.38], [4.4, 165, 8.24], [7.6, 161, 6.78], [11.6, 151.5, 4.42], [14.4, 146, 2.72], [16.6, 143.5, 1.62], [18, 143, 1.42]].map(([r, t, y]) => { const p = P(t + q, r); return [p[0], y, p[1]]; }), w: 1.7, wall: .5, thick: .25, guide: true, seg: 1 }); slides.push(S); for (const c of S.cols) cols.push(c);
      const n = Math.round(S.len / .7), fr = i => { const d = S.len * i / n, a = S.at(d); return { p: a, r: [Math.cos(a.yaw), -Math.sin(a.yaw)], f: [Math.sin(a.yaw), Math.cos(a.yaw)] }; }, FR = Array.from({ length: n + 1 }, (_, i) => fr(i)), pt = (u, v) => i => { const { p, r } = FR[i]; return [p.x + r[0] * u, p.y + v, p.z + r[1] * u]; }, 
        // 足の下の高さ（区切りごとに1つ。null は宙にうく所＝みぞの上）
        gy = i => { const a = FR[i].p, b = FR[Math.min(n, i + 1)].p, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, r = Math.hypot(x, z), t = tOf(x, z); return r < Rc(t) ? a.y - .3 : r < Rb(t) + .1 ? Y.b : r < Ra(t) + .1 ? Y.a : r < Mi(t) ? Y.g : r < 15.5 ? null : r < Mo(t) ? 0 : Y.g; },
        bot = (i, j) => { const g = gy(i); return g === null ? FR[j].p.y - .28 : Math.min(g, FR[j].p.y - .22); };
      band(B.turf, n, pt(-.85, 0), pt(.85, 0), lit(0xf0a3bb), { up: 1 }); for (const s of [-1, 1]) { band(B.shiny, n, pt(s * .85, 0), pt(s * .85, .46), C.pnk, { ref: [FR[n >> 1].r[0] * -s, 0, FR[n >> 1].r[1] * -s] }); band(B.shiny, n, pt(s * .85, .46), pt(s * 1.1, .46), 0xf0b0c6, { up: 1 }); for (let i = 0; i < n; i++) { const a = pt(s * 1.1, .46)(i), b = pt(s * 1.1, .46)(i + 1); face(B.shiny, [[a[0], bot(i, i), a[2]], [b[0], bot(i, i + 1), b[2]], b, a], 0xea9ab4, [FR[i].r[0] * s, 0, FR[i].r[1] * s]); } }
      // 足のはしの面と、宙にうく所の下の面
      for (let i = 0; i <= n; i++) {
        const a = i ? bot(i - 1, i) : 99, b = i < n ? bot(i, i) : 99, L = pt(-1.1, 0)(i), M = pt(1.1, 0)(i), f = FR[i].f, u = a > b ? -1 : 1; if (i && i < n && Math.abs(a - b) > .02) { const lo = Math.min(a, b), hi = Math.max(a, b); face(B.shiny, [[L[0], lo, L[2]], [M[0], lo, M[2]], [M[0], hi, M[2]], [L[0], hi, L[2]]], 0xd98aa6, [f[0] * u, 0, f[1] * u]); }
        if (i < n && gy(i) === null) { const c = pt(-1.1, 0)(i + 1), d = pt(1.1, 0)(i + 1); face(B.shiny, [[L[0], b, L[2]], [M[0], b, M[2]], [d[0], bot(i, i + 1), d[2]], [c[0], bot(i, i + 1), c[2]]], 0xd98aa6, [0, -1, 0]); }
      }
      for (let i = 0; i < n; i += 1) { const { p } = FR[i], a = S.at(S.len * i / n), b = S.at(S.len * (i + 1) / n), g0 = gy(i) === null ? p.y - .25 : gy(i); if (i % 2 === 0 && i > 2 && i < n - 2) face(B.dec, [[-.42, -.1], [0, .28], [.42, -.1], [.42, -.28], [0, .1], [-.42, -.28]].map(([u, v]) => { const f = FR[i]; return [p.x + f.r[0] * u + f.f[0] * v, p.y + .03 + S.at(S.len * i / n).dy * v, p.z + f.r[1] * u + f.f[1] * v]; }), lit(0xfbe3ea), [0, 1, 0]); if (g0 < p.y - .3 || g0 === 0) { const f = FR[i], m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: 2.2, d: Math.hypot(b.x - a.x, b.z - a.z) + .1, yaw: Math.atan2(b.x - a.x, b.z - a.z), h: a.y - .1, h1: b.y - .1, y0: g0 }; if (Math.abs(g0 - (p.y - .25)) > .02) cols.push(K.makeCol(m, 1)); } }
      { const e = FR[n], a = pt(-1.1, .46)(n), b = pt(1.1, .46)(n); face(B.shiny, [[a[0], Y.g - .02, a[2]], [b[0], Y.g - .02, b[2]], [b[0], e.p.y, b[2]], [a[0], e.p.y, a[2]]], C.pnk, [e.f[0], 0, e.f[1]]); for (const s of [-1, 1]) { const c = pt(s * .85, 0)(n), d = pt(s * 1.1, 0)(n); face(B.shiny, [c, d, [d[0], d[1] + .46, d[2]], [c[0], c[1] + .46, c[2]]], 0xf0b0c6, [e.f[0], 0, e.f[1]]); } const f0 = FR[0]; face(B.shiny, [pt(-1.1, .46)(0), pt(-.85, .46)(0), pt(-.85, -.1)(0), pt(-1.1, -.1)(0)], 0xf0b0c6, [-f0.f[0], 0, -f0.f[1]]); face(B.shiny, [pt(1.1, .46)(0), pt(.85, .46)(0), pt(.85, -.1)(0), pt(1.1, -.1)(0)], 0xf0b0c6, [-f0.f[0], 0, -f0.f[1]]); }
    }

    // ===== 置く物（半分ずつ） =====
    const pads = [], pl = (t, r, y, fn, turn = 0) => { const p = P(t, r), u = dir(t); at(p[0], y, p[1], PI / 2 - Math.atan2(u[1], u[0]) + turn, fn); };   // +z が外向き・+x は t の小さい方
    const pad = (t, r, y, v) => pl(t, r, y, () => { put(B.shiny, lathe([[1.3, 0], [1.34, .1], [1.3, .24], [1.16, .32], [1.06, .24]], 24), C.teal, 0, 0, 0); for (let i = 0; i < 8; i++) { const a = i * PI / 4; put(B.shiny, ball(.07, 6, 4), C.gold, Math.sin(a) * 1.31, .2, Math.cos(a) * 1.31, { lo: 1, sh: false }); } const p = P(t, r); pads.push({ x: p[0], z: p[1], y, k: 0, v: 0 }); round(0, 0, 1.25, y + .3, { bounce: v, y0: y }); });
    for (const q of [0, 180]) {
      const s = q ? 1 : 0;
      // 低い橋：みぞをこえて、道の入口へ
      pl(q - 13, 15.6, 0, () => {
        const w = 2.1, L1 = 3.3, L2 = 1.35, y = 2.02; for (let i = 0; i < 9; i++) { const z = (i - 4) * .415, c = mix(C.wood, C.woodD, (i % 3) * .2); WD(w, .14, .38, 0, y - .14, z, { c, r: .03 }); } for (const sd of [-1, 1]) { const a = Math.atan((y - Y.g) / L2); for (let i = 0; i < 4; i++) { const u = (i + .5) / 4; WD(w, .14, .36, 0, y - (y - Y.g) * u - .13, sd * (1.87 + u * L2), { c: mix(C.wood, C.woodD, (i % 2) * .25), rx: sd * a, r: .03 }); } for (const e of [-1, 1]) { WD(.14, .2, 3.9, e * (w / 2 - .1), y - .33, 0, { c: C.woodD }); put(B.wood, cyl(.11, .1, .95, 8), C.woodD, e * (w / 2 + .02), y - .35, sd * 1.75); put(B.shiny, ball(.15, 8, 6), C.red, e * (w / 2 + .02), y + .66, sd * 1.75, { lo: .9 }); } }
        solid({ x: 0, z: 0, w, d: 3.75, h: y, y0: y - .32 }); for (const sd of [-1, 1]) solid({ x: 0, z: sd * (1.87 + L2 / 2), w, d: L2, yaw: sd > 0 ? PI : 0, h: Y.g, h1: y, y0: Y.g - .01 }, 1); for (const e of [-1, 1]) put(B.wood, cyl(.035, .035, 3.4, 6), 0xf0dcae, e * (w / 2 + .02), y + .5, -1.7, { rx: PI / 2, lo: 1 });
      });
      // 積み木の塔（外の草地）と、オレンジの段へわたる 高い橋
      pl(q + 121, 18.3, 0, () => cubeAt(2.4, Y.a - Y.g, 2.3, s ? C.blu : C.red, ['A', 'B', 'C', 'ツ'], Y.g)); pl(q + 113.6, 18.35, 0, () => cubeAt(2, 1.15, 2.2, s ? C.org : C.grn, ['1', '2', '3', '4'], Y.g));
      pl(q + 121, (17.15 + 11.3) / 2, 0, () => { const L = 17.2 - 11.25, w = 2, n = 14; for (let i = 0; i < n; i++) WD(w, .14, L / n - .03, 0, Y.a - .12, (i + .5) * L / n - L / 2, { c: mix(C.wood, C.woodD, (i % 3) * .2), r: .03 }); for (const e of [-1, 1]) { WD(.16, .18, L, e * .84, Y.a - .32, 0, { c: C.woodD }); for (let i = 0; i < 4; i++) { const z = (i / 3 - .5) * (L - .5); put(B.wood, cyl(.06, .05, .5, 6), C.woodD, e * .95, Y.a - .02, z); } put(B.wood, cyl(.04, .04, L - .5, 6), 0xf0dcae, e * .95, Y.a + .42, -(L - .5) / 2, { rx: PI / 2, lo: 1 }); } solid({ x: 0, z: 0, w, d: L, h: Y.a, y0: Y.a - .32 }); });
      // はね台：草地 → 道、オレンジの段 → 黄色の段、黄色の段 → 頂上
      pad(q + 72, 11.95, Y.g, 15.6); pad(q + 188, 9.55, Y.a, 12.6); pad(q + 238, 6.05, Y.b, 12.6);
      // かくれる物
      pl(q + 53, 18.9, 0, () => { put(B.shiny, cyl(1.05, 1.05, 1.3, 20), C.teal, 0, Y.g, 0); for (const y of [1.34, 2.5]) put(B.shiny, tor(1.06, .09, 24, 6), C.crm, 0, y, 0, { lo: 1 }); put(B.matte, new T.CircleGeometry(1, 20).rotateX(-PI / 2), lit(0xe8d5a4), 0, 2.612, 0, { lo: 1 }); for (let i = 0; i < 8; i++) { const a = i * PI / 4; dec('*star', .5, .5, C.crm, Math.sin(a) * 1.07, 1.95, Math.cos(a) * 1.07, { ry: a }); } round(0, 0, 1.05, 2.6, { y0: Y.g }); });
      pl(q + 80, 19, 0, () => cubeAt(1.5, 1.4, 1.5, s ? C.grn : C.yel, ['ぺ', 'ん', 'ぺ', 'ん'], Y.g), .3); pl(q + 33, 19.1, 0, () => { put(B.shiny, ball(.95, 18, 12), (p, i) => p.y > .55 || p.y < -.55 ? C.crm : C.yel, 0, Y.g + .92, 0); round(0, 0, .82, Y.g + 1.75, { y0: Y.g }); });
      pl(q + 146, 8.3, 0, () => cubeAt(1.3, 1.2, 1.3, s ? C.pur : C.grn, ['あ', 'い', 'う', 'え'], Y.a), .5); pl(q + 207, 8.6, 0, () => cubeAt(1.3, .9, .6, C.teal, ['*heart', '*heart', '*heart', '*heart'], Y.a), .2); pl(q + 202, 5.35, 0, () => cubeAt(1.5, 1, .55, s ? C.red : C.blu, ['*pips', '*pips', '*pips', '*pips'], Y.b), 1.1);
    }
    function cubeAt(w, h, d, col, ch, y) { cube(w, h, d, col, ch, { y }); solid({ x: 0, z: 0, w, d, h: y + h, y0: y }); }

    // ===== 頂上の かんむり：まん中の段に立つと主役 =====
    { const y = Y.c, n = 36, q = (r, h) => i => up3(P(i * 10, r), y + h); band(B.shiny, n, q(1.78, 0), q(1.72, .34), C.gold, { lo: .84 }); band(B.shiny, n, q(1.72, .34), q(1.62, .36), 0xf3cf6a, { up: 1 }); face(B.turf, Array.from({ length: n }, (_, i) => up3(P(i * 10, 1.63), y + .355)), lit(0xb43a3a), [0, 1, 0]); face(B.turf, Array.from({ length: n }, (_, i) => up3(P(i * 10, 1.1), y + .363)), lit(0xe9bf52), [0, 1, 0]); dec('*star', 1.5, 1.5, lit(0xb43a3a), 0, y + .372, 0, { rx: -PI / 2 });
      poly({ pts: Array.from({ length: 12 }, (_, i) => P(i * 30, 1.74)), h: y + .35, y0: y }); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, x = Math.cos(a) * 1.5, z = Math.sin(a) * 1.5; put(B.shiny, new T.ConeGeometry(.3, 1.2, 4, 1).rotateY(PI / 4).translate(0, .6, 0), C.gold, x, y + .32, z, { ry: PI / 2 - a, s: [1.1, 1, .6], lo: .86 }); put(B.shiny, ball(.17, 10, 7), i % 2 ? C.red : C.blu, x, y + 1.56, z, { lo: .9 }); solid({ x, z, w: .36, d: .3, yaw: PI / 2 - a, h: y + 1.4, y0: y, see: true }); } for (let i = 0; i < 12; i++) { const a = i * PI / 6, c = [C.red, C.teal, C.blu][i % 3]; put(B.shiny, ball(.1, 8, 5), c, Math.cos(a) * 1.76, y + .18, Math.sin(a) * 1.76, { lo: 1, sh: false }); } }

    // ===== 花の形の さく：色えんぴつ色の丸い柱と、2本の横木 =====
    { const n = 48, q = (d, y) => i => up3(P(FT[i], Ro(FT[i]) - .16 + d), y); for (let i = 0; i < n; i++) { const p = P(i * 7.5, Ro(i * 7.5) - .16), c = X.HUE[i % 8]; put(B.shiny, cyl(.14, .14, .68, 8), c, p[0], Y.g, p[1], { lo: .8 }); put(B.shiny, ball(.19, 8, 6), mix(c, 0xffffff, .25), p[0], Y.g + .74, p[1], { lo: .9 }); }
      for (const y of [.18, .46]) { band(B.wood, nF, q(-.05, Y.g + y), q(-.05, Y.g + y + .13), 0xe6c48c, { in: 1 }); band(B.wood, nF, q(.05, Y.g + y), q(.05, Y.g + y + .13), 0xe6c48c); band(B.wood, nF, q(-.05, Y.g + y + .13), q(.05, Y.g + y + .13), 0xf0d4a4, { up: 1 }); } }
    room({ B, plane, around }, -2.4);

    // ===== まとめる =====
    const felt = X.feltMap(), mats = { shiny: STD({ roughness: .42 }), matte: STD({ roughness: .84 }), wood: STD({ roughness: .72, map: woodMap() }), dec: STD({ roughness: .7, map: decT, transparent: true, depthWrite: false, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), turf: STD({ roughness: .95, map: felt }), inn: STD({ roughness: .95, map: felt, emissive: 0x1b2a78, emissiveIntensity: .8 }), glow: STD({ roughness: .8, map: decT, transparent: true, depthWrite: false, alphaTest: .02, emissive: 0xffc850, emissiveMap: decT, emissiveIntensity: .45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), far: STD({ roughness: .8 }) };
    for (const k2 of ['turf', 'inn', 'shiny', 'matte', 'wood', 'far', 'dec', 'glow']) for (const b of k2 === 'shiny' ? split(B[k2]) : [B[k2]]) { const m = mesh(b, mats[k2], { recv: k2 !== 'far' }); if (m) { m.name = 'mount-' + k2; root.add(m); } }
    const pg = (() => { const b = bag(); put(b, new T.CircleGeometry(1.1, 24).rotateX(-PI / 2), lit(0x3f86d8), 0, 0, 0, { lo: 1 }); put(b, new T.RingGeometry(.86, .96, 24).rotateX(-PI / 2), lit(C.crm), 0, .008, 0, { lo: 1 }); put(b, new T.ShapeGeometry(starS(.66, .3)).rotateX(-PI / 2), lit(0xf6c63e), 0, .012, 0, { lo: 1 }); return b; })();
    for (const p of pads) { p.m = mesh(pg, mats.matte); p.m.name = 'mount-pad'; p.m.position.set(p.x, p.y + .295, p.z); root.add(p.m); }
    const on = new Map();
    return { root, cols, pads, slides, enter() { on.clear(); }, leave() { on.clear(); },
      tick(dt) {
        for (const f of K.fighters()) { const y0 = on.get(f), y = f.pos.y; on.set(f, y); if (!f.alive || y0 === undefined) continue; for (const p of pads) if (Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < 1.4 && y0 - p.y > -.1 && y0 - p.y < .7 && y - y0 > .08) { p.v = -7; K.sfx('hane', f, .9); } }
        for (const p of pads) { p.v += (-p.k * 240 - p.v * 7) * dt; p.k += p.v * dt; p.m.position.y = p.y + .295 + Math.max(-.24, p.k * .8); }
      } };
  }
  // 柵の外へ出さない：まん中からの長さで止める。m：余白
  const bound = (p, m) => { const r = Math.hypot(p.x, p.z), e = Ro(tOf(p.x, p.z)) - .25 - m; if (r <= e) return false; p.x *= e / r; p.z *= e / r; return true; };
  const pos = (t, r, y) => { const p = P(t, r); return [+p[0].toFixed(2), +p[1].toFixed(2), y]; }, two = (t, r, y) => [pos(t, r, y), pos(t + 180, r, y)];
  // 始まりの場所（席の番号の順。[x, z, 高さ, 向き]）：山のまわりの草地。四方に1羽ずつ・1対1は向かい・チームは となりどうし
  const seat = (t, r, y, f) => { const p = pos(t, r, y), q = f ? pos(...f) : [0, 0]; return [...p, Math.atan2(q[0] - p[0], q[1] - p[1])]; }, S4 = [10, 100, 280, 190].map(t => seat(t, 18.6, Y.g));
  const seats = { all: S4, duel: [S4[0], S4[3]], team: [10, 17, 190, 197].map(t => seat(t, 18.6, Y.g)), prac: [seat(108, 10, Y.a, [134, 9.8, 0]), ...[8.6, 9.8, 11].map((r, i) => seat(i === 1 ? 137 : 134, r, Y.a, [108, 10, 0]))] };
  return { mount, bound, seats, P, pos, two, Y, tOf, Ra, Rb, Rc, Mi, Mo, Ro };
};
