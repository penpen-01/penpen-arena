// 通信対戦（2人＋CPU）を めちゃくちゃに操作して、エラー・NaN・動けなくなる状態・2つの端末の食いちがい・片づけ忘れを探す（2027-01-01）。
// 2つの画面は描かずに、本物の時計で進める。試合が終わったら部屋に戻って もう一度。argv：種（ふだんは 1）・秒（ふだんは 50）
const { chromium } = require('playwright'), [seed, sec] = [+process.argv[2] || 1, +process.argv[3] || 50];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }), ctx = await b.newContext({ viewport: { width: 640, height: 360 } }), errs = {}; let ng = 0;
  const ok = (v, t, x) => { if (!v) { ng++; process.exitCode = 1; } console.log((v ? 'OK ' : 'NG ') + t + ' ' + JSON.stringify(x === undefined ? '' : x)); }, add = t => { t = t.slice(0, 500); errs[t] = (errs[t] || 0) + 1; };
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' })); await ctx.route('**/fonts.g*/**', r => r.abort());
  const mk = async n => { const p = await ctx.newPage(); p.on('pageerror', e => add(n + ' ' + e.stack)); await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 20000 }); await p.click('#t-tap'); await p.waitForTimeout(400); await p.click('#h-vs'); await p.waitForTimeout(300); return p; };
  const h = await mk('H'), g = await mk('G'); await h.click('#t-fri'); await h.click('#mk'); await h.waitForSelector('.code'); const code = (await h.textContent('.code')).trim();
  await g.evaluate(() => localStorage.setItem('penpen-name', 'ゲスト')); await g.click('#t-fri'); await g.click('#tojoin'); for (const d of code) await g.click(`[data-n="${d}"]`); await g.click('#jn'); await g.waitForTimeout(700);
  const go = async () => { if (await h.evaluate(() => !document.querySelector('#cpuf.on') && !!document.querySelector('#cpuf'))) await h.click('#cpuf'); await h.waitForTimeout(250); await h.click('#go'); for (const p of [h, g]) await p.waitForFunction(() => __dbg.gs === 'play', null, { timeout: 20000 }); };
  await go();
  for (const [i, p] of [h, g].entries()) await p.evaluate(s0 => {
    const D = __dbg; let s = s0 * 7919 + 13; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[R() * a.length | 0], W = Object.keys(D.WEAPONS), st = window.__st = { bad: [], n: 0, tech: {}, ends: 0 };
    const KEY = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyI', 'Space', 'ShiftLeft', 'KeyL', 'Digit1', 'Digit2', 'Digit3'], PR = [.5, .3, .3, .3, .75, .45, .18, .2, .25, .15, .08, .05, .05], down = {}; const key = (c, on) => { if (!!down[c] === on) return; down[c] = on; dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })); };
    D.freeze(true); D.renderer.render = () => {}; let last = performance.now(), left = 0, was = '';
    setInterval(() => { const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; if (D.gs === 'room' || D.gs === 'home') return; const P = D.player;
      if (D.gs === 'play') { if ((left -= dt) <= 0) { left = .06 + R() * .5; KEY.forEach((c, j) => key(c, R() < PR[j])); if (R() < .3) { const o = pick(D.fighters.filter(f => f !== P)); D.setCamYaw(Math.atan2(o.pos.x - P.pos.x, o.pos.z - P.pos.z)); } if (R() < .25) P.gauge = 3; if (R() < .12 && P.alive) P.hp = P.max; if (R() < .06 && P.alive) { P.stand(); P.setWeapon(pick(W), true); } } } else for (const c of KEY) key(c, false);
      if (D.gs === 'end' && was !== 'end') st.ends++; was = D.gs; D.tick(dt); st.n++; if (P.alive) st.tech[P.wt + ':' + P.state] = 1;
      for (const f of D.fighters) { const v = f.pos.x + f.pos.y + f.pos.z + f.hp + f.yaw + f.kb.x + f.kb.z + (f.sta || 0), k = f.state + f.atkId; f.__t = f.__k === k && f.alive && !/idle|guard|charge/.test(f.state) ? (f.__t || 0) + dt : 0; f.__k = k; const bad = !isFinite(v) ? 'NaN' : f.alive && f.pos.y < -2 ? '床の下' : f.alive && Math.max(Math.abs(f.pos.x), Math.abs(f.pos.z)) > 24 ? '舞台の外' : f.__t > 9 ? '技が終わらない' : ''; if (bad && st.bad.length < 6) { st.bad.push(`${bad} ${f.name} owned=${f.owned} ${f.wt} ${f.state} st=${(+f.st).toFixed(1)}`); f.__t = 0; } }
    }, 16);
  }, seed * 10 + i);
  let diff = [], rounds = 1, gap = []; const t0 = Date.now(), look = () => Promise.all([h, g].map(p => p.evaluate(() => ({ gs: __dbg.gs, t: __dbg.timeLeft, f: Object.fromEntries(__dbg.fighters.map(f => [f.slot, { a: f.alive, hp: f.hp, w: f.weapon, x: f.pos.x, z: f.pos.z, s: f.state, o: f.owned }])), pr: __dbg.projs.length }))));
  while (Date.now() - t0 < sec * 1000) { await h.waitForTimeout(700); const [a, c] = await look();
    if (a.gs === 'play' && c.gs === 'play') for (const k in a.f) { const x = a.f[k], y = c.f[k]; if (!y) { diff.push('席がない ' + k); continue; } gap.push(Math.hypot(x.x - y.x, x.z - y.z)); if (x.a && y.a && Math.abs(x.hp - y.hp) > 45) diff.push(`体力 ${k} ${x.hp | 0}/${y.hp | 0}`); }
    if (rounds < 3 && Date.now() - t0 > sec * 400 * rounds && a.gs === 'play') await h.evaluate(() => { __dbg.timeLeft = .5; }), await g.evaluate(() => { __dbg.timeLeft = .5; });
    if (a.gs === 'end' && c.gs === 'end') { rounds++; await h.click('#again'); await g.click('#again'); await h.waitForTimeout(600); await go(); } }
  const r = await Promise.all([h, g].map(p => p.evaluate(() => ({ bad: __st.bad, n: __st.n, tech: Object.keys(__st.tech).length, ends: __st.ends })))); gap.sort((a, b) => a - b); const far = gap.filter(v => v > 4).length / (gap.length || 1);
  ok(!r[0].bad.length && !r[1].bad.length, `種${seed}：${rounds}試合・コマ ${r[0].n}/${r[1].n}・武器と状態の組 ${r[0].tech}/${r[1].tech}。こわれる所がない`, [r[0].bad, r[1].bad]); ok(diff.length <= 2, '2つの端末で 体力と席が合っている', diff.slice(0, 8)); ok(far < .08, '場所のずれ（まん中・大きくずれた割合）', [gap[gap.length >> 1], far].map(v => +v.toFixed(2)));
  ok(!Object.keys(errs).length, 'エラーなし', errs); await b.close();
})();
