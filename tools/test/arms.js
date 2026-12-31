// 新しい4種の武器（js/arms.js）のテスト（2026-12-31）：時計を止めて1こまずつ進めるので速い（約15秒）。使い方：arms.js [spear,hammer,staff,sling]
// 手が武器をつかんでいるか（技の間ずっと）・技ごとの当たり・特ちょうのしくみ（槍：穂先が強い／近いと弱い／つらぬく／はらいで弾をはじく／投げた槍がもどる）
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = []; let ng = 0;
  const p = await b.newPage({ viewport: { width: 480, height: 300 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/403|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(500);
  const ok = (v, t) => { if (!v) ng++; console.log((v ? 'OK ' : 'NG ') + t); }, want = (process.argv[2] || 'spear,hammer,staff,sling').split(',');
  await p.evaluate(() => {
    const D = __dbg; D.freeze(true); const me = D.player, o = D.fighters[1]; for (const f of D.fighters) f.setGear('none', 'none'); const nil = { move: { x: 0, z: 0 } };
    window.S = {
      me, o,
      reset(w, dist, n = 12) {
        D.SPK.clear(); D.TF.clear(); for (const f of D.fighters) D.SPK.stop(f); D.fx(3); if (me.weapon !== w) me.setWeapon(w, true); for (const pr of D.projs) D.scene.remove(pr.g); D.projs.length = 0; for (const t of D.traps.splice(0)) if (t.g) D.scene.remove(t.g);
        for (const f of [me, o]) Object.assign(f, { state: 'idle', st: 0, hp: 100, sta: 100, iT: 0, vy: 0, combo: 0, dodgeCd: 0, hs: 0, gauge: 0, stunDur: 0, blindT: 0, slowT: 0, burnT: 0, shockT: 0, alive: true, heldT: 0, buf: 0, sBuf: 0, ground: true, thru: null, flatT: 0 });
        D.fighters.forEach((f, i) => { if (i > 1) f.pos.set(38 + i * 3, 0, 38); }); me.pos.set(0, 0, 14); me.yaw = Math.PI; me.kb.set(0, 0, 0); o.kb.set(0, 0, 0); o.pos.set(0, 0, 14 - dist); o.yaw = 0; D.setLock(o); for (const f of D.fighters) f.sync(); this.step(n);
      },
      step(n, inp, each) { for (let i = 0; i < n; i++) { D.step(1, i ? {} : inp || {}); o.update(1 / 60, nil); D.fx(1 / 60); if (each) each(i); } },
      // 技を1つ出して、終わるまで。返す物：ダメージ・ふっとんだ距離・自分が動いた距離
      move(w, mv, dist, lv, air) { this.reset(w, dist); const z = o.pos.clone(), q = me.pos.clone(); if (air) { me.pos.y = 1.6; me.ground = false; } me.startMove(mv, lv || 1); let n = 0; while (me.state === 'attack' && n++ < 200) this.step(1); this.step(20); return { d: +(100 - o.hp).toFixed(1), kb: +o.pos.distanceTo(z).toFixed(2), go: +me.pos.distanceTo(q).toFixed(2), n }; },
      // 技の間、手が柄からどれだけ離れているか（両手持ち）。左手をはなす動き（lw）と、武器を投げている間は数えない
      grip(w, mv, inp) { this.reset(w, 9); if (inp) { me.gauge = 3; D.step(1, inp); } else me.startMove(mv); let worst = 0, at = 0, n = 0; const v = new THREE.Vector3(), h = new THREE.Vector3(), H = me.p.wpn.userData.hands; while ((me.state === 'attack' || me.state === 'skill' || me.state === 'special') && n++ < 400) { this.step(1); if (!me.p.two || me.spOut || !H) continue; me.p.root.updateMatrixWorld(true); const G = me.g2; for (let i = 0; i < 2; i++) { if (i && G.lw > .02) continue; me.p.flips[i].hand.getWorldPosition(h); v.set(H[i][0], H[i][1], H[i][2] + ((i ? G.h1 : G.h0) || 0)); me.p.grip.localToWorld(v); const q = new THREE.Vector3(0, 0, 1).transformDirection(me.p.grip.matrixWorld), u = Math.max(-.4, Math.min(.4, h.clone().sub(v).dot(q))); v.addScaledVector(q, u); const d = v.distanceTo(h) / me.p.model.scale.x; if (d > worst) { worst = d; at = me.st; this.why = [i ? '左' : '右', +me.p.flips[i].pivot.scale.y.toFixed(2)]; } } } return [+worst.toFixed(2), +at.toFixed(2), ...(this.why || [])]; }
    };
  });
  const ev = (f, a) => p.evaluate(f, a);
  if (want.includes('spear')) {
    const w = 'iron_spear', r = await ev(w => { const M = __dbg.MOVES.spear, o = { grip: {}, m: {} }; for (const k of Object.keys(M)) { o.grip[k] = S.grip(w, k); } o.grip.sp = S.grip(w, '', { special: true });
      o.m.tip = S.move(w, 'a1', 2.9); o.m.mid = S.move(w, 'a1', 2.0); o.m.near = S.move(w, 'a1', .95); o.m.out = S.move(w, 'a1', 4.4); o.m.a2 = S.move(w, 'a2', 2.9); o.m.a3 = S.move(w, 'a3', 2); o.m.a4 = S.move(w, 'a4', 3); o.m.cs = S.move(w, 'cs', 4.5); o.m.cs2 = S.move(w, 'cs', 4.5, 2); o.m.ra = S.move(w, 'ra', 3); o.m.ja = S.move(w, 'ja', 1.1, 1, true); o.m.mel = S.move(w, 'mel', 1.1); o.m.sw = S.move(w, 'sw', 1.6); return o; }, w);
    console.log(JSON.stringify(r.m)); console.log('手と柄のすきま ' + JSON.stringify(r.grip)); const m = r.m;
    ok(Object.values(r.grip).every(q => q[0] < .12), '技の間ずっと手が柄をつかんでいる（すきま 0.12 まで）');
    ok(m.tip.d > m.mid.d * 1.2 && m.mid.d > m.near.d * 1.5 && m.near.d > 0, `穂先が強く、近いと弱い（${m.tip.d}・${m.mid.d}・${m.near.d}）`); ok(m.out.d === 0, '届かない所には当たらない');
    ok(m.a4.d > m.tip.d && m.a4.kb > 1, '踏みこみ突きは強く、ふっとばす'); ok(m.cs.d > 0 && m.cs2.d > m.cs.d * 1.4 && m.cs.go > 3.6, '突進（ため）は前へ進んで当たる・ためきりは強い'); ok(m.mel.d > 0 && m.mel.d < 6 && m.mel.kb > .9, '柄で押し返す：弱いけれど離せる'); ok(m.ja.d > 8, 'ジャンプ攻撃が当たる'); ok(m.sw.d > 0 && m.sw.kb > .6, 'はらいが当たる');
    const q = await ev(w => { const D = __dbg, me = S.me, o = S.o, R = {};
      // つらぬく：突進で相手の向こうへぬける。1羽に1回だけ
      S.reset(w, 2.2); let hit = 0, h = 100; me.startMove('cs', 1); S.step(40, {}, () => { if (o.hp < h) { hit++; h = o.hp; } }); R.thru = [hit, +(me.pos.z).toFixed(2), +o.pos.z.toFixed(2)];
      // 近い相手に攻撃ボタン → 柄で押し返す
      S.reset(w, 1.1); S.step(1, { attack: true }); S.step(1); R.mel = me.mv; S.reset(w, 2.6); S.step(1, { attack: true }); S.step(1); R.a1 = me.mv;
      // 4段つながる
      S.reset(w, 2.8); const seen = []; for (let i = 0; i < 130; i++) { S.step(1, i % 6 === 0 ? { attack: true } : {}); o.hp = 100; if (me.state === 'attack' && seen[seen.length - 1] !== me.mv) seen.push(me.mv); } R.combo = seen.join(' ');
      // はらい：弾をはじく（銃の弾を正面から）。はらわなければ当たる
      const shoot = sw => { S.reset(w, 6); o.setWeapon('blue_blaster', true); o.yaw = 0; S.step(2); D.spawnBullet(o, 'n', o.pos.clone().add(new THREE.Vector3(0, .85, .9)), new THREE.Vector3(0, 0, 1), { dmg: 5, kb: 1 }, null); let n = 0; for (let i = 0; i < 60; i++) { const pr = D.projs[0]; if (sw && pr && !n && pr.g.position.distanceTo(me.pos) < 3.6) { n = 1; me.startMove('sw'); } S.step(1); } const d = 100 - me.hp; o.setWeapon('none', true); return +d.toFixed(1); };
      R.par = [shoot(false), shoot(true)]; S.reset(w, 9); me.sta = 5; S.step(1, { step: true }); S.step(1); R.noSta = me.state;
      // 槍投げ：行きと帰りで2回当たる・手にもどる・投げている間は攻撃できない（押した分はもどってから出る）
      S.reset(w, 4); me.gauge = 1; h = 100; const D2 = []; let away = 0, back = 0, early = 0; S.step(1, { skill: true }); for (let i = 0; i < 130; i++) { S.step(1, i === 40 ? { attack: true } : {}); if (o.hp < h - .05) { D2.push(+(h - o.hp).toFixed(1)); h = o.hp; } if (me.spOut) { away++; if (me.state === 'attack') early++; } else if (away && !back) back = i; } R.lance = { hits: D2, away, back, vis: me.p.wpn.visible, early, end: me.state, g: +me.gauge.toFixed(1), left: D.projs.length };
      // 投げている間に倒れても、消えない物がのこらない
      S.reset(w, 9); me.gauge = 1; S.step(1, { skill: true }); S.step(24); const out = !!me.spOut; me.setWeapon('iron_sword', true); S.step(4); R.swap = [out, D.projs.length, me.p.wpn.visible]; me.setWeapon(w, true); return R; }, w);
    console.log(JSON.stringify(q)); ok(q.thru[0] === 1 && q.thru[1] < q.thru[2] - .5, '突進：1回だけ当たって、相手の向こうへぬける'); ok(q.mel === 'mel' && q.a1 === 'a1', '近い相手には柄で押し返し、離れていれば突く'); ok(/a1 a2 a3 a4/.test(q.combo), '4段つながる'); ok(q.par[0] > 0 && q.par[1] === 0, `はらいが弾をはじく（なし ${q.par[0]}・あり ${q.par[1]}）`); ok(q.noSta === 'idle', 'スタミナがないと はらえない');
    ok(q.lance.hits.length === 2 && q.lance.vis && q.lance.away > 30 && !q.lance.early && q.lance.left === 0, '槍投げ：行きと帰りで当たって、手にもどる・投げている間は攻撃しない'); ok(q.swap[0] && q.swap[1] === 0 && q.swap[2], '投げている間に持ち替えても、のこらない');
  }
  if (want.includes('hammer')) {
    const w = 'heavy_hammer', r = await ev(w => { const M = __dbg.MOVES.hammer, o = { grip: {}, m: {} }; for (const k of Object.keys(M)) o.grip[k] = S.grip(w, k); o.grip.sp = S.grip(w, '', { special: true }); o.grip.sk = S.grip(w, '', { skill: true });
      o.m.a1 = S.move(w, 'a1', 2.2); o.m.a2 = S.move(w, 'a2', 2.2); o.m.a3 = S.move(w, 'a3', 2.2); o.m.out = S.move(w, 'a1', 3.6); o.m.cs = S.move(w, 'cs', 2.3); o.m.cs2 = S.move(w, 'cs', 3.1, 2); o.m.ra = S.move(w, 'ra', 3); o.m.ja = S.move(w, 'ja', 2, 1, true); o.m.bt = S.move(w, 'bt', 1.8); return o; }, w);
    console.log(JSON.stringify(r.m)); console.log('手と柄のすきま ' + JSON.stringify(r.grip)); const m = r.m;
    ok(Object.values(r.grip).every(q => q[0] < .12), '技の間ずっと手が柄をつかんでいる（すきま 0.12 まで）'); ok(m.a1.d > 19 && m.a3.d > m.a1.d && m.out.d === 0, `重い3段（${m.a1.d}・${m.a2.d}・${m.a3.d}）・届かない所には当たらない`); ok(m.cs2.d > m.cs.d * 1.3 && m.cs2.d <= 40, `ためきりは強くて遠くまで届く（${m.cs.d} → ${m.cs2.d}）`); ok(m.ra.d > 0 && m.ja.d > 0 && m.bt.d > 0, 'ダッシュ・ジャンプ・打ち返しの当たり');
    const q = await ev(w => { const D = __dbg, me = S.me, o = S.o, R = {}, T = () => +o.p.torso.scale.y.toFixed(2);
      S.reset(w, 2); me.startMove('a3'); S.step(48); R.flat = [+o.flatT.toFixed(2), T()]; const z = o.pos.z; for (let i = 0; i < 26; i++) S.step(1); const inp = { move: { x: 1, z: 0 } }, x0 = o.pos.x; for (let i = 0; i < 12; i++) o.update(1 / 60, inp); R.slow = +((o.pos.x - x0) * 5).toFixed(2); S.step(60); R.back = [o.flatT, T()]; o.kb.set(0, 0, 0); const x1 = o.pos.x; for (let i = 0; i < 12; i++) o.update(1 / 60, inp); R.fast = +((o.pos.x - x1) * 5).toFixed(2);
      S.reset(w, 2.8); const seen = []; for (let i = 0; i < 240; i++) { S.step(1, i % 6 === 0 ? { attack: true } : {}); o.hp = 100; if (me.state === 'attack' && seen[seen.length - 1] !== me.mv) seen.push(me.mv); } R.combo = seen.slice(0, 4).join(' ');
      // ためると頭が大きくなる
      S.reset(w, 9); const H = me.p.wpn.userData.head, hs = []; for (let i = 0; i < 70; i++) { D.step(1, { charge: true }); if (i % 20 === 8) hs.push(+H.scale.x.toFixed(2)); } R.head = hs; S.step(90); R.head2 = +H.scale.x.toFixed(2);
      // 打ち返し：合わせると撃った相手へ返る。早すぎると当たる
      const shoot = at => { S.reset(w, 7); o.setWeapon('blue_blaster', true); o.yaw = 0; o.hp = 100; S.step(2); D.spawnBullet(o, 'n', o.pos.clone().add(new THREE.Vector3(0, .85, .9)), new THREE.Vector3(0, 0, 1), { dmg: 5, kb: 1 }, null); let n = 0; for (let i = 0; i < 90; i++) { const pr = D.projs[0]; if (pr && !n && pr.owner === o && pr.g.position.distanceTo(me.pos) < at) { n = 1; me.startMove('bt'); } S.step(1); } const r = [+(100 - me.hp).toFixed(1), +(100 - o.hp).toFixed(1)]; o.setWeapon('none', true); return r; };
      R.bat = shoot(4.4); R.no = shoot(-1);
      // 積み木打ち：3つ出て、打つと飛ぶ。相手に当たる。途中でひるむと くずれる
      S.reset(w, 3); me.gauge = 1; S.step(1, { skill: true }); let mx = 0, h = 100, hits = 0; S.step(110, {}, () => { mx = Math.max(mx, D.projs.length); if (o.hp < h - .05) { hits++; h = o.hp; } }); R.blk = [mx, hits, +(100 - o.hp).toFixed(1), D.projs.length, me.state];
      S.reset(w, 8); me.gauge = 1; S.step(1, { skill: true }); S.step(18); D.applyHit(me, 3, o, new THREE.Vector3(0, 0, 3), null); S.step(6); R.brk = D.projs.length; return R; }, w);
    console.log(JSON.stringify(q)); ok(q.flat[0] > .5 && q.flat[1] < .55, 'ぺちゃんこになる'); ok(q.slow < q.fast * .6 && q.back[0] === 0 && q.back[1] > .85, `その間は動きが遅い・もとにもどる（${q.slow} → ${q.fast}）`); ok(/a1 a2 a3/.test(q.combo), '3段つながる'); ok(q.head[0] < q.head[1] && q.head[1] < q.head[2] && q.head2 < 1.1, 'ためるほど頭が大きくなって、もどる ' + q.head);
    ok(q.no[0] > 0 && q.no[1] === 0 && q.bat[0] === 0 && q.bat[1] > q.no[0] * 1.2, `弾を打ち返す（なし ${q.no}・あり ${q.bat}）`); ok(q.blk[0] === 3 && q.blk[1] >= 1 && q.blk[3] === 0 && q.blk[4] === 'idle', '積み木が3つ飛んで当たる・のこらない'); ok(q.brk === 0, 'ひるむと積み木は くずれる');
  }
  console.log('NG: ' + ng); console.log(errs.length ? [...new Set(errs)].slice(0, 5).join('\n') : 'NO ERRORS'); await b.close(); process.exit(ng || errs.length ? 1 : 0);
})();
