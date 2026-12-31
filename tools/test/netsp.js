// 通信対戦の必殺技（2026-12-31）：かまえの光・印の場所・発動・ダメージ・中止が、相手の端末でも同じに見えるか。約40秒
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 420, height: 240 } }), errs = []; let ng = 0; const ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(ctx);
  // 裏のタブは描画のコマが止まるので、requestAnimationFrame を自分で回す（2つの画面を同時に動かすため）
  await ctx.addInitScript(() => { const q = []; window.requestAnimationFrame = f => q.push(f); const ch = new MessageChannel(); let last = performance.now(); const go = () => { const n = performance.now(); if (n - last > 24) { last = n; const L = q.splice(0); for (const f of L) f(n); } }; setInterval(go, 12); });
  const mk = async n => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(n + ' ' + e.message + e.stack)); await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title' && __dbg.fighters.length === 4, null, { timeout: 30000, polling: 100 }); await p.evaluate(() => document.querySelector('#t-tap').click()); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#h-vs').click()); await p.waitForTimeout(200); return p; };
  const h = await mk('H'), g = await mk('G'), clk = (p, q) => p.evaluate(q => document.querySelector(q).click(), q), wait = (p, f, t = 20000) => p.waitForFunction(f, null, { timeout: t, polling: 60 }).then(() => true, () => false);
  await clk(h, '#t-fri'); await clk(h, '#mk'); await wait(h, () => document.querySelector('.code')); const code = (await h.textContent('.code')).trim();
  await clk(g, '#t-fri'); await clk(g, '#tojoin'); for (const d of code) await clk(g, `[data-n="${d}"]`); await clk(g, '#jn'); await wait(g, () => document.querySelector('.seats4')); await h.waitForTimeout(500);
  await clk(h, '#cpuf'); await h.waitForTimeout(300); await clk(h, '#go'); ok(await wait(h, () => __dbg.gs === 'play') && await wait(g, () => __dbg.gs === 'play'), '試合が始まる');
  const at = async (dx) => { await h.evaluate(() => { const m = __dbg.player; Object.assign(m, { state: 'idle', st: 0, gauge: 3, iT: 0 }); m.pos.set(0, 0, 14); m.yaw = Math.PI; m.hp = 100; }); await g.evaluate(x => { const m = __dbg.player; Object.assign(m, { state: 'idle', st: 0, iT: 0, combo: 0 }); m.pos.set(x, 0, 9); m.hp = 100; window.__hp = 100; }, dx); await h.waitForTimeout(400); await h.evaluate(() => { __dbg.setLock(__dbg.fighters.find(f => !f.isPlayer)); }); };
  const fire = () => h.evaluate(() => { __dbg.player.doSpecial(__dbg.lockT); return __dbg.player.state; }), O = () => __dbg.fighters.find(f => !f.isPlayer);
  await g.evaluate(() => { window.O = () => __dbg.fighters.find(f => !f.isPlayer); window.__lv = -1; window.__tech = 0; setInterval(() => { const o = O(); if (!o) return; if (o.spA) __lv = Math.max(__lv, o.spA.lv); __tech = Math.max(__tech, __dbg.SPK.live); }, 30); });
  await at(0); ok(await fire() === 'special', 'ホストが必殺技を始める');
  ok(await wait(g, () => O().spA && O().spA.lv === 1, 8000), 'ゲストにも かまえの光が見える'); ok(await wait(g, () => !!O().spMk, 8000), 'ゲストにも 床の印が出る');
  const A = await h.evaluate(() => { const a = __dbg.player.spAim; return a && [a.p.x, a.p.z, a.yaw].map(v => +v.toFixed(2)); }), B = await g.evaluate(() => { const a = O().spAim; return [a.p.x, a.p.z, a.yaw].map(v => +v.toFixed(2)); }); ok(A && Math.hypot(A[0] - B[0], A[1] - B[1]) < .05 && Math.abs(A[2] - B[2]) < .05, '印の場所と向きが同じ ' + JSON.stringify([A, B]));
  ok(await wait(g, () => __tech > 0, 6000), 'ゲストにも 発動が見える'); ok(await wait(g, () => __dbg.player.hp < 70, 6000), 'ゲストがダメージを受ける ' + await g.evaluate(() => __dbg.player.hp)); await h.waitForTimeout(1500);
  ok(await wait(g, () => !O().spA && !O().spMk, 4000), '終わったら光も印も消える');
  // かまえ中に、ゲストが16ダメージ当てる → 両方で止まる
  await at(0); await fire(); await wait(g, () => !!O().spA, 6000); await h.waitForTimeout(900); await g.evaluate(() => { const V = __dbg.player.pos.constructor; __dbg.applyHit(O(), 8, __dbg.player, new V(0, 0, 1), null); }); await wait(g, () => O().spA && O().spA.n < 5, 1500); const n = await g.evaluate(() => O().spA && O().spA.n);
  await g.evaluate(() => { const V = __dbg.player.pos.constructor; __dbg.applyHit(O(), 8, __dbg.player, new V(0, 0, 1), null); }); ok(n < 5, 'ゲストの画面でも結晶が割れる ' + n); ok(await wait(h, () => __dbg.player.state === 'stun' && __dbg.player.gauge >= 2, 5000), 'ホストのかまえが止まる'); ok(await wait(g, () => !O().spA && !O().spMk, 5000), 'ゲストの画面でも光が消える');
  await h.waitForTimeout(2600); ok(await g.evaluate(() => __dbg.player.hp > 60), '中止したら当たらない');
  console.log(errs.length ? 'NG ' + errs.slice(0, 4).join('\n') : 'NO ERRORS'); console.log(ng ? 'NG が ' + ng : 'ぜんぶ OK'); await b.close();
})().catch(e => { console.log('NG とちゅうで止まった', e.message); process.exit(1); });
