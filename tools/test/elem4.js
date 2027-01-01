// 新しい4種の属性の1本（フレイムランス・フロストハンマー・クレセントロッド・ウイングスリング。js/weapons4.js・SKILLS の lanceF・blocksI・circleM・marblesW）。約6秒
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const p = await b.newPage({ viewport: { width: 480, height: 300 } }); p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(500);
  await p.evaluate(() => { const D = __dbg; D.freeze(true); const me = D.player, o = D.fighters[1]; for (const f of D.fighters) f.setGear('none', 'none'); const nil = { move: { x: 0, z: 0 } };
    window.S = { me, o, V: (x, y, z) => new THREE.Vector3(x, y, z),
      reset(w, dist, ow) { D.SPK.clear(); D.TF.clear(); for (const f of D.fighters) D.SPK.stop(f); D.fx(3); if (me.weapon !== w) me.setWeapon(w, true); if (ow && o.weapon !== ow) o.setWeapon(ow, true); for (const pr of D.projs) D.scene.remove(pr.g); D.projs.length = 0;
        for (const f of [me, o]) Object.assign(f, { state: 'idle', st: 0, hp: 100, sta: 100, iT: 0, vy: 0, combo: 0, dodgeCd: 0, hs: 0, gauge: 0, stunDur: 0, alive: true, heldT: 0, buf: 0, sBuf: 0, ground: true, thru: null, flatT: 0, orbT: 0 });
        D.fighters.forEach((f, i) => { if (i > 1) f.pos.set(38 + i * 3, 0, 38); }); me.pos.set(0, 0, 14); me.yaw = Math.PI; me.kb.set(0, 0, 0); o.kb.set(0, 0, 0); o.pos.set(0, 0, 14 - dist); o.yaw = 0; D.setLock(o); for (const f of D.fighters) f.sync(); this.step(5); },
      step(n, inp, each) { for (let i = 0; i < n; i++) { D.step(1, i ? {} : inp || {}); o.update(1 / 60, nil); D.fx(1 / 60); if (each) each(i); } } }; });
  const R = {}, T = async (n, f) => { try { R[n] = await p.evaluate(f); } catch (e) { errs.push(n + ' ' + e.message.slice(0, 300)); } };
  let ng = 0; const ok = (v, t, x) => { if (!v) { ng++; process.exitCode = 1; } console.log((v ? 'OK ' : 'NG ') + t + ' ' + JSON.stringify(x === undefined ? '' : x)); };

  const WID = "(t => Object.keys(__dbg.WEAPONS).find(k => __dbg.WEAPONS[k].type === t))";
  await p.evaluate(w => { window.W = eval(w); }, WID);
  const ids = { flame_spear: 'lanceF', frost_hammer: 'blocksI', moon_rod: 'circleM', wing_sling: 'marblesW' };
  // 形：返す数字（長さ・手の場所）は、同じ種類の無属性の武器と同じ。重さの上限
  await T('shape', () => { const D = __dbg, r = {}; for (const [a, b] of [['flame_spear', 'iron_spear'], ['frost_hammer', 'heavy_hammer'], ['moon_rod', 'blue_rod'], ['wing_sling', 'horn_sling']]) { const A = D.WK.build(a), B = D.WK.build(b), n = w => { let t = 0; w.g.traverse(m => { if (m.isMesh && !m.userData.ol && !m.userData.sh && m.geometry.attributes.position) t += m.geometry.attributes.position.count / 3; }); return Math.round(t); }; r[a] = [A.len === B.len, JSON.stringify(A.hands) === JSON.stringify(B.hands), A.tipZ === B.tipZ, n(A)]; } return r; });
  for (const k in ids) { const q = R.shape[k]; ok(q[0] && q[1] && q[3] < 5000, k + ' 長さと手の場所が無属性と同じ・三角形 5,000 まで', q); }
  // 火柱の槍：当たった相手で止まり、火柱が となりの相手にも当たる。槍は手にもどる
  await T('flame', () => { const D = __dbg, me = S.me, o = S.o, c = D.fighters[2]; S.reset('flame_spear', 6); c.pos.set(1.7, 0, 7.6); c.hp = 100; c.iT = 0; c.alive = true; c.sync(); me.gauge = 1; S.step(1, { skill: true }); let out = 0, mn = 99, bp = null; for (let i = 0; i < 150; i++) { S.step(1); if (!bp && me.spOut && me.spOut.ph === 1) bp = [me.spOut.g.position.toArray().map(v => +v.toFixed(2)), c.pos.toArray(), c.alive, c.iT, c.hp, D.ally ? D.ally(c, me) : null]; if (me.spOut) { out++; mn = Math.min(mn, me.spOut.g.position.z); } } const r = { me: 100 - me.hp, o: +(100 - o.hp).toFixed(1), c: +(100 - c.hp).toFixed(1), out, z: +mn.toFixed(1), back: !me.spOut && me.p.wpn.visible, bp }; c.pos.set(42, 0, 38); return r; });
  ok(R.flame.o >= 12 && R.flame.o <= 21 && R.flame.c >= 5 && R.flame.back && R.flame.z > 4, '火柱の槍：当たった所で止まる・火柱が となりにも当たる・手にもどる', R.flame);
  // 氷すべらし：床をすべって遠くまで行く・壁ではね返る・消える
  await T('ice', () => { const D = __dbg, me = S.me, o = S.o; S.reset('frost_hammer', 7); me.gauge = 1; S.step(1, { skill: true }); S.step(150); const hit = +(100 - o.hp).toFixed(1); S.reset('frost_hammer', 30); D.setLock(null); o.pos.set(20, 0, 0); me.pos.set(0, 0, 12); me.yaw = 0; me.gauge = 1; S.step(1, { skill: true }); let mx = 0, bn = 0, far = 0, y = 0; for (let i = 0; i < 180; i++) { S.step(1); for (const p of D.projs) if (p.K && p.K.ice && p.ph === 1) { mx = Math.max(mx, p.g.position.z); if (p.vel.z < 0) bn = 1; far = Math.max(far, Math.abs(p.g.position.z - 13.5)); y = Math.max(y, p.g.position.y); } } return { hit, mx: +mx.toFixed(1), bn, y: +y.toFixed(2), left: D.projs.length }; });
  ok(R.ice.hit >= 8 && R.ice.mx < 22 && R.ice.bn === 1 && R.ice.left === 0, '氷すべらし：当たる・柵の中ではね返る・消える', R.ice);
  // 月の魔法陣：上にいる間だけ もどる（練るのが2倍は同じ）
  await T('moon', () => { const D = __dbg, me = S.me; S.reset('moon_rod', 9); me.hp = 50; me.gauge = 1; S.step(1, { skill: true }); S.step(180); const on = +(me.hp - 50).toFixed(1), rate = D.ARMS.knRate(me); me.pos.set(8, 0, 14); const h = me.hp; S.step(120); const off = +(me.hp - h).toFixed(1); me.pos.set(0, 0, 14); S.step(400); return { on, off, rate, all: +(me.hp - 50).toFixed(1), left: D.projs.length }; });
  ok(R.moon.on >= 2 && R.moon.on <= 4 && R.moon.off <= 1.3 && R.moon.rate === 2 && R.moon.all < 11 && R.moon.left === 0, '月の魔法陣：上にいる間だけ体力がもどる・練るのが2倍', R.moon);
  // つむじ風のビー玉：踏むと吹き飛ぶ
  await T('wind', () => { const D = __dbg, me = S.me, o = S.o; S.reset('wing_sling', 4); o.pos.set(0, 0, 7); me.gauge = 1; S.step(1, { skill: true }); S.step(50); o.iT = 0; o.state = 'idle'; o.hp = 100; const q = D.projs.find(p => p.sct).L.find(q => q.on).b; o.pos.set(q.x, 0, q.z); let d = 0; const x = q.x, z = q.z; for (let i = 0; i < 70; i++) { S.step(1); d = Math.max(d, Math.hypot(o.pos.x - x, o.pos.z - z)); } S.step(500); return { dmg: +(100 - o.hp).toFixed(1), d: +d.toFixed(1), left: D.projs.length }; });
  ok(R.wind.dmg >= 4 && R.wind.d > 1.6 && R.wind.left === 0, 'つむじ風のビー玉：踏むと吹き飛ぶ・消える', R.wind);
  // 全部の技を1回ずつ（エラーが出ない・消し忘れがない）
  await T('all', () => { const D = __dbg, me = S.me, r = {}; for (const id of ['flame_spear', 'frost_hammer', 'moon_rod', 'wing_sling']) { S.reset(id, 4); S.step(200); const n0 = D.scene.children.length, MV = D.MOVES[me.wt]; for (const k in MV) { S.reset(id, 4); me.startMove(k); S.step(70); } S.reset(id, 5); me.gauge = 3; S.step(1, { special: true }); S.step(420); S.reset(id, 30); S.step(560); r[id] = [Object.keys(MV).length, D.scene.children.length - n0, me.SP.name, me.SK.name]; } return r; });
  for (const k in ids) ok(R.all && R.all[k] && R.all[k][1] <= 0, k + ' 全部の技で消し忘れなし', R.all && R.all[k]);
  ok(!errs.length, 'エラーなし', errs.slice(0, 5)); console.log('NG: ' + ng); await b.close();
})().catch(e => { console.log('NG', e.message); process.exit(1); });
