// 対戦（CPU戦・れんしゅう）を めちゃくちゃに操作して、エラー・NaN・舞台の外・動けなくなる状態・たまっていく物を探す（2026-12-31）。
// ルール・武器・装備・CPU の強さ・舞台・技ゲージを毎回変えて、途中でやめる・ポーズ・着がえ・持ち替えもまぜる。argv：種（ふだんは 1）・秒（ふだんは 60）
// 種を変えて4つ同時に回すとよい：for k in 1 2 3 4; do node monkey.js $k 90 & done。画面は描かないので、1分で ゲームの時間 約10分ぶん
const { chromium } = require('playwright'), [seed, sec] = [+process.argv[2] || 1, +process.argv[3] || 60];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 640, height: 300 } });
  const errs = {}, add = t => { t = t.slice(0, 600); errs[t] = (errs[t] || 0) + 1; };
  p.on('pageerror', e => add(e.stack)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load|fonts/.test(m.text())) add(m.text()); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' })); await p.route('**/fonts.g*/**', r => r.abort());
  await p.goto('http://localhost:' + (process.env.PORT || 8765) + '/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title'); await p.click('#t-tap'); await p.waitForTimeout(200);
  await p.evaluate(s0 => {
    const D = __dbg, S = D.save; let s = s0 * 7919 + 13; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[R() * a.length | 0];
    D.freeze(true); const st = window.__st = { runs: 0, end: 0, prac: 0, quit: 0, pause: 0, min: 0, stuck: [], tech: {} };
    const W = Object.keys(D.WEAPONS), T = Object.keys(D.thumbs()), H = T.filter(k => /^head-/.test(k)).map(k => k.slice(5)), B = T.filter(k => /^body-/.test(k)).map(k => k.slice(5));
    const KEY = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyI', 'Space', 'ShiftLeft', 'KeyL', 'KeyR', 'Digit1', 'Digit2', 'Digit3'], PR = { KeyW: .5, KeyA: .3, KeyS: .3, KeyD: .3, KeyJ: .75, KeyK: .35, KeyI: .18, Space: .25, ShiftLeft: .3, KeyL: .12, KeyR: .05, Digit1: .1, Digit2: .06, Digit3: .06 };
    const down = {}, key = (c, on) => { if (!!down[c] === on) return; down[c] = on; dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })); };
    const gear = () => Object.assign(S.eq, { weapon: pick(W), head: pick(H), body: pick(B) }), press = q => { const L = [...document.querySelectorAll(q)].filter(e => !e.disabled && !e.closest('[hidden]')); if (L.length) pick(L).click(); return L.length; };
    let left = 0, full = false, over = 0, cur = '', kinds = {};
    const start = () => {
      gear(); S.sub = pick(W); if (S.eq.sub !== undefined) S.eq.sub = pick(W); S.cpu.stg = pick([0, 1, 2, 2, 'r']); S.cpu.rule = pick(['surv', 'score', 'duel', 'team']); S.cpu.lv = [0, 1, 2].map(() => R() * 4 | 0); S.cpu.seats = [0, 1, 2].map(() => R() < .4 ? -1 : R() * 13 | 0);
      const m = R() < .25 ? 'practice' : 'cpu'; D.startLocal(m); st.runs++; if (m === 'practice') st.prac++; full = R() < .5; over = 0; cur = m + ' ' + S.cpu.rule + ' ' + S.eq.weapon + ' ' + S.eq.head + ' ' + S.eq.body; kinds = {};
      if (D.fighters.some(f => !f.alive)) st.stuck.push('始めから倒れている ' + cur);
    };
    window.__mon = n => { for (let k = 0; k < n; k++) {
      if (D.paused) {   // ポーズ：そうび・せってい・あそびかた・つづける・やめる
        if (R() < .2) press('#pause .pbt, #pause .pzb, #pause .tog'); else if (R() < .3) press('#pause button'); else if (R() < .05) { gear(); } else if (R() < .06) D.setPause(false); if (D.gs === 'home') st.quit++; continue;
      }
      if (D.gs === 'end') { st.end++; const id = pick(['again', 'again', 'torule', 'totitle']), e = document.getElementById(id); if (e) e.click(); else st.stuck.push('結果のボタンがない ' + id + ' ' + cur); if (D.gs === 'end') { st.stuck.push('結果から進めない ' + cur); D.goHome(); } else if (D.gs === 'play') { st.runs++; over = 0; cur += '→もう一度'; } continue; }
      if (D.gs !== 'play' && D.gs !== 'ending') { start(); continue; }
      const P = D.player;
      if (left-- <= 0) { left = 4 + R() * 34 | 0; for (const c of KEY) key(c, R() < PR[c]); if (R() < .3) D.setCamYaw(R() * 6.283); if (full) P.gauge = 3; }
      if (R() < .0006 && D.gs === 'play') { D.setPause(true); st.pause++; continue; } if (R() < .00012) { D.goHome(); st.quit++; continue; }
      if (R() < .001 && P.alive) { P.stand(); P.setWeapon(pick(W), true); } if (R() < .002) { P.inv.rocket = 3; P.doRocket && P.state === 'idle' && P.ground && P.alive && P.doRocket(); } if (R() < .0004 && P.alive) P.hurt(9999, null, null, null); if (R() < .0003) D.timeLeft = Math.min(D.timeLeft, 2 + R() * 6);
      const dt = R() < .02 ? .05 : 1 / 60; st.min += dt / 60; D.tick(dt); if (P.alive && P.wt) st.tech[P.wt + ':' + P.state] = 1;
      over = D.gs === 'ending' ? over + 1 : 0; if (over > 1500) { st.stuck.push('表彰が終わらない ' + cur); D.goHome(); continue; }
      const hw = 24; for (const f of D.fighters) {
        const v = f.pos.x + f.pos.y + f.pos.z + f.hp + f.sta + f.gauge + f.yaw + f.vy + f.kb.x + f.kb.z + (f.hs || 0), key2 = f.id + f.state + f.atkId; f.__n = f.__k === key2 && f.alive && !/idle|guard|charge/.test(f.state) ? (f.__n || 0) + 1 : 0; f.__k = key2;
        const bad = !isFinite(v) ? 'NaN ' + ['hp', 'sta', 'gauge', 'yaw', 'vy', 'hs'].filter(q => f[q] !== undefined && !isFinite(f[q])) + (isFinite(f.kb.x + f.kb.z) ? '' : ' kb') : f.alive && f.pos.y < -2 ? '床の下' : f.alive && Math.max(Math.abs(f.pos.x), Math.abs(f.pos.z)) > hw ? '舞台の外' : f.__n > 600 ? '技が終わらない' : f.alive && f.hp <= 0 ? '体力0で生きている' : '';
        if (bad) { st.stuck.push(`${bad} ${f.isPlayer ? '自分' : 'CPU'} ${f.wt} ${f.state} aim=${f.aimY} st=${(+f.st).toFixed(1)} ${f.pos.toArray().map(q => q.toFixed(1))} / ${cur}`); D.goHome(); break; }
      }
      if (D.projs.length > 260) { st.stuck.push('弾がたまる ' + D.projs.length + ' ' + cur); D.goHome(); }
    } };
    // たまる物：同じ装備の試合を、描きながら続けて8回。始めの3回で作りおきの形（武器・装備ごとに1回だけ作る物）をそろえて、そのあとの5回で増えないこと
    window.__mem = () => { for (const c of KEY) key(c, false); D.setPause(false); full = true; Object.assign(S.eq, { weapon: 'iron_sword', head: H[1], body: B[1] }); Object.assign(S.cpu, { stg: 0, rule: 'surv', seats: [0, 7, 11], lv: [1, 1, 1] }); const m = D.renderer.info.memory, out = [];
      for (let i = 0; i < 8; i++) { D.startLocal('cpu'); for (let k = 0; k < 420 && D.gs === 'play'; k++) { if (k % 60 === 0) { D.player.gauge = 3; D.player.setWeapon(['iron_sword', 'iron_spear', 'heavy_hammer', 'blue_rod', 'gear_yoyo', 'blue_blaster', 'twin_fang'][k / 60], true); } D.tick(1 / 60); if (k % 30 === 0) D.renderer.render(D.scene, D.camera); } D.goHome(); for (let k = 0; k < 120; k++) D.tick(1 / 60); D.renderer.render(D.scene, D.camera); let n = 0; D.scene.traverse(() => n++); out.push([n, m.geometries, m.textures, D.projs.length, D.colliders.length]); } return out; };
  }, seed);
  const run = async ms => { for (const t0 = Date.now(); Date.now() - t0 < ms && Object.keys(errs).length < 8;) try { await p.evaluate(() => __mon(400)); } catch (e) { add(e.message); await p.evaluate(() => { try { __dbg.goHome(); } catch (e) {} }); } };
  await run(sec * 1000); const mem = await p.evaluate(() => __mem()), a = mem[2], z = mem[7];
  const r = await p.evaluate(() => ({ ...__st, min: Math.round(__st.min), tech: Object.keys(__st.tech).length }));
  const ok = (v, t, x) => { console.log((v ? 'OK ' : 'NG ') + t + ' ' + JSON.stringify(x)); if (!v) process.exitCode = 1; };
  ok(!r.stuck.length, `種${seed}：ゲームの時間で ${r.min}分・${r.runs}試合（最後まで ${r.end}・れんしゅう ${r.prac}・途中でやめた ${r.quit}・ポーズ ${r.pause}）・武器と状態の組 ${r.tech}。止まる所・外へ出る所がない`, r.stuck);
ok(z[0] - a[0] <= 6 && z[1] - a[1] <= 12 && z[2] - a[2] <= 3 && z[4] === a[4], '試合をくり返しても、たまっていく物がない [物の数・形・絵・弾・当たり]', [a, z]); ok(!Object.keys(errs).length, 'エラーなし', errs); await b.close();
})();
