// CPU対戦を40秒（ゲーム内時間）見て、CPUが新しい技を使っているか数える
const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.waitForSelector('#cpu'); await p.click('#cpu'); await p.waitForSelector('#cpugo'); await p.click('#cpugo'); await p.waitForTimeout(800);
  // プレイヤーは無敵で端に置いておき、CPU同士を戦わせる
  await p.evaluate(() => {
    const me = __dbg.player; me.hurt = () => false; me.pos.set(20, 0, 20);
    window.__st = {}; const seen = {};
    const tick = () => {
      for (const f of __dbg.fighters) {
        if (!f.cpu || !f.alive) continue;
        const k = f.state === 'attack' ? 'attack:' + f.mv + (f.mvLv > 1 ? '+' + f.mvLv : '') : f.state;
        const id = f.id + k + f.atkId;
        if (seen[f.id] !== id) { seen[f.id] = id; __st[k] = (__st[k] || 0) + 1; }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const c0 = await p.evaluate(() => __dbg.clock);
  await p.waitForFunction(c => __dbg.clock > c || __dbg.gs !== 'play', c0 + 40, { timeout: 300000, polling: 500 });
  const r = await p.evaluate(() => ({ st: __st, hp: __dbg.fighters.map(f => [f.name, Math.round(f.hp), f.alive, Math.round(f.sta), Math.round(f.gauge)]), gs: __dbg.gs }));
  console.log(JSON.stringify(r));
  console.log(errs.filter(e => !/GPU stall/.test(e)).join('\n') || 'NO ERRORS'); await b.close();
})();
