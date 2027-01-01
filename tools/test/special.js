// 必殺技のしくみのテスト（js/specials.js。2026-12-31）：時間を止めて1こまずつ進めるので速い（約20秒）
// かまえ3秒 → 印 → 発動。ゲージ・動かない・追わない・よけられる・ダメージ約45・ころばせる・中止（15ダメージか大きいふっとばし。ゲージは2つもどる）・消し忘れなし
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
      const p0 = me.pos.clone(); let mv = 0; S.step(1, { special: true }); out.st = me.state; out.g = +me.gauge.toFixed(2); let hits = 0, h = 100, tm = 0, mx = 0; const T0 = D.clock;
      let lit = 0, aim = null, down = 0; while (me.state === 'special' && D.clock - T0 < 9) { S.step(1); mv = Math.max(mv, Math.hypot(me.pos.x - p0.x, me.pos.z - p0.z)); if (o.hp < h) { hits++; h = o.hp; if (!tm) tm = me.st; } if (D.SPK.charging(me) && me.spA) lit = Math.max(lit, me.spA.lv); if (o.state === 'stun') down = Math.max(down, o.stunDur); mx = Math.max(mx, S.count()); }
      out.mv = +mv.toFixed(2); out.dmg = +(100 - o.hp).toFixed(1); out.hits = hits; out.t = +tm.toFixed(2); out.lv = lit; out.dur = +(D.clock - T0).toFixed(2); out.down = down; out.end = me.state; out.add = mx - n0;
      S.step(240); out.left = [D.TF.live.length, D.SPK.live, S.count() - n0];
      // 2 届く端の近く（use は CPU が使う距離）
      S.reset(id, SP.use[0]); S.step(1, { special: true }); while (me.state === 'special') S.step(1); out.far = +(100 - o.hp).toFixed(1);
      // 3 印が出たあとに外へ出ると当たらない・向きは変わらない
      S.reset(id, d1); S.step(1, { special: true }); S.to(SP.ch - SP.fix + .04); const a = me.spAim, y = me.yaw; out.aim = !!a; const w = SP.kind === 'eight' ? 6 : SP.w * (SP.kind === 'cross' || SP.kind === 'sky' || SP.kind === 'belly' ? 1 : 1) + 1.2; const q = o.pos.clone(); while (me.state === 'special') { o.pos.set(q.x + w, 0, q.z + (SP.kind === 'eight' ? 1.5 : 0)); S.step(1); if (Math.abs(me.yaw - y) > 1e-3) out.turn = 1; } out.miss = 100 - o.hp;
      // 4 かまえの間は相手を向く
      S.reset(id, 5); S.step(1, { special: true }); S.to(.8); o.pos.set(4, 0, 11); S.to(2.4); out.face = +Math.abs(Math.atan2(4, -3) - me.yaw).toFixed(2); while (out.face > 6) out.face = +(out.face - 6.283).toFixed(2);
      // 5 中止：8 ダメージでは止まらない。合わせて 16 で止まり、ゲージが2つもどる。発動しない
      S.reset(id, 3); S.step(1, { special: true }); S.to(1.2); S.hurt(8, 2); S.step(2); out.c1 = [me.state, me.spA && me.spA.n]; S.step(10); me.iT = 0; S.hurt(8, 2); S.step(1); out.c2 = [me.state, +me.gauge.toFixed(1), !!me.spA]; S.step(200); out.c3 = [me.state, o.hp];
      // 6 大きいふっとばしでも止まる
      S.reset(id, 3); S.step(1, { special: true }); S.to(1.2); S.hurt(3, 12); S.step(1); out.b = [me.state, +me.gauge.toFixed(1)];
      // 7 発動してからは止まらない
      S.reset(id, 3); S.step(1, { special: true }); S.to(SP.ch + .06); me.iT = 0; S.hurt(20, 12); S.step(1); out.f = me.state;
      return out;
    }, id);
    const el = `${id}「${r.name}」`;
    ok(r.st === 'special' && r.g < .1 && r.lv === 2 && r.aim, `${el} ストック3つで始まる・段が3つ・印が出る ${JSON.stringify([r.st, r.g, r.lv])}`);
    ok(r.dmg >= 40 && r.dmg <= 52 && r.down >= .5 && r.t > 3 && r.end === 'idle', `${el} ダメージ ${r.dmg}（${r.hits}回）・ころぶ ${r.down}・当たり始め ${r.t}・長さ ${r.dur}`);
    ok(r.far >= 14, `${el} 届く端でも当たる ${r.far}`); ok(r.mv < .15, `${el} 本体は動かない ${r.mv}m`);
    ok(r.miss === 0 && !r.turn, `${el} 印が出てから外へ出ればよけられる・追わない ${r.miss}`); ok(Math.abs(r.face) < .15, `${el} かまえの間は相手を向く ${r.face}`);
    ok(r.c1[0] === 'special' && r.c1[1] === 3 && r.c2[0] === 'stun' && r.c2[1] >= 2 && r.c2[1] < 2.6 && !r.c2[2] && r.c3[0] === 'idle' && r.c3[1] === 100, `${el} 15ダメージで中止・ゲージは2つもどる ${JSON.stringify([r.c1, r.c2, r.c3])}`);
    ok(r.b[0] === 'stun' && r.b[1] >= 2, `${el} 大きくふっとばされると中止 ${JSON.stringify(r.b)}`); ok(r.f === 'special', `${el} 発動したら止まらない ${r.f}`);
    ok(r.left[0] === 0 && r.left[1] === 0 && r.left[2] <= 0, `${el} 消し忘れなし ${JSON.stringify(r.left)}（いちばん多いとき +${r.add}）`);
  }
  // れんしゅうの「技ゲージ いつも満タン」
  await p.evaluate(() => { for (const f of __dbg.fighters) __dbg.SPK.stop(f); __dbg.freeze(false); }); await p.keyboard.press('Escape'); await p.click('#pz-full'); const on = await p.evaluate(() => document.querySelector('#pz-full').getAttribute('aria-pressed')); await p.click('#pz-go'); await p.evaluate(() => { __dbg.player.gauge = 0; }); await p.waitForTimeout(400);
  const g = await p.evaluate(() => __dbg.player.gauge); ok(on === 'true' && g === 3, 'れんしゅう：技ゲージ いつも満タン ' + JSON.stringify([on, g]));
  console.log(errs.length ? 'NG ' + [...new Set(errs)].slice(0, 6).join('\n') : 'NO ERRORS'); console.log(ng ? 'NG が ' + ng : 'ぜんぶ OK'); await b.close();
})();
