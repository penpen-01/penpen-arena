// 1人用の敵の土台（PenGame.enemy）：出す・地形の上に立つ・ペンペンの攻撃が当たる（剣・弾・ロケット・スコープ・ビーム）・ひるむ・ダウン・防ぐ・ひるまない・
// つかまれる・倒れる・ロックオン・大きい敵・押し合い・壁・低い隙間・敵の攻撃（近接・まわり・弾）がガード・回避と一緒に効く・片づけ・たくさん出したときの重さ
// 時計を止めて __dbg.step で1コマずつ動かし、数字で確かめる。最後に札とロックの見た目を1枚（out/foe.png）
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g|わざと|回の外では/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  await p.addInitScript(() => localStorage.getItem('penpen-save') || localStorage.setItem('penpen-save', JSON.stringify({ eq: { head: 'none', body: 'none', weapon: 'burning_sword', sub: 'none' } })));   // 装備なし：赤マントの攻撃力などが混ざらないように
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300);
  ok(await ev(() => PenGame.v >= 2 && typeof PenGame.enemy.add === 'function'), '窓口が v2 から（enemy がある）');
  ok(await ev(() => PenGame.enemy.add({ x: 0, z: 0 }) === null && PenGame.enemy.list.length === 0), '1人用の回の外では敵を出せない');

  // ためしの部屋：床と、壁（z 12）、浮いた床（低い隙間。x 10）、のる箱（x -8）
  await ev(() => PenGame.solo.start({
    spawn: { x: 0, z: 0 }, map: 20,
    build(G) {
      const C = G.col, U = G.util, m = U.M(0xd8c49a);
      const box = o => { const s = new G.THREE.Mesh(U.BX(o.w, o.h - (o.y0 || 0), o.d), m); U.add(s, o.x, (o.h + (o.y0 || 0)) / 2, o.z, G.solo.root); return C.box(o); };
      box({ x: 0, z: 12, w: 8, d: 1, h: 3 }); box({ x: 10, z: 4, w: 3, d: 3, y0: 1, h: 1.3 }); box({ x: -8, z: 0, w: 3, d: 3, h: 1 });
    },
  }));
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await ev(() => {
    __dbg.freeze(true);
    const G = PenGame, P = G.player, V = G.util.V3;
    P.setWeapon('iron_sword', true);
    window.__log = [];
    window.__at = (x, z, yaw = 0, y = 0) => { P.pos.set(x, y, z); P.yaw = yaw; P.vy = 0; P.ground = true; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); Object.assign(P, { state: 'idle', st: 0, iT: 0, hp: 100, sta: 100, combo: 0, buf: 0, sBuf: 0, spBuf: 0, mkT: 0, hs: 0, blindT: 0 }); __dbg.setLock(null); };
    // 敵を出す（見た目は箱。mesh は solo.js が作るもの）
    window.__foe = o => { const g = new G.THREE.Mesh(G.util.BX((o.r || .5) * 2, o.h || 1.4, (o.r || .5) * 2), G.util.M(0x8a6a3a)); g.position.y = (o.h || 1.4) / 2; return G.enemy.add(Object.assign({ mesh: g }, o)); };
    window.__reset = () => { G.enemy.clear(); __log = []; };
  });
  const step = (n, inp) => ev(([n, inp]) => __dbg.step(n, inp), [n, inp || null]);

  // 1 出す：床に立つ・落ちる・箱の上・list・形は solo.root に入る
  let r = await ev(() => {
    const e = __foe({ name: 'てき', x: 3, z: 3, y: 0 }), hi = __foe({ x: -8, z: 0, y: 1 }), air = __foe({ x: 3, z: -3 });
    air.pos.y = 3; air.ground = false; __dbg.step(60);
    return { n: PenGame.enemy.list.length, y: e.pos.y, g: e.ground, hi: hi.pos.y, air: +air.pos.y.toFixed(3), ag: air.ground, root: e.g.parent === PenGame.solo.root, mesh: e.g.children.length, hp: e.hp, max: e.max };
  });
  ok(r.n === 3 && r.y === 0 && r.g && r.hi === 1 && r.air === 0 && r.ag && r.root && r.mesh === 1 && r.hp === 20 && r.max === 20, '出す：床に立つ・箱の上に出る・落ちて床に立つ・形は solo.root ' + JSON.stringify(r));

  // 2 剣が当たる：HP が減る・onHit に中身が来る・ひるむ・ふっとぶ・札が出る
  await ev(() => __reset());
  r = await ev(() => {
    const e = __foe({ name: 'てき', x: 0, z: 2.6, hp: 50, onHit(h) { __log.push({ dmg: h.dmg, player: h.player, front: h.front }); } });
    __at(0, 0, 0); const z0 = e.pos.z; let st = 0;
    for (let i = 0; i < 30; i++) { __dbg.step(1, i === 0 ? { attack: true } : null); st = Math.max(st, e.stun); }
    return { hp: +e.hp.toFixed(2), log: __log, st, dz: +(e.pos.z - z0).toFixed(2), bar: __dbg.clock - e.hitT < __dbg.FOE.bar, gauge: +PenGame.player.gauge.toFixed(2) };
  });
  ok(r.hp === 43.4 && r.log.length === 1 && r.log[0].player && !r.log[0].front && r.st > .2 && r.dz > .1 && r.bar, '剣が当たる（HP・onHit〔うしろから〕・ひるみ・ふっとび・札を出す） ' + JSON.stringify(r));

  // 3 続けて3回でダウン・強いふっとばしでダウン（浮く）・ダウン中は vel で動かない
  r = await ev(() => {
    __reset(); const P = PenGame.player, V = PenGame.util.V3;
    const a = __foe({ x: 0, z: 3, hp: 99 }), c = __foe({ x: 4, z: 3, hp: 99 });
    __at(0, 0, 0);
    for (let i = 0; i < 3; i++) __dbg.applyHit(a, 2, P, V(0, 0, 1), null, 1);
    __dbg.applyHit(c, 2, P, V(0, 0, 9), null, 1); __dbg.step(2);
    const k = [a.knock, c.knock, c.pos.y > 0, a.busy]; c.vel.set(5, 0, 0); const x0 = c.pos.x; __dbg.step(20);
    const moved = c.pos.x - x0; __dbg.step(60);
    return { k, moved: +moved.toFixed(3), after: [a.knock, a.stun, a.busy] };
  });
  ok(r.k.every(Boolean) && Math.abs(r.moved) < .01 && !r.after[0] && r.after[1] === 0 && !r.after[2], '3回続けて・強いふっとばしでダウン（浮く・動けない → 起きる） ' + JSON.stringify(r));

  // 4 防ぐ（onHit が false：前からだけ）・ひるまない（armor）・やけど
  r = await ev(() => {
    __reset(); const P = PenGame.player, V = PenGame.util.V3;
    const s = __foe({ x: 0, z: 3, hp: 30, onHit: h => !h.front }), m = __foe({ x: 3, z: 3, hp: 30, armor: true });
    s.yaw = Math.PI;   // こちらを向いている
    __at(0, 0, 0);
    const front = __dbg.applyHit(s, 5, P, V(0, 0, 2), null, 1); const hp1 = s.hp;
    const back = __dbg.applyHit(s, 5, P, V(0, 0, -2), null, 1); const hp2 = s.hp;
    __dbg.applyHit(m, 5, P, V(0, 0, 9), 'burn', 1); __dbg.step(1);
    const arm = [m.stun, m.knock, m.hp]; __dbg.step(130);
    return { front, hp1, back, hp2, arm, burn: m.hp };
  });
  ok(!r.front && r.hp1 === 30 && r.back && r.hp2 === 25, '前からの攻撃を防ぐ（onHit が false）・うしろからは当たる ' + JSON.stringify(r));
  ok(r.arm[0] === 0 && !r.arm[1] && r.arm[2] === 25 && r.burn < 25, 'armor はひるまない・ダウンしない（やけどは効く） ' + JSON.stringify(r.arm) + ' → ' + r.burn);

  // 5 倒れる：onDie（倒した相手）・ロックが外れる・少しして消える（札も）
  r = await ev(() => {
    __reset(); const P = PenGame.player, V = PenGame.util.V3;
    const e = __foe({ name: 'よわい', x: 0, z: 3, hp: 4, onDie: (e, by) => { __log.push(by === P ? 'player' : 'other'); } });
    __at(0, 0, 0); __dbg.cycleLock(); const locked = __dbg.lockT === e;
    __dbg.applyHit(e, 6, P, V(0, 0, 2), null, 1);
    const a = [e.alive, e.hp, __dbg.lockT === null, PenGame.enemy.list.length]; __dbg.step(90);
    return { locked, a, log: __log, n: PenGame.enemy.list.length, g: e.g, tags: document.querySelectorAll('.tag.foe').length, kills: P.kills };
  });
  ok(r.locked && !r.a[0] && r.a[1] === 0 && r.a[2] && r.a[3] === 1 && r.log[0] === 'player' && r.n === 0 && r.g === null && r.tags === 0, '倒れる（onDie・ロックが外れる・消える・札も） ' + JSON.stringify(r));

  // 6 ロックオン：近い敵から・lock: false はロックも自動ねらいもしない・ロックした敵へダッシュ攻撃で走って止まる
  r = await ev(() => {
    __reset(); const P = PenGame.player;
    const n = __foe({ x: 0, z: 5, lock: false }), f = __foe({ x: 1, z: 4.6 }), big = __foe({ x: -4.5, z: 4.5, r: 1.8, h: 4 });
    __at(0, 0, 0); __dbg.cycleLock(); const first = __dbg.lockT === f; __dbg.cycleLock(); const second = __dbg.lockT === big;
    __dbg.step(1, { attack: true }); const rush = P.state; __dbg.step(40);
    const d = Math.hypot(big.pos.x - P.pos.x, big.pos.z - P.pos.z);
    return { first, second, rush, d: +d.toFixed(2), hp: big.hp };
  });
  ok(r.first && r.second, 'ロック：lock: false の敵はとばす・次の敵へ ' + JSON.stringify(r));
  ok(r.rush === 'rush' && r.d > 2.2 && r.d < 4 && r.hp < 20, '大きい敵へダッシュ攻撃：体の外で止まって当たる ' + JSON.stringify(r));

  // 7 大きい敵（半径 1.8・高さ 4.5・重い）：遠くからでも体に当たる・ふっとばない・つかめない・スコープ・弾・ロケット・ビームも当たる
  r = await ev(() => {
    __reset(); const P = PenGame.player, V = PenGame.util.V3, out = {};
    const B = __foe({ name: 'ボス', x: 0, z: 0, r: 1.8, h: 4.5, hp: 999, weight: 40, armor: true });
    // 剣：まん中から 3.6（ペンペンなら届かない 2.1+0.45 より遠い）
    __at(0, -3.6, 0); P.yaw = 0; let h0 = B.hp; __dbg.step(1, { attack: true }); __dbg.step(25); out.sword = h0 - B.hp; out.moved = +Math.hypot(B.pos.x, B.pos.z).toFixed(3);
    out.grab = B.grab;
    // スコープの線：目の高さより上（3.5m）をねらっても、背が高いので当たる
    const R = P.scopeRay(V(0, 3.5, -9), V(0, 0, 1), 20); out.scope = R.hit === B;
    // 銃の弾
    P.setWeapon('blue_blaster', true); __at(0, -8, 0); h0 = B.hp; __dbg.step(1, { attack: true }); __dbg.step(70); out.gun = +(h0 - B.hp).toFixed(1);
    // ロケット（爆風）
    P.setWeapon('crown_bazooka', true); P.ammo = 3; __at(0, -8, 0); h0 = B.hp; __dbg.step(1, { attack: true }); __dbg.step(90); out.rocket = +(h0 - B.hp).toFixed(1);
    P.setWeapon('iron_sword', true);
    return out;
  });
  ok(r.sword > 0 && r.moved < .05 && !r.grab, '大きい敵：剣が体のはしに当たる・重いのでふっとばない・つかめない ' + JSON.stringify(r));
  ok(r.scope && r.gun > 0 && r.rocket > 0, '大きい敵：スコープの線・銃の弾・ロケットの爆風が当たる ' + JSON.stringify(r));

  // 8 つかみ投げ（グローブの当たり）：小さい敵は持ち上げられて投げられる
  r = await ev(() => {
    __reset(); const P = PenGame.player, V = PenGame.util.V3;
    const e = __foe({ x: 0, z: 1.2, hp: 50 }); __at(0, 0, 0);
    __dbg.applyHit(e, 2, P, V(0, 0, 0), null, 1, false, { ub: 1, hold: 1, ht: .6 }); __dbg.step(25);
    const held = [e.heldT > 0, +e.pos.y.toFixed(2)];
    __dbg.applyHit(e, 6, P, V(0, 0, 12), null, 1, false, { ub: 1, rel: 1, up: 6 }); __dbg.step(3);
    return { held, thrown: [e.heldT, e.knock, e.kb.z > 3] };
  });
  ok(r.held[0] && r.held[1] > 1 && r.thrown[0] === 0 && r.thrown[1] && r.thrown[2], 'つかまれて持ち上げられ、投げられてダウン ' + JSON.stringify(r));

  // 9 敵の近接（strike）：当たる・同じ相手に続けて当たらない（cd）・ガード（盾）で防ぐ・回避の無敵でよける・うしろには当たらない
  r = await ev(() => {
    __reset(); const P = PenGame.player, E = PenGame.enemy, out = {};
    const e = __foe({ name: 'なぐる', x: 0, z: 1.5 }); e.yaw = Math.PI;
    const re = () => { __dbg.step(40); __at(0, 0, 0); e.pos.set(0, 0, 1.5); e.kb.set(0, 0, 0); };   // 前の動き（回避で押した など）を戻す
    __at(0, 0, 0); out.hit = E.strike(e, { r: 1.5, dmg: 7, kb: 3 }); out.hp = P.hp;
    out.again = E.strike(e, { r: 1.5, dmg: 7 });
    re(); P.state = 'guard'; out.guard = E.strike(e, { r: 1.5, dmg: 7 }); out.ghp = P.hp; out.sta = P.sta;
    re(); P.state = 'dodge'; P.iT = .3; out.dodge = E.strike(e, { r: 1.5, dmg: 7 }); out.dhp = P.hp;
    re(); e.yaw = 0; out.back = E.strike(e, { r: 1.5, dmg: 7 });
    re(); e.yaw = Math.PI; P.state = 'guard'; out.ub = E.strike(e, { r: 1.5, dmg: 7, ub: true, stg: .5 }) && P.state === 'stun';
    return out;
  });
  ok(r.hit === 1 && r.hp === 93 && r.again === 0, '敵の近接が当たる（同じ相手に続けては当たらない） ' + JSON.stringify(r));
  ok(r.guard === 0 && r.ghp === 100 && r.sta < 100 && r.dodge === 0 && r.dhp === 100 && r.back === 0 && r.ub, 'ガードで防ぐ・回避でよける・うしろには当たらない・ガードできない攻撃 ' + JSON.stringify(r));

  // 10 まわり（area）：当たる・跳んでいればよけられる
  r = await ev(() => {
    __reset(); const P = PenGame.player, E = PenGame.enemy;
    __at(1, 0, 0); const a = E.area({ x: 0, y: 0, z: 0 }, 1.5, { dmg: 10, kb: 9 }); const hp = P.hp, st = P.state;
    __dbg.step(70); __at(1, 0, 0, 1.6); const air = E.area({ x: 0, y: 0, z: 0 }, 1.5, { dmg: 10, hgt: 1.2 });
    return { a, hp, st, air };
  });
  ok(r.a === 1 && r.hp === 90 && r.st === 'stun' && r.air === 0, 'まわりの攻撃：当たってダウン・跳んでいればよける ' + JSON.stringify(r));

  // 11 敵の弾：飛んで当たる（onEnd 'hit'）・壁で止まる（'wall'）・山なり
  r = await ev(() => {
    __reset(); const P = PenGame.player, E = PenGame.enemy, out = {};
    const e = __foe({ name: 'うつ', x: 0, z: 6 }); e.yaw = Math.PI;
    __at(0, 0, 0); const s = E.shot(e, { spd: 12, dmg: 5, onEnd: w => __log.push(w) }); out.mesh = !!(s.g && s.g.parent);
    __dbg.step(60); out.hp = P.hp; out.end = __log.slice(); out.gone = !s.alive && __dbg.foeShots.length === 0 && !s.g.parent;
    // 壁（z 12 の箱）のうしろから撃つ
    __log = []; const w = __foe({ x: 0, z: 16 }); w.yaw = Math.PI; __at(0, 8, 0);
    E.shot(w, { spd: 14, dmg: 5, onEnd: w => __log.push(w) }); __dbg.step(90); out.wall = __log.slice(); out.whp = P.hp;
    // 山なり：上へ向けて撃って、落ちてきて床で止まる
    __log = []; __at(-6, -6, 0); E.shot(e, { dir: { x: 0, y: 1, z: -.3 }, spd: 8, grav: 20, onEnd: w => __log.push(w) }); __dbg.step(90); out.lob = __log.slice();
    out.sees = [E.sees(e, P), E.sees(w, { x: 0, y: 1, z: 8 })];
    return out;
  });
  ok(r.mesh && r.hp === 95 && r.end[0] === 'hit' && r.gone, '敵の弾が飛んで当たる（消える） ' + JSON.stringify(r));
  ok(r.wall[0] === 'wall' && r.whp === 100 && r.lob[0] === 'wall' && r.sees[0] && !r.sees[1], '弾は壁と床で止まる（山なりも）・見えるか（sees） ' + JSON.stringify(r));

  // 12 押し合い：ペンペンは敵の中に入れない・重い敵は押されない・敵どうしも重ならない
  r = await ev(() => {
    __reset(); const P = PenGame.player;
    const e = __foe({ x: 0, z: 1, r: .6 }), h = __foe({ x: 6, z: 1, r: 1, weight: 50 }), a = __foe({ x: -6, z: 0 }), c = __foe({ x: -6, z: .2 });
    __at(0, 0, 0); __dbg.step(1, { move: { x: 0, z: 1 } }); __dbg.step(30, { move: { x: 0, z: 1 } });
    const d1 = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
    __at(6, -.5, 0); __dbg.step(30, { move: { x: 0, z: 1 } });
    const d2 = Math.hypot(h.pos.x - P.pos.x, h.pos.z - P.pos.z), hm = Math.hypot(h.pos.x - 6, h.pos.z - 1);
    const d3 = Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z);
    return { d1: +d1.toFixed(2), d2: +d2.toFixed(2), hm: +hm.toFixed(3), d3: +d3.toFixed(2) };
  });
  ok(r.d1 > 1.05 && r.d2 > 1.45 && r.hm < .1 && r.d3 > .95, '押し合い：中に入れない・重い敵は動かない・敵どうしも重ならない ' + JSON.stringify(r));

  // 13 地形：壁にぶつかる（wall）・背の高い敵は低い隙間をくぐれない、低い敵はくぐれる
  r = await ev(() => {
    __reset();
    const e = __foe({ x: 0, z: 9, h: 1.3 }), t = __foe({ x: 7, z: 4, h: 1.3 }), s = __foe({ x: 7, z: 2, h: .8, r: .4 });
    e.vel.set(0, 0, 3); t.vel.set(3, 0, 0); s.vel.set(3, 0, 0); let wall = null;
    for (let i = 0; i < 90; i++) { __dbg.step(1); if (e.wall) wall = e.wall; }
    return { ez: +e.pos.z.toFixed(2), wall, tx: +t.pos.x.toFixed(2), sx: +s.pos.x.toFixed(2) };
  });
  ok(r.ez <= 11.01 && r.ez > 10.9 && r.wall && r.wall.z < -.9, '壁で止まる（wall に向きが入る） ' + JSON.stringify(r));
  ok(r.tx < 8.6 && r.sx > 9.5, '背の高い敵は低い隙間の手前で止まり、低い敵はくぐる ' + JSON.stringify(r));

  // 14 solo.js のエラー：コンソールに出るが止まらない（その敵の update はもう呼ばない）
  r = await ev(() => {
    __reset(); let n = 0;
    const e = __foe({ x: 0, z: 4, update() { n++; throw new Error('わざと'); } }); __dbg.step(5);
    return { n, alive: e.alive, list: PenGame.enemy.list.length };
  });
  ok(r.n === 1 && r.alive && r.list === 1, 'update のエラーで止まらない（1回だけ） ' + JSON.stringify(r));

  // 15 たくさん：300 羽を動かしても重くない（1コマの敵の時間）
  r = await ev(() => {
    __reset();
    for (let i = 0; i < 300; i++) { const e = __foe({ x: (i % 20) * 2.5 - 25, z: Math.floor(i / 20) * 2.5 - 40, update(dt, e) { e.vel.set(Math.sin(e.pos.z), 0, 1); } }); }
    __dbg.step(5); const t0 = performance.now(); __dbg.step(60); const ms = (performance.now() - t0) / 60;
    return { ms: +ms.toFixed(2) };
  });
  ok(r.ms < 6, '300羽を動かして 1コマ ' + r.ms + 'ms（自分の動き・押し合い・弾も入れて）');

  // 15b 仕様書（docs/solo.md「5. 敵」）の例：近づいて、予告してから殴る敵。ひるむと攻撃は取り消し
  r = await ev(() => {
    __reset(); const P = PenGame.player, V = PenGame.util.V3; let tells = 0;
    const E = PenGame.enemy, tell = E.tell; E.tell = (...a) => { tells++; tell(...a); };
    const e = __foe({ name: 'ためし', x: 0, z: 6, r: .5, h: 1.2, hp: 25,
      update(dt, e, G) {
        const P = G.player, d = e.data, dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, L = Math.hypot(dx, dz);
        e.vel.set(0, 0, 0);
        if (e.busy || !P.alive) { d.atk = 0; e.state = 'idle'; return; }   // ひるんだら攻撃は取り消し
        if (d.atk > 0) {                                                      // 攻撃中：予告から 0.5 秒で当てる
          if ((d.atk -= dt) <= 0) { G.enemy.strike(e, { r: 1.4, dmg: 8 }); e.state = 'idle'; d.cool = 1.2; }
          return;
        }
        d.cool = Math.max(0, (d.cool || 0) - dt);
        e.face(P.pos.x, P.pos.z, 5, dt);
        if (L > 1.6) e.vel.set(dx / L * 2.5, 0, dz / L * 2.5);
        else if (!d.cool) { d.atk = .5; e.state = 'attack'; G.enemy.tell(e); }
      },
    });
    __at(0, 0, 0); __dbg.step(150); const hp = P.hp, near = Math.hypot(e.pos.x, e.pos.z);
    // 予告の間に当てるとひるんで取り消し
    __at(0, 0, 0); e.pos.set(0, 0, 1.4); e.yaw = Math.PI; e.data.cool = 0; __dbg.step(2); const atk = e.data.atk > 0;
    __dbg.applyHit(e, 3, P, V(0, 0, 1), null, 1); __dbg.step(2); const cancel = e.data.atk; __dbg.step(20); const hp2 = P.hp;
    E.tell = tell;
    return { hp, near: +near.toFixed(2), tells, atk, cancel, hp2 };
  });
  ok(r.hp < 100 && r.near < 2 && r.tells >= 1 && r.atk && r.cancel === 0 && r.hp2 === 100, '仕様書の例の敵：近づいて予告して殴る・ひるむと取り消し ' + JSON.stringify(r));

  // 16 見た目：札（名前とHP）・ロックの印・ミニマップの点
  await ev(() => {
    __reset(); const P = PenGame.player, V = PenGame.util.V3;
    const a = __foe({ name: 'ダンボール兵', x: -1.6, z: 4, hp: 30 }), c = __foe({ name: 'けしごむ', x: 1.8, z: 5, hp: 30 }), B = __foe({ name: 'おおきい', x: 0, z: 10, r: 1.8, h: 4, hp: 200 });
    __at(0, 0, 0); __dbg.applyHit(a, 12, P, V(0, 0, 1), null, 1); __dbg.applyHit(B, 50, P, V(0, 0, 1), null, 1); __dbg.cycleLock(); __dbg.step(30);
  });
  await ev(() => __dbg.freeze(false)); await p.waitForTimeout(400); await ev(() => __dbg.freeze(true)); await p.waitForTimeout(200);
  r = await ev(() => [...document.querySelectorAll('.tag.foe')].map(t => t.style.display !== 'none'));
  ok(r.filter(Boolean).length === 2, '札は当てた敵とロックの敵だけ ' + JSON.stringify(r));
  await p.screenshot({ path: SP + '/foe.png' });

  // 17 片づけ：回が終わると敵・弾・札が消える
  r = await ev(() => {
    PenGame.enemy.shot(PenGame.enemy.list[0], { spd: 1 }); PenGame.solo.end('quit');
    return { n: PenGame.enemy.list.length, s: __dbg.foeShots.length, tags: document.querySelectorAll('.tag.foe').length, mode: PenGame.mode };
  });
  ok(r.n === 0 && r.s === 0 && r.tags === 0, '回が終わると敵・弾・札が消える ' + JSON.stringify(r));

  ok(errs.length === 0, 'エラーなし ' + errs.slice(0, 3).join(' / '));
  console.log(ng.length ? `NG ${ng.length}件` : 'ぜんぶOK');
  await b.close();
})();
