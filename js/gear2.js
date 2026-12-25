// ペンペン ジオラマバトルアリーナ：頭と体の装備 2回目の15種（仕様は docs/gear.md「2回目の15種」。お手本の絵は docs/mockups/gear2/）
// 部品の道具（Bag・surf・plate など）は js/gear.js の物を使う。gear.js より先に読み、gear.js の終わりで GearKit2(道具) が呼ばれる
// 服（ベスト・法被・エプロン）は coat：体にそった面に、canvas の絵（縫い目・ふち・ポケット・紋）をはる。だから細かい模様は三角形を増やさない
window.GearKit2 = function (K) {
  const { T, M, mat, C, G, LEA, Bag, Tris, meshOf, inkLine, at, onBody, surf, rim, hoop, place, face, around, plate, drum, lens, strap, rivet, crv, lin, tubeF, MARK, onHead, dent, bulge, decal, bk, nrm, rr, flipX, pad, frame, pipe, turn, sheet, stitch, belt, hoop2, bent, sym, ring, once, rig, rigGeo, lineOn, back, ang, ngon, oval, wrap0, harness, LOOP, toonMat, outlineNormals, SHARED, surfR, clamp, mix, smooth } = K;
  const { sin, cos, PI, max, min, abs, hypot, sqrt } = Math, TAU = PI * 2, css = h => '#' + h.toString(16).padStart(6, '0'), INK = C.ink;
  const JP = '"Noto Sans JP","Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic","IPAGothic",sans-serif';

  // ===== 光る物（電球・サイレン・レーダーの玉）：1羽ずつ明るさが変わるので、材質は使い回さない =====
  let haloT = null;
  const haloTex = () => { if (haloT) return haloT; const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), I = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = min(1, hypot(i - n / 2 + .5, j - n / 2 + .5) / (n / 2)), k = (j * n + i) * 4; I.data[k] = I.data[k + 1] = I.data[k + 2] = 255; I.data[k + 3] = 255 * Math.pow(1 - d * d, 3); } x.putImageData(I, 0, 0); return haloT = new T.CanvasTexture(c); };
  // 玉のまわりの ぼんやりした光：玉の色のまま、ふちに向かってなめらかに消える（段や丸い輪郭が見えると「光の粒」に見えるので、足し算の光は使わない）。set(明るさ 0〜1)
  function halo(col, r, x, y, z) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex(), color: col, transparent: true, depthWrite: false, opacity: .5 })); s.position.set(x, y, z); s.scale.setScalar(r * 2); s.userData.halo = true;
    s.set = k => { s.material.opacity = k; s.visible = k > .02; s.scale.setScalar(r * (1.7 + k * .5)); }; return s;
  }
  // 光る玉：いつも見ている人の方へ正面を向く絵（まん中が明るく、ふちが濃い・左上につや）をはる。draw(絵の道具, 半径) で中の物（フィラメント）を足せる
  const ORB = {};
  function orb(key, g, cols, draw) {
    if (!ORB[key]) { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), h = n / 2, q = x.createRadialGradient(h, h, 0, h, h, h); cols.forEach(([k, v]) => q.addColorStop(k, v)); x.fillStyle = q; x.fillRect(0, 0, n, n); if (draw) draw(x, h); x.fillStyle = 'rgba(255,255,255,.92)'; x.beginPath(); x.ellipse(h * .6, h * .5, h * .2, h * .11, -.75, 0, TAU); x.fill(); x.beginPath(); x.ellipse(h * .4, h * .76, h * .07, h * .05, -1.1, 0, TAU); x.fill(); const t = new T.CanvasTexture(c); SHARED.add(t); ORB[key] = t; }
    return meshOf(g, new T.MeshMatcapMaterial({ matcap: ORB[key], fog: true }), false);
  }
  const lit = (g, col, o) => { const m = meshOf(g, new T.MeshBasicMaterial(Object.assign({ color: col }, o)), false); return m; };

  // ===== 部品 =====
  // 反った板：f(u, v) が表の面。厚み th と、まわりのふち線つき（ink の幅だけ内がわに置く）。1周して閉じている板は、つぎ目に線を引かない
  function panel(B, f, nu, nv, th, col, side) {
    const q = sheet(B, f, nu, nv, th, col, side), P = [], D = [], N = [], put = (u, v, iu, iv) => { const [p, n] = q(u, v), i = f(iu, iv); P.push(p.map((x, k) => x - n[k] * th * .6)); D.push(p.map((x, k) => x - i[k])); N.push(n); };
    const loop = f(0, .5).every((x, k) => abs(x - f(1, .5)[k]) < 1e-3), go = () => { B.add(inkLine(P, D, N, .009), INK); P.length = D.length = N.length = 0; };
    for (let i = 0; i <= nu; i++) put(i / nu, 0, i / nu, .1); go(); for (let i = 0; i <= nu; i++) put(i / nu, 1, i / nu, .9); go(); if (loop) return q;
    for (let i = 0; i <= nv; i++) put(1, i / nv, .9, i / nv); go(); for (let i = 0; i <= nv; i++) put(0, i / nv, .1, i / nv); go();
    return q;
  }
  // 角を丸めた四角の中の点（-1〜1）
  const rsq = (s, t, k = .16) => [s * (1 - k * t ** 6), t * (1 - k * s ** 6)];
  // 頭にそった帽子の面：下のふち y0(角) から、yd で体の面＋gap、その上は丸い天井（高さ H・ふくらみ p）。ツノの所はへこむ（dent）
  function capF(o) {
    const { y0, yd = 1.24, gap = .022, H = .3, p = .86, k = .34, dn = 1 } = o, R0 = surfR(yd) + gap, dr = dn === 2 ? groove : dn ? dent : (a, y, r) => r, yb = typeof y0 === 'function' ? y0 : () => y0;
    const rAt = (a, y) => y <= yd ? dr(a, y, surfR(y) + gap * (o.out ? o.out(a, y) : 1)) : dr(a, y, R0 * Math.pow(max(0, 1 - ((y - yd) / H) ** 2), p / 2));
    let lo = yd; for (let i = 0; i < 40; i++) lo = min(lo, yb(i / 40 * PI)); const kA = a => k * clamp((yd - yb(a)) / max(.001, yd - lo), 0, 1), b0 = a => { const q = (yb(a) - yd) / H; return q > 0 ? Math.asin(min(1, q)) : 0; };   // ふちが天井の中にある所は、天井の途中から始める
    const f = (a, v, d = 0) => { const k = kA(a); if (v < k) { const y = mix(yb(a), yd, v / k); return ang(a, rAt(a, y) + d, y); } const b = mix(b0(a), PI / 2, (v - k) / (1 - k)), r = R0 * Math.pow(max(0, cos(b)), p), y = yd + H * sin(b); return ang(a, dr(a, y, r) + d * cos(b), y + d * sin(b)); };
    f.r = rAt; f.k = k; f.R0 = R0; f.dn = dn; f.r0 = (a, y) => y <= yd ? surfR(y) + gap : R0 * Math.pow(max(0, 1 - ((y - yd) / H) ** 2), p / 2); f.yb = yb; f.top = yd + H; f.yd = yd; f.H = H;
    // 面の点と向き（線・ぬい目用）
    f.pn = (a, v, d = .003) => { const p0 = f(a, v), e = .004, A = f(a - e, v), B = f(a + e, v), c = f(a, max(0, v - e)), q = f(a, min(1, v + e)), h = B.map((x, i) => x - A[i]), w = q.map((x, i) => x - c[i]); let n = [h[1] * w[2] - h[2] * w[1], h[2] * w[0] - h[0] * w[2], h[0] * w[1] - h[1] * w[0]]; n = v > .985 ? [0, 1, 0] : nrm(n); return [p0.map((x, i) => x + n[i] * d), n]; };
    return f;
  }
  const capS = (X, f, nu, nv, col) => surf(X, (u, v) => f((u - .5) * TAU, v), nu, nv, (u, v) => typeof col === 'function' ? col((u - .5) * TAU, v) : col);
  // ツノの通り道に縦線をそわせた帽子の面（白い帽子で、みぞがぎざぎざに見えないように）。A は横の角（ツノの所は h ＋ ずれ。文字は 'h'）
  const HCOL = [0, .14, .28, .428, ['h', -.26], ['h', -.14], ['h', 0], ['h', .14], ['h', .27], ['h', .42], 1.98, 2.22, 2.5, PI - .428, PI - .22, PI];
  const hornAt = y => { let i = 0; while (i < HA.length - 2 && y > HA[i + 1][0]) i++; return mix(HA[i][1], HA[i + 1][1], clamp((y - HA[i][0]) / (HA[i + 1][0] - HA[i][0]), 0, 1)); };
  const hcol = (f, i, v) => { const n = HCOL.length - 1, j = abs(i - n), s = i < n ? -1 : 1, at = k => { const c = HCOL[k]; if (typeof c === 'number') return c; let a = .3, b = 1.75; for (let q = 0; q < 14; q++) { const m = (a + b) / 2; if (m < hornAt(f(m, v)[1])) a = m; else b = m; } return a + c[1]; }, k = min(n - 1, Math.floor(j)); return s * mix(at(k), at(k + 1), j - k); };
  const capH = (X, f, nv, col) => { const n = (HCOL.length - 1) * 2; surf(X, (u, v) => f(hcol(f, u * n, v), v), n, nv, (u, v) => col(hcol(f, u * n, .5) , v, abs(u * n - n / 2))); };
  // 帽子の下のふちの縁取り（帯）。y0 にそう
  function hem(B, f, n, w, th, col, side, a0 = -PI, a1 = PI, dy = 0) { const P = [], N = [], L = Array.isArray(n) ? n : 0; if (L) n = L.length - 1; for (let i = 0; i <= n; i++) { const a = L ? L[i] : mix(a0, a1, i / n), y = f.yb(a) + dy; P.push(ang(a, (f.dn === 2 && !L ? min(f.r(a, y), groove(a, y, f.r0(a, y), .42)) : f.r(a, y) - (L && abs(wrap0(a) - hornAt(y)) < .16 ? .026 : 0)) - .004, y)); N.push([sin(a), .12, cos(a)]); } strap(B, P, N, w, th, col, side); }
  // 面の上の線（幅 w）。pts は [角, v]
  const pipeG = (P, r, col, k = 4) => { const b = Bag(); pipe(b, P, r, k, col, 1); return b.geo(); };   // 細い棒（折り目・ぬい目の×）
  const seam = (B, f, pts, w, col) => { const X = Tris(); for (let i = 0; i < pts.length - 1; i++) { const [p, n] = f.pn(...pts[i], .008), [q, m] = f.pn(...pts[i + 1], .008), d = nrm(q.map((x, k) => x - p[k])), s = c => [c[1] * d[2] - c[2] * d[1], c[2] * d[0] - c[0] * d[2], c[0] * d[1] - c[1] * d[0]], a = s(n), b = s(m), h = w / 2; X.quad(p.map((x, k) => x - a[k] * h), q.map((x, k) => x - b[k] * h), q.map((x, k) => x + b[k] * h), p.map((x, k) => x + a[k] * h), col, [n, m, m, n]); } B.add(decal(X)); };
  const dashes = (B, f, q, n, col, w = .01) => stitch(B, t => f.pn(...q(t), .001), n, col, w);

  // ===== 服（coat）：前の開き・腕の穴つきの、体にそった面 =====
  // y0・y1 すそと上（正面からの角 -π〜π の関数）・open(y) 前の開きの半分の角（なければ前はとじる）・out(a, y) 体から外へ・hole { a, y, ra, ry }（なしなら null）
  // lip ふちの厚みの色・inn 裏の色（すそが広がる服）・draw(絵の道具) canvas に描く。戻り値 { tex: 絵の面, felt: ふち・裏・線 }
  const RS = .53;   // 角 1 ラジアンの長さの目安（絵の横のちぢみを合わせる）
  function coat(key, o) {
    const { y0, y1, open, out, lip, inn, th = .018, side = open ? 7 : 6, nh = 7, nb = 7, nl = 6, nt = 3 } = o, H = o.hole === undefined ? { a: 1.57, y: .83, ra: .33, ry: .155 } : o.hole, W = [o.Y0 === undefined ? .02 : o.Y0, o.Y1 || 1.12];
    const Hh = H || { a: 1.57, y: (y0(1.57) + y1(1.57)) / 2, ra: .3, ry: 0 }, a0 = Hh.a - Hh.ra, a1 = Hh.a + Hh.ra, o0 = open ? open((y0(0) + y1(0)) / 2) : 0;
    const bs = []; for (let i = 0; i < side; i++) bs.push(mix(o0, a0, i / side)); for (let i = 0; i < nh; i++) bs.push(Hh.a - Hh.ra * cos(i / nh * PI)); for (let i = 0; i <= nb; i++) bs.push(mix(a1, PI, i / nb));
    const A = (b, y) => open ? b + (open(y) - o0) * (1 - smooth(o0, a0 - .04, b)) : b;
    const mid = (b, up) => { const w = clamp(1 - ((b - Hh.a) / Hh.ra) ** 2, 0, 1), d = Hh.ry * sqrt(w), lo = y0(b), hi = y1(b), m = min(Hh.y, mix(lo, hi, .72)); return w > 0 ? m + (up ? d : -d) : m; };
    // 角の元 b（0〜π）・高さの割合 r（0〜nl が下、nl〜nl+nt が上）→ [角, 高さ]
    const ay = (s, b, k, up) => { const y = up ? mix(mid(b, 1), y1(b), k) : mix(y0(b), mid(b, 0), k); return [s * A(b, y), y]; }, pt = (q, d = 0) => onBody(q[0], q[1], out(q[0], q[1]) + d);
    const nOf = q => { const e = .012, a = pt([q[0] - e, q[1]]), b = pt([q[0] + e, q[1]]), c = pt([q[0], q[1] - e]), d = pt([q[0], q[1] + e]), h = b.map((x, i) => x - a[i]), w = d.map((x, i) => x - c[i]); return nrm([h[1] * w[2] - h[2] * w[1], h[2] * w[0] - h[0] * w[2], h[0] * w[1] - h[1] * w[0]]); };
    const pos = [], nor = [], uv = [], Fe = Bag(), X = Tris(), U = q => [q[0] / TAU + .5, (q[1] - W[0]) / (W[1] - W[0])], v3 = q => { pos.push(...pt(q)); nor.push(...nOf(q)); uv.push(...U(q)); };
    for (const s of [1, -1]) for (const up of [0, 1]) { const n = up ? nt : nl; for (let i = 0; i < bs.length - 1; i++) for (let j = 0; j < n; j++) {
      const a = ay(s, bs[i], j / n, up), b = ay(s, bs[i + 1], j / n, up), c = ay(s, bs[i + 1], (j + 1) / n, up), d = ay(s, bs[i], (j + 1) / n, up), T3 = s > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]; T3.forEach(v3);
      if (inn) { const q = T3.map(p => pt(p, -th)); X.tri(q[0], q[2], q[1], inn); X.tri(q[3], q[5], q[4], inn); }
    } }
    // ふち：厚みの面とふち線。E 点の並び・I 内がわの点
    const edge = (E, I) => { const P = E.map(q => pt(q)), N = E.map(nOf), D = P.map((p, i) => nrm(p.map((x, k) => x - pt(I[i])[k]))), q = P.map((p, i) => p.map((x, k) => x - N[i][k] * (th + .012))); for (let i = 0; i < P.length - 1; i++) { const c = [P[i], P[i + 1], q[i + 1], q[i]], u = c[1].map((x, k) => x - c[0][k]), w = c[3].map((x, k) => x - c[0][k]), f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (f[0] * D[i][0] + f[1] * D[i][1] + f[2] * D[i][2] < 0) c.reverse(); X.quad(...c, lip); } Fe.add(inkLine(P.map((p, i) => p.map((x, k) => x - N[i][k] * .004)), D, N, .012), INK); };
    const full = f => [...bs.slice().reverse().map(b => f(-1, b)), ...bs.slice(open ? 0 : 1).map(b => f(1, b))], half = f => [f(1), f(-1)];
    if (open) { for (const s of [1, -1]) { edge(bs.map(b => ay(s, b, 0, 0)), bs.map(b => ay(s, b, .2, 0))); edge(bs.map(b => ay(s, b, 1, 1)), bs.map(b => ay(s, b, .8, 1)));
      const V = []; for (let j = 0; j <= nl; j++) V.push([bs[0], j / nl, 0]); for (let j = 1; j <= nt; j++) V.push([bs[0], j / nt, 1]); edge(V.map(([b, k, u]) => ay(s, b, k, u)), V.map(([b, k, u]) => ay(s, b + .06, k, u))); } }
    else { edge(full((s, b) => ay(s, b, 0, 0)), full((s, b) => ay(s, b, .2, 0))); edge(full((s, b) => ay(s, b, 1, 1)), full((s, b) => ay(s, b, .8, 1))); }
    if (H) for (const s of [1, -1]) { const L = bs.filter(b => b >= a0 - 1e-6 && b <= a1 + 1e-6), up = L.map(b => ay(s, b, 0, 1)), dn = L.map(b => ay(s, b, 1, 0)).reverse(), E = [...up, ...dn.slice(1)], c = [s * H.a, H.y]; edge(E, E.map(q => [q[0] + (q[0] - c[0]) * .2, q[1] + (q[1] - c[1]) * .2])); }
    Fe.add(X.geo());
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); outlineNormals(g); g.computeBoundingSphere(); SHARED.add(g);
    return { tex: g, F: Fe, pt, nOf, out, m: artMat(key, o.draw, W, { hole: H, open, y0, y1 }) };
  }
  // 絵：点は [角, 高さ]、太さは長さ（m）
  const AM = {};
  function artMat(key, draw, W, o) {
    if (AM[key]) return AM[key];
    const cw = 2048, ch = 512, c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.anisotropy = 4;
    const sx = cw / TAU, sy = ch / (W[1] - W[0]), wm = cw / (TAU * RS), px = a => (a + PI) * sx, py = y => (W[1] - y) * sy;
    const path = (P, close) => { x.beginPath(); P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](px(p[0]), py(p[1]))); if (close) x.closePath(); };
    const D = { x, px, py, wm, sy, o,
      fill: k => { x.fillStyle = css(k); x.fillRect(0, 0, cw, ch); },
      poly: (P, k, ln, w = .009) => { path(P, 1); if (k != null) { x.fillStyle = css(k); x.fill(); } if (ln != null) { x.strokeStyle = css(ln); x.lineWidth = w * wm; x.lineJoin = 'round'; x.stroke(); } },
      line: (P, k, w = .009, dash) => { path(P); x.strokeStyle = css(k); x.lineWidth = w * wm; x.lineJoin = 'round'; x.lineCap = dash ? 'butt' : 'round'; x.setLineDash(dash ? dash.map(v => v * wm) : []); x.stroke(); x.setLineDash([]); },
      // 帯（下 y0・上 y1 は角の関数か数）
      band: (y0, y1, k, a0 = -PI, a1 = PI) => { const f = v => typeof v === 'function' ? v : () => v, P = []; for (let i = 0; i <= 48; i++) { const a = mix(a0, a1, i / 48); P.push([a, f(y0)(a)]); } for (let i = 48; i >= 0; i--) { const a = mix(a0, a1, i / 48); P.push([a, f(y1)(a)]); } D.poly(P, k); },
      dot: (a, y, r, k, ln) => { x.beginPath(); x.ellipse(px(a), py(y), r * wm, r * sy, 0, 0, TAU); x.fillStyle = css(k); x.fill(); if (ln != null) { x.strokeStyle = css(ln); x.lineWidth = .007 * wm; x.stroke(); } },
      both: f => { f(1); f(-1); },
      // 腕の穴のまわりの縁取り・前の開きの縁取り・すそと上の縁取り
      ringH: (w, k) => D.both(s => { const h = o.hole; x.beginPath(); x.ellipse(px(s * h.a), py(h.y), h.ra * sx, h.ry * sy, 0, 0, TAU); x.strokeStyle = css(k); x.lineWidth = w * 2 * wm; x.stroke(); }),
      front: (w, k, y0 = W[0], y1 = W[1]) => D.both(s => { const P = [], Q = []; for (let i = 0; i <= 24; i++) { const y = mix(y0, y1, i / 24); P.push([0, y]); Q.push([s * (o.open(y) + w / RS), y]); } D.poly([...P, ...Q.reverse()], k); }),
      low: (w, k) => D.band(W[0], a => o.y0(abs(a)) + w, k), high: (w, k) => D.band(a => o.y1(abs(a)) - w, W[1], k),
    };
    const go = () => { x.save(); draw(D); x.restore(); t.needsUpdate = true; }; go();
    if (draw.length > 1 && document.fonts && document.fonts.load) document.fonts.load('900 64px "Noto Sans JP"', '祭').then(go).catch(() => {});   // 文字のある絵は、書体が届いたら描きなおす
    const m = toonMat(0xffffff, { map: t, shade: 0xa49cb8 }); SHARED.add(m); return AM[key] = m;
  }
  const pull = a => { const w = abs(a); return w; };
  // 服の部品をまとめる：B2 に金物、G2 に足すもの
  const wear = (id, f) => once(id, () => { const r = f(); return { tex: r.c.tex, m: r.c.m, felt: r.c.F.geo(), armor: r.A && r.A.geo() }; });
  const wearM = s => [meshOf(s.tex, s.m), meshOf(s.felt, M.felt()), ...(s.armor ? [meshOf(s.armor, M.armor())] : [])];

  // ===== 動きの道具 =====
  // 結んだ布の先などのゆれ：走るとうしろへ持ち上がり、波うつ。m の元の向きを中心に
  function wag(m, o) { const { lift = .5, amp = .05, f = 9, ph = 0, ax = 'x', side = .06 } = o, b = m.rotation.clone(); let k = 0; return (dt, S) => { const to = min(S.v / 6.4, 1.4) * .8 + S.air * .35; k += (to - k) * (1 - Math.exp(-7 * dt)); const t = S.t * f + ph; m.rotation[ax] = b[ax] + lift * k + amp * (.25 + k) * sin(t); m.rotation.z = b.z + side * (.3 + k) * sin(t * .73 + 1.3); }; }

  const HEAD = {}, BODY = {}, SV = { a: 0xc3ccd8, l: 0xe6ecf3, d: 0x7f8a9b, k: 0x5a6475 }, GD = { a: 0xe8bb3c, l: 0xffe07a, d: 0xa87a26 };

  // ===== 1. プロペラ・パイロットキャップ =====
  // 青い革の飛行帽（点線のぬい目）・茶の縁取りが 額 → 耳おおい → うしろへ1本につながる・額の折り返し・両耳の銀の丸ふた・耳おおいの先のベルト。てっぺんの黄色いプロペラが回る（空中で速く。fly で全開）
  // 2026-12-25 作者「ひもがつながっていない・ツノの出方がガタつく」→ 帽子はなめらかな丸にして、ツノは hornUp で手前に見せる。縁取りは布のふちと同じ点を通す
  const PRP = { y: 1.715 };
  function propeller() {
    const F = Bag(), S = Bag(), R = Bag(), X = Tris(), bl = 0x4d79ad, dk = 0x2f4a70, br = 0x9c7250, bd = 0x6e4b3a;
    // 布のふち [角, 高さ]：額 → 耳おおい（丸く下がる）→ うしろ
    const EK = [[0, 1.2], [.42, 1.2], [.74, 1.175], [.9, 1.09], [1.0, 1.0], [1.12, .925], [1.3, .893], [1.5, .915], [1.68, .97], [1.95, 1.003], [2.5, 1.005], [PI, 1.0]], NE = 18, E1 = Array.from({ length: NE + 1 }, (_, i) => crv(EK, i / NE)), E2 = [...E1.slice(1).reverse().map(([a, y]) => [-a, y]), ...E1], n = E2.length - 1;
    const yE = a => { a = wrap0(a); let i = 0; while (i < NE - 1 && a > E1[i + 1][0]) i++; return mix(E1[i][1], E1[i + 1][1], clamp((a - E1[i][0]) / (E1[i + 1][0] - E1[i][0]), 0, 1)); }, aE = u => { const t = clamp(u, 0, 1) * n, i = min(n - 1, Math.floor(t)); return mix(E2[i][0], E2[i + 1][0], t - i); };
    const f = capF({ y0: yE, yd: 1.19, H: .365, p: .92, gap: .034, dn: 0 });
    surf(X, (u, v) => f(aE(u), v), n, 7, bl); F.add(X.geo());
    // ぬい目：前からうしろへ2本・横へ2本
    for (const s of [1, -1]) { dashes(F, f, t => t < .5 ? [s * mix(.3, .42, t * 2), mix(.42, .9, t * 2)] : [s * mix(PI - .62, PI - .3, (t - .5) * 2), mix(.9, .06, (t - .5) * 2)], 20, dk, .011); for (const [a, b] of [[.36, .48], [PI - .36, PI - .69]]) seam(F, f, [0, .25, .5, .75, 1].map(t => [s * mix(a, b, t), a > 1 ? mix(.06, .9, t) : mix(.42, .9, t)]), .007, dk); }
    // 縁取り：布のふちの点をそのまま通る丸い帯（1周つながる）
    pipe(F, [...E2, E2[1]].map(([a, y]) => ang(a, f.r(a, y) + .002, y)), .021, 6, bd);
    // 額の折り返し
    const fl = (u, v) => { const [s, t] = rsq(u * 2 - 1, v * 2 - 1, .12), a = s * .84, y = 1.272 + t * .096 - .042 * s * s; return ang(a, .432 - .02 * t + .016 * (1 - t * t), y); };
    const q = panel(F, fl, 10, 4, .045, br, bd); stitch(F, t => { const e = t * 4 % 1, k = Math.floor(min(3.999, t * 4)), g = [[mix(.07, .93, e), .16], [.93, mix(.16, .84, e)], [mix(.93, .07, e), .84], [.07, mix(.84, .16, e)]][k]; return q(...g); }, 34, 0x5f3f2d, .008);
    // 耳の丸ふた・耳おおいの先のベルト（布の上から縁取りをまたいで下がり、先に留め金）
    for (const s of [1, -1]) {
      const m = face(s * 1.6, f.r(1.6, 1.1) - .006, 1.1, s * 1.6, .12); drum(S, m, .118, -.02, .032, SV.l, SV.d, { n: 18 }); drum(S, m, .094, .03, .046, SV.a, SV.d, { n: 18, ink: 0 });
      const a = s * 1.2, B = [[1.0, .042], [.945, .05], [.898, .066], [.855, .062], [.805, .05]], P = B.map(([y, o]) => onBody(a, y, o)), N = P.map(() => [sin(a), .08, cos(a)]); strap(F, P, N, .056, .016, br, bd);
      for (const e of [1, -1]) F.add(pipeG([onBody(a - e * .035, .985, .0625), onBody(a + e * .035, .945, .0685)], .004, 0x4d3226));
      const g = place(onBody(a, .782, .055), [sin(a), 0, cos(a)]); frame(S, rr(.043, .036, .008, 1), rr(.024, .018, .004, 1), g, -.006, .02, SV.l, SV.d); around(S, rr(.043, .036, .008, 1), g, .006);
    }
    // うしろの調節ベルト
    { const g = place(ang(PI, f.r(PI, 1.065), 1.065), [0, .1, -1]); pad(F, rr(.075, .02, .008, 1), g, -.01, .014, .004, [br, 0xb98c68, bd]); rivet(S, (x, y, d) => g(x + .045, y, d + .014), .011, SV.l, 6); }
    // てっぺんの赤い台・軸
    turn(S, [0, -.0], [[.13, 1.51], [.135, 1.535], [.118, 1.59], [.085, 1.636], [.045, 1.654], [0, 1.657]], 16, [0x8e2430, 0xd93b3b, 0xd93b3b, 0xe85a52, 0xe85a52]);
    turn(S, [0, 0], [[.02, 1.64], [.02, 1.71]], 8, SV.a);
    // プロペラ（原点は軸の先）
    for (const s of [1, -1]) { const g = new T.SphereGeometry(1, 10, 6); g.applyMatrix4(at(s * .205, 0, 0, s * .42, 0, 0, .2, .014, .068)); R.add(g, 0xf5c731); }
    R.add(new T.CylinderGeometry(.034, .034, .04, 10), 0xf0b92a); R.add(new T.SphereGeometry(.034, 10, 6), 0xd93b3b, at(0, .03, 0));
    return { felt: F.geo(), armor: S.geo(), rotor: R.geo() };
  }
  HEAD.head_propeller_cap = () => {
    const s = once('propeller', propeller), r = meshOf(s.rotor, M.armor()), g = onHead(meshOf(s.felt, M.felt()), meshOf(s.armor, M.armor()), r); r.position.y = PRP.y; let w = 2;
    return { parts: { head: g }, tick(dt, S) { const to = 2.2 + min(S.v, 12) * 1.1 + S.air * 14 + S.fly * 26; w += (to - w) * (1 - Math.exp(-(to > w ? 7 : 2.2) * dt)); r.rotation.y += w * dt; } };
  };

  // ===== 2. おもちゃの兵隊セット =====
  // 頭：上へ広がる高い黒の帽子・下に金の帯・帯のすぐ下から出る黒いつば・羽根つきの盾の紋・前の上に赤いポンポン
  // 2026-12-25 作者「つばが本体とつながっていない・頭に少し埋もれている」→ 頭の丸みに合わせて少しうしろへ傾けて、頭より一回り大きい輪で上にのせた。つばは帯の下から生える。帽子の中の座標 w(角, 半径, 高さ) で作る
  const SHK = { y: 1.236, z: -.028, t: .13, r: .374, sz: .965 };
  function shako() {
    const F = Bag(), A = Bag(), X = Tris(), bk1 = 0x2f333c, bl = 0x4a505d, H = .455, ct = cos(SHK.t), st = sin(SHK.t), R = y => SHK.r + .024 * smooth(.05, H, y) - .01 * smooth(.0, .1, y) * smooth(.3, .1, y);
    const W = (x, y, z) => [x, SHK.y + y * ct + z * st, SHK.z + z * ct - y * st], w = (a, r, y) => W(sin(a) * r, y, cos(a) * r * SHK.sz), nW = (a, k = 0) => { const q = W(sin(a), k, cos(a)), o = W(0, 0, 0); return q.map((v, i) => v - o[i]); };
    const lt = a => { const q = wrap0(a); return (q > .6 && q < .82) || (q > 2.2 && q < 2.36); };
    surf(X, (u, v) => { const a = u * TAU, y = H * v; return w(a, R(y), y); }, 40, 5, u => lt(u * TAU) ? bl : bk1);
    surf(X, (u, v) => w(u * TAU, R(H) - .02 * v, H + .012 * v), 40, 1, 0x565d6b); surf(X, (u, v) => w(u * TAU, mix(R(H) - .02, 0, v), H + .012 - .016 * v), 40, 1, 0x3d424e); surf(X, (u, v) => w(u * TAU, mix(R(0) - .05, R(0), v), 0), 40, 1, bk1);
    // つば：帯の下から前へ。横へ行くほど短くなって本体にきえる
    { const AB = 1.05, g = (u, v, d = 0) => { const a = (u * 2 - 1) * AB, k = Math.pow(max(0, cos(a / AB * PI / 2)), .62); return w(a, R(0) - .03 + (.03 + .205 * k) * v, .008 - .082 * k * v * v - .014 * v + d); }, Y = Tris(); surf(Y, (u, v) => g(u, 1 - v, .011), 22, 4, (u, v) => v > .3 && v < .62 && abs(u - .5) < .3 ? 0x434956 : 0x23262e); surf(Y, (u, v) => g(u, v, -.011), 22, 2, 0x181a20); surf(Y, (u, v) => g(u, 1, mix(-.011, .011, v)), 22, 1, 0x565d6b); F.add(Y.geo()); }
    // 金の帯・横のボタン
    { const Y = Tris(), n = 40, K = [[.004, .0], [.016, .006], [.016, .058], [.0, .066]]; for (let i = 0; i < 3; i++) surf(Y, (u, v) => { const [d, y] = lin([K[i], K[i + 1]], v); return w(u * TAU, R(y) + d, y); }, n, 1, [GD.d, GD.a, GD.l][i]); A.add(Y.geo()); for (const [y, d] of [[.004, -.006], [.062, .006]]) { const P = [], D = [], N = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, o = W(0, 0, 0); P.push(w(a, R(y) + .012, y)); D.push(W(0, d > 0 ? 1 : -1, 0).map((v, k) => v - o[k])); N.push(nW(a)); } A.add(inkLine(P, D, N, .009), INK); } }
    for (const s of [1, -1]) { const m = place(w(s * 1.5, R(.03) + .014, .032), nW(s * 1.5)); drum(A, m, .034, -.01, .014, GD.l, GD.d, { n: 12 }); drum(A, m, .02, .012, .024, GD.a, GD.d, { n: 10, ink: 0 }); }
    // 盾の紋：左右に羽根を3枚ずつ
    { const m = place(w(0, R(.23) - .012, .235), nW(0, -.07), nW(0, 1).map((v, i) => i === 1 ? 1 : 0)), sh = [[0, -.1], [.055, -.055], [.07, 0], [.07, .062], [.034, .055], [0, .082], [-.034, .055], [-.07, .062], [-.07, 0], [-.055, -.055]], k = sh.map(([x, y]) => [x * .66, y * .66 + .002]);
      for (const s of [1, -1]) [[.6, .15, .036], [.2, .135, .032], [-.22, .105, .028]].forEach(([t, L, h], i) => { const c = [cos(t), sin(t)], q = [-c[1], c[0]], o = [.03, -.045 + .012 * i], P = [[0, -.5], [.5, -1], [.92, -.45], [1, .25], [.6, .8], [0, .5]].map(([a, b]) => [o[0] + c[0] * a * L + q[0] * b * h, o[1] + c[1] * a * L + q[1] * b * h]); plate(A, s > 0 ? P : flipX(P), m, -.02, .016 + .005 * i, i % 2 ? GD.a : GD.l, GD.d, { c: [s * (o[0] + c[0] * L * .5), o[1] + c[1] * L * .5] }); });
      plate(A, sh, m, -.02, .04, GD.a, GD.d, { cut: 1 }); plate(A, k, m, .036, .05, GD.l, GD.d, { cut: 1, ink: 0 }); }
    { const g = new T.SphereGeometry(.092, 16, 11), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + .085 * sin(x * 88 + 1) * cos(y * 84) * cos(z * 88); P.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); const p = w(0, .255, H + .062); F.add(g, 0xdf3636, at(...p)); }
    F.add(X.geo()); return { felt: F.geo(), armor: A.geo() };
  }
  const headOf = (id, f, tick) => () => { const s = once(id, f), ms = Object.keys(s).filter(k => M[k]).map(k => meshOf(s[k], M[k](), k !== 'glass')), g = onHead(...ms); return Object.assign({ parts: { head: g } }, tick && tick(s, g, ms)); };
  HEAD.head_toy_soldier = headOf('shako', shako);
  // 首まわりの高さ（ベストの上のふち）。ほっぺとくちばしは出す
  const NECK = (f, m = .8) => sym([[0, f], [.42, mix(f, m, .45)], [.75, m], [1.05, .925], [1.3, 1.0], [1.57, 1.035], [2.1, 1.0], [PI, .955]]);
  // 体：そでなしの赤い上着（白いたすき・金の飾りひもとボタン・茶のベルト）・ヒレの付け根に金の肩章・背中に小太鼓とバチ
  function soldier() {
    const rd = 0xd63333, dk = 0x9e2329, wh = 0xf5f7fa;
    const c = coat('soldier', { y0: b => .215 + .075 * max(0, 1 - b / .21), y1: NECK(.745, .83), out: (a, y) => .03 + .05 * smooth(.36, .2, y), lip: GD.a, inn: 0x7c1c22,
      draw: d => {
        d.fill(rd); d.both(s => { d.poly([[s * .5, 0], [s * .62, 0], [s * .56, .34]], dk); d.poly([[s * 2.2, 0], [s * 2.36, 0], [s * 2.26, .36]], dk); d.poly([[s * 1.2, .2], [s * 1.34, .2], [s * 1.18, .62]], dk); });
        d.line([[0, .1], [0, .72]], dk, .008);
        for (const y of [.655, .575, .495]) d.both(s => { d.line([[s * .02, y], [s * .62, y + .015]], GD.d, .02); d.line([[s * .02, y], [s * .62, y + .015]], GD.a, .012); });
        for (const s of [1, -1]) { const L = [[-s * 1.02, .82], [-s * .5, .66], [0, .555], [s * .5, .455], [s * 1.1, .34]], B = [[s * 2.0, .98], [s * 2.5, .8], [PI * s, .62]], E = [[s * 1.15, .34], [s * 2.2, .5], [PI * s, .62]]; for (const P of [L, B, E]) { d.line(P, INK, .07); d.line(P, wh, .054); } }
        for (const y of [.655, .575, .495]) d.both(s => d.dot(s * .64, y + .015, .021, GD.l, GD.d));
        d.ringH(.03, GD.a); d.ringH(.006, INK); d.high(.034, GD.a); d.low(.03, GD.a);
      } }), A = c.F, by = () => .355;
    hoop2(A, by, .036, .05, .02, LEA.a, LEA.l, 30); { const m = place(onBody(0, .355, .052), [0, 0, 1]), a = rr(.068, .056, .01, 1), b = rr(.04, .03, .006, 1); frame(A, a, b, m, -.01, .026, GD.a, GD.d); around(A, a, m, .008); pad(A, rr(.012, .03, .004, 1), m, 0, .02, .003, [GD.l, GD.l, GD.d]); }
    // うしろの、太鼓を留める板
    drum(A, bk(0, .62, -.5), .12, -.1, .06, LEA.a, LEA.d, { n: 14 });
    return { tex: c.tex, m: c.m, armor: A.geo() };
  }
  function drumRig() {   // 0 太鼓・1／2 バチ（原点は太鼓のまん中）
    const D = Bag(), W = Bag(), m = place([0, 0, 0], [0, 0, -1]), r = .215;
    drum(D, m, r, -.11, .11, 0xd63333, 0xd63333, { n: 22, r2: r - .018, back: 0xb82a2a }); drum(D, m, r - .015, .1, .122, 0xf7f0e0, 0xd9cdb4, { n: 22, ink: 0 });
    for (const [a, b] of [[-.125, -.082], [.085, .128]]) drum(D, m, r + .02, a, b, GD.a, GD.d, { n: 22, r2: r - .018, back: GD.d, wall: b - .012 });
    for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * TAU, x = cos(t) * (r + .012), y = sin(t) * (r + .012); pipe(D, [[x, y, .1], [x, y, -.1]], .011, 5, GD.l); D.add(new T.SphereGeometry(.02, 6, 5), GD.a, at(x, y, 0)); }
    pipe(W, [[0, -.36, 0], [0, .32, 0]], i => .02, 7, 0xb98452, 1); W.add(new T.SphereGeometry(.043, 9, 7), 0xc79461, at(0, .34, 0)); W.add(new T.SphereGeometry(.026, 7, 5), 0xa87343, at(0, -.36, 0));
    const w = W.geo(); return rig([[D.geo(), 0, [1]], [w, 1, [1]], [w, 2, [1]]]);
  }
  // 肩章：ヒレの付け根の座標（下が -y）。金の丸い台と、下がるふさ
  function epaul(s, sp) {
    const B = Bag(), tl = (.12 - sp) * s, ct = cos(tl), st = sin(tl), w = (x, y, z) => { x = s * x; return [x * ct - y * st, x * st + y * ct, z]; }, X = Tris();
    const dm = (u, v, k = 1) => { const a = (s > 0 ? u : 1 - u) * TAU, b = v * PI / 2; return w(.045 + sin(a) * .1 * cos(b) * k, .045 + .055 * sin(b), cos(a) * .15 * cos(b) * k); };
    surf(X, dm, 16, 4, (u, v) => v > .3 && v < .55 ? GD.l : GD.a); surf(X, (u, v) => { const p = dm(u, 0, 1.06), q = dm(u, 0); return v < .5 ? [p[0], p[1], p[2]].map((x, i) => x + (i === 1 ? .018 * (v * 2 - .5) : 0)) : p.map((x, i) => mix(x + (i === 1 ? .009 : 0), q[i], (v - .5) * 2)); }, 16, 2, GD.d); B.add(X.geo());
    for (let i = 0; i < 9; i++) { const a = mix(-.35, PI + .35, i / 8), c = w(.045 + sin(a) * .092, -.012, cos(a) * .138), g = new T.CylinderGeometry(.021, .025, .095, 6); B.add(g, i % 2 ? GD.a : 0xd3a22f, at(c[0], c[1], c[2], 0, 0, tl)); }
    return B.geo();
  }
  BODY.body_toy_soldier = () => {
    const s = once('soldier', soldier), [rg, put] = rigGeo(once('drumRig', drumRig)), M4 = [0, 1, 2].map(() => new T.Matrix4()), q = new T.Matrix4(), C0 = [0, .62, -.7], arm = (k, sp) => meshOf(once('epaul' + k, () => epaul(k, sp)), M.armor()); let b = 0, vb = 0, ph = 0, side = 0;
    // k 太鼓のはね・a／c バチの振り
    const pose = (k, a, c) => { M4[0].makeScale(1 + k * .5, 1 + k * .5, 1 - k).setPosition(...C0); [[1, a], [-1, c]].forEach(([e, r], i) => { M4[i + 1].makeRotationZ(e * (.72 - r * .5)).multiply(q.makeRotationX(-r * .5)); M4[i + 1].setPosition(C0[0], C0[1], C0[2] + .155); }); put(M4); }; pose(0, 0, 0);
    let last = '';
    return { parts: { ...back([meshOf(s.tex, s.m), meshOf(s.armor, M.armor()), meshOf(rg, M.armor())]), armR: arm(-1, .3), armL: arm(1, .6) }, tick(dt, S) {
      // 歩幅に合わせて左右のバチで軽くたたく（技が続けて当たると強く。S.beat）
      const run = min(S.v / 6.4, 1.3) * (1 - S.air), g = max(run * .55, S.beat || 0); ph += dt * (S.beat ? 15 : 13); const n = Math.floor(ph / PI); if (n !== side) { side = n; vb += 2.2 * g; }
      vb += (-b * 420 - vb * 13) * dt; b = clamp(b + vb * dt, -.12, .12); const w = abs(sin(ph)) * g, a = n % 2 ? w : 0, c = n % 2 ? 0 : w, key = [b, a, c].map(v => v.toFixed(3)).join(); if (key !== last) { last = key; pose(b, a, c); }
    } };
  };

  // ===== かたいヘルメットの道具 =====
  // ツノのみぞ：自分のツノの通り道（高さごとの角）にそって、面をツノのまん中までへこませる → ツノが根元から自然に突きぬけて見える
  const HA = [[1.1, .47, .4], [1.15, .61, .392], [1.2, .69, .374], [1.25, .815, .35], [1.3, .98, .332], [1.35, 1.1, .33], [1.4, 1.235, .335], [1.45, 1.34, .34], [1.5, 1.46, .35], [1.55, 1.57, .37]];
  const groove = (a, y, r, w = .24) => { if (y < 1.1 || y > 1.55) return r; let i = 0; while (i < HA.length - 2 && y > HA[i + 1][0]) i++; const t = (y - HA[i][0]) / (HA[i + 1][0] - HA[i][0]), ah = mix(HA[i][1], HA[i + 1][1], t), lim = max(surfR(y) + .008, mix(HA[i][2], HA[i + 1][2], t) - .018), d = abs(abs(a > PI ? a - TAU : a) - ah); return r <= lim ? r : r - (r - lim) * Math.exp(-((d / w) ** 4)); };
  // 帽子の天井の上を、前からうしろへ通る帯：K は断面 [横, 高さ] を右から左へ。f0・f1 は前 0 → てっぺん π/2 → うしろ π
  const over = (B, f, KK, f0, f1, n, cols) => { const X = Tris(); for (let i = 0; i < KK.length - 1; i++) surf(X, (u, v) => { const q = mix(f0, f1, v), x = mix(KK[i][0], KK[i + 1][0], u), d = mix(KK[i][1], KK[i + 1][1], u), R = f.R0 + d, H = f.H + d, k = sqrt(max(0, 1 - (x / R) ** 2)); return [x, f.yd + H * sin(q) * k, R * cos(q) * k * .967]; }, 1, n, (u, v) => typeof cols[i] === 'function' ? cols[i](v) : cols[i]); B.add(X.geo()); };
  // 軸 m のまわりのろくろ：[半径, 奥行き]
  const lathe = (B, m, prof, n, col) => { const X = Tris(); for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1]; surf(X, (u, v) => { const r = mix(a[0], b[0], v); return m(cos(u * TAU) * r, sin(u * TAU) * r, mix(a[1], b[1], v)); }, n, 1, Array.isArray(col) ? col[i] : col); } B.add(X.geo()); };

  // ===== 3. ぴかぴかワーク・電球メット =====
  // 黄色い安全帽（まん中の太い筋・前のつば・黒いベルト）・てっぺんに光る電球・うしろに電池の箱と黒いコード
  // 2026-12-25 作者「黒い帯がおかしい・へこんで見える・左右対称に見えない」→ ツノのみぞをやめて、つやのない布の材質のなめらかな半球に（つやの丸い光は片側だけに出て、左右がちがって見えた）
  const BLB = { y: 1.838, r: .148 };
  // 安全帽の形（電球・レスキュー）：なめらかな半球＋つば（前は長く、横とうしろは細い）＋まわりを1周する帯。ツノは hornUp で手前に見せる（みぞは作らない）
  function hard(F, o) {
    const X = Tris(), n = 36, yb = a => 1.205 - .03 * smooth(.5, PI, wrap0(a)), f = capF({ y0: yb, yd: 1.17, H: .4, p: 1.02, gap: .02, k: 0, dn: 0 }), P = u => (u - .5) * TAU; f.R0 = .418;
    const D = (a, v) => { const b = mix(Math.asin((yb(a) - f.yd) / f.H), PI / 2, v); return ang(a, f.R0 * cos(b), f.yd + f.H * sin(b)); }, rA = (y, d = 0) => (f.R0 + d) * sqrt(max(0, 1 - ((y - f.yd) / (f.H + d)) ** 2));
    surf(X, (u, v) => D(P(u), v), n, 8, o.c);
    const L = a => .05 + .115 * Math.pow(max(0, cos(a)), 1.3), g = (a, s, d) => { const y0 = yb(a); return ang(a, rA(y0) - .012 + (L(a) + .012) * s, y0 + .008 - (.026 + .034 * max(0, cos(a))) * Math.pow(s, 1.6) + d); };
    surf(X, (u, v) => g(P(u), 1 - v, .012), n, 3, (u, v) => v < .34 ? o.cl : o.c); surf(X, (u, v) => g(P(u), v, -.012), n, 1, o.cd); surf(X, (u, v) => g(P(u), 1, mix(-.012, .012, v)), n, 1, o.cd); F.add(X.geo());
    { const [b0, b1, d, c, cl] = o.belt, B = (a, t, e) => { const y = yb(a) + mix(b0, b1, t); return ang(a, rA(y) + e, y); }, Y = Tris(); surf(Y, (u, v) => B(P(u), v, d), n, 1, c); surf(Y, (u, v) => B(P(u), 1, d * (1 - v)), n, 1, cl); surf(Y, (u, v) => B(P(u), 0, d * v), n, 1, c); F.add(Y.geo()); }
    return { f, yb, rA };
  }
  function bulbHat() {
    const F = Bag(), A = Bag(), X = Tris(), yl = 0xf7c829, yd = 0xc98f14, yll = 0xffe27c, bk1 = 0x2f3541, bkl = 0x4a5262, { f } = hard(F, { c: yl, cl: yll, cd: yd, belt: [.026, .098, .011, bk1, bkl] });
    // 筋：まん中の太い1本（角が丸い）と、両わきの細い線
    over(F, f, [[-.118, -.004], [-.1, .03], [-.066, .044], [.066, .044], [.1, .03], [.118, -.004]], .03, PI - .06, 16, [yd, yll, yl, yll, yd]);
    { const Y = Tris(); for (const s of [1, -1]) surf(Y, (u, v) => { const q = mix(.3, PI - .22, v), x = s * (s > 0 ? mix(.214, .226, u) : mix(.226, .214, u)), R = f.R0 + .004, H = f.H + .004, k = sqrt(1 - (x / R) ** 2); return [x, f.yd + H * sin(q) * k, R * cos(q) * k * .967]; }, 1, 14, yd); F.add(decal(Y)); }
    // ソケット
    turn(A, [0, 0], [[.104, 1.585], [.104, 1.622], [.084, 1.626], [.084, 1.646], [.094, 1.65], [.094, 1.68], [.062, 1.684], [.052, 1.7]], 14, [SV.a, SV.l, SV.d, SV.l, SV.a, SV.l, SV.k]);
    // 電池の箱：上が黄色・下が灰色。上に端子2つ
    const m = place([0, 1.155, -.435], [0, .06, -1]); pad(A, rr(.128, .135, .022, 2), m, -.05, .1, .014, [0x4a525d, 0x5d6673, 0x363d47], { back: 1 }); pad(A, [[-.132, .045], [.132, .045], [.132, .118], [.112, .139], [-.112, .139], [-.132, .118]], m, -.052, .107, .012, [yl, yll, yd], { back: 1 });
    for (const x of [-.06, .06]) turn(A, [-x, -.47], [[.03, 1.285], [.03, 1.315], [.02, 1.317], [.02, 1.332], [0, 1.333]], 9, [SV.d, SV.a, SV.a, SV.l]);
    // コード：右の端子から、上へふくらんでソケットへ
    { const Q = [[.06, 1.32, -.47], [.065, 1.41, -.505], [.05, 1.5, -.48], [.02, 1.565, -.37], [.0, 1.62, -.22], [0, 1.64, -.09]]; pipe(A, Array.from({ length: 13 }, (_, i) => crv(Q, i / 12)), .021, 7, bk1); }
    return { felt: F.geo(), armor: A.geo() };
  }
  // 電球：玉と首が1つの形
  function bulbGlass() {
    const g = new T.SphereGeometry(1, 18, 12), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = y < 0 ? mix(1, .46, smooth(-.3, -.95, y)) : 1, r = hypot(P.getX(i), P.getZ(i)) || 1, q = y < -.55 ? max(r, .42 * smooth(-1.01, -.99, y)) / r : 1; P.setXYZ(i, P.getX(i) * q * k * BLB.r, (y < 0 ? y * 1.22 : y) * BLB.r, P.getZ(i) * q * k * BLB.r); }
    g.computeVertexNormals(); outlineNormals(g); SHARED.add(g); return g;
  }
  // ガラスの絵：中の線（フィラメント）は、どこから見てもまん中に見える
  const bulbM = () => orb('bulb', once('bulbGlass', bulbGlass), [[0, '#fffdf0'], [.42, '#fff6c4'], [.72, '#ffe27a'], [.92, '#fbc23c'], [1, '#e59a25']], (x, h) => { x.strokeStyle = '#d88a2a'; x.lineWidth = h * .055; x.lineJoin = x.lineCap = 'round'; x.beginPath(); x.moveTo(h * .8, h * 1.62); x.lineTo(h * .7, h * 1.02); for (let k = 0; k < 3; k++) x.bezierCurveTo(h * (.7 + k * .2), h * .74, h * (.9 + k * .2), h * .74, h * (.9 + k * .2), h * 1.02); x.lineTo(h * 1.2, h * 1.62); x.stroke(); });
  HEAD.head_bulb_helmet = () => {
    const s = once('bulbHat', bulbHat), b = bulbM(), h = halo(0xffcf45, .31, 0, BLB.y, 0), g = onHead(meshOf(s.felt, M.felt()), meshOf(s.armor, M.armor()), b, h); b.position.y = BLB.y; let f = 0; h.set(.62);
    return { parts: { head: g }, tick(dt, S) { f = S.flash ? 1 : max(0, f - dt * 2.2); const k = .94 + .06 * sin(S.t * 2.2); b.material.color.setScalar(k + f * .4); h.set(min(1, .62 * k + f * .5)); b.scale.setScalar(1 + f * .12); } };
  };

  // ===== 4. スペース・レーダーヘルメット =====
  // 白とオレンジの、顔の開いた宇宙ヘルメット（紺の太い縁取り）・両耳に銀の丸い機械・うしろに細い窓と排気口。てっぺんのレーダーの皿が回る
  // 2026-12-25 作者「ツノをよけて変な形・肩まで来ていて縦に長い」→ 丸い球（中心 c・半径 R）に作り直し、下のふちを ほっぺの下〜首の高さまで上げた。縁取りは額から首まで1本
  const RDR = { y: 1.588, tilt: .62, c: [0, 1.075, -.03], R: [.505, .505, .495] };
  function radarHat() {
    const A = Bag(), wh = 0xe3e8f0, or = 0xf07828, nv = 0x33435a, gy = 0xc4ccd8, [cx, cy, cz] = RDR.c, [Rx, Ry, Rz] = RDR.R;
    // 面の点：角 a・高さ y（まん中より下は、まっすぐ下へ少しすぼむ）
    const rr0 = y => y > cy ? sqrt(max(0, 1 - ((y - cy) / Ry) ** 2)) : 1 - .02 * smooth(0, -.17, y - cy), S0 = (a, y, d = 0) => [sin(a) * (Rx * rr0(y) + d), y, cz + cos(a) * (Rz * rr0(y) + d)];
    // 開いた所のふち [角, 高さ]：額 → ツノの外 → ほっぺの横 → 首
    const EK = [[0, 1.3], [.34, 1.296], [.62, 1.268], [.8, 1.2], [.9, 1.105], [.97, 1.01], [1.08, .945], [1.28, .925], [1.6, .928], [2.1, .945], [2.6, .955], [PI, .958]], NE = 18, E1 = Array.from({ length: NE + 1 }, (_, i) => crv(EK, i / NE)), E2 = [...E1.slice(1).reverse().map(([a, y]) => [-a, y]), ...E1], n = E2.length - 1, col = u => { const t = clamp(u, 0, 1) * n, i = min(n - 1, Math.floor(t)); return [mix(E2[i][0], E2[i + 1][0], t - i), mix(E2[i][1], E2[i + 1][1], t - i)]; };
    const up = (y0, v) => { const t0 = y0 > cy ? Math.asin((y0 - cy) / Ry) : 0, b = max(0, cy - y0), q = v * (b + Ry * (PI / 2 - t0)); return q < b ? y0 + q : cy + Ry * sin(min(PI / 2, t0 + (q - b) / Ry)); };   // ふちからてっぺんまで、長さで等しく分ける（分け方が急に変わると、面がねじれて黒い線が出る）
    { const X = Tris(); surf(X, (u, v) => { const [a, y0] = col(u); return S0(a, up(y0, v)); }, n, 7, wh); A.add(X.geo()); }
    // 中のうす暗い面（額のすき間から見える所）
    { const X = Tris(); surf(X, (u, v) => { const [a, y0] = col(1 - u), p = S0(a, y0, -.01), r = surfR(y0) - .01, q = onBody(a, y0, -.01); return p.map((x, i) => mix(x, q[i], v)); }, 24, 1, 0x2a3446); A.add(X.geo()); }
    // 紺の縁取り：太い丸い帯
    pipe(A, [...E2, E2[1]].map(([a, y]) => S0(a, y, .004)), .031, 6, nv);
    // オレンジの帯：前のふちから、てっぺんを通って排気口まで
    const st = (x, q, d) => { const X1 = x / (Rx + d), k = sqrt(max(0, 1 - X1 * X1)), y = cy + (Ry + d) * sin(q) * k; return q > PI ? [x, cy - (q - PI) * .5, cz - (Rz + d) * k] : [x, y, cz + (Rz + d) * cos(q) * k]; }, w = q => mix(.165, .175, smooth(0, PI, q)), Q0 = .5, Q1 = PI + .1;
    { const X = Tris(), W = [-1, -.98, .98, 1], D = [-.004, .01, .01, -.004]; for (let i = 0; i < 3; i++) surf(X, (u, v) => { const q = mix(Q0, Q1, v), a = mix(W[i], W[i + 1], u) * w(q); return st(a, q, mix(D[i], D[i + 1], u)); }, i === 1 ? 3 : 1, 14, or); A.add(X.geo()); }
    for (const s of [1, -1]) { const P = [], D = [], N = [], o = cy; for (let i = 0; i <= 14; i++) { const q = mix(Q0, Q1, i / 14), p = st(s * w(q), q, .009); P.push(p); D.push([s, 0, 0]); N.push(nrm([p[0], p[1] - o, p[2] - cz])); } A.add(inkLine(P, D, N, .01), INK); }
    for (const s of [1, -1]) {
      const m = place(S0(s * 1.62, 1.1, -.006), [s, .04, -.05]); drum(A, m, .13, -.03, .026, SV.a, SV.d, { n: 18 }); drum(A, m, .104, .022, .044, SV.l, SV.d, { n: 18, ink: 0 }); drum(A, m, .06, .042, .056, SV.a, SV.d, { n: 14 });
      // うしろの縦の窓：銀の枠と、黒いすき間
      const a = s * (PI - .74), y = 1.335, p = S0(a, y, .006), m2 = place(p, [p[0] / Rx ** 2, (y - cy) / Ry ** 2, (p[2] - cz) / Rz ** 2], [-s * .12, 1, 0]); pad(A, rr(.03, .074, .014, 1), m2, -.012, .026, .005, [SV.a, SV.l, SV.d]); pad(A, rr(.014, .056, .008, 1), m2, .02, .028, .002, [0x2b3444, 0x2b3444, 0x2b3444], { ink: 0 });
    }
    // 排気口：白い枠の中に銀の口・黒いすき間3本
    { const m = place([0, 1.078, cz - Rz - .004], [0, .04, -1]), tp = (w0, w1, h0, h1) => [[-w0, h0], [w0, h0], [w1, h1], [-w1, h1]]; pad(A, tp(.225, .165, -.088, .1), m, .0, .032, .01, [wh, 0xffffff, 0xb9c4d4]); pad(A, tp(.172, .128, -.074, .066), m, .02, .055, .012, [gy, 0xe6ebf2, 0x8590a2]); for (const y of [-.045, -.006, .033]) { const q = .134 - (y + .074) * .26, Y = Tris(); Y.quad(m(-q, y - .01, .058), m(q, y - .01, .058), m(q, y + .01, .058), m(-q, y + .01, .058), 0x3a4558); A.add(decal(Y)); } }
    turn(A, [0, cz * .5], [[.135, 1.55], [.135, 1.588], [.098, 1.595], [.086, 1.628], [.0, 1.633]], 14, [SV.d, SV.l, SV.a, SV.l]);
    return { felt: A.geo() };
  }
  function radarDish() {   // 原点は首ふりの軸。+z の上へ向く皿
    const D = Bag(), wh = 0xf2f5fa, or = 0xf07828, t = RDR.tilt, m = place([0, .175, .02], [0, sin(t), cos(t)]), R = .155;
    pipe(D, [[0, 0, 0], [0, .1, -.03]], .03, 8, SV.a); D.add(new T.SphereGeometry(.045, 8, 6), SV.l, at(0, .125, -.035)); { const a = [0, .125, -.035], b = m(0, 0, -.05); pipe(D, [a, b], .022, 6, SV.d); }
    lathe(D, m, [[0, -.062], [.09, -.042], [R, .018]], 16, [0xe6ebf2, wh]); lathe(D, m, [[R, .018], [R + .014, .03], [R - .014, .034]], 16, or); lathe(D, m, [[R - .014, .034], [.08, -.024], [0, -.042]], 16, [0xe9edf4, 0xd3dae4]);
    pipe(D, [m(0, 0, -.04), m(0, 0, .14)], .012, 7, SV.d); lathe(D, m, [[.032, -.045], [.02, -.01], [0, -.008]], 10, SV.a);
    return { dish: D.geo(), tip: m(0, 0, .16) };
  }
  HEAD.head_space_radar = () => {
    const s = once('radarHat', radarHat), d = once('radarDish', radarDish), g = new T.Group(), b = orb('cyan', once('radarTip', () => { const q = outlineNormals(new T.SphereGeometry(.046, 12, 8)); SHARED.add(q); return q; }), [[0, '#e8ffff'], [.45, '#8ff6ff'], [.8, '#2fd9ee'], [1, '#149fbf']]), h = halo(0x3fe4ff, .13, ...d.tip); b.position.set(...d.tip); g.add(meshOf(d.dish, M.armor()), b, h); g.position.y = RDR.y; g.rotation.y = -.5; let ph = 0, w = 0;
    // S.aim：さがし物の方向（体から見た角。なければゆっくり回る）・S.near：近さ 0〜1（点滅が速くなる）
    return { parts: { head: onHead(meshOf(s.felt, M.felt()), g) }, tick(dt, S) {
      if (S.aim != null) { let q = S.aim - g.rotation.y; q -= Math.round(q / TAU) * TAU; w += (clamp(q * 6, -7, 7) - w) * (1 - Math.exp(-10 * dt)); } else w += (.9 - w) * (1 - Math.exp(-3 * dt)); g.rotation.y += w * dt;
      const n = S.near || 0; ph += dt * mix(.7, 5, n); const k = Math.pow(.5 + .5 * cos(ph * TAU), 2); b.material.color.setScalar(mix(.82, 1.1, k)); h.set(.3 + .45 * k); } };
  };

  // ===== 結び目（リボン・はちまき・帯）：m の面に、左右の輪・まん中の玉・たれ2本 =====
  // w 輪の長さ・h 輪の太さ・t たれの長さ・sp たれの開き・cols [色, 明るい, 暗い]・d 奥行き・loops 0 なら輪なし
  function bow(B, m, o) {
    const { w = .12, h = .1, t = .16, tw = .05, sp = .4, cols, d = .035, loops = 1, knot = .03, up = 0 } = o;
    if (loops) for (const s of [1, -1]) {
      const P = [[0, -.012], [w * .5, -h * .42], [w * .95, -h * .5], [w * 1.04, -h * .1], [w * 1.02, h * .34], [w * .88, h * .52], [w * .45, h * .36], [0, .012]].map(([x, y]) => [x, y + up * x / w]), Q = s > 0 ? P : flipX(P); pad(B, Q, m, 0, d, .01, cols);
      const D = [[w * .62, -h * .16], [w * .93, -h * .24], [w * .9, h * .2], [w * .6, h * .1]].map(([x, y]) => [s * x, y + up * x / w]), X = Tris(), c = D.map(p => m(p[0], p[1], d + .002)); if (s > 0) X.quad(...c, cols[2]); else X.quad(...c.reverse(), cols[2]); B.add(decal(X));
    }
    for (const s of [1, -1]) if (t) { const c = cos(sp), e = sin(sp), P = [[-tw * .3, 0], [tw * .3, 0], [tw * .62, -t], [tw * .1, -t * .86], [-tw * .5, -t * .97]].map(([x, y]) => [x * c - y * e, x * e + y * c]), Q = P.slice().reverse(); pad(B, s > 0 ? Q : flipX(Q), m, 0, d * .7, .006, cols); }
    pad(B, rr(knot * 1.05, knot, knot * .4, 2), m, 0, d * 1.5, .012, [cols[0], cols[1], cols[2]]);
  }

  // ===== 5. おりがみ侍セット =====
  // 頭：角ばった折り紙のかぶと。青い三角の屋根・白い折り返し・横に白いふちの吹き返し・前の上に青い三角2つ・額に金の丸
  const OG = { a: 0x3a82c4, l: 0x62a5e2, d: 0x2a639c, w: 0xf4f7fc, wd: 0xc6d2e6, g: 0xe8bf3a };
  // 兜：青い紙を折って作った形。平らな面と折り目だけで作る（2026-12-25 作者「お手本と似ていない・おりがみらしくない」→ 作り直し）
  // 青い山（てっぺんは1点・うしろのまん中に折り重ね）→ 下のふちを白い裏が見えるように折り返した帯（前とうしろのまん中がV字に下がり、横は外へはねる）→ 額の白い三角と金のボタン → 三角の両わきから出る青い折り角 → 横の吹き返し（青いふちの四角）
  function kabuto() {
    const F = Bag(), A = Bag(), hf = [0, .5, 1.0, 1.57, 2.15, 2.65, PI], as = [...hf, ...hf.slice(1, -1).reverse().map(a => TAU - a)], N = as.length, ix = i => { i %= N; return i < 7 ? i : N - i; }, V = (K, i, d = 0) => { const [r, y] = K[ix(i)]; return ang(as[i % N], r + d, y); }, cr = (...L) => { const g = pipeG(L, .0045, 0x1d3f66, 4); F.add(decal({ geo: () => g })); };
    // 青い山：下の輪・中の輪・てっぺん
    const B0 = [[.39, 1.25], [.4, 1.255], [.42, 1.255], [.455, 1.235], [.47, 1.215], [.47, 1.2], [.475, 1.185]], B1 = [[.272, 1.445], [.28, 1.435], [.3, 1.415], [.33, 1.4], [.338, 1.39], [.335, 1.388], [.342, 1.385]], TP = [0, 1.63, -.005], c0 = [OG.a, OG.a, OG.d, OG.a, OG.a, OG.l], c1 = [OG.l, OG.a, OG.d, OG.a, OG.l, OG.l], X = Tris();
    for (let i = 0; i < N; i++) { const k = i < 6 ? i : N - 1 - i; i < 6 ? X.quad(V(B0, i), V(B0, i + 1), V(B1, i + 1), V(B1, i), c0[k]) : X.quad(V(B0, i + 1), V(B1, i + 1), V(B1, i), V(B0, i), c0[k]); X.tri(V(B1, i), V(B1, i + 1), TP, c1[k]); }
    // うしろのまん中の折り重ね（細い三角が2まい、まん中で合わさる）
    { const o = (x, K, d) => { const p = V(K, 6, d); return [x, p[1], p[2]]; }; for (const s of [1, -1]) { const t = [0, TP[1] + .004, TP[2] - .012], a = o(s * .052, B1, .012), b = o(s * .085, B0, .012), m1 = o(0, B1, .03), m0 = o(0, B0, .034), T3 = (p, q, r, c) => s > 0 ? X.tri(p, q, r, c) : X.tri(p, r, q, c); T3(t, a, m1, OG.d); T3(m1, a, b, OG.a); T3(m1, b, m0, OG.d); cr(t, a, b); cr(t, m1, m0); } }
    F.add(X.geo());
    for (const i of [2, 4, N - 2, N - 4]) cr(TP, V(B1, i, .002), V(B0, i, .002)); cr(TP, V(B1, 0, .002), V(B0, 0, .002));
    // 白い折り返しの帯：外の面・裏・上下のふち
    { const Tt = [[.408, 1.262], [.41, 1.278], [.43, 1.285], [.468, 1.262], [.49, 1.238], [.492, 1.218], [.497, 1.19]], Bt = [[.448, 1.155], [.445, 1.185], [.472, 1.19], [.578, 1.118], [.542, 1.085], [.528, 1.06], [.562, 1.026]], Y = Tris(), t = .016;
      for (let i = 0; i < N; i++) { const j = i + 1, k = i < 6 ? i : N - 1 - i, c = [0xffffff, 0xe9effa, 0xd6e0ef, 0xd6e0ef, 0xe9effa, 0xffffff][k]; if (i < 6) { Y.quad(V(Bt, i), V(Bt, j), V(Tt, j), V(Tt, i), c); Y.quad(V(Bt, i, -t), V(Tt, i, -t), V(Tt, j, -t), V(Bt, j, -t), OG.wd); } else { Y.quad(V(Bt, j), V(Tt, j), V(Tt, i), V(Bt, i), c); Y.quad(V(Bt, j, -t), V(Bt, i, -t), V(Tt, i, -t), V(Tt, j, -t), OG.wd); } Y.quad(V(Tt, i), V(Tt, j), V(Tt, j, -t * 1.6), V(Tt, i, -t * 1.6), 0xffffff); Y.quad(V(Bt, i, -t), V(Bt, j, -t), V(Bt, j), V(Bt, i), OG.wd); }
      F.add(Y.geo()); for (const i of [0, 6]) cr(V(Tt, i, .001), V(Bt, i, .001)); }
    // 額の白い三角（まん中に折り目）と、金のボタン
    { const Y = Tris(), b = [0, 1.246, .43], t = [0, 1.492, .285]; for (const s of [1, -1]) { const r = [s * .215, 1.272, .355], q = [s * .215, 1.272, .31], u = [0, 1.492, .245]; if (s > 0) { Y.tri(b, r, t, 0xf4f7fc); Y.quad(r, q, u, t, OG.wd); } else { Y.tri(r, b, t, OG.w); Y.quad(q, r, t, u, OG.wd); } } F.add(Y.geo()); cr([0, 1.4, .342], [0, 1.488, .29]); }
    { const m = place([0, 1.312, .398], [0, .42, 1]); drum(A, m, .08, -.03, .026, GD.a, GD.d, { n: 22 }); drum(A, m, .06, .024, .036, GD.l, GD.d, { n: 20 }); const Z = Tris(); Z.quad(m(-.045, -.012, .037), m(-.028, -.034, .037), m(.04, .026, .037), m(.018, .044, .037), 0xfff3bd); A.add(decal(Z)); }
    for (const s of [1, -1]) {
      const Q = p => [s * p[0], p[1], p[2]], quad = (Y, a, b, c, d, k) => s > 0 ? Y.quad(Q(a), Q(b), Q(c), Q(d), k) : Y.quad(Q(b), Q(a), Q(d), Q(c), k);
      // 青い折り角：三角のわきから外へ開いて、先は横へとがる。まん中で谷に折る
      { const Y = Tris(), a0 = [.1, 1.3, .345], a1 = [.165, 1.275, .345], a2 = [.225, 1.262, .305], t0 = [.285, 1.515, .175], t1 = [.375, 1.508, .165], t2 = [.515, 1.512, .06], bk2 = p => [p[0] - .006, p[1], p[2] - .02], L = [a0, a1, a2, t2, t1, t0];
        quad(Y, a0, a1, t1, t0, OG.l); quad(Y, a1, a2, t2, t1, OG.a); quad(Y, bk2(a1), bk2(a0), bk2(t0), bk2(t1), OG.d); quad(Y, bk2(a2), bk2(a1), bk2(t1), bk2(t2), OG.a); L.forEach((p, i) => { const q = L[(i + 1) % 6]; quad(Y, bk2(p), bk2(q), q, p, OG.d); }); F.add(Y.geo()); cr(Q(a1).map((v, i) => v + (i === 2 ? .002 : 0)), Q(t1).map((v, i) => v + (i === 2 ? .002 : 0))); }
      // 吹き返し：青いふち（4つの斜めの面）の中に白い四角。うしろの面は紙の白
      { const m0 = place([s * .488, 1.225, .125], [s * .84, .14, .54], [s * -.34, 1, .1]), m = (x, y, d) => m0(s * x, y, d), Y = Tris(), O = [[-.118, -.128], [.118, -.128], [.118, .128], [-.118, .128]], I = [[-.078, -.066], [.078, -.066], [.078, .062], [-.078, .062]], q = (a, b, c, d, k) => s > 0 ? Y.quad(a, b, c, d, k) : Y.quad(b, a, d, c, k), co = [OG.d, OG.a, 0x8cc4f0, OG.l];
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(m(...O[i], 0), m(...O[j], 0), m(...I[j], .046), m(...I[i], .046), co[i]); q(m(...O[i], -.03), m(...O[j], -.03), m(...O[j], 0), m(...O[i], 0), OG.wd); cr(m(...O[i], .002), m(...I[i], .047)); }
        const ctr = m(.03, 0, .052); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a = m(...I[i], .046), b = m(...I[j], .046); s > 0 ? Y.tri(a, b, ctr, [0xe3eaf6, 0xffffff, 0xffffff, OG.w][i]) : Y.tri(b, a, ctr, [0xe3eaf6, 0xffffff, 0xffffff, OG.w][i]); }
        q(m(...O[1], -.03), m(...O[0], -.03), m(...O[3], -.03), m(...O[2], -.03), OG.w); F.add(Y.geo()); cr(m(...I[0], .047), m(...I[1], .047), m(...I[2], .047), m(...I[3], .047), m(...I[0], .047)); }
    }
    return { felt: F.geo(), armor: A.geo() };
  }
  HEAD.head_origami_samurai = headOf('kabuto', kabuto);
  // 体：紙の陣羽織（白いえり・金のふち・すその切れこみ）・お腹で結んだ青いひも・背中に大きなダブルクリップ（持ち手は fly で翼のように開く）
  function jinbaori() {
    const open = y => mix(.5, .36, smooth(.35, .8, y)) + .1 * smooth(.35, .1, y);
    const c = coat('jinbaori', { y0: b => mix(.1, .155, smooth(.5, .9, b)) + .17 * max(0, 1 - abs(b - 1.5) / .2) + .17 * max(0, 1 - (PI - b) / .36), y1: NECK(.86, .85), open, out: (a, y) => .034 + .115 * Math.pow(smooth(.5, .08, y), 1.2) + .02 * smooth(.8, 1.0, y), lip: OG.g, inn: OG.d, nl: 7, nb: 8, Y0: .02, Y1: 1.12,
      draw: d => {
        d.fill(OG.a); d.both(s => { d.poly([[s * .8, 0], [s * 1.05, 0], [s * .9, .6]], OG.d); d.poly([[s * 2.05, 0], [s * 2.35, 0], [s * 2.3, .55]], OG.d); d.poly([[s * 1.15, .02], [s * 1.5, .3], [s * 1.42, .02]], OG.l); d.poly([[s * 2.6, .9], [s * PI, .82], [s * PI, .9]], OG.l); d.line([[s * 2.62, .2], [s * 2.55, .9]], OG.d, .007); });
        d.front(.155, INK); d.front(.147, OG.g); d.front(.125, OG.w); d.both(s => { d.poly([[s * .42, .66], [s * .62, .7], [s * .6, .6]], OG.wd); d.poly([[s * .5, .1], [s * .62, .1], [s * .58, .45]], OG.wd); }); d.front(.018, OG.g);
        d.ringH(.028, OG.g); d.ringH(.006, INK); d.high(.034, OG.g); d.low(.03, OG.g);
      } }), F = c.F, A = Bag(), cl = 0x343a44, cll = 0x4d5563, cld = 0x23272f;
    // 肩の角：腕の上にかぶさる紙の三角
    for (const s of [1, -1]) panel(F, (u, v) => { const a = s * mix(1.0, 2.15, s > 0 ? u : 1 - u), w = sin((s > 0 ? u : 1 - u) * PI); return onBody(a, mix(1.0 + .025 * w, .97 - .1 * w, 1 - v), mix(.03, .045 + .15 * w, 1 - v)); }, 8, 2, .022, OG.a, OG.g);
    // お腹のひも
    { const P = [], N = []; for (let i = 0; i <= 8; i++) { const a = mix(-.62, .62, i / 8); P.push(onBody(a, .425 + .03 * a * a, .022 + .04 * smooth(.35, .55, abs(a)))); N.push([sin(a), 0, cos(a)]); } strap(F, P, N, .04, .018, OG.d, 0x1d4a78); bow(F, place(onBody(0, .425, .03), [0, 0, 1]), { w: .115, h: .085, t: .17, tw: .06, sp: .42, cols: [OG.d, OG.a, 0x1d4a78] }); }
    // クリップの黒い胴（三角の筒。たて長）：体の側が広く、先に丸めたふち
    { const m = bk(0, .63, -.52), H = .235; for (const s of [1, -1]) { const w = [[s * .14, -.02], [s * .034, .215], [s * .014, .205], [s * .085, -.02]], X = Tris(), q = (i, y) => m(w[i][0], y, w[i][1]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, L = [q(i, -H), q(j, -H), q(j, H), q(i, H)]; s > 0 ? X.quad(...L.reverse(), i ? cld : cl) : X.quad(...L, i ? cld : cl); } for (const e of [1, -1]) { const L = [0, 1, 2, 3].map(i => q(i, e * H)); s * e > 0 ? X.quad(...L, cll) : X.quad(...L.reverse(), cll); } A.add(X.geo()); pipe(A, [m(s * .03, -H - .005, .215), m(s * .03, H + .005, .215)], .021, 8, cll, 1); }
      pad(A, [[-.15, -H], [.15, -H], [.15, H], [-.15, H]], m, -.05, -.005, .008, [cl, cll, cld], { ink: 1 }); }
    return { tex: c.tex, m: c.m, felt: F.geo(), armor: A.geo() };
  }
  // クリップの持ち手（銀の針金）。原点は丸めたふち。0 右・1 左
  const clipWire = () => { const B = Bag(), K = [[0, .15, 0], [0, .13, .03], [0, .055, .15], [0, .06, .2], [0, .115, .27], [0, .12, .34], [0, .06, .395], [0, 0, .405]], P = Array.from({ length: 17 }, (_, i) => crv(K, i / 16)), L = [...P, ...P.slice(0, -1).reverse().map(([x, y, z]) => [x, -y, z])].map(([x, y, z]) => [x, y, -z]); pipe(B, L, .0165, 7, 0xc5d0dc, 1); const g = B.geo(); return rig([[g, 0, [1]], [g, 1, [1]]]); };
  BODY.body_origami_samurai = () => {
    const s = once('jinbaori', jinbaori), [wg, put] = rigGeo(once('clipWire', clipWire)), M4 = [new T.Matrix4(), new T.Matrix4()]; let k = 0, v = 0, last = 9;
    const pose = q => { M4.forEach((m, i) => { const e = i ? -1 : 1; m.makeRotationY(-e * q).setPosition(e * .034, .63, -.735); }); put(M4); }; pose(.07);
    return { parts: back([meshOf(s.tex, s.m), meshOf(s.felt, M.felt()), meshOf(s.armor, M.armor()), meshOf(wg, M.steel())]), tick(dt, S) {
      // 走ると少しカタカタ・飛ぶときは左右へパカッと開く
      const to = .07 + S.fly * 1.15 + min(S.v / 6.4, 1.3) * (1 - S.air) * .22 * abs(sin(S.t * 13)); v += ((to - k) * 260 - v * 20) * min(dt, .04); k = clamp(k + v * min(dt, .04), 0, 1.5); if (abs(k - last) > .002) { last = k; pose(k); }
    } };
  };

  // ===== 6. つみきビルド・アーマー =====
  const WB = { r: [0xd94b43, 0xef7a6c, 0xa8332f], b: [0x4482c4, 0x71a8e0, 0x2f5f96], y: [0xf0be62, 0xffdc98, 0xbf8a3c] };
  // つみき：角を落とした木の箱。w・h 半分の大きさ・木目の線つき
  function wood(B, m, w, h, d0, d1, c, o) { const k = WB[c], bv = min(.014, w * .3, h * .3); pad(B, [[-w, -h], [w, -h], [w, h], [-w, h]], m, d0, d1, bv, k, Object.assign({ back: 1, ink: 0 }, o)); if (!(o && o.plain)) { const X = Tris(), hz = w >= h; for (const [t, a, b] of [[-.35, -.7, .3], [.3, -.2, .75]]) { const e = .0045, P = hz ? [[a * w, t * h - e], [b * w, t * h + e * .4], [b * w, t * h + e], [a * w, t * h + e]] : [[t * w - e, a * h], [t * w + e, a * h], [t * w + e, b * h], [t * w - e * .4, b * h]]; X.quad(...P.map(p => m(p[0], p[1], d1 + .002)), k[2]); } B.add(decal(X)); } }
  function blockCrown() {
    const B = Bag(), n = 10;
    for (let i = 0; i < n; i++) { const a0 = i / n * TAU, w = wrap0(a0), hn = w > 1 && w < 1.5, a = w > .5 && w < 1 ? a0 - Math.sign(PI - a0) * .06 : a0, m = place(ang(a, hn ? .268 : .35, 1.325), [sin(a), 0, cos(a)]); wood(B, m, w > .5 && w < 1 ? .088 : hn ? .118 : .112, .068, -.045, .05, i % 2 ? 'r' : 'b'); }
    for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * TAU + .0, w = wrap0(a); if (w < .5) continue; const h = i % 2 ? .04 : .052, m = place(ang(a, .355, 1.393 + h), [sin(a), 0, cos(a)]); wood(B, m, .052, h, -.045, .04, 'y', { plain: i % 2 }); }
    // 中の台（頭のてっぺんが見えないすき間をふさぐ）はなし：頭の白が見えるのは絵のとおり
    // 前の家：黄色い箱（丸い入口）と、赤い三角の屋根
    { const m = place([0, 1.475, .3], [0, 0, 1]), w = .125, h = .09, dr = [[-.045, -h], ...Array.from({ length: 7 }, (_, i) => { const t = PI - i / 6 * PI; return [cos(t) * .045, -.01 + sin(t) * .045]; }), [.045, -h]];
      wood(B, m, w, h, -.13, .055, 'y', { plain: 1 }); { const X = Tris(); for (let i = 1; i < dr.length - 1; i++) X.tri(m(...dr[0], .057), m(...dr[i + 1], .057), m(...dr[i], .057), 0x6b4326); B.add(decal(X)); for (const z of [-.132]) { const Y = Tris(); for (let i = 1; i < dr.length - 1; i++) Y.tri(m(...dr[0], z), m(...dr[i], z), m(...dr[i + 1], z), 0x6b4326); B.add(decal(Y)); } }
      pad(B, [[-.18, .09], [.18, .09], [.012, .25], [-.012, .25]], m, -.165, .09, .012, WB.r, { back: 1, ink: 0 }); }
    return { armor: B.geo() };
  }
  // つみき：受けた瞬間（S.hit）に白く光って、カコンとゆれる。材質は1羽ずつ別にする
  const knock = (ms, gs, y0) => { const mt = M.armor().clone(); for (const m of ms) m.material = mt; let was = 0; return (dt, S) => { const h = S.hit || 0; if (!h && !was) return; was = h; mt.uniforms.uTint.value.setScalar(h * h * .75); const q = h * .03; for (const g of gs) { g.position.set(q * sin(S.t * 90), y0 + q * .8 * abs(sin(S.t * 64)), 0); g.rotation.z = q * .8 * sin(S.t * 76); } }; };
  HEAD.head_block_crown = () => { const m = meshOf(once('blockCrown', blockCrown).armor, M.armor()), g = onHead(m); return { parts: { head: g }, tick: knock([m], [m], m.position.y) }; };
  // 体の面にそった木の板：角 a0〜a1・高さ y0〜y1（関数でもよい）
  function board(B, a0, a1, y0, y1, c, o) { const { out = .05, th = .045, nv = 2, grain = 3 } = o || {}, k = WB[c], f0 = typeof y0 === 'function' ? y0 : () => y0, f1 = typeof y1 === 'function' ? y1 : () => y1, f = (u, v, d = 0) => { const a = mix(a0, a1, u), y = mix(f0(a), f1(a), v); return onBody(a, y, out + d + .012 * sin(v * PI)); }, nu = max(2, Math.ceil((a1 - a0) / .21)); panel(B, f, nu, nv, th, (u, v) => k[0], k[2]);
    const X = Tris(); for (let i = 0; i < grain; i++) { const t = (i + .6) / (grain + .2), u0 = .08 + .37 * ((i * .618) % 1), u1 = min(.94, u0 + .42), n = 4; for (let j = 0; j < n; j++) { const A = mix(u0, u1, j / n), C2 = mix(u0, u1, (j + 1) / n), e = .006 / (f1(0) - f0(0)); X.quad(f(A, t - e, .004), f(C2, t - e, .004), f(C2, t + e, .004), f(A, t + e, .004), i % 2 ? k[1] : k[2]); } } B.add(decal(X)); return f; }
  function blockArmor() {
    const B = Bag(), le = LEA, riv = (a, y, o, r = .02) => rivet(B, place(onBody(a, y, o), [sin(a), 0, cos(a)]), r, GD.a, 8);
    // 前：赤い胸板・青い胴板・下に黄色いとがった板
    board(B, -.86, .86, .545, a => mix(.735, .785, smooth(.2, .8, abs(a))), 'r', { out: .045 }); board(B, -1.12, 1.12, .385, .535, 'b', { out: .055, grain: 2 }); board(B, -.36, .36, a => .175 + .24 * abs(a), .378, 'y', { out: .062, grain: 2 });
    // うしろ：赤い背板・青と黄の胴板・下に赤いとがった板
    board(B, PI - .92, PI + .92, .545, a => .85 - .03 * abs(a - PI), 'r', { out: .045, grain: 4 }); board(B, PI, PI + 1.12, .385, .535, 'b', { out: .055, grain: 2 }); board(B, PI - 1.12, PI, .385, .535, 'y', { out: .055, grain: 2 }); board(B, PI - .42, PI + .42, a => .2 + .16 * abs(a - PI), .378, 'r', { out: .06, grain: 2 });
    for (const s of [1, -1]) {
      // 腰の横の板：赤と黄の2段（外へ少し開く）
      const lo = s > 0 ? .6 : -2.2, hi = s > 0 ? 2.2 : -.6; board(B, lo, hi, .265, .375, 'r', { out: .085, grain: 2, nv: 1 }); board(B, lo + .02, hi - .02, .15, .258, 'y', { out: .125, grain: 2, nv: 1 });
      // わきの革帯（鋲つき）
      { const P = [], N = []; for (let i = 0; i <= 6; i++) { const a = s * mix(1.0, 2.14, i / 6); P.push(onBody(a, .46, .062)); N.push([sin(a), 0, cos(a)]); } strap(B, P, N, .062, .018, le.a, le.d); for (const a of [1.04, 2.1]) riv(s * a, .46, .08); }
      // 肩の革帯：胸板から肩をこえて背板へ
      { const K0 = [[.62, .7], [.86, .84], [1.1, .97], [1.57, 1.05], [2.05, .99], [2.35, .88], [2.5, .77]], P = [], N = []; for (let i = 0; i <= 14; i++) { const [a, y] = crv(K0, i / 14); P.push(onBody(s * a, y, .012 + .042 * smooth(.35, .5, abs(i / 14 - .5)))); N.push([sin(s * a), .25, cos(s * a)]); } strap(B, P, N, .1, .024, le.a, le.d); riv(s * .66, .725, .078, .024); riv(s * 2.46, .8, .078, .024); }
    }
    // 胸の盾：金のふちの黄色い板にペンペンマーク
    { const m = place(onBody(0, .575, .075), [0, 0, 1]), S0 = [[-.148, .135], [-.148, -.075], [0, -.16], [.148, -.075], [.148, .135], [0, .15]], S1 = S0.map(([x, y]) => [x * .78, y * .78]); pad(B, S0, m, -.05, .03, .014, [GD.a, GD.l, GD.d]); pad(B, S1, m, .02, .038, .004, [0xf4cf68, 0xc08e2e, 0xc08e2e], { ink: 0 }); plate(B, MARK.map(([x, y]) => [x * .165, y * .165 + .0]), m, .03, .05, 0xffe05c, 0xb3822a, { cut: 1 }); for (const [x, y] of [[-.13, .117], [.13, .117], [-.13, -.068], [.13, -.068]]) rivet(B, (a, b, d) => m(a + x, b + y, .03 + d), .012, GD.l, 6); }
    return { armor: B.geo() };
  }
  // 肩当て：ヒレの付け根の座標。弧にそって並ぶ3枚の木の板（前後に長い）
  function blockShoulder(s, sp) {
    const B = Bag(), tl = (.12 - sp) * s, ct = cos(tl), st = sin(tl), w = (x, y, z) => { x = s * x; return [x * ct - y * st, x * st + y * ct, z]; }, dir = (x, y) => { const q = w(x, y, 0), o = w(0, 0, 0); return [q[0] - o[0], q[1] - o[1], 0]; };
    [[.25, 'r', .056], [.92, 'b', .058], [1.5, 'y', .05]].forEach(([q, c, h], i) => { const r = .19 + i * .012, m = place(w(.02 + sin(q) * r, -.075 + cos(q) * r, 0), dir(sin(q), cos(q)), dir(-cos(q), sin(q))); wood(B, m, .19, h * 1.18, -.032, .036, c); });
    return B.geo();
  }
  BODY.body_block_armor = () => { const s = once('blockArmor', blockArmor), arm = (k, sp) => meshOf(once('blockSh' + k, () => blockShoulder(k, sp)), M.armor()), g = meshOf(s.armor, M.armor()), a = arm(-1, .3), b = arm(1, .6); return { parts: { ...back([g]), armR: a, armL: b }, tick: knock([g, a, b], [g], g.position.y) }; };

  // 服の面にそった帯（革ベルトなど）：K は [角, 高さ] の並び。w 幅・t 厚み・d 面からの浮き
  function sash(B, c, K, n, w, t, col, side, d = .002) { const P = [], N = []; for (let i = 0; i <= n; i++) { const q = crv(K, i / n); P.push(c.pt(q, typeof d === 'function' ? d(q[0], q[1]) : d)); N.push(c.nOf(q)); } strap(B, P, N, w, t, col, side); return [P, N]; }
  // 布の結び目の尾：原点が結び目で、下（-y）へ のびる先のとがった布（少し反る）
  function tailGeo(key, L, w, cols, o) { return once(key, () => { const B = Bag(), { cv = .12, tip = .3, nv = 5 } = o || {}, f = (u, v) => { const k = 1 - v, W = w * (.35 + .65 * smooth(0, .45, k)) * (1 - smooth(1 - tip, 1, k) * .92); return [(u - .5) * W * 2, -L * k, cv * k * k + .012 * cos((u - .5) * 3)]; }; panel(B, f, 2, nv, .016, cols[0], cols[2]); const X = Tris(); surf(X, (u, v) => { const p = f(1 - u, v); return [p[0] * .96, p[1], p[2] - .034]; }, 2, nv, cols[0]); B.add(X.geo()); return B.geo(); }); }

  // ===== 7. 芸術家セット（服だけ） =====
  const AR = { r: 0xc93b43, rl: 0xe06a6c, rd: 0x8e2430, c: 0xf3efe3, cd: 0xdcd3bf, ck: 0xbdb19a, b: 0x8c6245, bl: 0xae8262, bd: 0x5c3d29 };
  // ベレー：頭のうしろ左へ かたむけて のせる。前のふちはツノの間
  function beret() {
    const B = Bag(), m = place([.01, 1.285, -.075], [.18, 1, -.25], [0, 0, -1]), o = m(0, 0, 0), up = m(0, 0, 1).map((x, i) => x - o[i]);
    const pr = [[.19, .03], [.3, -.012], [.37, .0], [.41, .04], [.425, .095], [.39, .16], [.295, .215], [.15, .243], [0, .248]], X = Tris();
    // 角 t の向き（頭の座標）で、前は小さく・左うしろは ふくらむ
    const g = (u, v) => { const t = u * TAU, [r, d] = crv(pr, v), p = m(cos(t), sin(t), 0), dx = p[0] - o[0], dz = p[2] - o[2], a = Math.atan2(dx, dz), k = 1 - .13 * smooth(1.2, 0, abs(a)) + .1 * max(0, cos(a - 2.4)), w = 1 + .02 * sin(a * 5 + 1) * smooth(.3, .5, v) * smooth(1, .6, v); const q = m(cos(t) * r * k * w, sin(t) * r * k * w, d), A2 = Math.atan2(q[0], q[2]), R2 = hypot(q[0], q[2]), R3 = groove(A2, q[1], R2, .2); return R3 < R2 ? [sin(A2) * R3, q[1], cos(A2) * R3] : q; };
    surf(X, g, 30, 12, (u, v) => v < .24 ? AR.rd : AR.r); B.add(X.geo());
    // ふちの線・てっぺんの光る所・ちょぼ
    { const P = [], D = [], N = []; for (let i = 0; i <= 30; i++) { const p = g(i / 30, .25), q = g(i / 30, .1); P.push(p); D.push(nrm(p.map((x, k) => x - q[k]))); N.push(up.map(x => -x)); } B.add(inkLine(P, D, N, .008), INK); }
    pipe(B, [m(0, 0, .235), m(.004, .004, .28), m(.02, .016, .32)], .02, 7, AR.rd, 1);
    return { felt: B.geo() };
  }
  HEAD.head_artist_beret = headOf('beret', beret);
  function smock() {
    const c = coat('smock', { y0: b => .2 + .02 * smooth(1, 2, b), y1: sym([[0, .705], [.45, .72], [.68, .83], [.86, .93], [1.1, .995], [1.57, 1.03], [2.1, .985], [PI, .9]]), hole: { a: 1.57, y: .82, ra: .37, ry: .17 }, out: (a, y) => .03 + .1 * Math.pow(smooth(.52, .18, y), 1.3) + .008 * sin(a * 9) * smooth(.4, .2, y), lip: AR.cd, inn: AR.ck, nl: 7, nb: 7, Y0: .1,
      draw: d => {
        d.fill(AR.c); d.both(s => { for (const [a, w, y] of [[.95, .1, .52], [1.9, .1, .5], [2.55, .08, .46], [.35, .06, .33]]) d.poly([[s * (a - w), .1], [s * (a + w), .1], [s * a, y]], AR.cd); d.line([[s * 1.25, .2], [s * 1.18, .42]], AR.ck, .008); });
        // ポケット（角の丸いふくろ・点線のぬい目）
        const pk = k => { const P = []; for (let i = 0; i <= 20; i++) { const t = i / 20 * PI; P.push([-.42 * k * Math.sign(cos(t)) * Math.pow(abs(cos(t)), .45), .47 - (.185 * k) * Math.pow(sin(t), .55)]); } return P; };
        d.poly([[-.4, .3], [.4, .3], [.36, .262], [-.36, .262]], AR.cd); d.poly([...pk(1)], 0xf8f5ec, 0x4a4038, .011); d.line(pk(.86).slice(2, -2), AR.ck, .008, [.02, .016]);
        d.low(.022, AR.cd); d.line(Array.from({ length: 41 }, (_, i) => { const a = mix(-PI, PI, i / 40); return [a, d.o.y0(abs(a)) + .03]; }), AR.ck, .007, [.02, .016]);
        d.ringH(.05, AR.bd); d.ringH(.044, AR.b); d.ringH(.01, AR.bl); d.high(.03, AR.cd);
      } }), F = c.F, A = Bag();
    // つりひもの先（生成りのタブ）と茶色の丸ボタン
    for (const s of [1, -1]) { const m = place(c.pt([s * .6, .76], .004), c.nOf([s * .6, .76]), [s * -.35, 1, 0]); pad(F, rr(.05, .062, .03, 3), m, -.01, .014, .008, [AR.c, 0xffffff, AR.cd]); drum(A, place(m(0, -.012, .012), c.nOf([s * .6, .76])), .03, 0, .02, AR.b, AR.bd, { n: 14 }); rivet(A, (x, y, dd) => m(x, y - .012, .03 + dd), .012, AR.bl, 6); }
    // 背中の茶色のX字ひも・横の茶ひも・腰の生成りの帯とリボン
    for (const s of [1, -1]) { sash(F, c, [[s * 1.95, .985], [s * 2.35, .915], [s * 2.75, .79], [s * PI, .665], [s * (PI + .4), .55], [s * (PI + .62), .48]], 12, .064, .02, AR.b, AR.bd, s > 0 ? .004 : .02); sash(F, c, [[s * 1.62, .52], [s * 1.8, .505], [s * 2.1, .475], [s * 2.5, .455]], 7, .05, .016, AR.b, AR.bd, .003); }
    { const K = []; for (let i = 0; i <= 6; i++) K.push([mix(2.2, TAU - 2.2, i / 6), .43 + .012 * cos(i / 6 * TAU)]); sash(F, c, K, 14, .062, .02, 0xf8f5ec, AR.ck, .012); }
    bow(F, place(c.pt([PI, .435], .03), [0, .28, -1]), { w: .16, h: .13, t: .2, tw: .07, d: .045, sp: .36, cols: [0xf8f5ec, 0xffffff, AR.ck] });
    // 首の赤い布とリボンタイ
    { const P = [], N = [], y = sym([[0, .77], [.45, .83], [.9, .945], [1.3, 1.03], [1.57, 1.05], [2.1, 1.01], [PI, .94]]); for (let i = 0; i <= 32; i++) { const a = i / 32 * TAU; P.push(onBody(a, y(a), .012)); N.push([sin(a), .3, cos(a)]); } strap(F, P, N, .036, .02, AR.r, AR.rd); bow(F, place(onBody(0, .765, .04), [0, .1, 1]), { w: .165, h: .15, t: .25, tw: .1, sp: .4, d: .045, knot: .036, cols: [AR.r, AR.rl, AR.rd] }); }
    return { tex: c.tex, m: c.m, felt: F.geo(), armor: A.geo() };
  }
  BODY.body_artist_smock = () => { const s = once('smock', smock); return { parts: back([meshOf(s.tex, s.m), meshOf(s.felt, M.felt()), meshOf(s.armor, M.armor())]) }; };

  // ===== 8. 海賊セット =====
  const PI8 = { n: 0x23334f, nl: 0x40567c, nd: 0x141f33, g: 0xe8b938, r: 0xcc3333, rl: 0xe8625c, rd: 0x8c1f26, b: 0x7a5238, bl: 0xa1744f, bd: 0x4d311f };
  function pirateHat() {
    const F = Bag(), A = Bag(), P0 = PI8;
    // 山（丸い天井）
    const cr = capF({ y0: 1.26, yd: 1.25, gap: .02, H: .33, p: .8, dn: 2 }); { const X = Tris(); capS(X, cr, 26, 6, (a, v) => v > .55 ? 0x2a3d5e : P0.n); F.add(X.geo()); }
    // つば：前は高く立って まん中に切れこみ、左右のうしろの角がとがって、うしろも立つ
    const ro = sym([[0, .385], [.4, .4], [.8, .47], [1.25, .56], [1.72, .635], [2.05, .57], [2.5, .47], [PI, .435]]), yo = sym([[0, 1.69], [.13, 1.69], [.42, 1.645], [.8, 1.545], [1.2, 1.44], [1.72, 1.40], [2.1, 1.41], [2.6, 1.47], [PI, 1.5]]), yi = a => 1.285 - .035 * smooth(.6, PI, wrap0(a));
    const br = (u, v, d = 0) => { const a = mix(-PI, PI, u), w = v < .8 ? v / .8 * .91 : .91 + (v - .8) / .2 * .09, r0 = .365, y0 = yi(a), nt = .085 * sqrt(max(0, 1 - (wrap0(a) / .135) ** 2)), r = mix(r0, ro(a), Math.pow(w, .62)) + d, y = mix(y0, yo(a) - nt, mix(Math.pow(w, 1.35), w, smooth(1.1, .3, wrap0(a)))); return ang(a, groove(a, y, r, .4), y - d * .4); };
    panel(F, br, 60, 5, .024, (u, v) => v > .8 ? P0.g : P0.n, P0.nd);
    // うらがわ（内がわ）の金のふち
    { const X = Tris(); surf(X, (u, v) => { const p = br(1 - u, mix(.8, 1, v), -.03); return p; }, 48, 1, P0.g); F.add(X.geo()); }
    // 前のペンペンマーク
    { const m = place([0, 1.455, .383], [0, .1, 1]); plate(A, MARK.map(([x, y]) => [x * .125, y * .125]), m, -.02, .02, 0xffd94a, 0xb3822a, { cut: 1 }); }
    // 赤いバンダナの帯と結び目
    { const P = [], N = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, y = 1.235 - .035 * smooth(.5, PI, wrap0(a)); P.push(ang(a, min(surfR(y) + .012, groove(a, y, surfR(y) + .012)), y)); N.push([sin(a), .3, cos(a)]); } strap(F, P, N, .1, .016, P0.r, P0.rd); }
    pad(F, rr(.045, .05, .02, 2), place([0, 1.185, -.395], [0, .1, -1]), -.02, .04, .016, [P0.r, P0.rl, P0.rd]);
    return { felt: F.geo(), armor: A.geo() };
  }
  // 結び目からのびる2本の布。走ると なびく
  // up：上へ はねる短い2本も足す
  const tails2 = (key, L, w, cols, at, o = {}) => {
    const n = o.up ? 4 : 2, [g, put] = rigGeo(once(key + 'Rig', () => { const q = tailGeo(key, L, w, cols, o); return rig(Array.from({ length: n }, (_, i) => [q, i, [1]])); })), J = Array.from({ length: n }, (_, i) => { const s = i % 2 ? -1 : 1, u = i > 1, m = new T.Object3D(); m.position.set(at[0] + s * (o.gap || .02), at[1] + (u ? .015 : 0), at[2]); if (u) { m.scale.set(1.05, .8, 1); m.rotation.set(PI - .95 + PI, PI, s * -1.75); m.rotation.set(.25, PI, s * -1.7); } else m.rotation.set(o.rx || .35, PI, s * -(o.sp || .42)); return m; });
    const W = J.map((m, i) => wag(m, { lift: i > 1 ? -.35 : .95, amp: i > 1 ? .07 : .12, f: 11 + i * 1.7, ph: i * 2.1, side: .1 })), A = J.map(() => new T.Matrix4()), go = () => { J.forEach((m, i) => { m.updateMatrix(); A[i].copy(m.matrix); }); put(A); }; go();
    return [[meshOf(g, M.felt())], (dt, S) => { W.forEach(f => f(dt, S)); go(); }];
  };
  HEAD.head_pirate_hat = headOf('pirateHat', pirateHat, (s, g) => { const [t, tick] = tails2('pirateTail', .38, .1, [PI8.r, PI8.rl, PI8.rd], [0, 1.18, -.43], { sp: .46, rx: .3, gap: .035 }); g.add(...t); return { tick }; });
  function pirateVest() {
    const P0 = PI8, open = y => .56 + .06 * smooth(.6, .88, y), y1 = sym([[0, .86], [.62, .86], [.85, .885], [1.1, .95], [1.57, 1.035], [2.1, .99], [PI, .93]]);
    const c = coat('pirate', { y0: b => .15 + .15 * max(0, 1 - (PI - b) / .3) + .02 * smooth(1.2, .6, b), y1, open, hole: { a: 1.57, y: .83, ra: .35, ry: .16 }, out: (a, y) => .034 + .085 * Math.pow(smooth(.48, .12, y), 1.3), lip: P0.g, inn: P0.nd, nl: 6, nb: 8, Y0: .08,
      draw: d => {
        d.fill(P0.n); d.both(s => { d.poly([[s * 1.0, .1], [s * 1.2, .1], [s * 1.12, .5]], P0.nd); d.poly([[s * 2.1, .1], [s * 2.35, .1], [s * 2.25, .5]], P0.nd); d.poly([[s * 2.0, .7], [s * 2.3, .95], [s * 2.12, .95]], P0.nl); });
        d.front(.034, P0.g); d.both(s => { for (const y of [.73, .6, .3]) { d.line([[s * .7, y], [s * .92, y]], 0x8a6418, .026); d.line([[s * .7, y], [s * .92, y]], P0.g, .015); } });
        d.ringH(.034, P0.g); d.ringH(.008, INK); d.high(.034, P0.g); d.low(.034, P0.g);
      } }), F = c.F, A = Bag(), pt = c;
    for (const s of [1, -1]) for (const y of [.73, .6, .3]) { const q = [s * .93, y]; rivet(A, place(c.pt(q, .004), c.nOf(q)), .026, GD.a, 10); }
    // 斜め掛けの革：右肩 → 左の腰 → 背中を回って右肩へ（輪）。もう1本は左肩 → 背中 → 右の腰
    const bare = (a, y) => abs(a) < open(y) + .02 ? -.004 : .006, K1 = [[-1.6, .995], [-1.2, .965], [-.8, .875], [-.4, .765], [0, .655], [.4, .555], [.8, .465], [1.2, .4], [1.6, .37], [2.0, .40], [2.45, .5], [2.85, .61], [PI + .1, .7], [PI + .5, .82], [PI + .85, .93], [PI + 1.25, .98], [TAU - 1.6, .995]];
    sash(F, c, K1, 40, .1, .024, P0.b, P0.bd, bare); sash(F, c, [[1.8, 1.0], [2.0, .975], [2.25, .92], [2.7, .8], [PI, .665], [PI + .45, .53], [PI + .85, .43], [PI + 1.2, .38], [PI + 1.6, .36]], 18, .1, .024, P0.b, P0.bd, .034);
    // 四角いバックル・革のとめ輪
    { const at1 = t => { const q = crv(K1, t), e = crv(K1, t + .01), p = c.pt(q, .03), p2 = c.pt(e, .03), dx = p2.map((x, i) => x - p[i]), n = c.nOf(q), up = [n[1] * dx[2] - n[2] * dx[1], n[2] * dx[0] - n[0] * dx[2], n[0] * dx[1] - n[1] * dx[0]]; return place(p, n, up); }, m = at1(.222), o = rr(.078, .08, .02, 2), i2 = rr(.05, .052, .01, 2); frame(A, o, i2, m, -.012, .026, GD.a, GD.d); around(A, o, m, .008); pad(A, rr(.045, .009, .004, 1), place(m(-.02, 0, 0), m.f), .008, .03, .004, [GD.l, GD.l, GD.d]); const k = at1(.285); pad(F, rr(.02, .064, .008, 1), k, -.02, .014, .006, [P0.bl, P0.bl, P0.bd]); }
    return { tex: c.tex, m: c.m, felt: F.geo(), armor: A.geo() };
  }
  BODY.body_pirate_vest = () => { const s = once('pirateVest', pirateVest); return { parts: back([meshOf(s.tex, s.m), meshOf(s.felt, M.felt()), meshOf(s.armor, M.armor())]) }; };

  // ===== 9. 忍者セット =====
  const NJ = { n: 0x2b3852, nl: 0x475877, nd: 0x1a2336, y: 0xe8be40, yd: 0x9c7417, r: 0xc93636, rl: 0xe4685f, rd: 0x86202a, p: 0xe8dec3, pd: 0xbfae86, g: 0xd9a738 };
  // はちまき：太い布（上下にしわの線）・額に金の板（丸いえんばん・びょう4つ）・うしろの結び目
  function ninjaBand() {
    const F = Bag(), A = Bag(), yc = a => 1.302 - .05 * smooth(.4, PI, wrap0(a)), hh = .072, f = (u, v, d = 0) => { const a = -u * TAU, y = yc(a) + (v * 2 - 1) * hh, r = surfR(y) + .02 + .012 * sin(v * PI) + d; return ang(a, groove(a, y, r), y); }, X = Tris();
    surf(X, (u, v) => f(1 - u, v), 44, 3, (u, v) => NJ.n); F.add(X.geo());
    for (const [v, q] of [[0, -1], [1, 1]]) { const P = [], D = [], N = []; for (let i = 0; i <= 44; i++) { const a = -(1 - i / 44) * TAU; P.push(f(1 - i / 44, v)); D.push([0, q, 0]); N.push([sin(a), 0, cos(a)]); } F.add(inkLine(P, D, N, .012), INK); const Y = Tris(); surf(Y, (u, w) => { const p = f(1 - u, v), t = v ? w : 1 - w, a = -(1 - u) * TAU, k = 1 - t * .06; return [p[0] * k, p[1], p[2] * k]; }, 44, 1, NJ.nd); F.add(Y.geo()); }
    { const Y = Tris(); for (const [a0, a1, v0, v1] of [[1.0, 2.1, .7, .55], [1.5, 2.9, .3, .42], [-1.0, -2.0, .68, .58], [-1.6, -2.9, .28, .4]]) { const n = 5, q = (t, e) => f(1 - ((mix(a0, a1, t) / TAU) % 1 + 1) % 1, mix(v0, v1, t) + e, .003); for (let i = 0; i < n; i++) { const L = [q(i / n, -.035), q((i + 1) / n, -.035), q((i + 1) / n, .035), q(i / n, .035)]; Y.quad(...(a1 > a0 ? L : L.reverse()), NJ.nd); } } F.add(decal(Y)); }
    // 金の板：額の丸みに合わせて反らす
    { const q = (u, v) => { const a = mix(-.5, .5, u), y = yc(0) + (v * 2 - 1) * .078; return ang(a, max(surfR(y) + .062, surfR(yc(0)) + .034) - .02 * abs(a), y); }; panel(A, q, 6, 4, .03, GD.a, GD.d); const m = place([0, yc(0), surfR(yc(0)) + .076], [0, .12, 1]); drum(A, m, .046, -.01, .022, GD.a, GD.d, { n: 16 }); drum(A, m, .03, .02, .034, GD.l, GD.d, { n: 14, ink: 0 }); for (const s of [1, -1]) for (const e of [1, -1]) { const a = s * .42, y = yc(0) + e * .045; rivet(A, place(ang(a, surfR(y) + .053, y), [sin(a), .4, cos(a)]), .013, GD.l, 6); } }
    pad(F, rr(.05, .055, .022, 2), place([0, 1.252, -.375], [0, .1, -1]), -.02, .045, .018, [NJ.n, NJ.nl, NJ.nd]);
    return { felt: F.geo(), armor: A.geo() };
  }
  HEAD.head_ninja_band = headOf('ninjaBand', ninjaBand, (s, g) => { const [t, tick] = tails2('ninjaTail', .42, .068, [NJ.n, NJ.nl, NJ.nd], [0, 1.25, -.41], { sp: .5, up: 1 }); g.add(...t); return { tick }; });
  // 胴着：黄色いえりを左前に合わせる・あみの肌着・赤い帯・すその左右の切れこみ・ふくらんだズボン。背中に巻物をななめに背負う
  function dogi() {
    const y1 = sym([[0, .79], [.35, .80], [.75, .875], [1.05, .945], [1.3, 1.0], [1.57, 1.035], [2.1, 1.0], [PI, .955]]);
    const c = coat('dogi', { y0: b => .265 + .1 * max(0, 1 - abs(b - 1.45) / .16), y1, out: (a, y) => .036 + .075 * Math.pow(smooth(.44, .26, y), 1.2) * 1.25 + .012 * smooth(.5, .62, y), lip: NJ.nd, inn: NJ.nd, hole: { a: 1.57, y: .83, ra: .35, ry: .16 }, nl: 6, nb: 7, Y0: .22,
      draw: d => {
        d.fill(NJ.n); d.both(s => { d.poly([[s * 1.1, .46], [s * 1.35, .46], [s * 1.12, .72]], NJ.nd); d.poly([[s * 2.1, .46], [s * 2.35, .46], [s * 2.2, .75]], NJ.nd); d.poly([[s * .75, .24], [s * .9, .24], [s * .8, .42]], NJ.nd); d.poly([[s * 2.2, .24], [s * 2.4, .24], [s * 2.28, .42]], NJ.nd); });
        // えりの間：あみの肌着（白い体の上にこげ茶のあみ）
        const V = [[-.62, .92], [.62, .92], [-.02, .585]]; d.poly(V, 0x8f8577); { const x = d.x; x.save(); x.beginPath(); V.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](d.px(p[0]), d.py(p[1]))); x.clip(); for (let i = -16; i < 17; i++) for (const e of [1, -1]) d.line([[i * .075 - .4 * e, .55], [i * .075 + .4 * e, .95]], 0x3d342d, .0075); x.restore(); }
        d.line([[-.17, .2], [-.17, .5]], NJ.yd, .052); d.line([[-.17, .2], [-.17, .5]], NJ.y, .04);
        d.ringH(.02, NJ.nd); d.low(.03, NJ.nl); d.low(.012, INK);
      } }), F = c.F, A = Bag();
    // えり：右前（下）・左前（上）。うしろの首まわりまで続く
    { const nk = (s, a0, n, d) => { const K = []; for (let i = 0; i <= n; i++) { const a = mix(a0, PI + .02, i / n); K.push([s * a, y1(a) - .012]); } return K; };
      sash(F, c, [[-.02, .56], [-.2, .64], [-.42, .74], [-.66, .83], ...nk(-1, .86, 8)], 30, .06, .018, NJ.y, NJ.yd, .002); sash(F, c, [[-.2, .47], [-.05, .555], [.16, .645], [.4, .74], [.66, .83], ...nk(1, .86, 8)], 32, .06, .02, NJ.y, NJ.yd, .012); }
    // 帯と前の結び目
    { const P = [], N = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * TAU; P.push(onBody(a, .45, .038)); N.push([sin(a), 0, cos(a)]); } strap(F, P, N, .088, .024, NJ.r, NJ.rd); const Y = Tris(); for (const [a0, a1, y] of [[.5, 1.9, .462], [1.6, 2.9, .438], [-.5, -2.0, .46], [-1.8, -2.9, .44]]) for (let i = 0; i < 4; i++) { const g = (t, e) => onBody(mix(a0, a1, t), y + e + .008 * sin(t * PI), .064), L = [g(i / 4, -.003), g((i + 1) / 4, -.003), g((i + 1) / 4, .003), g(i / 4, .003)]; Y.quad(...(a1 > a0 ? L : L.reverse()), NJ.rd); } F.add(decal(Y)); }
    bow(F, place(onBody(-.12, .45, .06), [-.12, .12, 1]), { w: .1, h: .085, t: .21, tw: .075, sp: .42, d: .04, knot: .036, cols: [NJ.r, NJ.rl, NJ.rd] });
    // ズボン：足首の上まで。前とうしろのまん中は高く（足が2本に見える）
    { const lo = a => { const w = wrap0(a); return .0 + .12 * Math.exp(-((w / .2) ** 2)) + .1 * Math.exp(-(((PI - w) / .3) ** 2)); }, f = (u, v) => { const a = u * TAU, w = wrap0(a), y = mix(lo(a), .36, v), k = .75 + .25 * smooth(0, .35, w) * smooth(0, .4, PI - w); return onBody(a, y, .012 + .062 * k * Math.pow(sin(min(1, v * 1.5) * PI * .55 + .12), .8)); }, X = Tris(); surf(X, f, 36, 5, (u, v) => v < .2 ? NJ.nd : 0x35435f); F.add(X.geo()); const P = [], D = [], N = []; for (let i = 0; i <= 36; i++) { P.push(f(i / 36, 0)); D.push([0, -1, 0]); N.push([sin(i / 36 * TAU), 0, cos(i / 36 * TAU)]); } F.add(inkLine(P, D, N, .014), INK); }
    // 巻物：左下 → 右上（うしろから見て）。紙・赤い帯・両端の金の軸
    { const u = nrm([-.78, .66, 0]), m = place([0, .67, -.68], u, [0, 0, -1]), R = .138, H = .41;
      lathe(A, m, [[0, -H - .085], [.05, -H - .085], [.052, -H - .02], [.052, -H], [.085, -H], [R, -H], [R, -H + .1], [R, -.075], [R + .006, -.075], [R + .006, .075], [R, .075], [R, H - .1], [R, H], [.085, H], [.052, H], [.052, H + .02], [.05, H + .085], [0, H + .085]], 16, [GD.a, GD.a, GD.d, NJ.pd, NJ.p, NJ.r, NJ.p, NJ.rd, NJ.r, NJ.rd, NJ.p, NJ.r, NJ.p, NJ.pd, GD.d, GD.a, GD.a]);
      for (const h of [-H, -H + .1, -.075, .075, H - .1, H]) { const P = [], D = [], N = []; for (let i = 0; i <= 16; i++) { const t = i / 16 * TAU, o = m(0, 0, 0), q = m(cos(t), sin(t), 0).map((x, k) => x - o[k]); P.push(m(cos(t) * (R + .002), sin(t) * (R + .002), h)); D.push(u); N.push(q); } A.add(inkLine(P, D, N, .006), INK); }
      // まん中のななめの ひも
      for (const e of [1, -1]) { const P = [], N = []; for (let i = 0; i <= 8; i++) { const t = -PI * .85 + i / 8 * PI * 1.7 + PI / 2, o = m(0, 0, 0), q = m(cos(t), sin(t), 0).map((x, k) => x - o[k]); P.push(m(cos(t) * (R + .005), sin(t) * (R + .005), e * mix(-.11, .11, i / 8))); N.push(q); } strap(F, P, N, .04, .012, NJ.r, NJ.rd); } }
    // 巻物をささえる茶色のひも（左の肩から右の腰へ）
    { const b = 0x6f543c, bd = 0x3f2d20; sash(F, c, [[1.95, .99], [2.3, .93], [2.7, .83], [PI, .70], [PI + .5, .565], [PI + .95, .5]], 14, .034, .018, b, bd, .004); }
    return { tex: c.tex, m: c.m, felt: F.geo(), armor: A.geo() };
  }
  BODY.body_ninja_dogi = () => { const s = once('dogi', dogi); return { parts: back([meshOf(s.tex, s.m), meshOf(s.felt, M.felt()), meshOf(s.armor, M.armor())]) }; };

  // ===== 10. レスキューセット =====
  const RS2 = { w: 0xf3f6fa, wl: 0xffffff, wd: 0xb9c4d4, o: 0xf27024, od: 0xb04a12, y: 0xeaf56a, yd: 0xb8c040, h: 0x3a404a, hl: 0x5a6371, hd: 0x23272f, r: 0xd92e2e, rl: 0xf46a5c, rd: 0x8f1a20 };
  function rescueHat() {
    const F = Bag(), A = Bag(), R = RS2, { f } = hard(F, { c: 0xeceff5, cl: R.wl, cd: R.wd, belt: [.03, .1, .012, R.o, 0xf79a5c] });
    // 前後に通る筋：まん中の広い1本（ふちが少しへこんで見える線）と、両わきの細い線
    over(F, f, [[-.112, -.004], [-.1, .02], [.1, .02], [.112, -.004]], .34, PI - .32, 16, [0xc3ccda, 0xf8fafd, 0xc3ccda]);
    // 前のライト
    { const m = place([0, 1.345, .43], [0, .12, 1]); drum(A, m, .092, -.09, .035, R.hl, R.h, { n: 18 }); drum(A, m, .078, .03, .05, 0xc3ccd8, 0x7f8a9b, { n: 18, ink: 0 }); drum(A, m, .062, .05, .056, 0xfffbe0, 0x7f8a9b, { n: 18, ink: 0 }); drum(A, m, .036, .056, .058, 0xffffff, 0xffffff, { n: 12, ink: 0 }); }
    // サイレンの台・あごひも
    { const m = place([0, 1.57, 0], [0, 1, 0], [0, 0, -1]); lathe(A, m, [[.135, -.02], [.135, .03], [.118, .045], [.1, .05]], 18, [0xc3ccd8, 0xe6ecf3, 0x7f8a9b]); }
    for (const s of [1, -1]) { for (const K of [[[1.2, 1.215], [1.2, 1.13], [1.16, 1.05]], [[1.85, 1.2], [1.5, 1.12], [1.16, 1.05]], [[1.16, 1.06], [1.05, .97], [.86, .90]]]) { const P = [], N = []; for (let i = 0; i <= 5; i++) { const [a, y] = crv(K, i / 5); P.push(onBody(s * a, y, .003)); N.push([sin(s * a), .2, cos(s * a)]); } strap(A, P, N, .026, .012, R.h, R.hd); } rivet(A, place(onBody(s * 1.16, 1.05, .012), [sin(s * 1.16), .2, cos(s * 1.16)]), .024, R.hl, 8); }
    return { felt: F.geo(), armor: A.geo() };
  }
  const sirenG = () => { const X = Tris(), K = [[.098, 0], [.092, .075], [.078, .115], [.045, .135], [0, .14]]; surf(X, (u, v) => { const [r, d] = crv(K, v); return [sin(u * TAU) * r, d, cos(u * TAU) * r]; }, 16, 6, 0xffffff); const q = outlineNormals(X.geo()); SHARED.add(q); return q; };
  HEAD.head_rescue_helmet = headOf('rescueHat', rescueHat, (s, g) => {
    const sir = orb('siren', once('siren', sirenG), [[0, '#ffe0a8'], [.22, '#ffa070'], [.5, '#f4483a'], [.85, '#d92a26'], [1, '#a01a1c']]), h = halo(0xff3a28, .27, 0, 1.69, 0), l = halo(0xfff3b0, .19, 0, 1.352, .5); sir.position.set(0, 1.617, 0); g.add(sir, h, l); l.set(.5); const a = new T.Color(0xd8c0c0), b = new T.Color(0xffffff); let k = 0;
    return { tick(dt, S) { const f = S.siren ? 16 : 4.2, w = .5 + .5 * sin(S.t * f); k += ((S.siren ? 1 : .45) * w - k) * (1 - Math.exp(-14 * dt)); sir.material.color.copy(a).lerp(b, S.siren ? k : k / .45); h.set(.3 + .6 * k); } };
  });
  function rescueVest() {
    const R = RS2, open = y => .5 + .1 * smooth(.62, .9, y), c = coat('rescue', { y0: b => .2, y1: sym([[0, .9], [.6, .9], [.85, .93], [1.1, .97], [1.57, 1.035], [2.1, .99], [PI, .93]]), open, hole: { a: 1.57, y: .82, ra: .37, ry: .175 }, out: (a, y) => .034 + .05 * Math.pow(smooth(.45, .18, y), 1.2), lip: R.od, inn: R.od, nl: 6, nb: 7, Y0: .14,
      draw: d => {
        d.fill(R.o); d.both(s => { d.poly([[s * 1.15, .15], [s * 1.32, .15], [s * 1.2, .5]], 0xd85a14); d.poly([[s * 2.2, .15], [s * 2.36, .15], [s * 2.25, .5]], 0xd85a14); });
        const B2 = (y, h) => { d.band(y - h - .012, y + h + .012, INK); d.band(y - h - .004, y + h + .004, R.yd); d.band(y - h + .012, y + h, R.y); }; d.both(s => { d.line([[s * .8, .56], [s * .86, .95]], INK, .092); d.line([[s * .8, .56], [s * .86, .95]], R.y, .072); }); B2(.535, .034); B2(.35, .036);
        d.front(.02, R.od); d.front(.006, INK); d.ringH(.016, R.od); d.high(.016, R.od); d.low(.022, R.od);
      } }), F = c.F, A = Bag();
    for (const s of [1, -1]) {
      // 黒い帯：胸の横 → 肩 → 背中のまん中へ。わきの下からも背中へ
      sash(F, c, [[s * 1.12, .5], [s * 1.02, .62], [s * 1.02, .76], [s * 1.12, .9], [s * 1.3, .985], [s * 1.6, 1.01], [s * 1.95, .985], [s * 2.35, .9], [s * 2.75, .8], [s * PI, .74]], 22, .066, .022, R.h, R.hd, .004); sash(F, c, [[s * 1.12, .5], [s * 1.4, .46], [s * 1.8, .425], [s * 2.3, .41], [s * PI, .42]], 12, .056, .02, R.h, R.hd, .004);
      const q = [s * 1.02, .7], m = place(c.pt(q, .024), c.nOf(q)); pad(A, rr(.052, .058, .012, 2), m, -.01, .018, .006, [R.hl, 0x7d8796, R.hd]); pad(A, rr(.026, .014, .004, 1), m, .014, .026, .004, [0xc3ccd8, 0xe6ecf3, 0x7f8a9b]);
    }
    // 消火タンク：赤い筒・黒い帯2本・銀のバルブとレバー・黒いホース・白いラベル
    { const z = -.685, SC = 1.2, m0 = place([0, .29, z], [0, 1, 0], [0, 0, -1]), m = (x, y, d) => m0(x * SC, y * SC, d * SC), Yv = y => .29 + (y - .3) * SC, R0 = .125; lathe(A, m, [[0, 0], [.09, 0], [R0, .025], [R0, .1], [R0 + .008, .1], [R0 + .008, .145], [R0, .145], [R0, .36], [R0 + .008, .36], [R0 + .008, .405], [R0, .405], [R0, .46], [.1, .52], [.05, .555], [.045, .56], [.045, .6], [0, .6]], 18, [R.rd, R.rd, R.r, R.hd, R.h, R.hl, R.r, R.hd, R.h, R.hl, R.r, R.r, R.rl, 0x7f8a9b, 0xc3ccd8, 0xe6ecf3]);
      { const Y = Tris(); for (let i = 0; i < 3; i++) { const g = (t, y) => m(cos(t) * (R0 + .003), sin(t) * (R0 + .003), y), o0 = m(0, 0, 0), dt = q => (q[0] - o0[0]) * .8 - (q[2] - o0[2]) * .6, t0 = Math.atan2(dt(m(0, 1, 0)), dt(m(1, 0, 0))), a = t0 - .45 + i * .3, b = a + .3; Y.quad(g(a, .19), g(b, .19), g(b, .32), g(a, .32), 0xf3f6fa); } A.add(decal(Y)); }
      drum(A, place([0, Yv(.925), z], [0, 1, 0], [0, 0, -1]), .055, -.03, .025, 0xe6ecf3, 0x9aa6b6, { n: 12 }); { const q0 = place([0, Yv(.955), z], [0, 0, -1]), q = (x, y, d) => q0(x * 1.35, y * 1.35, d * 1.2); q.f = q0.f; pad(A, [[-.03, -.01], [.14, .03], [.135, .055], [-.03, .03]].map(([x, y]) => [x, y + .02]), q, -.02, .02, .006, [0xc3ccd8, 0xe6ecf3, 0x7f8a9b]); pad(A, [[-.02, -.015], [.12, -.03], [.12, -.008], [-.02, .012]], q, -.02, .02, .006, [0x9aa6b6, 0xc3ccd8, 0x7f8a9b]); }
      const H = [[-.05, .92, z], [-.14, .94, z - .01], [-.21, .88, z], [-.215, .72, z + .02], [-.2, .56, z + .03], [-.195, .47, z + .03]].map(([x, y, w]) => [x, Yv(y), w]); pipe(A, Array.from({ length: 13 }, (_, i) => crv(H, i / 12)), .02, 7, R.h, 1); lathe(A, place([-.195, Yv(.47), z + .03], [0, -1, 0], [0, 0, -1]), [[0, -.005], [.026, -.005], [.03, .06], [.034, .1], [0, .1]], 9, [R.hl, 0x9aa6b6, 0xc3ccd8, 0x7f8a9b]); }
    return { tex: c.tex, m: c.m, felt: F.geo(), armor: A.geo() };
  }
  BODY.body_rescue_vest = () => { const s = once('rescueVest', rescueVest); return { parts: back([meshOf(s.tex, s.m), meshOf(s.felt, M.felt()), meshOf(s.armor, M.armor())]) }; };

  // 体の面そのもの（sash で、服のない所に帯を通すとき用）
  const skin = (() => { const pt = (q, d = 0) => onBody(q[0], q[1], .01 + d); return { pt, nOf: q => { const e = .01, a = pt([q[0] - e, q[1]]), b = pt([q[0] + e, q[1]]), c = pt([q[0], q[1] - e]), d = pt([q[0], q[1] + e]), h = b.map((x, i) => x - a[i]), w = d.map((x, i) => x - c[i]); return nrm([h[1] * w[2] - h[2] * w[1], h[2] * w[0] - h[0] * w[2], h[0] * w[1] - h[1] * w[0]]); } }; })();
  const STAR = (R, r) => Array.from({ length: 10 }, (_, i) => { const t = PI / 2 + i / 10 * TAU, q = i % 2 ? r : R; return [cos(t) * q, sin(t) * q]; });

  // ===== 11. カウボーイセット =====
  const CB = { a: 0x9e6a42, l: 0xc08a5c, d: 0x74492b, k: 0x5c3b24, kd: 0x3a2415, c: 0xe2c79a, r: 0xcc3838, rl: 0xe8665c, rd: 0x8e2028, p: 0xd6bd8c, pd: 0xa08455 };
  function cowboyHat() {
    const F = Bag(), A = Bag(), f = capF({ y0: a => 1.25 - .034 * smooth(.4, PI, wrap0(a)), yd: 1.25, gap: .03, H: .385, p: .6, dn: 0 }), X = Tris();
    // 山：てっぺんのまん中が前後にへこみ、前の両わきをつまんだ形
    const g = (a, v) => { const p = f(a, v), h = clamp((p[1] - 1.36) / .27, 0, 1); return [p[0] * (1 - .26 * smooth(.25, 1, h) * smooth(-.05, .22, p[2])), p[1] - .085 * Math.exp(-((p[0] / .085) ** 2)) * smooth(.55, 1, h) - .035 * smooth(-.05, -.25, p[2]) * smooth(.5, 1, h), p[2]]; };
    surf(X, (u, v) => g(u * TAU, v), 34, 10, (u, v) => v > .8 ? CB.l : CB.a); F.add(X.geo());
    // つば：横は上へ反り、前とうしろは下がる
    const R1 = sym([[0, .55], [.7, .59], [1.45, .635], [2.3, .62], [PI, .6]]), up = sym([[0, -.012], [.6, .015], [1.1, .1], [1.57, .175], [2.05, .13], [2.6, .0], [PI, -.05]]), y0 = a => 1.262 - .03 * smooth(.4, PI, wrap0(a));
    const br = (a, v, d = 0) => ang(a, mix(.3, R1(a), v), y0(a) + up(a) * Math.pow(v, 1.7) + .012 * sin(v * PI) + d);
    panel(F, (u, v) => br(-u * TAU, v), 40, 4, .012, CB.a, CB.d); { const Y = Tris(); surf(Y, (u, v) => br(u * TAU, v, -.034), 40, 3, CB.d); surf(Y, (u, v) => { const p = br(u * TAU, 1, -.034 * (1 - v)); return p; }, 40, 1, CB.l); F.add(Y.geo()); }
    // 帯・金のびょう・丸い星のバッジ
    { const P = [], N = []; for (let i = 0; i <= 34; i++) { const a = i / 34 * TAU, y = y0(a) + .07; P.push(ang(a, f.r(a, y) - .002, y)); N.push([sin(a), .1, cos(a)]); } strap(F, P, N, .082, .014, CB.k, CB.kd); }
    for (const a of [.42, -.42, 1.6, -1.6, 2.4, -2.4]) { const y = y0(a) + .07; rivet(A, place(ang(a, f.r(a, y) + .01, y), [sin(a), .1, cos(a)]), .015, GD.a, 6); }
    { const m = place([0, 1.345, .395], [0, .1, 1]); drum(A, m, .088, -.05, .012, GD.a, GD.d, { n: 20 }); drum(A, m, .072, .01, .018, 0xc9962e, GD.d, { n: 20, ink: 0 }); plate(A, STAR(.066, .03), m, .016, .032, 0xffe07a, GD.d, { c: [0, 0] }); }
    return { felt: F.geo(), armor: A.geo() };
  }
  HEAD.head_cowboy_hat = headOf('cowboyHat', cowboyHat, (s, g, ms) => { const h = halo(0xfff0a0, .26, 0, 1.345, .47, 1); h.set(0); g.add(h); let k = 0, was = 0; return { tick(dt, S) { const on = S.lock ? 1 : 0; if (on && !was) k = 1; was = on; k = max(0, k - dt * 2.2); h.set(sin(min(1, k) * PI) * .95); h.material.rotation = k * 3; const run = min(S.v / 6.4, 1.4) * (1 - S.air); for (const m of ms) { const q = run * .065 * abs(sin(S.t * 10)) + S.air * .05; m.position.set(0, q * .3, q * 1.25); m.rotation.x = -q; } } }; });
  function cowboyVest() {
    const y1 = sym([[0, .87], [.7, .87], [.95, .92], [1.2, .98], [1.57, 1.035], [2.1, .99], [PI, .93]]), open = y => .66 + .16 * smooth(.6, .9, y) + .05 * smooth(.55, .47, y);
    const c = coat('cowboy', { y0: b => .455 - .02 * smooth(1.6, .8, b), y1, open, hole: { a: 1.57, y: .83, ra: .36, ry: .165 }, out: (a, y) => .034 + .03 * smooth(.7, .46, y), lip: CB.c, inn: CB.d, nl: 4, nb: 7, Y0: .4,
      draw: d => {
        d.fill(CB.a); d.both(s => { d.poly([[s * 1.0, .4], [s * 1.12, .4], [s * 1.05, .62]], CB.d); d.poly([[s * 2.1, .4], [s * 2.3, .4], [s * 2.15, .66]], CB.d); d.poly([[s * 2.2, .95], [s * 2.8, .95], [s * 2.5, .86]], CB.l); });
        d.both(s => { d.line([[s * .7, .8], [s * .95, .745], [s * 1.18, .79]], CB.kd, .02); d.line([[s * .7, .8], [s * .95, .745], [s * 1.18, .79]], CB.c, .011); d.line([[s * 1.02, .735], [s * 1.02, .4]], CB.d, .01); for (const y of [.655, .555]) d.dot(s * .87, y, .019, CB.c, CB.kd); d.line([[s * 2.0, .8], [s * PI, .71]], CB.kd, .02); d.line([[s * 2.0, .8], [s * PI, .71]], CB.c, .011); });
        d.line([[PI - .004, .71], [PI - .004, .4]], CB.d, .02); d.line([[-PI + .004, .71], [-PI + .004, .4]], CB.d, .02);
        d.front(.036, CB.c); d.front(.024, CB.d); d.ringH(.03, CB.c); d.ringH(.018, CB.d); d.high(.03, CB.c); d.high(.018, CB.d); d.low(.03, CB.c); d.low(.018, CB.d);
      } }), F = c.F, A = Bag();
    // 赤い三角のスカーフ：首にそって、前のまん中が下へとがる
    { const W = 1.12, yT = a => .795 + .125 * Math.pow(abs(a) / W, 1.35), yB = a => mix(.565, yT(a) - .03, Math.pow(abs(a) / W, .8)), f = (u, v) => { const a = mix(-W, W, u), e = 1 - abs(u * 2 - 1); return onBody(a, mix(yB(a), yT(a), v), .03 + .026 * sin(v * PI * .8 + .3) * smooth(0, .35, e)); }; panel(F, f, 14, 4, .02, (u, v) => v > .78 ? CB.rl : CB.r, CB.rd);
      const X = Tris(); for (const [a0, y0, a1, y1b] of [[-.7, .82, -.12, .68], [.7, .82, .12, .7], [-.35, .77, .02, .64]]) for (let i = 0; i < 4; i++) { const h = (t, e) => { const a = mix(a0, a1, t), y = mix(y0, y1b, t) + e * .006 * sin(t * PI); const p = onBody(a, y, .062); return p; }, L = [h(i / 4, -1), h((i + 1) / 4, -1), h((i + 1) / 4, 1), h(i / 4, 1)]; X.quad(...(a1 > a0 ? L : L.reverse()), CB.rd); } F.add(decal(X)); }
    // こげ茶の革帯・金の丸いバックル・とめ輪・穴
    { const y = .375, P = [], N = []; for (let i = 0; i <= 36; i++) { const a = i / 36 * TAU; P.push(onBody(a, y, .012)); N.push([sin(a), 0, cos(a)]); } strap(F, P, N, .1, .03, CB.k, CB.kd);
      const m = place(onBody(-.06, y, .045), [-.06, 0, 1]), O = (a, b) => Array.from({ length: 18 }, (_, i) => [cos(i / 18 * TAU) * a, sin(i / 18 * TAU) * b]); frame(A, O(.092, .08), O(.06, .05), m, -.01, .026, GD.a, GD.d); around(A, O(.092, .08), m, .01); pad(A, rr(.05, .01, .004, 1), place(m(.02, 0, 0), m.f), .004, .028, .004, [GD.l, GD.l, GD.d]);
      const X = Tris(); for (const a of [-.32, -.42, -.52]) { const q = place(onBody(a, y, .0435), [sin(a), 0, cos(a)]); for (let i = 0; i < 6; i++) X.tri(q(0, 0, 0), q(cos(i / 6 * TAU) * .012, sin(i / 6 * TAU) * .012, 0), q(cos((i + 1) / 6 * TAU) * .012, sin((i + 1) / 6 * TAU) * .012, 0), CB.kd); } F.add(decal(X)); const k = place(onBody(.25, y, .04), [sin(.25), 0, cos(.25)]); pad(F, rr(.02, .062, .008, 1), k, -.02, .014, .006, [CB.a, CB.l, CB.d]);
      // 投げ縄：左の腰のうしろ。3重の輪と、たれた先
      const a = 1.86, n = nrm([sin(a), .1, cos(a)]), q = place(onBody(a, .225, .1), n); for (let j = 0; j < 3; j++) { const L = Array.from({ length: 19 }, (_, i) => { const t = i / 18 * TAU + j; return q(cos(t) * (.15 - j * .014) + .012 * (j - 1), sin(t) * (.185 - j * .015) - .012 * j, (j - 1) * .03 + .012 * sin(t * 2 + j)); }); pipe(F, L, .026, 6, j === 1 ? 0xc4a873 : CB.p); }
      pipe(F, [q(.05, -.13, .02), q(.085, -.18, .035), q(.09, -.235, .03), q(.1, -.27, .02)], .02, 6, CB.p, 1); { const Y = Tris(); for (let j = 0; j < 16; j++) { const t = j / 16 * TAU, r2 = [.15, .185], s = (e, w) => q(cos(t + e) * (r2[0] + w), sin(t + e) * (r2[1] + w), .03); Y.quad(s(-.03, -.016), s(.09, .018), s(.13, .018), s(.01, -.016), CB.pd); } }
      pad(F, rr(.036, .066, .014, 2), q0(q), -.05, .045, .012, [CB.k, 0x7a5236, CB.kd]); }
    return { tex: c.tex, m: c.m, felt: F.geo(), armor: A.geo() };
  }
  const q0 = q => { const o = q(0, .165, 0); return place(o, q.f); };
  BODY.body_cowboy_vest = () => { const s = once('cowboyVest', cowboyVest); return { parts: back([meshOf(s.tex, s.m), meshOf(s.felt, M.felt()), meshOf(s.armor, M.armor())]) }; };

  // ===== 12. コックさんセット（服だけ） =====
  const CH = { w: 0xf5f7fa, wl: 0xffffff, wd: 0xc3ccdc, k: 0x9aa6ba, r: 0xd63838, rl: 0xf06e62, rd: 0x941f28 };
  function chefBand() {
    const B = Bag(), m = place([0, 1.33, -.035], [0, 1, -.06], [0, 0, -1]); lathe(B, m, [[.225, -.02], [.262, -.02], [.262, .075], [.25, .08], [.244, .21], [.15, .22]], 24, [CH.wd, CH.w, CH.wl, CH.w, CH.wd]);
    { const P = [], D = [], N = [], o = m(0, 0, 0); for (let i = 0; i <= 24; i++) { const t = i / 24 * TAU, q = m(cos(t), sin(t), 0).map((x, k) => x - o[k]); P.push(m(cos(t) * .254, sin(t) * .254, .08)); D.push([0, 1, 0]); N.push(q); } B.add(inkLine(P, D, N, .007), INK); }
    { const Y = Tris(); for (let i = 0; i < 22; i++) { const t = i / 22 * TAU, r = .2475, h = i % 2 ? .17 : .135, s = (e, y) => m(cos(t + e) * r, sin(t + e) * r, y); Y.quad(s(-.012, .1), s(.012, .1), s(.02, h), s(-.02, h), CH.k); } B.add(decal(Y)); }
    return { felt: B.geo() };
  }
  // ふくらんだ雲の所。原点は帯の上
  function chefPuff() {
    const B = Bag(), ball = (x, y, z, r, sy = .92) => { const X = Tris(); surf(X, (u, v) => { const a = u * TAU, b = mix(-1.35, PI / 2, v); return [x + sin(a) * cos(b) * r, y + sin(b) * r * sy, z + cos(a) * cos(b) * r]; }, 12, 7, (u, v) => v < .16 ? 0xdde3ee : CH.wl); B.add(X.geo()); };
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .1; ball(sin(a) * .165, .075 + .012 * (i % 2), cos(a) * .165, .142 + .012 * (i % 3)); } ball(0, .135, 0, .2, .86); return B.geo();
  }
  HEAD.head_chef_hat = headOf('chefBand', chefBand, (s, g) => { const p = meshOf(once('chefPuff', chefPuff), M.felt()); p.position.set(0, 1.525, -.047); g.add(p); let x = 0, v = 0; return { tick(dt, S) { const run = min(S.v / 6.4, 1.4) * (1 - S.air), to = run * .1 * abs(sin(S.t * 10)) - S.air * .06, h = min(dt, .04); v += ((to - x) * 220 - v * 13) * h; x += v * h; p.scale.set(1 + x * .5, 1 - x, 1 + x * .5); p.rotation.z = run * .06 * sin(S.t * 10); } }; });
  function chefApron() {
    const F = Bag(), c = skin, W = 1.42, out = y => .035 + .07 * Math.pow(smooth(.46, .15, y), 1.2);
    // 前かけ：腰から下（横まで）と、胸当て
    const sk = (u, v) => { const a = mix(-W, W, u), y = mix(.165, .5, v); return onBody(a, y, out(y) + .01 * sin(a * 7) * smooth(.4, .2, y)); }; panel(F, sk, 20, 5, .02, CH.w, CH.wd); { const Y = Tris(); surf(Y, (u, v) => { const p = sk(1 - u, v), k = 1 - .034 / hypot(p[0], p[2]); return [p[0] * k, p[1], p[2] * k]; }, 16, 3, 0xdde3ee); F.add(Y.geo()); }
    const bb = (u, v) => { const y = mix(.49, .765, v), a = mix(-1, 1, u) * mix(.92, .56, smooth(0, .9, v)); return onBody(a, y, .034); }; panel(F, bb, 10, 4, .02, CH.w, CH.wd);
    const lineOf = (pts, w, col, f = sk) => { const X = Tris(), P = pts.map(([u, v]) => { const p = f(u, v), k = 1 + .004 / hypot(p[0], p[2]); return [p[0] * k, p[1], p[2] * k]; }); for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = hypot(dx * W * 1.06, dy * .335) || 1, nx = -dy * .335 / l, ny = dx * W * 1.06 / l, t = nrm([a[2], 0, -a[0]]), q = (p, s) => [p[0] + t[0] * nx * s * w / 2, p[1] + ny * s * w / 2, p[2] + t[2] * nx * s * w / 2]; X.quad(q(a, -1), q(b, -1), q(b, 1), q(a, 1), col); } F.add(decal(X)); };
    // ポケット・しわ・すその線
    { const P = [], U = a => .5 + a / (2 * W); P.push([U(-.4), .8]); for (let i = 0; i <= 12; i++) { const t = PI + i / 12 * PI; P.push([U(.4 * Math.sign(cos(t)) * Math.pow(abs(cos(t)), .45)), .55 + .33 * -Math.pow(abs(sin(t)), .55)]); } P.push([U(.4), .8]); P.push([U(-.4), .8]); lineOf(P, .012, 0x5c667a); lineOf([[U(-.4), .72], [U(.4), .72]], .007, CH.k); lineOf(Array.from({ length: 21 }, (_, i) => [.01 + i / 20 * .98, .07]), .007, CH.wd); for (const [a, h] of [[-1.0, .5], [-.75, .3], [.72, .4], [1.02, .55], [1.2, .35]]) lineOf([[U(a), .02], [U(a * .985), h]], .016, CH.wd); }
    // 腰ひも・肩ひも（背中でX字）
    { const K = Array.from({ length: 9 }, (_, i) => [i / 8 * TAU, .5]); sash(F, c, K, 36, .062, .02, CH.wl, CH.wd, a => wrap0(a) < W + .1 ? .03 : .0); }
    for (const s of [1, -1]) sash(F, c, [[s * .56, .72], [s * .72, .84], [s * .95, .935], [s * 1.25, 1.0], [s * 1.6, 1.025], [s * 2.0, .985], [s * 2.45, .885], [s * 2.85, .775], [s * (PI + .15), .675], [s * (PI + .55), .565], [s * (PI + .8), .51]], 26, .066, .02, CH.wl, CH.wd, a => wrap0(a) < .75 ? .03 : s > 0 ? .002 : .016);
    // うしろの大きな赤いリボン
    bow(F, place(onBody(PI, .495, .05), [0, .12, -1]), { w: .235, h: .2, t: .32, tw: .13, sp: .42, d: .06, knot: .048, cols: [CH.r, CH.rl, CH.rd] });
    // 赤いスカーフ
    { const W2 = 1.1, yT = a => .8 + .125 * Math.pow(abs(a) / W2, 1.3), f = (u, v) => { const a = mix(-W2, W2, u), y = yT(a); return onBody(a, mix(y - .035 - .035 * sin(u * PI), y + .01, v), .062 + .014 * sin(v * PI)); }; panel(F, f, 14, 2, .02, (u, v) => v > .5 ? CH.rl : CH.r, CH.rd); bow(F, place(onBody(0, .775, .085), [0, .12, 1]), { loops: 0, t: .21, tw: .135, sp: .62, d: .045, knot: .042, cols: [CH.r, CH.rl, CH.rd] }); }
    return F.geo();
  }
  BODY.body_chef_apron = () => ({ parts: back([meshOf(once('chefApron', chefApron), M.felt())]) });

  // ===== 13. ダイバー・マリンセット =====
  const DV = { b: 0x2e8ad6, bl: 0x62b0ec, bd: 0x1d5f9c, y: 0xf5c831, yl: 0xffe47a, yd: 0xb48718, n: 0x2c3650, nl: 0x4a5878, nd: 0x1a2134, t: 0x3aa9b8, tl: 0x86dbe4, td: 0x1f7383, r: 0xe04646, w: 0xf5f7fa };
  function diverCap() {
    const F = Bag(), J = Bag(), f = capF({ y0: a => 1.215 - .055 * smooth(.6, PI, wrap0(a)), yd: 1.23, gap: .024, H: .285, p: 1, dn: 2 }), X = Tris(); capS(X, f, 28, 7, () => DV.b); F.add(X.geo());
    // まん中の黄色い帯（前後に通る）と、両わきの線
    over(F, f, [[-.118, .008], [-.108, .02], [0, .024], [.108, .02], [.118, .008]], -.08, PI + .12, 12, [DV.yd, DV.y, DV.y, DV.yd]);
    hem(F, f, 28, .03, .012, DV.bl, DV.bd);
    // 紺のゴムひも
    { const P = [], N = []; for (let i = 0; i <= 36; i++) { const a = i / 36 * TAU, y = 1.283 - .06 * smooth(.5, PI, wrap0(a)); P.push(ang(a, (wrap0(a) < 1.2 ? groove(a, y, f.r(a, y)) : f.r(a, y)) + .006, y)); N.push([sin(a), .15, cos(a)]); } strap(F, P, N, .066, .016, DV.n, DV.nd); }
    // 丸い2つのゴーグル（おでこに上げてある）
    for (const s of [1, -1]) { const m = place([s * .137, 1.298, .345], [s * .34, .2, 1]), st = d => [[-.05, -.075 + d], [.06, .04 + d], [.06, .07 + d], [-.05, -.045 + d]]; lens(F, J, m, [[.132, -.05, .05, DV.t, DV.td], [.12, .05, .078, DV.tl, DV.t]], .098, .062, 0x6ce5ff, { n: 20, hi: [[st(.01), 0xc4f6ff], [oval(-.045, .045, .018, .012), 0xffffff]] }); }
    pad(F, rr(.03, .02, .008, 2), place([0, 1.3, .395], [0, .15, 1]), -.03, .02, .008, [DV.n, DV.nl, DV.nd]);
    // シュノーケル：左のほっぺの横から、耳の横を上へ
    { const K = [[.335, .905, .33], [.4, .9, .29], [.468, .955, .215], [.505, 1.08, .14], [.525, 1.27, .075], [.54, 1.5, .02], [.55, 1.68, -.02]], P = Array.from({ length: 16 }, (_, i) => crv(K, i / 15)); pipe(F, P, .037, 8, DV.y, 1); const n = nrm(P[15].map((x, i) => x - P[14][i])), e = P[15], m = place(e, n, [0, 0, -1]); lathe(F, m, [[.036, -.075], [.045, -.07], [.045, .012], [.03, .014], [.028, -.02], [0, -.02]], 12, [DV.yd, 0xf2a93a, DV.yl, 0x8a5a14, 0x4a2f0c]);
      const c = place([.518, 1.262, .08], nrm([.06, 1, -.3]), [0, 0, -1]); lathe(F, c, [[.034, -.035], [.05, -.03], [.05, .03], [.034, .035]], 12, [DV.nd, DV.n, DV.nl]); const b = place([.318, .905, .34], nrm([-.75, .1, .45]), [0, 1, 0]); lathe(F, b, [[.03, -.03], [.054, -.02], [.056, .015], [.03, .035], [0, .038]], 12, [DV.td, DV.t, DV.tl, DV.t]); }
    return { felt: F.geo(), gem: J.geo() };
  }
  HEAD.head_diver_cap = headOf('diverCap', diverCap);
  // 浮き輪（原点は輪のまん中）
  const FLT = { y: .3, R: .605, r: .118 };
  function float() {
    const B = Bag(), X = Tris(), q = (a, b, d = 0) => { const R = FLT.R + cos(b) * (FLT.r + d); return [sin(a) * R, sin(b) * (FLT.r + d) * .95, cos(a) * R]; }; surf(X, (u, v) => q((u + 1 / 24) * TAU, v * TAU), 48, 12, (u, v) => { const k = Math.floor(u * 12) % 2; return k ? DV.w : DV.r; }); B.add(X.geo());
    { const Y = Tris(); for (let i = 0; i < 12; i++) { const a = (i / 12 + 1 / 24) * TAU; for (let j = 0; j < 12; j++) { const b = j / 12 * TAU, c = (j + 1) / 12 * TAU; Y.quad(q(a - .007, b, .002), q(a + .007, b, .002), q(a + .007, c, .002), q(a - .007, c, .002), 0x5a2028); } if (!(i % 2)) { const a0 = a - .36, b0 = .95; for (let j = 0; j < 3; j++) Y.quad(q(a0 + j * .06, b0, .003), q(a0 + (j + 1) * .06, b0, .003), q(a0 + (j + 1) * .06, b0 + .14, .003), q(a0 + j * .06, b0 + .14, .003), 0xff9a92); } } B.add(decal(Y)); }
    return B.geo();
  }
  function marineVest() {
    const D = DV, y1 = sym([[0, .795], [.16, .825], [.45, .85], [.8, .885], [1.05, .945], [1.57, 1.035], [2.1, .99], [PI, .945]]), c = coat('marine', { y0: b => .36, y1, hole: { a: 1.57, y: .83, ra: .36, ry: .165 }, out: (a, y) => .032, lip: D.yd, inn: null, nl: 4, nb: 7, Y0: .3,
      draw: d => {
        d.fill(D.b); d.both(s => { const P = [[s * 1.2, .3], [s * .72, .3], [s * .78, .45], [s * .98, .56], [s * 1.2, .62], [s * 2.1, .62], [s * 2.3, .52], [s * 2.42, .3]]; d.poly(P, D.y, D.nd, .01); d.poly([[s * .55, .85], [s * .95, .7], [s * 1.0, .76], [s * .75, .88]], D.bl); });
        d.line([[0, .3], [0, .9]], D.nd, .05); d.line([[0, .3], [0, .9]], 0x8b97a8, .034); d.line([[0, .3], [0, .9]], D.nd, .02, [.008, .012]);
        d.ringH(.034, D.nd); d.ringH(.028, D.y); d.high(.046, D.nd); d.high(.038, D.y);
      } }), F = c.F, A = Bag();
    pad(A, rr(.02, .034, .01, 2), place(c.pt([0, .745], .006), [0, .1, 1]), -.004, .02, .005, [0xc3ccd8, 0xe6ecf3, 0x7f8a9b]); drum(A, place(c.pt([0, .79], .006), [0, .1, 1]), .02, 0, .018, 0xe6ecf3, 0x7f8a9b, { n: 10 });
    for (const s of [1, -1]) {
      sash(F, c, [[s * 1.16, .5], [s * 1.06, .62], [s * 1.06, .76], [s * 1.15, .9], [s * 1.32, .985], [s * 1.6, 1.01], [s * 1.95, .985], [s * 2.35, .9], [s * 2.75, .8]], 20, .07, .022, D.n, D.nd, .004); sash(F, c, [[s * 1.16, .5], [s * 1.4, .475], [s * 1.8, .46], [s * 2.3, .455], [s * PI, .47]], 11, .056, .02, D.n, D.nd, .004);
      // 黄色いボンベ・黒い帯・銀のバルブ
      const x = s * .132, z = -.665, m = place([x, .335, z], [0, 1, 0], [0, 0, -1]), R0 = .122; lathe(A, m, [[0, -.03], [.075, -.025], [R0, .02], [R0, .1], [R0 + .008, .1], [R0 + .008, .155], [R0, .155], [R0, .36], [R0 + .008, .36], [R0 + .008, .415], [R0, .415], [R0, .47], [.095, .535], [.045, .57], [.035, .575], [.035, .625], [0, .625]], 16, [D.yd, D.yd, D.y, D.nd, D.n, D.nl, D.y, D.nd, D.n, D.nl, D.y, D.y, D.yl, 0x7f8a9b, 0xc3ccd8, 0xe6ecf3]);
      lathe(A, place([x + s * .035, .925, z], [s, 0, 0], [0, 1, 0]), [[0, -.075], [.022, -.075], [.022, .05], [.036, .05], [.036, .095], [0, .095]], 10, [0x7f8a9b, 0xc3ccd8, 0x7f8a9b, 0x9aa6b6, 0x5a6475]); lathe(A, place([x, .95, z], [0, 1, 0], [0, 0, -1]), [[.026, -.03], [.03, .03], [0, .032]], 10, [0xc3ccd8, 0xe6ecf3]);
    }
    pipe(A, [[-.13, .925, -.665], [.13, .925, -.665]], .016, 7, 0xaeb8c6); pad(F, rr(.05, .07, .015, 2), place([0, .71, -.6], [0, 0, -1]), -.04, .03, .012, [D.n, D.nl, D.nd]); pad(F, rr(.05, .05, .015, 2), place([0, .47, -.6], [0, 0, -1]), -.04, .03, .012, [D.n, D.nl, D.nd]);
    return { tex: c.tex, m: c.m, felt: F.geo(), armor: A.geo() };
  }
  BODY.body_marine_gear = () => {
    const s = once('marineVest', marineVest), fl = meshOf(once('float', float), M.armor()); fl.position.y = FLT.y; let x = 0, v = 0, was = 0;
    return { parts: back([meshOf(s.tex, s.m), meshOf(s.felt, M.felt()), meshOf(s.armor, M.armor()), fl]), tick(dt, S) {
      // 走るとぷかぷか・当てられると ふくらんで もどる（S.hit は当たった瞬間から 1 → 0）
      const run = min(S.v / 6.4, 1.4) * (1 - S.air), h = min(dt, .04), hit = S.hit || 0; if (hit > was + .3) v += 3.2; was = hit; v += (-x * 240 - v * 11) * h; x += v * h; const k = 1 + x * .9; fl.scale.set(k, 1 + x * 1.6, k); fl.position.y = FLT.y + run * .035 * sin(S.t * 13) + S.air * .05; fl.rotation.z = run * .085 * sin(S.t * 10); fl.rotation.x = run * .06 * cos(S.t * 10);
    } };
  };

  // ===== 14. おまつりハッピセット（服だけ） =====
  const MT = { r: 0xdb3232, rl: 0xf26a5e, rd: 0x8f1c22, w: 0xf5f7fa, wd: 0xc3cbd9, b: 0x2563b8, bl: 0x4a86d6, bd: 0x18437f };
  // ねじりはちまき：2本の布をよった輪。v のしま（赤・白）が、輪にそってねじれる
  function hachimaki() {
    const B = Bag(), nu = 104, tw = 8, V = [0, .02, .25, .48, .52, .75, .98, 1], yc = a => 1.262 - .055 * smooth(.4, PI, wrap0(a)), q = (u, w) => { const a = u * TAU, y = yc(a), r0 = surfR(y) + .036, b = w * TAU + u * TAU * tw, r = .058 * (.84 + .16 * sqrt(abs(sin(w * TAU)))), c = groove(a, y, r0 + .03) - .03; return ang(a, c + cos(b) * r * .8, y + sin(b) * r); }, X = Tris();
    for (let j = 0; j < V.length - 1; j++) { const c = j % 3 === 0 ? INK : j < 3 ? MT.r : MT.w; surf(X, (s, t) => q(1 - t, mix(V[j], V[j + 1], s)), 1, nu, c); } B.add(X.geo());
    // 結び目の玉
    const o = ang(PI - .42, .43, 1.215), kn = (x, y, z, r, c) => { const Y = Tris(); surf(Y, (u, v) => { const a = u * TAU, b = mix(-PI / 2, PI / 2, v); return [o[0] + x + sin(a) * cos(b) * r, o[1] + y + sin(b) * r * .85, o[2] + z + cos(a) * cos(b) * r]; }, 10, 6, c); B.add(Y.geo()); }; kn(.045, .0, .02, .062, MT.r); kn(-.04, -.012, -.02, .06, MT.w);
    return { felt: B.geo() };
  }
  // 結び目から立つ布の先（根もとが細く、先が開く。赤と白のしま）
  const hachiEnd = () => { const B = Bag(), f = (u, v) => { const w = mix(.02, .068, smooth(0, .9, v)) * (1 + .1 * sin(v * 9)), x = (u - .5) * 2; return [x * w, .235 * v + .016 * cos(u * TAU * 1.5) * smooth(.6, 1, v) * .5, .02 * sin(u * PI * 3) * v + .05 * v * v]; }; panel(B, f, 6, 6, .018, (u, v) => v < .34 ? MT.w : v < .72 ? MT.r : MT.w, MT.wd); const X = Tris(); surf(X, (u, v) => { const p = f(1 - u, v); return [p[0] * .95, p[1], p[2] - .034]; }, 4, 6, (u, v) => v < .34 ? MT.wd : v < .72 ? MT.r : MT.wd); B.add(X.geo()); return B.geo(); };
  HEAD.head_matsuri_hachimaki = headOf('hachimaki', hachimaki, (s, g) => {
    const [e, put] = rigGeo(once('hachiEndRig', () => { const q = hachiEnd(); return rig([[q, 0, [1]], [q, 1, [1]]]); })), o = ang(PI - .42, .45, 1.225), J = [.62, -.5].map((z, i) => { const m = new T.Object3D(); m.position.set(o[0] + (i ? -.03 : .03), o[1] + .02, o[2] - .01); m.rotation.set(-.18, PI - .42, z); return m; }), W = J.map((m, i) => wag(m, { lift: -.35, amp: .1, f: 12 + i * 2, ph: i * 1.7, side: .12 })), A = J.map(() => new T.Matrix4()), go = () => { J.forEach((m, i) => { m.updateMatrix(); A[i].copy(m.matrix); }); put(A); }; go(); g.add(meshOf(e, M.felt())); return { tick(dt, S) { W.forEach(f => f(dt, S)); go(); } };
  });
  function happi() {
    const D = MT, open = y => y > .42 ? mix(.36, .98, Math.pow(clamp((y - .42) / .5, 0, 1), 1.15)) : mix(.47, .36, smooth(.16, .42, y));
    const c = coat('happi', { y0: b => .175, y1: sym([[0, .9], [.9, .9], [1.15, .965], [1.57, 1.035], [2.1, 1.005], [PI, .965]]), open, hole: { a: 1.57, y: .81, ra: .35, ry: .165 }, out: (a, y) => .034 + .085 * Math.pow(smooth(.4, .16, y), 1.2) + .014 * smooth(.5, .62, y), lip: D.r, inn: D.bd, nl: 6, nb: 7, Y0: .12,
      draw: (d, k) => {
        d.fill(D.b); d.both(s => { d.poly([[s * 1.1, .46], [s * 1.3, .46], [s * 1.15, .72]], D.bd); d.poly([[s * 2.05, .46], [s * 2.25, .46], [s * 2.12, .7]], D.bd); d.poly([[s * 1.0, .1], [s * 1.15, .1], [s * 1.05, .38]], D.bd); d.poly([[s * 2.3, .1], [s * 2.45, .1], [s * 2.36, .38]], D.bd); d.poly([[s * 2.0, .9], [s * 2.5, .93], [s * 2.2, .84]], D.bl); });
        // 背中の紋：白い丸わくに「祭」。絵の左右のはしが背中のまん中なので、両方に描く
        for (const a of [PI, -PI]) { const x = d.x; x.save(); x.translate(d.px(a), d.py(.675)); x.scale(d.wm / 100, d.sy / 100); x.beginPath(); x.arc(0, 0, 16.6, 0, TAU); x.lineWidth = 2.4; x.strokeStyle = css(D.w); x.stroke(); x.fillStyle = css(D.w); x.font = '900 24px ' + JP; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText('祭', 0, 8.7); x.restore(); }
        const hi = (w, k2) => d.high(w, k2); hi(.082, INK); hi(.076, D.r); hi(.058, D.w); hi(.018, D.r);
        d.front(.108, INK); d.front(.101, D.r); d.front(.08, D.w); d.front(.022, D.r); d.ringH(.014, D.bd); d.low(.012, D.bd);
      } }), F = c.F;
    // 肩の小さな張り出し
    for (const s of [1, -1]) panel(F, (u, v) => { const k = s > 0 ? u : 1 - u, a = s * mix(1.02, 2.12, k), w = sin(k * PI); return onBody(a, mix(1.0 + .02 * w, .965 - .09 * w, 1 - v), mix(.04, .055 + .12 * w, 1 - v)); }, 8, 2, .02, D.b, D.bd);
    // 赤白の帯（前の開きの上も通る）
    { const go2 = (w, t, col, side, d) => { const P = [], N = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; P.push(onBody(a, .425, d)); N.push([sin(a), 0, cos(a)]); } strap(F, P, N, w, t, col, side); }; go2(.112, .026, D.r, D.rd, .036); const X = Tris(); for (const y of [.425]) surf(X, (u, v) => onBody(u * TAU, y + (v - .5) * .036, .0645), 40, 1, D.w); F.add(decal(X)); }
    return { tex: c.tex, m: c.m, felt: F.geo() };
  }
  BODY.body_matsuri_happi = () => { const s = once('happi', happi); return { parts: back([meshOf(s.tex, s.m), meshOf(s.felt, M.felt())]) }; };

  // ===== 15. ローラーダッシュ・ギア =====
  const RL = { b: 0x2d7fd3, bl: 0x66abec, bd: 0x1c5693, w: 0xf4f7fc, wd: 0xc1cbdc, y: 0xf7c931, yd: 0xb48a18, n: 0x28344f, nl: 0x46567a, nd: 0x182036, k: 0x3a404a, kd: 0x22262e, s: 0xaab4c2, sl: 0xd6dde6, sd: 0x707b8b, r: 0xe03e3e, rd: 0x8f1f24, lift: .2 };
  function rollerVest() {
    const D = RL, open = y => .5 + .3 * smooth(.62, .92, y), y1 = sym([[0, .9], [.75, .9], [1.0, .95], [1.25, 1.0], [1.57, 1.04], [2.1, 1.0], [PI, .955]]);
    const c = coat('roller', { y0: b => .3 + .02 * smooth(1, .5, b), y1, open, hole: { a: 1.57, y: .82, ra: .36, ry: .17 }, out: (a, y) => .034 + .02 * smooth(.5, .3, y), lip: D.y, inn: D.bd, nl: 5, nb: 7, Y0: .26,
      draw: d => {
        d.fill(D.b); d.both(s => { const L = [[[.4, .26], [.72, .26], [.7, .5], [1.02, .64], [1.24, .66], [1.2, .74], [.95, .76], [.4, .6]], [[1.9, .68], [2.2, .68], [2.6, .5], [2.62, .26], [2.95, .26], [PI + .1, .4], [PI + .1, .72], [2.62, .74], [2.3, .84], [1.95, .8]]]; for (const P of L) d.poly(P.map(([a, y]) => [s * a, y]), D.w, INK, .009); d.line([[s * .86, .5], [s * 1.12, .395]], INK, .038); d.line([[s * .86, .5], [s * 1.12, .395]], D.y, .026); d.line([[s * 1.57, .26], [s * 1.57, .64]], D.bd, .008); });
        d.front(.05, INK); d.front(.043, D.y); d.ringH(.04, INK); d.ringH(.034, D.y); d.high(.058, INK); d.high(.05, D.y); d.low(.056, INK); d.low(.049, D.y);
      } }), F = c.F;
    // 背中のプロテクター：丸くふくらんだ盾の形（青と白）・紺のふち・黄色い丸い反射板2つ
    const O = [0, .655, -.548], bd = t => { const x = cos(t), y = sin(t), n = 3.2, k = Math.pow(Math.pow(abs(x), n) + Math.pow(abs(y), n), -1 / n); return [x * k * (.222 - .035 * smooth(.2, -1, y * k)), y * k * .272]; }, dome = (x, y, d = 0) => { const t = Math.atan2(y, x), b = bd(t), q = min(1, hypot(x, y) / hypot(b[0], b[1])); return [O[0] - x, O[1] + y, O[2] - .02 - .125 * sqrt(max(0, 1 - q * q * .92)) - d]; };
    { const Z = Tris(); surf(Z, (u, v) => { const b = bd(u * TAU), k = 1 - v; return dome(b[0] * k * .9995 + 1e-5, b[1] * k * .9995); }, 24, 5, D.b); F.add(Z.geo());
      const W = Tris(), patch = (q, n, m) => surf(W, (u, v) => { const a = [mix(q[0][0], q[1][0], u), mix(q[0][1], q[1][1], u)], b = [mix(q[3][0], q[2][0], u), mix(q[3][1], q[2][1], u)]; return dome(mix(a[0], b[0], v), mix(a[1], b[1], v), .004); }, n, m, D.w); patch([[-.09, .15], [.09, .15], [.135, .245], [-.135, .245]], 4, 2); for (const s of [1, -1]) { const q = [[s * .205, .03], [s * .115, -.06], [s * .085, -.25], [s * .16, -.225]]; patch(s > 0 ? [q[0], q[1], q[2], q[3]] : [q[1], q[0], q[3], q[2]], 3, 4); } F.add(decal(W));
      const P = Array.from({ length: 25 }, (_, i) => { const b = bd(i / 24 * TAU); return [O[0] - b[0] * 1.02, O[1] + b[1] * 1.02, O[2] - .035]; }); pipe(F, P, .026, 6, D.n); for (const s of [1, -1]) { const p = dome(s * .098, .085), m = place(p, [-s * .25, .15, -1]); drum(F, m, .036, -.01, .014, D.y, D.yd, { n: 14 }); drum(F, m, .022, .012, .022, 0xffee9a, D.y, { n: 12, ink: 0 }); } }
    // 紺のひも4本と灰色の留め具
    for (const s of [1, -1]) { sash(F, c, [[s * 1.8, 1.0], [s * 2.05, .985], [s * 2.35, .935], [s * 2.75, .845]], 7, .062, .02, D.n, D.nd, .004); sash(F, c, [[s * 1.5, .43], [s * 1.8, .44], [s * 2.25, .465], [s * 2.8, .51]], 7, .062, .02, D.n, D.nd, .004); for (const [a, y, t] of [[2.72, .85, .3], [2.76, .507, -.1]]) { const q = [s * a, y]; pad(F, rr(.026, .05, .01, 1), place(c.pt(q, .02), c.nOf(q), [s * t, 1, 0]), -.01, .02, .006, [D.s, D.sl, D.sd]); } }
    return { tex: c.tex, m: c.m, armor: F.geo() };
  }
  // 肘当て：ヒレ（平たいだ円）のまん中の外がわ。青い丸い板・黄色いふち・びょう・紺のゴムひも2本
  function elbow(s) {
    const B = Bag(), D = RL, th = .55, n = [s * cos(th), 0, -sin(th)], w = [sin(th), 0, s * cos(th)], C0 = [0, -.255, 0], at = (x, y, z) => [C0[0] + n[0] * x + w[0] * z, C0[1] + y, C0[2] + n[2] * x + w[2] * z], el = y => sqrt(max(0, 1 - (y / .275) ** 2));
    for (const y of [.055, -.06]) { const P = [], N = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * TAU * (s > 0 ? -1 : 1), k = el(y); P.push(at(cos(t) * (.042 * k + .012), y, sin(t) * (.125 * k + .008))); const o = at(0, y, 0), q = at(cos(t) / .042, y, sin(t) / .125); N.push(q.map((x, i2) => x - o[i2])); } strap(B, P, N, .036, .012, D.n, D.nd); }
    const m = place(at(.045, 0, 0), n, [0, 1, 0]); pad(B, rr(.098, .1, .04, 2), m, -.015, .028, .012, [D.y, 0xffe47a, D.yd]); pad(B, rr(.078, .08, .032, 2), m, .02, .052, .02, [D.b, D.bl, D.bd], { ink: 0 }); for (const y of [.034, -.034]) rivet(B, (a, b, d) => m(a, b + y, .05 + d), .0125, D.sl, 7);
    return B.geo();
  }
  // ローラー：片足ぶん。足の組の座標（y 0 が足の裏）。0 台・1〜4 車輪（自分の軸で回る）
  const WHL = [[1, .115], [-1, .115], [1, -.075], [-1, -.075]].map(([s, z]) => [s * .098, -.122, z]);
  function skate() {
    const B = Bag(), D = RL, up = place([0, 0, .05], [0, 1, 0], [0, 0, 1]), sh = k => Array.from({ length: 16 }, (_, i) => { const t = (i + .5) / 16 * TAU, x = cos(t), y = sin(t), e = Math.pow(Math.pow(abs(x), 3) + Math.pow(abs(y), 3), -1 / 3); return [x * e * (.165 - .022 * smooth(.2, -1, y)) * k, y * e * .225 * k]; });
    pad(B, sh(1), up, -.036, -.014, .004, [D.y, D.y, D.yd], { back: 1 }); pad(B, sh(.965), up, -.016, .004, .006, [D.b, D.bl, D.bd], { ink: 0 });
    // 足の甲をとめる白い太い帯
    { const P = [], N = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * PI; P.push([cos(t) * .152, .0 + sin(t) * .098, .075]); N.push([cos(t) * .6, sin(t), .1]); } strap(B, P, N, .105, .022, D.w, D.wd); }
    // 銀の台と車軸
    const bx = (x0, x1, y0, y1b, z0, z1, c, k) => { pad(B, [[x0, y0], [x1, y0], [x1, y1b], [x0, y1b]], (x, y, d) => [x, y, d], z0, z1, .006, [c, c, k], { back: 1, ink: 0 }); }; bx(-.045, .045, -.075, -.03, -.13, .17, D.s, D.sd); for (const z of [.115, -.075]) { bx(-.04, .04, -.14, -.06, z - .03, z + .03, D.s, D.sd); pipe(B, [[-.1, -.122, z], [.1, -.122, z]], .016, 6, D.sd); }
    // 前後の赤い丸ストッパー
    for (const [z, e] of [[.215, 1], [-.135, -1]]) { const m = place([0, -.07, z], nrm([0, -.75, e]), [1, 0, 0]); lathe(B, m, [[.022, -.05], [.024, 0], [.042, .002], [.048, .066], [0, .067]], 9, [D.s, D.sd, D.r, 0xf26a5e]); }
    return B.geo();
  }
  function wheel() {
    const B = Bag(), D = RL, m = place([0, 0, 0], [1, 0, 0], [0, 1, 0]), h = .038, R = .078, H = [[.024, -h - .002], [.046, -h - .002], [.066, -h], [R, -h + .012], [R, h - .012], [.066, h], [.046, h + .002], [.024, h + .002], [0, h + .002]]; lathe(B, m, [[0, -h - .002], ...H], 10, [D.sl, D.y, 0x555d6a, 0x555d6a, D.k, 0x555d6a, 0x555d6a, D.y, D.sl]);
    // 回っているのが見えるように、黄色いハブに暗い切れ目・タイヤに薄い線
    const X = Tris(); for (const e of [1, -1]) for (let i = 0; i < 3; i++) { const t = i / 3 * TAU, q = (r, a) => [e * (h + .004), cos(t + a) * r, sin(t + a) * r], c = [q(.026, -.28), q(.043, -.2), q(.043, .2), q(.026, .28)]; X.quad(...(e > 0 ? c : c.reverse()), D.kd); const p = (r, a) => [e * (h + .004), cos(t + a) * r, sin(t + a) * r], g = [p(.05, -.08), p(.066, -.06), p(.066, .06), p(.05, .08)]; X.quad(...(e > 0 ? g : g.reverse()), 0x8a93a1); } B.add(decal(X)); return B.geo();
  }
  BODY.body_roller_dash = () => {
    const s = once('rollerVest', rollerVest), K = once('skateRig', () => { const w = once('wheel', wheel); return rig([[once('skate', skate), 0, [1]], ...WHL.map((_, i) => [w, i + 1, [1]])]); }), A = [0, 1].map(() => { const [g, put] = rigGeo(K); return { g, put, m: [0, 1, 2, 3, 4].map(() => new T.Matrix4()), r: 0 }; });
    const pose = q => { WHL.forEach((p, i) => q.m[i + 1].makeRotationX(q.r * (1 + .0 * i)).setPosition(p[0], p[1], p[2])); q.put(q.m); }; A.forEach(pose); const e = (k) => meshOf(once('elbow' + k, () => elbow(k)), M.armor());
    return { lift: RL.lift, parts: { ...back([meshOf(s.tex, s.m), meshOf(s.armor, M.armor())]), armR: e(-1), armL: e(1), footR: meshOf(A[0].g, M.armor()), footL: meshOf(A[1].g, M.armor()) }, tick(dt, S) {
      // 車輪は進む速さに合わせて回る（空中では 空回りして ゆっくり止まる）
      this.w = S.air > .5 ? (this.w || 0) * Math.exp(-1.2 * dt) : S.v / .078; if (this.w * dt > .0005) A.forEach(q => { q.r += min(.9, this.w * dt); pose(q); });
      // 足は歩くように上げず、すべらせる
      if (S.P.feet && S.lift > .5) S.P.feet.forEach((f, i) => { f.position.y *= .12; f.rotation.x *= .15; });
    } };
  };

  // ツノを帽子の手前に見せる（本体の liftHorns）：[効き始めの高さ, 効ききる高さ, 手前へずらす長さ]。つばや折り返しの下からツノが出る帽子は、その高さから効かせる
  // 4つ目：横や上から見たときだけ、効き始めをこれだけ下げる（正面では折り返しがツノの根元をかくす）
  const LIFT = { head_propeller_cap: [1.25, 1.34, .13, .06], head_toy_soldier: [1.08, 1.18, .36], head_bulb_helmet: [1.19, 1.225, .2], head_space_radar: [1.08, 1.18, .34], head_origami_samurai: [1.08, 1.18, .26],
    head_rescue_helmet: [1.19, 1.225, .2], head_cowboy_hat: [1.27, 1.31, .2] };
  for (const k in LIFT) { const f = HEAD[k]; HEAD[k] = () => Object.assign(f(), { hornUp: LIFT[k] }); }
  return { HEAD, BODY };
};
