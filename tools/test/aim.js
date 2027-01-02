// 照準（js/aim.js。2027-01-01 作者）：ロックしていない時、印が「今撃ったら当たる所」と本当に合っているか。全部の遠い武器で実際に撃って、弾の通り道と印のずれを測る。近い武器は弧の広さと実際の当たり。約15秒
//   node tools/test/aim.js        数字　／　"aim.js shot" … 画面のシート（out/aim.png）
const fs = require('fs'), { chromium } = require('playwright'), A = process.argv[2] || '';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = []; let ng = 0; const ok = (v, t, q) => { if (!v) ng++; console.log((v ? 'OK ' : 'NG ') + t, q === undefined ? '' : JSON.stringify(q)); };
  const p = await b.newPage({ viewport: { width: 844, height: 390 } }); p.on('pageerror', e => errs.push(e.message + (e.stack || '').slice(0, 300)));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 30000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(300); await p.evaluate(() => { __dbg.save.cpu.stg = 0; __dbg.save.opt.sh = 0; }); await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(600);
  await p.evaluate(() => { const D = __dbg, me = D.player, F = D.fighters; D.freeze(true);
    const st = { x: 0, y: 0 }, inp = o => Object.assign({ stick: st, move: { x: 0, z: 0 } }, o);
    window.Q = { D, me, F, foe: F[1],
      // me を (x,z)・カメラの向き yaw、相手を dist 先・横へ ang。ほかの羽はどかす
      set(w, o = {}) { D.projs.length && D.projs.splice(0).forEach(q => q.g.parent && q.g.parent.remove(q.g)); D.setLock(null); if (me.weapon !== w) me.setWeapon(w, true); Object.assign(me, { state: 'idle', st: 0, gauge: 2, sta: 100, buf: 0, sBuf: 0, vy: 0, ammo: 15, orbT: 0, hs: 0, comboT: 0, combo: 0, alive: true, hp: 100, ground: true }); me.pos.set(o.x || 15, 0, o.z || -12); me.vel.set(0, 0, 0); me.kb.set(0, 0, 0); me.yaw = o.face === undefined ? 1 : o.face;
        const y = o.yaw === undefined ? 0 : o.yaw; D.camS.yaw = y; D.camS.pitch = o.pitch === undefined ? .27 : o.pitch; for (const f of F) if (f !== me) { f.pos.set(-16, 0, 16); Object.assign(f, { alive: true, hp: 1000, max: 1000, spawnT: 0, iT: 0, state: 'idle', st: 0, hs: 0 }); f.kb.set(0, 0, 0); f.vel.set(0, 0, 0); } if (o.d) { const a = y + (o.ang || 0); Q.foe.pos.set(me.pos.x + Math.sin(a) * o.d, 0, me.pos.z + Math.cos(a) * o.d); Q.foe.hp = 1000; } for (let i = 0; i < 40; i++) D.updCam(1 / 30); D.camS.yaw = y; me.manual = true; D.AIM.tick(.016); return D.AIM.q; },
      step(n, i0, i1) { for (let i = 0; i < n; i++) D.step(1, inp(i ? i1 : i0)); } };
  });
  if (A === 'shot') {
    const L = [['blue_blaster', { d: 9, ang: .25 }], ['blue_blaster', {}], ['blue_sniper', { d: 14, ang: -.15 }], ['blue_rod', { d: 8, ang: .1 }], ['horn_sling', {}], ['iron_sword', { d: 2.6, ang: .4 }], ['iron_sword', { d: 3.6, ang: .4 }], ['iron_spear', {}], ['heavy_hammer', { d: 2.4, ang: -.3 }]];
    for (let i = 0; i < L.length; i++) { await p.evaluate(([w, o]) => { Q.set(w, o); for (let i = 0; i < 12; i++) Q.step(1, {}, {}); for (const f of Q.F) { f.anim(.016, 0); f.sync(); } }, L[i]); await p.waitForTimeout(700); await p.screenshot({ path: __dirname + `/out/aim-${i}.png` }); } await b.close(); return;
  }
  const W = await p.evaluate(() => Object.keys(__dbg.WEAPONS)), T = await p.evaluate(() => Object.fromEntries(Object.entries(__dbg.WEAPONS).map(([k, v]) => [k, [v.type, !!__dbg.WT[v.type].ranged]])));
  // 遠い武器
  for (const w of W.filter(w => T[w][1])) {
    const r = await p.evaluate(w => { const D = __dbg, me = Q.me, out = {}, V = (q, o) => Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z); Math.__r = Math.__r || Math.random; Math.random = () => .5; const fly = (q0, n = 110) => { let best = 9, hit = 1000 - Q.foe.hp; Q.step(1, { attack: true }, {}); for (let i = 0; i < n; i++) { Q.step(1, {}, {}); for (const q of D.projs) { const a = q.g.position, v = q.vel, h = 1 / 60; for (let u = 0; u <= 1; u += .125) best = Math.min(best, Math.hypot(a.x - v.x * h * u - q0.x, a.y - v.y * h * u - q0.y, a.z - v.z * h * u - q0.z)); } } return [+best.toFixed(2), +(1000 - Q.foe.hp).toFixed(1)]; };
      let q = Q.set(w, { d: 9, ang: .2, face: -1.6 }); out.T = q.T === Q.foe; const sh = document.querySelector('#aim'); out.hot = sh.className.includes('hot') && sh.style.display === 'block'; out.hit = fly(q.p)[1];
      q = Q.set(w, { face: -1.6 }); out.free = !q.T; out.miss = fly(q.p)[0]; out.end = [q.p.x, q.p.y, q.p.z].map(v => +v.toFixed(1)); const m = sh.style.transform.match(/-?[\d.]+/g).map(Number); out.at = m;
      q = Q.set(w, { pitch: -.05 }); out.up = [+q.dir.y.toFixed(2), fly(q.p)[0]];
      q = Q.set(w, { d: 9, ang: 1.2, face: 2.7 }); out.side = q.T === null; Math.random = Math.__r; return out; }, w);
    const t = T[w][0], sp = t === 'snipe'; ok(r.T && r.hot && r.hit > 0, `${w}：印が相手に吸いついて赤くなり、撃つと当たる（うしろを向いていても）`, [r.hit]); ok(r.free && (r.miss < .7), `${w}：相手がいない時、弾が印の所を通る（ずれ m）`, [r.miss, r.end, r.at]); ok(r.up[0] > .15 && r.up[1] < .9, `${w}：カメラを上へ向けると 上へ撃てる`, r.up); ok(r.side, `${w}：横の遠い相手には吸いつかない`);
  }
  // 画面のどこに出るか（上の HUD にかくれない・まん中の線の上）
  const mid = await p.evaluate(() => { Q.set('blue_blaster', {}); return document.querySelector('#aim').style.transform.match(/-?[\d.]+/g).map(Number); }); ok(Math.abs(mid[0] - 422) < 12 && mid[1] > 80 && mid[1] < 190, '銃の印は画面のまん中の少し上', mid);
  // スコープ：ロックしなくても、印の相手からのぞく
  const sc = await p.evaluate(() => { const q = Q.set('blue_sniper', { d: 12, ang: .2, face: -2 }), D = __dbg, me = Q.me; D.step(1, { stick: { x: 0, y: 0 }, move: { x: 0, z: 0 }, charge: true }); const a = D.AIM.solve ? Math.atan2(Q.foe.pos.x - me.pos.x, Q.foe.pos.z - me.pos.z) : 0; return [me.state, +(me.aimY - a).toFixed(3), me.aimP]; }); ok(sc[0] === 'charge' && Math.abs(sc[1]) < .05, 'スナイパー：ロックなしでも、印の相手に合った所からのぞく', sc);
  // 近い武器：弧の広さ（赤い＝当たる）と、実際の1発目
  const near = []; for (const w of W.filter(w => !T[w][1])) {
    const r = await p.evaluate(w => { const D = __dbg, out = []; for (const d of [1.4, 2, 2.4, 2.8, 3.2, 3.6, 4, 4.4]) { const q = Q.set(w, { d, ang: .5, face: 0 }); if (!q) return null; const hot = q.hot, h0 = Q.foe.hp; Q.step(1, { attack: true }, {}); Q.step(34, {}, {}); out.push([d, hot ? 1 : 0, Q.foe.hp < h0 ? 1 : 0]); } return out; }, w);
    const bad = r ? r.filter(x => x[1] !== x[2]) : [9]; near.push([w, bad.length]); ok(r && bad.length <= 1, `${w}：赤い弧＝1発目が本当に当たる距離`, bad); }
  // 出ない時：ロック中・せってい で消す・必殺技
  const off = await p.evaluate(() => { const D = __dbg, e = document.querySelector('#aim'), v = () => e.style.display, out = []; Q.set('blue_blaster', { d: 6 }); out.push(v()); D.setLock(Q.foe); D.AIM.tick(.016); out.push(v()); D.setLock(null); D.save.opt.aim = 0; D.AIM.tick(.016); out.push(v()); D.save.opt.aim = 1; D.AIM.tick(.016); out.push(v()); return out; }); ok(off.join() === 'block,none,none,block', 'ロック中と、せってい で消した時は出ない', off);
  // 通信・CPU：CPU の撃ち方は変わらない（manual でない羽は今までどおり）
  const cpu = await p.evaluate(() => __dbg.fighters.filter(f => f !== Q.me).every(f => !__dbg.AIM.aimed(f))); ok(cpu, 'CPU は照準を使わない');
  // 重さ：1コマの計算
  const ms = await p.evaluate(() => { let m = 0; for (const w of ['blue_blaster', 'horn_sling', 'iron_sword']) { Q.set(w, { d: 7, ang: .1 }); const t = performance.now(); for (let i = 0; i < 300; i++) __dbg.AIM.tick(.016); m = Math.max(m, (performance.now() - t) / 300); } return +m.toFixed(3); }); ok(ms < .6, '1コマの計算は軽い（ミリ秒）', ms);
  console.log(errs.length ? 'NG ' + errs.slice(0, 4).join('\n') : 'NO ERRORS'); console.log(ng ? 'NG が ' + ng : 'ぜんぶ OK'); await b.close();
})();
