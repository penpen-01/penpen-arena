// 1人用を めちゃくちゃに操作して、エラー・NaN・床の下・進めなくなる状態を探す（2026-12-31）。
// 部屋の名所へ飛ぶ・攻撃・道具・ロック・箱とショップの画面をでたらめに押す・倒れる・起きる・やめる・「ボスだけ」もまぜる。argv：種（ふだんは 1）・秒（ふだんは 60）
// 種を変えて4つ同時に回すとよい：for k in 1 2 3 4; do node solo-monkey.js $k 90 & done
const { chromium } = require('playwright'), [seed, sec] = [+process.argv[2] || 1, +process.argv[3] || 60];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 300 } });
  const errs = {}, add = t => { t = t.slice(0, 500); errs[t] = (errs[t] || 0) + 1; };
  p.on('pageerror', e => add(e.stack)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load|fonts/.test(m.text())) add(m.text()); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' })); await p.route('**/fonts.g*/**', r => r.abort());
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title'); await p.click('#t-tap'); await p.waitForTimeout(200);
  await p.evaluate(s0 => {
    const G = PenGame, D = __dbg, S = D.save; let s = s0 * 7919 + 13; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[R() * a.length | 0];
    D.freeze(true); const st = window.__st = { runs: 0, duel: 0, down: 0, min: 0, stuck: [], seen: {} };
    S.peso = 20000; Object.assign(D.SHOP.item, { clock: 3, potion: 5, bomb: 5 }); for (const id in D.COOL.ITEMS) if (R() < .5) S.ice.own[id] = 1;
    const W = Object.keys(D.WEAPONS).filter(k => k !== 'none'), HOT = [[-31, 2, 40], [-31, 30, 64], [21.3, 11.4, 48], [80, 26.1, 40], [60, 10, 3], [62.5, 10, 3], [25.8, 0, 43], [-20, 0, 8], [50.5, 0, 86], [20, 0, 56], [-16.5, 0, 35], [70, 1, 60], [48.6, 0, 20.3], [-40, .2, 20], [36, 0, 30], [0, 0, 70]];
    { const ce = console.error; console.error = (...a) => { if (/solo.js/.test(a[0])) a.push('← ' + new Error().stack.split('\n').slice(2, 8).map(l => l.replace(/\s*at |http.*\/js\//g, '')).join(' < '), G.solo.top); ce(...a); }; }
    let inp = {}, left = 0, dead = 0; const press = q => { const B = [...document.querySelectorAll(q)].filter(e => !e.disabled); if (B.length) pick(B).click(); };
    window.__mon = n => { for (let k = 0; k < n; k++) {
      st.min += 1 / 3600;
      if (D.SHOP.open) { press('#shop button'); if (R() < .2 && D.SHOP.st.view === 'shop') D.SHOP.close(); continue; }
      if (D.COOL.open) { press('#cool button'); if (R() < .15) D.COOL.close(); continue; }
      if (!G.solo.running) {
        if (D.gs === 'sres') { st.seen['結果 ' + document.querySelector('#s-res .res').textContent] = 1; document.querySelector('#s-st').click(); }
        if (!document.querySelector('#solo-go')) { document.querySelector('#h-solo').click(); return; }   // 押してから開くまで少し間がある
        Object.assign(S.eq, { weapon: pick(W), body: pick(['none', 'pack', 'wings', 'jet', 'tread', 'boxarmor']) }); S.own.push('weapon:' + S.eq.weapon, 'body:' + S.eq.body);
        const id = pick(['solo-go', 'solo-go', 'solo-go', 'duel-king', 'duel-beast']); document.querySelector(`[data-st=${id === 'solo-go' ? 'room' : 'trial'}]`).click(); document.getElementById(id).click(); st.runs++; if (id !== 'solo-go') st.duel++;
        if (!G.solo.running) { st.stuck.push('始まらない ' + id); return; } if (R() < .8) for (const f of G.enemy.list) f.damage(999);
      }
      const P = G.player;
      if (left-- <= 0) {
        left = 6 + R() * 60 | 0; const a = R() * 6.283; inp = { move: R() < .15 ? { x: 0, z: 0 } : { x: Math.sin(a), z: Math.cos(a) }, dash: R() < .3, guard: R() < .12 };
        if (R() < .25) D.setLock(pick(G.enemy.list) || null); if (R() < .02) P.useItem(pick(['potion', 'bomb']), null); if (R() < .01) D.COOL.show(); if (R() < .004) G.solo.end('quit'); if (!G.solo.running) continue;
        if (R() < .05 && P.alive && !P.lad && !P.clb && !P.hng && !P.sld && !document.body.dataset.boss) { const h = pick(HOT); P.pos.set(h[0] + R() * 4 - 2, h[1] + .5, h[2] + R() * 4 - 2); P.vy = 0; }
      }
      if (R() < .0016 && P.alive) { P.iT = P.spawnT = 0; G.enemy.area({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, 2, { dmg: 9999, kb: 0, ub: true }); }
      if (R() < .02 && G.boss.enemy) G.boss.enemy.damage(120, P); if (R() < .01) for (const f of G.enemy.list) if (f.alive && R() < .5) f.damage(R() < .3 ? 9999 : 60, P);
      D.step(1, { ...inp, jump: R() < .03, attack: R() < .1, skill: R() < .015, special: R() < .006, dodge: R() < .015 }); if (!G.solo.running) continue;
      D.soloTick(1 / 60); D.cineTick(1 / 60); if (k % 3 === 0) { D.fx(1 / 20); D.updateHud(); D.updateLabels(1 / 20); } if (!G.solo.running) continue; if (G.cine.active && R() < .02) G.cine.end();
      st.seen[G.solo.top.replace(/[0-9\/]+/g, 'n')] = 1; if (G.solo.at) st.seen['●' + G.solo.at.name] = 1;
      if (!P.alive && !P.__d) st.down++; P.__d = !P.alive; dead = P.alive || D.SHOP.open || G.cine.active ? 0 : dead + 1;
      const bad = !isFinite(P.pos.x + P.pos.y + P.pos.z + P.hp + P.sta) ? 'NaN' : P.pos.y < -3 ? '床の下 ' + P.pos.toArray().map(v => v | 0) : dead > 600 ? '倒れたまま' : ''; if (bad) { st.stuck.push(bad + ' ' + G.solo.top); dead = 0; G.solo.end('quit'); }
    } };
  }, seed);
  for (const t0 = Date.now(); Date.now() - t0 < sec * 1000 && Object.keys(errs).length < 8;) { try { await p.evaluate(() => __mon(240)); if (!await p.evaluate(() => PenGame.solo.running)) await p.waitForTimeout(160); } catch (e) { add(e.message); await p.evaluate(() => { try { PenGame.solo.end('quit'); } catch (e) {} }); } }
  const r = await p.evaluate(() => { const v = JSON.parse(JSON.stringify(__dbg.save)); return { ...__st, min: Math.round(__st.min), seen: Object.keys(__st.seen).length, box: v.ice.box.some(b => b.some(q => !v.ice.own[q[0]])), save: Number.isFinite(v.peso) && v.peso >= 0 && Object.values(v.shop.item).every(n => n >= 0 && n < 100) }; });
  const ok = (v, m, x) => { console.log((v ? 'OK ' : 'NG ') + m + ' ' + JSON.stringify(x)); if (!v) process.exitCode = 1; };
  ok(!r.stuck.length, `種${seed}：ゲームの時間で ${r.min}分・${r.runs}回（ボスだけ ${r.duel}）・倒れた ${r.down}回・見た案内 ${r.seen}種類。進めなくなる所がない`, r.stuck); ok(!r.box && r.save, '箱とお金と持ち物が こわれていない', [r.box, r.save]); ok(!Object.keys(errs).length, 'エラーなし', errs); await b.close();
})();
