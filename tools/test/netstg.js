// 通信対戦の舞台：部屋を作った人が「おもちゃ箱」を選ぶと、2人とも同じ舞台・回る台の角度が同じ・台に乗った相手が ずれない（約25秒）
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 640, height: 360 } }), errs = []; let ng = 0; const ok = (v, n, x) => { if (!v) ng++; console.log((v ? 'OK ' : 'NG ') + n + (x === undefined ? '' : ' ' + JSON.stringify(x))); };
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(ctx);
  const mk = async n => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(n + ' ' + e.message)); await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 20000 }); await p.click('#t-tap'); await p.waitForTimeout(400); await p.click('#h-vs'); await p.waitForTimeout(300); return p; };
  const h = await mk('H'), g = await mk('G'); await h.click('#t-fri'); await h.click('#mk'); await h.waitForSelector('.code'); const code = (await h.textContent('.code')).trim();
  await g.evaluate(() => localStorage.setItem('penpen-name', 'ゲスト')); await g.click('#t-fri'); await g.click('#tojoin'); for (const d of code) await g.click(`[data-n="${d}"]`); await g.click('#jn'); await g.waitForTimeout(700);
  ok(await g.evaluate(() => !document.querySelector('.stgb')), '入った人には 舞台を選ぶボタンが出ない');
  await h.click('.stgb'); await h.click('[data-sg="1"]'); await h.waitForTimeout(200); await h.click('#cpuf'); await h.waitForTimeout(300); await h.click('#go');
  for (const p of [h, g]) await p.waitForFunction(() => __dbg.gs === 'play', null, { timeout: 20000 }); await h.waitForTimeout(1500);
  const look = () => Promise.all([h, g].map(p => p.evaluate(() => { const D = __dbg; return { i: D.STG.i, a: D.STG.cur && D.STG.cur.disc.rotation.y % (2 * Math.PI), at: performance.timeOrigin + performance.now(), n: D.colliders.length, me: D.player.pos.toArray(), foe: D.fighters.find(f => f !== D.player).pos.toArray() }; })));
  let [a, c] = await look(); ok(a.i === 1 && c.i === 1 && a.n === c.n, '2人とも おもちゃ箱', [a.i, c.i, a.n]); ok(Math.abs((a.a - c.a) - (a.at - c.at) / 1000 * .2) < .06, '回る台の角度が同じ', [a.a, c.a]);
  await h.evaluate(() => { const P = __dbg.player; P.pos.set(0, .5, 3.6); P.vy = 0; }); await g.evaluate(() => __dbg.player.pos.set(-15, 0, 6)); await h.waitForTimeout(2500);
  let w = 0; for (let i = 0; i < 6; i++) { [a, c] = await look(); w = Math.max(w, Math.hypot(a.me[0] - c.foe[0], a.me[2] - c.foe[2])); await h.waitForTimeout(250); } ok(w < .45 && Math.hypot(a.me[0], a.me[2] - 3.6) > .3 && a.me[1] > .3, '台に乗っている相手が、もう1人の画面でも同じ所にいる（ずれ m）', [+w.toFixed(2), a.me.map(v => +v.toFixed(2))]);
  // 宝箱（2027-01-01）：始めの場所が同じ・ホストが降らせた分が、もう1人の画面にも降ってくる・開けた物は両方で消える
  const box = () => Promise.all([h, g].map(p => p.evaluate(() => __dbg.chests.map((c, i) => c.active || c.fall > 0 ? i : -1).filter(i => i >= 0).join()))); let [b0, b1] = await box(); ok(b0 === b1 && b0.length > 0, '宝箱の場所が同じ', [b0, b1]);
  await h.evaluate(() => { for (const f of __dbg.fighters) if (f.cpu) f.ai.blind = 99; for (const c of __dbg.chests) if (c.active) { const P = __dbg.player; P.pos.set(c.x, 0, c.z + .5); break; } }); await h.waitForTimeout(1500); [b0, b1] = await box(); ok(b0 === b1, '取った宝箱は両方で消える', [b0, b1]);
  await h.evaluate(() => __dbg.chestTick(40)); await h.waitForTimeout(2200); [b0, b1] = await box(); ok(b0 === b1 && b0.length > 0, '降ってきた宝箱も同じ', [b0, b1]);
  ok(!errs.length, 'エラーなし', errs); console.log(ng ? `NG ${ng}件` : 'ぜんぶ OK'); await b.close();
})();
