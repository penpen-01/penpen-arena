// 必殺技の よけられやすさ・止められやすさ を表にする（2027-01-01。作者「発動した後でも簡単に避けられる」「すぐにキャンセルされる」）
// 相手の動き8つ：横へ歩きつづける・うしろへ歩く・印が止まってから0.25秒で横へ歩く／横へダッシュ・当たる0.1秒前に回避（早くても0.22秒はかかる）・ダッシュで走りつづける・止まって0.22秒で回避・当たる直前にジャンプ。近い（3m）・中くらい（use の 7割）で、当たった量を出す
// 合格：歩くだけではよけられない（歩く3つは全部当たる）・よく見て回避すれば よけられる技がある・発動中は無敵・ふつうの連打だけでは すぐ止まらない
// 使い方：spdodge.js [武器の id,…]。PORT を変えると別の写しで測れる
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = []; let ng = 0;
  const p = await b.newPage({ viewport: { width: 320, height: 200 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/403|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto(`http://localhost:${process.env.PORT || 8765}/index.html?mock`); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 30000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(700);
  const ok = (v, t) => { if (!v) ng++; console.log((v ? 'OK ' : 'NG ') + t); };
  const ids = process.argv[2] ? process.argv[2].split(',') : await p.evaluate(() => { const s = new Set(), r = []; for (const id of Object.keys(__dbg.WEAPONS)) { const w = __dbg.WEAPONS[id]; if (w.type === 'rocket' || w.wip || s.has(w.type)) continue; s.add(w.type); r.push(id); } return r; });
  const R = await p.evaluate(ids => {
    const D = __dbg; D.freeze(true); const me = D.player, o = D.fighters[1]; for (const f of D.fighters) f.setGear('none', 'none'); const out = [];
    const reset = (w, d) => { D.SPK.clear(); D.TF.clear(); for (const f of D.fighters) D.SPK.stop(f); D.projs.length = 0; me.setWeapon(w, true); o.setWeapon('iron_sword', true); for (const f of [me, o]) Object.assign(f, { state: 'idle', st: 0, hp: 100, max: 100, sta: 100, iT: 0, vy: 0, combo: 0, dodgeCd: 0, hs: 0, gauge: 0, stunDur: 0, slowT: 0, burnT: 0, shockT: 0, alive: true, heldT: 0, spawnT: 0, buf: 0 });
      D.fighters.forEach((f, i) => { if (i > 1) f.pos.set(38 + i * 3, 0, 38); }); me.gauge = 3; me.pos.set(0, 0, 4); me.yaw = Math.PI; me.kb.set(0, 0, 0); o.kb.set(0, 0, 0); o.pos.set(0, 0, 4 - d); o.yaw = 0; D.setLock(o); for (const f of D.fighters) f.sync(); };
    const run = (id, d, plan) => { reset(id, d); const SP = me.SP, fix = SP.ch - SP.fix, k1 = d / (SP.len || 9), when = SP.ch + (SP.kind === 'giga' ? .1 : (SP.hit || .1) + (SP.run || 0) * k1 + (SP.kind === 'rain' ? SP.n * SP.tick * k1 : 0) + (SP.spd ? Math.max(0, d - 4) / SP.spd : 0) + (SP.spin ? SP.spin * .12 : 0)), hit = Math.max(fix + .22, when - .14); let g = 0; D.step(1, { special: true });
      while (me.state === 'special' && g++ < 700) { const t = me.st, x = o.pos.x - me.pos.x, z = o.pos.z - me.pos.z, L = Math.hypot(x, z) || 1, n = { x: x / L, z: z / L }, s = { x: -n.z, z: n.x }, inp = plan(t, fix, s, n, hit) || { move: { x: 0, z: 0 } }; if (L > SP.len * .92 && SP.len < 30 && inp.move.x * n.x + inp.move.z * n.z > .5) inp.move = s; D.step(1, {}); if (o.state !== 'dead') { if (t < fix - .1) { const k = d / L; o.pos.x = me.pos.x + x * k; o.pos.z = me.pos.z + z * k; } o.update(1 / 60, inp); } D.fx(1 / 60); }
      return Math.round(100 - o.hp); };
    const still = { x: 0, z: 0 }, P = [(t, f, s) => ({ move: s }), (t, f, s, n) => t > f - .6 ? { move: n } : null, (t, f, s) => t > f + .25 ? { move: s } : null, (t, f, s) => t > f + .25 ? { move: s, dash: true } : null, (t, f, s, n, h) => t > h && t < h + 1 / 50 ? { move: s, dodge: true } : t > h + .3 ? { move: s, dash: true } : null, (t, f, s) => ({ move: s, dash: t > f - .7 }),
      (t, f, s) => t > f + .22 && t < f + .22 + 1 / 50 ? { move: s, dodge: true } : t > f + .5 ? { move: s, dash: true } : null, (t, f, s, n, h) => t > h && t < h + 1 / 50 ? { move: s, jump: true } : null];
    for (const id of ids) { const r = { id, name: '' }; reset(id, 3); r.name = me.SP.name; r.use = me.SP.use[0]; r.len = me.SP.len; const d = [Math.min(3, r.use - .5), Math.max(3.4, r.use * .7)]; r.t = d.map(x => P.map(q => run(id, x, q)));
      // 剣の連打を近くで受けつづけたら、何秒で止まるか・その間に何ダメージ受けるか
      reset(id, 1.5); D.step(1, { special: true }); let g = 0; const SP = me.SP; while (me.state === 'special' && me.st < SP.ch + .1 && g++ < 400) { D.step(1, {}); const x = me.pos.x - o.pos.x, z = me.pos.z - o.pos.z; o.yaw = Math.atan2(x, z); o.update(1 / 60, { move: { x: 0, z: 0 }, attack: g % 8 === 0, face: me }); } r.c = [me.state === 'special' ? '止まらない' : (g / 60).toFixed(1) + '秒', Math.round(100 - me.hp)];
      // 大きくふっとばす技1発・発動してから20ダメージ
      reset(id, 2); D.step(1, { special: true }); while (me.st < 1) D.step(1, {}); D.applyHit(me, 30, o, new THREE.Vector3(0, 0, 14), null); D.step(2, {}); r.one = me.state === 'special';
      reset(id, 2); D.step(1, { special: true }); while (me.st < SP.ch + .06) D.step(1, {}); const h = me.hp; D.applyHit(me, 20, o, new THREE.Vector3(0, 0, 14), null); D.step(2, {}); r.inv = Math.round(h - me.hp); out.push(r); }
    return out;
  }, ids);
  console.log('                    横へ歩く うしろ 止まって横 横ダッシュ 回避 走りつづける すぐ回避 ジャンプ（近い ／ 中くらい）');
  for (const r of R) { console.log(`${r.id}「${r.name}」 ${r.t.map(l => l.map(v => String(v).padStart(4)).join('')).join('  ／')}   剣の連打：${r.c.join('・')}ダメージ  ふっとばし1発：${r.one ? '耐える' : '止まる'}  発動中の20：${r.inv}`); }
  if (!process.env.PORT) for (const r of R) { ok(r.t.every(l => l[0] >= 20 && (l[1] >= 20 || !r.len) && l[2] >= 20), `${r.name} 歩くだけでは よけられない`); ok(r.t.some(l => Math.min(l[3], l[4], l[6], l[7]) < 20), `${r.name} よく見て 回避・ダッシュ・ジャンプのどれかで よけられる`);   // まわりを回す技（len がない）は、遠くへ逃げればよい
  ok(r.one, `${r.name} ふっとばし1発では止まらない`); ok(r.inv === 0, `${r.name} 発動中は無敵`); ok(r.c[0] === '止まらない' || parseFloat(r.c[0]) >= 1.8, `${r.name} 剣の連打に 1.8秒 は耐える（${r.c[0]}）`); }
  console.log(errs.length ? 'NG ' + [...new Set(errs)].slice(0, 6).join('\n') : 'NO ERRORS'); console.log(ng ? 'NG が ' + ng : 'ぜんぶ OK'); await b.close();
})();
