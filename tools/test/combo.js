// 連続攻撃が最後の段まで相手に当たり続けるか（2027-01-01 作者「最後じゃない所でふっとばしが入って止まる・ジャンプ攻撃が入ると最後までつながらない」）。約20秒
// 使い方：combo.js [武器の種類,…]。出す物：段ごとの [当たった数・次の当たりまでに相手が動けた秒]・ダウンした段・合計ダメージ
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = []; let ng = 0;
  const p = await b.newPage({ viewport: { width: 480, height: 300 } }); p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(500);
  const ok = (v, t) => { if (!v) ng++; console.log((v ? 'OK ' : 'NG ') + t); };
  const R = await p.evaluate(want => {
    const D = __dbg, me = D.player, o = D.fighters[1], nil = { move: { x: 0, z: 0 } }, out = {}; D.freeze(true); D.setCam(() => 0); for (const f of D.fighters) f.setGear('none', 'none'); o.setWeapon('iron_sword', true);
    const ONE = { none: 'fist', sword: 'iron_sword', great: 'heavy_blade', dual: 'twin_fang', glove: 'iron_knuckle', spear: 'iron_spear', hammer: 'heavy_hammer', yoyo: 'gear_yoyo', gun: 'blue_blaster', snipe: null, staff: 'blue_rod', sling: 'horn_sling' };
    for (const id in D.WEAPONS) { const t = D.WEAPONS[id].type || D.WEAPONS[id].wt; if (t && (!ONE[t] || !D.WEAPONS[ONE[t]])) ONE[t] = id; }
    const run = (wt, way, dist, lock) => {
      const id = ONE[wt], M = D.MOVES[wt]; D.SPK.clear(); D.TF.clear(); D.fx(3); for (const q of D.projs) D.scene.remove(q.g); D.projs.length = 0; me.setWeapon(id, true);
      for (const f of [me, o]) { Object.assign(f, { state: 'idle', st: 0, hp: 1000, alive: true, spawnT: 0, sta: 100, iT: 0, vy: 0, combo: 0, comboT: 0, dodgeCd: 0, hs: 0, gauge: 0, stunDur: 0, blindT: 0, slowT: 0, burnT: 0, shockT: 0, heldT: 0, buf: 0, sBuf: 0, ground: true, thru: null, flatT: 0, orbT: 0, slipT: 0, mkT: 0, guardEnd: 0, slideT: 0, dash: false }); f.kb.set(0, 0, 0); f.vel.set(0, 0, 0); }
      D.fighters.forEach((f, i) => { if (i > 1) f.pos.set(38 + i * 3, 0, 38); }); me.pos.set(0, 0, 14); me.yaw = Math.PI; o.pos.set(0, 0, 14 - dist); o.yaw = 0; D.setLock(lock ? o : null); for (const f of D.fighters) f.sync();
      for (let i = 0; i < 12; i++) { D.step(1, {}); o.update(1 / 60, nil); D.fx(1 / 60); }
      let hp = o.hp, t = 0, free = 0, down = null, end = 0; const log = [], seq = []; if (way === 'ja') { me.vy = 9.5; me.ground = false; for (let i = 0; i < 14; i++) { D.step(1, {}); o.update(1 / 60, nil); } }
      for (let i = 0; i < 420; i++) {
        const last = me.state === 'attack' && !M[me.mv].next && me.mv !== 'ja', stop = last || end; D.step(1, !stop && i % 4 === 0 ? { attack: true } : {}); o.update(1 / 60, nil); D.fx(1 / 60); t += 1 / 60;
        if (me.state === 'attack' && seq[seq.length - 1] !== me.mv) seq.push(me.mv);
        if (o.hp < hp - .01) { log.push([me.mv, +(hp - o.hp).toFixed(1), log.length ? +free.toFixed(2) : 0]); hp = o.hp; free = 0; } else if (o.state !== 'stun') free += 1 / 60;
        if (o.iT > 0 && !down) down = me.mv;
        if (last) end = 1; if (end && me.state !== 'attack') break;
      }
      return { seq: seq.join(' '), log, down, sum: +log.reduce((a, q) => a + q[1], 0).toFixed(1) };
    };
    for (const wt in D.MOVES) { if ((want && !want.includes(wt)) || !ONE[wt] || !D.WEAPONS[ONE[wt]] || ['snipe', 'rocket'].includes(wt)) continue; const a1 = D.MOVES[wt].a1.hits[0], far = Math.min(a1.r || 2, 9), far2 = a1.shot || a1.mb ? 5 : far - .15; out[wt] = { near: run(wt, 'a1', Math.max(1.45, far2 * .55), 1), far: run(wt, 'a1', far2, 1), free: run(wt, 'a1', far2 * .8, 0), ja: run(wt, 'ja', a1.shot || a1.mb ? 4 : 1.7, 1), jaFree: run(wt, 'ja', a1.shot || a1.mb ? 4 : 1.7, 0), jaFar: run(wt, 'ja', a1.shot || a1.mb ? 6 : 2.6, 1) }; }
    return out;
  }, process.argv[2] ? process.argv[2].split(',') : null);
  const NM = { near: '近く', far: '届くぎりぎり', free: 'ロックなし', ja: 'ジャンプから', jaFree: 'ジャンプから・ロックなし', jaFar: 'ジャンプから・遠め' }, MEL = ['none', 'sword', 'great', 'dual', 'glove', 'spear', 'hammer', 'yoyo'];
  for (const wt in R) { console.log('== ' + wt); for (const k in R[wt]) { const q = R[wt][k], st = {}; for (const [m, d, f] of q.log) (st[m] = st[m] || []).push(d + (f > 0 ? `(すき${f})` : '')); console.log(`  ${NM[k]}：${q.seq} ｜ ${Object.keys(st).map(m => m + ' ' + st[m].join('/')).join('・')} ｜ ダウン ${q.down || 'なし'} ｜ 計 ${q.sum}`);
    if (MEL.includes(wt) && wt !== 'none') { const L = q.seq.split(' '), last = L[L.length - 1], hit = new Set(q.log.map(x => x[0])); ok(L.length > 2 && L.every(m => hit.has(m)) && (!q.down || q.down === last), `${wt} ${NM[k]}：全部の段が当たって、ダウンは最後だけ`); } } }
  console.log(errs.length ? 'ERR ' + errs.join(' / ') : 'NO ERR', 'NG', ng); await b.close(); process.exit(ng || errs.length ? 1 : 0);
})();
