// ペンペン ジオラマバトルアリーナ：必殺技（2026-12-31 作り直し。docs/battle.md「2. 必殺技と、技の見た目」）とスキルの見た目
// しくみは全部の武器で同じ：かまえ ch 秒（1秒ごとに3段階）→ 最後の AIM 秒は、床の印が相手を追う（ロックしていなければスティックで動かす）→ 放つ fix 秒前に止まって光る → 発動
// 2027-01-01 作者「すぐキャンセルされる・簡単によけられる・無防備」で直した：
//   かまえの間は受けるダメージが半分（SOFT）で、ひるまない・ふっとばない・つかまれない。合わせて HOLD（半分にする前の数字）受けると中止（ゲージは1つだけへる）。1発で数えるのは CAP まで＝どんな大技でも1発では止まらない。残りは体のまわりの光の結晶で見える
//   発動したら、終わるまで無敵。当て終わったら、動く・回避・攻撃で早く終われる（endOf）
// 形と材質は js/techfx.js（TF）。当たりとダメージは技を出した本人の端末だけが決め、ほかの端末は同じ見た目だけを出す（'sp' のイベントで場所と向きが届く）
window.SpecialKit = function (K) {
  const { THREE, TF, scene, V3, rnd, pick, clamp, ease, angDiff, groundAt, segHit, hitList, xr, topOf, midOf, ally, aimOk, applyHit, ELEM, GAUGE, GIM, powTag, sfx, swSnd, elSnd, shake, dmgText, netEvent, toonMat, fxBill, IMP, G2, DUAL, GP, GLOVE, GUN, SN } = K;
  const PI = Math.PI, { pal, hex, mat, mesh, ink, act, geo, mix, sat, pop } = TF, r2 = v => Math.round(v * 100) / 100;
  const HOLD = 45, CAP = 18, SOFT = .5, NC = 6, AIM = 1.7, BR = .45;   // かまえを止めるダメージ・1発で数える上限・かまえの間に受ける割合・結晶の数・印が出てから放つまで・ペンペンの体の半径

  // ===== 形（この必殺技だけで使う物） =====
  // かまえの光の結晶：n 個（割れるごとに形を取りかえるので、描く回数はいつも1つぶん）
  const gems = n => geo('gems' + n, () => TF.join(Array.from({ length: n }, (_, i) => { const a = i / NC * PI * 2, g = TF.spike(.15, .34, 6); g.translate(0, .02, 0); g.scale(1, 1, .8); g.rotateZ(-.14); g.rotateY(a); g.translate(Math.sin(a), 0, Math.cos(a)); return g; })));
  // 光の銃口：太い筒・王冠の口・にぎり（+z が前。長さ 約1）
  const ray1 = () => { const L = [], cy = (r0, r1, l, z, n = 10) => { const g = new THREE.CylinderGeometry(r1, r0, l, n, 1); g.rotateX(PI / 2); g.translate(0, 0, z); L.push(g); }; cy(.2, .17, .5, .1); cy(.13, .13, .4, .52); cy(.15, .24, .16, .76); cy(.12, .2, .2, -.24); const b = new THREE.BoxGeometry(.14, .36, .2); b.rotateX(.3); b.translate(0, -.28, -.04); L.push(b); const f = new THREE.BoxGeometry(.05, .2, .34); f.translate(0, .24, 0); L.push(f); for (let i = 0; i < 5; i++) { const c = new THREE.ConeGeometry(.07, .2, 4); c.rotateX(PI / 2); c.translate(Math.sin(i / 5 * PI * 2) * .19, Math.cos(i / 5 * PI * 2) * .19, .92); L.push(c); } return TF.join(L); };
  // 8つの銃口の置き場所：頭のうしろに王冠のように広がる扇。向きは技の扇と同じ
  const EIGHT = Array.from({ length: 8 }, (_, i) => { const u = i / 7 * 2 - 1; return { x: u * 2.05, y: 1.35 + 1.15 * Math.sqrt(1 - u * u * .92), z: .1 - .35 * (1 - Math.abs(u)), a: -u }; });
  const eightGeo = (n, ang) => geo('eight' + n, () => { const o = ray1(), S = n === 3 ? [0, 7, 3] : n === 6 ? [0, 7, 3, 4, 1, 6] : [0, 1, 2, 3, 4, 5, 6, 7]; return TF.join(S.map(i => { const g = o.clone(), e = EIGHT[i]; g.scale(.8, .8, .8); g.rotateX(.12); g.rotateY(-e.a * ang * -1); g.translate(e.x, e.y, e.z); return g; })); });
  // 巨大なこぶし：グローブの形をそのまま光にする（1回だけ作る）
  function fistGeo() {
    return geo('fist', () => {
      const w = K.buildWeapon('iron_knuckle'), L = [], n = new THREE.Matrix3(), v = new THREE.Vector3(); w.updateMatrixWorld(true);
      w.traverse(m => { if (!m.isMesh || m.userData.ol || (m.material.transparent && !m.material.uniforms)) return; const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()); const q = new THREE.BufferGeometry(); q.setAttribute('position', g.attributes.position.clone()); q.setAttribute('normal', g.attributes.normal.clone()); q.applyMatrix4(m.matrixWorld); L.push(q); });
      // 面の表と裏が、点の向き（normal）と逆の三角形は、点を入れかえて直す
      for (const q of L) { const P = q.attributes.position.array, N = q.attributes.normal.array; for (let i = 0; i < P.length; i += 9) { const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2]; if ((ay * bz - az * by) * (N[i] + N[i + 3] + N[i + 6]) + (az * bx - ax * bz) * (N[i + 1] + N[i + 4] + N[i + 7]) + (ax * by - ay * bx) * (N[i + 2] + N[i + 5] + N[i + 8]) < 0) for (const A of [P, N]) for (let j = 0; j < 3; j++) { const t = A[i + 3 + j]; A[i + 3 + j] = A[i + 6 + j]; A[i + 6 + j] = t; } } }
      const g = TF.join(L); g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(v); g.translate(-c.x, -c.y, -c.z); g.rotateX(-PI / 2); g.rotateZ(PI / 2); const k = 1 / Math.max(s.x, s.y, s.z); g.scale(k, k, k); return g;   // こぶし（-y）を +z へ、手の甲を上へ。いちばん長い所が 1
    });
  }
  // 竜巻の中を回る刃（6枚の三日月）
  const stormBlades = () => geo('storm', () => TF.join(Array.from({ length: 7 }, (_, i) => { const y = .1 + i * .135, g = TF.crescent(.42, .05, 2.3), r = .4 + .58 * Math.pow(y, 1.2); g.translate(0, 0, .62); g.scale(r, r, r); g.rotateX((i % 2 ? .18 : -.16)); g.rotateY(i * 2.4); g.translate(0, y, 0); return g; })));
  const cluster = s => geo('rocks' + s, () => TF.join([[0, 0, 1, 0], [.52, .1, .6, .5], [-.5, -.06, .68, -.45]].map(([x, z, h, a], i) => { const g = TF.rock(s * 7 + i * 3 + 5); g.scale(.95 * (h * .5 + .5), h, .95 * (h * .5 + .5)); g.rotateZ(-a * .7); g.rotateX(.16); g.translate(x, 0, z); return g; })));
  const crystals = s => geo('crys' + s, () => { const g = TF.crystal(s * 11 + 3); g.scale(1.5, 1, 1.5); return g; });
  const DENT = [0xb98a55, 0x8f6238, 0x6a4325, 0x4a2c16].map(h => new THREE.Color(h)), DENT2 = [0x6a4325, 0x553319, 0x44270f, 0x351d0a].map(h => new THREE.Color(h));   // スタンプの くぼみ
  const GOLD = [0xffefad, 0xffd84f, 0xffb01a, 0x8a4a00].map(h => new THREE.Color(h));
  const STONE = [0xfff0cf, 0xd6b083, 0xa17a52, 0x55392a].map(h => new THREE.Color(h)), LAVA = [0xffd85a, 0xff7a1a, 0x7a2716, 0x2c0b08].map(h => new THREE.Color(h));
  // 突き出る岩の1かたまり（氷は結晶）
  function rockAt(p, h, el, life = 1.15) {
    const ice = el === 'ice', g = ink(mesh(ice ? crystals(pick([1, 2, 3])) : cluster(pick([1, 2, 3])), mat(3, ice ? 'ice' : el === 'fire' ? LAVA : STONE, { solid: true, S: [5, 0], O: 1 }), 2), ice ? 'ice' : 'none'), y = groundAt(p.x, p.z, p.y + 1.2);
    g.position.set(p.x, y, p.z); g.rotation.y = rnd(0, 6); const w = h * .7;
    TF.shards(V3(p.x, y + .2, p.z), 5, ice ? hex('ice') : [0x9a7b5a, 0xc9a77c, hex(el)[2], hex(el)[1]], { v: 5, up: 5, s: .16, grav: 18, life: 1.2, r: .4 }); TF.dust(V3(p.x, y, p.z), 5, .5, 2.4);
    return act(g, life, (o, k) => { const u = pop(sat(o.t / .13)), d = sat((k - .72) / .28); g.scale.set(w * (.5 + .5 * u), h * u * (1 - d * d), w * (.5 + .5 * u)); });
  }
  // 大きな三日月が1つ、その場で大きくなって消える（X のとどめ・はさみ牙）
  function moonAt(p, yaw, roll, r, el, life = .3, pitch = 0) {
    const g = new THREE.Group(); g.position.copy(p); g.rotation.order = 'YXZ'; g.rotation.set(pitch, yaw, roll); const m = mesh(geo('moon', () => TF.crescent(.5, .06, 2.5)), mat(1, el, { S: [10, -.3], A: .1, B: .1 }), 5); g.add(m);
    return act(g, life, (o, k) => { const e = 1 - Math.pow(1 - sat(k * 1.6), 3), U = m.material.uniforms; m.scale.setScalar(r * (.35 + .65 * e)); m.position.z = r * .25 * e; U.uS.value.y = -.3 + sat((k - .3) / .7) * 1.1; U.uO.value = 1 - k * k * k; });
  }

  // ===== 当たり =====
  // T：1回ぶんの必殺技（だれが・どの技・属性・場所・向き）。once で同じ相手に1回だけ
  function hit(T, o, dmg, kbv, q = {}) {
    if (!T.owned || !o.alive || o === T.f || ally(o, T.f)) return false;
    if (q.once) { if (T.set.has(o)) return false; T.set.add(o); }
    const e = q.fx === false ? null : ELEM[T.el].effect, kv = kbv && (e === 'blast' && !q.nf ? kbv.setLength(Math.max(kbv.length() * 1.6, 14)) : kbv), d = Math.round(dmg * (T.el === 'none' ? 1.1 : 1) * 10) / 10;
    if (!applyHit(o, d, T.f, kv, e, q.cw === undefined ? 1 : q.cw, q.nf, q.x, T.pk)) return false;
    if (e === 'drain') T.f.heal(d * .5); return true;
  }
  // まっすぐの線（向き yaw・半分の幅 w・z0〜z1）の中か。高さは足もとの床から h まで（跳べばよけられる高さにする技もある）
  const local = (o, p, yaw) => { const x = o.pos.x - p.x, z = o.pos.z - p.z, s = Math.sin(yaw), c = Math.cos(yaw); return [x * c - z * s, x * s + z * c]; };
  const inLine = (o, p, yaw, w, z0, z1, h = 2.4) => { const [x, z] = local(o, p, yaw), r = BR + xr(o); return Math.abs(x) < w + r && z > z0 - r && z < z1 + r && o.pos.y < p.y + h && topOf(o) > p.y - 1.6; };
  const inDisc = (o, p, r, h = 2.6) => Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < r + BR + xr(o) && o.pos.y < p.y + h && topOf(o) > p.y - 1.2;
  const away = (o, p, k, yaw) => { const d = V3(o.pos.x - p.x, 0, o.pos.z - p.z); if (d.lengthSq() < .01) d.set(Math.sin(yaw || 0), 0, Math.cos(yaw || 0)); return d.setLength(k); }, fwd = (yaw, k) => V3(Math.sin(yaw) * k, 0, Math.cos(yaw) * k);
  const near = (p, r) => K.player && K.player.pos.distanceTo(p) < r, at = (T, z, y = 0, x = 0) => { const s = Math.sin(T.yaw), c = Math.cos(T.yaw); return V3(T.p.x + z * s + x * c, T.p.y + y, T.p.z + z * c - x * s); };

  // 場所 p にいちばん近い、当たる相手（どの端末でも同じ答えになるように、場所だけで決める）
  function nearest(T, p, r, ok) { let b = null, bs = r; for (const o of hitList()) { if (o === T.f || !o.alive || ally(o, T.f) || (ok && !ok(o)) || Math.abs(o.pos.y - p.y) > 4) continue; const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z) - xr(o); if (d < bs) { bs = d; b = o; } } return b; }

  // ===== 技の1つずつ =====
  // mark(S)：床の印 [形, 幅か半径, 長さ]・spot：場所をねらう技（len まで）・leap：ねらった所まで跳んでいく技（体の前 z 〜 z+reach m）・fire(T) 発動した瞬間・up(T, dt) 発動の間（T.t は発動からの秒）
  // look(A, f, dt, k)：かまえの間の武器の光（k 0〜3）・keys：体の動き（かまえ〜発動。T0 は発動の時刻）
  const at2 = (T, t) => T.t >= t && T.t0 < t;   // この1コマで t をこえた
  // 光の槍（長さ1・先が下〔y=0〕）：とがった刃・左右のツノ・細い柄。空から降る槍と、かまえで頭の上を回る槍
  const lanceD = () => { const L = [], b = new THREE.CylinderGeometry(.075, 0, .24, 4, 1), c = new THREE.CylinderGeometry(0, .075, .12, 4, 1); b.scale(1, 1, .5); c.scale(1, 1, .5); b.translate(0, .12, 0); c.translate(0, .3, 0); L.push(b, c); for (const s of [1, -1]) { const h = new THREE.CylinderGeometry(.03, 0, .2, 5, 1); h.scale(1, 1, .7); h.translate(0, .1, 0); h.rotateZ(-s * .34); h.translate(s * .055, .12, 0); L.push(h); const w = new THREE.CylinderGeometry(0, .03, .13, 5, 1); w.scale(1, 1, .7); w.translate(0, .065, 0); w.rotateZ(-s * .9); w.translate(s * .11, .3, 0); L.push(w); } const p = new THREE.CylinderGeometry(.018, .02, .66, 6, 1); p.translate(0, .67, 0); L.push(p); const e = new THREE.OctahedronGeometry(.04, 0); e.translate(0, 1, 0); L.push(e); const g = TF.join(L.map(q => q.index ? q.toNonIndexed() : q)); g.computeVertexNormals(); return g; };
  const lanceM = el => ink(mesh(geo('lanceD', lanceD), mat(3, el, { solid: true, S: [6, 0] }), 4), el);
  const KIND = {
    // ---- 片手剣：ビッグクラウン（光の大剣を前へ振り下ろす） ----
    crown: {
      mark: S => [0, S.w, S.len],
      fire(T) { swSnd(T.f, 1); T.g = bigSword(T.el, true); T.g.position.copy(at(T, .5, 1.1)); act(T.g, 1.15, o => { const t = T.t, S = T.S, q = sat(t / S.hit), a = t < S.hit ? mix(2.1, -.075, q * q * q) : -.075, L = mix(3.1, S.len - .5, ease(sat(t / (S.hit * .8)))), f = sat((t - .72) / .4); T.g.rotation.set(-a, T.yaw, 0, 'YXZ'); T.g.position.copy(at(T, mix(.35, .62, q), mix(1.25, .72, q))); T.g.userData.set(L, mix(1.05, S.w * 1.18, q) * (1 - f), f); }); },
      up(T) {
        const S = T.S; if (T.t < S.hit) { for (let i = 0; i < 3; i++) { const u = T.g.localToWorld(V3(0, 0, rnd(3, 9))); TF.dot(u, pick(hex(T.el).slice(0, 3)), V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), .3, .14, 0); } return; }
        if (!T.done) {
          T.done = 1; sfx('slam', T.f); sfx('boom', T.f, .6); if (near(at(T, 5), 16)) shake(.45);
          for (const o of hitList()) if (inLine(o, T.p, T.yaw, S.w, 0, S.len)) hit(T, o, S.dmg, fwd(T.yaw, S.kb).add(V3(0, 0, 0)), { once: 1 });
          TF.crackLine(at(T, .6), T.yaw, S.len, .34, T.el, .1, 1.1); for (const z of [2.4, 5, 7.6]) TF.shock(at(T, z), 2.1, T.el, { h: .5, life: .4 }); TF.shock(at(T, S.len - 1.1), 3.4, T.el, { h: 1, life: .5 });
          for (let z = 1.4; z < S.len; z += 1.1) { const p = at(T, z, .2); TF.shards(p, 5, z > S.len - 2.4 ? [0xffe583, 0xffb71e, hex(T.el)[1]] : hex(T.el), { v: 6, up: 5, s: .18, grav: 16, r: .6 }); TF.dust(p, 6, 1, 3); }
          const c = at(T, S.len - 1.2), m = ink(mesh(geo('crown', TF.crown), mat(7, GOLD, { solid: true }), 3), 'gold'); m.position.set(c.x, groundAt(c.x, c.z, c.y + 1), c.z); act(m, .85, (o, k) => { const u = pop(sat(o.t / .16)), d = sat((k - .7) / .3); m.scale.set(1.5 * (.6 + .4 * u) * (1 + d * .3), 2.1 * u * (1 - d), 1.5 * (.6 + .4 * u) * (1 + d * .3)); m.rotation.y = o.t * .8; });
        }
      },
      look(A, f, dt, k) { blade(A, 0, f.p.wpn, f, [1.25, 1.9, 3], [.5, .74, 1.05], k); },
      keys: T0 => ({ base: { ax: -.5, gb: 0 }, fr: [[.3, { ax: -.9, ay: -.55, az: .6, roll: .9, spin: -.5, lean: .12, dsq: -.22, gb: 0, fz0: -.12, fz1: .12, cx: .1 }], [.75, { ax: -2.05, ay: .06, az: .12, roll: 0, spin: -.14, lean: -.04, dsq: .06, gb: .55, fz0: -.17, fz1: .15, cx: -.14, hx: -.06 }],
        [T0 - .5, { ax: -2.12, dsq: .06, cx: -.2, hx: -.1, lean: -.07, gb: .4 }], [T0 + .07, { ax: -2.75, ay: 0, dsq: .13, cx: -.34, hx: -.16, lean: -.16, spin: -.22, hop: .16, gb: 0 }], [T0 + .24, { ax: .22, az: .1, dsq: -.15, cx: .2, hx: -.06, lean: .24, spin: .22, hop: 0, fz0: .3, fz1: -.16 }], [T0 + .78, { ax: .16, dsq: -.1, cx: .16, hx: -.08, lean: .2, spin: .2, fz0: .3, fz1: -.16 }]] }),
    },
    // ---- 大剣：ガイアクラック（剣を突き刺し、地割れが走って岩が突き出る） ----
    gaia: {
      mark: S => [0, S.w, S.len],
      fire(T) { swSnd(T.f, 1); T.i = 0; },
      up(T) {
        const S = T.S, t = T.t - S.hit; if (t < 0) return;
        if (!T.done) { T.done = 1; sfx('slam', T.f); if (near(T.p, 14)) shake(.4); const p = at(T, 1.15); TF.shock(p, 2.6, T.el, { h: .7 }); TF.dust(p, 14, .6, 4); TF.crackLine(at(T, .9), T.yaw, S.len - .6, .42, T.el, S.run, 1.2); TF.crackRound(p, 1.7, T.el, 1.3); }
        while (T.i < S.n && t >= T.i / S.n * S.run) {   // 岩：手前から順に。先ほど大きい
          const i = T.i++, z = 1.9 + i * (S.len - 2.3) / (S.n - 1), x = (i % 2 ? 1 : -1) * S.w * .42 * (i && i < S.n - 1 ? 1 : 0), p = at(T, z, 0, x), h = mix(1.9, 3.9, i / (S.n - 1)), last = i === S.n - 1;
          rockAt(p, h, T.el, 1.35 - i * .06); sfx(last ? 'boom' : 'slam', { pos: p }, last ? .8 : .45); if (near(p, 9)) shake(last ? .35 : .18);
          if (T.el === 'fire') TF.pillar(p, .7, h * 1.2, 'fire', .4); if (T.el === 'thunder') TF.zap(V3(p.x, p.y + 6, p.z), p, 'thunder', 1.4, .2); if (last) { TF.shock(p, 3.4, T.el, { h: 1.1, life: .5 }); TF.burst(p.clone().setY(p.y + 1.2), 1.5, T.el, 16, { up: 5 }); }
          const z0 = i ? z - (S.len - 2.3) / (S.n - 1) * .5 : 0, z1 = last ? S.len : z + (S.len - 2.3) / (S.n - 1) * .5;
          for (const o of hitList()) { const [ox, oz] = local(o, T.p, T.yaw), r = BR + xr(o); if (Math.abs(ox) < S.w + r && oz > z0 - r && oz < z1 + r && o.pos.y - groundAt(o.pos.x, o.pos.z, o.pos.y + .3) < 1.9 && Math.abs(o.pos.y - T.p.y) < 3.5) hit(T, o, S.dmg, fwd(T.yaw, S.kb), { once: 1, x: { up: 8 } }); }
        }
      },
      look(A, f, dt, k) {
        blade(A, 0, f.p.wpn, f, [1.12, 1.25, 1.42], [.62, .8, 1], k);
        // 足もとから石が浮き上がる（段が上がるほど多く・高く）
        if (!A.st) { A.st = []; for (let i = 0; i < 7; i++) { const m = ink(mesh(geo('peb' + i % 3, () => { const g = TF.rock(i * 5 + 9); g.translate(0, -.5, 0); return g; }), mat(3, A.el === 'ice' ? 'ice' : A.el === 'fire' ? LAVA : STONE, { solid: true, S: [6, 0] })), 'none'); scene.add(m); A.st.push(m); A.ex.push(m); } }
        A.st.forEach((m, i) => { const u = sat((k - i * .4) * 1.4), a = i * 2.4 + A.t * .35, r = 1.15 + (i % 3) * .32; m.visible = u > 0; m.position.set(f.pos.x + Math.sin(a) * r, A.gy + u * (.35 + (i % 4) * .32) + Math.sin(A.t * 3 + i) * .06, f.pos.z + Math.cos(a) * r); m.rotation.set(A.t * .8 + i, A.t * .6 + i * 2, 0); const s = (.26 + (i % 3) * .1) * u; m.scale.set(s, s * 1.2, s); });
      },
      two: T0 => ({ base: G2.idle, fr: [[.35, { gx: -.1, gy: .5, gz: .6, yw: 0, pt: -1.1, rl: 0, tz: .2, dsq: -.24, lean: .16, spin: -.2, cx: .1, fz0: -.1, fz1: .1 }], [.85, { gx: 0, gy: 1.2, gz: .42, pt: -1.72, tz: 0, dsq: .07, lean: -.06, spin: 0, cx: -.16, hx: -.06, fz0: -.08, fz1: .12, fx: .06 }],
        [T0 - .5, { gy: 1.24, gz: .4, pt: -1.8, dsq: .08, cx: -.22, hx: -.1, lean: -.08 }], [T0 + .05, { gy: 1.3, gz: .34, pt: -2.1, dsq: .15, cx: -.32, hx: -.14, lean: -.14, hop: .3 }], [T0 + .16, { gy: .74, gz: .74, pt: 1.28, dsq: -.28, cx: .3, hx: .08, lean: .2, hop: 0, fz0: .2, fz1: .16, fx: .12 }], [T0 + .95, { gy: .74, gz: .74, pt: 1.28, dsq: -.22, cx: .24, hx: 0, lean: .18 }]] }),
    },
    // ---- 双剣：クロスストーム（その場で交差して斬ると、ねらった場所に斬撃の竜巻） ----
    cross: {
      mark: S => [1, S.w], spot: true,
      fire(T) { swSnd(T.f, 1); },
      up(T, dt) {
        const S = T.S, c = T.c;
        if (at2(T, .1)) { const p = at(T, 1, .95), e = T.el; for (const a of [-1, 1]) moonAt(p, T.yaw, a * .8, 1.7, e, .28); sfx('fangX', T.f); TF.shards(p, 8, hex(e), { v: 5, dir: fwd(T.yaw, 1), s: .12 }); }
        if (at2(T, S.hit - .1)) {
          sfx('storm', { pos: c }); elSnd(T.f, 1, { pos: c }); const g = new THREE.Group(), e = T.el; g.position.copy(c); const a = mesh(geo('funnel', TF.funnel), mat(2, e, { S: [4, 6], A: 7, B: .45 }), 3), b = mesh(geo('funnel', TF.funnel), mat(2, e, { S: [5, 5], A: 10, B: .7 }), 4), m = mesh(stormBlades(), mat(1, e, { S: [12, -.1] }), 5); g.add(a, b, m); const lf = S.n * S.tick + .3;
          act(g, lf, (o, k) => { g.position.copy(c); const u = ease(sat(o.t / .22)) * (1 - sat((k - .88) / .12)), h = S.h * (.4 + .6 * u), r = S.w * .92; a.scale.set(r * u, h, r * u); b.scale.set(r * .62 * u, h * 1.05, r * .62 * u); m.scale.set(r * 1.12 * u, h, r * 1.12 * u); a.rotation.y = o.t * 9; b.rotation.y = o.t * 15; m.rotation.y = o.t * 19; a.material.uniforms.uO.value = .7 * u; b.material.uniforms.uO.value = .85 * u; });
          TF.shock(c, S.w * 1.25, e, { h: .6 }); T.i = 0;
        }
        const t = T.t - S.hit; if (t < 0 || T.done) return; const q = nearest(T, c, S.w + 3); if (q) { const x = q.pos.x - c.x, z = q.pos.z - c.z, l = Math.hypot(x, z), m = Math.min(l, S.chase * dt); if (l > .05) { c.x += x / l * m; c.z += z / l * m; c.y = groundAt(c.x, c.z, c.y + 1); } }   // 竜巻は、近い相手をゆっくり追う
        if (Math.random() < .8) { const a = rnd(0, 6.28), r = S.w * rnd(.6, 1.1); TF.PT.put(1, V3(c.x + Math.sin(a) * r, c.y + rnd(.1, S.h * .8), c.z + Math.cos(a) * r), pick(hex(T.el).slice(0, 4)), V3(Math.cos(a) * 9, rnd(1, 4), -Math.sin(a) * 9), .3, .15, 0); if (Math.random() < .5) TF.dot(V3(c.x + Math.sin(a) * r, c.y + .1, c.z + Math.cos(a) * r), 0xe8d2ad, V3(Math.cos(a) * 4, 1.5, -Math.sin(a) * 4), .5, .24, 0); }
        while (T.i < S.n && t >= T.i * S.tick) { T.i++; sfx('swDual', { pos: c }, .8); for (const o of hitList()) if (inDisc(o, c, S.w, 3.4)) hit(T, o, S.dmg, away(o, c, -2.2), { cw: .1, x: { nod: 1, stg: .3 }, fx: false }); }   // 中心へ吸いよせながら
        if (t >= S.n * S.tick) {
          T.done = 1; const p = c.clone().setY(c.y + 1.3); for (const a of [-1, 1]) { moonAt(p, T.yaw, a * .78, S.w * 1.35, T.el, .42); moonAt(p, T.yaw + PI, a * .78, S.w * 1.35, T.el, .42); }
          TF.burst(p, 2, T.el, 26, { v: 9 }); TF.shock(c, S.w * 1.7, T.el, { h: 1.1, life: .5 }); TF.crackRound(c, S.w, T.el); sfx('slam', { pos: c }); sfx('hitBladeH', { pos: c }); if (near(c, 12)) shake(.4);
          for (const o of hitList()) if (inDisc(o, c, S.w + .3, 3.6)) hit(T, o, S.fin, away(o, c, S.kb, T.yaw));
        }
      },
      look(A, f, dt, k) { blade(A, 0, f.p.wpn, f, [1.15, 1.45, 1.9], [.5, .62, .78], k); blade(A, 1, f.p.off, f, [1.15, 1.45, 1.9], [.5, .62, .78], k); },
      dual: (T0, S) => { const B = o => { const r = Object.assign({}, o); for (const [a, b] of [['ax', 'bx'], ['ay', 'by'], ['az', 'bz'], ['roll', 'broll']]) if (a in o) r[b] = o[a]; return r; }, e = T0 + S.hit + S.n * S.tick; return { base: DUAL.idle, fr: [[.3, B({ ax: -.2, ay: -.5, az: .8, roll: .7, dsq: -.24, lean: .14, cx: .1, fx: .06 })], [.8, B({ ax: -1.62, ay: .68, az: .1, roll: .3, dsq: .02, lean: -.02, cx: -.1, hx: -.06, fz0: -.12, fz1: .12, fx: .07 })], [T0 - .5, B({ ax: -1.75, ay: .74, az: .08, roll: .3, dsq: -.03, cx: -.14, hx: -.1 })],
        [T0 + .06, B({ ax: -2.3, ay: -.35, az: .85, roll: .7, dsq: .1, lean: -.12, cx: -.26, hop: .06 })], [T0 + .15, B({ ax: -.45, ay: 1.05, az: .22, roll: .7, dsq: -.22, lean: .22, cx: .28, hx: -.12, hop: 0, fz0: .14, fz1: -.08 })], [e - .16, B({ ax: -.5, ay: 1.08, az: .2, roll: .7, dsq: -.2, lean: .18, cx: .24, hx: -.14 })], [e + .02, B({ ax: -.7, ay: -.9, az: 1.05, roll: -.6, dsq: .05, lean: -.05, cx: -.2, hx: 0 })], [e + .3, B({ ax: -.65, ay: -.85, az: 1, roll: -.6, dsq: 0, cx: -.12 })]] }; },
    },
    // ---- グローブ：ギガントナックル（巨大な光のこぶしで打ちぬく） ----
    giga: {
      mark: S => [0, S.w, S.len],
      fire(T) {
        swSnd(T.f, 1); sfx('jetFist', T.f); const g = new THREE.Group(), m = ink(mesh(fistGeo(), mat(3, T.el, { S: [7, 0], A: 5, solid: true }), 4), T.el), a = mesh(geo('tube', () => TF.tube(1, 1)), mat(2, T.el, { S: [3, 6], A: -18, B: .25 }), 3); g.add(m, a); a.rotation.x = -PI / 2; g.rotation.y = T.yaw; T.g = g; const S = T.S;
        act(g, S.hit + .62, o => { const q = sat(T.t / S.hit), e = 1 - Math.pow(1 - q, 2.2), d = sat((T.t - S.hit - .3) / .3), s = mix(1.1, S.size, ease(q)) * (1 + d * .25), z = mix(.9, S.len - S.size * .42, e); g.position.copy(at(T, z, mix(1, S.size * .42, ease(q)))); m.scale.setScalar(s); m.material.uniforms.uO.value = 1 - d; m.children[0].visible = d < .35; a.position.z = -s * .3; a.scale.set(s * .3 * (1 - d), z * .92, s * .3 * (1 - d)); a.material.uniforms.uO.value = .8 * (1 - sat((T.t - S.hit) / .3)); });
      },
      up(T) {
        const S = T.S; if (T.t < S.hit + .1) for (let i = 0; i < 3; i++) TF.PT.put(1, T.g.position.clone().add(V3(rnd(-1.2, 1.2), rnd(-1, 1.2), rnd(-1.2, 1.2))), pick(hex(T.el).slice(0, 4)), fwd(T.yaw, -rnd(4, 10)), .28, .2, 0);
        if (T.t < .1) return; if (T.t < S.hit) { const z = mix(.9, S.len, 1 - Math.pow(1 - sat(T.t / S.hit), 2.2)); for (const o of hitList()) if (inLine(o, T.p, T.yaw, S.w, 0, z + .3, 3)) land(o); return; }
        if (T.done) return; T.done = 1; for (const o of hitList()) if (inLine(o, T.p, T.yaw, S.w, 0, S.len, 3)) land(o);
        const p = at(T, S.len - .2, 1.3); TF.burst(p, 2.1, T.el, 26, { dir: fwd(T.yaw, 1), v: 9 }); for (let i = 0; i < 3; i++) { const r = new THREE.Group(), q = mesh(geo('ring', () => TF.ringG(.45)), mat(4, T.el, { S: [22, .4], A: .1 }), 4); q.rotation.x = PI / 2; r.add(q); r.position.copy(at(T, S.len - 1.2 - i * 1.5, 1.35)); r.rotation.y = T.yaw; act(r, .4 + i * .05, (o, k) => { q.scale.setScalar((1 + i * -.12) * (.8 + 2.6 * Math.sqrt(k))); q.material.uniforms.uO.value = 1 - k; q.material.uniforms.uA.value = k * .6; }); }
        TF.shock(at(T, S.len - .8), 3.6, T.el, { h: .9, life: .45 }); TF.crackLine(at(T, .8), T.yaw, S.len - .8, .3, T.el, .06, .9); for (let z = 1.5; z < S.len; z += 1.2) TF.dust(at(T, z), 6, 1.2, 4); sfx('slam', T.f); sfx('boom', T.f, .8); if (near(p, 14)) shake(.5);
        function land(o) { if (hit(T, o, S.dmg, fwd(T.yaw, S.kb), { once: 1, x: { gbk: 9, brk: 1 } }) || T.set.has(o)) { if (!T.fxs) T.fxs = new Set(); if (T.fxs.has(o)) return; T.fxs.add(o); fxBill(IMP.star, o.pos.clone().setY(midOf(o, .9)), 0xffffff, .16, 2.4, false); sfx('hitBluntH', o); } }
      },
      look(A, f, dt, k) {   // 右のこぶしに光が集まり、1秒ごとに大きいこぶしが重なる
        const g = f.p.wpn; if (!g) return; if (!A.fi) { A.fi = mesh(fistGeo(), mat(3, A.el, { S: [7, 0], A: 4, solid: true }), 4); scene.add(A.fi); A.ex.push(A.fi); }
        const p = g.localToWorld(V3(0, -.3, 0)), s = grow(k, [.95, 1.5, 2.2]) * (1 + .03 * Math.sin(A.t * 40)); A.fi.visible = !f.hidden; A.fi.scale.setScalar(s); A.fi.rotation.set(-.5, f.yaw, 0, 'YXZ'); A.fi.position.copy(p).add(V3(-Math.cos(f.yaw) * s * .22, s * .5, Math.sin(f.yaw) * s * .22)).addScaledVector(fwd(f.yaw, 1), -s * .05); A.fi.material.uniforms.uO.value = .55 + .1 * Math.sin(A.t * 22); A.tip.copy(p);
      },
      glove: T0 => ({ base: GLOVE.ready, fr: [[.3, Object.assign({}, GLOVE.charge, { spin: -.35, dsq: -.12, lean: .1, wr: 0, bwr: 0, ext: 1, bext: 1, ax: -.9 })], [.8, Object.assign({}, GLOVE.charge, { ax: GP.CHG.ax + .35, spin: -.72, dsq: -.12, lean: 0, cx: -.1, cz: .06, fz0: -.2, fz1: .2 })], [T0 - .5, { spin: -.86, dsq: -.16, cx: -.16, lean: -.02 }],
        [T0 + .03, { ax: GP.CHG.ax - .1, spin: -1.05, dsq: -.26, cx: -.22, lean: -.06 }], [T0 + .13, Object.assign({}, GP.STR2, { bx: GP.PUL.ax, by: GP.PUL.ay, bz: GP.PUL.az, broll: GP.PUL.roll, bwr: GP.PUL.wr, ext: 1.45, spin: .6, lean: .26, dsq: -.12, cx: .2, fz0: .34, fz1: -.24 })], [T0 + .75, Object.assign({}, GP.STR2, { ext: 1.4, spin: .64, lean: .26, dsq: -.1, cx: .18, fz0: .34, fz1: -.24 })]] }),
    },
    // ---- 銃：エイトレイ（光の銃口が8つ、扇の形に一斉射撃） ----
    eight: {
      mark: S => [2, S.len, S.ang + .05],
      fire(T) { T.i = 0; T.g = null; const m = ink(mesh(eightGeo(8, T.S.ang), mat(3, T.el, { S: [6, 0], A: 3 }), 3), T.el); m.position.copy(T.p); m.rotation.y = T.yaw; T.g = m; const S = T.S; act(m, S.n * S.tick + .55, (o, k) => { const t = T.t - S.hit, q = t < 0 || t > S.n * S.tick ? 0 : Math.max(0, 1 - (t % S.tick) / .16), d = sat((k - .82) / .18); m.position.copy(at(T, -.32 * q)); m.rotation.y = T.yaw; m.scale.setScalar(1 + .05 * q - d * .4); m.material.uniforms.uO.value = 1 - d; m.children[0].visible = d < .3; }); },
      up(T) {
        const S = T.S, t = T.t - S.hit; if (t < 0) return;
        while (T.i < S.n && t >= T.i * S.tick) {
          const last = ++T.i === S.n, seen = new Map(); sfx('gunL', T.f); if (last) sfx('beam', T.f, .5); if (near(T.p, 12)) shake(last ? .3 : .16);
          for (let i = 0; i < 8; i++) {
            const e = EIGHT[i], a = T.yaw + e.a * S.ang, o = at(T, e.z + .7, e.y, -e.x * -1), d = V3(Math.sin(a), 0, Math.cos(a)), q = at(T, 0, .85).addScaledVector(d, S.len); d.copy(q).sub(o).normalize(); const L = segHit(o, d, o.distanceTo(q)), b = o.clone().addScaledVector(d, L);
            TF.ray(o, b, last ? .3 : .2, T.el, last ? .34 : .22, { sp: 26 }); fxBill(IMP.star, o, 0xffffff, .1, 1.1, false); TF.shards(b, 3, hex(T.el), { v: 4, s: .12 });
            const h0 = Math.hypot(d.x, d.z) || 1, ya = Math.atan2(d.x, d.z);
            for (const f of hitList()) { if (f === T.f || !f.alive) continue; const [x, z] = local(f, o, ya), r = BR + xr(f); if (Math.abs(x) > S.r + r || z < -r || z > L * h0 + r) continue; const y = o.y + d.y / h0 * clamp(z, 0, L * h0); if (y < f.pos.y - .45 || y > topOf(f) + .4) continue; seen.set(f, (seen.get(f) || 0) + 1); }
          }
          for (const [f, n] of seen) hit(T, f, S.dmg * (1 + S.more * (Math.min(n, 3) - 1)), away(f, T.p, last ? S.kb : 2, T.yaw), last ? {} : { cw: .3, fx: false, x: { stg: .35 } });
        }
      },
      look(A, f, dt, k) {
        const n = k < 1 ? 3 : k < 2 ? 6 : 8; if (A.en !== n) { if (A.e8) { TF.drop(A.e8); A.ex.splice(A.ex.indexOf(A.e8), 1); } A.en = n; A.e8 = ink(mesh(eightGeo(n, f.SP.ang), mat(3, A.el, { S: [6, 0], A: 3 }), 3), A.el); scene.add(A.e8); A.ex.push(A.e8); A.et = A.t; }
        const u = pop(sat((A.t - A.et) / .25)), v = k < 1 ? sat(k * 2) : 1; A.e8.visible = !f.hidden; A.e8.position.set(f.pos.x, f.pos.y + Math.sin(A.t * 3) * .05, f.pos.z); A.e8.rotation.y = f.yaw; A.e8.scale.setScalar(v * (.8 + .2 * u)); A.e8.material.uniforms.uO.value = .92; ball(A, f, k);
      },
      gun: (T0, S) => ({ base: GUN.idle, fr: [[.3, { ax: -.7, ay: -.2, az: .5, roll: 0, dsq: -.22, lean: .12, spin: -.3, lx: 0, ly: 0, lz: .3 }], [.75, Object.assign({}, GUN.aim, GUN.brace, { ax: -1.62, dsq: -.02, lean: -.05, spin: -.12, cx: -.12, hx: -.06, fz0: -.18, fz1: .16, fx: .05 })], [T0 - .5, { cx: -.16, dsq: -.06 }], [T0 + .05, { ax: -1.57, dsq: -.12, cx: .05, lean: .06 }],
        ...Array.from({ length: S.n }, (_, i) => { const t = T0 + S.hit + i * S.tick; return [[t, { ax: -1.57, lean: .04, cx: .04 }], [t + .05, { ax: -1.95 - i * .1, lean: -.16 - i * .05, cx: -.2, dsq: -.06, fz0: -.24, fz1: .22 }], [t + S.tick - .04, { ax: -1.6, lean: 0, cx: 0, dsq: -.1 }]]; }).flat()] }),
    },
    // ---- スナイパー：スカイピアス（空へ撃った光が、ねらった場所に柱になって落ちる） ----
    sky: {
      mark: S => [1, S.w], spot: true,
      fire(T) { const f = T.f, a = f.tipPos ? f.tipPos() : at(T, .8, 1.4), b = a.clone().add(fwd(T.yaw, 5)).add(V3(0, 26, 0)); TF.ray(a, b, .5, T.el, .4, { sp: 40 }); TF.burst(a, .8, T.el, 12, { up: 5 }); for (let i = 1; i < 5; i++) fxBill(IMP.ring, a.clone().lerp(b, i * .06), hex(T.el)[2], .3, 1 + i * .2, true, .9); sfx('pierce', f); if (near(T.p, 10)) shake(.25); },
      up(T) {
        const S = T.S, c = T.c, t = T.t - S.hit;
        if (t < 0) { if (Math.random() < .7) { const a = rnd(0, 6.28); TF.PT.put(1, V3(c.x + Math.sin(a) * S.w, c.y + rnd(5, 12), c.z + Math.cos(a) * S.w), pick(hex(T.el)), V3(-Math.sin(a) * 2, -26, -Math.cos(a) * 2), .3, .16, 0); } return; }
        if (!T.done) {
          T.done = 1; TF.pillar(c, S.w * 1.02, 26, T.el, .85, { down: true }); TF.shock(c, S.w * 2.1, T.el, { h: 1.2, life: .55 }); TF.shock(c, S.w * 1.4, T.el, { h: .6, life: .34 }); TF.crackRound(c, S.w * 1.35, T.el, 1.2); TF.burst(c.clone().setY(c.y + .6), 2, T.el, 26, { up: 7, v: 8 }); TF.dust(c, 20, S.w, 5); TF.debris(c, 8, 6); sfx('boom', { pos: c }); sfx('beam', { pos: c }); sfx('slam', { pos: c }); if (near(c, 14)) shake(.5);
          for (let i = 0; i < 3; i++) { const q = mesh(geo('ring', () => TF.ringG(.45)), mat(4, T.el, { S: [22, .4], A: .1 }), 5); q.position.copy(c); act(q, .7, (o, k) => { q.position.y = c.y + mix(9 + i * 4, .4, Math.pow(sat(k * 1.5 - i * .12), 1.6)); q.scale.setScalar(S.w * (1.5 - .2 * i)); q.material.uniforms.uO.value = .9 * (1 - k); }); }
          for (const o of hitList()) if (inDisc(o, c, S.w, 26)) hit(T, o, S.dmg, away(o, c, S.kb, T.yaw), { once: 1 });
        }
      },
      look(A, f, dt, k) { ball(A, f, k); if (k > 1 && Math.random() < dt * 14 * k) fxBill(IMP.ring, A.tip.clone(), hex(A.el)[2], .3, .5 + .25 * k, true, .8); },
      snipe: T0 => ({ base: SN.idle, fr: [[.3, Object.assign({}, SN.aim, { pt: .2, dsq: -.2, lean: .1 })], [.85, Object.assign({}, SN.aim, { gx: -.2, gy: .74, gz: .52, yw: .5, pt: -.95, spin: -.5, dsq: -.1, lean: -.04, cx: -.14, hx: -.12, fz0: -.2, fz1: .2 })], [T0 - .5, { pt: -1.08, dsq: -.12, cx: -.2, hx: -.14, gz: .5 }], [T0 - .02, { pt: -1.1, dsq: -.16 }], [T0 + .05, { pt: -1.42, gz: .38, dsq: -.24, cx: -.3, lean: -.16 }], [T0 + .3, { pt: -1.12, gz: .5, dsq: -.12, cx: -.2, lean: -.04 }], [T0 + .75, { pt: -.8, dsq: -.08, cx: -.1 }]] }),
    },
    // ---- 槍：ランスレイン（空にならんだ光の槍が、手前から奥へ順に降る。1羽に2本まで当たる） ----
    rain: {
      mark: S => [0, S.w, S.len],
      fire(T) {
        const S = T.S, f = T.f, a = f.tipPos ? f.tipPos() : at(T, .4, 2.2); TF.ray(a, a.clone().add(V3(0, 12, 0)), .4, T.el, .4, { sp: 40 }); TF.burst(a, .9, T.el, 14, { up: 6 }); sfx('pierce', f, .7); T.i = 0; T.cnt = new Map();
        T.L = Array.from({ length: S.n }, (_, i) => { const z = 1.5 + i * (S.len - 2.4) / (S.n - 1), x = (i % 2 ? 1 : -1) * S.w * .36, p = at(T, z, 0, x), y = groundAt(p.x, p.z, p.y + 1.2), m = lanceM(T.el); m.position.set(p.x, y + 9, p.z); m.rotation.y = T.yaw; act(m, S.hit + S.n * S.tick + 1.5, o => {
          const tt = T.t - (S.hit + i * S.tick), u = pop(sat((T.t - i * .025) / .16)), h = i === S.n - 1 ? 1.35 : 1; if (tt < 0) { const q = sat((tt + .13) / .13); m.position.y = y + 8.2 * (1 - q * q) + (1 - u) * -2; m.scale.setScalar(4.1 * h * u); m.rotation.y = T.yaw + (1 - u) * 6; }
          else { const d = sat((tt - .75 - (S.n - i) * .02) / .3); m.position.y = y - .12 + Math.sin(tt * 60) * .04 * sat(1 - tt * 4); m.scale.set(4.1 * h * (1 - d), 4.1 * h, 4.1 * h * (1 - d)); }
        }); return { x: p.x, y, z: p.z, d: z }; });
      },
      up(T) {
        const S = T.S, st = (S.len - 2.4) / (S.n - 1);
        while (T.i < S.n && T.t >= S.hit + T.i * S.tick) {
          const i = T.i++, q = T.L[i], p = V3(q.x, q.y, q.z), last = i === S.n - 1; TF.shock(p, last ? 3.2 : 1.9, T.el, { h: last ? 1 : .5, life: last ? .5 : .32 }); TF.crackRound(p, last ? 1.7 : 1, T.el, .9); TF.shards(p.clone().setY(p.y + .3), last ? 16 : 7, hex(T.el), { v: 6, up: 5, s: .17, grav: 16 }); TF.dust(p, last ? 12 : 5, .5, 3.4); sfx(last ? 'boom' : 'slam', { pos: p }, last ? .8 : .42); sfx('tip', { pos: p }, .4); if (near(p, 9)) shake(last ? .35 : .14);
          for (const o of hitList()) { const [x, z] = local(o, T.p, T.yaw), r = BR + xr(o), n = T.cnt.get(o) || 0; if (n > 1 || Math.abs(x) > S.w + r || z < q.d - st * .75 - r || z > q.d + st * .75 + r || Math.abs(o.pos.y - q.y) > 5) continue; if (hit(T, o, S.dmg, n ? fwd(T.yaw, S.kb) : fwd(T.yaw, .6), { cw: n ? 1 : .2, x: n ? null : { stg: .45 } })) T.cnt.set(o, n + 1); else T.cnt.set(o, n + .5); }
        }
      },
      // かまえ：頭の上に光の槍が3本ずつ増えて、輪になって回る
      look(A, f, dt, k) {
        blade(A, 0, f.p.wpn, f, [1.02, 1.08, 1.16], [.62, .74, .9], k);
        if (!A.ln) { A.ln = Array.from({ length: 6 }, () => { const m = lanceM(A.el); scene.add(m); A.ex.push(m); m.visible = false; return m; }); }
        A.ln.forEach((m, i) => { const u = pop(sat((k - Math.floor(i / 2)) * 3 - (i % 2) * .4)), a = i / 6 * PI * 2 + A.t * 1.3; m.visible = u > .01; m.position.set(f.pos.x + Math.sin(a) * 1.25, f.pos.y + 1.75 + Math.sin(A.t * 2.4 + i) * .1, f.pos.z + Math.cos(a) * 1.25); m.rotation.y = a; m.scale.setScalar(1.25 * u); });
      },
      spear: T0 => ({ base: K.ARMS().two.spear.idle, fr: [[.35, { spin: -.5, yw: .7, pt: -.3, gx: -.24, gy: .56, gz: .56, sl: 0, dsq: -.22, lean: .12, cx: .12, fz0: -.14, fz1: .14, fx: .05 }], [.85, { spin: 0, yw: 0, pt: -1.6, gx: -.04, gy: .98, gz: .52, rl: 0, sl: 0, h0: .1, h1: -.1, dsq: .06, lean: -.04, cx: -.14, hx: -.06, fz0: -.06, fz1: .08, fx: .06 }],
        [T0 - .5, { gy: 1.06, pt: -1.66, dsq: .08, cx: -.2, hx: -.12, lean: -.06 }], [T0 - .06, { gy: .9, dsq: -.16, cx: -.06, hx: -.04, lean: 0 }], [T0 + .06, { gy: 1.24, pt: -1.7, dsq: .17, cx: -.3, hx: -.2, lean: -.12, hop: .3 }], [T0 + .24, { gy: 1.2, hop: .1 }],
        [T0 + .42, { gy: .74, gz: .72, pt: -.34, yw: -.1, spin: .16, sl: .5, h0: -.02, h1: -.24, rl: PI / 2, dsq: -.08, lean: .26, cx: .18, hx: -.14, hop: 0, fz0: -.2, fz1: .26 }], [T0 + 1.2, { gy: .74, lean: .22, dsq: -.06 }]] }),
    },
    // ---- ハンマー：ペンペンスタンプ（頭が巨大になる。跳び上がってたたきつけ、地面をペンペンマークの形にへこませる） ----
    stamp: {
      mark: S => [1, S.w], leap: true, cam: 1.5,
      fire(T) { sfx('jump', T.f); swSnd(T.f, 1); if (!T.f.hidden) TF.dust(T.p, 12, .6, 4); },
      up(T) {
        const S = T.S, c = T.c; if (T.t < S.hit || T.done) return; T.done = 1; const y = groundAt(c.x, c.z, c.y + 1);
        // へこんだマーク：外の金のふち・中のこい茶色のくぼみ（少しずつ高さをずらして重ねる）。まん中から大きくなって、しばらく残る
        [[1.1, .05, GOLD, 1], [1, .065, DENT, 1], [.8, .08, DENT2, 1]].forEach(([k, h, col, O], i) => { const m = mesh(geo('tulipF', TF.tulipF), mat(7, col, { O }), 1 + i); m.position.set(c.x, y + h, c.z); m.rotation.y = T.yaw; act(m, 2.6, (o, q) => { m.scale.setScalar(S.w * 1.02 * k * (.55 + .45 * pop(sat(o.t / .12)))); m.material.uniforms.uO.value = O * (1 - sat((q - .72) / .28)); }); });
        TF.shock(c, S.w * 1.7, T.el, { h: 1.5, life: .6 }); TF.shock(c, S.w * 1.15, T.el, { h: .9, life: .4 }); TF.crackRound(c, S.w * 1.25, T.el, 1.8); TF.dust(c, 34, S.w * .85, 7); TF.debris(c, 16, 9); TF.shards(c, 22, hex('gold'), { v: 8, up: 7, s: .18, r: S.w * .5 }); TF.burst(c.clone().setY(y + .8), 2.2, T.el, 18, { up: 6, v: 9 }); sfx('slam', T.f); sfx('boom', { pos: c }); if (near(c, 16)) shake(.65);
        for (const o of hitList()) if (inDisc(o, c, S.w, 3)) hit(T, o, S.dmg, away(o, c, S.kb, T.yaw), { once: 1, x: { gbk: 9, brk: 1, flat: 1 } });
      },
      look(A, f, dt, k) { const h = f.p.wpn && f.p.wpn.userData.head; if (h) h.getWorldPosition(A.tip); else A.tip.copy(f.pos).setY(f.pos.y + 2); A.tip.y += .3; A.r = .7 + .35 * k; if (k > .5 && Math.random() < dt * 10) TF.dust(f.pos, 1, .7, 1.4); },
      // 頭の大きさ（倍）：1秒ごとに大きく → 跳んだ瞬間に いちばん大きく → たたきつけたあとに もどる
      head: (t, T0, S) => t < T0 ? 1 + .5 * pop(sat((t - .4) / .3)) + .6 * pop(sat((t - 1.1) / .3)) + .8 * pop(sat((t - 2.1) / .3)) : t < T0 + S.hit + .55 ? mix(2.9, 5.2, pop(sat((t - T0) / .22))) : mix(5.2, 1, ease(sat((t - T0 - S.hit - .55) / .35))),
      hammer: (T0, S) => { const e = T0 + S.hit; return { base: K.ARMS().two.hammer.idle, fr: [[.35, { spin: 0, yw: 0, pt: -1.75, gx: 0, gy: .7, gz: .56, rl: PI / 2, tz: 0, dsq: -.2, lean: .06, cx: .08, fz0: -.06, fz1: .08, fx: .08 }], [.9, { gy: .84, gz: .5, pt: -1.68, dsq: -.04, lean: -.08, cx: -.12, hx: -.1 }], [1.6, { gy: .86, dsq: -.12, lean: -.1, fx: .12 }], [T0 - .5, { gy: .84, dsq: -.18, cx: -.16, lean: -.12 }],
        [T0 - .02, { dsq: -.32, gy: .74, lean: .04 }], [T0 + .14, { dsq: .18, gy: 1.16, gz: .4, pt: -1.8, rl: 0, lean: -.14, cx: -.3, hx: -.16, hop: 1.5, fz0: -.16, fz1: -.1 }], [e - .13, { hop: 2.1, pt: -1.95, dsq: .12, lean: -.2 }], [e - .04, { pt: -1.0, hop: 1.5, lean: .1 }],
        [e + .02, { pt: -.32, gy: .78, gz: .78, lean: .3, dsq: -.22, cx: .28, hx: -.12, hop: .35, fz0: .2, fz1: .2, fx: .14 }], [e + .12, { hop: .2, dsq: -.1 }], [e + .22, { hop: .3 }], [e + .5, { hop: .12, dsq: -.12, lean: .24 }]] }; },
    },
    // ---- 魔法の杖：ビッグスター（空に大きな星が生まれて、ねらった場所へ回りながら落ち、小さい星になってはじける） ----
    star: {
      mark: S => [1, S.w], spot: true,
      fire(T) {
        const S = T.S, f = T.f, c = T.c, a = f.tipPos ? f.tipPos() : at(T, .5, 2), y = groundAt(c.x, c.z, c.y + 1), b = V3(c.x, y, c.z).add(fwd(T.yaw, -9)).add(V3(0, 19, 0)); TF.ray(a, b, .4, T.el, .35, { sp: 40 }); TF.burst(a, 1, T.el, 12, { up: 5 }); sfx('pierce', f, .7); sfx('starFall', { pos: c });
        const g = new THREE.Group(), m = ink(mesh(geo('star', () => K.ARMS().starG()), mat(3, 'gold', { S: [1.4, 0], solid: true }), 5), 'gold'), h = mesh(geo('ball', () => new THREE.SphereGeometry(1, 18, 12)), mat(3, T.el, { S: [2, 0], A: 6, B: 1, O: .5 }), 4); g.add(m, h); g.position.copy(b); g.rotation.order = 'YXZ'; g.rotation.y = T.yaw + PI;
        act(g, S.hit + .02, o => { const u = sat(o.t / S.hit), q = u * u * (.4 + .6 * u), z = S.w * .62; g.position.lerpVectors(b, V3(c.x, y + z * .7, c.z), q); const k = pop(sat(o.t / .2)); m.scale.setScalar(z * k); m.rotation.z = o.t * 7; m.rotation.y = Math.sin(o.t * 5) * .4; h.scale.setScalar(z * 1.25 * k); for (let i = 0; i < 3; i++) { const e = V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(z * .8); TF.PT.put(i ? 0 : 1, g.position.clone().add(e), i === 1 ? pick(hex(T.el).slice(1, 3)) : pick([0xffe583, 0xffb71e]), V3(rnd(-1, 1), rnd(1, 4), rnd(-1, 1)), .5, i ? .34 : .16, 0); } });
        T.st = g;
      },
      up(T) {
        const S = T.S, c = T.c; if (T.t < S.hit || T.done) return; T.done = 1; const y = groundAt(c.x, c.z, c.y + 1), p = V3(c.x, y, c.z);
        TF.pillar(p, S.w * .7, 9, 'gold', .5); TF.shock(p, S.w * 1.9, 'gold', { h: 1.5, life: .6 }); TF.shock(p, S.w * 1.25, T.el, { h: 1, life: .42 }); TF.crackRound(p, S.w * 1.2, 'gold', 1.5); TF.burst(p.clone().setY(y + 1), 2.6, T.el, 22, { up: 7, v: 9 }); TF.shards(p.clone().setY(y + .6), 26, hex('gold'), { v: 10, up: 8, s: .2, r: S.w * .4 }); TF.dust(p, 24, S.w * .8, 6); sfx('boom', { pos: c }); sfx('slam', { pos: c }); sfx('magic', { pos: c }); if (near(c, 16)) shake(.55);
        // 5つの小さい星が、放物線をえがいて とびちる
        for (let i = 0; i < 5; i++) { const a = T.yaw + (i + .5) / 5 * PI * 2, m = ink(mesh(geo('star', () => K.ARMS().starG()), mat(3, 'gold', { S: [1.4, 0], solid: true }), 5), 'gold'), v = 5.2; m.position.set(p.x, y + 1, p.z); m.rotation.y = a; act(m, .85, (o, k) => { const t = o.t; m.position.set(p.x + Math.sin(a) * v * t, y + 1 + 7 * t - 9.5 * t * t, p.z + Math.cos(a) * v * t); m.scale.setScalar(.52 * (1 - k * k * k)); m.rotation.z = t * 11; }); }
        for (const o of hitList()) if (inDisc(o, c, S.w, 4)) hit(T, o, S.dmg, away(o, c, S.kb, T.yaw), { once: 1 });
      },
      look(A, f, dt, k) { if (!A.sr) { A.sr = ink(mesh(geo('star', () => K.ARMS().starG()), mat(3, 'gold', { S: [1.4, 0], solid: true }), 5), 'gold'); A.sr.rotation.order = 'YXZ'; scene.add(A.sr); A.ex.push(A.sr); } const s = grow(k, [.24, .42, .66]); A.tip.copy(f.tipPos()); A.tip.y += .25 + s; A.sr.visible = !f.hidden; A.sr.position.copy(A.tip); A.sr.rotation.set(0, f.yaw + Math.sin(A.t * 2.2) * .5, A.t * 2.4); A.sr.scale.setScalar(s * (1 + .06 * Math.sin(A.t * 20))); A.r = s + .5; if (k > .4 && Math.random() < dt * 12) TF.PT.put(1, A.tip.clone().add(V3(rnd(-s, s), rnd(-s, s), rnd(-s, s))), pick([0xffe583, 0xffb71e]), V3(rnd(-1, 1), rnd(1, 3), rnd(-1, 1)), .5, .12, 0); },
      staff: (T0, S) => ({ base: K.ARMS().two.staff.idle, fr: [[.35, { spin: -.3, pt: -1.45, gx: -.34, gy: .66, gz: .52, sl: .1, lean: .08, dsq: -.16, cx: .1, lhx: .5, lhy: .6, lhz: .5, fz0: -.06, fz1: .08, fx: .05 }], [.9, { spin: 0, pt: -1.62, gx: -.16, gy: 1.0, gz: .5, lw: 1, lhx: .5, lhy: 1.16, lhz: .4, lean: -.12, dsq: .02, cx: -.18, hx: -.16 }], [T0 - .5, { gy: 1.06, dsq: .06, cx: -.22, lean: -.14 }],
        [T0 - .04, { gy: .9, dsq: -.16, pt: -1.8, lean: -.2 }], [T0 + .07, { pt: -1.05, gy: 1.1, gz: .66, dsq: .1, lean: .1, cx: .04, lhx: .6, lhy: 1.2, lhz: .5 }], [T0 + S.hit - .1, { pt: -1.25, dsq: .06 }], [T0 + S.hit + .02, { pt: -.4, gy: .78, gz: .78, lean: .28, cx: .2, hx: -.16, dsq: -.12, lhx: .34, lhy: .8, lhz: .8, fz0: .1, fz1: .24 }], [T0 + S.hit + .35, { pt: -.5, dsq: -.08, lean: .2 }]] }),
    },
    // ---- パチンコ：ギガマーブル（巨大なビー玉が転がり、壁ではね返りながら進む） ----
    marble: {
      mark: S => [0, S.w, S.len],
      fire(T) {
        const S = T.S, f = T.f, r = S.w, p = at(T, 1.2 + r, 0); p.y = groundAt(p.x, p.z, T.p.y + 1) + r; T.b = K.ARMS().marble(0, r, true); T.b.position.copy(p); T.v = fwd(T.yaw, S.spd); T.h = new Map(); T.nb = 0; T.vy = 0;
        act(T.b, S.roll + .5, () => {}, () => {}); sfx('slingC', f); sfx('slam', f); TF.burst(p.clone(), r * 1.3, T.el, 18, { v: 9 }); TF.shock(p, r * 2, T.el, { h: 1 }); if (near(T.p, 14)) shake(.35);
      },
      up(T, dt) {
        const S = T.S, b = T.b, p = b.position, r = S.w; if (T.done || !b.parent) return; const V = T.v; T.sp = S.spd * (1 - .35 * sat(T.t / S.roll)); V.setLength(T.sp);
        const q0 = nearest(T, p, 11, o => !T.h.has(o)); if (q0) { const a = Math.atan2(V.x, V.z), d = angDiff(a, Math.atan2(q0.pos.x - p.x, q0.pos.z - p.z)); if (Math.abs(d) < 1.2) { const b = a + clamp(d, -S.bend * dt, S.bend * dt); V.set(Math.sin(b) * T.sp, 0, Math.cos(b) * T.sp); } }   // 近い相手の方へ少し曲がる（前の方にいる時だけ）
        for (let i = 0; i < 2; i++) {
          p.addScaledVector(V, dt / 2); const q = p.clone(); K.pushOut(q, r * .82, p.y - r + .25, 1.6); { const A = K.fence(), e = A - r * .82; if (A) { q.x = clamp(q.x, -e, e); q.z = clamp(q.z, -e, e); } } const nx = q.x - p.x, nz = q.z - p.z, l = Math.hypot(nx, nz);
          if (l > 1e-4) { p.x = q.x; p.z = q.z; const d = (V.x * nx + V.z * nz) / l; if (d < 0) { V.x -= 2 * d * nx / l; V.z -= 2 * d * nz / l; T.nb++; sfx('boing', { pos: p }); sfx('slam', { pos: p }, .6); const w = V3(p.x - nx / l * r, p.y, p.z - nz / l * r); TF.burst(w, 1.2, 'gold', 12, { v: 8 }); TF.shock(V3(p.x, p.y - r, p.z), r * 1.8, T.el, { h: .6 }); if (near(p, 12)) shake(.25); } }
        }
        const y = groundAt(p.x, p.z, p.y - r + .7) + r; if (p.y > y + .02) { T.vy -= 26 * dt; p.y = Math.max(y, p.y + T.vy * dt); if (p.y === y && T.vy < -5) { sfx('slam', { pos: p }, .7); TF.dust(V3(p.x, y - r, p.z), 14, 1, 4); T.vy = 0; } } else { p.y += (y - p.y) * Math.min(1, dt * 18); T.vy = 0; }
        b.rotateOnWorldAxis(V3(V.z, 0, -V.x).normalize(), T.sp * dt / r); const u = pop(sat(T.t / .16)); b.scale.setScalar(r * u);
        if ((T.rt = (T.rt || 0) - dt) <= 0) { T.rt = .34; sfx('ballRoll', { pos: p }); } const g0 = V3(p.x, p.y - r, p.z).addScaledVector(V, -.06); TF.dust(g0, 1, r * .6, 2); if (Math.random() < .6) TF.PT.put(1, g0.clone().add(V3(rnd(-1, 1), .1, rnd(-1, 1))), pick([hex(T.el)[1], hex(T.el)[2], 0xffd84f]), V3(rnd(-2, 2), rnd(2, 5), rnd(-2, 2)), .5, .16, 9);
        if (T.t > .1) for (const o of hitList()) { if (!T.owned || Math.hypot(o.pos.x - p.x, o.pos.z - p.z) > r * .9 + BR + xr(o) || o.pos.y > p.y + r * .8 || topOf(o) < p.y - r) continue; const n = T.h.get(o); if (n && (n[0] >= 2 || T.t - n[1] < .8)) continue; const u = V.clone().setY(0).normalize(), sd = (o.pos.x - p.x) * u.z - (o.pos.z - p.z) * u.x < 0 ? -1 : 1, d = V3(u.x + u.z * sd * .5, 0, u.z - u.x * sd * .5).setLength(S.kb * 1.1);   // 転がる向きと、よこへ はじく
           if (hit(T, o, n ? S.dmg2 : S.dmg, d)) T.h.set(o, [(n ? n[0] : 0) + 1, T.t]); }
        if (T.t > S.roll) { T.done = 1; TF.burst(p.clone(), r * 1.5, T.el, 30, { v: 11, up: 5 }); TF.shards(p.clone(), 26, [0x2f86ff, 0xffffff, 0xbfe0ff, 0xffd84f], { v: 9, up: 6, s: .26, r: r * .5, grav: 16 }); TF.shock(V3(p.x, p.y - r, p.z), r * 2.2, T.el, { h: .8 }); sfx('hitIce', { pos: p }); sfx('boom', { pos: p }, .7); b.visible = false; if (near(p, 12)) shake(.25); }
      },
      look(A, f, dt, k) { if (!A.sr) { A.sr = K.ARMS().marble(0, .1, true); scene.add(A.sr); A.ex.push(A.sr); } const s = grow(k, [.3, .62, 1.0]), w = f.fwd(); A.tip.copy(f.pos).addScaledVector(w, 1.0 + s * 1.05); A.tip.y = f.pos.y + s + .04; A.sr.visible = !f.hidden; A.sr.position.copy(A.tip); A.sr.rotateOnWorldAxis(V3(w.z, 0, -w.x), dt * (2 + k * 3)); A.sr.scale.setScalar(s * (1 + .03 * Math.sin(A.t * 24))); A.r = s + .4; },
      sling: (T0, S) => ({ base: K.ARMS().two.sling.idle, fr: [[.35, { spin: -.6, yw: .6, gx: .4, gy: .7, gz: .78, tz: 0, rw: 0, pl: .3, hr: .3, dsq: -.12, lean: -.02, fz0: -.1, fz1: .16, fx: .05 }], [1.2, { pl: .55, hr: .55, lean: -.12, cx: -.12, spin: -.8, yw: .8, gy: .76 }], [2.2, { pl: .74, hr: .74, lean: -.22, cx: -.18, dsq: -.18, spin: -.96, yw: .96, fz0: -.24, fz1: .24, fx: .08 }], [T0 - .5, { pl: .8, hr: .8, lean: -.26 }],
        [T0 - .03, { pl: .92, hr: .92, lean: -.34, dsq: -.22 }], [T0 + .02, { pl: -.6, hr: 1.0, spin: -.5, yw: .5, lean: .26, cx: .18, dsq: .06, gz: .88, fz0: .06, fz1: .3 }], [T0 + .08, { pl: .24, rw: 1, rhx: -.84, rhy: 1.06, rhz: -.3 }], [T0 + .14, { pl: -.16 }], [T0 + .22, { pl: .05, lean: .1, cx: .06 }], [T0 + .5, { pl: .03, hr: .05, lean: -.06, cx: -.04 }], [T0 + .8, { dsq: .02 }]] }),
    },
    // ---- 素手：ビッグおなか（体が3倍にふくらんで、おなかから倒れこむ） ----
    belly: {
      mark: S => [1, S.w], leap: true,
      fire(T) { sfx('jump', T.f); },
      up(T) {
        const S = T.S, c = T.c; if (T.t < S.hit || T.done) return; T.done = 1;
        TF.shock(c, S.w * 1.5, T.el, { h: 1.2, life: .55 }); TF.shock(c, S.w, T.el, { h: .7, life: .36 }); TF.crackRound(c, S.w * 1.05, T.el, 1.1); TF.dust(c, 26, S.w * .7, 6); TF.debris(c, 12, 7); TF.shards(c, 18, hex('gold'), { v: 7, up: 6, s: .16, r: 1.6 }); sfx('slam', T.f); sfx('boom', T.f, .8); if (near(c, 14)) shake(.55);
        const m = mesh(geo('emblem', TF.emblem), mat(7, GOLD, { O: 1 }), 1); m.position.copy(c); m.position.y = groundAt(c.x, c.z, c.y + 1) + .06; m.rotation.y = T.yaw; act(m, .9, (o, k) => { m.scale.setScalar(S.w * (.5 + .5 * pop(sat(k * 4)))); m.material.uniforms.uO.value = .9 * (1 - k * k); });
        for (const o of hitList()) if (inDisc(o, c, S.w, 2.8)) hit(T, o, S.dmg, away(o, T.p, S.kb, T.yaw), { once: 1, x: { gbk: 9, brk: 1 } });
      },
      look(A, f, dt, k) { A.tip.copy(f.pos).add(V3(0, .75 * (f.grow || 1), 0)).addScaledVector(fwd(f.yaw, 1), .5 * (f.grow || 1)); A.r = 1.4 + .3 * k; },
      // 体の大きさ（倍）：1秒ごとに大きくふくらむ → 発動で3倍になって倒れこむ
      grow: (t, T0, S) => t < T0 ? 1 + .2 * pop(sat((t - .5) / .3)) + .25 * pop(sat((t - 1.1) / .3)) + .35 * pop(sat((t - 2.1) / .3)) + .015 * Math.sin(t * 30) : t < T0 + S.hit ? mix(1.8, 3, pop(sat((t - T0) / .16))) : t < T0 + S.hit + .45 ? 3 : mix(3, 1, ease(sat((t - T0 - S.hit - .45) / .35))),
      keys: (T0, S) => { const e = T0 + S.hit; return { base: { ax: -.2, gb: 0 }, fr: [[.35, { ax: -.9, ay: -.5, az: 1.1, dsq: -.12, lean: .1, cx: .12, lx: -.9, lz: 1.1, fx: .06 }], [1, { ax: -.5, ay: -.6, az: 1.35, dsq: .06, lean: -.1, cx: -.16, hx: -.18, lx: -.5, lz: 1.35 }], [T0 - .5, { ax: -.7, az: 1.5, dsq: .1, lean: -.14, cx: -.2, hx: -.22, lx: -.7, lz: 1.5 }], [T0 + .12, { ax: -2.2, az: .7, lx: -2.2, lz: .7, dsq: .16, lean: -.3, cx: -.26, hx: -.2, hop: .5 }], [e, { ax: -1.7, az: 1.3, lx: -1.7, lz: 1.3, dsq: -.2, lean: 1.45, cx: .06, hx: -.1, hop: .18 }], [e + .08, { dsq: -.34, lean: 1.5, hop: .1 }], [e + .2, { dsq: -.12, lean: 1.46, hop: .14 }], [e + .5, { dsq: -.16, lean: 1.4, hop: .1 }], [e + .85, { lean: 0, hop: 0, dsq: 0, cx: 0, hx: 0, ax: -.2, az: 0, lx: 0, lz: 0 }]] }; },
    },
  };
  if (window.YoyoSpecial) Object.assign(KIND, window.YoyoSpecial({ ARMS: K.ARMS, TF, hitList, groundAt, xr, topOf, sfx, shake, V3, hit, near, sat, at }));   // ヨーヨー（js/yoyo.js）
  // 段の間をポンと大きくなる値（k 0〜3、v は段ごとの大きさ）
  const grow = (k, v) => { const i = Math.min(2, Math.floor(k)), a = i ? v[i - 1] : 0; return mix(a, v[i], pop(sat((k - i) / .28))); };
  // 光の大剣：刃と、金の王冠のつば・にぎり（+z が先。set(長さ, 幅, 消える 0〜1)）
  function bigSword(el, hilt) {
    const g = new THREE.Group(), b = ink(mesh(geo('sword', TF.sword), mat(1, el, { S: [14, -.3] }), 4), el), c = mesh(geo('sword', TF.sword), mat(1, [pal(el)[0], pal(el)[0], pal(el)[1], pal(el)[2]], { S: [14, -.3] }), 5); g.add(b, c); let h = null;
    if (hilt) { h = ink(mesh(geo('crown', TF.crown), mat(7, GOLD, { solid: true }), 4), 'gold'); h.rotation.x = PI / 2; g.add(h); }
    g.userData.set = (L, w, f = 0) => { b.scale.set(w * 1.5, w * 1.9, L); c.scale.set(w * .95, w * 1.45, L * .93); b.material.uniforms.uO.value = c.material.uniforms.uO.value = 1 - f; b.children[0].visible = f < .3; if (h) { h.scale.set(w * .5, w * .62, w * .5); h.position.z = -.1; h.visible = f < .5; h.material.uniforms.uO.value = 1 - f; } }; return g;
  }
  // かまえの間の、武器を包む光の刃（i 番目）。L・W：段ごとの長さ（武器の刃の何倍）と幅
  const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
  function blade(A, i, w, f, L, W, k) {
    if (!w || !w.userData.tip) return; let b = A.bl[i]; if (!b) { b = A.bl[i] = bigSword(A.el, false); scene.add(b); A.ex.push(b); }
    w.updateWorldMatrix(true, true); w.userData.tip.getWorldPosition(_v); w.localToWorld(_w.set(0, 0, .12)); const len = _v.distanceTo(_w), s = grow(k, L), fl = .94 + .06 * Math.sin(A.t * 31 + i); b.visible = !f.hidden && k > .02; b.position.copy(_w); b.quaternion.copy(w.getWorldQuaternion(_q)); b.userData.set(len * s * 1.08, grow(k, W) * .62 * fl, .22); A.tip.copy(_w).lerp(_v, s * .9);
  }
  // 武器の先の光の玉（銃・スナイパー・つえ）
  function ball(A, f, k) { if (!A.ba) { A.ba = mesh(geo('ball', () => new THREE.SphereGeometry(1, 18, 12)), mat(3, A.el, { S: [3, 0], A: 5 }), 5); scene.add(A.ba); A.ex.push(A.ba); } A.tip.copy(f.tipPos()); A.ba.visible = !f.hidden; A.ba.position.copy(A.tip); A.ba.scale.setScalar(grow(k, [.13, .22, .34]) * (1 + .08 * Math.sin(A.t * 34))); }

  // ===== かまえの見た目（全部の武器で同じ） =====
  // 床の紋・光の筒・体のまわりの結晶・武器の光・集まる光。A は f.spA に持つ
  function auraOn(f) {
    auraOff(f); const el = f.el, A = f.spA = { f, el, t: 0, lv: -1, n: NC, ex: [], bl: [], tip: f.pos.clone(), gy: f.pos.y, r: 1.2 };
    A.em = mesh(geo('emblem', TF.emblem), mat(7, el, { O: 0 }), 1); A.co = mesh(geo('tube', () => TF.tube(1, 1)), mat(2, [pal(el)[0], pal(el)[1], pal(el)[1], pal(el)[2]], { S: [6, 3], A: 5, B: .9, O: 0 }), 2); A.ge = ink(mesh(gems(NC), mat(3, el, { S: [5, 0], solid: true }), 2), el); scene.add(A.em, A.co, A.ge); A.ex.push(A.em, A.co, A.ge); A.pl = K.plate && K.plate(f, f.SP.name, hex(el)); return A;
  }
  function auraOff(f, broke) {
    const A = f.spA; if (!A) return; f.spA = null; for (const m of A.ex) TF.drop(m); if (A.pl) K.unplate(A.pl);
    if (broke && !f.hidden) { TF.shards(V3(f.pos.x, f.pos.y + 1, f.pos.z), 22, hex(A.el), { v: 6, up: 2, s: .15 }); TF.shock(f.pos, 1.8, A.el, { h: .4 }); }
  }
  function auraTick(f, dt) {
    const S = f.SP, A = f.spA; A.t += dt; const k = clamp(f.st / S.ch * 3, 0, 2.999), lv = Math.floor(k), vis = !f.hidden && !(GIM.unseen(f)), sz = f.grow || 1; A.gy = groundAt(f.pos.x, f.pos.z, f.pos.y + .3);
    if (lv > A.lv) {   // 段が上がった：輪・音・光
      A.lv = lv; A.lt = A.t; if (vis) { TF.shock(f.pos, 1.7 + lv * .7, A.el, { h: .35 + .2 * lv, life: .42 }); TF.shards(V3(f.pos.x, f.pos.y + .3, f.pos.z), 6 + lv * 5, hex(A.el), { v: 4, up: 4, s: .12, r: .7 }); } sfx('kama' + (lv + 1), f); if (!lv) elSnd(f); if (lv && K.player === f) shake(.05 + .05 * lv); if (A.pl) A.pl.lv(lv + 1);
    }
    const u = pop(sat((A.t - A.lt) / .3)), R = (lv ? mix([1.25, 1.55, 1.95][lv - 1], [1.25, 1.55, 1.95][lv], u) : 1.25 * u) * (1 + (sz - 1) * .6), fx = f.st >= S.ch - S.fix - .1 ? 1 : 0;
    A.em.visible = A.co.visible = A.ge.visible = vis; A.em.position.set(f.pos.x, A.gy + .05, f.pos.z); A.em.scale.set(R, 1, R); A.em.rotation.y = f.yaw + (fx ? 0 : Math.sin(A.t * .8) * .12); A.em.material.uniforms.uO.value = .82 * sat(A.t * 4) * (fx && Math.floor(A.t * 16) % 2 ? .6 : 1);
    const cr = R * .95; A.co.position.set(f.pos.x, A.gy, f.pos.z); A.co.scale.set(cr, .5 + .45 * k, cr); A.co.material.uniforms.uO.value = .12 + .09 * k;
    const n = clamp(Math.ceil((HOLD - (f.chD || 0)) / (HOLD / NC) - 1e-6), 0, NC);
    if (n < A.n) { for (let i = n; i < A.n; i++) { const a = i / NC * PI * 2 + A.ge.rotation.y; if (vis) TF.shards(V3(f.pos.x + Math.sin(a) * A.r, f.pos.y + 1, f.pos.z + Math.cos(a) * A.r), 9, hex(A.el), { v: 5, up: 2, s: .13 }); } A.n = n; A.ge.geometry = gems(Math.max(1, n)); A.ge.children[0].geometry = A.ge.geometry; sfx('hitIce', f, .8); A.br = A.t; }
    if (!n) A.ge.visible = false; A.ge.position.set(f.pos.x, f.pos.y + .92 * (1 + (sz - 1) * .8) + Math.sin(A.t * 2.4) * .05, f.pos.z); const gr = (A.r = 1.08 * (1 + (sz - 1) * .75)) * sat(A.t * 3); A.ge.scale.set(gr, 1 + (sz - 1) * .4, gr); A.ge.rotation.y = A.t * 1.1;
    const q = KIND[S.kind]; if (q && q.look && vis) q.look(A, f, dt, k); if (vis && Math.random() < dt * (16 + 14 * k)) TF.gather(A.tip, 1 + lv, hex(A.el).slice(0, 3), 1 + .3 * lv);
  }

  // ===== 発動のあと（技が動いている間） =====
  const techs = [];
  function launch(f, owned) {
    const S = f.SP, a = f.spAim, T = { f, S, el: f.el, pk: powTag(f), owned, p: a.p.clone(), yaw: a.yaw, c: a.c.clone(), t: 0, t0: -1, set: new Set(), life: Math.max(S.dur - S.ch + .6, S.roll ? S.roll + .2 : 0), i: 0 }; auraOff(f); f.spFired = true; f.spMk = null; techs.push(T);   // 印は、当たる時まで のこって消える
    if (!f.hidden) { TF.shock(f.pos, 2.4, f.el, { h: .5 }); K.flash && K.flash(f); } sfx('spGo', f); elSnd(f); KIND[S.kind].fire(T); return T;
  }
  function tick(dt) { for (let i = techs.length - 1; i >= 0; i--) { const T = techs[i]; T.t0 = T.t; T.t += dt; if (T.f.state === 'special') { if (T.S.steer) T.yaw = T.f.yaw; if (T.S.walk) { T.p.x = T.f.pos.x; T.p.y = T.f.pos.y; T.p.z = T.f.pos.z; } } KIND[T.S.kind].up(T, dt); if (T.t > T.life) techs.splice(i, 1); } }
  function clear() { techs.length = 0; }

  // ===== ねらい =====
  // 場所 p・向き yaw・当たる丸のまん中 c（丸の技だけ）。f.spC：ねらっている場所（かまえの間、相手を追うか、スティックで動く）
  const free = f => KIND[f.SP.kind].spot || KIND[f.SP.kind].leap;
  function aim(f) {
    const S = f.SP, q = KIND[S.kind], y = f.yaw, c = f.pos.clone(); if (q.leap) c.add(fwd(y, clamp(Math.hypot(f.spC.x - c.x, f.spC.z - c.z), S.z, S.z + S.reach))); else if (q.spot) c.copy(f.spC);
    c.y = groundAt(c.x, c.z, Math.max(q.spot ? f.spC.y : c.y, f.pos.y) + 1); return { p: f.pos.clone(), yaw: y, c };
  }
  const SPTV = V3(0, 0, 0);
  // 1コマぶん、ねらいを動かす。T：相手（いなければスティック mv）。相手の動く先を LEAD だけ読む＝同じ向きに歩き続けるだけでは よけられない。止まる・向きを変える・回避ならよけられる
  const LEAD = .6, TRK = 15, FREE = 10;
  function track(f, T, mv, ml, dt) {
    const S = f.SP, C = f.spC, q = KIND[S.kind], lead = (S.fix + (S.hit || .1)) * LEAD;
    if (T) {
      if (f.spL !== T) { f.spL = T; f.spLp = T.pos.clone(); f.spV = V3(0, 0, 0); } if (dt > 1e-5) { SPTV.copy(T.pos).sub(f.spLp).setY(0).divideScalar(dt); if (SPTV.lengthSq() > 225) SPTV.setLength(15); f.spV.lerp(SPTV, Math.min(1, dt * 9)); } f.spLp.copy(T.pos);
      // まわりを回って走る相手にも合うように、自分から見た角度と遠さで先を読む
      const ox = T.pos.x - f.pos.x, oz = T.pos.z - f.pos.z, L = Math.hypot(ox, oz) || .01, vr = (f.spV.x * ox + f.spV.z * oz) / L, vt = (f.spV.x * oz - f.spV.z * ox) / L, A = Math.atan2(ox, oz) + clamp(vt * lead / Math.max(L, 1.5), -1.6, 1.6), D = Math.max(.3, L + vr * lead);
      const w = f.pos.clone().add(fwd(A, D)).sub(C).setY(0), l = w.length(), m = TRK * dt; C.add(l > m ? w.setLength(m) : w); C.y = T.pos.y;
    } else { f.spL = null; if (ml > .1) { if (free(f)) C.add(V3(mv.x, 0, mv.z).multiplyScalar(FREE * dt)); else C.copy(f.pos).add(V3(mv.x / ml, 0, mv.z / ml).multiplyScalar(S.len || 5)); } }
    const d = V3(C.x - f.pos.x, 0, C.z - f.pos.z), l = d.length(), M = q.leap ? S.z + S.reach : S.len || 99; if (l > M && !(T && !free(f))) { d.setLength(M); C.x = f.pos.x + d.x; C.z = f.pos.z + d.z; }
    if (l > .3) f.faceTo(d, S.turn || 9, dt);
  }
  function mark(f) { const S = f.SP, q = KIND[S.kind], [s, w, l] = q.mark(S), a = f.spAim, foe = K.player && f !== K.player && !ally(f, K.player), t = Math.max(.1, S.ch - f.st); f.spMk = TF.mark(s, s === 1 && free(f) ? a.c : a.p, a.yaw, w, l || 0, foe ? 'foe' : f.el, t + (S.hit || .2) + .1); f.spMk.full = t + (S.hit || .1); f.spMk.soft = true; sfx('lockon', f, .45); }
  const moveMark = f => { const a = f.spAim; if (f.spMk && !f.spMk.dead) f.spMk.move(KIND[f.SP.kind].mark(f.SP)[0] === 1 && free(f) ? a.c : a.p, a.yaw); };
  function fixAim(f) { f.spFix = true; if (!f.spMk) mark(f); moveMark(f); f.spMk.soft = false; f.spMk.lit = 1; sfx('lockon', f, .9); }   // 止まった：印がはっきり光る
  const unmark = f => { if (f.spMk) { if (!f.spMk.dead) f.spMk.fade = 1; f.spMk = null; } };
  const sendAim = (f, a, on) => { if (K.online() && f.owned) netEvent(Object.assign({ k: 'sp', f: f.id, p: [a.p.x, a.p.y, a.p.z].map(r2), y: r2(a.yaw), c: [a.c.x, a.c.y, a.c.z].map(r2) }, on ? { a: 1 } : null)); };

  // 始める（ゲージは呼ぶ側で3つ減らしてある）
  function start(f, tgt) {
    const S = f.SP, q = KIND[S.kind], T = tgt && tgt.alive ? tgt : null; f.chD = 0; f.spAim = null; f.spFired = f.spFix = f.spM = false; f.spMk = null; f.spL = null; f.spT = T; f.spN = 0;
    f.spC = f.pos.clone().add(fwd(f.yaw, q.leap ? S.z + S.reach * .4 : S.def || (S.len || 5) * .6)); if (T && free(f)) { const d = T.pos.clone().sub(f.pos).setY(0), M = q.leap ? S.z + S.reach : S.len; if (d.length() > M) d.setLength(M); f.spC.copy(f.pos).add(d); f.spC.y = T.pos.y; } auraOn(f);
  }
  const target = f => f.spT && f.spT.alive && aimOk(f.spT) ? f.spT : null;
  // 当て終わるまでの秒（発動から）。そのあとは、動く・回避・攻撃で早く終われる
  const endOf = S => (S.spin || (S.hit || .1) + (S.run || 0) + (S.n && S.tick ? S.n * S.tick : 0)) + (S.back || .34);
  // 自分の端末の1コマ。終わったら true。go：動く・回避・攻撃を押している
  function own(f, dt, tgt, mv, ml, go) {
    const S = f.SP, t = f.st, L = S.ch - S.fix; if (tgt && t < L) f.spT = tgt;
    if (t < L) {   // 相手を追いつづける（いなければスティックで動かす）
      if (f.isPlayer && !tgt) { if (ml > .3 && t > .35) f.spM = true; if (f.spM) f.spT = null; } else f.spM = false;   // ロックしていない時にスティックを倒したら、そこからは自分でねらう
      if (!target(f) && !f.spM) { const d = f.autoAim((S.len || S.w) + (free(f) ? 0 : 3), null, 1.2); f.spT = d && f.aimF ? f.aimF : null; }
      track(f, target(f), mv, ml, dt);
      if (t >= S.ch - AIM) { f.spAim = aim(f); if (!f.spMk) mark(f); else moveMark(f); if (free(f) && (f.spN -= dt) <= 0) { f.spN = .2; sendAim(f, f.spAim, true); } }
    } else if (!f.spFix) { f.spAim = aim(f); fixAim(f); sendAim(f, f.spAim); }
    if (t >= S.ch && !f.spFired) { if (!f.spAim) f.spAim = aim(f); launch(f, f.owned); }
    if (t >= S.ch) {
      const u = t - S.ch; if (KIND[S.kind].leap && u < S.hit) { const a = f.spAim, d = Math.hypot(a.c.x - a.p.x, a.c.z - a.p.z) - S.z; if (d > .05) f.vel.copy(fwd(a.yaw, d / S.hit)); }   // ねらった所まで跳んでいく
      if (S.walk && u < S.spin) { f.vel.set(mv.x * S.walk, 0, mv.z * S.walk); }   // 回しながら歩ける
      if (S.steer && u < (S.n || 1) * S.tick + S.hit) { const T = target(f); if (T) f.faceTo(V3(T.pos.x - f.pos.x, 0, T.pos.z - f.pos.z), S.steer, dt); }
      if (go && u > endOf(S)) return true;
    }
    return t >= S.dur;
  }
  // ほかの端末の羽：状態と時刻から同じ見た目を出す（ねらっている場所は 'sp' で届く。届かなければ、いまの向きから出す）
  function remote(f) {
    const S = f.SP, t = f.st; if (!f.spA && !f.spFired && t < S.ch) start(f, null); if (!f.spC) f.spC = f.pos.clone().add(fwd(f.yaw, S.def || S.z || 4));
    if (t >= S.ch - AIM && t < S.ch && !f.spFix) { if (f.spG) { const d = f.spG.clone().sub(f.spC), m = TRK / 60; f.spC.add(d.length() > m * 4 ? d.multiplyScalar(.25) : d.length() > m ? d.setLength(m) : d); } else if (free(f)) f.spC.copy(f.pos).add(fwd(f.yaw, S.def || S.z)); f.spAim = aim(f); if (!f.spMk) mark(f); else moveMark(f); if (t >= S.ch - S.fix + .12) fixAim(f); }
    if (t >= S.ch && !f.spFired) { if (!f.spAim) f.spAim = aim(f); launch(f, false); }
  }
  function onNet(f, e) { const v = a => V3(+a[0] || 0, +a[1] || 0, +a[2] || 0); if (!Array.isArray(e.p) || !Array.isArray(e.c)) return; if (e.a) { f.spG = v(e.c); return; } f.spG = null; f.spAim = { p: v(e.p), yaw: +e.y || 0, c: v(e.c) }; if (!f.spFired) { if (!f.spMk) mark(f); fixAim(f); } }
  // かまえが止まった（ダメージ・ダウン・持ち替えなど、必殺技の状態でなくなった）。say：文字と音を出す
  function stop(f, say) { if (!f.spA && !f.spMk) return; const was = !!f.spA; auraOff(f, true); unmark(f); f.spAim = f.spG = null; f.spFix = false; if (say && was) { dmgText(f, '中止！', '#ffd0c0'); sfx('kamaBreak', f); } }
  // 毎コマ（anim の終わりから）：かまえの光。必殺技の途中でなくなっていたら片づける
  function look(f, dt) { if (!f.spA) return; if (f.state !== 'special' || !f.alive || f.st >= f.SP.ch) { stop(f, false); return; } auraTick(f, dt); }
  // かまえの間に受けた（dmg は半分にする前の数字）：止まるなら true
  const charging = f => f.state === 'special' && f.st < f.SP.ch && !!f.SP.ch, firing = f => f.state === 'special' && f.st >= (f.SP.ch || 0);
  function hurt(f, dmg) { f.chD = (f.chD || 0) + Math.min(dmg, CAP); if (f.chD < HOLD - 1e-6) return false; f.chD = HOLD; stop(f, true); f.gauge = Math.min(GAUGE.stock, f.gauge + GAUGE.special - GAUGE.skill); return true; }
  // カメラ：かまえは少し寄る・発動で少し引く（倍）。大きくなる技はその分はなれる
  function camK(f) { if (f.state !== 'special' || !f.SP.ch) return 1; const S = f.SP, g = f.grow || 1; const c = KIND[S.kind].cam || 1; return (f.st < S.ch - .3 ? .88 * (1 + (c - 1) * clamp(f.st / S.ch, 0, 1)) : 1.22 * c) * (1 + (g - 1) * .55); }
  // 見下ろす角（足す分）：床の印と、のびていく技が、自分の体にかくれないように
  function camP(f) { return f.state !== 'special' || !f.SP.ch ? 0 : f.st < f.SP.ch - AIM ? .06 : .24; }

  // 印の中にいる羽 o が、外へ出る向き（CPU）。中にいなければ null
  function escape(f, o) {
    const S = f.SP, q = KIND[S.kind], [s, w, l] = q.mark(S), a = f.spAim, m = .75; if (f.st > S.ch + (S.hit || .2) + (S.n && S.tick ? S.n * S.tick : 0)) return null;
    if (s === 1) { const x = o.pos.x - a.c.x, z = o.pos.z - a.c.z, d = Math.hypot(x, z); return d > w + m ? null : d < .05 ? { x: 1, z: 0 } : { x: x / d, z: z / d }; }
    const [x, z] = local(o, a.p, a.yaw), c = Math.cos(a.yaw), n = Math.sin(a.yaw), sd = x < 0 ? -1 : 1; if (s === 0) { if (Math.abs(x) > w + m || z < -m || z > l + m) return null; return { x: c * sd, z: -n * sd }; }
    if (s === 3) { const d = Math.hypot(x, z), e = { x: (o.pos.x - a.p.x) / (d || 1), z: (o.pos.z - a.p.z) / (d || 1) }; return d > w + m || d < l - m * .6 ? null : d < l + (w - l) * .36 ? { x: -e.x, z: -e.z } : e; }   // 輪：近ければ内がわへ、遠ければ外へ
    const d = Math.hypot(x, z), g = Math.atan2(Math.abs(x), z); if (d > w + m || g > l + m / Math.max(d, 1)) return null; return { x: c * sd, z: -n * sd };   // 扇：横へ
  }

  // ===== スキルの見た目 =====
  // 飛ぶ斬撃（片手剣だけ）：厚みのある三日月の刃と、うしろへのびる光の帯。床に火花を散らして進み、当たると割れて飛び散る。
  // 炎：ゆらめく炎の刃（内がわがギザギザ）・氷：氷の結晶をならべた刃。ななめにかたむけて、うしろのカメラからも刃の形が見えるようにする
  // tip：刃の先を上げる角。進む向きにねかせると、うしろのカメラからは線にしか見えない
  const WAVE = { r: 1.55, roll: -.5, tip: -.66, fire: { r: 1.7, roll: -.42 }, ice: { r: 1.6, roll: -.5 } };
  function waveMesh(el) {
    const q = WAVE[el] || WAVE, g = new THREE.Group(), t = new THREE.Group(), fire = el === 'fire', ice = el === 'ice'; g.add(t); t.rotation.set(WAVE.tip, 0, q.roll || WAVE.roll); t.scale.setScalar(q.r || WAVE.r);
    const w = mesh(geo('wake', TF.wake), mat(1, el, { S: [5, .12], A: .25, B: .25, O: .75, flame: false }), 3); w.scale.z = 1.15; t.add(w);
    if (ice) { const m = ink(mesh(geo('iceMoon', TF.iceMoon), mat(3, el, { S: [4, 0], solid: true }), 4), el); t.add(m); }
    else if (fire) { const m = mesh(geo('fireMoon', () => TF.crescent(.62, .09, 2.5, 7)), mat(1, el, { S: [9, -.3], flame: true, W: .55 }), 4), n = mesh(geo('moon', () => TF.crescent(.5, .06, 2.5)), mat(1, [pal(el)[0], pal(el)[0], pal(el)[1], pal(el)[2]], { S: [14, -.3], flame: true, W: .2 }), 5); n.scale.set(.86, 1.3, .9); t.add(m, n); }
    else { const m = ink(mesh(geo('moonB', () => TF.crescent(.52, .085, 2.45)), mat(1, el, { S: [12, -.3] }), 4), el); t.add(m); }
    g.userData.t = t; return g;
  }
  // 弾の記録（projs に入れる）を作る。tick：毎コマの見た目・end：消える時
  function wave(f) {
    const el = f.el, dir = f.fwd(), g = waveMesh(el), cols = hex(el); g.rotation.y = f.yaw; g.position.copy(f.pos).add(V3(0, .92, 0)).addScaledVector(dir, 1); scene.add(g); let d = 0, t = 0;
    moonAt(f.pos.clone().add(V3(0, 1, 0)).addScaledVector(dir, .7), f.yaw, WAVE.roll, 1.3, el, .16); TF.dust(f.pos.clone().addScaledVector(dir, .8), 5, .4, 2.4);
    return { g, shared: true, r: 1.05, tick(pr, dt) {
      t += dt; d += dt; const p = pr.g.position, u = pop(sat(t / .12)), fade = sat(pr.life / .16), T = g.userData.t, k = (WAVE[el] || WAVE).r * (.5 + .5 * u) * (.6 + .4 * fade); T.scale.setScalar(k); g.traverse(m => { if (m.material && m.material.uniforms && m.material.uniforms.uT) m.material.uniforms.uT.value += dt; });
      if (d > .022) { d = 0; const y = groundAt(p.x, p.z, p.y), s = V3(Math.cos(pr.yaw), 0, -Math.sin(pr.yaw)), a = rnd(-1, 1), q = V3(p.x + s.x * a * k * .7, y + .06, p.z + s.z * a * k * .7), b = pr.vel; TF.PT.put(1, q, pick(cols.slice(0, 3)), V3(b.x * .25 + rnd(-1.5, 1.5), rnd(1.5, 4), b.z * .25 + rnd(-1.5, 1.5)), .3, .1, 10); TF.dot(V3(q.x, y + .08, q.z), 0xe8d2ad, V3(rnd(-.8, .8), rnd(.4, 1.1), rnd(-.8, .8)), .4, .17, 0);
        const h = p.clone().addScaledVector(b, -.05).add(V3(s.x * rnd(-1, 1), rnd(-.6, .8), s.z * rnd(-1, 1))); if (el === 'fire') TF.dot(h, pick([0xff6a14, 0xffd23e, 0x8a1206]), V3(rnd(-.4, .4), rnd(1, 2.4), rnd(-.4, .4)), .4, .15, -1); else if (el === 'ice') TF.PT.put(1, h, pick([0xffffff, 0xc6f6ff, 0x38cdf2]), V3(rnd(-1, 1), rnd(-.5, 1), rnd(-1, 1)), .45, .11, 4, false, rnd(-9, 9)); else TF.PT.put(1, h, pick(cols.slice(0, 3)), b.clone().multiplyScalar(-.12), .22, .1, 0); }
    }, end(pr, hit) {
      const p = pr.g.position; TF.drop(g); if (f.hidden) return; TF.shards(p, hit ? 20 : 9, cols.slice(0, 4), { v: hit ? 8 : 4, up: 2, s: el === 'ice' ? .2 : .16, r: .5, dir: pr.vel.clone().setLength(1), k: .5 });
      if (hit) { for (const a of [WAVE.roll, -.9 - WAVE.roll]) moonAt(p, pr.yaw, a, 1.25, el, .24); TF.burst(p, .85, el, 6); if (el === 'ice') sfx('he_ice', { pos: p }, .8); }
    } };
  }
  // 当たる瞬間の見た目（slashFx の代わり。ほかの端末でも同じ物を呼ぶ）
  function skillFx(f, S) {
    if (f.hidden) return; const el = f.el, y = f.yaw, p = f.pos, fw = fwd(y, 1), c = V3(p.x + fw.x * 1.35, p.y + .95, p.z + fw.z * 1.35);
    if (S.kind === 'fang') {   // はさみ牙：X の光がその場ではじける
      for (const a of [-1, 1]) { moonAt(c, y, a * .74, 1.75, el, .3); moonAt(c.clone().addScaledVector(fw, .25), y, a * .74, 1.15, el, .22); } TF.burst(c, .9, el, 14, { dir: fw, k: .5 }); TF.shock(V3(c.x, p.y, c.z), 1.7, el, { h: .35, life: .34 }); TF.dust(V3(c.x, p.y, c.z), 6, .5, 3); sfx('fangX', f); elSnd(f); if (K.player === f) shake(.12);
    } else if (S.kind === 'whirl') {   // 回転斬り：剣についてまわる大きな刃の輪
      const g = new THREE.Group(), r = S.r * .98, m = mesh(geo('ring2', () => TF.join([0, 1].map(i => { const q = TF.crescent(.34, .05, 2.6); q.translate(0, 0, .62); q.rotateY(i * PI); return q; }))), mat(1, el, { S: [16, -.15] }), 4), b = mesh(geo('ringW', () => TF.ringG(.62)), mat(4, el, { S: [30, .5], A: .35, O: .5 }), 3); g.add(m, b); m.rotation.z = .1;
      act(g, .74, (o, k) => { g.position.set(f.pos.x, f.pos.y + .62, f.pos.z); g.rotation.y = f.yaw + o.t * 19; const u = pop(sat(o.t / .16)), d = sat((k - .75) / .25); m.scale.set(r * u, r * u, r * u); b.scale.set(r * .98 * u, 1, r * .98 * u); m.material.uniforms.uO.value = 1 - d; m.material.uniforms.uS.value.y = -.15 + d * .9; b.material.uniforms.uO.value = .5 * (1 - d); if (Math.random() < .6) { const a = rnd(0, 6.28); TF.dot(V3(f.pos.x + Math.sin(a) * r * .7, f.pos.y + .1, f.pos.z + Math.cos(a) * r * .7), 0xe8d2ad, V3(Math.cos(a) * 5, 1, -Math.sin(a) * 5), .4, .2, 0); TF.PT.put(1, V3(f.pos.x + Math.sin(a) * r, f.pos.y + rnd(.4, 1.1), f.pos.z + Math.cos(a) * r), pick(hex(el).slice(0, 4)), V3(Math.cos(a) * 8, 1, -Math.sin(a) * 8), .25, .13, 0); } });
      TF.shock(p, r * 1.1, el, { h: .5 }); sfx('swGreatH', f); elSnd(f);
    } else if (S.kind === 'tackle') {   // 体当たり：頭の前の丸い衝撃と土けむり
      const g = new THREE.Group(), m = mesh(geo('moon', () => TF.crescent(.5, .06, 2.5)), mat(1, el, { S: [10, -.1], A: .15, B: .15 }), 4), n = mesh(geo('moon', () => 0), mat(1, el, { S: [10, -.1], A: .15, B: .15 }), 4); n.rotation.z = PI / 2; g.add(m, n); act(g, .26, (o, k) => { const q = fwd(f.yaw, .75); g.position.set(f.pos.x + q.x, f.pos.y + .85, f.pos.z + q.z); g.rotation.y = f.yaw; g.scale.setScalar(.85 + .5 * k); for (const a of [m, n]) { a.material.uniforms.uO.value = 1 - k * k; a.material.uniforms.uS.value.y = -.1 + k * .8; } }); TF.dust(p, 8, .5, 3); sfx('punch', f);
    }
  }
  // 散弾：銃口の大きな光と、前へひらく3枚の刃
  function spreadFx(f, tip) { if (f.hidden) return; const el = f.el, y = f.yaw; TF.burst(tip, .75, el, 10, { dir: fwd(y, 1), k: 1.2 }); const c = tip.clone().addScaledVector(fwd(y, 1), .5); moonAt(c, y, 0, 1, el, .2); moonAt(c, y, .5, .8, el, .16); moonAt(c, y, -.5, .8, el, .16); TF.shock(f.pos, 1.3, el, { h: .3, life: .3 }); }
  // ロケットパンチ：こぶしのうしろの噴射（行きは長く、もどりは短く）
  function jetFx(pr) {
    const f = pr.owner; if (f.hidden) return; const el = f.el === 'none' ? 'fire' : f.el, g = new THREE.Group(), m = mesh(geo('jet', () => TF.tube(.95, .1)), mat(2, el, { S: [4, 3], A: 12, B: .5 }), 4), n = mesh(geo('jet', () => 0), mat(2, [pal(el)[0], pal(el)[0], pal(el)[1], pal(el)[1]], { S: [3, 3], A: 16, B: .4 }), 5); g.add(m, n); m.rotation.x = n.rotation.x = -PI / 2;
    g.rotation.y = f.yaw; TF.burst(pr.g.position, .5, el, 6, { dir: fwd(f.yaw, -1), v: 4 });
    act(g, 3.2, o => { const q = pr.g.position, u = pop(sat(o.t / .1)), L = pr.back ? .5 : 1.7, w = pr.back ? .13 : .27; if (!pr.g.parent) { o.dead = true; return; } g.position.copy(q); m.scale.set(w, L * u, w); n.scale.set(w * .55, L * .75 * u, w * .55); if (pr.back) g.rotation.y = f.yaw + PI; });
  }
  // しびれ罠：地面からとびだす稲妻の柱
  function trapFx(p, r) {
    const c = V3(p.x, p.y + .12, p.z), zap = (k, w, life) => { const a = rnd(0, PI * 2), q = V3(p.x + Math.sin(a) * r * rnd(.55, 1.05) * k, p.y + rnd(.9, 2.3) * k, p.z + Math.cos(a) * r * rnd(.55, 1.05) * k); TF.zap(c, q, 'thunder', w, life); };
    TF.pillar(p, r * .42, 3.4, 'thunder', .5); TF.shock(p, r * 1.5, 'thunder', { h: 1, life: .5 }); TF.crackRound(p, r * 1.05, 'thunder', 1.3); TF.burst(V3(p.x, p.y + .7, p.z), 1.3, 'thunder', 16, { up: 4, v: 7 }); TF.shards(c, 14, [0xffe14a, 0x6a3ad0, 0xfff3a0], { v: 6, s: .12, up: 4 });
    for (let i = 0; i < 5; i++) zap(1, 1.25, .3); let n = 0; act(new THREE.Group(), .55, o => { while (n < 9 && o.t > .05 + n * .05) { n++; zap(1.1, 1.05, .22); } });   // はじけたあとも、しばらく電気が走る
  }

  // ===== 体の動き =====
  // 1本ぶんのキー：fr は [時刻, 値]（書いていない値はそのまま）。終わりは base（構え）へもどす
  const KEYC = {}, BD = { spin: 0, lean: 0, dsq: 0, hop: 0, push: 0, cx: 0, hx: 0, cz: 0, hz: 0, fz0: 0, fz1: 0, fx: 0 };
  function keysOf(f) {
    const S = f.SP, q = KIND[S.kind], set = q[f.wt] ? f.wt : f.p.two ? (f.wt === 'snipe' ? 'snipe' : 'two') : f.p.dual ? 'dual' : f.p.glove ? 'glove' : f.wt === 'gun' ? 'gun' : 'keys', key = S.kind + set; if (KEYC[key]) return KEYC[key];
    const fn = q[set] || (f.p.two ? q.two : q.keys) || q.keys, R = fn ? fn(S.ch, S) : { base: {}, fr: [] }, O = {}, end = Object.assign({}, BD, { ext: 1, bext: 1, wr: 0, bwr: 0, lx: 0, ly: 0, lz: 0, ax: -.5, ay: 0, az: 0, roll: 0, gb: 0 }, R.base);
    for (const [t, o] of R.fr) for (const c in o) (O[c] || (O[c] = [[0, null]])).push([t, o[c]]); for (const c in O) { const l = O[c][O[c].length - 1]; O[c].push([Math.min(S.dur - .22, Math.max(l[0], S.dur - .3)), l[1]], [S.dur, end[c]]); O[c] = O[c].filter((a, i, L) => !i || a[0] > L[i - 1][0] + 1e-6); } return (KEYC[key] = O);
  }
  // ふるえ：かまえの段が上がるほど大きく
  const shiver = f => { const S = f.SP; return f.st < S.ch ? Math.sin(f.st * 62) * .012 * (1 + Math.floor(f.st / S.ch * 3)) : 0; };
  const growOf = f => { const q = f.state === 'special' && KIND[f.SP.kind]; return q && q.grow ? q.grow(f.st, f.SP.ch, f.SP) : 1; };

  // ハンマーの頭の大きさ（必殺技の間）
  const headOf = f => { const q = KIND[f.SP.kind]; return q.head ? q.head(f.st, f.SP.ch, f.SP) : 1; };
  return { headOf, KIND, techs, start, own, remote, onNet, stop, look, hurt, charging, firing, camK, camP, tick, clear, keysOf, shiver, growOf, moonAt, rockAt, auraOff, wave, skillFx, spreadFx, trapFx, jetFx, escape, bigSword, grow, blade, ball, hit, inLine, inDisc, local, HOLD, CAP, SOFT, AIM, endOf, get live() { return techs.length; } };
};
