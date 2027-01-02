// 必殺技のしくみのテスト（js/specials.js。2026-12-31）：時間を止めて1こまずつ進めるので速い（約20秒）
// かまえ3秒 → 印が相手を追う → 止まる → 発動。ゲージ・かまえの間は動かない（跳んでいく技だけ、発動で前へ）・止まったら追わない・外へ出ればよけられる・ダメージ約45・ころばせる・中止（合わせて45。1発では止まらない。ゲージは2つもどる）・かまえの間は半分・発動中は無敵・ロックしていなければスティックでねらえる・消し忘れなし
// 2027-01-01：作者の感想で決まりが変わった（前は15ダメージか大きいふっとばし1発で中止・印は0.5秒前に出て動かない）。よけやすさの表は spdodge.js
// 使い方：special.js [武器の id を , で区切る]
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = []; let ng = 0;
  const p = await b.newPage({ viewport: { width: 480, height: 300 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/403|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 30000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(700);
  const ok = (v, t) => { if (!v) ng++; console.log((v ? 'OK ' : 'NG ') + t); };
  const ids = process.argv[2] ? process.argv[2].split(',') : await p.evaluate(() => { const s = new Set(), r = []; for (const id of Object.keys(__dbg.WEAPONS)) { const w = __dbg.WEAPONS[id]; if (w.type === 'rocket' || w.wip) continue; if (!s.has(w.type)) { s.add(w.type); r.push(id); } } return r; });
  await p.evaluate(() => {
    const D = __dbg; D.freeze(true); const me = D.player, o = D.fighters[1], S = [me, o]; for (const f of D.fighters) f.setGear('none', 'none');
    const nil = { move: { x: 0, z: 0 } };
    window.__s = {
      reset(w, dist) {
        D.SPK.clear(); D.TF.clear(); for (const f of D.fighters) D.SPK.stop(f); D.fx(3); me.setWeapon(w, true);
        for (const f of S) Object.assign(f, { state: 'idle', st: 0, hp: 100, sta: 100, iT: 0, vy: 0, combo: 0, dodgeCd: 0, hs: 0, gauge: 0, stunDur: 0, blindT: 0, slowT: 0, burnT: 0, shockT: 0, alive: true, heldT: 0 });
        D.fighters.forEach((f, i) => { if (i > 1) f.pos.set(38 + i * 3, 0, 38); }); me.gauge = 3; me.pos.set(0, 0, 14); me.yaw = Math.PI; me.kb.set(0, 0, 0); o.kb.set(0, 0, 0); o.pos.set(0, 0, 14 - dist); o.yaw = 0; D.setLock(o); for (const f of D.fighters) f.sync(); this.step(12);
      },
      step(n, inp, each) { for (let i = 0; i < n; i++) { D.step(1, i ? {} : inp || {}); o.update(1 / 60, nil); D.fx(1 / 60); if (each) each(); } },
      count() { return D.scene.children.filter(c => c.visible || !D.TF.ribs.some(r => r.m === c)).length; },   // 使い回すために取ってある見えない帯（TF.ribs）は数えない
      to(t) { let g = 0; while (me.state === 'special' && me.st < t && g++ < 900) this.step(1); },
      hurt(dmg, k) { D.applyHit(me, dmg, o, new THREE.Vector3(0, 0, k), null); }
    };
  });
  for (const id of ids) {
    const r = await p.evaluate(id => {
      const D = __dbg, me = D.player, o = D.fighters[1], S = __s, out = {}; S.reset(id, 4); const SP = me.SP; out.name = SP.name; out.kind = SP.kind; const n0 = (S.step(200), S.count()), d1 = Math.min(4, SP.use[0] - .3); S.reset(id, d1);
      // 1 ふつうに当てる
      const p0 = me.pos.clone(); let mv = 0; S.step(1, { special: true }); out.st = me.state; out.g = +me.gauge.toFixed(2); let hits = 0, h = 100, tm = 0, mx = 0, mc = 0; const T0 = D.clock;
      let lit = 0, aim = null, down = 0; while (me.state === 'special' && D.clock - T0 < 9) { S.step(1); { const m = Math.hypot(me.pos.x - p0.x, me.pos.z - p0.z); if (D.SPK.charging(me)) mc = Math.max(mc, m); mv = Math.max(mv, m); } if (o.hp < h) { hits++; h = o.hp; if (!tm) tm = me.st; } if (D.SPK.charging(me) && me.spA) lit = Math.max(lit, me.spA.lv); if (o.state === 'stun') down = Math.max(down, o.stunDur); mx = Math.max(mx, S.count()); }
      out.mv = +mv.toFixed(2); out.mc = +mc.toFixed(2); out.reach = SP.reach || 0; out.dmg = +(100 - o.hp).toFixed(1); out.hits = hits; out.t = +tm.toFixed(2); out.lv = lit; out.dur = +(D.clock - T0).toFixed(2); out.down = down; out.end = me.state; out.add = mx - n0;
      S.step(240); out.left = [D.TF.live.length, D.SPK.live, S.count() - n0];
      // 2 届く端の近く（use は CPU が使う距離）
      S.reset(id, SP.use[0]); S.step(1, { special: true }); while (me.state === 'special') S.step(1); out.far = +(100 - o.hp).toFixed(1);
      // 3 印は相手を追う（止まるまで）。止まったあとに外へ出ると当たらない・印は動かない（エイトレイは撃つ間も向く・竜巻とビー玉は近ければ追うので、うんと外へ）
      S.reset(id, d1); S.step(1, { special: true }); S.to(SP.ch - 1.2); o.pos.x += 2; const c0 = me.spAim && me.spAim.c.clone(), y0 = me.yaw; S.to(SP.ch - .5); out.trk = SP.kind === 'mega' ? 1 : +(Math.hypot(me.spAim.c.x - c0.x, me.spAim.c.z - c0.z) + Math.abs(me.yaw - y0)).toFixed(2);
      S.to(SP.ch - SP.fix + .04); const a = me.spAim, c1 = a.c.clone(), y = a.yaw; out.aim = !!a && !!me.spMk && !me.spMk.soft; const w = SP.kind === 'eight' ? 99 : SP.w + (SP.kind === 'cross' ? 4 : SP.kind === 'marble' ? 30 : 1.2); const q = o.pos.clone(); while (me.state === 'special') { o.pos.set(q.x + w, 0, q.z); S.step(1); if (me.spAim && me.st < SP.ch && (me.spAim.c.distanceTo(c1) > .01 || Math.abs(me.yaw - y) > 1e-3)) out.turn = 1; } out.miss = 100 - o.hp;
      // 4 かまえの間は相手を向く
      S.reset(id, 5); S.step(1, { special: true }); S.to(.8); o.pos.set(4, 0, 11); S.to(2.4); out.face = +Math.abs(Math.atan2(4, -3) - me.yaw).toFixed(2); while (out.face > 6) out.face = +(out.face - 6.283).toFixed(2);
      // 5 中止：16 を2回では止まらない（受けるのは半分）。3回目で止まり、ゲージが2つもどる。発動しない
      S.reset(id, 3); S.step(1, { special: true }); S.to(1.2); const hp0 = me.hp; S.hurt(16, 2); S.step(6); out.half = +(hp0 - me.hp).toFixed(1); S.hurt(16, 2); S.step(2); out.c1 = [me.state, me.spA && me.spA.n]; S.step(10); me.iT = 0; S.hurt(16, 2); S.step(1); out.c2 = [me.state, +me.gauge.toFixed(1), !!me.spA]; S.step(200); out.c3 = [me.state, o.hp];
      // 6 どんなに大きい1発でも止まらない・ふっとばない・しびれない
      S.reset(id, 3); S.step(1, { special: true }); S.to(1.2); D.applyHit(me, 60, o, new THREE.Vector3(0, 0, 16), 'shock', 3); S.step(1); out.b = [me.state, +Math.hypot(me.kb.x, me.kb.z).toFixed(1), +(me.shockT || 0).toFixed(1)];
      // 7 発動してからは、終わるまで無敵・止まらない
      S.reset(id, 3); S.step(1, { special: true }); S.to(SP.ch + .06); me.iT = 0; const h1 = me.hp; S.hurt(20, 12); S.step(1); out.f = [me.state, h1 - me.hp];
      // 8 ロックしていない時：スティックでねらう（場所の技は印が動く・まっすぐの技は向きが変わる）
      S.reset(id, 30); D.setLock(null); D.step(1, { special: true }); for (let i = 0; i < 260 && me.state === 'special' && me.st < SP.ch - .25; i++) D.step(1, { move: { x: 1, z: 0 } }); out.free = SP.kind === 'mega' ? 1 : me.spAim ? +(SP.kind === 'sky' || SP.kind === 'star' || SP.kind === 'cross' ? me.spAim.c.x - me.pos.x : Math.sin(me.spAim.yaw) * 5).toFixed(1) : 0;
      return out;
    }, id);
    const el = `${id}「${r.name}」`;
    ok(r.st === 'special' && r.g < .1 && r.lv === 2 && r.aim, `${el} ストック3つで始まる・段が3つ・印が出る ${JSON.stringify([r.st, r.g, r.lv])}`);
    ok(r.dmg >= 40 && r.dmg <= 52 && r.down >= .5 && r.t > 3 && r.end === 'idle', `${el} ダメージ ${r.dmg}（${r.hits}回）・ころぶ ${r.down}・当たり始め ${r.t}・長さ ${r.dur}`);
    ok(r.far >= 14, `${el} 届く端でも当たる ${r.far}`); ok(r.mc < .15 && r.mv < .2 + r.reach, `${el} かまえの間は動かない ${r.mc}m・発動で ${r.mv}m`);
    ok(r.miss === 0 && !r.turn, `${el} 止まってから外へ出ればよけられる・追わない ${r.miss}`); ok(r.trk > .3, `${el} 止まるまでは印が追う ${r.trk}`); ok(r.free > 2.5 || r.free === 1, `${el} ロックしていなければスティックでねらえる ${r.free}`); ok(Math.abs(r.face) < .15, `${el} かまえの間は相手を向く ${r.face}`);
    ok(r.half === 8 && r.c1[0] === 'special' && r.c1[1] === 2 && r.c2[0] === 'stun' && r.c2[1] >= 2 && r.c2[1] < 2.9 && !r.c2[2] && r.c3[0] === 'idle' && r.c3[1] === 100, `${el} 合わせて45で中止・受けるのは半分・ゲージは2つもどる ${JSON.stringify([r.half, r.c1, r.c2, r.c3])}`);
    ok(r.b[0] === 'special' && r.b[1] < 3 && !r.b[2], `${el} 大きい1発でも止まらない・ふっとばない ${JSON.stringify(r.b)}`); ok(r.f[0] === 'special' && r.f[1] === 0, `${el} 発動中は無敵 ${JSON.stringify(r.f)}`);
    ok(r.left[0] === 0 && r.left[1] === 0 && r.left[2] <= 0, `${el} 消し忘れなし ${JSON.stringify(r.left)}（いちばん多いとき +${r.add}）`);
  }
  // れんしゅうの「技ゲージ いつも満タン」
  await p.evaluate(() => { for (const f of __dbg.fighters) __dbg.SPK.stop(f); __dbg.freeze(false); }); await p.keyboard.press('Escape'); await p.click('#pz-full'); const on = await p.evaluate(() => document.querySelector('#pz-full').getAttribute('aria-pressed')); await p.click('#pz-go'); await p.evaluate(() => { __dbg.player.gauge = 0; }); await p.waitForTimeout(400);
  const g = await p.evaluate(() => __dbg.player.gauge); ok(on === 'true' && g === 3, 'れんしゅう：技ゲージ いつも満タン ' + JSON.stringify([on, g]));
  console.log(errs.length ? 'NG ' + [...new Set(errs)].slice(0, 6).join('\n') : 'NO ERRORS'); console.log(ng ? 'NG が ' + ng : 'ぜんぶ OK'); await b.close();
})();
