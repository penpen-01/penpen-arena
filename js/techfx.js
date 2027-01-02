// ペンペン ジオラマバトルアリーナ：技の見た目の道具（2026-12-31。docs/battle.md「2. 必殺技と、技の見た目」）
// 光の刃・帯・地割れ・光の柱・はじける輪・かけら・床の印を ここ1か所で作り、スキルと必殺技で使い回す。
// ・形は SHARED に置く（出すたびに作らない）。材質は使い終わったら捨てずに取っておく（free。捨てると、次に出す時にシェーダーを作り直して一瞬止まる）
// ・火花・土けむり・かけらは、まとめて2回で描く（PT。1粒ごとに描いていた時は、それだけで最大240回）
// ・当たりとダメージは game.js が決める。ここは見た目だけ（ほかの端末から届いた技も同じ見た目になる）
window.TechFx = function (K) {
  const { THREE, SHARED, scene, camera, V3, rnd, pick, clamp, ease, groundAt, outlineNormals, outlineM, IMP, TULIP } = K;
  const PI = Math.PI, keep = g => { SHARED.add(g); return g; }, mix = (a, b, k) => a + (b - a) * k, sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const pop = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);   // ポンと行きすぎて もどる

  // ===== 色 =====
  // [しん（白に近い）, 明るい, 本体, ふち（濃い）, かざり]。床と背景が明るいクリーム色なので、ふちを濃くして形が分かるようにする
  const PAL = {
    none: [0xffffff, 0xa6e6ff, 0x2f8dff, 0x0d2c86, 0xffc62e], fire: [0xfff7cf, 0xffd23e, 0xff6a14, 0x8a1206, 0xffd23e], ice: [0xffffff, 0xc6f6ff, 0x38cdf2, 0x0b4f86, 0xe8fcff],
    thunder: [0xfffff0, 0xfff27a, 0xffc400, 0x5b2a9a, 0xb06bff], wind: [0xf6fff4, 0xaaffc6, 0x1fc97a, 0x0a4f46, 0xffffff], light: [0xffffff, 0xfff0a8, 0xffae1c, 0x8f4a00, 0xffffff],
    dark: [0xf3e6ff, 0xc99cff, 0x8646ee, 0x260c56, 0xff6ad0], gold: [0xfffbe2, 0xffe583, 0xffb71e, 0x874600, 0xffffff], foe: [0xfff3d8, 0xffb08a, 0xff3b22, 0x7a0808, 0xffd23e],
  };
  const PC = {}; const pal = el => { const k = PAL[el] ? el : 'none'; return PC[k] || (PC[k] = PAL[k].map(h => new THREE.Color(h))); }, hex = el => PAL[el] || PAL.none;

  // ===== 光の材質 =====
  // MODE：1 刃（uv.y が 内 0 → 刃先 1）・2 流れ（筒。uv.y が高さ）・3 かたまり（見る向きで ふちが濃い）・4 輪（uv.x が内→外）・5 床の印（uv はメートル）・6 地割れ（uv.x が道のり・uv.y が -1〜1）・7 べた（uv.y で しん→本体）
  const VS = `
uniform float uT, uW; attribute float aw; varying vec2 vU; varying vec3 vN; varying vec3 vP; varying vec3 vL;
void main() {
  vU = uv; vec3 p = position;
  #ifdef FLAME
  float n = sin(uv.x * 23. + uT * 21.) * .55 + sin(uv.x * 41. - uT * 33.) * .45;
  p.z -= aw * (.5 + .5 * n) * uW; p.y += aw * .22 * uW * sin(uv.x * 31. + uT * 27.);
  #endif
  vL = p; vec4 mv = modelViewMatrix * vec4(p, 1.); vP = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv;
}`;
  const FS = `
uniform vec3 c0, c1, c2, c3; uniform float uT, uO, uA, uB; uniform vec2 uS;
varying vec2 vU; varying vec3 vN; varying vec3 vP; varying vec3 vL;
float h2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  vec3 c = c2; float a = uO;
  #if MODE == 1
    float s = ns(vec2(vU.x * 11. - uT * uS.x, vU.y * 4. + 7.)), q = vU.y + (s - .5) * .24;
    c = mix(c3, c2, smoothstep(.1, .24, q)); c = mix(c, c1, smoothstep(.42, .5, q)); c = mix(c, c0, smoothstep(.6, .68, q)); c = mix(c, c1, smoothstep(.93, .95, vU.y)); c = mix(c, c2, smoothstep(.965, .975, vU.y));
    a *= smoothstep(uS.y, uS.y + .22, q) * smoothstep(0., uA + .001, vU.x + (s - .5) * uA) * smoothstep(0., uB + .001, 1. - vU.x + (s - .5) * uB);
  #elif MODE == 2
    float f = abs(dot(normalize(vN), normalize(vP))), m = abs(vU.x - .5) * 2.;
    float s = ns(vec2(m * uS.x, vU.y * uS.y - uT * uA)), s2 = ns(vec2(m * uS.x * 2.3 + 9., vU.y * uS.y * .6 - uT * uA * 1.7)), q = f + (s - .5) * .55;
    c = mix(c3, c2, smoothstep(.1, .22, q)); c = mix(c, c1, smoothstep(.4, .5, q)); c = mix(c, c0, smoothstep(.66, .76, q));
    a *= smoothstep(0., .25, 1. - vU.y + (s2 - .5) * uB * 1.4 - (1. - 1. / (1. + uB)) * .4) * mix(1., smoothstep(.22, .5, s2 + f * .5), step(.01, uB));
  #elif MODE == 3
    float f = max(dot(normalize(vN), normalize(vP)), 0.), s = ns(vL.xy * uS.x + vec2(vL.z * uS.x, -uT * uA)), q = f + (s - .5) * .26;
    c = mix(c3, c2, smoothstep(.16, .26, q)); c = mix(c, c1, smoothstep(.5, .6, q)); c = mix(c, c0, smoothstep(.8, .88, q)); a *= mix(1., .55 + .45 * smoothstep(.75, .3, f), uB);
  #elif MODE == 4
    float s = ns(vec2(abs(vU.y - .5) * uS.x, uT * 4.)), q = vU.x + (s - .5) * uS.y;
    c = mix(c2, c1, smoothstep(.4, .52, q)); c = mix(c, c0, smoothstep(.6, .7, q)); c = mix(c, c2, smoothstep(.86, .9, vU.x)); c = mix(c, c3, smoothstep(.94, .96, vU.x));
    a *= smoothstep(uA, uA + .3, q);
  #elif MODE == 5
    vec2 p = vU; float d, st = 0., L = length(p);
    #if SHAPE == 0
      d = min(uS.x - abs(p.x), min(p.y, uS.y - p.y)); st = step(.62, fract((p.y + abs(p.x) * -.9) / 1.5 - uT * 1.8)) * .4 + step(p.y / uS.y, uA) * .3;
    #elif SHAPE == 1
      d = uS.x - L; float g = atan(p.x, p.y) / 6.2832, rr = uS.x * (1. - uA); st = smoothstep(.17, .11, abs(L - rr)) * .75 + step(L, rr) * .1 + step(.5, fract(g * 12. + uT * .5)) * step(d, .42) * step(.24, d) * .6;
      st += step(abs(p.x), .06) * step(uS.x * .55, abs(p.y)) * .5 + step(abs(p.y), .06) * step(uS.x * .55, abs(p.x)) * .5;
    #elif SHAPE == 3
      d = min(uS.x - L, L - uS.y); float g = atan(p.x, p.y) / 6.2832; st = step(.62, fract(g * 18. - uT * 1.1 + L * .12)) * .45 + step(fract(g + .5), uA) * .25;
    #else
      float g = abs(atan(p.x, p.y)); d = min(uS.x - L, L * sin(uS.y - g)); if (g > uS.y) discard; st = step(.62, fract(L / 1.5 - uT * 1.8)) * .4 + step(L / uS.x, uA) * .3;
    #endif
    if (d < 0.) discard;
    float bd = 1. - smoothstep(.13, .17, d); c = mix(c2, c1, step(.55, st)); c = mix(c, c2, bd); c = mix(c, c3, 1. - smoothstep(.04, .06, d));
    a *= max(clamp(.2 + st, 0., .8), bd * .95);
  #elif MODE == 6
    if (vU.x > uA) discard; float e = 1. - abs(vU.y), s = ns(vec2(vU.x * 60., uT * 3.)), q = e + (s - .5) * .3 + smoothstep(.06, 0., uA - vU.x) * .4;
    c = mix(c3, c2, smoothstep(.24, .3, e)); c = mix(c, c1, smoothstep(.5, .58, q)); c = mix(c, c0, smoothstep(.74, .82, q)); c = mix(c, c3, uB);
  #else
    c = mix(c0, c2, smoothstep(.35, .6, vU.y)); c = mix(c, c3, smoothstep(.9, .96, vU.y));
  #endif
  if (a < .012) discard;
  gl_FragColor = vec4(c, a);
}`;
  const FREE = {}, V2 = () => new THREE.Vector2();
  // 材質を1つ借りる。o：{ O 濃さ, A, B, S 数字（MODE ごとの意味）, flame ゆらぐ, solid うしろが見えない, shape 床の印の形, W ゆれの大きさ }
  function mat(mode, el, o = {}) {
    const key = `${mode}${o.flame ? 'f' : ''}${o.solid ? 's' : ''}${o.shape || 0}${o.top ? 't' : ''}`, L = FREE[key] || (FREE[key] = []);
    let m = L.pop();
    if (!m) {
      const defines = { MODE: mode, SHAPE: o.shape || 0 }; if (o.flame) defines.FLAME = '';
      m = new THREE.ShaderMaterial({ uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, uT: { value: 0 }, uO: { value: 1 }, uA: { value: 0 }, uB: { value: 0 }, uW: { value: 0 }, uS: { value: V2() } },
        defines, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: !!o.solid, depthTest: !o.top, side: o.solid || mode === 3 ? THREE.FrontSide : THREE.DoubleSide });
      m.userData.key = key; if (mode === 5 || mode === 6) { m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -6; } keep(m);
    }
    const U = m.uniforms, p = Array.isArray(el) ? el : pal(el); for (let i = 0; i < 4; i++) U['c' + i].value.copy(p[i]);
    U.uT.value = rnd(0, 9); U.uO.value = o.O === undefined ? 1 : o.O; U.uA.value = o.A || 0; U.uB.value = o.B || 0; U.uW.value = o.W || 0; U.uS.value.set(o.S ? o.S[0] : 4, o.S ? o.S[1] : 0);
    return m;
  }
  const free = m => { if (m && m.userData.key) FREE[m.userData.key].push(m); };
  const drop = g => { if (g.parent) g.parent.remove(g); g.traverse(m => { if (m.isMesh && m.material && !m.userData.ink) free(m.material); }); };
  // ふちどり（濃い色の輪郭線）。太さは game.js の輪郭線と同じ数字を使う
  const INK = {};
  function ink(m, el) { const k = PAL[el] ? el : 'none', M = INK[k] || (INK[k] = keep(new THREE.ShaderMaterial({ uniforms: Object.assign({}, outlineM.uniforms, { uColor: { value: pal(k)[3] } }), vertexShader: outlineM.vertexShader, fragmentShader: outlineM.fragmentShader, side: THREE.BackSide, fog: true }))); const o = new THREE.Mesh(outlineNormals(m.geometry), M); o.userData.ink = o.userData.ol = true; m.add(o); return m; }
  const mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); if (order) o.renderOrder = order; return o; };

  // ===== 動いている物の一覧 =====
  const live = [];
  function clear() { while (live.length) { const o = live.pop(); if (o.end) o.end(); if (o.m) drop(o.m); } PT.clear(); for (const r of ribs) { r.n = 0; r.m.visible = false; } }
  // m を life 秒だけ出す。up(o, k, dt)：k は 0→1
  function act(m, life, up, end) { if (m && !m.parent) scene.add(m); const o = { m, t: 0, life, up, end }; live.push(o); if (up) up(o, 0, 0); return o; }
  function tick(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const o = live[i]; o.t += dt; if (o.t >= o.life || o.dead) { live.splice(i, 1); if (o.end) o.end(); if (o.m) drop(o.m); continue; }
      if (o.m) o.m.traverse(m => { if (m.material && m.material.uniforms && m.material.uniforms.uT) m.material.uniforms.uT.value += dt; }); if (o.up) o.up(o, o.t / o.life, dt);
    }
    PT.tick(dt); ribTick(dt);
  }

  // ===== 粒（まとめて描く）。0 まるい粒・1 かけら（進む向きへ長くなる） =====
  const PT = (() => {
    const MAX = 520, mk = (geo, shard) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); if (geo.attributes.normal) g.setAttribute('normal', geo.attributes.normal);
      const at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }, aP = at('aP'), aC = at('aC'), aD = at('aD'); g.instanceCount = 0;
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: `attribute vec4 aP, aC, aD; varying vec4 vC; varying float vL;
void main() { vC = aC; vec3 p = position;
  #ifdef SHARD
  vec3 z = normalize(aD.xyz), x = normalize(cross(abs(z.y) > .95 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), z)), y = cross(z, x); float s = sin(aD.w), k = cos(aD.w); vec3 q = vec3(p.x * k - p.y * s, p.x * s + p.y * k, p.z), n = vec3(normal.x * k - normal.y * s, normal.x * s + normal.y * k, normal.z);
  p = x * q.x + y * q.y + z * q.z; vL = .5 + .5 * dot(normalize(x * n.x + y * n.y + z * n.z), normalize(vec3(.3, .8, .4)));
  #else
  vL = 1.;
  #endif
  gl_Position = projectionMatrix * viewMatrix * vec4(aP.xyz + p * aP.w, 1.); }`,
        fragmentShader: `varying vec4 vC; varying float vL; void main() { gl_FragColor = vec4(vC.rgb * mix(.55, 1.08, smoothstep(.35, .6, vL)), vC.a); }`, defines: shard ? { SHARD: '' } : {} });
      const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; o.matrixAutoUpdate = false; scene.add(o); keep(g); keep(m); return { o, g, aP, aC, aD, L: [] };
    };
    const ball = new THREE.SphereGeometry(1, 6, 5), sh = new THREE.OctahedronGeometry(1, 0); sh.scale(.34, .2, 1); sh.computeVertexNormals();
    const B = [mk(ball), mk(sh, true)];
    // pos・vel はそのまま持つ（呼ぶ側で使い回さない）。grow：広がりながら消える
    function put(k, pos, color, vel, life, size, grav, grow, spin) {
      const L = B[k].L; if (L.length >= MAX) L.shift();
      L.push({ x: pos.x, y: pos.y, z: pos.z, vx: vel.x, vy: vel.y, vz: vel.z, r: (color >> 16 & 255) / 255, g: (color >> 8 & 255) / 255, b: (color & 255) / 255, life, max: life, size, grav: grav || 0, grow, a: spin ? rnd(0, 6) : 0, sp: spin || 0, dx: vel.x, dy: vel.y, dz: vel.z || .01 });
    }
    function tick(dt) {
      for (const b of B) {
        const L = b.L; let n = 0;
        for (let i = 0; i < L.length; i++) { const p = L[i]; p.life -= dt; if (p.life <= 0) continue; L[n++] = p; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= p.grav * dt; p.a += p.sp * dt; if (!p.sp) { p.dx = p.vx; p.dy = p.vy; p.dz = p.vz || .01; } }
        L.length = n; b.o.visible = n > 0; b.g.instanceCount = n; if (!n) continue;
        const P = b.aP.array, C = b.aC.array, D = b.aD.array;
        for (let i = 0, j = 0; i < n; i++, j += 4) {
          const p = L[i], k = p.life / p.max; P[j] = p.x; P[j + 1] = p.y; P[j + 2] = p.z; P[j + 3] = p.grow ? p.size * (1.15 - k) : p.size * (.4 + .6 * k);
          C[j] = p.r; C[j + 1] = p.g; C[j + 2] = p.b; C[j + 3] = p.grow ? k * .8 : Math.min(1, k * 1.6); D[j] = p.dx; D[j + 1] = p.dy; D[j + 2] = p.dz; D[j + 3] = p.a;
        }
        for (const a of [b.aP, b.aC, b.aD]) { a.updateRange.offset = 0; a.updateRange.count = n * 4; a.needsUpdate = true; }
      }
    }
    return { put, tick, clear() { for (const b of B) { b.L.length = 0; b.g.instanceCount = 0; b.o.visible = false; } }, get n() { return B[0].L.length + B[1].L.length; } };
  })();
  const dot = (pos, color, vel, life, size, grav, grow) => PT.put(0, pos, color, vel, life, size, grav, grow);
  // かけら：pos から n 個。v 速さ・up 上へ・s 大きさ・cols 色の一覧・dir その向きへ寄せる
  function shards(pos, n, cols, o = {}) {
    const v = o.v || 6, s = o.s || .16;
    for (let i = 0; i < n; i++) { const d = V3(rnd(-1, 1), rnd(-.5, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(.4, 1) * v); if (o.dir) d.addScaledVector(o.dir, v * (o.k || .7)); d.y += o.up || 0; PT.put(1, o.r ? V3(pos.x + rnd(-o.r, o.r), pos.y + rnd(-o.r, o.r) * .5, pos.z + rnd(-o.r, o.r)) : pos, pick(cols), d, rnd(.3, .65) * (o.life || 1), s * rnd(.6, 1.4), o.grav === undefined ? 12 : o.grav, false, rnd(-14, 14)); }
  }
  // 吸いこまれる光：まわりの玉（r）から p へ
  function gather(p, n, cols, r, t = .4) { for (let i = 0; i < n; i++) { const d = V3(rnd(-1, 1), rnd(-.7, 1), rnd(-1, 1)).setLength(r * rnd(.8, 1.2)); PT.put(1, p.clone().add(d), pick(cols), d.multiplyScalar(-1 / t), t * .95, .1, 0); } }
  const dust = (p, n, r, v = 2) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + rnd(0, .4); dot(V3(p.x + Math.sin(a) * r, p.y + .12, p.z + Math.cos(a) * r), i % 3 ? 0xe8d2ad : 0xcdb48e, V3(Math.sin(a) * v * rnd(.6, 1.2), rnd(.4, 1.6), Math.cos(a) * v * rnd(.6, 1.2)), rnd(.35, .65), rnd(.16, .32), 0); } };

  // ===== 形 =====
  const G = {}, geo = (k, f) => G[k] || (G[k] = keep(f()));
  // 点と面の並びから形を作る。v：[x, y, z, u, v, ゆれ]
  function build(v, ix, flat) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap(p => [p[0], p[1], p[2]]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(v.flatMap(p => [p[3], p[4]]), 2));
    if (v[0].length > 5) g.setAttribute('aw', new THREE.Float32BufferAttribute(v.map(p => p[5]), 1)); g.setIndex(ix); if (flat) g = g.toNonIndexed(); g.computeVertexNormals(); return g;
  }
  function join(L) {
    const o = new THREE.BufferGeometry(), N = L.map(g => g.index ? g.toNonIndexed() : g);
    for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) o.setAttribute(k, new THREE.Float32BufferAttribute(N.flatMap(g => g.attributes[k] ? Array.from(g.attributes[k].array) : new Array(g.attributes.position.count * n).fill(0)), n));
    return o;
  }
  // 三日月の刃（厚みがある。横にねかせた形で、進む向き +z にふくらむ。半径 1）。w まん中の幅・th 厚み・arc 開き・tooth 内がわのギザギザ（炎）
  function crescent(w, th, arc, tooth) {
    const N = 32, v = [], ix = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = (u - .5) * arc, s = Math.pow(Math.sin(PI * u), .62), t = tooth ? .55 + .6 * Math.abs(((u * tooth) % 1) - .5) * 2 : 1, ri = 1 - Math.max(.004, w * s * t), rm = 1 - w * s * .34, h = th * s;
      const P = (r, y, q, k) => v.push([Math.sin(a) * r, y, Math.cos(a) * r - .62, u, q, k || 0]);
      P(ri, 0, 0, tooth ? s * t : 0); P(rm, h, .66); P(1, 0, 1); P(rm, -h, .66);
      if (i) { const p = (i - 1) * 4, q = i * 4; for (let j = 0; j < 4; j++) { const e = (j + 1) % 4; ix.push(p + j, q + j, p + e, q + j, q + e, p + e); } }
    }
    return build(v, ix);
  }
  // 氷の三日月：大きさのちがう氷のとがりを、弧にそって並べる（面で割った形）
  const spike = (r, L, n = 5) => { const g = new THREE.CylinderGeometry(0, r, L, n, 1), b = new THREE.CylinderGeometry(r, 0, L * .5, n, 1); g.translate(0, L * .5, 0); b.translate(0, -L * .25, 0); const m = join([g, b]); m.computeVertexNormals(); return m; };
  const iceMoon = () => join([-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => { const a = i * .27, m = spike(.17 - Math.abs(i) * .012, (.62 - Math.abs(i) * .052) * (i % 2 ? .82 : 1.08)); m.scale(1, 1, .62); m.rotateX(PI / 2); m.rotateY(a * .8 + i * .03); m.translate(Math.sin(a) * .72, (i & 1) * .02, Math.cos(a) * .72 - .52); return m; }));
  // 光の帯（刃のうしろに残る）：三日月の弧を、うしろ（-z）へ長くのばした面
  const wake = () => { const N = 20, H = 5, v = [], ix = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= H; j++) { const u = i / N, a = (u - .5) * 2.5, q = j / H; v.push([Math.sin(a) * (1 - (1 - q) * .3), 0, Math.cos(a) * .9 - .62 - (1 - q) * (1.6 + .7 * Math.cos(a * 3)), u, q]); if (i && j) { const p = (i - 1) * (H + 1) + j, r = i * (H + 1) + j; ix.push(p - 1, r - 1, p, r - 1, r, p); } } return build(v, ix); };
  // 大きな光の剣（長さ1・+z が先。横の幅 x、厚み y。まん中に峰）。幅は後で変えられるよう 1 で作る
  const sword = () => { const N = 24, v = [], ix = []; for (let i = 0; i <= N; i++) { const z = i / N, w = z < .84 ? .5 * (1 - .22 * Math.sin(z / .84 * PI)) : .5 * Math.pow((1 - z) / .16, .8), h = .2 * Math.min(1, (1 - z) / .2); for (const [x, y, q] of [[-w, 0, 1], [0, h, .5], [w, 0, 1], [0, -h, .5]]) v.push([x, y, z, z, q]); if (i) { const p = (i - 1) * 4, q = i * 4; for (let j = 0; j < 4; j++) { const e = (j + 1) % 4; ix.push(p + j, p + e, q + j, q + j, p + e, q + e); } } } return build(v, ix); };
  // 王冠（5つのとがり。半径1・高さ1）
  const crown = () => { const N = 40, v = [], ix = []; for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, k = Math.abs(((i / 8) % 1) - .5) * 2, h = .34 + .66 * Math.pow(k, 1.4), o = 1 + .16 * k; for (const [r, y, q] of [[.98, 0, .9], [1.06, 0, .9], [1.07, .22, .55], [1.02 * o, h, .1], [.95 * o, h, .1], [.96, .22, .5]]) v.push([Math.sin(a) * r, y, Math.cos(a) * r, i / N, q]); if (i) { const p = (i - 1) * 6, q = i * 6; for (let j = 0; j < 6; j++) { const e = (j + 1) % 6; ix.push(p + j, q + j, p + e, q + j, q + e, p + e); } } } return build(v, ix, true); };
  const tube = (r0, r1, n = 28, h = 1) => { const g = new THREE.CylinderGeometry(r1, r0, 1, n, h, true); g.translate(0, .5, 0); return g; };
  const funnel = () => { const N = 28, H = 10, v = [], ix = []; for (let j = 0; j <= H; j++) for (let i = 0; i <= N; i++) { const y = j / H, a = i / N * PI * 2 + y * 2.2, r = .34 + .66 * Math.pow(y, 1.25); v.push([Math.sin(a) * r, y, Math.cos(a) * r, i / N, y]); if (i && j) { const p = (j - 1) * (N + 1) + i, q = j * (N + 1) + i; ix.push(p - 1, p, q - 1, p, q, q - 1); } } return build(v, ix); };
  const ringG = (r0, n = 48) => { const v = [], ix = []; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2; for (let j = 0; j < 3; j++) { const r = mix(r0, 1, j / 2); v.push([Math.sin(a) * r, 0, Math.cos(a) * r, j / 2, i / n]); } if (i) { const p = (i - 1) * 3, q = i * 3; for (let j = 0; j < 2; j++) ix.push(p + j, p + j + 1, q + j, q + j, p + j + 1, q + j + 1); } } return build(v, ix); };
  // 地面をはう波（輪の立ち上がった壁。半径1・高さ1）
  const wall = () => { const n = 40, v = [], ix = []; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2; for (const [r, y, q] of [[.8, 0, 0], [.97, .5, .45], [1.06, 1, .95]]) v.push([Math.sin(a) * r, y, Math.cos(a) * r, i / n, q]); if (i) { const p = (i - 1) * 3, q = i * 3; for (let j = 0; j < 2; j++) ix.push(p + j, q + j, p + j + 1, q + j, q + j + 1, p + j + 1); } } return build(v, ix); };
  // 種から決まる乱数（形をいつも同じにする）
  const seed = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  // 突き出る岩（高さ1・底の半径 約.42）。面で割った形で、少しかたむく
  function rock(s) {
    const R = seed(s), g = new THREE.CylinderGeometry(.13 + R() * .1, .42, 1, 6, 3), p = g.attributes.position, J = {}, ln = (s % 2 ? 1 : -1) * .1;
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(), j = J[k] || (J[k] = [R() - .5, R() - .5, R() - .5]), y = p.getY(i) + .5; p.setXYZ(i, p.getX(i) * (1 + j[0] * .5) + ln * y, y + (y > .1 ? j[1] * .16 : 0), p.getZ(i) * (1 + j[2] * .5)); }
    const o = g.toNonIndexed(); o.computeVertexNormals(); return o;
  }
  const crystal = s => { const R = seed(s), L = []; for (let i = 0; i < 4; i++) { const h = i ? .5 + R() * .3 : 1, r = i ? .13 : .2, g = new THREE.CylinderGeometry(r * .92, r, h * .74, 6, 1), t = new THREE.CylinderGeometry(0, r * .92, h * .26, 6, 1); g.translate(0, h * .37, 0); t.translate(0, h * .87, 0); const m = join([g, t]); m.computeVertexNormals(); if (i) { m.rotateZ((R() - .5) * 1.1 + .3); m.rotateY(i * 2.1 + R()); } L.push(m); } return join(L); };
  // 地割れ（長さ L・ギザギザの帯と枝）。uv.x：道のり・uv.y：-1〜1
  function crack(L, w, s) {
    const R = seed(s), v = [], ix = []; const strip = (P, w0, u0, u1) => { const b = v.length; P.forEach((p, i) => { const k = i / (P.length - 1), q = P[Math.min(i + 1, P.length - 1)], o = P[Math.max(i - 1, 0)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1, e = w0 * (1 - k * .75) * (.75 + R() * .5) * (i === P.length - 1 ? .05 : 1); for (const s2 of [-1, 0, 1]) v.push([p[0] - dz / l * e * s2, 0, p[1] + dx / l * e * s2, mix(u0, u1, k), s2]); if (i) for (let j = 0; j < 2; j++) { const a = b + (i - 1) * 3 + j, c = b + i * 3 + j; ix.push(a, c, a + 1, c, c + 1, a + 1); } }); };
    const P = [], n = Math.round(L * 1.7); for (let i = 0; i <= n; i++) P.push([(i && i < n ? (i % 2 ? 1 : -1) * (.12 + R() * .3) : 0) * Math.min(1, w * 2.6), i / n * L]); strip(P, w, 0, 1);
    for (let i = 2; i < n - 1; i += 2) { const d = i % 4 ? 1 : -1, l = .5 + R() * .9, o = P[i]; strip([[o[0], o[1]], [o[0] + d * l * .5, o[1] + .25 * l], [o[0] + d * l * .75, o[1] + .75 * l], [o[0] + d * l * 1.15, o[1] + .85 * l]], w * .5, i / n, Math.min(1, i / n + .12)); } return build(v, ix);
  }
  // まるく広がる地割れ（半径1）
  const crackR = s => { const R = seed(s), v = [], ix = []; for (let k = 0; k < 9; k++) { const a0 = k / 9 * PI * 2 + (R() - .5) * .4, L = .7 + R() * .3, b = v.length; for (let i = 0; i <= 5; i++) { const u = i / 5, a = a0 + (i % 2 ? .1 : -.1) * (i ? 1 : 0), r = u * L, e = .055 * (1 - u) * (.8 + R() * .5) + .002, c = Math.cos(a), n = Math.sin(a); for (const s2 of [-1, 0, 1]) v.push([n * r + c * e * s2, 0, c * r - n * e * s2, u, s2]); if (i) for (let j = 0; j < 2; j++) { const p = b + (i - 1) * 3 + j, q = b + i * 3 + j; ix.push(p, q, p + 1, q, q + 1, p + 1); } } } return build(v, ix); };
  // 稲妻（長さ1の +y。ギザギザの帯を2枚交差）
  const bolt = s => { const R = seed(s), v = [], ix = [], n = 7, P = []; for (let i = 0; i <= n; i++) P.push([(i && i < n ? (i % 2 ? 1 : -1) * (.05 + R() * .1) : 0), i / n, (i && i < n ? (R() - .5) * .16 : 0)]); for (const c of [0, 1]) { const b = v.length; P.forEach((p, i) => { const w = .045 * (1 - i / n * .6) * (i === n ? .1 : 1); for (const s2 of [-1, 1]) v.push([p[0] + (c ? 0 : w * s2), p[1], p[2] + (c ? w * s2 : 0), i / n, s2 < 0 ? .2 : .75]); if (i) { const a = b + (i - 1) * 2, q = b + i * 2; ix.push(a, a + 1, q, q, a + 1, q + 1); } }); } return build(v, ix); };
  // 床の紋：二重の輪・5つのとがり・まん中にペンペンマーク（平らな形。uv.y：0 しん → 1 ふち）
  const emblem = () => {
    const L = [], S = (pts, holes, q) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); if (holes) s.holes = holes.map(h => new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))); const g = new THREE.ShapeGeometry(s); g.rotateX(PI / 2); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0, q); L.push(g); };
    const cir = (r, n = 40) => Array.from({ length: n }, (_, i) => [Math.sin(i / n * PI * 2) * r, Math.cos(i / n * PI * 2) * r]);
    S(cir(1), [cir(.93)], .75); S(cir(.9), [cir(.88)], .2); S(cir(.6), [cir(.56)], .75);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, at = (r, d) => [Math.sin(a + d) * r, Math.cos(a + d) * r]; S([at(.62, -.2), at(.86, 0), at(.62, .2)], null, .7); S([at(.66, .5), at(.78, .56), at(.66, .7)], null, .2); }
    const T = TULIP.map(([x, y]) => [x, y - .38]), M = T.concat(T.slice(1, -1).reverse().map(([x, y]) => [-x, y])).map(([x, y]) => [x * 2.6, y * 2.6]); S(M, null, .72);
    return join(L);
  };
  // ペンペンマークだけの面（床に置く。半径 1 の丸いっぱいの大きさ・+z が先。まん中ほど uv.y が大きい）
  const tulipF = () => { const T = TULIP.map(([x, y]) => [x, y]), M = T.concat(T.slice(1, -1).reverse().map(([x, y]) => [-x, y])), ys = M.map(p => p[1]), y0 = (Math.max(...ys) + Math.min(...ys)) / 2, k = 1 / Math.max(...M.map(p => Math.hypot(p[0], p[1] - y0))), g = new THREE.ShapeGeometry(new THREE.Shape(M.map(([x, y]) => new THREE.Vector2(x * k, (y - y0) * k)))); g.rotateX(PI / 2); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0, .5); return g; };
  // 炎のしずく（長さ1・+z が先。うしろが丸い）。武器を包む光に使う
  const drop1 = () => { const N = 14, H = 12, v = [], ix = []; for (let j = 0; j <= H; j++) for (let i = 0; i <= N; i++) { const z = j / H, a = i / N * PI * 2, r = Math.sqrt(Math.max(0, Math.sin(PI * Math.pow(z, .6)))) * (1 - z * .45); v.push([Math.sin(a) * r, Math.cos(a) * r, z, i / N, z]); if (i && j) { const p = (j - 1) * (N + 1) + i, q = j * (N + 1) + i; ix.push(p - 1, p, q - 1, p, q, q - 1); } } return build(v, ix); };

  // ===== 床の印（当たる場所） =====
  // shape：0 まっすぐ（w 半分の幅・len 長さ）・1 丸（w 半径）・2 扇（w 長さ・len 半分の角度）・3 輪（w 外・len 内の半径）。床の高さにそわせる。foe：相手の技なら赤
  function mark(shape, pos, yaw, w, len, el, life) {
    const v = [], ix = [], L0 = [], s = Math.sin(yaw), c = Math.cos(yaw), nx = shape === 0 ? 6 : shape === 1 ? 32 : shape === 3 ? 64 : 14, nz = shape === 0 ? Math.max(4, Math.round(len * 1.6)) : shape === 1 ? 5 : shape === 3 ? 6 : Math.round(w * 1.4);
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const p = i / nx, q = j / nz; let x, z; if (shape === 0) { x = (p * 2 - 1) * w; z = q * len; } else { const a = shape === 1 || shape === 3 ? p * PI * 2 : (p * 2 - 1) * len, r = shape === 3 ? len + (w - len) * q : q * w; x = Math.sin(a) * r; z = Math.cos(a) * r; }
      L0.push([x, z]); const X = pos.x + x * c + z * s, Z = pos.z - x * s + z * c; v.push([X, groundAt(X, Z, pos.y + 1.2) + .045, Z, x, z]);
      if (i && j) { const a = (i - 1) * (nz + 1) + j, b = i * (nz + 1) + j; ix.push(a - 1, b - 1, a, b - 1, b, a); }
    }
    const m = mesh(build(v, ix), mat(5, el, { shape, S: [w, len], O: 0 }), 1), U = m.material.uniforms; m.frustumCulled = false;
    // move：ねらいに合わせて印を動かす（必殺技は放つ直前まで ねらいを変えられる）。lit：止まったら はっきり光る
    const A = act(m, life, (o, k) => { U.uA.value = sat(o.full ? o.t / o.full : k / .82); U.uO.value = o.fade ? o.fade -= .08 : sat(o.t / .12) * (o.soft ? .74 : o.lit > 0 && Math.floor(o.t * 30) % 2 ? .55 : 1); if (o.fade !== undefined && o.fade <= 0) o.dead = true; }, () => m.geometry.dispose());
    A.move = (p, y) => { const P = m.geometry.attributes.position, a = P.array, sn = Math.sin(y), cs = Math.cos(y); for (let i = 0; i < L0.length; i++) { const [x, z] = L0[i], X = p.x + x * cs + z * sn, Z = p.z - x * sn + z * cs; a[i * 3] = X; a[i * 3 + 1] = groundAt(X, Z, p.y + 1.2) + .045; a[i * 3 + 2] = Z; } P.needsUpdate = true; }; return A;
  }

  // ===== よく使う部品 =====
  const P0 = V3(0, 0, 0);
  // 地面をはう輪。r 大きさ・h 壁の高さ・life
  function shock(p, r, el, o = {}) {
    const y = o.y === undefined ? groundAt(p.x, p.z, p.y + .6) : o.y, g = new THREE.Group(); g.position.set(p.x, y, p.z);
    const a = mesh(geo('wall', wall), mat(1, el, { S: [6, -.1], O: 1 }), 2), b = mesh(geo('ring', () => ringG(.45)), mat(4, el, { S: [22, .4], A: .1 }), 1); b.position.y = .06; g.add(b); if (o.h !== 0) g.add(a);
    return act(g, o.life || .42, (q, k) => { const e = 1 - Math.pow(1 - k, 2.4), s = Math.max(.01, r * (.18 + .82 * e)); a.scale.set(s, (o.h || .5) * Math.sin(PI * Math.min(1, .16 + k * .84)), s); b.scale.set(s * 1.02, 1, s * 1.02); a.material.uniforms.uO.value = 1 - k * k; a.material.uniforms.uS.value.y = -.1 + k * .7; b.material.uniforms.uO.value = .85 * (1 - k); b.material.uniforms.uA.value = .1 + .6 * k; });
  }
  // 光の柱（下から上へ）。r 太さ・h 高さ
  function pillar(p, r, h, el, life, o = {}) {
    const g = new THREE.Group(); g.position.copy(p); const a = mesh(geo('tube', () => tube(1, 1)), mat(2, el, { S: [5, 5], A: o.down ? -9 : 9, B: .5 }), 4), b = mesh(G.tube, mat(2, el, { S: [3, 3], A: o.down ? -14 : 14, B: .15 }), 5); g.add(a, b);
    return act(g, life, (q, k) => { const w = Math.sin(PI * Math.pow(k, .45)); a.scale.set(r * w, h, r * w); b.scale.set(r * .5 * w, h * .96, r * .5 * w); a.material.uniforms.uO.value = .92 * (1 - k * k); b.material.uniforms.uO.value = 1 - k * k * k; });
  }
  // まるい光がはじける（カメラの方を向く星と輪）＋かけら
  function burst(p, r, el, n = 14, o = {}) {
    const h = hex(el); K.fxBill(IMP.star, p, 0xffffff, .13, r * .9, false); K.fxBill(IMP.ring, p, h[2], .26, r * 1.25, true); if (r > 1) K.fxBill(IMP.ring, p, h[1], .36, r * 1.7, true, .7);
    const b = mesh(geo('ball', () => new THREE.SphereGeometry(1, 18, 12)), mat(3, el, { S: [2.4, 0], A: 6, B: 1 }), 5); b.position.copy(p); act(b, .2, (q, k) => { b.scale.setScalar(r * (.35 + .65 * Math.sqrt(k))); b.material.uniforms.uO.value = .95 * (1 - k); });
    shards(p, n, [h[0], h[1], h[2]], Object.assign({ v: 4 + r * 3, s: .1 + r * .06 }, o));
  }
  // 光線（a → b）。r 太さ
  function ray(a, b, r, el, life, o = {}) {
    const d = b.clone().sub(a), L = d.length(); if (L < .05) return; const g = new THREE.Group(); g.position.copy(a); g.quaternion.setFromUnitVectors(V3(0, 1, 0), d.divideScalar(L));
    const m = mesh(geo('tube', () => tube(1, 1)), mat(2, el, { S: [3, L * .6], A: o.sp || 22, B: 0 }), 4), c = mesh(G.tube, mat(2, [pal(el)[0], pal(el)[0], pal(el)[0], pal(el)[1]], { S: [2, 2], A: 9 }), 5); g.add(m, c);
    return act(g, life, (q, k) => { const w = r * (k < .12 ? .5 + k * 5 : Math.pow(1 - (k - .12) / .88, .7) * 1.1); m.scale.set(w, L, w); c.scale.set(w * .45, L, w * .45); m.material.uniforms.uO.value = .9; });
  }
  function zap(a, b, el, w = 1, life = .16) { const d = b.clone().sub(a), L = d.length(); if (L < .05) return; const m = mesh(geo('bolt' + pick([3, 11, 27]), () => bolt(+pick([3, 11, 27]))), mat(1, el, { S: [9, -.4] }), 5); m.position.copy(a); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.divideScalar(L)); m.rotateY(rnd(0, 6)); m.scale.set(L * w, L, L * w); return act(m, life, (q, k) => { m.material.uniforms.uO.value = Math.floor(q.t * 40) % 3 ? 1 - k : .4; }); }
  // 地割れ（p から yaw の向きへ L m）。run 秒で走り、hold 秒残って消える
  function crackLine(p, yaw, L, w, el, run, hold) {
    const m = mesh(geo('crack' + L + '|' + w, () => crack(L, w, 77)), mat(6, el), 1); m.position.set(p.x, groundAt(p.x, p.z, p.y + .6) + .05, p.z); m.rotation.y = yaw; const U = m.material.uniforms;
    return act(m, run + hold, o => { U.uA.value = sat(o.t / run) * 1.02 + .001; const k = (o.t - run) / hold; U.uB.value = sat(k * 1.1) * .7; U.uO.value = 1 - sat((k - .55) / .45); });
  }
  function crackRound(p, r, el, hold = .9) { const m = mesh(geo('crackR', () => crackR(91)), mat(6, el), 1); m.position.set(p.x, groundAt(p.x, p.z, p.y + .6) + .05, p.z); m.rotation.y = rnd(0, 6); m.scale.set(r, 1, r); const U = m.material.uniforms; return act(m, hold, (o, k) => { U.uA.value = sat(o.t / .1) + .001; U.uB.value = sat(k * 1.2) * .7; U.uO.value = 1 - sat((k - .5) / .5); }); }
  // 飛びちる岩（重さのある大きいかけら）
  const ROCKC = [0x9a7b5a, 0xb99770, 0x7b6148]; const debris = (p, n, v = 6) => shards(p, n, ROCKC, { v, up: v * .7, s: .2, grav: 20, life: 1.5, r: .5 });

  // ===== 帯：武器の刃の通った跡 =====
  // 毎コマ、刃の根元と先を足す（ribAdd）。足されなくなると life で消える。点の間は曲線でなめらかにする
  const ribs = [], RN = 12, RS = 4;
  function ribGet(key, el) {
    let r = ribs.find(q => q.key === key); if (r) { if (r.el !== el) { const p = pal(el); r.el = el; for (let i = 0; i < 4; i++) r.m.material.uniforms['c' + i].value.copy(p[i]); } return r; }
    r = ribs.find(q => !q.n && !q.busy) || null;
    if (!r) { const g = new THREE.BufferGeometry(), n = (RN - 1) * RS + 1; for (const [k, s] of [['position', 3], ['uv', 2], ['normal', 3]]) { const a = new THREE.BufferAttribute(new Float32Array(n * 3 * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } const ix = []; for (let i = 1; i < n; i++) for (let j = 0; j < 2; j++) { const p = (i - 1) * 3 + j, q = i * 3 + j; ix.push(p, q, p + 1, q, q + 1, p + 1); } g.setIndex(ix); r = { m: mesh(g, mat(1, el, { S: [5, -.02], A: .9, B: 0 }), 3), P: [], n: 0 }; r.m.frustumCulled = false; r.m.visible = false; scene.add(r.m); ribs.push(r); }
    r.key = key; r.el = null; r.P.length = 0; return ribGet(key, el);
  }
  // a 根元・b 先・life 跡が残る秒
  function ribAdd(key, el, a, b, life = .13) { const r = ribGet(key, el), l = r.P[r.P.length - 1]; if (l && l.t < .004) return; r.life = life; r.P.push({ a: a.clone(), b: b.clone(), t: 0 }); if (r.P.length > RN) r.P.shift(); r.n = r.P.length; }
  const cr = (p0, p1, p2, p3, t, k) => { const a = p0[k], b = p1[k], c = p2[k], d = p3[k]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
  function ribTick(dt) {
    for (const r of ribs) {
      const L = r.P; for (const p of L) p.t += dt; while (L.length && L[0].t > r.life) L.shift(); r.n = L.length; if (L.length < 2) { r.m.visible = false; if (!L.length) r.key = null; continue; }
      r.m.visible = true; r.m.material.uniforms.uT.value += dt; const g = r.m.geometry, A = g.attributes.position.array, U = g.attributes.uv.array; let i = 0; const n = (L.length - 1) * RS + 1;
      for (let s = 0; s < n; s++) {
        const e = Math.min(L.length - 2, s / RS | 0), t = s / RS - e, p1 = L[e], p2 = L[e + 1], p0 = L[Math.max(0, e - 1)], p3 = L[Math.min(L.length - 1, e + 2)], u = 1 - mix(p1.t, p2.t, t) / r.life;
        for (let j = 0; j < 3; j++) { const q = j / 2, w = mix(.18 + .5 * (1 - u), 1, q); for (const k of ['x', 'y', 'z']) { const a = cr(p0.a, p1.a, p2.a, p3.a, t, k), b = cr(p0.b, p1.b, p2.b, p3.b, t, k); A[i * 3 + (k === 'x' ? 0 : k === 'y' ? 1 : 2)] = a + (b - a) * w; } U[i * 2] = u; U[i * 2 + 1] = q; i++; }
      }
      g.setDrawRange(0, (n - 1) * 12); g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true;
    }
  }

  const API = { THREE, PAL, spike, pal, hex, mat, free, drop, ink, mesh, act, tick, clear, PT, dot, shards, gather, dust, G, geo, build, join, crescent, iceMoon, wake, sword, crown, tube, funnel, ringG, wall, rock, crystal, crack, crackR, bolt, emblem, tulipF, drop1, mark, shock, pillar, burst, ray, zap, crackLine, crackRound, debris, ribAdd, live, ribs, mix, sat, pop, seed, K };
  return API;
};
