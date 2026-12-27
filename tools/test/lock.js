// ロックオン（cycleLock・lockNear・lockDown・lockTick）：近い順・3体を一巡・上の階と壁の向こうと遠い敵は入らない・倒すと次へ・いなければ外れる・見えなくなって2秒で外れる。対戦の舞台（れんしゅう）でも同じか
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 }), errs = [];
  let ng = 0; const ok = (c, m, i) => { console.log(c ? 'OK' : 'NG', m, i === undefined ? '' : JSON.stringify(i)); if (!c) ng++; }, ev = (f, a) => p.evaluate(f, a);
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_|403/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.addInitScript(() => localStorage.setItem('penpen-save', JSON.stringify({ eq: { head: 'none', body: 'none', weapon: 'burning_sword', sub: 'none' } })));
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 20000 }); await p.click('#t-tap'); await p.waitForTimeout(300);
  // 部屋：うしろの壁（z -6）・2階（x 12 の高さ 5）
  await ev(() => PenGame.solo.start({ spawn: { x: 0, z: 0 }, map: 20, build(G) {
    const U = G.util, m = U.M(0xd8c49a), box = o => { const s = new G.THREE.Mesh(U.BX(o.w, o.h - (o.y0 || 0), o.d), m); U.add(s, o.x, (o.h + (o.y0 || 0)) / 2, o.z, G.solo.root); return G.col.box(o); };
    box({ x: 0, z: -6, w: 14, d: .6, h: 4 }); box({ x: 12, z: 0, w: 10, d: 10, y0: 4.6, h: 5 }); } }));
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await ev(() => {
    const D = __dbg, G = PenGame, P = G.player; D.freeze(true);
    window.__foe = (n, x, z, o) => { const h = (o && o.h) || 1.4, r = (o && o.r) || .5, g = new G.THREE.Mesh(G.util.BX(r * 2, h, r * 2), G.util.M(0x8a6a3a)); g.position.y = h / 2; return G.enemy.add(Object.assign({ mesh: g, name: n, x, z, hp: 20 }, o)); };
    window.__on = () => D.lockT ? D.lockT.name : '-'; window.__press = n => Array.from({ length: n }, () => { D.cycleLock(); return __on(); }).join('');
    window.__at = (x, z, y = 0) => { D.setLock(null); G.enemy.clear(); P.pos.set(x, y, z); P.blindT = 0; };
    window.__wait = s => { for (let i = 0; i < s * 60; i++) { D.step(1); D.lockTick(1 / 60); } };
  });
  let r = await ev(() => { __at(0, 0); __dbg.setCamYaw(0); __foe('C', 0, 10); __foe('A', -1, -3.2); __foe('B', 6, 0); __foe('う', 9.5, 0, { y: 5 }); __foe('か', 2, -7.5); __foe('と', 0, 15.8); return { y: PenGame.enemy.list[3].pos.y, s: __press(7) }; });
  ok(r.y === 5 && r.s === 'ABCABCA', '近い順に一巡（向きは関係ない・上の階と壁の向こうと 15m より遠い敵は入らない）', r);
  r = await ev(() => { __press(1); const a = __on(); __wait(4.2); return a + __press(3); }); ok(r === 'BACA', 'しばらく押さなかったら、いちばん近い相手からやり直す', r);
  r = await ev(() => { const D = __dbg, P = PenGame.player, V = PenGame.util.V3, by = n => PenGame.enemy.list.find(e => e.name === n), kill = n => { D.applyHit(by(n), 99, P, V(0, 0, 1), null, 1); return __on(); }; D.setLock(null); __press(1); const s = __on(); return s + kill('B') + kill('A') + kill('C'); });
  ok(r === 'AAC-', '倒すと次に近い相手へ・ロックしていない敵を倒しても変わらない・いなければ外れる', r);
  r = await ev(() => { __at(0, 0); __foe('A', 0, 4); __foe('B', 0, 8); __dbg.applyHit(PenGame.enemy.list[0], 99, PenGame.player, PenGame.util.V3(0, 0, 1), null, 1); return __on(); }); ok(r === '-', 'ロックしていないときに倒しても、勝手にロックしない', r);
  r = await ev(() => { __at(0, 0); const e = __foe('A', 0, 4); __foe('B', 0, 8); __press(1); e.remove(); return __on(); }); ok(r === '-', '倒れずに消えた敵からは移らない', r);
  r = await ev(() => { __at(0, 0); __foe('A', 0, 4); return __press(3); }); ok(r === 'AAA', '1体だけのとき、もう一度押しても外れない', r);
  r = await ev(() => { __at(0, 0); const e = __foe('A', 0, 4); __press(1); e.pos.set(0, 0, -8); __wait(1.8); const a = __on(); __wait(.4); return a + __on(); }); ok(r === 'A-', '壁の向こうへ行くと2秒で外れる', r);
  r = await ev(() => { __at(0, 0); const e = __foe('A', 0, 4); __press(1); e.pos.set(0, 0, -8); __wait(1.5); e.pos.set(0, 0, 4); __wait(.2); e.pos.set(0, 0, -8); __wait(1.5); return __on(); }); ok(r === 'A', '見えたら数えなおす', r);
  r = await ev(() => { __at(0, 0); const K = __foe('K', 0, 22, { r: 2.5, h: 8, hp: 900 }); const a = __press(1); PenGame.boss.show(K); const s = a + __press(1); PenGame.boss.hide(); return s; }); ok(r === '-K', '体力の棒が出ているボスは遠くからでもロックできる', r);
  r = await ev(() => { __at(0, 0); __foe('A', 0, 4); __foe('B', 3, 6); __foe('C', -4, 7); PenGame.player.blindT = 2; const a = __press(1); PenGame.player.blindT = 0; return a + __press(1); }); ok(r === '-A', '光でまぶしい間はロックできない', r);
  // 対戦の舞台（れんしゅう）：本物の時計で。近い順・倒すと次へ
  await p.reload(); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title'); await p.click('#t-tap'); await p.waitForTimeout(300); await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForTimeout(200); await p.click('#prac'); await p.waitForFunction(() => __dbg.gs === 'play'); await p.waitForTimeout(400);
  r = await ev(() => { const D = __dbg, P = D.player, F = D.fighters.filter(f => f !== P); D.setLock(null); const near = F.filter(f => D.lockSees(f) && f.pos.distanceTo(P.pos) < 20).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos)).map(f => f.name), got = near.map(() => { D.cycleLock(); return D.lockT && D.lockT.name; }); return { near, got }; });
  ok(r.near.length >= 2 && r.near.join() === r.got.join(), '対戦の舞台でも近い順', r);
  await p.waitForTimeout(700); await p.screenshot({ path: __dirname + '/out/lock-prac.png' });
  r = await ev(() => { const D = __dbg, P = D.player; D.setLock(null); D.cycleLock(); const a = D.lockT; D.applyHit(a, 999, P, PenGame.util.V3(0, 0, 1), null, 1); return { dead: !a.alive, next: D.lockT && D.lockT !== a ? D.lockT.name : null }; }); ok(r.dead && r.next, '対戦でも倒すと次へ', r);
  console.log(errs.join('\n') || 'NO ERRORS', ng ? `NG ${ng}件` : '全部合格'); if (ng || errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
